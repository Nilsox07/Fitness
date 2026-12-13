package de.fitnessbuddy.app.widgets

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import de.fitnessbuddy.app.R
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

/*
 * Die Widgets mit Zahlen (Buddy, Ernährung, Training, Uhr). Jedes beschreibt seinen Inhalt als Face;
 * WidgetFace verteilt ihn auf die Größen S (2×1), M (2×2) und L (4×2, Bento mit dunkler Hauptkachel).
 */

private val HHMM: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")

private fun clock(epochMs: Long): String = Instant.ofEpochMilli(epochMs).atZone(ZoneId.systemDefault()).format(HHMM)

internal fun ratio(a: Int, b: Int): Float = if (b > 0) a.toFloat() / b else 0f

/** Wochentage als Buchstaben (Mo–So). */
internal val WEEK_LETTERS = listOf("M", "D", "M", "D", "F", "S", "S")

/** Liter ohne Einheit: 1,25 */
private fun litersNum(ml: Int) = liters(ml).removeSuffix(" l")

/** Standard-Stufen der Zahlen-Widgets. */
private val SML = listOf(Tier.S, Tier.M, Tier.L)

/**
 * Säulen der letzten 7 Tage (ältester zuerst) aus einer Reihe der App; heute in Akzent.
 * Nur, wenn der Stand von heute ist und überhaupt etwas drin ist.
 */
internal fun Kit.lastDays(key: String): Cols? {
    if (!s.fresh) return null
    val v = s.nums(key)?.takeLast(7)?.takeIf { it.size == 7 && it.any { x -> x > 0 } } ?: return null
    val max = v.max().takeIf { it > 0 } ?: return null
    val today = LocalDate.now()
    return Cols(
        v.mapIndexed { i, x ->
            val d = today.minusDays((6 - i).toLong())
            Col((x / max).toFloat(), accent = i == 6, label = WEEK_LETTERS[d.dayOfWeek.value - 1], strong = i == 6)
        },
    )
}

/** Diese Woche als Säulen (Mo–So): trainiert = Akzent voll, geplant/heute = halb, sonst flach. */
internal fun Kit.weekCols(): Cols? {
    if (!s.fresh) return null
    val days = s.nums("weekDays")?.takeIf { it.size == 7 } ?: return null
    val today = LocalDate.now().dayOfWeek.value - 1
    return Cols(
        days.mapIndexed { i, d ->
            val done = d >= 2.0
            Col(
                level = when {
                    done -> 1f
                    d >= 1.0 || i == today -> 0.5f
                    else -> 0.2f
                },
                accent = done,
                label = WEEK_LETTERS[i],
                strong = i == today,
            )
        },
    )
}

// ---------- Buddy ----------

/** Buddy: Bild, Spruch des Tages, Level als Balken. */
class BuddyWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        val s = k.s
        val stage = s.str("stageLabel")
        val level = s.int("level")
        val pct = s.num("levelPct")?.toFloat()?.coerceIn(0f, 100f)
        val line = s.str("buddyLine")?.take(90) ?: moodLine(s.str("buddyMood"), s.isEmpty)
        val large = f.tier == Tier.L
        val imgDp = (if (f.tier == Tier.S) 40f else f.h * 0.5f).coerceIn(40f, 180f)
        return Face(if (large) level?.let { "Level $it" } ?: "Dein Buddy" else stage ?: "Dein Buddy", k.open("/today", Req.BUDDY)).apply {
            shape = WidgetArt.buddy(k.ctx, imgDp)?.let { Pic(it) }
            strip = if (level != null && pct != null) Bar(pct / 100f) else null
            corner = if (large) pct?.let { "${it.roundToInt()} %" } else level?.let { "Level $it" }
            if (large) {
                sideLabel = stage ?: "Dein Buddy"
                sideTitle = line
            } else {
                title = line
                titleSp = 15f
            }
            desc = "Buddy: $line"
        }
    }

    private fun moodLine(mood: String?, noData: Boolean): String = when {
        noData -> "Hi! Öffne die App, dann leg ich los."
        else -> when (mood) {
            "happy" -> "Schön, dass du da bist!"
            "proud" -> "Ich bin richtig stolz auf dich!"
            "cheer" -> "Komm, das schaffst du!"
            "sleepy" -> "Gähn … erst mal wach werden."
            "sad" -> "Ich hab dich vermisst. Heute was Kleines?"
            "hungry" -> "Hast du heute schon was gegessen?"
            "tired" -> "Heute darf's ruhig locker sein."
            "focus" -> "Fokus an – los geht's!"
            else -> "Lass uns heute was schaffen!"
        }
    }
}

