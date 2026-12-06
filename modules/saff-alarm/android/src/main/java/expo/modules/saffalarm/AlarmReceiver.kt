package expo.modules.saffalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fired by the system alarm clock at Fajr time. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getIntExtra(AlarmScheduler.EXTRA_ID, 0)
    val title = intent.getStringExtra(AlarmScheduler.EXTRA_TITLE) ?: "Fajr"
    val body = intent.getStringExtra(AlarmScheduler.EXTRA_BODY) ?: "Time to pray. Snap your mat to stop the alarm."
    val since = intent.getLongExtra(AlarmScheduler.EXTRA_SINCE, 0L)
    // Swiped away: ring again, unless it has been going for too long already.
    if (since > 0L && System.currentTimeMillis() - since > AlarmScheduler.RERING_FOR_MS) return
    AlarmScheduler.ring(context, id, title, body, if (since > 0L) since else System.currentTimeMillis())
  }
}

/** Alarms are cleared on reboot or app update; put the saved ones back. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    AlarmScheduler.restoreAfterBoot(context)
  }
}
