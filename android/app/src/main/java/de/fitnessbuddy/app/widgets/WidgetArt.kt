package de.fitnessbuddy.app.widgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.util.DisplayMetrics
import android.util.TypedValue
import de.fitnessbuddy.app.R
import java.io.File
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Bilder für die Widgets im App-Design „F2“: große Zahlen in der App-Schrift (Geist), der gefüllte Bogen von
 * Tacho und Ring, die Gewichtslinie und das Buddy-Bild.
 *
 * Spuren, Balken, Segmente und Säulen sind keine Bilder, sondern Drawables im Layout (passen sich jeder Größe
 * an und folgen Hell/Dunkel). Was hier gezeichnet wird, ist entweder Akzent (gleich in Hell und Dunkel) oder
 * weiß und wird im Layout per android:tint eingefärbt.
 */
internal object WidgetArt {
    /** Längste Seite einer Form-Bitmap in Pixeln (Speichergrenze der Widgets). */
    private const val MAX_PX = 420f

    /** Längste Seite einer Zahlen-Bitmap (Text braucht volle Schärfe). */
    private const val MAX_TEXT_PX = 1100f

    const val BUDDY_FILE = "widget_buddy.png"

    fun alpha(color: Int, a: Float): Int =
        Color.argb((a * 255).roundToInt().coerceIn(0, 255), Color.red(color), Color.green(color), Color.blue(color))

    /** Mischt zwei Farben (t = 0 → a, t = 1 → b). */
    fun mix(a: Int, b: Int, t: Float): Int = Color.rgb(
        (Color.red(a) + (Color.red(b) - Color.red(a)) * t).roundToInt(),
        (Color.green(a) + (Color.green(b) - Color.green(a)) * t).roundToInt(),
        (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t).roundToInt(),
    )

    /**
     * Leere Bitmap in [wDp] × [hDp]. Die Dichte wird passend gesetzt, damit ein ImageView mit wrap_content
     * genau diese Größe in dp bekommt – auch wenn die Bitmap wegen der Speichergrenze kleiner gerechnet ist.
     */
    private fun canvas(ctx: Context, wDp: Float, hDp: Float, maxPx: Float = MAX_PX): Triple<Bitmap, Canvas, Float> {
        val sc = min(ctx.resources.displayMetrics.density, maxPx / max(wDp, hDp).coerceAtLeast(1f))
        val b = Bitmap.createBitmap(
            (wDp * sc).roundToInt().coerceAtLeast(1),
            (hDp * sc).roundToInt().coerceAtLeast(1),
            Bitmap.Config.ARGB_8888,
        )
        b.density = (DisplayMetrics.DENSITY_DEFAULT * sc).roundToInt().coerceAtLeast(1)
        return Triple(b, Canvas(b), sc)
    }

    private fun paint() = Paint(Paint.ANTI_ALIAS_FLAG)

    // ------------------------------------------------------------ Schrift

    private var faces: Pair<Typeface, Typeface>? = null

    /** Geist fett (Zahl) und mittel (Einheit); fehlt die Schrift, die Systemschrift. */
    private fun geist(ctx: Context): Pair<Typeface, Typeface> = faces ?: runCatching {
        ctx.resources.getFont(R.font.geist_bold) to ctx.resources.getFont(R.font.geist_medium)
    }.getOrElse {
        Typeface.create("sans-serif", Typeface.BOLD) to Typeface.create("sans-serif-medium", Typeface.NORMAL)
    }.also { faces = it }

