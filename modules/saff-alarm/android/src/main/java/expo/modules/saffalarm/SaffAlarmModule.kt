package expo.modules.saffalarm

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SaffAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context is not available")

  private fun openSettings(action: String) {
    val intent = Intent(action).apply {
      data = Uri.parse("package:${context.packageName}")
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    try {
      context.startActivity(intent)
    } catch (_: Exception) {
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }

  override fun definition() = ModuleDefinition {
    Name("SaffAlarm")

    Function("schedule") { id: Int, atMs: Double, title: String, body: String ->
      AlarmScheduler.schedule(context, id, atMs.toLong(), title, body)
    }

    Function("cancel") { id: Int ->
      AlarmScheduler.cancel(context, id)
    }

    Function("cancelAll") {
      AlarmScheduler.cancelAll(context)
    }

    Function("stopRinging") {
      AlarmScheduler.stopRinging(context)
      appContext.currentActivity?.let { AlarmScheduler.setShowOverLockScreen(it, false) }
    }

    Function("ringNow") { title: String, body: String ->
      AlarmScheduler.ring(context, 0, title, body)
    }

    Function("canScheduleExact") {
      AlarmScheduler.canScheduleExact(context)
    }

    Function("canUseFullScreen") {
      AlarmScheduler.canUseFullScreen(context)
    }

    Function("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= 31) openSettings(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
    }

    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= 34) openSettings(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
    }

    Function("setShowOverLockScreen") { on: Boolean ->
      appContext.currentActivity?.let { AlarmScheduler.setShowOverLockScreen(it, on) }
    }

    // Opened by the alarm: show over the lock screen straight away, before JS has loaded.
    OnActivityEntersForeground {
      val activity = appContext.currentActivity
      if (activity != null && AlarmScheduler.isAlarmIntent(activity.intent)) {
        AlarmScheduler.setShowOverLockScreen(activity, true)
      }
    }

    OnNewIntent { intent ->
      val activity = appContext.currentActivity
      if (activity != null && AlarmScheduler.isAlarmIntent(intent)) {
        AlarmScheduler.setShowOverLockScreen(activity, true)
      }
    }
  }
}
