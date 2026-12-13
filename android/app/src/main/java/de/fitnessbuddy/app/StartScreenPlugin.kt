package de.fitnessbuddy.app

import android.app.Activity
import android.content.Context
import android.content.res.Configuration
import android.content.res.Resources
import android.os.Build
import androidx.core.content.ContextCompat
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Start der App ohne Farbsprung: Die Web-App meldet ihr Hell/Dunkel („system“, „light“, „dark“).
 * Ab Android 13 nimmt der System-Splash beim nächsten Start dieselbe Grundfarbe, und der
 * WebView-Hintergrund vor dem ersten Bild passt immer (sonst blitzt kurz Weiß oder die Systemfarbe auf).
 */
@CapacitorPlugin(name = "StartScreen")
class StartScreenPlugin : Plugin() {
    @PluginMethod
    fun setTheme(call: PluginCall) {
        val mode = when (val m = call.getString("mode")) {
            "light", "dark" -> m
            else -> "system"
        }
        StartScreen.save(context, mode)
        activity?.let { a -> a.runOnUiThread { StartScreen.applySplashTheme(a, mode) } }
        call.resolve()
    }
}

object StartScreen {
    private const val PREFS = "start_screen"
    private const val KEY_MODE = "mode"

    fun mode(ctx: Context): String =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_MODE, "system") ?: "system"

    fun save(ctx: Context, mode: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_MODE, mode).apply()
    }

    /** Grundfarbe wie in der App (F2): hell #F2F2F4, dunkel Schwarz. */
    fun ground(ctx: Context): Int {
        val dark = when (mode(ctx)) {
            "dark" -> true
            "light" -> false
            else -> (ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
                Configuration.UI_MODE_NIGHT_YES
        }
        return ContextCompat.getColor(ctx, if (dark) R.color.start_ground_dark else R.color.start_ground_light)
    }

    /** System-Splash fürs nächste Mal (ab Android 13); „system“ = wie im Manifest (folgt dem System). */
    fun applySplashTheme(activity: Activity, mode: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        val theme = when (mode) {
            "dark" -> R.style.StartTheme_Dark
            "light" -> R.style.StartTheme_Light
            else -> Resources.ID_NULL
        }
        try {
            activity.splashScreen.setSplashScreenTheme(theme)
        } catch (_: Exception) {
            // Kein Absturz wegen einer reinen Farbfrage
        }
    }
}