// ---------- Ernährung ----------

/** Eiweiß als Zeile mit Balken (nur mit Ziel). */
private fun Kit.proteinMeter(): Meter? {
    val target = s.int("proteinTarget", 0).takeIf { it > 0 } ?: return null
    val eaten = s.daily("proteinEaten") ?: 0
    return Meter("Eiweiß", "$eaten / $target g", ratio(eaten, target), over = eaten > target * 1.15f)
}

private fun Kit.waterMeter(): Meter {
    val target = s.int("waterTarget", 2500).coerceAtLeast(250)
    val ml = s.daily("waterMl") ?: 0
    return Meter("Wasser", "${litersNum(ml)} / ${liters(target)}", ratio(ml, target))
}

/** Kein Kalorienziel → Leerzustand mit Weg zur Einrichtung. */
private fun Kit.needsGoal(label: String, req: Int): Face? =
    if (s.int("kcalTarget", 0) > 0) null else Face.empty(label, open("/profile?s=goal", req), "Noch kein Ziel", "In der App unter Ziel & Körperdaten")

/** Tagesübersicht: kcal übrig im Tacho, Eiweiß und Wasser, „+250 ml“. */
class TodayWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Heute", nutrition = true)?.let { return it }
        k.needsGoal("Heute", Req.TODAY)?.let { return it }
        val s = k.s
        val target = s.int("kcalTarget", 0)
        val eaten = s.daily("kcalEaten") ?: 0
        val left = target - eaten
        val wT = s.int("waterTarget", 2500).coerceAtLeast(250)
        val wM = s.daily("waterMl") ?: 0
        val add = Action(addWaterIntent(k.ctx), R.drawable.ic_widget_drop, "250 ml", "250 ml Wasser eintragen", primary = false)
        return Face(if (f.tier == Tier.L) "Kalorien" else "Heute", k.open("/nutrition", Req.TODAY)).apply {
            value = DE.format(abs(left))
            unit = if (left >= 0) "kcal übrig" else "kcal drüber"
            over = left < 0
            shape = Gauge(ratio(eaten, target), over = left < 0)
            corner = "von ${DE.format(target)}"
            if (f.tier == Tier.L) {
                side = Meters(listOfNotNull(k.proteinMeter(), k.waterMeter()))
                sideAction = add
            } else {
                // In einer Zeile passt der Balken zur Zahl (kcal); ab 2×2 Wasser als Gläser mit Zeile darüber
                strip = if (f.tier == Tier.M) {
                    Segs((wT / 250f).roundToInt().coerceIn(1, 12), (wM / 250f).roundToInt())
                } else {
                    Bar(ratio(eaten, target), over = left < 0)
                }
                sub = "Wasser ${litersNum(wM)} / ${liters(wT)}"
                action = add
            }
            desc = "Heute: ${DE.format(abs(left))} $unit, Wasser ${liters(wM)}"
        }
    }
}

/** Wasser: Segmente wie Gläser, „+250 ml“ ohne die App zu öffnen. 1×1 = ein Tipp bucht. */
class WaterWidget : FaceWidget() {
    override val tiers = listOf(Tier.XS, Tier.S, Tier.M, Tier.L)

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Wasser", nutrition = true)?.let { return it }
        val s = k.s
        val wT = s.int("waterTarget", 2500).coerceAtLeast(250)
        val wM = s.daily("waterMl") ?: 0
        val glasses = (wT / 250f).roundToInt().coerceIn(1, 12)
        val done = (wM / 250f).roundToInt()
        val add = addWaterIntent(k.ctx)
        val reached = wM >= wT
        return Face("Wasser", if (f.tier == Tier.XS) add else k.open("/nutrition", Req.WATER)).apply {
            value = litersNum(wM)
            when (f.tier) {
                Tier.XS -> {
                    unit = "l"
                    icon = R.drawable.ic_widget_plus
                    strip = Bar(ratio(wM, wT))
                    desc = "Wasser ${liters(wM)} von ${liters(wT)}. Tippen trägt 250 ml ein."
                }
                Tier.L -> {
                    unit = "l"
                    sub = "von ${liters(wT)} · ${(ratio(wM, wT) * 100).roundToInt()} %"
                    action = Action(add, R.drawable.ic_widget_plus, "250 ml", "250 ml Wasser eintragen")
                    sideLabel = "Gläser"
                    sideTitle = "${done.coerceAtMost(99)} von $glasses"
                    sideSub = if (reached) "Ziel geschafft" else "noch ${liters(wT - wM)}"
                    sideStrip = Segs(glasses, done)
                    sideAction = Action(addWaterIntent(k.ctx, 500), R.drawable.ic_widget_plus, "500 ml", "500 ml Wasser eintragen", primary = false)
                }
                else -> {
                    unit = "/ ${liters(wT)}"
                    strip = Segs(glasses, done)
                    sub = if (reached) "Ziel geschafft" else "noch ${liters(wT - wM)}"
                    action = Action(add, R.drawable.ic_widget_plus, "250 ml", "250 ml Wasser eintragen", primary = false)
                }
            }
        }
    }
}

