package com.vichen.agenda

import android.app.Activity
import android.os.Bundle
import android.widget.Toast

/**
 * Recibe la dirección del widget desde Ajustes de la agenda
 * (agendavichen://conectar?d=…). Solo acepta direcciones de la propia agenda.
 */
class Conectar : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val d = Almacen.validar(intent?.data?.getQueryParameter("d"))
        if (d != null) {
            Almacen.guardarDireccion(this, d)
            AgendaWidget.actualizarTodos(this)
            Toast.makeText(this, "Listo, el widget quedó conectado. Ponelo desde Widgets → Agenda.", Toast.LENGTH_LONG).show()
        } else {
            Toast.makeText(this, "No pude conectar el widget. Probá de nuevo desde Ajustes.", Toast.LENGTH_LONG).show()
        }
        finish()
    }
}
