package de.fitnessbuddy.app.widgets

import android.os.Build
import android.util.TypedValue
import android.widget.RemoteViews
import de.fitnessbuddy.app.R
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale
import kotlin.math.abs

/*
 * Aktions-Widgets: je Widget genau eine Sache, große Knöpfe (Kapseln ab 44 dp, Kacheln), ein Tipp
 * öffnet die App direkt im passenden Ablauf (Deep Link fitnessbuddy://open/…).
 */

/** Mahlzeit nach Uhrzeit: Frühstück bis 11, Mittag bis 15, Abend bis 21 Uhr, danach Snack. */
internal fun mealFor(hour: Int): String = when {
    hour < 11 -> "Frühstück"
    hour < 15 -> "Mittagessen"
    hour < 21 -> "Abendessen"
    else -> "Snack"
}

/** Nächster Wechsel der Mahlzeit (11, 15, 21 Uhr oder Mitternacht) in Epoch-ms. */
private fun nextMealChange(now: LocalDateTime = LocalDateTime.now()): Long {
    val next = listOf(11, 15, 21).firstOrNull { now.hour < it }
        ?.let { now.toLocalDate().atTime(it, 0) }
        ?: LocalDate.now().plusDays(1).atStartOfDay()
    return next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1_000
}

/** 82,4 */
private fun kg(v: Double) = String.format(Locale.GERMANY, "%.1f", v)

// ---------- Essen eintragen ----------

/**
 * Essen eintragen: 2×1 eine Kapsel (Auswahl), 4×1 vier Kacheln Foto · Sagen · Scannen · Suchen, 2×2 als Raster,
 * 4×2 Kacheln mit Kopfzeile (Mahlzeit, kcal übrig als Balken). Kacheln sind Kapseln; einzeilig ist die ganze
 * Karte eine Kapsel, ab zwei Zeilen eine Karte mit großem Radius.
 */
class FoodLogWidget : BaseWidget() {
    override val tiers = listOf(Tier.S, Tier.W, Tier.M, Tier.L)

    override fun build(k: Kit, f: Frame): RemoteViews {
        k.gate("Essen eintragen", nutrition = true, data = false)?.let { return k.render(it, f) }
        WidgetStore.scheduleRefresh(k.ctx, nextMealChange(), WidgetStore.REQ_REFRESH_MEAL)
        return when (f.tier) {
            Tier.S, Tier.XS -> single(k, f)
            Tier.W -> tiles(k, R.layout.widget_food_tiles, header = false, wide = true, f)
            Tier.M -> tiles(k, R.layout.widget_food_grid, header = f.h >= 150f, wide = f.w >= 200f, f)
            else -> tiles(k, R.layout.widget_food_tiles, header = f.h >= 118f, wide = true, f)
        }
    }

    /** kcal, die heute noch übrig sind (nur mit Ziel und wenn noch etwas übrig ist). */
    private fun kcalLeft(s: Snap): Int? {
        val target = s.int("kcalTarget", 0)
        if (target <= 0) return null
        return (target - (s.daily("kcalEaten") ?: 0)).takeIf { it > 0 }
    }

    private fun single(k: Kit, f: Frame): RemoteViews {
        val v = RemoteViews(k.ctx.packageName, R.layout.widget_food_s)
        v.show(R.id.plus_box, f.w >= 150f)
        val meal = mealFor(LocalDateTime.now().hour)
        v.setOnClickPendingIntent(android.R.id.background, k.open("/nutrition?add=menu", Req.FOOD_MENU))
        v.setContentDescription(android.R.id.background, "$meal eintragen")
        v.setInt(R.id.btn_bg, "setColorFilter", k.accent)
        v.setInt(R.id.plus, "setColorFilter", k.onAccent)
        v.setTextViewText(R.id.title, meal)
        v.setTextColor(R.id.title, k.onAccent)
        v.setTextViewText(R.id.sub, kcalLeft(k.s)?.let { "noch ${DE.format(it)} kcal" } ?: "eintragen")
        v.setTextColor(R.id.sub, k.onAccent)
        return v
    }

    private fun tiles(k: Kit, layout: Int, header: Boolean, wide: Boolean, f: Frame): RemoteViews {
        val v = RemoteViews(k.ctx.packageName, layout)
        val s = k.s
        // 4×1 bleibt Kapsel (Layout), 4×2 bekommt die normale runde Karte und hohe Kacheln wie im Bento
        if (layout == R.layout.widget_food_tiles && f.tier != Tier.W) {
            v.setInt(android.R.id.background, "setBackgroundResource", R.drawable.widget_bg_card)
            for (id in listOf(R.id.food_photo, R.id.food_voice, R.id.food_scan, R.id.food_search)) {
                v.setInt(id, "setBackgroundResource", R.drawable.widget_tile_sand_tall)
            }
        }
        // Ränder und Kopfzeile öffnen die Auswahl, die Kacheln direkt den Ablauf
        v.setOnClickPendingIntent(android.R.id.background, k.open("/nutrition?add=menu", Req.FOOD_MENU))
        v.setOnClickPendingIntent(R.id.food_photo, k.open("/nutrition?add=photo", Req.FOOD_PHOTO))
        v.setOnClickPendingIntent(R.id.food_voice, k.open("/nutrition?add=aitext", Req.FOOD_VOICE))
        v.setOnClickPendingIntent(R.id.food_scan, k.open("/nutrition?add=scan", Req.FOOD_SCAN))
        v.setOnClickPendingIntent(R.id.food_search, k.open("/nutrition?add=search", Req.FOOD_SEARCH))
        for (id in listOf(R.id.food_photo_icon, R.id.food_voice_icon, R.id.food_scan_icon, R.id.food_search_icon)) {
            v.setInt(id, "setColorFilter", k.accent)
        }

        if (header) {
            val meal = mealFor(LocalDateTime.now().hour)
            v.show(R.id.header, true)
            v.setTextViewText(R.id.label, if (wide) "$meal eintragen" else meal)
            val left = kcalLeft(s)
            v.text(R.id.corner, left?.let { "${DE.format(it)} kcal${if (wide) " übrig" else ""}" })
            val target = s.int("kcalTarget", 0)
            val eaten = s.daily("kcalEaten") ?: 0
            val bar = if (target > 0 && f.h >= 130f) Bar(ratio(eaten, target), over = eaten > target) else null
            k.slot(v, R.id.strip, bar, false, f.w - 32f, 8f)
        } else {
            v.show(R.id.header, false)
        }

        // KI-Knöpfe nur ausblenden, wenn die App ausdrücklich meldet, dass KI fehlt
        if (!s.bool("aiAvailable", true)) {
            if (layout == R.layout.widget_food_grid) {
                v.show(R.id.food_ai_row, false)
            } else {
                v.show(R.id.food_photo, false)
                v.show(R.id.food_voice, false)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    v.setViewLayoutMargin(R.id.food_scan, RemoteViews.MARGIN_START, 0f, TypedValue.COMPLEX_UNIT_DIP)
                }
            }
        }
        return v
    }
}

