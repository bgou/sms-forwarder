package com.smsforwarder

import android.content.Context
import android.net.Uri
import android.os.BatteryManager
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class HeartbeatResult(
    val success: Boolean,
    val message: String,
)

object HeartbeatDispatcher {
    private const val TAG = "HeartbeatDispatcher"
    private const val LOW_BATTERY_THRESHOLD = 15

    const val MODE_OFF = "off"
    const val MODE_EMAIL = "email"
    const val MODE_WEBHOOK = "webhook"
    const val MODE_BOTH = "both"

    const val WEBHOOK_HEALTHCHECKS = "healthchecks"
    const val WEBHOOK_UPTIME_KUMA = "uptime_kuma"
    const val WEBHOOK_GENERIC = "generic"

    fun send(context: Context): HeartbeatResult {
        val prefs = context.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        val mode = prefs.getString("heartbeat_mode", MODE_EMAIL) ?: MODE_EMAIL
        if (mode == MODE_OFF) {
            return HeartbeatResult(false, "Heartbeat monitoring is turned off.")
        }

        val deviceName = prefs.getString("device_name", "My Phone") ?: "My Phone"
        val batteryManager = context.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val batteryLevel = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)

        val queuePrefs = context.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
        val pendingCount = try {
            JSONArray(queuePrefs.getString("pending", "[]") ?: "[]").length()
        } catch (_: Exception) {
            0
        }

        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())
        val alertOnIssues = prefs.getBoolean("heartbeat_alert_on_issues", true)
        val lowBattery = batteryLevel in 0..LOW_BATTERY_THRESHOLD
        val hasIssue = alertOnIssues && (lowBattery || pendingCount > 0)

        val issues = mutableListOf<String>()
        if (lowBattery) issues.add("Low battery ($batteryLevel%)")
        if (pendingCount > 0) issues.add("$pendingCount queued SMS")

        val sendWebhook = mode == MODE_WEBHOOK || mode == MODE_BOTH
        val sendEmail = mode == MODE_EMAIL || mode == MODE_BOTH

        val errors = mutableListOf<String>()

        if (sendWebhook) {
            val webhookUrl = (prefs.getString("heartbeat_webhook_url", "") ?: "").trim()
            val webhookType = prefs.getString("heartbeat_webhook_type", WEBHOOK_HEALTHCHECKS) ?: WEBHOOK_HEALTHCHECKS
            val webhookResult = sendWebhookPing(
                rawUrl = webhookUrl,
                webhookType = webhookType,
                deviceName = deviceName,
                batteryLevel = batteryLevel,
                pendingCount = pendingCount,
                timestamp = timestamp,
                hasIssue = hasIssue,
                issues = issues,
            )
            if (!webhookResult.success) {
                errors.add(webhookResult.message)
            }
        }

        if (sendEmail) {
            val emailResult = sendEmailHeartbeat(
                prefs = prefs,
                deviceName = deviceName,
                batteryLevel = batteryLevel,
                pendingCount = pendingCount,
                timestamp = timestamp,
            )
            if (!emailResult.success) {
                errors.add(emailResult.message)
            }
        }

        return if (errors.isEmpty()) {
            prefs.edit().putString("last_heartbeat", timestamp).apply()
            val summary = when (mode) {
                MODE_WEBHOOK -> "Webhook heartbeat sent."
                MODE_BOTH -> "Webhook and email heartbeats sent."
                else -> "Email heartbeat sent."
            }
            HeartbeatResult(true, summary)
        } else {
            HeartbeatResult(false, errors.joinToString(" "))
        }
    }

    private fun sendEmailHeartbeat(
        prefs: android.content.SharedPreferences,
        deviceName: String,
        batteryLevel: Int,
        pendingCount: Int,
        timestamp: String,
    ): HeartbeatResult {
        val apiKey = prefs.getString("brevo_api_key", null)
        val toEmail = prefs.getString("to_email", null)
        val fromEmail = prefs.getString("from_email", null)

        if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
            return HeartbeatResult(false, "Email configuration is incomplete.")
        }

        val body = buildString {
            append("SMS Forwarder — Heartbeat\n\n")
            append("Device: ").append(deviceName).append('\n')
            append("Time: ").append(timestamp).append('\n')
            append("Battery: ").append(batteryLevel).append("%\n")
            append("Pending messages: ").append(pendingCount).append('\n')
            append("Status: Active")
        }

        val ok = BrevoClient.send(
            apiKey = apiKey,
            fromEmail = fromEmail,
            fromName = deviceName,
            toEmail = toEmail,
            subject = "Heartbeat — $deviceName ($timestamp)",
            body = body,
        )
        return if (ok) {
            HeartbeatResult(true, "Email heartbeat sent.")
        } else {
            HeartbeatResult(false, "Failed to send email heartbeat.")
        }
    }

    internal fun buildHealthchecksUrl(baseUrl: String, hasIssue: Boolean): String {
        val trimmed = baseUrl.trim().trimEnd('/')
        return if (hasIssue && !trimmed.endsWith("/fail")) {
            "$trimmed/fail"
        } else {
            trimmed
        }
    }

    internal fun buildUptimeKumaUrl(baseUrl: String, hasIssue: Boolean, message: String): String {
        val parsed = Uri.parse(baseUrl.trim())
        val builder = parsed.buildUpon().clearQuery()
        for (name in parsed.queryParameterNames) {
            if (name != "status" && name != "msg") {
                val value = parsed.getQueryParameter(name)
                if (value != null) {
                    builder.appendQueryParameter(name, value)
                }
            }
        }
        builder.appendQueryParameter("status", if (hasIssue) "down" else "up")
        builder.appendQueryParameter("msg", message)
        return builder.build().toString()
    }

    private fun sendWebhookPing(
        rawUrl: String,
        webhookType: String,
        deviceName: String,
        batteryLevel: Int,
        pendingCount: Int,
        timestamp: String,
        hasIssue: Boolean,
        issues: List<String>,
    ): HeartbeatResult {
        if (!rawUrl.startsWith("https://", ignoreCase = true)) {
            return HeartbeatResult(false, "Webhook URL must start with https://.")
        }

        val statusSummary = if (hasIssue) {
            "Warning: ${issues.joinToString(", ")}"
        } else {
            "OK"
        }
        val compactMessage = "$deviceName · Battery $batteryLevel% · $pendingCount queued · $statusSummary"

        var connection: HttpURLConnection? = null
        return try {
            val targetUrl: String
            val method: String
            val contentType: String?
            val body: String?

            when (webhookType) {
                WEBHOOK_UPTIME_KUMA -> {
                    targetUrl = buildUptimeKumaUrl(rawUrl, hasIssue, compactMessage)
                    method = "GET"
                    contentType = null
                    body = null
                }
                WEBHOOK_GENERIC -> {
                    targetUrl = rawUrl
                    method = "POST"
                    contentType = "application/json; charset=utf-8"
                    val json = JSONObject().apply {
                        put("device", deviceName)
                        put("timestamp", timestamp)
                        put("battery", batteryLevel)
                        put("pending", pendingCount)
                        put("status", if (hasIssue) "warning" else "ok")
                        put("issues", JSONArray(issues))
                    }
                    body = json.toString()
                }
                else -> {
                    // Healthchecks.io and compatible dead-man's-switch endpoints
                    targetUrl = buildHealthchecksUrl(rawUrl, hasIssue)
                    method = "POST"
                    contentType = "text/plain; charset=utf-8"
                    body = buildString {
                        append("Device: ").append(deviceName).append('\n')
                        append("Time: ").append(timestamp).append('\n')
                        append("Battery: ").append(batteryLevel).append("%\n")
                        append("Pending: ").append(pendingCount).append('\n')
                        append("Status: ").append(statusSummary)
                    }
                }
            }

            connection = (URL(targetUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 15_000
                readTimeout = 15_000
                setRequestProperty("User-Agent", "SMS-Forwarder-Android")
                if (contentType != null && body != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", contentType)
                }
            }

            if (body != null) {
                OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(body)
                }
            }

            val code = connection.responseCode
            if (code in 200..299) {
                Log.d(TAG, "Webhook heartbeat ($webhookType) succeeded with HTTP $code")
                HeartbeatResult(true, "Webhook heartbeat sent.")
            } else {
                Log.e(TAG, "Webhook heartbeat ($webhookType) failed with HTTP $code")
                HeartbeatResult(false, "Webhook heartbeat failed (HTTP $code).")
            }
        } catch (e: Exception) {
            Log.e(TAG, "Webhook heartbeat error", e)
            HeartbeatResult(false, "Webhook heartbeat failed: ${e.message ?: "network error"}.")
        } finally {
            connection?.disconnect()
        }
    }
}
