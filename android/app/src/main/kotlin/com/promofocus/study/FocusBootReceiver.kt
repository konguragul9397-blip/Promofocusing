package com.promofocus.study

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class FocusBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        val prefs = context.getSharedPreferences(FocusTimerService.PREFS_NAME, Context.MODE_PRIVATE)
        val isActive = prefs.getBoolean(FocusTimerService.KEY_ACTIVE, false)
        if (!isActive) return

        val endTimeMs = prefs.getLong(FocusTimerService.KEY_END_TIME_MS, 0L)
        if (action == Intent.ACTION_BOOT_COMPLETED || action == FocusTimerService.ACTION_TIMER_ALARM) {
            val serviceIntent = Intent(context, FocusTimerService::class.java).apply {
                this.action = if (endTimeMs > System.currentTimeMillis()) {
                    FocusTimerService.ACTION_RESTORE
                } else {
                    FocusTimerService.ACTION_RESTORE
                }
            }
            context.startForegroundService(serviceIntent)
        }
    }
}
