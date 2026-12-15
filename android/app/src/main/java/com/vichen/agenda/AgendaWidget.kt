package com.vichen.agenda

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/** Widget de la pantalla de inicio: hoy y los próximos días, con horario. */
class AgendaWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { pintar(context, manager, it) }
        manager.notifyAppWidgetViewDataChanged(ids, R.id.lista)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACCION_REFRESCAR) actualizarTodos(context)
    }

    companion object {
        const val ACCION_REFRESCAR = "com.vichen.agenda.REFRESCAR"

        fun actualizarTodos(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, AgendaWidget::class.java))
            ids.forEach { pintar(context, manager, it) }
            manager.notifyAppWidgetViewDataChanged(ids, R.id.lista)
        }

        private fun flags(mutable: Boolean = false): Int {
            var f = PendingIntent.FLAG_UPDATE_CURRENT
            f = f or if (mutable && Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE
            else if (!mutable) PendingIntent.FLAG_IMMUTABLE else 0
            return f
        }

        fun abrirAgenda(context: Context, ruta: String = ""): Intent =
            Intent(Intent.ACTION_VIEW, Uri.parse(Almacen.INICIO + (ruta.ifEmpty { "?app=android" }))).apply {
                setClassName(context, "com.google.androidbrowserhelper.trusted.LauncherActivity")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }

        fun pintar(context: Context, manager: AppWidgetManager, id: Int) {
            val v = RemoteViews(context.packageName, R.layout.widget)

            val fecha = SimpleDateFormat("EEEE d MMM", Locale("es", "AR")).apply {
                timeZone = TimeZone.getTimeZone("America/Argentina/Mendoza")
            }.format(Date()).replace(".", "")
            v.setTextViewText(R.id.titulo, fecha.replaceFirstChar { it.uppercase() })

            // La lista la arma ServicioWidget (baja los datos en segundo plano).
            val servicio = Intent(context, ServicioWidget::class.java).apply {
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                data = Uri.parse("agenda://widget/$id")
            }
            @Suppress("DEPRECATION")
            v.setRemoteAdapter(R.id.lista, servicio)
            v.setEmptyView(R.id.lista, R.id.vacio)

            // Tocar una fila o el título abre la agenda.
            v.setPendingIntentTemplate(
                R.id.lista,
                PendingIntent.getActivity(context, 1, abrirAgenda(context), flags(mutable = true)),
            )
            v.setOnClickPendingIntent(
                R.id.cabeza,
                PendingIntent.getActivity(context, 2, abrirAgenda(context), flags()),
            )

            // Si todavía no está conectado, el aviso abre la pantalla para conectarlo.
            val conectar = Intent(context, ConfigurarWidget::class.java).apply {
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                data = Uri.parse("agenda://configurar/$id")
            }
            v.setOnClickPendingIntent(
                R.id.vacio,
                PendingIntent.getActivity(context, 3, conectar, flags()),
            )
            v.setTextViewText(
                R.id.vacio,
                if (Almacen.direccion(context) == null) "Tocá acá para conectar el widget con tu agenda."
                else "Trayendo tu agenda…",
            )

            val refrescar = Intent(context, AgendaWidget::class.java).setAction(ACCION_REFRESCAR)
            v.setOnClickPendingIntent(
                R.id.refrescar,
                PendingIntent.getBroadcast(context, 4, refrescar, flags()),
            )

            manager.updateAppWidget(id, v)
        }
    }
}
