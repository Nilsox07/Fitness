package de.fitnessbuddy.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

/**
 * Spracheingabe in der App: eigenes Fenster mit Live-Text statt Google-Dialog.
 * `start` hört über SpeechRecognizer zu und meldet Ereignisse an die Web-Seite:
 *   level (Lautstärke für die Wellen), partial (Zwischentext), final (Ergebnis), error, state.
 * `listen` bleibt als Ausweich-Weg (System-Dialog, ohne Mikrofon-Berechtigung).
 */
@CapacitorPlugin(
    name = "Speech",
    permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "microphone")],
)
class SpeechPlugin : Plugin() {
    private var recognizer: SpeechRecognizer? = null
    private var lastPartial = ""

    private fun intent() = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "de-DE")
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "de-DE")
        putExtra(RecognizerIntent.EXTRA_PROMPT, "Was hast du gegessen?")
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
    }

    @PluginMethod
    fun available(call: PluginCall) {
        val ok = intent().resolveActivity(context.packageManager) != null
        call.resolve(
            JSObject()
                .put("available", ok)
                .put("inApp", SpeechRecognizer.isRecognitionAvailable(context)),
        )
    }

    /** Eigenes Fenster: zuhören mit Live-Text. Fragt beim ersten Mal nach dem Mikrofon. */
    @PluginMethod
    fun start(call: PluginCall) {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) return call.reject("Keine Spracherkennung auf dem Gerät", "unavailable")
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "onMicPermission")
            return
        }
        begin(call)
    }

    @PermissionCallback
    private fun onMicPermission(call: PluginCall) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call)
        else call.reject("Mikrofon nicht erlaubt", "denied")
    }

    private fun emit(event: String, data: JSObject) = notifyListeners(event, data)

    private fun begin(call: PluginCall) {
        activity.runOnUiThread {
            try {
                recognizer?.destroy()
                lastPartial = ""
                val r = SpeechRecognizer.createSpeechRecognizer(context)
                r.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) = emit("state", JSObject().put("state", "ready"))
                    override fun onBeginningOfSpeech() = emit("state", JSObject().put("state", "speaking"))
                    override fun onRmsChanged(rmsdB: Float) = emit("level", JSObject().put("rms", rmsdB.toDouble()))
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() = emit("state", JSObject().put("state", "processing"))
                    override fun onEvent(eventType: Int, params: Bundle?) {}

                    override fun onPartialResults(partialResults: Bundle?) {
                        val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                        if (text.isNotBlank()) {
                            lastPartial = text
                            emit("partial", JSObject().put("text", text))
                        }
                    }

                    override fun onResults(results: Bundle?) {
                        val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                        emit("final", JSObject().put("text", text.ifBlank { lastPartial }))
                        release()
                    }

                    override fun onError(error: Int) {
                        // Kein Treffer, aber schon Zwischentext da → den nehmen
                        if ((error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) && lastPartial.isNotBlank()) {
                            emit("final", JSObject().put("text", lastPartial))
                        } else {
                            emit("error", JSObject().put("code", error))
                        }
                        release()
                    }
                })
                val i = intent().apply {
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
                    putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
                }
                r.startListening(i)
                recognizer = r
                call.resolve()
            } catch (e: Exception) {
                release()
                call.reject("Spracherkennung ließ sich nicht starten", "failed")
            }
        }
    }

    /** Fertig: Aufnahme beenden, Ergebnis kommt als „final“. */
    @PluginMethod
    fun stop(call: PluginCall) {
        activity.runOnUiThread { recognizer?.stopListening() }
        call.resolve()
    }

    /** Abbrechen ohne Ergebnis. */
    @PluginMethod
    fun cancel(call: PluginCall) {
        activity.runOnUiThread {
            recognizer?.cancel()
            release()
        }
        call.resolve()
    }

    private fun release() {
        activity.runOnUiThread {
            recognizer?.destroy()
            recognizer = null
        }
    }

    override fun handleOnDestroy() {
        recognizer?.destroy()
        recognizer = null
        super.handleOnDestroy()
    }

    /** Ausweich-Weg: System-Dialog von Google. */
    @PluginMethod
    fun listen(call: PluginCall) {
        val i = intent()
        if (call.getString("prompt") != null) i.putExtra(RecognizerIntent.EXTRA_PROMPT, call.getString("prompt"))
        if (i.resolveActivity(context.packageManager) == null) return call.reject("Keine Spracherkennung auf dem Gerät")
        try {
            startActivityForResult(call, i, "onResult")
        } catch (e: Exception) {
            call.reject("Spracherkennung ließ sich nicht starten")
        }
    }

    @ActivityCallback
    private fun onResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK) return call.resolve(JSObject().put("text", ""))
        val text = result.data
            ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            ?.firstOrNull()
            .orEmpty()
        call.resolve(JSObject().put("text", text))
    }
}
