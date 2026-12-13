package de.fitnessbuddy.app.widgets

import android.app.PendingIntent
import android.graphics.Bitmap
import android.os.SystemClock
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import de.fitnessbuddy.app.R
import kotlin.math.min
import kotlin.math.roundToInt

/*
 * Vorlagen der Widgets im App-Design „F2“ (docs/DESIGN.md, „Startbildschirm-Widgets“), alles weich gerundet:
 *   XS (1×1)  rund: Symbol, Zahl, Form
 *   S  (2×1)  Kapsel: Form links, Beschriftung + große Zahl, runder Knopf rechts
 *   M  (2×2)  Beschriftung, Form (wächst mit), große Zahl, Zeile, Knopf
 *   L  (4×2)  grauer Grund, links dunkle Hauptkachel (wie M), rechts weiße Karte mit Form und Kennzahlen
 * Ein Widget beschreibt seinen Inhalt einmal als [Face]; welche Teile in die Größe passen, entscheidet ein
 * Höhen-Budget hier – so füllt der Inhalt jede Größe, ohne abgeschnitten zu werden.
 */

/** Knopf. [primary] = Akzent (Kapsel oder rund), sonst kleiner dunkler Knopf in der Karte. */
internal class Action(
    val intent: PendingIntent,
    val icon: Int,
    val text: String,
    val desc: String = text,
    val primary: Boolean = true,
)

/** Formen statt Text (DESIGN.md „Daten zeigen“). */
internal sealed interface Shape

/** Halbkreis-Tacho (Fortschritt zum Tagesziel). */
internal class Gauge(val pct: Float, val over: Boolean = false) : Shape

/** Ring (Fortschritt, klein). */
internal class Ring(val pct: Float) : Shape

/** Füllbalken. */
internal class Bar(val pct: Float, val over: Boolean = false) : Shape

/** Segmente (Mengen in Portionen, z. B. Gläser Wasser). */
internal class Segs(val total: Int, val done: Int) : Shape

/** Eine Säule: Höhe 0–1, Akzent (heute/erledigt), Beschriftung darunter. */
internal class Col(val level: Float, val accent: Boolean = false, val label: String? = null, val strong: Boolean = false)

/** Säulen (Woche, Verlauf). */
internal class Cols(val cols: List<Col>) : Shape

/** Zeile mit Name, Wert und dünnem Balken. */
internal class Meter(val label: String, val value: String, val pct: Float, val over: Boolean = false)

internal class Meters(val items: List<Meter>) : Shape

/** Verlauf als Linie (Gewicht), letzter Punkt in Akzent. */
internal class Line(val values: List<Float>) : Shape

/** Bild (Buddy, Wettersymbol), eingepasst. */
internal class Pic(val bitmap: Bitmap) : Shape

/** Inhalt eines Widgets, unabhängig von der Größe. Was fehlt, bleibt null und wird ausgeblendet. */
internal class Face(val label: String, val click: PendingIntent) {
    /** Große Zahl (App-Schrift) mit kleiner Einheit; [over] = Gold (über dem Ziel, Warnung). */
    var value: String? = null
    var unit: String? = null
    var over = false

    /** Statt Zahl ein Countdown bis zu diesem Zeitpunkt (ms). */
    var countdownTo: Long? = null

    /** Statt Zahl ein Text (z. B. nächstes Training); [titleSp] kleiner für längere Sätze (Buddy). */
    var title: String? = null
    var titleSp = 17f
    var sub: String? = null

    /** Klein rechts neben der Beschriftung (M/L). */
    var corner: String? = null

    /** Hauptform; in S links (Tacho, Ring, Bild), in M/L in der Mitte. Balken/Segmente gelten als [strip]. */
    var shape: Shape? = null

    /** Flache Form unter der Zahl (Balken, Segmente). */
    var strip: Shape? = null

    /** Kleine Form links neben der Zahl (S: links, M/L: vor der Zahl), z. B. Wettersymbol. */
    var lead: Shape? = null
    var action: Action? = null

    /** Ganze Karte dunkel (Hauptfläche) – für Widgets, die selbst die Hauptsache sind. */
    var dark = false

    /** Symbol in XS. */
    var icon: Int? = null

    /** Vorlesetext für das ganze Widget (TalkBack). */
    var desc: String? = null

