package expo.modules.neobrainwidget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Actions rapides du widget qui n'ont besoin ni du micro ni du réseau. */
class WidgetActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      ACTION_DELETE -> WidgetStore.discardVoice(context)
      ACTION_BACK_TO_IDLE -> if (WidgetStore.state(context) == WidgetState.SENT) WidgetStore.setState(context, WidgetState.IDLE)
    }
    WidgetStore.refresh(context)
  }

  companion object {
    const val ACTION_DELETE = "expo.modules.neobrainwidget.DELETE"
    const val ACTION_BACK_TO_IDLE = "expo.modules.neobrainwidget.BACK_TO_IDLE"
  }
}
