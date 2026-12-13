package de.fitnessbuddy.app

import android.app.Activity
import android.app.ActivityManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.OnUserLeaveHintProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * App-Icon in der App-Farbe: Im Manifest gibt es je Akzentfarbe einen Launcher-Alias auf MainActivity
 * (`.LauncherRuby`, `.LauncherLime` …), genau einer ist aktiv.
 *
 * Umgeschaltet wird erst, wenn du die App verlässt (Home / Letzte Apps): Schaltet man den Alias ab, über den
 * die laufende App gestartet wurde, räumt Android ihre Aufgabe weg – mitten in der Benutzung ginge die App zu.
 * Nicht umgeschaltet wird, solange etwas aus der App obenauf liegt (Kamera, Teilen, Health Connect, Dialog)
 * oder der Bildschirm aus ist (Sperren im Training).
 */
@CapacitorPlugin(name = "AppIcon")
class AppIconPlugin : Plugin() {
    private val handler = Handler(Looper.getMainLooper())
    private val check = Runnable { AppIcons.applyIfAway(activity) }
    private val onLeave = Runnable {
        handler.removeCallbacks(check)
        // Kurz warten, bis Android die App wirklich in den Hintergrund gelegt hat
        handler.postDelayed(check, 1200)
    }

    override fun load() {
        (activity as? OnUserLeaveHintProvider)?.addOnUserLeaveHintListener(onLeave)
    }

    /** Gewünschte Farbe merken ({ id }); unbekannte IDs = Standard. Ist sie schon aktiv, passiert nichts. */
    @PluginMethod
    fun setIconColor(call: PluginCall) {
        val ctx = context
        val wanted = AppIcons.normalize(call.getString("id"))
        AppIcons.setWanted(ctx, wanted)
        call.resolve(state(ctx, wanted))
    }

    @PluginMethod
    fun getIconColor(call: PluginCall) {
        val ctx = context
        call.resolve(state(ctx, AppIcons.wanted(ctx)))
    }

    private fun state(ctx: Context, wanted: String) = JSObject().apply {
        put("current", AppIcons.current(ctx))
        put("wanted", wanted)
        put("pending", AppIcons.needsSwitch(ctx, wanted))
    }

    override fun handleOnResume() {
        handler.removeCallbacks(check)
    }

    override fun handleOnDestroy() {
        handler.removeCallbacks(check)
        (activity as? OnUserLeaveHintProvider)?.removeOnUserLeaveHintListener(onLeave)
        // App wird beendet (z. B. Zurück auf der Startseite): jetzt gefahrlos umschalten
        if (activity?.isFinishing == true) AppIcons.apply(context.applicationContext)
    }
}

object AppIcons {
    /** Muss zu den Aliasen im Manifest und ICON_COLORS (src/lib/appIcon.ts) passen. Erste = Standard. */
    val COLORS = listOf("ruby", "lime", "ocean", "forest", "violet", "amber", "slate", "teal", "sunset")
    val DEFAULT = COLORS.first()

    private const val PREFS = "app_icon"
    private const val KEY_WANTED = "wanted"

    fun normalize(id: String?): String = if (id != null && id in COLORS) id else DEFAULT

    private fun component(ctx: Context, id: String): ComponentName {
        // Klassenname aus dem Code-Paket (bleibt gleich, auch wenn die applicationId ein Suffix bekommt)
        val pkg = MainActivity::class.java.name.substringBeforeLast('.')
        return ComponentName(ctx.packageName, "$pkg.Launcher" + id.replaceFirstChar { it.uppercaseChar() })
    }

    private fun isEnabled(pm: PackageManager, ctx: Context, id: String): Boolean =
        try {
            when (pm.getComponentEnabledSetting(component(ctx, id))) {
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
                PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> id == DEFAULT // wie im Manifest
                else -> false
            }
        } catch (_: Exception) {
            false
        }

    private fun enabled(ctx: Context): List<String> = COLORS.filter { isEnabled(ctx.packageManager, ctx, it) }

    /** Farbe des Icons, das gerade im Launcher steht. */
    fun current(ctx: Context): String = enabled(ctx).firstOrNull() ?: DEFAULT

    fun wanted(ctx: Context): String =
        normalize(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_WANTED, null) ?: current(ctx))

    fun setWanted(ctx: Context, id: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_WANTED, normalize(id)).apply()
    }

    /** Steht etwas anderes als genau das gewünschte Icon im Launcher? */
    fun needsSwitch(ctx: Context, wanted: String): Boolean = enabled(ctx) != listOf(normalize(wanted))

    /** Gewünschtes Icon aktivieren – erst das neue an, dann die alten aus (nie null oder zwei auf Dauer). */
    fun apply(ctx: Context) {
        val wanted = wanted(ctx)
        if (!needsSwitch(ctx, wanted)) return
        val pm = ctx.packageManager
        val flags = PackageManager.DONT_KILL_APP
        try {
            pm.setComponentEnabledSetting(
                component(ctx, wanted),
                // Standard über den Manifest-Zustand, damit „zurück auf Standard“ keine Spuren hinterlässt
                if (wanted == DEFAULT) PackageManager.COMPONENT_ENABLED_STATE_DEFAULT
                else PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                flags,
            )
        } catch (_: Exception) {
            return // neues Icon ließ sich nicht einschalten → altes bleiben lassen
        }
        for (id in COLORS) {
            if (id == wanted || !isEnabled(pm, ctx, id)) continue
            try {
                pm.setComponentEnabledSetting(
                    component(ctx, id),
                    if (id == DEFAULT) PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                    else PackageManager.COMPONENT_ENABLED_STATE_DEFAULT,
                    flags,
                )
            } catch (_: Exception) {
                // bleibt halt kurz doppelt – beim nächsten Verlassen erneut
            }
        }
    }

    /** Nur umschalten, wenn die App wirklich weg ist (Home, andere App) – nicht bei Kamera, Dialog, Bildschirm aus. */
    fun applyIfAway(activity: Activity?) {
        val a = activity ?: return
        if (a.isFinishing || a.isChangingConfigurations) return
        if (!needsSwitch(a, wanted(a))) return
        val owner = a as? LifecycleOwner ?: return
        if (owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) return // noch (teilweise) sichtbar
        val power = a.getSystemService(PowerManager::class.java)
        if (power != null && !power.isInteractive) return
        if (foreignOnTop(a)) return
        apply(a.applicationContext)
    }

    /** Liegt in der eigenen Aufgabe etwas anderes obenauf (z. B. Kamera-App, Teilen-Auswahl)? */
    private fun foreignOnTop(a: Activity): Boolean =
        try {
            val am = a.getSystemService(ActivityManager::class.java)
            val info = am?.appTasks?.map { it.taskInfo }?.firstOrNull {
                @Suppress("DEPRECATION")
                val id = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) it.taskId else it.persistentId
                id == a.taskId
            }
            val top = info?.topActivity
            top != null && top.className != a.javaClass.name
        } catch (_: Exception) {
            false
        }
}