    /** Rechte Karte in L. */
    var sideLabel: String? = null
    var sideCorner: String? = null
    var side: Shape? = null
    var sideTitle: String? = null
    var sideSub: String? = null
    var sideStrip: Shape? = null
    var stats: List<Pair<String, String>> = emptyList()
    var sideAction: Action? = null

    /** Leerzustand: eine ruhige Zeile mit Hinweis statt Inhalt. */
    var emptyTitle: String? = null
    var emptyHint: String? = null

    companion object {
        fun empty(label: String, click: PendingIntent, title: String, hint: String?) = Face(label, click).apply {
            emptyTitle = title
            emptyHint = hint
        }
    }
}

private val Shape.round get() = this is Gauge || this is Ring || this is Pic
private val Shape.flat get() = this is Bar || this is Segs

/** Form für die Mitte (bzw. links in S). */
private val Face.visual get() = shape?.takeIf { !it.flat }

/** Flache Form unter der Zahl. */
private val Face.flat get() = strip ?: shape?.takeIf { it.flat }

/** Ungefähre Höhe einer großen Zahl in dp (Ziffernhöhe + Unterlänge der Einheit). */
private fun numH(sp: Float) = sp * 0.88f + 2f

/** Grobe Breite einer Zahl mit Einheit in dp (für die Entscheidung, ob die Einheit noch passt). */
private fun numW(face: Face, sp: Float) = (face.value?.length ?: 0) * sp * 0.5f + (face.unit?.let { it.length * 5.6f + 4f } ?: 0f)

/** Füllstand 0–1 → Drawable-Level; ein kleiner Rest bleibt sichtbar. */
private fun lvl(p: Float): Int = if (p.isNaN() || p <= 0f) 0 else (p.coerceIn(0.04f, 1f) * 10_000).roundToInt()

internal fun RemoteViews.show(id: Int, on: Boolean) = setViewVisibility(id, if (on) View.VISIBLE else View.GONE)

internal fun RemoteViews.text(id: Int, t: CharSequence?) {
    if (t.isNullOrEmpty()) {
        show(id, false)
    } else {
        setTextViewText(id, t)
        show(id, true)
    }
}

internal fun Kit.render(face: Face, f: Frame): RemoteViews = when (f.tier) {
    Tier.XS -> tiny(face, f)
    Tier.S, Tier.W -> small(face, f)
    Tier.M -> medium(face, f)
    Tier.L, Tier.XL -> large(face, f)
}

// ------------------------------------------------------------ Vorlagen

private fun Kit.base(layout: Int, face: Face): RemoteViews = RemoteViews(ctx.packageName, layout).also { v ->
    v.setOnClickPendingIntent(android.R.id.background, face.click)
}

/** Leerzustand zeigen. true = fertig. */
private fun Kit.empty(v: RemoteViews, face: Face, label: Boolean): Boolean {
    val title = face.emptyTitle ?: return false
    v.show(R.id.content, false)
    v.show(R.id.empty, true)
    v.text(R.id.empty_label, face.label.takeIf { label })
    v.setTextViewText(R.id.empty_title, title)
    v.text(R.id.empty_hint, face.emptyHint)
    return true
}

/** Karte (Vorlage S/M) auf dunkle Hauptfläche umstellen; [row] = einzeilig (Kapsel). */
private fun Kit.heroize(v: RemoteViews, row: Boolean) {
    v.setInt(android.R.id.background, "setBackgroundResource", if (row) R.drawable.widget_bg_hero_row else R.drawable.widget_bg_hero)
    v.setTextColor(R.id.label, heroText2)
    v.setTextColor(R.id.corner, heroText2)
    v.setTextColor(R.id.title, heroText)
    v.setTextColor(R.id.sub, heroText2)
    v.setTextColor(R.id.timer, heroText)
}

/** XS (1×1): Symbol, Zahl, darunter eine flache Form. */
private fun Kit.tiny(face: Face, f: Frame): RemoteViews {
    val v = base(R.layout.widget_xs, face)
    face.desc?.let { v.setContentDescription(android.R.id.background, it) }
    if (empty(v, face, label = false)) {
        v.setTextViewTextSize(R.id.empty_title, TypedValue.COMPLEX_UNIT_SP, 12f)
        v.show(R.id.empty_hint, false)
        return v
    }
    var room = f.h - 20f
    val sp = if (f.w < 72f) 15f else 18f
    num(v, R.id.num, face, sp, unitSp = 10f, onDark = false, xmlDark = false)
    room -= numH(sp)
    val icon = face.icon
    if (icon != null && room >= 20f) {
        v.setImageViewResource(R.id.icon, icon)
        v.setInt(R.id.icon, "setColorFilter", accent)
        v.show(R.id.icon, true)
        room -= 20f
    }
    val flat = face.flat
    if (flat != null && room >= 14f) slot(v, R.id.strip, flat, false, f.w - 32f, 10f)
    return v
}

