package de.fitnessbuddy.app.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.provider.AlarmClock
import android.widget.RemoteViews
import de.fitnessbuddy.app.R
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.util.Locale
import kotlin.math.roundToInt

private fun deg(t: Double) = "${t.roundToInt()}°"

/** Uhr antippen öffnet den Wecker (wie bei einer normalen Uhr-Anzeige). */
private fun alarms(ctx: Context): PendingIntent = PendingIntent.getActivity(
    ctx,
    Req.OUTDOOR_CLOCK,
    Intent(AlarmClock.ACTION_SHOW_ALARMS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
)

/** Einschätzung als Segmente (4 = top, 1 = ungemütlich). */
private fun Verdict.level() = when (this) {
    Verdict.GREAT -> 4
    Verdict.GOOD -> 3
    Verdict.MEH -> 2
    Verdict.BAD -> 1
}

/**
 * Laufwetter: Wetter jetzt, Einschätzung für Laufen/Rad/Gehen (Segmente), Kleidungstipp, beste Stunde und
 * ab 4×3 die nächsten Stunden. Dunkle Hauptfläche; ab 4×2 mit Uhrzeit. Wetter von Bright Sky (DWD), alle 30 min.
 */
class OutdoorWidget : BaseWidget() {
    override val tiers = listOf(Tier.S, Tier.M, Tier.L, Tier.XL)

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        super.onUpdate(ctx, mgr, ids)
        val loc = WeatherRepo.location(Snap.load(ctx)) ?: return
        if (!WeatherRepo.stale(ctx, loc.first, loc.second)) return
        val pending = goAsync()
        WeatherRepo.refreshAsync(ctx.applicationContext, loc.first, loc.second) {
            runCatching {
                val k = Kit(ctx, Snap.load(ctx))
                for (id in mgr.getAppWidgetIds(ComponentName(ctx, OutdoorWidget::class.java))) push(k, mgr, id)
            }
            pending.finish()
        }
    }

    /** Das Wetter von jetzt, einmal ausgewertet. */
    private class Now(
        val sport: Sport,
        val temp: Double,
        val feelText: String?,
        val wind: String,
        val icon: String?,
        val headline: String,
        val verdict: Verdict,
        val clothes: String,
        val best: String?,
        val hours: List<Hour>,
        val nowHour: Int,
        val bestHour: Hour?,
    )

    private fun read(k: Kit): Pair<Now?, Face?> {
        val s = k.s
        val click = k.open("/cardio", Req.OUTDOOR)
        k.gate("Laufwetter", hybrid = true, data = false)?.let { return null to it }
        val sport = Sport.of(s.obj("cardio")?.optString("kind"))
        val loc = WeatherRepo.location(s)
            ?: return null to Face.empty(sport.noun, k.open("/profile?s=settings", Req.OUTDOOR), "Ort fürs Wetter fehlt", "In der App: Profil → Einstellungen")
        val cache = WeatherRepo.load(k.ctx)
        if (cache == null || cache.hours.isEmpty()) {
            return null to Face.empty(sport.noun, click, "Wetter wird geladen …", "Braucht kurz Internet")
        }
        val zone = ZoneId.systemDefault()
        val nowHour = LocalTime.now().hour
        val hours = cache.hours
        val cur = hours.firstOrNull { it.dayOffset == 0 && it.hour == nowHour }
        val temp = cache.now?.temp ?: cur?.temp ?: hours.first().temp
        val wind = cache.now?.wind ?: cur?.wind ?: 0.0
        val feels = Outdoor.feelsLike(temp, wind)
        val (head, verdict) = Outdoor.headline(hours, nowHour, sport)
        val soonWet = hours.filter { it.dayOffset == 0 && it.hour in nowHour..nowHour + 2 }
            .any { (it.rainProb ?: 0) >= 50 || it.rainMm >= 0.3 }
        val today = LocalDate.now(zone)
        val offset = zone.rules.getOffset(Instant.now()).totalSeconds / 60
        val sun = Outdoor.sun(loc.first, loc.second, today.dayOfYear, offset)
        val best = Outdoor.bestHour(hours, nowHour, sun?.first, sun?.second, sport)
        val parts = mutableListOf<String>()
        if (best != null) parts += "Am besten ${if (best.dayOffset == 1) "morgen " else ""}${best.hour} Uhr"
        if (sun != null) {
            val nowMin = LocalTime.now().let { it.hour * 60 + it.minute }
            parts += if (nowMin < sun.second) "hell bis ${hm(sun.second)}" else "hell ab ${hm(sun.first)}"
        }
        val now = Now(
            sport = sport,
            temp = temp,
            feelText = if ((feels - temp).roundToInt() != 0) "gefühlt ${deg(feels)}" else null,
            wind = "${wind.roundToInt()} km/h ${Outdoor.windDir(cache.now?.windDeg)}".trim(),
            icon = cache.now?.icon ?: cur?.icon,
            headline = head,
            verdict = verdict,
            clothes = Outdoor.clothing(feels, soonWet, sport),
            best = parts.joinToString(" · ").takeIf { it.isNotEmpty() },
            hours = hours,
            nowHour = nowHour,
            bestHour = best,
        )
        return now to null
    }

    override fun build(k: Kit, f: Frame): RemoteViews {
        val (now, empty) = read(k)
        if (now == null) return k.render(empty ?: Face.empty("Laufwetter", k.open("/cardio", Req.OUTDOOR), "Öffne die App", null), f)
        return if (f.tier == Tier.L || f.tier == Tier.XL) big(k, now, f) else k.render(face(k, now, f), f)
    }

    /** S/M: dunkle Karte mit Symbol und Temperatur, Einschätzung, Segmente, Kleidung. */
    private fun face(k: Kit, n: Now, f: Frame): Face = Face(
        when (f.tier) {
            Tier.M -> "${n.sport.noun} · ${k.day}"
            // In einer Zeile ist die Einschätzung wichtiger als der Name
            Tier.S -> ""
            else -> n.sport.noun
        },
        k.open("/cardio", Req.OUTDOOR),
    ).apply {
        dark = true
        value = deg(n.temp)
        unit = n.feelText
        lead = Pic(WeatherArt.icon(k.ctx, if (f.tier == Tier.S) 40f else 30f, n.icon, Color.WHITE, k.heroGold))
        title = n.headline
        strip = Segs(4, n.verdict.level())
        sub = n.clothes
        desc = "${n.sport.noun}: ${deg(n.temp)}, ${n.headline}. ${n.clothes}"
        if (f.tier == Tier.S) {
            // Eine Zeile: Temperatur, darunter die Einschätzung (statt Segmenten)
            title = null
            strip = null
            sub = n.headline
        }
    }

    /** L/XL: Uhrzeit und Wetter in der dunklen Kachel, Einschätzung in der Karte, ab 4×3 die nächsten Stunden. */
    private fun big(k: Kit, n: Now, f: Frame): RemoteViews {
        val ctx = k.ctx
        val v = RemoteViews(ctx.packageName, R.layout.widget_outdoor_l)
        v.setOnClickPendingIntent(android.R.id.background, k.open("/cardio", Req.OUTDOOR))
        v.setOnClickPendingIntent(R.id.clock, alarms(ctx))
        v.setImageViewBitmap(R.id.icon, WeatherArt.icon(ctx, 30f, n.icon, Color.WHITE, k.heroGold))
        v.setImageViewBitmap(R.id.num, WidgetArt.number(ctx, deg(n.temp), null, if (f.w >= 300f) 30f else 26f))
        v.setContentDescription(R.id.num, deg(n.temp))
        val xl = f.tier == Tier.XL
        // Höhe in der dunklen Kachel (Grund 8 dp, Innenabstand 16 dp, ab 4×3 die Stunden darunter): Wind nur mit Platz
        val inner = f.h - 48f - (if (xl) 98f else 0f)
        val sub = listOfNotNull(n.feelText, n.wind.takeIf { f.w >= 300f }).joinToString(" · ").ifEmpty { n.wind }
        v.text(R.id.sub, sub.takeIf { inner >= 112f })
        v.setTextViewText(R.id.side_label, n.sport.noun)
        v.setTextViewText(R.id.side_title, n.headline)
        k.slot(v, R.id.strip, Segs(4, n.verdict.level()), false, (f.w - 24f) / 2f - 32f, 10f)
        v.text(R.id.side_sub, n.clothes)
        v.text(R.id.best, n.best)
        v.show(R.id.hours, xl)
        if (xl) hourStrip(k, v, n, f.w)
        return v
    }

    /** Die nächsten Stunden als Spalten; die beste Stunde ist hinterlegt. */
    private fun hourStrip(k: Kit, v: RemoteViews, n: Now, widthDp: Float) {
        val count = ((widthDp - 24f) / 40f).toInt().coerceIn(4, 8)
        val next = n.hours.filter { it.dayOffset > 0 || it.hour >= n.nowHour }.take(count)
        v.removeAllViews(R.id.hours)
        for ((i, h) in next.withIndex()) {
            val col = RemoteViews(k.ctx.packageName, R.layout.widget_hour_col)
            col.setTextViewText(R.id.h_time, if (i == 0) "Jetzt" else "${h.hour}")
            col.setImageViewBitmap(R.id.h_ink, WeatherArt.icon(k.ctx, 22f, h.icon, Color.WHITE, Color.TRANSPARENT, WeatherArt.Layer.INK))
            col.setImageViewBitmap(R.id.h_gold, WeatherArt.icon(k.ctx, 22f, h.icon, Color.WHITE, k.gold, WeatherArt.Layer.GOLD))
            col.setTextViewText(R.id.h_temp, deg(h.temp))
            val prob = (h.rainProb ?: if (h.rainMm > 0.1) 70 else 0) / 100f
            col.setInt(R.id.h_rain, "setColorFilter", k.accent)
            col.setInt(R.id.h_rain, "setImageLevel", (prob.coerceIn(0f, 1f) * 10_000).roundToInt())
            val b = n.bestHour
            if (b != null && h.dayOffset == b.dayOffset && h.hour == b.hour) {
                col.setInt(R.id.col, "setBackgroundResource", R.drawable.widget_hour_best)
            }
            v.addView(R.id.hours, col)
        }
    }
}

