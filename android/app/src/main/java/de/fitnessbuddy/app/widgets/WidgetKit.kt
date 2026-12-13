package de.fitnessbuddy.app.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.util.SizeF
import android.widget.RemoteViews
import de.fitnessbuddy.app.MainActivity
import de.fitnessbuddy.app.R
import org.json.JSONObject
import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale
import kotlin.math.roundToInt

internal val DE: NumberFormat = NumberFormat.getIntegerInstance(Locale.GERMANY)

/** Tippen öffnet die App direkt auf der passenden Seite (Deep Link fitnessbuddy://open/…). */
internal fun openApp(ctx: Context, path: String, req: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("fitnessbuddy://open$path"), ctx, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(ctx, req, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
}

/** „+250 ml“ (bzw. [ml]) als Broadcast – bucht, ohne die App zu öffnen. */
internal fun addWaterIntent(ctx: Context, ml: Int = 250): PendingIntent = PendingIntent.getBroadcast(
    ctx,
    if (ml == 250) Req.WATER_ADD else Req.WATER_ADD_MORE,
    Intent(ctx, WaterAddReceiver::class.java).setAction(WaterAddReceiver.ACTION).putExtra(WaterAddReceiver.EXTRA_ML, ml),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
)

/** Feste Request-Codes, damit sich die PendingIntents nicht gegenseitig überschreiben. */
internal object Req {
    const val TODAY = 1
    const val WATER_ADD = 2
    const val TRAINING = 3
    const val READINESS = 4
    const val BUDDY = 5
    const val WATER = 6
    const val CALORIES = 7
    const val STEPS = 8
    const val SLEEP = 9
    const val FASTING = 10
    const val QUESTS = 11
    const val SUPPLEMENTS = 12
    const val MODULES = 13
    const val FOOD_PHOTO = 20
    const val FOOD_VOICE = 21
    const val FOOD_SCAN = 22
    const val FOOD_SEARCH = 23
    const val FOOD_MENU = 24
    const val TRAIN_START = 25
    const val WEIGHT = 26
    const val OUTDOOR = 27
    const val OUTDOOR_CLOCK = 28
    const val CARDIO = 29
    const val WATER_ADD_MORE = 30
}

/** 7:05 */
internal fun hm(min: Int) = "${min / 60}:${(min % 60).toString().padStart(2, '0')}"

/** 1,25 l / 2,5 l */
internal fun liters(ml: Int): String {
    val s = String.format(Locale.GERMANY, "%.2f", ml / 1000.0).trimEnd('0').trimEnd(',')
    return "$s l"
}

/** Lesezugriff auf den Snapshot: fehlende, leere oder veraltete Felder werden still ersetzt. */
internal class Snap(private val j: JSONObject) {
    val isEmpty = j.length() == 0

    /** Stammt der Stand von heute? Sonst zählen Tageswerte als 0. */
    val fresh = isToday(j.optLong("updatedAt", 0))

    fun has(k: String) = j.has(k) && !j.isNull(k)

    fun num(k: String): Double? = if (has(k)) j.optDouble(k).takeIf { !it.isNaN() } else null

    fun int(k: String): Int? = num(k)?.roundToInt()

    fun int(k: String, def: Int): Int = int(k) ?: def

    /** Tageswert: von gestern → 0. */
    fun daily(k: String): Int? = int(k)?.let { if (fresh) it else 0 }

    fun str(k: String): String? =
        if (has(k)) j.optString(k).trim().takeIf { it.isNotEmpty() && it != "null" } else null

    fun bool(k: String, def: Boolean) = if (has(k)) j.optBoolean(k, def) else def

    fun obj(k: String): JSONObject? = if (has(k)) j.optJSONObject(k) else null

    fun color(k: String): Int? = str(k)?.let { runCatching { Color.parseColor(it) }.getOrNull() }

    /** Zahlenreihe (z. B. Gewichte, Schritte der Woche); fehlende oder kaputte Werte → null bzw. 0. */
    fun nums(k: String): List<Double>? = if (has(k)) {
        j.optJSONArray(k)?.let { a -> (0 until a.length()).map { i -> a.optDouble(i, 0.0).takeIf { !it.isNaN() } ?: 0.0 } }
    } else {
        null
    }

    companion object {
        fun load(ctx: Context) = Snap(WidgetStore.snapshot(ctx))

        fun isToday(epochMs: Long): Boolean =
            epochMs > 0 && Instant.ofEpochMilli(epochMs).atZone(ZoneId.systemDefault()).toLocalDate() == LocalDate.now()
    }
}


// ------------------------------------------------------------ Größen

/**
 * Layout-Stufen der Widgets. [minW]/[minH] = ab dieser Größe (dp) greift die Stufe; [typW]/[typH] = übliche
 * Größe auf dem Handy (für Stufen, die gerade nicht angezeigt werden).
 */
internal enum class Tier(val minW: Float, val minH: Float, val typW: Float, val typH: Float) {
    /** 1×1 */
    XS(40f, 40f, 64f, 64f),

    /** 2×1 und breiter in einer Zeile */
    S(100f, 40f, 170f, 72f),

    /** 4×1 (nur Widgets mit eigener Zeile, z. B. Essen eintragen) */
    W(220f, 40f, 330f, 72f),

    /** 2×2 */
    M(100f, 100f, 160f, 160f),

    /** 4×2 */
    L(220f, 100f, 330f, 160f),

    /** 4×3 */
    XL(220f, 180f, 330f, 250f),
    ;

    val size get() = SizeF(minW, minH)
}

/** Eine Stufe und die Größe in dp, mit der sie gerade gezeigt wird. */
internal class Frame(val tier: Tier, w: Float, h: Float) {
    val w = w.coerceIn(tier.minW, 900f)
    val h = h.coerceIn(tier.minH, 900f)
}

/**
 * Größen-Logik an einer Stelle: welche Stufe Android für eine Größe nimmt und wie groß sie gerade ist.
 * Ab Android 12 bekommt der Launcher alle Stufen (RemoteViews je Größe) und wählt selbst; davor wählen wir
 * anhand der gemeldeten Größe im Hochformat (onAppWidgetOptionsChanged zeichnet bei jeder Änderung neu).
 */
internal object Sizing {
    /**
     * Wie Android 12+ (RemoteViews.findBestSize): unter den Stufen, die in die Größe passen, die nächstgelegene;
     * passt keine, die kleinste.
     */
    fun pick(tiers: List<Tier>, w: Float, h: Float): Tier {
        fun fits(t: Tier) = t.minW <= w + 0.5f && t.minH <= h + 0.5f
        fun dist(t: Tier) = (w - t.minW) * (w - t.minW) + (h - t.minH) * (h - t.minH)
        return tiers.filter(::fits).minByOrNull(::dist) ?: tiers.minBy { it.minW * it.minH }
    }

    /** Gemeldete Größen in dp: ab Android 12 alle (Hoch- und Querformat), sonst aus min/max. Hochformat zuerst. */
    fun reported(opts: Bundle): List<SizeF> {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            @Suppress("DEPRECATION")
            val list = runCatching { opts.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES) }.getOrNull()
            if (!list.isNullOrEmpty()) return list.filter { it.width > 0f && it.height > 0f }
        }
        val minW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).toFloat()
        val maxW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH).toFloat()
        val minH = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT).toFloat()
        val maxH = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).toFloat()
        return listOfNotNull(
            SizeF(minW, maxH).takeIf { minW > 0f && maxH > 0f },
            SizeF(maxW, minH).takeIf { maxW > 0f && minH > 0f },
        )
    }

    /** Größe, mit der [tier] gerade gezeigt wird; wird es gerade nicht gezeigt, die übliche Größe. */
    fun frame(tier: Tier, tiers: List<Tier>, reported: List<SizeF>): Frame {
        val hit = reported.firstOrNull { pick(tiers, it.width, it.height) == tier }
        return if (hit != null) Frame(tier, hit.width, hit.height) else Frame(tier, tier.typW, tier.typH)
    }
}

