package com.vichen.agenda

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.EditText
import android.widget.TextView

/** Se abre al poner el widget. Si ya está conectado, termina sola. */
class ConfigurarWidget : Activity() {
    private var widgetId = AppWidgetManager.INVALID_APPWIDGET_ID

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        widgetId = intent?.extras?.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
            ?: AppWidgetManager.INVALID_APPWIDGET_ID
        setResult(RESULT_CANCELED, resultado())

        if (Almacen.direccion(this) != null && widgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
            listo()
            return
        }

        setContentView(R.layout.configurar)
        val campo = findViewById<EditText>(R.id.campo)
        val error = findViewById<TextView>(R.id.error)

        // Si copiaste la dirección, ya la dejamos puesta.
        val copiado = (getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager)
            ?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this)?.toString()
        Almacen.validar(copiado)?.let { campo.setText(it) }

        findViewById<View>(R.id.abrir).setOnClickListener {
            startActivity(AgendaWidget.abrirAgenda(this, "ajustes?app=android"))
        }
        findViewById<View>(R.id.guardar).setOnClickListener {
            val d = Almacen.validar(campo.text?.toString())
            if (d == null) {
                error.text = "Esa no es una dirección de widget de tu agenda. Copiala de Ajustes → Widget."
                error.visibility = View.VISIBLE
            } else {
                Almacen.guardarDireccion(this, d)
                listo()
            }
        }
    }

    private fun resultado() = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)

    private fun listo() {
        AgendaWidget.actualizarTodos(this)
        setResult(RESULT_OK, resultado())
        finish()
    }
}
