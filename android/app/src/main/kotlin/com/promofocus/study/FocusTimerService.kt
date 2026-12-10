package com.promofocus.study

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.util.Locale

class FocusTimerService : Service() {

    companion object {
        const val PREFS_NAME = "promofocus_native_timer"
        const val KEY_ACTIVE = "timer_active"
        const val KEY_MODE = "timer_mode" // "focus" or "break"
        const val KEY_SESSION_ID = "session_id"
        const val KEY_END_TIME_MS = "end_time_ms"
        const val KEY_SUBJECT = "subject_name"
        const val KEY_BLOCK_NOTIFS = "block_notifs"
        const val KEY_ALLOW_CALLS = "allow_calls"
        const val KEY_PREV_FILTER = "prev_interruption_filter"

        const val ACTION_START = "com.promofocus.study.ACTION_START_FOCUS"
        const val ACTION_START_BREAK = "com.promofocus.study.ACTION_START_BREAK"
        const val ACTION_STOP = "com.promofocus.study.ACTION_STOP_FOCUS"
        const val ACTION_RESTORE = "com.promofocus.study.ACTION_RESTORE_FOCUS"
        const val ACTION_TIMER_ALARM = "com.promofocus.study.ACTION_TIMER_ALARM"

        const val EXTRA_SESSION_ID = "sessionId"
        const val EXTRA_END_TIME_MS = "endTimeMs"
        const val EXTRA_SUBJECT = "subjectName"
        const val EXTRA_CONFIG_JSON = "configJson"

        private const val CHANNEL_TIMER_ID = "promofocus_active_timer"
        private const val CHANNEL_ALERT_ID = "promofocus_completion_alert"
        private const val NOTIFICATION_TIMER_ID = 3001
        private const val NOTIFICATION_COMPLETE_ID = 3002

        fun createChannels(context: Context) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            val timerChannel = NotificationChannel(
                CHANNEL_TIMER_ID,
                context.getString(R.string.focus_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = context.getString(R.string.focus_channel_description)
                setShowBadge(false)
            }
            nm.createNotificationChannel(timerChannel)

            val alertChannel = NotificationChannel(
                CHANNEL_ALERT_ID,
                "Session Completion Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Notifies when a focus or break session completes"
                enableVibration(true)
            }
            nm.createNotificationChannel(alertChannel)
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private var endTimeMs: Long = 0L
    private var timerMode: String = "focus"
    private var subjectName: String = "Focus Session"
    private var allowCalls: Boolean = true
    private var blockNotifications: Boolean = false
    private var wakeLock: PowerManager.WakeLock? = null

    private val tickRunnable = object : Runnable {
        override fun run() {
            val remainingMs = endTimeMs - System.currentTimeMillis()
            if (remainingMs <= 0L) {
                completeSessionAndStop()
                return
            }

            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIFICATION_TIMER_ID, buildCountdownNotification(remainingMs))
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannels(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                clearPersistedTimer()
                restoreDndFilter()
                cancelCompletionAlarm()
                stopForegroundCompat()
                stopSelf()
                return START_NOT_STICKY
            }

            ACTION_RESTORE -> {
                val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val active = prefs.getBoolean(KEY_ACTIVE, false)
                val storedEnd = prefs.getLong(KEY_END_TIME_MS, 0L)
                if (!active || storedEnd <= System.currentTimeMillis()) {
                    clearPersistedTimer()
                    restoreDndFilter()
                    stopForegroundCompat()
                    stopSelf()
                    return START_NOT_STICKY
                }
                timerMode = prefs.getString(KEY_MODE, "focus") ?: "focus"
                endTimeMs = storedEnd
                subjectName = prefs.getString(KEY_SUBJECT, "Focus Session") ?: "Focus Session"
                blockNotifications = prefs.getBoolean(KEY_BLOCK_NOTIFS, false)
                allowCalls = prefs.getBoolean(KEY_ALLOW_CALLS, true)
                beginForegroundTracking()
                return START_STICKY
            }

            ACTION_START_BREAK -> {
                // Temporarily release focus DND restrictions during break while keeping timer accurate
                restoreDndFilter()
                timerMode = "break"
                endTimeMs = intent.getLongExtra(EXTRA_END_TIME_MS, 0L)
                subjectName = intent.getStringExtra(EXTRA_SUBJECT) ?: "Rest Break"
                blockNotifications = false
                allowCalls = true

                if (endTimeMs <= System.currentTimeMillis()) {
                    clearPersistedTimer()
                    stopForegroundCompat()
                    stopSelf()
                    return START_NOT_STICKY
                }

                persistTimer("", "break", endTimeMs, subjectName, false, true)
                scheduleCompletionAlarm(endTimeMs)
                beginForegroundTracking()
                return START_STICKY
            }

            ACTION_START -> {
                val sessionId = intent.getStringExtra(EXTRA_SESSION_ID) ?: ""
                timerMode = "focus"
                endTimeMs = intent.getLongExtra(EXTRA_END_TIME_MS, 0L)
                subjectName = intent.getStringExtra(EXTRA_SUBJECT) ?: "Focus Session"
                val configJson = intent.getStringExtra(EXTRA_CONFIG_JSON) ?: "{}"

                try {
                    val obj = JSONObject(configJson)
                    blockNotifications = obj.optBoolean("androidDndSuppression", false)
                    allowCalls = obj.optBoolean("allowIncomingCalls", true)
                } catch (_: Exception) {
                    blockNotifications = false
                    allowCalls = true
                }

                if (endTimeMs <= System.currentTimeMillis()) {
                    stopSelf()
                    return START_NOT_STICKY
                }

                persistTimer(sessionId, "focus", endTimeMs, subjectName, blockNotifications, allowCalls)
                applyFocusDndPolicyIfPermitted()
                scheduleCompletionAlarm(endTimeMs)
                beginForegroundTracking()
                return START_STICKY
            }

            else -> {
                stopSelf()
                return START_NOT_STICKY
            }
        }
    }

    private fun beginForegroundTracking() {
        val remaining = (endTimeMs - System.currentTimeMillis()).coerceAtLeast(1000L)
        val notification = buildCountdownNotification(remaining)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_TIMER_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_TIMER_ID, notification)
        }

