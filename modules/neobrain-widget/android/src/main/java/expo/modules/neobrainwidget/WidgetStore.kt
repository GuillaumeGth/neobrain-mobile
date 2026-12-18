package expo.modules.neobrainwidget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import java.io.File

/**
 * État du widget, partagé entre le widget, les services et la carte texte.
 * Aucun jeton ici : la connexion vit dans SecureStore, côté JS. On garde seulement
 * « connecté ou non », le chemin du vocal local et le brouillon texte.
 */
enum class WidgetState { IDLE, RECORDING, REVIEW, PLAYING, SENDING, SENT, FAILED }

object WidgetStore {
  private const val PREFS = "neobrain_widget"
  const val SENT_SHOWN_MS = 3_000L
  const val MAX_RECORDING_MS = 15 * 60 * 1000

  private fun prefs(ctx: Context): SharedPreferences =
    ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun state(ctx: Context): WidgetState =
    runCatching { WidgetState.valueOf(prefs(ctx).getString("state", null) ?: "IDLE") }.getOrDefault(WidgetState.IDLE)

  fun setState(ctx: Context, s: WidgetState) {
    prefs(ctx).edit().putString("state", s.name).apply()
  }

  fun signedIn(ctx: Context) = prefs(ctx).getBoolean("signedIn", false)
  fun setSignedIn(ctx: Context, v: Boolean) = prefs(ctx).edit().putBoolean("signedIn", v).apply()

  /** Vocal en attente (enregistré, pas encore envoyé). */
  fun voicePath(ctx: Context): String? = prefs(ctx).getString("voicePath", null)
  fun setVoicePath(ctx: Context, p: String?) = prefs(ctx).edit().putString("voicePath", p).apply()

  fun recBase(ctx: Context) = prefs(ctx).getLong("recBase", 0L)
  fun setRecBase(ctx: Context, v: Long) = prefs(ctx).edit().putLong("recBase", v).apply()
  fun durationMs(ctx: Context) = prefs(ctx).getLong("durationMs", 0L)
  fun setDurationMs(ctx: Context, v: Long) = prefs(ctx).edit().putLong("durationMs", v).apply()
  fun playBase(ctx: Context) = prefs(ctx).getLong("playBase", 0L)
  fun setPlayBase(ctx: Context, v: Long) = prefs(ctx).edit().putLong("playBase", v).apply()

  fun sentKind(ctx: Context) = prefs(ctx).getString("sentKind", "voice") ?: "voice"
  fun sentAt(ctx: Context) = prefs(ctx).getLong("sentAt", 0L)
  fun markSent(ctx: Context, kind: String) =
    prefs(ctx).edit().putString("state", WidgetState.SENT.name).putString("sentKind", kind)
      .putLong("sentAt", System.currentTimeMillis()).apply()

  fun error(ctx: Context): String? = prefs(ctx).getString("error", null)
  fun setError(ctx: Context, e: String?) = prefs(ctx).edit().putString("error", e).apply()

  /** Brouillon de la carte texte (gardé quand on annule). */
  fun draft(ctx: Context): String = prefs(ctx).getString("draft", "") ?: ""
  fun setDraft(ctx: Context, t: String) = prefs(ctx).edit().putString("draft", t).apply()

  /** Résultat d'un envoi texte, lu par la carte : "sending", "sent", "failed:<message>" ou null. */
  fun textResult(ctx: Context): String? = prefs(ctx).getString("textResult", null)
  fun setTextResult(ctx: Context, r: String?) = prefs(ctx).edit().putString("textResult", r).apply()
  fun prefsForListening(ctx: Context): SharedPreferences = prefs(ctx)

  fun voiceDir(ctx: Context): File = File(ctx.filesDir, "widget-voice").apply { mkdirs() }

  /** Efface le vocal local et revient au repos. */
  fun discardVoice(ctx: Context) {
    voicePath(ctx)?.let { runCatching { File(it).delete() } }
    setVoicePath(ctx, null)
    setError(ctx, null)
    setState(ctx, WidgetState.IDLE)
  }

  fun refresh(ctx: Context) {
    val mgr = AppWidgetManager.getInstance(ctx)
    val ids = mgr.getAppWidgetIds(ComponentName(ctx, NeoBrainWidgetProvider::class.java))
    if (ids.isEmpty()) return
    val views = WidgetRenderer.render(ctx)
    for (id in ids) mgr.updateAppWidget(id, views)
  }
}
