package expo.modules.neobrainwidget

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context

/**
 * Notifications imposées par Android pour un service de premier plan (micro, lecture, envoi).
 * Guillaume ne veut pas de notification dessinée : canal silencieux, sans bouton, le plus discret possible.
 */
object Notifs {
  private const val CHANNEL = "nb_widget"
  const val ID_VOICE = 4201
  const val ID_SEND = 4202

  fun build(ctx: Context, text: String, icon: Int): Notification {
    if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      return Notification.Builder(ctx).setSmallIcon(icon).setContentTitle(text).setOngoing(true)
        .setPriority(Notification.PRIORITY_MIN).build()
    }
    val nm = ctx.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) == null) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Widget NeoBrain", NotificationManager.IMPORTANCE_MIN).apply {
        setShowBadge(false)
        setSound(null, null)
        enableVibration(false)
      })
    }
    return Notification.Builder(ctx, CHANNEL)
      .setSmallIcon(icon)
      .setContentTitle(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_SERVICE)
      .build()
  }
}
