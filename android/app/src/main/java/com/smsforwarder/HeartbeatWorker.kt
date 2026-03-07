package com.smsforwarder

import android.content.Context
import android.os.BatteryManager
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class HeartbeatWorker(
    context: Context,
    params: WorkerParameters
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val configPrefs = applicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        val apiKey = configPrefs.getString("sendgrid_api_key", null)
        val toEmail = configPrefs.getString("to_email", null)
        val fromEmail = configPrefs.getString("from_email", null)
        val deviceName = configPrefs.getString("device_name", "My Phone")

        if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
            return Result.failure()
        }

        val batteryManager = applicationContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val batteryLevel = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)

        val queuePrefs = applicationContext.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
        val pendingCount = JSONArray(queuePrefs.getString("pending", "[]") ?: "[]").length()

        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())

        val body = """
            |SMS Forwarder — Heartbeat
            |
            |Device: $deviceName
            |Time: $timestamp
            |Battery: $batteryLevel%
            |Pending messages: $pendingCount
            |Status: Active
        """.trimMargin()

        val success = sendEmail(apiKey, fromEmail, toEmail, "Heartbeat — $deviceName ($timestamp)", body)

        if (success) {
            configPrefs.edit().putString("last_heartbeat", timestamp).apply()
            return Result.success()
        }

        return Result.retry()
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
}
