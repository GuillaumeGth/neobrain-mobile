package expo.modules.neobrainwidget

import android.content.Context
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** Pont JS : l'appli dit si on est connecté, la tâche d'envoi dit si l'envoi a réussi. */
class NeoBrainWidgetModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("NeoBrainWidget")

    Function("setSignedIn") { signedIn: Boolean ->
      WidgetStore.setSignedIn(ctx, signedIn)
      WidgetStore.refresh(ctx)
    }

    Function("refresh") {
      WidgetStore.refresh(ctx)
    }

    Function("sendDone") { ok: Boolean, kind: String, message: String? ->
      val c = ctx
      if (ok) {
        if (kind == "voice") {
          WidgetStore.voicePath(c)?.let { File(it).delete() }
          WidgetStore.setVoicePath(c, null)
        } else {
          WidgetStore.setDraft(c, "")
          WidgetStore.setTextResult(c, "sent")
        }
        WidgetStore.setError(c, null)
        WidgetStore.markSent(c, kind)
        // « Envoyé » reste 3 s, puis retour au repos.
        Handler(Looper.getMainLooper()).postDelayed({
          if (WidgetStore.state(c) == WidgetState.SENT) WidgetStore.setState(c, WidgetState.IDLE)
          WidgetStore.refresh(c)
        }, WidgetStore.SENT_SHOWN_MS + 100)
      } else if (kind == "voice") {
        WidgetStore.setError(c, message ?: "Pas de réseau")
        WidgetStore.setState(c, WidgetState.FAILED)
      } else {
        WidgetStore.setTextResult(c, "failed:" + (message ?: "Pas de réseau"))
      }
      WidgetStore.refresh(c)
    }
  }
}