/** Kalorien: übrig im Tacho (drüber in Gold), gegessen und Eiweiß. */
class CaloriesWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Kalorien", nutrition = true)?.let { return it }
        k.needsGoal("Kalorien", Req.CALORIES)?.let { return it }
        val s = k.s
        val target = s.int("kcalTarget", 0)
        val eaten = s.daily("kcalEaten") ?: 0
        val left = target - eaten
        return Face("Kalorien", k.open("/nutrition", Req.CALORIES)).apply {
            value = DE.format(abs(left))
            unit = if (left >= 0) "kcal übrig" else "kcal drüber"
            over = left < 0
            shape = Gauge(ratio(eaten, target), over = left < 0)
            corner = "von ${DE.format(target)}"
            if (f.tier == Tier.L) {
                sideLabel = "Heute"
                side = k.proteinMeter()?.let { Meters(listOf(it)) }
                stats = listOf(DE.format(eaten) to "Gegessen", DE.format(target) to "Ziel")
            } else {
                sub = "${DE.format(eaten)} kcal gegessen"
            }
        }
    }
}

/** Intervallfasten: Phase, Live-Countdown, Fortschritt. */
class FastingWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Fasten", nutrition = true)?.let { return it }
        val fo = k.s.obj("fasting")
        val endsAt = fo?.optLong("endsAt", 0) ?: 0
        if (fo == null || endsAt <= 0) {
            return Face.empty("Fasten", k.open("/profile?s=goal", Req.FASTING), "Kein Intervallfasten aktiv", "In der App unter Ziel & Körperdaten")
        }
        val fasting = fo.optString("phase") != "eating"
        val label = fo.optString("label").trim().takeIf { it.isNotEmpty() && it != "null" }
        val now = System.currentTimeMillis()
        val remaining = endsAt - now
        // Ohne Startzeit: übliche 16:8-Fenster annehmen
        val startsAt = fo.optLong("startsAt", 0).takeIf { it in 1 until endsAt }
            ?: (endsAt - (if (fasting) 16L else 8L) * 3_600_000L)
        val pct = if (remaining > 0) ((now - startsAt).toFloat() / (endsAt - startsAt)).coerceIn(0f, 1f) else 1f
        val hours = ((endsAt - startsAt) / 3_600_000.0).roundToInt()
        return Face(if (fasting) "Fastenzeit" else "Essenszeit", k.open("/nutrition", Req.FASTING)).apply {
            if (remaining > 0) {
                countdownTo = endsAt
                WidgetStore.scheduleRefresh(k.ctx, endsAt + 1_000)
                sub = label ?: "bis ${clock(endsAt)} Uhr"
            } else {
                title = if (fasting) "Geschafft!" else "Fenster zu"
                sub = "seit ${clock(endsAt)} Uhr"
            }
            corner = hours.takeIf { it in 1..99 }?.let { "$it h" }
            if (f.tier == Tier.L) {
                sideLabel = "Fenster"
                side = Ring(pct)
                sideSub = "${(pct * 100).roundToInt()} % geschafft"
                stats = listOf(clock(startsAt) to "Start", clock(endsAt) to "Ende")
            } else {
                strip = Bar(pct)
            }
        }
    }
}