// ------------------------------------------------------------ Farben & Hinweise

/** Farben und Helfer für einen Durchlauf (ein Snapshot, ein Hell/Dunkel-Zustand). */
internal class Kit(val ctx: Context, val s: Snap) {
    /** Die eine Akzentfarbe – die in der App gewählte, sonst Rubin. */
    val accent = s.color("accent") ?: ctx.getColor(R.color.widget_accent)

    /** Schrift/Symbol auf Akzentflächen (bei hellen Akzenten wie Lime dunkel). */
    val onAccent = s.color("onAccent") ?: ctx.getColor(R.color.widget_on_accent)

    /** Gold nur für Warnungen/Überschreitung. */
    val gold = ctx.getColor(R.color.widget_gold)
    val heroGold = ctx.getColor(R.color.widget_hero_gold)
    val text = ctx.getColor(R.color.widget_text)
    val card = ctx.getColor(R.color.widget_card)
    val heroText = ctx.getColor(R.color.widget_hero_text)
    val heroText2 = ctx.getColor(R.color.widget_hero_text2)

    /** Kurzer Wochentag für die Beschriftung („TRAINING · MO“). */
    val day: String = arrayOf("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")[LocalDate.now().dayOfWeek.value - 1]

    fun open(path: String, req: Int): PendingIntent = openApp(ctx, path, req)

