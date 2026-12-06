package expo.modules.saffalarm

import android.app.Activity
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.view.WindowManager

/**
 * Schedules the Fajr alarm with the system alarm clock, and rings it as a full-screen,
 * looping alarm notification that opens Saff at saff://alarm until the mat is snapped.
 */
object AlarmScheduler {
  private const val CHANNEL_ID = "saff_fajr_alarm_v1"
  private const val NOTIFICATION_ID = 7001
  private const val PREFS = "saff_alarm"
  private const val ACTION_RING = "expo.modules.saffalarm.RING"
  const val EXTRA_ID = "id"
  const val EXTRA_TITLE = "title"
  const val EXTRA_BODY = "body"
  /** When this alarm first rang. A swiped-away alarm rings again, but not forever. */
  const val EXTRA_SINCE = "since"
  private const val ACTION_RERING = "expo.modules.saffalarm.RERING"
  /** Stop coming back after this long, even if it was never turned off in the app. */
  const val RERING_FOR_MS = 90L * 60 * 1000
  private const val ALARM_URL = "saff://alarm"

  private fun ringIntent(ctx: Context, id: Int, title: String, body: String): PendingIntent {
    val intent = Intent(ctx, AlarmReceiver::class.java).apply {
      action = ACTION_RING
      putExtra(EXTRA_ID, id)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_BODY, body)
    }
    return PendingIntent.getBroadcast(ctx, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun openAppIntent(ctx: Context, requestCode: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(ALARM_URL)).apply {
      setPackage(ctx.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(ctx, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun canScheduleExact(ctx: Context): Boolean {
    if (Build.VERSION.SDK_INT < 31) return true
    val am = ctx.getSystemService(AlarmManager::class.java) ?: return false
    return am.canScheduleExactAlarms()
  }

  fun canUseFullScreen(ctx: Context): Boolean {
    if (Build.VERSION.SDK_INT < 34) return true
    val nm = ctx.getSystemService(NotificationManager::class.java) ?: return false
    return nm.canUseFullScreenIntent()
  }

  fun schedule(ctx: Context, id: Int, atMs: Long, title: String, body: String) {
    val am = ctx.getSystemService(AlarmManager::class.java) ?: return
    val op = ringIntent(ctx, id, title, body)
    if (canScheduleExact(ctx)) {
      am.setAlarmClock(AlarmManager.AlarmClockInfo(atMs, openAppIntent(ctx, id + 100)), op)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, op)
    }
    // Remember it so it can be restored after a reboot.
    prefs(ctx).edit().putString("a_$id", "$atMs|$title|$body").apply()
  }

  fun cancel(ctx: Context, id: Int) {
    val am = ctx.getSystemService(AlarmManager::class.java) ?: return
    am.cancel(ringIntent(ctx, id, "", ""))
    prefs(ctx).edit().remove("a_$id").apply()
  }

  fun cancelAll(ctx: Context) {
    val p = prefs(ctx)
    p.all.keys.filter { it.startsWith("a_") }.forEach { key ->
      key.removePrefix("a_").toIntOrNull()?.let { cancel(ctx, it) }
    }
  }

  fun restoreAfterBoot(ctx: Context) {
    val now = System.currentTimeMillis()
    prefs(ctx).all.forEach { (key, value) ->
      if (!key.startsWith("a_") || value !is String) return@forEach
      val id = key.removePrefix("a_").toIntOrNull() ?: return@forEach
      val parts = value.split("|", limit = 3)
      val at = parts.getOrNull(0)?.toLongOrNull() ?: return@forEach
      if (at > now) schedule(ctx, id, at, parts.getOrElse(1) { "Fajr" }, parts.getOrElse(2) { "" })
      else prefs(ctx).edit().remove(key).apply()
    }
  }

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun ensureChannel(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
    if (nm.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(CHANNEL_ID, "Fajr alarm", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Wakes you for Fajr and keeps ringing until you snap your prayer mat"
      val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      setSound(
        sound,
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 800, 600, 800)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    nm.createNotificationChannel(channel)
  }

  /**
   * Swiping the alarm away (possible since Android 14) doesn't turn it off: it rings again.
   * Only scanning the mat, or the hold-to-turn-off in the app, really stops it.
   */
  private fun reringIntent(ctx: Context, id: Int, title: String, body: String, since: Long): PendingIntent {
    val intent = Intent(ctx, AlarmReceiver::class.java).apply {
      action = ACTION_RERING
      putExtra(EXTRA_ID, id)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_BODY, body)
      putExtra(EXTRA_SINCE, since)
    }
    return PendingIntent.getBroadcast(ctx, 9000 + id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun ring(ctx: Context, id: Int, title: String, body: String, since: Long = System.currentTimeMillis()) {
    prefs(ctx).edit().remove("a_$id").apply()
    ensureChannel(ctx)
    val open = openAppIntent(ctx, 0)
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, CHANNEL_ID) else Notification.Builder(ctx)
    builder
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(title)
      .setContentText(body)
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      .setDeleteIntent(reringIntent(ctx, id, title, body, since))
    if (Build.VERSION.SDK_INT < 26) {
      @Suppress("DEPRECATION")
      builder.setPriority(Notification.PRIORITY_MAX)
      @Suppress("DEPRECATION")
      builder.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), android.media.AudioManager.STREAM_ALARM)
    }
    val notification = builder.build()
    // Keep repeating the sound until the alarm is stopped from the app.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    try {
      ctx.getSystemService(NotificationManager::class.java)?.notify(NOTIFICATION_ID, notification)
    } catch (_: SecurityException) {
      // Notifications are off for Saff; the in-app alarm screen still rings when opened.
    }
  }

  fun stopRinging(ctx: Context) {
    ctx.getSystemService(NotificationManager::class.java)?.cancel(NOTIFICATION_ID)
  }

  fun isAlarmIntent(intent: Intent?): Boolean = intent?.data?.toString()?.startsWith(ALARM_URL) == true

  /** Let the alarm screen show over the lock screen and wake the display, only while it's ringing. */
  fun setShowOverLockScreen(activity: Activity, on: Boolean) {
    activity.runOnUiThread {
      if (Build.VERSION.SDK_INT >= 27) {
        activity.setShowWhenLocked(on)
        activity.setTurnScreenOn(on)
      } else {
        @Suppress("DEPRECATION")
        val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
      }
      if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
  }
}
