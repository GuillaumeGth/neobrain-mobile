package expo.modules.neobrainwidget

import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import java.io.File

/**
 * Envoie un vocal ou un texte à NeoBrain depuis le widget, sans écran : lance la tâche JS
 * « NeoBrainWidgetSend » (src/widget/sendTask.ts), qui réutilise l'OAuth et les outils MCP de l'appli.
 * N'est lancé que par un tap sur Envoyer ou Réessayer.
 */
class SendService : HeadlessJsTaskService() {
  private var kind = "voice"

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    try {
      val n = Notifs.build(this, "Envoi à NeoBrain", R.drawable.nb_ic_stat_send)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(Notifs.ID_SEND, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
      else startForeground(Notifs.ID_SEND, n)
    } catch (e: Exception) {
      fail("Envoi impossible pour l'instant")
      stopSelf()
      return START_NOT_STICKY
    }
    kind = intent?.getStringExtra(EXTRA_KIND) ?: "voice"
    if (kind == "voice") {
      val path = WidgetStore.voicePath(this)
      if (path == null || !File(path).exists()) { WidgetStore.discardVoice(this); WidgetStore.refresh(this); stopSelf(); return START_NOT_STICKY }
    }
    running = true
    if (kind == "voice") { WidgetStore.setError(this, null); WidgetStore.setState(this, WidgetState.SENDING) }
    else WidgetStore.setTextResult(this, "sending")
    WidgetStore.refresh(this)
    return super.onStartCommand(intent, flags, startId)
  }

  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val data = Arguments.createMap()
    data.putString("kind", kind)
    if (kind == "voice") data.putString("uri", "file://" + WidgetStore.voicePath(this))
    else data.putString("content", intent?.getStringExtra(EXTRA_CONTENT) ?: "")
    // Autorisé même si l'appli est au premier plan (la carte texte en fait partie).
    return HeadlessJsTaskConfig(TASK, data, 150_000L, true)
  }

  private fun fail(message: String) {
    if (kind == "voice") { WidgetStore.setError(this, message); WidgetStore.setState(this, WidgetState.FAILED) }
    else WidgetStore.setTextResult(this, "failed:$message")
  }

  override fun onDestroy() {
    running = false
    // La tâche JS s'est arrêtée sans répondre (délai dépassé, erreur) : on le dit, rien n'est perdu.
    if (kind == "voice" && WidgetStore.state(this) == WidgetState.SENDING) fail("Envoi interrompu")
    if (kind == "text" && WidgetStore.textResult(this) == "sending") fail("Envoi interrompu")
    WidgetStore.refresh(this)
    super.onDestroy()
  }

  companion object {
    const val TASK = "NeoBrainWidgetSend"
    private const val EXTRA_KIND = "kind"
    private const val EXTRA_CONTENT = "content"
    @Volatile var running = false
      private set

    fun voiceIntent(ctx: Context) = Intent(ctx, SendService::class.java).setAction("voice").putExtra(EXTRA_KIND, "voice")
    fun textIntent(ctx: Context, content: String) =
      Intent(ctx, SendService::class.java).setAction("text").putExtra(EXTRA_KIND, "text").putExtra(EXTRA_CONTENT, content)
  }
}