/** Ausdauer-Woche: km je Tag als Säulen, letzte Einheit, was laut Plan ansteht. */
class CardioWidget : FaceWidget() {
    override val tiers = listOf(Tier.S, Tier.M, Tier.L)

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Ausdauer", hybrid = true)?.let { return it }
        val s = k.s
        val c = s.obj("cardio")
        val plan = c?.optString("plan")?.takeIf { it.isNotBlank() && it != "null" }
        if (!s.bool("hasWatch", false) && plan == null) {
            return Face.empty("Ausdauer", k.open("/profile?s=modules", Req.MODULES), "Uhr verbinden", "Profil → Bereiche → Smartwatch")
        }
        // Wochenwerte gelten nur, wenn der Stand aus dieser Woche (ab Montag) stammt
        val monday = LocalDate.now().minusDays((LocalDate.now().dayOfWeek.value - 1).toLong())
        val upd = s.num("updatedAt")?.toLong()?.let { Instant.ofEpochMilli(it).atZone(ZoneId.systemDefault()).toLocalDate() }
        val fresh = upd != null && !upd.isBefore(monday)
        val km = if (fresh) c?.optDouble("weekKm", 0.0)?.takeIf { !it.isNaN() } ?: 0.0 else 0.0
        val count = if (fresh) c?.optInt("weekCount", 0) ?: 0 else 0
        val min = if (fresh) c?.optInt("weekMin", 0) ?: 0 else 0
        val days = DoubleArray(7)
        if (fresh) c?.optJSONArray("days")?.let { a -> for (i in 0 until minOf(7, a.length())) days[i] = a.optDouble(i, 0.0).takeIf { !it.isNaN() } ?: 0.0 }
        val today = LocalDate.now().dayOfWeek.value - 1
        val max = days.maxOrNull()?.takeIf { it > 0 } ?: 1.0
        val cols = Cols(days.mapIndexed { i, d -> Col((d / max).toFloat(), accent = d > 0, label = WEEK_LETTERS[i], strong = i == today) })
        return Face("Ausdauer · ${k.day}", k.open("/cardio", Req.CARDIO)).apply {
            value = String.format(Locale.GERMANY, if (km >= 100) "%.0f" else "%.1f", km)
            unit = "km"
            sub = if (count == 0) "Diese Woche noch nichts" else "$count ${if (count == 1) "Einheit" else "Einheiten"} · ${hm(min)} h"
            shape = cols
            if (f.tier == Tier.L) {
                val last = c?.optJSONObject("last")
                sideLabel = "Letzte Einheit"
                if (last != null) {
                    sideTitle = listOf(last.optString("label"), last.optString("when")).filter { it.isNotBlank() && it != "null" }.joinToString(" · ")
                    sideSub = listOf(last.optString("dist"), last.optString("pace")).filter { it.isNotBlank() && it != "null" }.joinToString(" · ")
                } else {
                    sideTitle = "Noch keine Einheit"
                    sideSub = if (s.bool("hasWatch", false)) "Kommt von deiner Uhr" else null
                }
                stats = listOfNotNull(plan?.let { it to "Als Nächstes" })
            }
        }
    }
}
