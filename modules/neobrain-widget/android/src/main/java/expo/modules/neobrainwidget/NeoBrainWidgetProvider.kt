package expo.modules.neobrainwidget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context

/** Le widget barre. Tout l'affichage est dans WidgetRenderer, l'état dans WidgetStore. */
class NeoBrainWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val views = WidgetRenderer.render(context)
    for (id in ids) manager.updateAppWidget(id, views)
  }
}
