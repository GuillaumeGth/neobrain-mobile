package expo.modules.neobrainwidget

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.widget.RemoteViews
import java.io.File

/** Construit la vue du widget pour l'état courant (voir la maquette « tous les états du vocal »). */
object WidgetRenderer {
  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  fun render(ctx: Context): RemoteViews {
    var state = WidgetStore.state(ctx)
    val hasVoice = WidgetStore.voicePath(ctx)?.let { File(it).exists() } == true

    // Le processus a pu être tué : on retombe sur un état cohérent.
    if (state == WidgetState.RECORDING && !VoiceService.recording) state = if (hasVoice) WidgetState.REVIEW else WidgetState.IDLE
    if (state == WidgetState.PLAYING && !VoiceService.playing) state = WidgetState.REVIEW
    if (state == WidgetState.REVIEW && !hasVoice) state = WidgetState.IDLE
    if (state == WidgetState.SENDING && !SendService.running) state = if (hasVoice) WidgetState.FAILED else WidgetState.IDLE
    if (state == WidgetState.SENT && System.currentTimeMillis() - WidgetStore.sentAt(ctx) > WidgetStore.SENT_SHOWN_MS) state = WidgetState.IDLE

    return when (state) {
      WidgetState.RECORDING -> recording(ctx)
      WidgetState.REVIEW -> review(ctx, playing = false)
      WidgetState.PLAYING -> review(ctx, playing = true)
      WidgetState.SENDING -> RemoteViews(ctx.packageName, R.layout.nb_widget_sending)
      WidgetState.FAILED -> failed(ctx)
      WidgetState.SENT -> idle(ctx, sent = true)
      WidgetState.IDLE -> idle(ctx, sent = false)
    }
  }

