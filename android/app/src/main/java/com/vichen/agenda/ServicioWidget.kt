package com.vichen.agenda

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Arma las filas del widget: cada día con sus cosas, y lo que vence. */
class ServicioWidget : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Fabrica(applicationContext)
}

private sealed class Fila {
    data class Dia(val texto: String) : Fila()
    data class Evento(
        val hora: String,
        val titulo: String,
        val detalle: String,
        val color: Int,
        val ahora: Boolean,
    ) : Fila()
    data class Nota(val texto: String) : Fila()
}

private class Fabrica(private val c: Context) : RemoteViewsService.RemoteViewsFactory {
    private var filas: List<Fila> = emptyList()

    override fun onCreate() {}
    override fun onDestroy() {}
    override fun getViewTypeCount() = 3
    override fun getItemId(position: Int) = position.toLong()
    override fun hasStableIds() = false
    override fun getLoadingView(): RemoteViews? = null
    override fun getCount() = filas.size

    /** Corre en segundo plano: baja la agenda y, si falla, usa lo último que trajo. */
    override fun onDataSetChanged() {
        val direccion = Almacen.direccion(c)
        if (direccion == null) {
            filas = emptyList()
            return
        }
        var aviso: String? = null
        try {
            val con = URL("$direccion&dias=4").openConnection() as HttpURLConnection
            con.connectTimeout = 10_000
            con.readTimeout = 15_000
            con.setRequestProperty("Accept", "application/json")
            val codigo = con.responseCode
            if (codigo == 200) {
                val texto = con.inputStream.bufferedReader().use { it.readText() }
                JSONObject(texto) // que sea JSON válido antes de guardarlo
                Almacen.guardarUltimo(c, texto)
            } else if (codigo == 401) {
                aviso = "La dirección del widget ya no sirve. Conectalo de nuevo desde Ajustes."
            } else {
                aviso = "No pude actualizar. Muestro lo último."
            }
            con.disconnect()
        } catch (_: Exception) {
            aviso = "Sin conexión. Muestro lo último."
        }
        Almacen.guardarError(c, aviso)
        filas = armar(Almacen.ultimo(c), aviso)
    }

    private fun armar(json: String?, aviso: String?): List<Fila> {
        val lista = mutableListOf<Fila>()
        if (aviso != null) lista += Fila.Nota(aviso)
        if (json == null) {
            if (aviso == null) lista += Fila.Nota("Nada para mostrar todavía.")
            return lista
        }
        val o = try { JSONObject(json) } catch (_: Exception) { return lista }

        val pendientes = o.optJSONArray("pendientes")
        val dias = o.optJSONArray("dias")
            ?: org.json.JSONArray().put(o.optJSONObject("hoy") ?: JSONObject()).put(o.optJSONObject("manana") ?: JSONObject())

        for (d in 0 until dias.length()) {
            val dia = dias.optJSONObject(d) ?: continue
            val items = dia.optJSONArray("items") ?: org.json.JSONArray()
            val nombre = dia.optString("nombre", if (d == 0) "Hoy" else "")
            lista += Fila.Dia(if (items.length() > 0) "$nombre · ${items.length()}" else nombre)
            if (items.length() == 0) {
                lista += Fila.Nota(if (d == 0) "Nada más por hoy." else "Libre.")
            }
            for (i in 0 until items.length()) {
                val ev = items.optJSONObject(i) ?: continue
                val hora = ev.optString("hora", "")
                val hasta = ev.optString("hasta", "")
                val todoElDia = hora == "Todo el día"
                val ahora = ev.optBoolean("ahora", false)
                val de = ev.optString("de", "")
                val detalle = buildList {
                    if (!todoElDia && hasta.isNotEmpty() && hasta != "null") add("$hora a $hasta")
                    if (de.isNotEmpty()) add(de)
                }.joinToString(" · ")
                lista += Fila.Evento(
                    hora = if (ahora) "Ahora" else if (todoElDia) "Día" else hora,
                    titulo = ev.optString("titulo", "Sin título"),
                    detalle = detalle,
                    color = colorDe(ev.optString("color", "")),
                    ahora = ahora,
                )
            }
            // Lo que vence hoy o mañana va debajo de ese día.
            if (pendientes != null && d <= 1) {
                val cuando = if (d == 0) "hoy" else "mañana"
                for (p in 0 until pendientes.length()) {
                    val pe = pendientes.optJSONObject(p) ?: continue
                    if (pe.optString("vence") == cuando) {
                        lista += Fila.Evento("Vence", pe.optString("titulo"), "Pendiente", Color.parseColor("#F59E0B"), false)
                    }
                }
            }
        }
        return lista
    }

    private fun colorDe(s: String): Int = try {
        Color.parseColor(if (s.startsWith("#")) s else "#5B5BF6")
    } catch (_: Exception) {
        Color.parseColor("#5B5BF6")
    }

    override fun getViewAt(position: Int): RemoteViews {
        val abrir = Intent()
        return when (val f = filas.getOrNull(position)) {
            is Fila.Dia -> RemoteViews(c.packageName, R.layout.fila_dia).apply {
                setTextViewText(R.id.texto, f.texto)
                setOnClickFillInIntent(R.id.texto, abrir)
            }
            is Fila.Evento -> RemoteViews(c.packageName, R.layout.fila_evento).apply {
                setTextViewText(R.id.hora, f.hora)
                setTextViewText(R.id.titulo, f.titulo)
                setTextViewText(R.id.detalle, f.detalle)
                setInt(R.id.punto, "setColorFilter", f.color)
                if (f.ahora) {
                    setInt(R.id.fila, "setBackgroundResource", R.drawable.fondo_ahora)
                    setTextColor(R.id.hora, Color.parseColor("#4646D9"))
                } else {
                    setInt(R.id.fila, "setBackgroundResource", 0)
                    setTextColor(R.id.hora, Color.parseColor("#677082"))
                }
                setOnClickFillInIntent(R.id.fila, abrir)
            }
            is Fila.Nota -> RemoteViews(c.packageName, R.layout.fila_nota).apply {
                setTextViewText(R.id.texto, f.texto)
                setOnClickFillInIntent(R.id.texto, abrir)
            }
            null -> RemoteViews(c.packageName, R.layout.fila_nota)
        }
    }
}
