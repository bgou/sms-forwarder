package com.smsforwarder

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.BatteryManager
import android.os.PowerManager
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Constraints
import androidx.work.NetworkType

class SmsForwarderModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "SmsForwarderModule"

    @ReactMethod
    fun startService(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            prefs.edit().putBoolean("forwarding_enabled", true).apply()
            SmsForwarderService.start(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_ERROR", e.message)
        }
    }

    @ReactMethod
    fun stopService(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            prefs.edit().putBoolean("forwarding_enabled", false).apply()
            SmsForwarderService.stop(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_ERROR", e.message)
        }
    }

    @ReactMethod
    fun isServiceRunning(promise: Promise) {
        val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        promise.resolve(prefs.getBoolean("forwarding_enabled", false))
    }

    @ReactMethod
    fun saveConfig(config: ReadableMap, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val editor = prefs.edit()

            if (config.hasKey("sendgridApiKey")) editor.putString("sendgrid_api_key", config.getString("sendgridApiKey")?.trim())
            if (config.hasKey("toEmail")) editor.putString("to_email", config.getString("toEmail"))
            if (config.hasKey("fromEmail")) editor.putString("from_email", config.getString("fromEmail"))
            if (config.hasKey("deviceName")) editor.putString("device_name", config.getString("deviceName"))
            if (config.hasKey("heartbeatIntervalHours")) editor.putInt("heartbeat_interval_hours", config.getInt("heartbeatIntervalHours"))

            editor.apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CONFIG_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getConfig(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val map = Arguments.createMap().apply {
                putString("sendgridApiKey", prefs.getString("sendgrid_api_key", ""))
                putString("toEmail", prefs.getString("to_email", ""))
                putString("fromEmail", prefs.getString("from_email", ""))
                putString("deviceName", prefs.getString("device_name", "My Phone"))
                putInt("heartbeatIntervalHours", prefs.getInt("heartbeat_interval_hours", 6))
                putBoolean("forwardingEnabled", prefs.getBoolean("forwarding_enabled", false))
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("CONFIG_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getDeliveryLog(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("delivery_log", Context.MODE_PRIVATE)
            val logJson = prefs.getString("log", "[]") ?: "[]"
            val log = JSONArray(logJson)

            val result: WritableArray = Arguments.createArray()
            for (i in log.length() - 1 downTo 0) {
                val entry = log.getJSONObject(i)
                result.pushMap(Arguments.createMap().apply {
                    putString("sender", entry.getString("sender"))
                    putString("timestamp", entry.getString("timestamp"))
                    putString("status", entry.getString("status"))
                    putString("loggedAt", entry.getString("loggedAt"))
                })
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("LOG_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getPendingCount(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
            val queueJson = prefs.getString("pending", "[]") ?: "[]"
            val queue = JSONArray(queueJson)
            promise.resolve(queue.length())
        } catch (e: Exception) {
            promise.reject("QUEUE_ERROR", e.message)
        }
    }

    @ReactMethod
    fun simulateIncomingSms(sender: String, body: String, promise: Promise) {
        try {
            val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())
            val prefs = reactApplicationContext.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
            val queueJson = prefs.getString("pending", "[]")
            val entry = """{"sender":"${sender.replace("\"", "\\\"")}","body":"${body.replace("\"", "\\\"").replace("\n", "\\n")}","timestamp":"$timestamp"}"""
            val updatedQueue = if (queueJson == "[]") "[$entry]" else "${queueJson!!.dropLast(1)},$entry]"
            prefs.edit().putString("pending", updatedQueue).commit()
            SmsForwarderService.start(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SIMULATE_ERROR", e.message)
        }
    }

    @ReactMethod
    fun sendTestEmail(promise: Promise) {
        executor.execute {
            try {
                val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
                val apiKey = prefs.getString("sendgrid_api_key", null)
                val toEmail = prefs.getString("to_email", null)
                val fromEmail = prefs.getString("from_email", null)
                val deviceName = prefs.getString("device_name", "My Phone")

                if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
                    promise.reject("CONFIG_ERROR", "Email configuration is incomplete")
                    return@execute
                }

                val success = sendEmailViaApi(
                    apiKey, fromEmail, toEmail,
                    "SMS Forwarder — Test Email",
                    "This is a test email from SMS Forwarder.\n\nDevice: $deviceName\nTime: ${SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())}\n\nIf you received this, your configuration is working correctly."
                )

                if (success) promise.resolve(true)
                else promise.reject("SEND_ERROR", "Failed to send test email. Check your SendGrid API key.")
            } catch (e: Exception) {
                promise.reject("SEND_ERROR", e.message)
            }
        }
    }

    @ReactMethod
    fun sendHeartbeat(promise: Promise) {
        executor.execute {
            try {
                val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
                val apiKey = prefs.getString("sendgrid_api_key", null)
                val toEmail = prefs.getString("to_email", null)
                val fromEmail = prefs.getString("from_email", null)
                val deviceName = prefs.getString("device_name", "My Phone")

                if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
                    promise.reject("CONFIG_ERROR", "Email configuration is incomplete")
                    return@execute
                }

                val batteryManager = reactApplicationContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
                val batteryLevel = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)

                val queuePrefs = reactApplicationContext.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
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

                val success = sendEmailViaApi(apiKey, fromEmail, toEmail, "Heartbeat — $deviceName ($timestamp)", body)

                if (success) {
                    prefs.edit().putString("last_heartbeat", timestamp).apply()
                    promise.resolve(true)
                } else {
                    promise.reject("SEND_ERROR", "Failed to send heartbeat")
                }
            } catch (e: Exception) {
                promise.reject("SEND_ERROR", e.message)
            }
        }
    }

    @ReactMethod
    fun getLastHeartbeat(promise: Promise) {
        val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        promise.resolve(prefs.getString("last_heartbeat", null))
    }

    @ReactMethod
    fun getBatteryLevel(promise: Promise) {
        val batteryManager = reactApplicationContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val level = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        promise.resolve(level)
    }

    @ReactMethod
    fun isBatteryOptimizationDisabled(promise: Promise) {
        val pm = reactApplicationContext.getSystemService(Context.POWER_SERVICE) as PowerManager
        promise.resolve(pm.isIgnoringBatteryOptimizations(reactApplicationContext.packageName))
    }

    @ReactMethod
    fun scheduleHeartbeat(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val intervalHours = prefs.getInt("heartbeat_interval_hours", 6).toLong()

            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val heartbeatRequest = PeriodicWorkRequestBuilder<HeartbeatWorker>(
                intervalHours, TimeUnit.HOURS
            )
                .setConstraints(constraints)
                .build()

            WorkManager.getInstance(reactApplicationContext)
                .enqueueUniquePeriodicWork(
                    "heartbeat",
                    ExistingPeriodicWorkPolicy.UPDATE,
                    heartbeatRequest
                )

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("HEARTBEAT_ERROR", e.message)
        }
    }

    @ReactMethod
    fun cancelHeartbeat(promise: Promise) {
        try {
            WorkManager.getInstance(reactApplicationContext)
                .cancelUniqueWork("heartbeat")
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("HEARTBEAT_ERROR", e.message)
        }
    }

    @ReactMethod
    fun setFilterMode(mode: String, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            prefs.edit().putString("filter_mode", mode).apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("FILTER_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getFilterMode(promise: Promise) {
        val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        promise.resolve(prefs.getString("filter_mode", "all"))
    }

    @ReactMethod
    fun setFilterList(listJson: String, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            prefs.edit().putString("filter_list", listJson).apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("FILTER_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getFilterList(promise: Promise) {
        val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        promise.resolve(prefs.getString("filter_list", "[]"))
    }

    @ReactMethod
    fun requestDisableBatteryOptimization() {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:${reactApplicationContext.packageName}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactApplicationContext.startActivity(intent)
    }

    private fun sendEmailViaApi(apiKey: String, fromEmail: String, toEmail: String, subject: String, body: String): Boolean {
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