/** Supplemente: was als Nächstes dran ist, heute genommen als Segmente. */
class SupplementsWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Supplemente", nutrition = true)?.let { return it }
        val s = k.s
        val total = (s.int("supplementsTotal") ?: 0).coerceAtLeast(0)
        val done = (s.daily("supplementsDone") ?: 0).coerceIn(0, total)
        val next = s.obj("supplementNext")
        val name = next?.optString("name")?.trim()?.takeIf { it.isNotEmpty() && it != "null" }
        val time = next?.optString("time")?.trim()?.takeIf { it.isNotEmpty() && it != "null" }
        val click = k.open("/nutrition", Req.SUPPLEMENTS)
        if (total <= 0 && name == null) {
            return Face.empty("Supplemente", click, "Keine Supplemente geplant", "In der App unter Ernährung anlegen")
        }
        val progress = when {
            total in 1..12 -> Segs(total, done)
            total > 0 -> Bar(ratio(done, total))
            else -> null
        }
        return Face(if (f.tier == Tier.L) "Als Nächstes" else "Supplemente", click).apply {
            title = name ?: "Alles genommen"
            sub = if (name != null && time != null) "um $time Uhr" else if (total > 0) "$done von $total genommen" else null
            corner = if (total > 0) "$done/$total" else null
            if (f.tier == Tier.L) {
                sideLabel = "Heute"
                sideTitle = if (total > 0) "$done von $total genommen" else null
                sideStrip = progress
            } else {
                strip = progress
            }
        }
    }
}

// ---------- Training & Fortschritt ----------

/** Training: nächstes Training, Woche als Säulen, Serie. */
class TrainingWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Training")?.let { return it }
        val s = k.s
        val next = s.str("nextWorkout")
        val doneToday = s.bool("trainedToday", false) || next?.startsWith("Erledigt") == true
        val rest = next == null && s.bool("restDay", false)
        val weeks = s.int("streakWeeks", 0).coerceAtLeast(0)
        val goal = s.int("weekGoal", 3).coerceAtLeast(1)
        val done = s.int("weekDone", 0).coerceAtLeast(0)
        val open = goal - done
        val week = k.weekCols()
        return Face("Training · ${k.day}", k.open("/", Req.TRAINING)).apply {
            title = when {
                doneToday -> "Heute geschafft"
                next != null -> next
                rest -> "Ruhetag"
                else -> "Freies Training"
            }
            sub = when {
                open <= 0 -> "Wochenziel geschafft"
                rest -> "Gönn dir Erholung"
                else -> "Noch $open ${if (open == 1) "Training" else "Trainings"} offen"
            }
            corner = "${done.coerceAtMost(99)}/$goal"
            val segs = Segs(goal.coerceAtMost(12), done)
            if (f.tier == Tier.L) {
                sideLabel = "Diese Woche"
                sideCorner = corner
                corner = null
                side = week
                if (week == null) sideStrip = segs
                stats = listOfNotNull(
                    weeks.takeIf { it > 0 }?.let { "$it Wo." to "Serie" },
                    "$goal×" to "Wochenziel",
                )
            } else {
                shape = week
                if (week == null) strip = segs
            }
        }
    }
}

/** Tägliche Quests: erledigt/gesamt als Segmente, Level. */
class QuestsWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Quests")?.let { return it }
        val s = k.s
        val click = k.open("/today", Req.QUESTS)
        val total = s.int("questsTotal") ?: 0
        if (total <= 0) return Face.empty("Quests", click, "Keine Quests heute", "Schau in der App vorbei")
        val done = (s.daily("questsDone") ?: 0).coerceIn(0, total)
        val open = total - done
        val level = s.int("level")
        val pct = s.num("levelPct")?.toFloat()?.coerceIn(0f, 100f)
        return Face("Quests", click).apply {
            value = done.toString()
            unit = "/ $total"
            strip = if (total <= 12) Segs(total, done) else Bar(ratio(done, total))
            sub = if (open <= 0) "Alle geschafft!" else "Noch $open ${if (open == 1) "Quest" else "Quests"} offen"
            if (f.tier == Tier.L) {
                if (level != null) {
                    sideLabel = "Level $level"
                    side = pct?.let { Ring(it / 100f) }
                    sideSub = pct?.let { "${it.roundToInt()} % bis Level ${level + 1}" }
                } else {
                    sideLabel = "Heute"
                    sideTitle = sub
                }
            } else {
                corner = level?.let { "Level $it" }
            }
        }
    }
}

// ---------- Uhr ----------