/** S (2×1, Kapsel): Form links, Beschriftung + Zahl (oder Text), Zeile oder flache Form, runder Knopf rechts. */
private fun Kit.small(face: Face, f: Frame): RemoteViews {
    val v = base(R.layout.widget_s, face)
    face.desc?.let { v.setContentDescription(android.R.id.background, it) }
    if (empty(v, face, label = f.h >= 90f)) {
        // Eine Zeile: Hinweis nur, wenn Platz ist
        val px = ctx.resources.displayMetrics.density
        v.setViewPadding(R.id.empty_body, (20 * px).toInt(), (6 * px).toInt(), (16 * px).toInt(), (6 * px).toInt())
        v.setInt(R.id.empty_title, "setMaxLines", 1)
        v.setInt(R.id.empty_hint, "setMaxLines", 1)
        if (f.h < 66f) v.show(R.id.empty_hint, false)
        return v
    }
    val dark = face.dark
    if (dark) heroize(v, row = true)

    val action = face.action
    val lead = (face.lead ?: face.visual?.takeIf { it.round })
        ?.takeIf { f.w >= (if (action != null) 190f else 140f) && f.h >= 48f }
    slot(v, R.id.lead, lead, dark, 40f, 40f)

    var room = f.h - 16f
    val sp = if (f.h < 64f) 20f else 24f
    // Platz für die Zahl: ohne Form links und ohne Knopf mehr; passt die Einheit nicht, entfällt sie
    val textW = f.w - 38f - (if (lead != null) 52f else 0f) - (if (action != null) 48f else 0f)
    when {
        face.value != null -> {
            val unit = face.unit.takeIf { numW(face, sp) <= textW }
            num(v, R.id.num, face, sp, unit = unit, onDark = dark, xmlDark = false)
            room -= numH(sp)
        }
        face.countdownTo != null -> {
            v.show(R.id.num, false)
            timer(v, R.id.timer, face.countdownTo, sp - 2f)
            room -= sp + 2f
        }
        else -> {
            v.show(R.id.num, false)
            v.text(R.id.title, face.title)
            room -= 20f
        }
    }
    val flat = face.flat
    val strip = flat != null && room >= 15f
    if (strip) room -= 15f
    val label = face.label.isNotBlank() && room >= 17f
    if (label) room -= 17f
    val sub = !strip && face.sub != null && room >= 19f
    v.text(R.id.label, face.label.takeIf { label })
    v.text(R.id.sub, face.sub.takeIf { sub })
    slot(v, R.id.strip, flat.takeIf { strip }, dark, textW, 10f)

    // Knopf rund (Akzent bzw. dunkel); nur in breiten Zeilen als dunkle Kapsel mit Text
    if (action != null) {
        when {
            action.primary || dark -> round(v, action)
            f.w >= 200f -> ink(v, action, withText = true)
            else -> round(v, action, ink = true)
        }
    }
    return v
}

/** M (2×2): Beschriftung oben, Form in der Mitte, Zahl, Zeile, flache Form, Knopf unten. */
private fun Kit.medium(face: Face, f: Frame): RemoteViews {
    val v = base(R.layout.widget_m, face)
    face.desc?.let { v.setContentDescription(android.R.id.background, it) }
    if (empty(v, face, label = true)) return v
    if (face.dark) heroize(v, row = false)
    main(v, face, f.w - 36f, f.h - 36f, face.dark, xmlDark = false, inkAllowed = !face.dark)
    return v
}