  private fun idle(ctx: Context, sent: Boolean): RemoteViews {
    val v = RemoteViews(ctx.packageName, R.layout.nb_widget_idle)
    val signed = WidgetStore.signedIn(ctx)
    val draft = WidgetStore.draft(ctx).trim()
    when {
      !signed -> {
        v.setTextViewText(R.id.nb_hint, "Connecte NeoBrain pour commencer")
        v.setTextColor(R.id.nb_hint, ctx.getColor(R.color.nb_soft))
        v.setInt(R.id.nb_mic, "setBackgroundResource", R.drawable.nb_bg_circle_dim)
        v.setImageViewResource(R.id.nb_mic_icon, R.drawable.nb_ic_mic_dim)
        v.setViewVisibility(R.id.nb_cam, android.view.View.GONE)
        val open = openApp(ctx, "neobrain://", 10)
        v.setOnClickPendingIntent(R.id.nb_root, open)
        v.setOnClickPendingIntent(R.id.nb_text_area, open)
        v.setOnClickPendingIntent(R.id.nb_mic, open)
        return v
      }
      sent -> {
        v.setImageViewResource(R.id.nb_lead, R.drawable.nb_ic_check)
        v.setTextViewText(R.id.nb_hint, if (WidgetStore.sentKind(ctx) == "text") "Souvenir envoyé" else "Vocal envoyé")
        v.setTextColor(R.id.nb_hint, ctx.getColor(R.color.nb_ok))
      }
      draft.isNotEmpty() -> {
        v.setTextViewText(R.id.nb_hint, "Brouillon · $draft")
        v.setTextColor(R.id.nb_hint, ctx.getColor(R.color.nb_soft))
      }
    }
    v.setOnClickPendingIntent(R.id.nb_text_area, PendingIntent.getActivity(
      ctx, 11, Intent(ctx, TextCardActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS))
    v.setOnClickPendingIntent(R.id.nb_cam, openApp(ctx, "neobrain://photo", 12))
    val micOk = ctx.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    v.setOnClickPendingIntent(R.id.nb_mic,
      if (micOk) voice(ctx, VoiceService.ACTION_RECORD, 13, foreground = true)
      // Le micro n'est pas encore autorisé : l'écran vocal de l'appli le demande.
      else openApp(ctx, "neobrain://vocal", 14))
    return v
  }

  private fun recording(ctx: Context): RemoteViews {
    val v = RemoteViews(ctx.packageName, R.layout.nb_widget_recording)
    v.setChronometer(R.id.nb_chrono, WidgetStore.recBase(ctx), null, true)
    v.setOnClickPendingIntent(R.id.nb_stop, voice(ctx, VoiceService.ACTION_STOP, 20, foreground = false))
    return v
  }

  private fun review(ctx: Context, playing: Boolean): RemoteViews {
    val v = RemoteViews(ctx.packageName, R.layout.nb_widget_review)
    val dur = format(WidgetStore.durationMs(ctx))
    if (playing) {
      v.setImageViewResource(R.id.nb_play_icon, R.drawable.nb_ic_pause)
      v.setContentDescription(R.id.nb_play, "Pause")
      v.setViewVisibility(R.id.nb_pos, android.view.View.VISIBLE)
      v.setChronometer(R.id.nb_pos, WidgetStore.playBase(ctx), null, true)
      v.setTextViewText(R.id.nb_dur, " / $dur")
      v.setOnClickPendingIntent(R.id.nb_play, voice(ctx, VoiceService.ACTION_PAUSE, 30, foreground = false))
    } else {
      v.setTextViewText(R.id.nb_dur, dur)
      v.setOnClickPendingIntent(R.id.nb_play, voice(ctx, VoiceService.ACTION_PLAY, 31, foreground = true))
    }
    v.setOnClickPendingIntent(R.id.nb_redo, voice(ctx, VoiceService.ACTION_REDO, 32, foreground = true))
    v.setOnClickPendingIntent(R.id.nb_del, action(ctx, WidgetActionReceiver.ACTION_DELETE, 33))
    v.setOnClickPendingIntent(R.id.nb_send, sendVoice(ctx, 34))
    return v
  }

  private fun failed(ctx: Context): RemoteViews {
    val v = RemoteViews(ctx.packageName, R.layout.nb_widget_failed)
    v.setTextViewText(R.id.nb_error, WidgetStore.error(ctx) ?: "Pas de réseau")
    v.setOnClickPendingIntent(R.id.nb_del, action(ctx, WidgetActionReceiver.ACTION_DELETE, 40))
    v.setOnClickPendingIntent(R.id.nb_retry, sendVoice(ctx, 41))
    return v
  }

  fun format(ms: Long): String {
    val s = (ms / 1000).coerceAtLeast(0)
    return "%d:%02d".format(s / 60, s % 60)
  }

  // Lancer un service de premier plan depuis un tap sur un widget est permis par Android.
  private fun voice(ctx: Context, a: String, code: Int, foreground: Boolean): PendingIntent {
    val i = Intent(ctx, VoiceService::class.java).setAction(a)
    return if (foreground) fgService(ctx, code, i) else PendingIntent.getService(ctx, code, i, FLAGS)
  }

  private fun sendVoice(ctx: Context, code: Int): PendingIntent =
    fgService(ctx, code, SendService.voiceIntent(ctx))

  private fun fgService(ctx: Context, code: Int, i: Intent): PendingIntent =
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) PendingIntent.getForegroundService(ctx, code, i, FLAGS)
    else PendingIntent.getService(ctx, code, i, FLAGS)

  private fun action(ctx: Context, a: String, code: Int): PendingIntent =
    PendingIntent.getBroadcast(ctx, code, Intent(ctx, WidgetActionReceiver::class.java).setAction(a), FLAGS)

  private fun openApp(ctx: Context, uri: String, code: Int): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse(uri)).setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return PendingIntent.getActivity(ctx, code, i, FLAGS)
  }

  /** Ouvre la photo de l'appli avec une note (depuis la carte texte). */
  fun photoIntent(ctx: Context, note: String): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("neobrain://photo?note=" + Uri.encode(note)))
      .setPackage(ctx.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

}
