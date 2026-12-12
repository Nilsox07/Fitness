package de.fitnessbuddy.app.widgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Wettersymbole für das Laufwetter. Auf der dunklen Hauptfläche in einem Bild (Linien weiß, Sonne gold).
 * Auf weißen Karten in zwei Ebenen ([Layer.INK] wird per Tint in Textfarbe gefärbt, [Layer.GOLD] bleibt gold),
 * damit die Symbole Hell/Dunkel folgen.
 */
internal object WeatherArt {
    private const val MAX_PX = 400f

    enum class Layer { ALL, INK, GOLD }

    private fun bmp(ctx: Context, wDp: Float, hDp: Float): Triple<Bitmap, Canvas, Float> {
        val sc = min(ctx.resources.displayMetrics.density * 1.0f, MAX_PX / max(wDp, hDp))
        val b = Bitmap.createBitmap((wDp * sc).roundToInt().coerceAtLeast(1), (hDp * sc).roundToInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
        return Triple(b, Canvas(b), sc)
    }

    /** Pinsel je Ebene: Linien/Wolken ([gold] = false) bzw. Sonne/Blitz; was nicht zur Ebene gehört, entfällt. */
    private class Pens(val ink: Int, val gold: Int, val layer: Layer) {
        fun ink(fill: Boolean = true, stroke: Float = 0f): Paint? = when (layer) {
            Layer.GOLD -> if (fill) p(Color.BLACK, true, stroke).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR) } else null
            else -> p(ink, fill, stroke)
        }

        fun gold(fill: Boolean = true, stroke: Float = 0f): Paint? = if (layer == Layer.INK) null else p(gold, fill, stroke)
    }

    private fun p(color: Int, fill: Boolean = true, stroke: Float = 0f) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        this.color = color
        style = if (fill) Paint.Style.FILL else Paint.Style.STROKE
        strokeWidth = stroke
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    /** Wettersymbol nach Bright-Sky-Code (clear-day, rain, …); unbekannt = Wolke. */
    fun icon(ctx: Context, sizeDp: Float, code: String?, ink: Int, gold: Int, layer: Layer = Layer.ALL): Bitmap {
        val (b, c, sc) = bmp(ctx, sizeDp, sizeDp)
        val s = sizeDp * sc
        val pen = Pens(ink, gold, layer)
        val soft = WidgetArt.alpha(ink, 0.85f * Color.alpha(ink) / 255f)
        val softPen = Pens(soft, gold, layer)
        when (code) {
            "clear-day" -> sun(c, s / 2, s / 2, s * 0.22f, s, pen)
            "clear-night" -> moon(c, s / 2, s / 2, s * 0.3f, pen)
            "partly-cloudy-day" -> {
                sun(c, s * 0.64f, s * 0.36f, s * 0.15f, s * 0.7f, pen)
                cloud(c, s * 0.08f, s * 0.38f, s * 0.78f, s * 0.42f, pen)
            }
            "partly-cloudy-night" -> {
                moon(c, s * 0.66f, s * 0.34f, s * 0.2f, softPen)
                cloud(c, s * 0.08f, s * 0.38f, s * 0.78f, s * 0.42f, pen)
            }
            "fog" -> pen.ink(false, s * 0.08f)?.let { pl ->
                for (i in 0..2) c.drawLine(s * (0.18f + i * 0.05f), s * (0.36f + i * 0.16f), s * (0.82f - i * 0.05f), s * (0.36f + i * 0.16f), pl)
            }
            "wind" -> pen.ink(false, s * 0.08f)?.let { pl ->
                c.drawLine(s * 0.15f, s * 0.35f, s * 0.7f, s * 0.35f, pl)
                c.drawLine(s * 0.15f, s * 0.52f, s * 0.85f, s * 0.52f, pl)
                c.drawLine(s * 0.15f, s * 0.69f, s * 0.6f, s * 0.69f, pl)
            }
            "rain", "sleet", "snow", "hail", "thunderstorm" -> {
                cloud(c, s * 0.1f, s * 0.12f, s * 0.8f, s * 0.42f, pen)
                val y0 = s * 0.66f
                when (code) {
                    "rain" -> softPen.ink(false, s * 0.07f)?.let { pl ->
                        for (i in 0..2) {
                            val x = s * (0.3f + i * 0.2f)
                            c.drawLine(x, y0, x - s * 0.06f, y0 + s * 0.2f, pl)
                        }
                    }
                    "thunderstorm" -> pen.gold()?.let { pg ->
                        val path = Path().apply {
                            moveTo(s * 0.55f, y0 - s * 0.04f)
                            lineTo(s * 0.4f, y0 + s * 0.14f)
                            lineTo(s * 0.52f, y0 + s * 0.14f)
                            lineTo(s * 0.44f, y0 + s * 0.3f)
                            lineTo(s * 0.64f, y0 + s * 0.08f)
                            lineTo(s * 0.52f, y0 + s * 0.08f)
                            close()
                        }
                        c.drawPath(path, pg)
                    }
                    else -> softPen.ink()?.let { pd ->
                        for (i in 0..2) c.drawCircle(s * (0.3f + i * 0.2f), y0 + s * (if (i == 1) 0.16f else 0.08f), s * 0.05f, pd)
                    }
                }
            }
            else -> cloud(c, s * 0.08f, s * 0.24f, s * 0.84f, s * 0.48f, pen)
        }
        return b
    }

    private fun sun(c: Canvas, cx: Float, cy: Float, r: Float, s: Float, pen: Pens) {
        val ray = pen.gold(false, s * 0.06f) ?: return
        for (i in 0 until 8) {
            val a = Math.PI / 4 * i
            c.drawLine(
                cx + (r * 1.45f * cos(a)).toFloat(), cy + (r * 1.45f * sin(a)).toFloat(),
                cx + (r * 1.95f * cos(a)).toFloat(), cy + (r * 1.95f * sin(a)).toFloat(), ray,
            )
        }
        c.drawCircle(cx, cy, r, pen.gold() ?: return)
    }

    private fun moon(c: Canvas, cx: Float, cy: Float, r: Float, pen: Pens) {
        val full = Path().apply { addCircle(cx, cy, r, Path.Direction.CW) }
        val cut = Path().apply { addCircle(cx + r * 0.55f, cy - r * 0.35f, r * 0.85f, Path.Direction.CW) }
        full.op(cut, Path.Op.DIFFERENCE)
        c.drawPath(full, pen.ink() ?: return)
    }

    /** Wolke im Rechteck (x, y, Breite, Höhe). */
    private fun cloud(c: Canvas, x: Float, y: Float, w: Float, h: Float, pen: Pens) {
        val path = Path().apply {
            addRoundRect(RectF(x, y + h * 0.45f, x + w, y + h), h * 0.28f, h * 0.28f, Path.Direction.CW)
            addCircle(x + w * 0.32f, y + h * 0.5f, h * 0.32f, Path.Direction.CW)
            addCircle(x + w * 0.6f, y + h * 0.38f, h * 0.38f, Path.Direction.CW)
        }
        c.drawPath(path, pen.ink() ?: return)
    }
}