/** L (4×2): links dunkle Hauptkachel, rechts weiße Karte. */
private fun Kit.large(face: Face, f: Frame): RemoteViews {
    val v = base(R.layout.widget_l, face)
    face.desc?.let { v.setContentDescription(android.R.id.background, it) }
    if (empty(v, face, label = true)) return v
    // Grund 8 dp rundum und zwischen den Kacheln, Kacheln 16 dp Innenabstand
    val tileW = (f.w - 24f) / 2f
    val tileH = f.h - 16f
    main(v, face, tileW - 32f, tileH - 32f, dark = true, xmlDark = true, inkAllowed = false)
    side(v, face, tileW - 32f, tileH - 32f)
    return v
}

/**
 * Hauptinhalt (Vorlage M bzw. Hauptkachel in L) nach Höhen-Budget: Beschriftung und Zahl immer, dann Knopf,
 * Text, flache Form, Form in der Mitte, zuletzt die Nebenzeile. [w]/[h] = Innenmaße in dp.
 */
private fun Kit.main(v: RemoteViews, face: Face, w: Float, h: Float, dark: Boolean, xmlDark: Boolean, inkAllowed: Boolean) {
    var room = h - 6f // Abstand über der Form in der Mitte
    v.text(R.id.label, face.label)

    // Knopf: groß unten (Kapsel / dunkler Knopf) oder rund neben der Beschriftung
    val action = face.action
    val extra = if (face.visual != null) 50f else 0f
    val ink = action != null && !action.primary && inkAllowed && h >= 100f + extra
    val capsule = action != null && !ink && h >= 110f + extra
    val round = action != null && !ink && !capsule
    room -= if (round) 40f else 16f
    if (action != null) {
        when {
            capsule -> capsule(v, action).also { room -= 54f }
            ink -> ink(v, action, withText = true).also { room -= 54f }
            else -> round(v, action)
        }
    }
    v.show(R.id.foot, capsule || ink)
    v.text(R.id.corner, face.corner.takeIf { w >= (if (round) 150f else 110f) })

    // Zahl: im Tacho, sonst darunter
    val visual = face.visual
    val sp = when {
        w < 100f || h < 96f -> 26f
        w < 140f || h < 120f -> 30f
        else -> 34f
    }
    val inGauge = visual is Gauge && face.value != null && room >= 62f
    when {
        inGauge -> v.show(R.id.numrow, false)
        face.value != null -> {
            val unit = face.unit.takeIf { numW(face, sp) <= w - (if (face.lead != null) 38f else 0f) }
            num(v, R.id.num, face, sp, unit = unit, onDark = dark, xmlDark = xmlDark)
            slot(v, R.id.numlead, face.lead, dark, 30f, 30f)
            room -= maxOf(numH(sp), if (face.lead != null) 30f else 0f) + 8f
        }
        face.countdownTo != null -> {
            v.show(R.id.num, false)
            timer(v, R.id.timer, face.countdownTo, sp - 2f)
            room -= sp + 8f
        }
        else -> v.show(R.id.numrow, false)
    }

    // Text (z. B. nächstes Training): so viele Zeilen, wie Platz ist (Form in der Mitte behält etwas)
    val lineH = face.titleSp * 1.15f
    val keep = when (visual) {
        null -> 0f
        is Pic -> 60f
        else -> 44f
    }
    val fit = ((room - 6f - keep) / lineH).toInt().coerceAtMost(if (face.titleSp < 16f && visual == null) 3 else 2)
    // Eine Zeile Text hat Vorrang vor der Form in der Mitte
    val lines = if (fit < 1 && room - 6f >= lineH) 1 else fit
    if (face.title != null && lines >= 1) {
        v.setInt(R.id.title, "setMaxLines", lines)
        v.setTextViewTextSize(R.id.title, TypedValue.COMPLEX_UNIT_SP, face.titleSp)
        v.text(R.id.title, face.title)
        room -= 6f + lines * lineH
    } else {
        v.show(R.id.title, false)
    }

    val flat = face.flat
    val strip = flat != null && room >= 22f
    if (strip) room -= 22f
    slot(v, R.id.strip, flat.takeIf { strip }, dark, w, 10f)

    // Nebenzeile nur, wenn die Form in der Mitte danach noch gut aussieht (Tacho/Ring/Bild brauchen mehr)
    val keepVisual = when (visual) {
        null -> 0f
        is Gauge, is Ring, is Pic -> 52f
        else -> 36f
    }
    val sub = face.sub != null && room - 20f >= keepVisual
    if (sub) room -= 20f
    v.text(R.id.sub, face.sub.takeIf { sub })

    // Form in der Mitte bekommt den Rest (sonst bleibt der Platz als Abstand oben)
    val minVisual = if (visual is Cols || visual is Line) 28f else 34f
    if (visual != null && room >= minVisual) {
        slot(v, R.id.visual, visual, dark, w, room - 6f, center = face.takeIf { inGauge }, keep = true)
    } else {
        slot(v, R.id.visual, null, dark, w, room, keep = true)
        if (inGauge) num(v, R.id.num, face, sp, onDark = dark, xmlDark = xmlDark).also { v.show(R.id.numrow, true) }
    }
}

