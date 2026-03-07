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
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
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

        fun start(context: Context) {
            val intent = Intent(context, SmsForwarderService::class.java)
            context.startForegroundService(intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, SmsForwarderService::class.java)
            context.stopService(intent)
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
        Log.d(TAG, "onStartCommand, action=${intent?.action}")
        startForeground(NOTIFICATION_ID, buildNotification("SMS Forwarder is active"))

        if (!isRunning) {
            isRunning = true
            scheduleAlarm()
        }

        // Always process queue immediately when started (e.g. from SmsReceiver)
        executor.execute { processQueue() }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        Log.d(TAG, "onDestroy")
        isRunning = false
        cancelAlarm()
        releaseWakeLock()
        executor.shutdownNow()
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
            val apiKey = configPrefs.getString("sendgrid_api_key", null)
            val toEmail = configPrefs.getString("to_email", null)
            val fromEmail = configPrefs.getString("from_email", null)
            val deviceName = configPrefs.getString("device_name", "My Phone")

            if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
                Log.w(TAG, "Config missing: apiKey=${!apiKey.isNullOrEmpty()}, to=${!toEmail.isNullOrEmpty()}, from=${!fromEmail.isNullOrEmpty()}")
                return
            }

            val failedQueue = JSONArray()

            for (i in 0 until queue.length()) {
                val msg = queue.getJSONObject(i)
                val sender = msg.getString("sender")
                Log.d(TAG, "Sending email for SMS from $sender")
                val success = sendEmail(
                    apiKey = apiKey,
                    fromEmail = fromEmail,
                    toEmail = toEmail,
                    subject = "SMS from $sender",
                    body = buildEmailBody(msg, deviceName ?: "My Phone")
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

            updateNotification(
                if (failedQueue.length() > 0) "Active — ${failedQueue.length()} message(s) queued"
                else "SMS Forwarder is active"
            )
        } catch (e: Exception) {
            Log.e(TAG, "processQueue error", e)
        }
    }

    private fun buildEmailBody(msg: JSONObject, deviceName: String): String {
        return """
            |SMS Forwarded by SMS Forwarder
            |
            |From: ${msg.getString("sender")}
            |Time: ${msg.getString("timestamp")}
            |Device: $deviceName
            |
            |Message:
            |${msg.getString("body")}
        """.trimMargin()
    }

    private fun sendEmail(apiKey: String, fromEmail: String, toEmail: String, subject: String, body: String): Boolean {
        return try {
            val url = URL("https://api.sendgrid.com/v3/mail/send")
            val conn = url.openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.setRequestProperty("Authorization", "Bearer ${apiKey.trim()}")
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            conn.doOutput = true
            conn.connectTimeout = 15_000
            conn.readTimeout = 15_000

            val payload = JSONObject().apply {
                put("personalizations", JSONArray().put(JSONObject().put(
                    "to", JSONArray().put(JSONObject().put("email", toEmail))
                )))
                put("from", JSONObject().put("email", fromEmail))
                put("subject", subject)
                put("content", JSONArray().put(JSONObject().apply {
                    put("type", "text/plain")
                    put("value", body)
                }))
            }

            conn.outputStream.write(payload.toString().toByteArray(Charsets.UTF_8))
            val responseCode = conn.responseCode
            conn.disconnect()

            responseCode in 200..299
        } catch (e: Exception) {
            e.printStackTrace()
            false
        }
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

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SMS Forwarder")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_dialog_email)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }

    private fun updateNotification(text: String) {
        val manager = getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, buildNotification(text))
    }
}
