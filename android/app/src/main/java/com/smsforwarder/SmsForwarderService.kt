package com.smsforwarder

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.IBinder
import android.os.Looper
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
        const val CHANNEL_ID = "sms_forwarder_channel"
        const val NOTIFICATION_ID = 1
        private const val PROCESS_INTERVAL_MS = 10_000L // Check queue every 10 seconds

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
    private val handler = Handler(Looper.getMainLooper())
    private var isRunning = false

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(NOTIFICATION_ID, buildNotification("SMS Forwarder is active"))

        if (!isRunning) {
            isRunning = true
            scheduleQueueProcessing()
        }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        isRunning = false
        handler.removeCallbacksAndMessages(null)
        executor.shutdownNow()
        super.onDestroy()
    }

    private fun scheduleQueueProcessing() {
        handler.postDelayed({
            if (isRunning) {
                executor.execute { processQueue() }
                scheduleQueueProcessing()
            }
        }, PROCESS_INTERVAL_MS)
    }

    private fun processQueue() {
        val prefs = getSharedPreferences("sms_queue", MODE_PRIVATE)
        val queueJson = prefs.getString("pending", "[]") ?: "[]"

        try {
            val queue = JSONArray(queueJson)
            if (queue.length() == 0) return

            val configPrefs = getSharedPreferences("app_config", MODE_PRIVATE)
            val apiKey = configPrefs.getString("sendgrid_api_key", null)
            val toEmail = configPrefs.getString("to_email", null)
            val fromEmail = configPrefs.getString("from_email", null)
            val deviceName = configPrefs.getString("device_name", "My Phone")

            if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) return

            val failedQueue = JSONArray()

            for (i in 0 until queue.length()) {
                val msg = queue.getJSONObject(i)
                val success = sendEmail(
                    apiKey = apiKey,
                    fromEmail = fromEmail,
                    toEmail = toEmail,
                    subject = "SMS from ${msg.getString("sender")}",
                    body = buildEmailBody(msg, deviceName ?: "My Phone")
                )

                if (success) {
                    // Log successful delivery
                    logDelivery(msg, "sent")
                } else {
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
            e.printStackTrace()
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
            conn.setRequestProperty("Authorization", "Bearer $apiKey")
            conn.setRequestProperty("Content-Type", "application/json")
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

            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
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