    /**
     * Voraussetzungen prüfen. Fehlt etwas, kommt ein ruhiger Leerzustand mit einer Aktion zurück, sonst null.
     * [label] = Name des Widgets.
     */
    fun gate(
        label: String,
        nutrition: Boolean = false,
        watch: Boolean = false,
        hybrid: Boolean = false,
        data: Boolean = true,
    ): Face? = when {
        data && s.isEmpty -> Face.empty(label, open("/", Req.MODULES), "Öffne die App", "Dann zeigt das Widget deine Werte")
        nutrition && !s.bool("showNutrition", true) ->
            Face.empty(label, open("/profile?s=modules", Req.MODULES), "Ernährung ist aus", "Unter Profil → Bereiche einschalten")
        hybrid && !s.bool("showHybrid", true) ->
            Face.empty(label, open("/profile?s=modules", Req.MODULES), "Hybrid ist aus", "Unter Profil → Bereiche einschalten")
        watch && !s.bool("hasWatch", false) ->
            Face.empty(label, open("/profile?s=modules", Req.MODULES), "Uhr verbinden", "Profil → Bereiche → Smartwatch")
        else -> null
    }

    /** Ersatz, wenn beim Zeichnen etwas schiefgeht: ruhiger Hinweis, Tippen öffnet die App. */
    fun fallback(): RemoteViews = RemoteViews(ctx.packageName, R.layout.widget_fallback).also {
        it.setOnClickPendingIntent(android.R.id.background, open("/", Req.MODULES))
    }
}

// ------------------------------------------------------------ Basis

/**
 * Basis aller Widgets: liest den Snapshot und zeichnet bei Updates und Größenänderung neu – je Stufe ein Layout.
 * Fehler in einem Widget (oder einer Stufe) dürfen die anderen nicht stören: dann kommt der Leerzustand.
 */
abstract class BaseWidget : AppWidgetProvider() {
    /** Stufen, die das Widget kennt (aufsteigend). */
    internal abstract val tiers: List<Tier>

    /** Ein Layout für eine Stufe in der gegebenen Größe. */
    internal abstract fun build(k: Kit, f: Frame): RemoteViews

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val k = Kit(ctx, Snap.load(ctx))
        for (id in ids) push(k, mgr, id)
    }

    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle) {
        push(Kit(ctx, Snap.load(ctx)), mgr, id)
    }

    internal fun push(k: Kit, mgr: AppWidgetManager, id: Int) {
        runCatching { mgr.updateAppWidget(id, render(k, mgr.getAppWidgetOptions(id))) }
            .onFailure {
                Log.w("Widgets", "${javaClass.simpleName}: ${it.message}")
                runCatching { mgr.updateAppWidget(id, k.fallback()) }
            }
    }

    /** Ab Android 12 alle Stufen auf einmal (der Launcher wählt je Größe), davor die passende. */
    internal fun render(k: Kit, opts: Bundle): RemoteViews {
        val reported = Sizing.reported(opts)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return RemoteViews(tiers.associate { t -> t.size to safe(k, Sizing.frame(t, tiers, reported)) })
        }
        val size = reported.firstOrNull()
        val t = if (size != null) Sizing.pick(tiers, size.width, size.height) else tiers.first()
        return safe(k, if (size != null) Frame(t, size.width, size.height) else Frame(t, t.typW, t.typH))
    }

    private fun safe(k: Kit, f: Frame): RemoteViews = runCatching { build(k, f) }.getOrElse {
        Log.w("Widgets", "${javaClass.simpleName} ${f.tier}: ${it.message}")
        k.fallback()
    }
}

/** Widget, das seinen Inhalt als [Face] beschreibt; die Vorlagen XS/S/M/L zeigen davon, was in die Größe passt. */
abstract class FaceWidget : BaseWidget() {
    internal abstract fun face(k: Kit, f: Frame): Face

    override fun build(k: Kit, f: Frame): RemoteViews = k.render(face(k, f), f)
}
