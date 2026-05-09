package com.smsforwarder

import android.content.Context
import android.os.BatteryManager
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class HeartbeatWorker(
    context: Context,
    params: WorkerParameters
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val configPrefs = applicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        val apiKey = configPrefs.getString("brevo_api_key", null)
        val toEmail = configPrefs.getString("to_email", null)
        val fromEmail = configPrefs.getString("from_email", null)
        val deviceName = configPrefs.getString("device_name", "My Phone") ?: "My Phone"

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

        val success = BrevoClient.send(
            apiKey = apiKey,
            fromEmail = fromEmail,
            fromName = deviceName,
            toEmail = toEmail,
            subject = "Heartbeat — $deviceName ($timestamp)",
            body = body,
        )

        if (success) {
            configPrefs.edit().putString("last_heartbeat", timestamp).apply()
            return Result.success()
        }

        return Result.retry()
    }
}