/** Rechte Karte in L: Beschriftung, Form (Rest der Höhe), Text, flache Form, Kennzahlen, kleiner Knopf. */
private fun Kit.side(v: RemoteViews, face: Face, w: Float, h: Float) {
    val head = face.sideLabel != null || face.sideCorner != null
    var room = if (head) h - 16f else h + 8f
    v.show(R.id.side_head, head)
    v.text(R.id.side_label, face.sideLabel ?: "")
    v.text(R.id.side_corner, face.sideCorner)
    face.sideAction?.let {
        ink(v, it, withText = true)
        v.show(R.id.side_foot, true)
        room -= 54f
    }
    if (face.stats.isNotEmpty() && room >= 36f) {
        stats(v, face.stats.take(if (w >= 130f) 3 else 2))
        room -= 40f
    } else {
        v.show(R.id.stats, false)
    }
    val strip = face.sideStrip?.takeIf { room >= 22f }
    if (strip != null) room -= 22f
    slot(v, R.id.side_strip, strip, false, w, 10f)
    // Nebenzeile vor dem Titel einplanen; der Titel nimmt so viele Zeilen, wie dann noch passen
    val sideSub = face.sideSub != null && room >= 20f
    if (sideSub) room -= 20f
    v.text(R.id.side_sub, face.sideSub.takeIf { sideSub })
    if (face.sideTitle != null && room >= 22f) {
        val lines = if (face.side == null && room >= 60f) 3 else if (room >= 44f) 2 else 1
        v.setInt(R.id.side_title, "setMaxLines", lines)
        v.text(R.id.side_title, face.sideTitle)
        room -= 4f + lines * 19f
    }
    val shape = face.side?.takeIf { room >= 28f }
    slot(v, R.id.side_visual, shape, false, w, room - 8f, keep = true)
}

// ------------------------------------------------------------ Bausteine

/** Große Zahl als Bild in der App-Schrift. Auf dunkler Fläche hell, über dem Ziel gold. */
private fun Kit.num(
    v: RemoteViews,
    id: Int,
    face: Face,
    sp: Float,
    unit: String? = face.unit,
    unitSp: Float = 13f,
    onDark: Boolean,
    xmlDark: Boolean,
): Boolean {
    val value = face.value
    if (value == null) {
        v.show(id, false)
        return false
    }
    v.setImageViewBitmap(id, WidgetArt.number(ctx, value, unit, sp, unitSp))
    v.setContentDescription(id, listOfNotNull(value, face.unit).joinToString(" "))
    when {
        face.over -> v.setInt(id, "setColorFilter", if (onDark) heroGold else gold)
        onDark && !xmlDark -> v.setInt(id, "setColorFilter", heroText)
    }
    v.show(id, true)
    return true
}

private fun timer(v: RemoteViews, id: Int, to: Long?, sp: Float) {
    if (to == null) return v.show(id, false)
    v.setChronometer(id, SystemClock.elapsedRealtime() + (to - System.currentTimeMillis()), null, true)
    v.setChronometerCountDown(id, true)
    v.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, sp)
    v.show(id, true)
}

/** Runder Knopf: Akzent, mit [ink] dunkel wie die Kapsel in Karten (im Dunkelmodus hell). */
private fun Kit.round(v: RemoteViews, a: Action, ink: Boolean = false) {
    v.setInt(R.id.round_bg, "setColorFilter", if (ink) text else accent)
    v.setImageViewResource(R.id.round_icon, a.icon)
    v.setInt(R.id.round_icon, "setColorFilter", if (ink) card else onAccent)
    v.setOnClickPendingIntent(R.id.round, a.intent)
    v.setContentDescription(R.id.round, a.desc)
    v.show(R.id.round, true)
}

