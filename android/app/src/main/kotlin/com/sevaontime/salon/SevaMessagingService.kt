package com.sevaontime.salon

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class SevaMessagingService : FirebaseMessagingService() {

  override fun onNewToken(token: String) {
    super.onNewToken(token)
    saveFcmToken(applicationContext, token)
    sendBroadcast(
      Intent(ACTION_FCM_TOKEN).apply {
        setPackage(packageName)
        putExtra(EXTRA_FCM_TOKEN, token)
      }
    )
  }

  override fun onMessageReceived(message: RemoteMessage) {
    super.onMessageReceived(message)
    val title = message.notification?.title ?: message.data["title"] ?: "SevaOnTime"
    val body = message.notification?.body ?: message.data["body"] ?: "You have a new booking update."
    val route = message.data["route"] ?: "/bookings"
    showBrandNotification(applicationContext, title, body, route)
  }

  companion object {
    const val CHANNEL_ID = "sevaontime_bookings"
    const val PREFS_NAME = "sevaontime_prefs"
    const val KEY_FCM_TOKEN = "fcm_token"
    const val KEY_APP_URL = "app_url"
    const val ACTION_FCM_TOKEN = "com.sevaontime.salon.FCM_TOKEN"
    const val EXTRA_FCM_TOKEN = "fcm_token"
    const val EXTRA_ROUTE = "route"

    fun saveFcmToken(context: Context, token: String) {
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY_FCM_TOKEN, token)
        .apply()
    }

    fun getSavedFcmToken(context: Context): String {
      return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getString(KEY_FCM_TOKEN, "") ?: ""
    }

    fun ensureNotificationChannel(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
          val channel = NotificationChannel(
            CHANNEL_ID,
            "Bookings & Updates",
            NotificationManager.IMPORTANCE_HIGH
          ).apply {
            description = "Instant alerts for salon appointments and booking status changes."
            enableLights(true)
            lightColor = Color.parseColor("#FACC15")
            enableVibration(true)
          }
          manager.createNotificationChannel(channel)
        }
      }
    }

    fun showBrandNotification(context: Context, title: String, body: String, route: String = "/bookings") {
      ensureNotificationChannel(context)
      val intent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        putExtra(EXTRA_ROUTE, route)
      }
      val pendingIntent = PendingIntent.getActivity(
        context,
        route.hashCode(),
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      val notification = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(R.drawable.ic_stat_scissors)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
        .setColor(Color.parseColor("#FACC15"))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setAutoCancel(true)
        .setContentIntent(pendingIntent)
        .build()

      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.notify((System.currentTimeMillis() and 0x7FFFFFFF).toInt(), notification)
    }
  }
}