        acquireShortWakeLock()
        handler.removeCallbacks(tickRunnable)
        handler.post(tickRunnable)
    }

    private fun completeSessionAndStop() {
        handler.removeCallbacks(tickRunnable)
        val completedMode = timerMode
        clearPersistedTimer()
        restoreDndFilter()
        cancelCompletionAlarm()
        releaseWakeLock()
        postCompletionNotification(completedMode)
        stopForegroundCompat()
        stopSelf()
    }

    private fun postCompletionNotification(completedMode: String) {
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val title = if (completedMode == "break") {
            "Break Complete — Strict Focus Resumed"
        } else {
            "PromoFocus Session Complete"
        }
        val body = if (completedMode == "break") {
            "Your $subjectName has ended. Open PromoFocus 3.0 to continue your locked focus session."
        } else {
            "Finished $subjectName. Open PromoFocus 3.0 to review or begin a break."
        }

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notification = NotificationCompat.Builder(this, CHANNEL_ALERT_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()

        try {
            nm.notify(NOTIFICATION_COMPLETE_ID, notification)
        } catch (_: SecurityException) {
            // Ignored if notification permission was revoked
        }
    }

    private fun buildCountdownNotification(remainingMs: Long): Notification {
        val totalSeconds = (remainingMs / 1000L).coerceAtLeast(0L)
        val hours = totalSeconds / 3600L
        val minutes = (totalSeconds % 3600L) / 60L
        val seconds = totalSeconds % 60L
        val formatted = if (hours > 0) {
            String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds)
        } else {
            String.format(Locale.US, "%02d:%02d", minutes, seconds)
        }

        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val contentPendingIntent = PendingIntent.getActivity(
            this,
            1,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val dialIntent = Intent(Intent.ACTION_DIAL)
        val dialPendingIntent = PendingIntent.getActivity(
            this,
            2,
            dialIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val statusNote = if (timerMode == "break") {
            "Break active · focus restrictions paused"
        } else if (allowCalls) {
            "Strict Focus · calls & emergency allowed"
        } else {
            "Strict Focus active"
        }

        val builder = NotificationCompat.Builder(this, CHANNEL_TIMER_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("$subjectName • $formatted remaining")
            .setContentText(statusNote)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(contentPendingIntent)

        if (timerMode == "focus") {
            builder.addAction(0, "Emergency Dialer", dialPendingIntent)
        }

        return builder.build()
    }

    private fun applyFocusDndPolicyIfPermitted() {
        if (!blockNotifications) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!nm.isNotificationPolicyAccessGranted) return

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (!prefs.contains(KEY_PREV_FILTER)) {
            prefs.edit().putInt(KEY_PREV_FILTER, nm.currentInterruptionFilter).apply()
        }

        val categories = if (allowCalls) {
            NotificationManager.Policy.PRIORITY_CATEGORY_CALLS or
                NotificationManager.Policy.PRIORITY_CATEGORY_REPEAT_CALLERS or
                NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS
        } else {
            NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS
        }

        val senders = if (allowCalls) {
            NotificationManager.Policy.PRIORITY_SENDERS_ANY
        } else {
            NotificationManager.Policy.PRIORITY_SENDERS_STARRED
        }

        try {
            nm.notificationPolicy = NotificationManager.Policy(categories, senders, senders)
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
        } catch (_: SecurityException) {
            // Permission may have been revoked externally
        }
    }

    private fun restoreDndFilter() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (!prefs.contains(KEY_PREV_FILTER)) return

        val prev = prefs.getInt(KEY_PREV_FILTER, NotificationManager.INTERRUPTION_FILTER_ALL)
        prefs.edit().remove(KEY_PREV_FILTER).apply()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!nm.isNotificationPolicyAccessGranted) return

        try {
            nm.setInterruptionFilter(prev)
        } catch (_: SecurityException) {
            // Ignored
        }
    }

    private fun scheduleCompletionAlarm(targetTimeMs: Long) {
        val alarmManager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(this, FocusBootReceiver::class.java).apply {
            action = ACTION_TIMER_ALARM
        }
        val pi = PendingIntent.getBroadcast(
            this,
            100,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, targetTimeMs, pi)
            } else {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, targetTimeMs, pi)
            }
        } catch (_: SecurityException) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, targetTimeMs, pi)
        }
    }

    private fun cancelCompletionAlarm() {
        val alarmManager = getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(this, FocusBootReceiver::class.java).apply {
            action = ACTION_TIMER_ALARM
        }
        val pi = PendingIntent.getBroadcast(
            this,
            100,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pi)
    }

    private fun persistTimer(
        sessionId: String,
        mode: String,
        endMs: Long,
        subject: String,
        blockNotifs: Boolean,
        callsAllowed: Boolean
    ) {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_ACTIVE, true)
            .putString(KEY_MODE, mode)
            .putString(KEY_SESSION_ID, sessionId)
            .putLong(KEY_END_TIME_MS, endMs)
            .putString(KEY_SUBJECT, subject)
            .putBoolean(KEY_BLOCK_NOTIFS, blockNotifs)
            .putBoolean(KEY_ALLOW_CALLS, callsAllowed)
            .apply()
    }

    private fun clearPersistedTimer() {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_ACTIVE, false)
            .remove(KEY_MODE)
            .remove(KEY_SESSION_ID)
            .remove(KEY_END_TIME_MS)
            .remove(KEY_SUBJECT)
            .apply()
    }

    private fun acquireShortWakeLock() {
        if (wakeLock?.isHeld == true) return
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PromoFocus:TimerWakeLock").apply {
            setReferenceCounted(false)
            acquire(4 * 60 * 60 * 1000L)
        }
    }

    private fun releaseWakeLock() {
        try {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
            }
        } catch (_: Exception) {
            // Ignored
        } finally {
            wakeLock = null
        }
    }

    private fun stopForegroundCompat() {
        stopForeground(STOP_FOREGROUND_REMOVE)
    }

    override fun onDestroy() {
        handler.removeCallbacks(tickRunnable)
        releaseWakeLock()
        super.onDestroy()
    }
}