private fun Kit.capsule(v: RemoteViews, a: Action) {
    v.setInt(R.id.btn_bg, "setColorFilter", accent)
    v.setImageViewResource(R.id.btn_icon, a.icon)
    v.setInt(R.id.btn_icon, "setColorFilter", onAccent)
    v.setTextViewText(R.id.btn_text, a.text)
    v.setTextColor(R.id.btn_text, onAccent)
    v.setOnClickPendingIntent(R.id.btn, a.intent)
    v.setContentDescription(R.id.btn, a.desc)
    v.show(R.id.btn, true)
}

private fun ink(v: RemoteViews, a: Action, withText: Boolean) {
    v.setImageViewResource(R.id.ink_icon, a.icon)
    v.text(R.id.ink_text, a.text.takeIf { withText })
    v.setOnClickPendingIntent(R.id.ink, a.intent)
    v.setContentDescription(R.id.ink, a.desc)
    v.show(R.id.ink, true)
}

private fun Kit.stats(v: RemoteViews, items: List<Pair<String, String>>) {
    v.removeAllViews(R.id.stats)
    for ((value, label) in items) {
        val st = RemoteViews(ctx.packageName, R.layout.widget_x_stat)
        st.setTextViewText(R.id.stat_value, value)
        st.setTextViewText(R.id.stat_label, label)
        v.addView(R.id.stats, st)
    }
    v.show(R.id.stats, items.isNotEmpty())
}

/**
 * Form in einen Platzhalter setzen. Ohne Form (oder wenn das Zeichnen scheitert) bleibt er leer – mit [keep]
 * als Abstand, sonst ausgeblendet. [w]/[h] = ungefähre Größe in dp (für die Schärfe der Bilder).
 */
internal fun Kit.slot(
    v: RemoteViews,
    id: Int,
    shape: Shape?,
    dark: Boolean,
    w: Float,
    h: Float,
    center: Face? = null,
    keep: Boolean = false,
) {
    v.removeAllViews(id)
    val child = shape?.let { runCatching { shapeView(it, dark, w.coerceAtLeast(16f), h.coerceAtLeast(8f), center) }.getOrNull() }
    if (child != null) v.addView(id, child)
    v.show(id, child != null || keep)
}

private fun Kit.shapeView(sh: Shape, dark: Boolean, w: Float, h: Float, center: Face?): RemoteViews {
    val pkg = ctx.packageName
    return when (sh) {
        is Bar -> RemoteViews(pkg, R.layout.widget_x_bar).also { bar(it, R.id.track, R.id.fill, sh.pct, sh.over, dark) }
        is Segs -> segs(sh, dark, w)
        is Cols -> cols(sh, dark, labels = h >= 40f, w, h)
        is Meters -> RemoteViews(pkg, R.layout.widget_x_meters).also { box ->
            for (m in sh.items) {
                val row = RemoteViews(pkg, R.layout.widget_x_meter)
                row.setTextViewText(R.id.m_label, m.label)
                row.setTextViewText(R.id.m_value, m.value)
                if (dark) {
                    row.setTextColor(R.id.m_label, heroText2)
                    row.setTextColor(R.id.m_value, heroText)
                }
                bar(row, R.id.m_track, R.id.m_fill, m.pct, m.over, dark)
                box.addView(R.id.meters, row)
            }
        }
        is Gauge -> RemoteViews(pkg, R.layout.widget_x_gauge).also { g ->
            if (dark) g.setImageViewResource(R.id.g_track, R.drawable.widget_gauge_track_hero)
            val gw = min(w, h / 0.56f).coerceIn(24f, 260f)
            val color = if (sh.over) (if (dark) heroGold else gold) else accent
            g.setImageViewBitmap(R.id.g_fill, WidgetArt.gauge(ctx, gw, sh.pct, color))
            val value = center?.value
            if (value != null) {
                val sp = (gw * 0.2f).coerceIn(16f, 36f)
                g.setImageViewBitmap(R.id.g_num, WidgetArt.number(ctx, value, null, sp))
                g.setContentDescription(R.id.g_num, listOfNotNull(value, center.unit).joinToString(" "))
                when {
                    center.over -> g.setInt(R.id.g_num, "setColorFilter", if (dark) heroGold else gold)
                    dark -> g.setInt(R.id.g_num, "setColorFilter", heroText)
                }
                g.text(R.id.g_unit, center.unit.takeIf { gw >= 90f })
                if (dark) g.setTextColor(R.id.g_unit, heroText2)
                g.show(R.id.g_center, true)
            }
        }
        is Ring -> RemoteViews(pkg, R.layout.widget_x_ring).also { r ->
            if (dark) r.setImageViewResource(R.id.r_track, R.drawable.widget_ring_track_hero)
            r.setImageViewBitmap(R.id.r_fill, WidgetArt.ring(ctx, min(w, h).coerceIn(20f, 200f), sh.pct, accent))
        }
        is Line -> RemoteViews(pkg, R.layout.widget_x_line).also { l ->
            val (ink, dot) = WidgetArt.line(ctx, w, h, sh.values, accent)
            l.setImageViewBitmap(R.id.line_ink, ink)
            l.setImageViewBitmap(R.id.line_dot, dot)
            if (dark) l.setInt(R.id.line_ink, "setColorFilter", heroText)
        }
        is Pic -> RemoteViews(pkg, R.layout.widget_x_image).also {
            it.setImageViewBitmap(R.id.img, sh.bitmap)
        }
    }
}