// ---------- Training starten ----------

/**
 * Training starten: dunkle Hauptfläche mit nächstem Training und großem Start-Knopf (Kapsel in Akzent).
 * 2×1 mit rundem Knopf, 4×2 dazu die Woche als Säulen.
 */
class TrainingStartWidget : FaceWidget() {
    override val tiers = listOf(Tier.S, Tier.M, Tier.L)

    override fun face(k: Kit, f: Frame): Face {
        val s = k.s
        val start = k.open("/", Req.TRAIN_START)
        // Die App meldet ein heutiges Training als „Erledigt ✓“ statt des nächsten Namens
        val next = s.str("nextWorkout")
        val done = s.bool("trainedToday", false) || next?.startsWith("Erledigt") == true
        val rest = !done && next == null && s.bool("restDay", false)
        val goal = s.int("weekGoal", 3).coerceAtLeast(1)
        val week = s.int("weekDone", 0).coerceAtLeast(0)
        val open = goal - week
        return Face("Training · ${k.day}", start).apply {
            dark = true
            title = when {
                done -> if (f.tier == Tier.S) "Geschafft!" else "Heute geschafft"
                next != null -> next
                rest -> "Ruhetag"
                s.isEmpty -> "Los geht's"
                else -> "Freies Training"
            }
            sub = when {
                s.isEmpty -> null
                open <= 0 -> "Wochenziel geschafft"
                done -> "Noch $open diese Woche"
                rest -> "Heute ist Erholung dran"
                else -> "Noch $open ${if (open == 1) "Training" else "Trainings"} offen"
            }
            action = Action(
                start,
                if (done) R.drawable.ic_widget_check else R.drawable.ic_widget_play,
                if (done) "Erledigt" else "Starten",
                if (done) "Training erledigt – öffnen" else "Training starten",
            )
            if (f.tier == Tier.L && !s.isEmpty) {
                sideLabel = "Diese Woche"
                sideCorner = "${week.coerceAtMost(99)}/$goal"
                side = k.weekCols()
                if (side == null) sideStrip = Segs(goal.coerceAtMost(12), week)
                stats = listOfNotNull(
                    s.int("streakWeeks", 0).takeIf { it > 0 }?.let { "$it Wo." to "Serie" },
                )
            }
        }
    }
}

// ---------- Gewicht eintragen ----------

/** Gewicht eintragen: letzter Wert groß, Verlauf der letzten 30 Tage als Linie, ein Tipp öffnet das Eintragen. */
class WeightWidget : FaceWidget() {
    override val tiers = listOf(Tier.XS, Tier.S, Tier.M, Tier.L)

    override fun face(k: Kit, f: Frame): Face {
        val s = k.s
        val open = k.open("/body?weigh=1", Req.WEIGHT)
        // Letztes Gewicht nur, wenn die App es mitschickt (sonst bleibt der Aufruf zum Wiegen)
        val last = s.num("weightKg")?.takeIf { it in 20.0..400.0 }
        val trend = s.nums("weightTrend")?.filter { it in 20.0..400.0 }?.takeLast(30)?.takeIf { it.size >= 2 }
        val line = trend?.let { t -> Line(t.map { it.toFloat() }) }
        val delta = trend?.let { it.last() - it.first() }
        return Face("Gewicht", open).apply {
            icon = R.drawable.ic_widget_scale
            if (last != null) {
                value = kg(last)
                unit = "kg"
            } else if (f.tier == Tier.XS) {
                value = "Wiegen"
            } else {
                title = "Jetzt wiegen"
            }
            sub = when {
                delta == null -> if (last != null) "Neu eintragen" else "Ein Tipp genügt"
                abs(delta) < 0.05 -> "gleich in 30 Tagen"
                else -> "${if (delta > 0) "+" else "−"}${kg(abs(delta))} kg in 30 Tagen"
            }
            action = Action(open, R.drawable.ic_widget_plus, "Eintragen", "Gewicht eintragen")
            desc = last?.let { "Gewicht ${kg(it)} kg. Tippen zum Eintragen." } ?: "Gewicht eintragen"
            if (f.tier == Tier.L) {
                sideLabel = "30 Tage"
                side = line
                stats = trend?.let { listOf("${kg(it.min())} kg" to "Tief", "${kg(it.max())} kg" to "Hoch") } ?: emptyList()
                if (trend == null) sideSub = "Verlauf ab zwei Messungen"
            } else {
                shape = line
            }
        }
    }
}
