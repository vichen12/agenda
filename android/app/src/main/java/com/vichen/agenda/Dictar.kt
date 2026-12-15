package com.vichen.agenda

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent

/**
 * El micrófono de la agenda, dentro de la app: usa el dictado de Google del teléfono
 * (no le pide permisos a Chrome) y vuelve a la charla con Claude con lo que dijiste.
 * Se abre desde la web con agendavichen://dictar.
 */
class Dictar : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        val pedido = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-AR")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Contame qué querés agendar")
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(pedido, PEDIDO)
        } catch (_: ActivityNotFoundException) {
            volver("asistente?app=android&sindictado=1")
        }
    }

    @Deprecated("API vieja, pero la que anda en todas las versiones")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        val dicho = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.trim()
        if (resultCode == RESULT_OK && !dicho.isNullOrEmpty()) {
            volver("asistente?app=android&dicho=" + Uri.encode(dicho.take(1500)))
        } else {
            finish() // canceló: vuelve a donde estaba
        }
    }

    private fun volver(ruta: String) {
        startActivity(AgendaWidget.abrirAgenda(this, ruta))
        finish()
    }

    companion object {
        private const val PEDIDO = 7
    }
}