    /**
     * Große Zahl wie in der App (BigNum: Geist fett, Ziffern gleich breit, Sperrung −0,035 em), die Einheit klein
     * und blass daneben. Weiß gezeichnet – die Farbe kommt aus android:tint (Karte/Hauptfläche) bzw. Gold.
     * Die Bitmap ist eng zugeschnitten (Oberkante der Ziffern bis Unterlänge), damit Abstände wie in der App sind.
     */
    fun number(ctx: Context, value: String, unit: String?, sizeSp: Float, unitSp: Float = 13f): Bitmap {
        val dm = ctx.resources.displayMetrics
        val sp = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 1f, dm)
        val (bold, medium) = geist(ctx)
        val pv = paint().apply {
            typeface = bold
            textSize = sizeSp * sp
            letterSpacing = -0.035f
            fontFeatureSettings = "tnum"
            color = Color.WHITE
        }
        val pu = paint().apply {
            typeface = medium
            textSize = unitSp * sp
            color = alpha(Color.WHITE, 0.6f)
        }
        val u = unit?.takeIf { it.isNotBlank() }
        val gap = if (u != null) 4f * dm.density else 0f
        val wv = pv.measureText(value)
        val wu = u?.let { pu.measureText(it) } ?: 0f
        val bv = Rect().also { pv.getTextBounds(value, 0, value.length, it) }
        val bu = Rect().also { if (u != null) pu.getTextBounds(u, 0, u.length, it) }
        val top = min(bv.top, bu.top).toFloat() - 1f
        val bottom = max(max(bv.bottom, bu.bottom).toFloat(), 0f) + 1f
        val pad = 1f * dm.density
        val wPx = wv + gap + wu + pad * 2
        val hPx = bottom - top
        // In dp rechnen, damit die Bitmap-Dichte stimmt
        val (b, c, sc) = canvas(ctx, wPx / dm.density, hPx / dm.density, MAX_TEXT_PX)
        val k = sc / dm.density
        c.scale(k, k)
        c.drawText(value, pad, -top, pv)
        if (u != null) c.drawText(u, pad + wv + gap, -top, pu)
        return b
    }

    // ------------------------------------------------------------ Formen

    /**
     * Halbkreis-Tacho: nur der gefüllte Bogen. Geometrie wie widget_gauge_track (100 × 56, Mitte 50/50,
     * Radius 44, Strich 12), damit Bogen und Spur genau übereinanderliegen.
     */
    fun gauge(ctx: Context, widthDp: Float, pct: Float, color: Int): Bitmap {
        val (b, c, sc) = canvas(ctx, widthDp, widthDp * 0.56f)
        val u = widthDp * sc / 100f
        val frac = pct.coerceIn(0f, 1f)
        if (frac > 0f) {
            val p = paint().apply {
                style = Paint.Style.STROKE
                strokeWidth = 12f * u
                strokeCap = Paint.Cap.ROUND
                this.color = color
            }
            c.drawArc(RectF(6f * u, 6f * u, 94f * u, 94f * u), 180f, 180f * max(frac, 0.02f), false, p)
        }
        return b
    }

    /** Ring: nur der gefüllte Bogen, Geometrie wie widget_ring_track (100 × 100, Radius 45, Strich 10). */
    fun ring(ctx: Context, sizeDp: Float, pct: Float, color: Int): Bitmap {
        val (b, c, sc) = canvas(ctx, sizeDp, sizeDp)
        val u = sizeDp * sc / 100f
        val frac = pct.coerceIn(0f, 1f)
        if (frac > 0f) {
            val p = paint().apply {
                style = Paint.Style.STROKE
                strokeWidth = 10f * u
                strokeCap = Paint.Cap.ROUND
                this.color = color
            }
            c.drawArc(RectF(5f * u, 5f * u, 95f * u, 95f * u), -90f, 360f * max(frac, 0.02f), false, p)
        }
        return b
    }

    /**
     * Verlauf als Linie (wie Spark in der App): Linie weiß (Farbe per Tint = Textfarbe), letzter Punkt als
     * eigenes Bild in [dot] (Akzent). Beide gleich groß, damit sie übereinanderpassen.
     */
    fun line(ctx: Context, wDp: Float, hDp: Float, values: List<Float>, dot: Int): Pair<Bitmap, Bitmap> {
        val (ink, ci, sc) = canvas(ctx, wDp, hDp)
        val (pt, cd, _) = canvas(ctx, wDp, hDp)
        if (values.size < 2) return ink to pt
        val w = ink.width.toFloat()
        val h = ink.height.toFloat()
        val r = 3.5f * sc
        val pad = r + 1.5f * sc
        val lo = values.min()
        val hi = values.max()
        fun x(i: Int) = pad + i / (values.size - 1f) * (w - 2 * pad)
        fun y(v: Float) = pad + (if (hi == lo) 0.5f else 1f - (v - lo) / (hi - lo)) * (h - 2 * pad)
        val path = Path()
        values.forEachIndexed { i, v -> if (i == 0) path.moveTo(x(i), y(v)) else path.lineTo(x(i), y(v)) }
        ci.drawPath(
            path,
            paint().apply {
                style = Paint.Style.STROKE
                strokeWidth = 2f * sc
                strokeJoin = Paint.Join.ROUND
                strokeCap = Paint.Cap.ROUND
                color = Color.WHITE
            },
        )
        cd.drawCircle(x(values.size - 1), y(values.last()), r, paint().apply { color = dot })
        return ink to pt
    }

    // ------------------------------------------------------------ Buddy

    /** Gespeichertes Buddy-Bild laden (verkleinert) oder null. */
    fun buddy(ctx: Context, sizeDp: Float): Bitmap? = runCatching {
        val f = File(ctx.filesDir, BUDDY_FILE)
        if (!f.exists()) return null
        val target = (sizeDp * min(ctx.resources.displayMetrics.density, MAX_PX / sizeDp)).roundToInt().coerceAtLeast(16)
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(f.path, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= target) sample *= 2
        val raw = BitmapFactory.decodeFile(f.path, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return null
        val longest = max(raw.width, raw.height)
        if (longest <= target) {
            raw
        } else {
            Bitmap.createScaledBitmap(raw, raw.width * target / longest, raw.height * target / longest, true)
        }
    }.getOrNull()
}
