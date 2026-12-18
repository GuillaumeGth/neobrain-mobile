package expo.modules.neobrainwidget

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import java.io.File

/**
 * Enregistre et relit le vocal depuis le widget, sans ouvrir l'appli.
 * Rien n'est envoyé ici : Arrêter mène toujours à la relecture, seul Envoyer (SendService) envoie.
 */
class VoiceService : Service() {
  private var recorder: MediaRecorder? = null
  private var player: MediaPlayer? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_RECORD -> startRecording()
      ACTION_REDO -> { WidgetStore.voicePath(this)?.let { File(it).delete() }; WidgetStore.setVoicePath(this, null); startRecording() }
      ACTION_STOP -> stopRecording()
      ACTION_PLAY -> startPlaying()
      ACTION_PAUSE -> stopPlaying()
      else -> stopIfIdle()
    }
    WidgetStore.refresh(this)
    return START_NOT_STICKY
  }

  private fun goForeground(type: Int, text: String): Boolean = try {
    val n = Notifs.build(this, text, R.drawable.nb_ic_stat_mic)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(Notifs.ID_VOICE, n, type)
    else startForeground(Notifs.ID_VOICE, n)
    true
  } catch (e: Exception) {
    // Micro refusé ou démarrage interdit : on n'enregistre pas.
    WidgetStore.setError(this, "Micro indisponible")
    false
  }

  private fun startRecording() {
    if (!goForeground(ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE, "NeoBrain enregistre")) { stopSelf(); return }
    stopPlaying(refresh = false)
    if (recording) return
    val file = File(WidgetStore.voiceDir(this), "vocal-${System.currentTimeMillis()}.m4a")
    val r = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(this) else @Suppress("DEPRECATION") MediaRecorder()
    try {
      r.setAudioSource(MediaRecorder.AudioSource.MIC)
      r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
      r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
      r.setAudioChannels(1)
      r.setAudioSamplingRate(44_100)
      r.setAudioEncodingBitRate(64_000)
      r.setMaxDuration(WidgetStore.MAX_RECORDING_MS)
      r.setOutputFile(file.absolutePath)
      r.setOnInfoListener { _, what, _ ->
        if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) { stopRecording(); WidgetStore.refresh(this) }
      }
      r.prepare()
      r.start()
    } catch (e: Exception) {
      r.release(); file.delete()
      WidgetStore.setState(this, WidgetState.IDLE)
      stopForeground(STOP_FOREGROUND_REMOVE); stopSelf()
      return
    }
    recorder = r
    recording = true
    WidgetStore.setVoicePath(this, file.absolutePath)
    WidgetStore.setRecBase(this, SystemClock.elapsedRealtime())
    WidgetStore.setError(this, null)
    WidgetStore.setState(this, WidgetState.RECORDING)
  }

  private fun stopRecording() {
    val r = recorder ?: run { stopIfIdle(); return }
    val ok = runCatching { r.stop() }.isSuccess
    r.release()
    recorder = null
    recording = false
    if (ok) {
      WidgetStore.setDurationMs(this, SystemClock.elapsedRealtime() - WidgetStore.recBase(this))
      WidgetStore.setState(this, WidgetState.REVIEW)
    } else {
      // Trop court pour être lisible : on efface.
      WidgetStore.discardVoice(this)
    }
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun startPlaying() {
    val path = WidgetStore.voicePath(this) ?: run { stopIfIdle(); return }
    if (!goForeground(ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK, "NeoBrain lit ton vocal")) { stopSelf(); return }
    stopPlaying(refresh = false)
    val p = MediaPlayer()
    try {
      p.setDataSource(path)
      p.prepare()
      p.setOnCompletionListener { stopPlaying() }
      p.start()
    } catch (e: Exception) {
      p.release(); stopIfIdle(); return
    }
    player = p
    playing = true
    WidgetStore.setPlayBase(this, SystemClock.elapsedRealtime())
    WidgetStore.setState(this, WidgetState.PLAYING)
  }

  private fun stopPlaying(refresh: Boolean = true) {
    player?.let { runCatching { it.stop() }; it.release() }
    player = null
    if (!playing) return
    playing = false
    WidgetStore.setState(this, WidgetState.REVIEW)
    if (refresh) { WidgetStore.refresh(this); stopIfIdle() }
  }

  private fun stopIfIdle() {
    if (recorder == null && player == null) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
  }

  override fun onDestroy() {
    recorder?.let { runCatching { it.stop() }; it.release() }
    player?.release()
    if (recording) WidgetStore.setDurationMs(this, SystemClock.elapsedRealtime() - WidgetStore.recBase(this))
    recording = false; playing = false
    WidgetStore.refresh(this)
    super.onDestroy()
  }

  companion object {
    const val ACTION_RECORD = "expo.modules.neobrainwidget.RECORD"
    const val ACTION_REDO = "expo.modules.neobrainwidget.REDO"
    const val ACTION_STOP = "expo.modules.neobrainwidget.STOP"
    const val ACTION_PLAY = "expo.modules.neobrainwidget.PLAY"
    const val ACTION_PAUSE = "expo.modules.neobrainwidget.PAUSE"

    @Volatile var recording = false
      private set
    @Volatile var playing = false
      private set
  }
}
