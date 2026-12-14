package com.vichen.agenda

import android.content.Context
import android.net.Uri

/** Lo que el widget guarda en el teléfono: la dirección privada del widget y lo último que trajo. */
object Almacen {
    const val SERVIDOR = "strong-dasik-3863b9.netlify.app"
    const val INICIO = "https://$SERVIDOR/"
    private const val PREFS = "agenda_widget"

    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Acepta solo direcciones de widget de la agenda: https://<servidor>/api/widget?t=… */
    fun validar(texto: String?): String? {
        val limpio = texto?.trim()?.trim('"', '\'', '<', '>') ?: return null
        val u = try { Uri.parse(limpio) } catch (_: Exception) { return null }
        if (u.scheme != "https" || u.host != SERVIDOR || u.path != "/api/widget") return null
        val t = u.getQueryParameter("t") ?: return null
        if (t.length < 16 || !t.all { it.isLetterOrDigit() || it == '-' || it == '_' }) return null
        return "https://$SERVIDOR/api/widget?t=$t"
    }

    fun direccion(c: Context): String? = prefs(c).getString("direccion", null)

    fun guardarDireccion(c: Context, d: String) {
        prefs(c).edit().putString("direccion", d).remove("ultimo").remove("error").apply()
    }

    fun ultimo(c: Context): String? = prefs(c).getString("ultimo", null)
    fun guardarUltimo(c: Context, json: String) {
        prefs(c).edit().putString("ultimo", json).remove("error").apply()
    }

    fun error(c: Context): String? = prefs(c).getString("error", null)
    fun guardarError(c: Context, e: String?) {
        prefs(c).edit().putString("error", e).apply()
    }
}
