package com.smsforwarder

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

class SmsForwarderService : Service() {

    companion object {
        private const val TAG = "SmsForwarderService"
        const val CHANNEL_ID = "sms_forwarder_channel"
        const val NOTIFICATION_ID = 1
        private const val PROCESS_INTERVAL_MS = 10_000L
        private const val ACTION_PROCESS_QUEUE = "com.smsforwarder.PROCESS_QUEUE"
        const val ACTION_PAUSE_FROM_NOTIFICATION = "com.smsforwarder.PAUSE_FROM_NOTIFICATION"
        const val ACTION_SEND_TEST_FROM_NOTIFICATION = "com.smsforwarder.SEND_TEST_FROM_NOTIFICATION"

        fun start(context: Context) {
            val intent = Intent(context, SmsForwarderService::class.java)
            context.startForegroundService(intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, SmsForwarderService::class.java)
            context.stopService(intent)
        }

        internal fun formatEmailBody(
            body: String,
            sender: String,
            timestamp: String,
            deviceName: String,
        ): String {
            return buildString {
                append(body)
                append("\n\n---\n")
                append("SMS Forwarded by SMS Forwarder\n")
                append("From: ").append(sender).append('\n')
                append("Time: ").append(timestamp).append('\n')
                append("Device: ").append(deviceName)
            }
        }
    }

    private val executor = Executors.newSingleThreadExecutor()
    private var isRunning = false
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onCreate() {
        super.onCreate()
        Log.d(TAG, "onCreate")
        createNotificationChannel()
        acquireWakeLock()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action
        Log.d(TAG, "onStartCommand, action=$action")

        if (action == ACTION_PAUSE_FROM_NOTIFICATION) {
            val configPrefs = getSharedPreferences("app_config", MODE_PRIVATE)
            configPrefs.edit().putBoolean("forwarding_enabled", false).apply()
            HeartbeatScheduler.cancel(this)
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            ForwarderTileService.requestTileUpdate(this)
            return START_NOT_STICKY
        }

        startForeground(NOTIFICATION_ID, buildNotification(buildDefaultStatusText()))

        if (!isRunning) {
            isRunning = true
            scheduleAlarm()
        }
        ForwarderTileService.requestTileUpdate(this)

        if (action == ACTION_SEND_TEST_FROM_NOTIFICATION) {
            executor.execute { sendTestFromNotification() }
        } else {
            // Always process queue immediately when started (e.g. from SmsReceiver)
            executor.execute { processQueue() }
        }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        Log.d(TAG, "onDestroy")
        isRunning = false
        cancelAlarm()
        releaseWakeLock()
        executor.shutdownNow()
        ForwarderTileService.requestTileUpdate(this)
        super.onDestroy()
    }