/** Tagesform von der Uhr: Wert im Tacho (unter 50 in Gold), Tipp, nur Werte, die die Uhr liefert. */
class ReadinessWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Tagesform", watch = true)?.let { return it }
        val s = k.s
        val score = s.int("readiness")?.coerceIn(0, 100)
        val advice = when {
            score == null -> "Trag die Uhr heute Nacht"
            score >= 75 -> "Gib heute Gas"
            score >= 50 -> "Normal trainieren"
            else -> "Heute eher locker"
        }
        val sleep = s.int("sleepMin")?.takeIf { it > 0 }
        val steps = s.daily("steps")?.takeIf { it > 0 }
        val goal = s.int("stepsGoal", 8000).coerceAtLeast(1)
        return Face("Tagesform", k.open("/sleep", Req.READINESS)).apply {
            if (score != null) {
                value = score.toString()
                over = score < 50
                shape = Gauge(score / 100f, over = score < 50)
                sub = advice
            } else {
                title = advice
            }
            if (f.tier == Tier.L) {
                sideLabel = "Von der Uhr"
                val meters = listOfNotNull(
                    sleep?.let { Meter("Schlaf", "${hm(it)} h", it / 480f) },
                    steps?.let { Meter("Schritte", DE.format(it), ratio(it, goal)) },
                )
                side = meters.takeIf { it.isNotEmpty() }?.let { Meters(it) }
                stats = listOfNotNull(
                    s.int("restingHr")?.takeIf { it > 0 }?.let { "$it" to "Ruhepuls" },
                    s.int("hrv")?.takeIf { it > 0 }?.let { "$it ms" to "HRV" },
                )
                if (meters.isEmpty() && stats.isEmpty()) sideTitle = advice
            }
        }
    }
}

/** Schritte: Ring bzw. Balken gegen das Ziel, die Woche als Säulen. */
class StepsWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Schritte", watch = true)?.let { return it }
        val s = k.s
        val click = k.open("/cardio", Req.STEPS)
        val steps = s.daily("steps")
            ?: return Face.empty("Schritte", click, "Noch keine Schritte", "Deine Uhr meldet sich beim nächsten Abgleich")
        val goal = s.int("stepsGoal", 8000).coerceAtLeast(1)
        val pct = ratio(steps, goal)
        val km = s.num("cardioWeekKm")?.takeIf { it > 0 }?.let { String.format(Locale.GERMANY, "%.1f km", it) }
        return Face("Schritte", click).apply {
            value = DE.format(steps)
            sub = if (steps >= goal) "Ziel geschafft · +${DE.format(steps - goal)}" else "noch ${DE.format(goal - steps)}"
            corner = "${(pct * 100).roundToInt().coerceAtMost(999)} %"
            if (f.tier == Tier.L) {
                strip = Bar(pct)
                sideLabel = "Woche"
                side = k.lastDays("stepsWeek") ?: Ring(pct)
                stats = listOfNotNull(DE.format(goal) to "Ziel", km?.let { it to "Ausdauer" })
            } else {
                shape = Ring(pct)
            }
        }
    }
}

/** Schlaf: letzte Nacht groß, Balken gegen 8 Stunden, die letzten Nächte als Säulen. */
class SleepWidget : FaceWidget() {
    override val tiers = SML

    override fun face(k: Kit, f: Frame): Face {
        k.gate("Schlaf", watch = true)?.let { return it }
        val s = k.s
        val click = k.open("/sleep", Req.SLEEP)
        val min = s.int("sleepMin")?.takeIf { it > 0 }
            ?: return Face.empty("Schlaf", click, "Noch keine Nacht", "Trag die Uhr beim Schlafen")
        val nights = k.lastDays("sleepWeek")
        return Face("Schlaf", click).apply {
            value = hm(min)
            unit = "h"
            strip = Bar(min / 480f)
            corner = "Ziel 8 h"
            sub = when {
                min < 360 -> "Eher kurz – heute früher ins Bett?"
                min < 420 -> "Fast genug Schlaf"
                else -> "Gut ausgeschlafen"
            }
            if (f.tier == Tier.L) {
                sideLabel = "Letzte Nächte"
                side = nights
                stats = listOfNotNull(
                    s.int("readiness")?.let { "$it" to "Tagesform" },
                    s.int("hrv")?.takeIf { it > 0 }?.let { "$it ms" to "HRV" },
                )
                if (nights == null && stats.isEmpty()) sideTitle = sub
            } else {
                shape = nights
            }
        }
    }
}

/** „+250 ml“ (bzw. +500 ml) im Widget – bucht sofort, ohne die App zu öffnen. */
class WaterAddReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == ACTION) WidgetStore.addWater(ctx, intent.getIntExtra(EXTRA_ML, 250).coerceIn(50, 1000))
    }

    companion object {
        const val ACTION = "de.fitnessbuddy.app.WATER_ADD"
        const val EXTRA_ML = "ml"
    }
}