private fun Kit.bar(v: RemoteViews, track: Int, fill: Int, pct: Float, over: Boolean, dark: Boolean) {
    if (dark) v.setImageViewResource(track, R.drawable.widget_cap_track_hero)
    v.setInt(fill, "setColorFilter", if (over) (if (dark) heroGold else gold) else accent)
    v.setInt(fill, "setImageLevel", lvl(pct))
}

/**
 * Segmente als Kapseln (4 dp Abstand). Würden sie schmaler als 8 dp (fast Striche), kommt stattdessen ein
 * durchgehender runder Balken – keine kleinteiligen Kanten.
 */
private fun Kit.segs(sh: Segs, dark: Boolean, w: Float): RemoteViews {
    val pkg = ctx.packageName
    val n = sh.total.coerceIn(1, 12)
    val done = sh.done.coerceIn(0, n)
    if ((w - (n - 1) * 4f) / n < 8f) {
        return RemoteViews(pkg, R.layout.widget_x_bar).also { bar(it, R.id.track, R.id.fill, done / n.toFloat(), false, dark) }
    }
    val box = RemoteViews(pkg, R.layout.widget_x_segs)
    for (i in 0 until n) {
        val seg = RemoteViews(pkg, R.layout.widget_x_seg)
        if (i < done) {
            seg.setImageViewResource(R.id.seg, R.drawable.widget_seg)
            seg.setInt(R.id.seg, "setColorFilter", accent)
        } else if (dark) {
            seg.setImageViewResource(R.id.seg, R.drawable.widget_seg_track_hero)
        }
        box.addView(R.id.segs, seg)
    }
    return box
}

/**
 * Säulen als Kapseln wie WeekBars in der App (6 dp Abstand). Jede Säule ist mindestens so hoch wie breit,
 * leere Tage werden so zu Punkten statt zu flachen Strichen. [w]/[h] = Platz in dp.
 */
private fun Kit.cols(sh: Cols, dark: Boolean, labels: Boolean, w: Float, h: Float): RemoteViews {
    val pkg = ctx.packageName
    val box = RemoteViews(pkg, R.layout.widget_x_cols)
    val n = sh.cols.size.coerceAtLeast(1)
    val colW = (w - (n - 1) * 6f) / n
    val colH = (if (labels) h - 15f else h).coerceAtLeast(1f)
    val dot = (colW / colH).coerceIn(0.08f, 1f)
    for (c in sh.cols) {
        val col = RemoteViews(pkg, R.layout.widget_x_col)
        when {
            c.accent -> {
                col.setImageViewResource(R.id.col_fill, R.drawable.widget_fill_v)
                col.setInt(R.id.col_fill, "setColorFilter", accent)
            }
            dark -> col.setImageViewResource(R.id.col_fill, R.drawable.widget_fill_v_bar_hero)
        }
        col.setInt(R.id.col_fill, "setImageLevel", lvl(c.level.coerceAtLeast(dot)))
        if (labels && c.label != null) {
            col.text(R.id.col_day, c.label)
            when {
                c.strong -> col.setTextColor(R.id.col_day, if (dark) heroText else text)
                dark -> col.setTextColor(R.id.col_day, heroText2)
            }
        }
        box.addView(R.id.cols, col)
    }
    return box
}