    private fun acquireWakeLock() {
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SmsForwarder::ServiceLock").apply {
            acquire()
        }
        Log.d(TAG, "WakeLock acquired")
    }

    private fun releaseWakeLock() {
        wakeLock?.let {
            if (it.isHeld) it.release()
        }
        wakeLock = null
        Log.d(TAG, "WakeLock released")
    }

    private fun scheduleAlarm() {
        val alarmManager = getSystemService(ALARM_SERVICE) as AlarmManager
        val intent = Intent(this, SmsForwarderService::class.java).apply {
            action = ACTION_PROCESS_QUEUE
        }
        val pendingIntent = PendingIntent.getForegroundService(
            this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.setRepeating(
            AlarmManager.ELAPSED_REALTIME_WAKEUP,
            SystemClock.elapsedRealtime() + PROCESS_INTERVAL_MS,
            PROCESS_INTERVAL_MS,
            pendingIntent
        )
        Log.d(TAG, "Alarm scheduled every ${PROCESS_INTERVAL_MS}ms")
    }

    private fun cancelAlarm() {
        val alarmManager = getSystemService(ALARM_SERVICE) as AlarmManager
        val intent = Intent(this, SmsForwarderService::class.java).apply {
            action = ACTION_PROCESS_QUEUE
        }
        val pendingIntent = PendingIntent.getForegroundService(
            this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        alarmManager.cancel(pendingIntent)
        Log.d(TAG, "Alarm cancelled")
    }

    private fun processQueue() {
        val prefs = getSharedPreferences("sms_queue", MODE_PRIVATE)
        val queueJson = prefs.getString("pending", "[]") ?: "[]"

        try {
            val queue = JSONArray(queueJson)
            if (queue.length() == 0) return

            Log.d(TAG, "Processing queue: ${queue.length()} message(s)")

            val configPrefs = getSharedPreferences("app_config", MODE_PRIVATE)
            val apiKey = configPrefs.getString("brevo_api_key", null)
            val toEmail = configPrefs.getString("to_email", null)
            val fromEmail = configPrefs.getString("from_email", null)
            val deviceName = configPrefs.getString("device_name", "My Phone") ?: "My Phone"

            if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
                Log.w(TAG, "Config missing: apiKey=${!apiKey.isNullOrEmpty()}, to=${!toEmail.isNullOrEmpty()}, from=${!fromEmail.isNullOrEmpty()}")
                return
            }

            val failedQueue = JSONArray()

            for (i in 0 until queue.length()) {
                val msg = queue.getJSONObject(i)
                val sender = msg.getString("sender")
                Log.d(TAG, "Sending email for SMS from $sender")
                val success = BrevoClient.send(
                    apiKey = apiKey,
                    fromEmail = fromEmail,
                    fromName = deviceName,
                    toEmail = toEmail,
                    subject = "SMS from $sender",
                    body = buildEmailBody(msg, deviceName),
                )

                if (success) {
                    Log.d(TAG, "Email sent for $sender")
                    logDelivery(msg, "sent")
                } else {
                    Log.e(TAG, "Email failed for $sender")
                    failedQueue.put(msg)
                    logDelivery(msg, "failed")
                }
            }

            prefs.edit().putString("pending", failedQueue.toString()).apply()

            updateNotification(buildDefaultStatusText())
            ForwarderTileService.requestTileUpdate(this)
        } catch (e: Exception) {
            Log.e(TAG, "processQueue error", e)
        }
    }

    private fun sendTestFromNotification() {
        try {
            updateNotification("Sending test email…")
            val prefs = getSharedPreferences("app_config", MODE_PRIVATE)
            val apiKey = prefs.getString("brevo_api_key", null)
            val toEmail = prefs.getString("to_email", null)
            val fromEmail = prefs.getString("from_email", null)
            val deviceName = prefs.getString("device_name", "My Phone") ?: "My Phone"

            if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
                updateNotification("Test failed — setup incomplete")
                return
            }

            val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())
            val success = BrevoClient.send(
                apiKey = apiKey,
                fromEmail = fromEmail,
                fromName = deviceName,
                toEmail = toEmail,
                subject = "SMS Forwarder — Test Email",
                body = "This is a test email triggered from the SMS Forwarder notification.\n\nDevice: $deviceName\nTime: $timestamp",
            )
            updateNotification(
                if (success) "Test email sent · ${buildDefaultStatusText()}"
                else "Test email failed — check Settings"
            )
        } catch (e: Exception) {
            Log.e(TAG, "sendTestFromNotification error", e)
            updateNotification("Test email failed — check Settings")
        }
    }

    private fun buildDefaultStatusText(): String {
        val pendingCount = try {
            val queuePrefs = getSharedPreferences("sms_queue", MODE_PRIVATE)
            JSONArray(queuePrefs.getString("pending", "[]") ?: "[]").length()
        } catch (_: Exception) {
            0
        }

        if (pendingCount > 0) {
            return "Active · $pendingCount queued"
        }

        val lastSender = try {
            val logPrefs = getSharedPreferences("delivery_log", MODE_PRIVATE)
            val log = JSONArray(logPrefs.getString("log", "[]") ?: "[]")
            if (log.length() > 0) {
                val latest = log.getJSONObject(log.length() - 1)
                latest.optString("sender", "").takeIf { it.isNotBlank() }
            } else null
        } catch (_: Exception) {
            null
        }

        return if (lastSender != null) {
            val trimmed = if (lastSender.length > 18) lastSender.take(17) + "…" else lastSender
            "Active · Last: $trimmed"
        } else {
            "Forwarding active"
        }
    }

    private fun buildEmailBody(msg: JSONObject, deviceName: String): String {
        return formatEmailBody(
            body = msg.getString("body"),
            sender = msg.getString("sender"),
            timestamp = msg.getString("timestamp"),
            deviceName = deviceName,
        )
    }

    private fun logDelivery(msg: JSONObject, status: String) {
        val prefs = getSharedPreferences("delivery_log", MODE_PRIVATE)
        val logJson = prefs.getString("log", "[]") ?: "[]"
        val log = JSONArray(logJson)

        val entry = JSONObject().apply {
            put("sender", msg.getString("sender"))
            put("timestamp", msg.getString("timestamp"))
            put("status", status)
            put("loggedAt", SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date()))
        }

        log.put(entry)

        // Keep only last 100 entries
        val trimmed = if (log.length() > 100) {
            JSONArray().also { arr ->
                for (i in log.length() - 100 until log.length()) {
                    arr.put(log.getJSONObject(i))
                }
            }
        } else log

        prefs.edit().putString("log", trimmed.toString()).apply()
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "SMS Forwarder Service",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Shows that SMS forwarding is active"
        }
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(channel)
    }

    private fun buildNotification(text: String): Notification {
        val pendingIntent = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val pauseIntent = Intent(this, SmsForwarderService::class.java).apply {
            action = ACTION_PAUSE_FROM_NOTIFICATION
        }
        val pausePendingIntent = PendingIntent.getService(
            this,
            1,
            pauseIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val testIntent = Intent(this, SmsForwarderService::class.java).apply {
            action = ACTION_SEND_TEST_FROM_NOTIFICATION
        }
        val testPendingIntent = PendingIntent.getService(
            this,
            2,
            testIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SMS Forwarder")
            .setContentText(text)
            .setSmallIcon(R.drawable.ic_stat_sms_forwarder)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .addAction(0, "Pause", pausePendingIntent)
            .addAction(0, "Send Test", testPendingIntent)
            .build()
    }

    private fun updateNotification(text: String) {
        val manager = getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, buildNotification(text))
    }
}
