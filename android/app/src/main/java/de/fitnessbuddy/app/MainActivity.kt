package de.fitnessbuddy.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.content.res.Configuration
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import com.getcapacitor.BridgeActivity
import de.fitnessbuddy.app.widgets.AppWidgetsPlugin
import de.fitnessbuddy.app.widgets.WidgetStore

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // Eigene Plugins vor super.onCreate registrieren
        registerPlugin(HealthBridgePlugin::class.java)
        registerPlugin(AppWidgetsPlugin::class.java)
        registerPlugin(LiveActivityPlugin::class.java)
        registerPlugin(SpeechPlugin::class.java)
        registerPlugin(AppIconPlugin::class.java)
        registerPlugin(StartScreenPlugin::class.java)
        shareToDeepLink(intent)
        super.onCreate(savedInstanceState)
        startGround()
        createChannels()
    }

    /**
     * Bis die Web-App ihr erstes Bild (die Start-Animation) zeigt: Fenster und WebView im
     * App-Grund statt Weiß – passend zum System-Splash, auch bei in der App gewähltem Hell/Dunkel.
     */
    private fun startGround() {
        val ground = StartScreen.ground(this)
        window.setBackgroundDrawable(ColorDrawable(ground))
        bridge?.webView?.setBackgroundColor(ground)
    }

    override fun onNewIntent(intent: Intent) {
        shareToDeepLink(intent)
        super.onNewIntent(intent)
    }

    /**
     * Aus einer anderen App geteilter Text (z. B. Rezept-Link) → Deep Link
     * fitnessbuddy://open/share?text=…, den die Web-App wie Widget-Links öffnet.
     */
    private fun shareToDeepLink(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND) return
        val parts = listOfNotNull(
            intent.getStringExtra(Intent.EXTRA_SUBJECT),
            intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString(),
        ).map { it.trim() }.filter { it.isNotEmpty() }.distinct()
        if (parts.isEmpty()) return
        intent.action = Intent.ACTION_VIEW
        intent.data = Uri.parse("fitnessbuddy://open/share?text=" + Uri.encode(parts.joinToString("\n")))
    }

    /** Hell/Dunkel gewechselt: Widget-Bitmaps (Akzent-Schein) neu zeichnen. */
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        WidgetStore.refreshAll(this)
    }

    /** Benachrichtigungs-Kanäle: einzeln in den Android-Einstellungen abschaltbar. */
    private fun createChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(Channels.WORKOUT, "Training", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Pause vorbei, Training-Hinweise"
                enableVibration(true)
            },
        )
        nm.createNotificationChannel(
            NotificationChannel(Channels.LIVE, "Live-Anzeige", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Satzpause und Fasten-Countdown auf dem Sperrbildschirm"
                setShowBadge(false)
                lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
            },
        )
        nm.createNotificationChannel(
            NotificationChannel(Channels.REMINDERS, "Erinnerungen", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Essen, Trinken, Training, Supplemente"
            },
        )
    }
}

object Channels {
    const val WORKOUT = "workout"
    const val LIVE = "live"
    const val REMINDERS = "reminders"
}
