package com.smsforwarder

import android.Manifest
import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

class SmsForwarderModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()
    private val updateExecutor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "SmsForwarderModule"

    @ReactMethod
    fun startService(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            prefs.edit().putBoolean("forwarding_enabled", true).apply()
            SmsForwarderService.start(reactApplicationContext)
            ForwarderTileService.requestTileUpdate(reactApplicationContext)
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
            ForwarderTileService.requestTileUpdate(reactApplicationContext)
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
    fun getDynamicColors(isDark: Boolean, promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            promise.resolve(null)
            return
        }
        try {
            val ctx = reactApplicationContext
            val map = Arguments.createMap()
            fun put(key: String, resId: Int) {
                val color = ctx.getColor(resId)
                map.putString(key, String.format("#%06X", 0xFFFFFF and color))
            }
            if (isDark) {
                // MD3 dark-theme mapping per Material 3 dynamic-color spec.
                put("primary", android.R.color.system_accent1_200)
                put("onPrimary", android.R.color.system_accent1_800)
                put("primaryContainer", android.R.color.system_accent1_700)
                put("onPrimaryContainer", android.R.color.system_accent1_100)
                put("secondary", android.R.color.system_accent2_200)
                put("onSecondary", android.R.color.system_accent2_800)
                put("secondaryContainer", android.R.color.system_accent2_700)
                put("onSecondaryContainer", android.R.color.system_accent2_100)
                put("tertiary", android.R.color.system_accent3_200)
                put("onTertiary", android.R.color.system_accent3_800)
                put("tertiaryContainer", android.R.color.system_accent3_700)
                put("onTertiaryContainer", android.R.color.system_accent3_100)
                put("background", android.R.color.system_neutral1_900)
                put("onBackground", android.R.color.system_neutral1_100)
                put("surface", android.R.color.system_neutral1_900)
                put("onSurface", android.R.color.system_neutral1_100)
                put("surfaceVariant", android.R.color.system_neutral2_700)
                put("onSurfaceVariant", android.R.color.system_neutral2_200)
                put("outline", android.R.color.system_neutral2_400)
            } else {
                // MD3 light-theme mapping per Material 3 dynamic-color spec.
                put("primary", android.R.color.system_accent1_600)
                put("onPrimary", android.R.color.system_accent1_0)
                put("primaryContainer", android.R.color.system_accent1_100)
                put("onPrimaryContainer", android.R.color.system_accent1_900)
                put("secondary", android.R.color.system_accent2_600)
                put("onSecondary", android.R.color.system_accent2_0)
                put("secondaryContainer", android.R.color.system_accent2_100)
                put("onSecondaryContainer", android.R.color.system_accent2_900)
                put("tertiary", android.R.color.system_accent3_600)
                put("onTertiary", android.R.color.system_accent3_0)
                put("tertiaryContainer", android.R.color.system_accent3_100)
                put("onTertiaryContainer", android.R.color.system_accent3_900)
                put("background", android.R.color.system_neutral1_10)
                put("onBackground", android.R.color.system_neutral1_900)
                put("surface", android.R.color.system_neutral1_10)
                put("onSurface", android.R.color.system_neutral1_900)
                put("surfaceVariant", android.R.color.system_neutral2_100)
                put("onSurfaceVariant", android.R.color.system_neutral2_700)
                put("outline", android.R.color.system_neutral2_500)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("DYNAMIC_COLOR_ERROR", e.message)
        }
    }

    @ReactMethod
    fun saveConfig(config: ReadableMap, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val editor = prefs.edit()

            if (config.hasKey("brevoApiKey")) editor.putString("brevo_api_key", config.getString("brevoApiKey")?.trim())
            if (config.hasKey("toEmail")) editor.putString("to_email", config.getString("toEmail"))
            if (config.hasKey("fromEmail")) editor.putString("from_email", config.getString("fromEmail"))
            if (config.hasKey("deviceName")) editor.putString("device_name", config.getString("deviceName"))
            if (config.hasKey("heartbeatIntervalHours")) editor.putInt("heartbeat_interval_hours", config.getInt("heartbeatIntervalHours"))

            editor.apply()
            ForwarderTileService.requestTileUpdate(reactApplicationContext)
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
                putString("brevoApiKey", prefs.getString("brevo_api_key", ""))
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
            val queueJson = prefs.getString("pending", "[]") ?: "[]"
            val queue = try {
                JSONArray(queueJson)
            } catch (_: Exception) {
                JSONArray()
            }
            val entry = JSONObject().apply {
                put("sender", sender)
                put("body", body)
                put("timestamp", timestamp)
            }
            queue.put(entry)
            prefs.edit().putString("pending", queue.toString()).commit()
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
                val apiKey = prefs.getString("brevo_api_key", null)
                val toEmail = prefs.getString("to_email", null)
                val fromEmail = prefs.getString("from_email", null)
                val deviceName = prefs.getString("device_name", "My Phone") ?: "My Phone"

                if (apiKey.isNullOrEmpty() || toEmail.isNullOrEmpty() || fromEmail.isNullOrEmpty()) {
                    promise.reject("CONFIG_ERROR", "Email configuration is incomplete")
                    return@execute
                }

                val success = BrevoClient.send(
                    apiKey = apiKey,
                    fromEmail = fromEmail,
                    fromName = deviceName,
                    toEmail = toEmail,
                    subject = "SMS Forwarder — Test Email",
                    body = "This is a test email from SMS Forwarder.\n\nDevice: $deviceName\nTime: ${SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())}\n\nIf you received this, your configuration is working correctly.",
                )

                if (success) promise.resolve(true)
                else promise.reject("SEND_ERROR", "Failed to send test email. Check your Brevo API key and verified sender.")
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
                val apiKey = prefs.getString("brevo_api_key", null)
                val toEmail = prefs.getString("to_email", null)
                val fromEmail = prefs.getString("from_email", null)
                val deviceName = prefs.getString("device_name", "My Phone") ?: "My Phone"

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

                val success = BrevoClient.send(
                    apiKey = apiKey,
                    fromEmail = fromEmail,
                    fromName = deviceName,
                    toEmail = toEmail,
                    subject = "Heartbeat — $deviceName ($timestamp)",
                    body = body,
                )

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
            HeartbeatScheduler.schedule(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("HEARTBEAT_ERROR", e.message)
        }
    }

    @ReactMethod
    fun cancelHeartbeat(promise: Promise) {
        try {
            HeartbeatScheduler.cancel(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("HEARTBEAT_ERROR", e.message)
        }
    }

    @ReactMethod
    fun retryPendingQueue(promise: Promise) {
        try {
            SmsForwarderService.start(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("RETRY_ERROR", e.message)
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

    @ReactMethod
    fun openAppBatterySettings() {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${reactApplicationContext.packageName}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        reactApplicationContext.startActivity(intent)
    }

    @ReactMethod
    fun getReadinessStatus(promise: Promise) {
        try {
            val ctx = reactApplicationContext
            val prefs = ctx.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val apiKey = prefs.getString("brevo_api_key", "") ?: ""
            val toEmail = prefs.getString("to_email", "") ?: ""
            val fromEmail = prefs.getString("from_email", "") ?: ""
            val isConfigured = apiKey.isNotBlank() && toEmail.isNotBlank() && fromEmail.isNotBlank()

            val hasSms =
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED

            val hasNotifications = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
            } else {
                true
            }

            val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
            val batteryOptDisabled = pm.isIgnoringBatteryOptimizations(ctx.packageName)
            val neverSleepingConfirmed = prefs.getBoolean("never_sleeping_confirmed", false)
            val isSamsung = Build.MANUFACTURER.equals("samsung", ignoreCase = true)

            val map = Arguments.createMap().apply {
                putBoolean("isConfigured", isConfigured)
                putBoolean("hasSmsPermission", hasSms)
                putBoolean("hasNotificationPermission", hasNotifications)
                putBoolean("batteryOptDisabled", batteryOptDisabled)
                putBoolean("neverSleepingConfirmed", neverSleepingConfirmed)
                putBoolean("isSamsungDevice", isSamsung)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("READINESS_ERROR", e.message)
        }
    }

    @ReactMethod
    fun setNeverSleepingConfirmed(confirmed: Boolean, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            prefs.edit().putBoolean("never_sleeping_confirmed", confirmed).apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("PREF_ERROR", e.message)
        }
    }

    @ReactMethod
    fun requestAddQuickSettingsTile(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            promise.resolve("unsupported")
            return
        }
        try {
            val ctx = reactApplicationContext
            val statusBarManager = ctx.getSystemService(StatusBarManager::class.java)
            if (statusBarManager == null) {
                promise.resolve("unsupported")
                return
            }
            statusBarManager.requestAddTileService(
                ComponentName(ctx, ForwarderTileService::class.java),
                "SMS Relay",
                Icon.createWithResource(ctx, R.drawable.ic_stat_sms_forwarder),
                ctx.mainExecutor,
            ) { resultCode ->
                val outcome = when (resultCode) {
                    StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED -> "added"
                    StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> "already_added"
                    StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_NOT_ADDED -> "denied"
                    else -> "error"
                }
                promise.resolve(outcome)
            }
        } catch (e: Exception) {
            promise.reject("QS_TILE_ERROR", e.message ?: "Failed to request Quick Settings tile")
        }
    }

    @ReactMethod
    fun getAppVersion(promise: Promise) {
        try {
            val version = AppUpdater.getAppVersion(reactApplicationContext)
            val map = Arguments.createMap().apply {
                putDouble("versionCode", version.versionCode.toDouble())
                putString("versionName", version.versionName)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("VERSION_ERROR", e.message)
        }
    }

    @ReactMethod
    fun checkForUpdate(promise: Promise) {
        updateExecutor.execute {
            try {
                val result = AppUpdater.checkForUpdate(reactApplicationContext)
                val map = Arguments.createMap().apply {
                    putBoolean("updateAvailable", result.updateAvailable)
                    putString("currentVersionName", result.currentVersionName)
                    putDouble("currentVersionCode", result.currentVersionCode.toDouble())
                    putString("latestVersionName", result.latestVersionName)
                    if (result.latestVersionCode != null) {
                        putDouble("latestVersionCode", result.latestVersionCode.toDouble())
                    } else {
                        putNull("latestVersionCode")
                    }
                    putString("tagName", result.tagName)
                    putString("releaseNotes", result.releaseNotes)
                    putString("assetName", result.assetName)
                    putString("assetUrl", result.assetUrl)
                    putDouble("assetSize", result.assetSize.toDouble())
                    if (result.assetSha256 != null) {
                        putString("assetSha256", result.assetSha256)
                    } else {
                        putNull("assetSha256")
                    }
                    putString("htmlUrl", result.htmlUrl)
                }
                promise.resolve(map)
            } catch (e: Exception) {
                promise.reject("UPDATE_CHECK_ERROR", e.message ?: "Failed to check for updates")
            }
        }
    }

    @ReactMethod
    fun canInstallPackages(promise: Promise) {
        try {
            promise.resolve(AppUpdater.canInstallPackages(reactApplicationContext))
        } catch (e: Exception) {
            promise.reject("INSTALL_PERM_ERROR", e.message)
        }
    }

    @ReactMethod
    fun requestInstallPackagesPermission() {
        AppUpdater.openInstallPermissionSettings(reactApplicationContext)
    }

    @ReactMethod
    fun downloadAndInstallUpdate(
        assetUrl: String,
        assetName: String,
        expectedSha256: String?,
        promise: Promise,
    ) {
        updateExecutor.execute {
            try {
                val result = AppUpdater.downloadAndInstall(
                    context = reactApplicationContext,
                    assetUrl = assetUrl,
                    assetName = assetName,
                    expectedSha256 = expectedSha256,
                ) { downloaded, total, progress ->
                    try {
                        val event = Arguments.createMap().apply {
                            putDouble("bytesDownloaded", downloaded.toDouble())
                            putDouble("totalBytes", total.toDouble())
                            putDouble("progress", progress)
                        }
                        reactApplicationContext
                            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                            .emit("onUpdateDownloadProgress", event)
                    } catch (_: Exception) {}
                }
                val map = Arguments.createMap().apply {
                    putString("filePath", result.filePath)
                    putBoolean("installedPromptLaunched", result.installedPromptLaunched)
                    putBoolean("needsInstallPermission", result.needsInstallPermission)
                }
                promise.resolve(map)
            } catch (e: Exception) {
                promise.reject("UPDATE_DOWNLOAD_ERROR", e.message ?: "Failed to download update")
            }
        }
    }

    @ReactMethod
    fun installDownloadedApk(filePath: String, promise: Promise) {
        try {
            promise.resolve(AppUpdater.installDownloadedApk(reactApplicationContext, filePath))
        } catch (e: Exception) {
            promise.reject("INSTALL_ERROR", e.message ?: "Failed to launch installer")
        }
    }

    @ReactMethod
    fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Int) {
        // Required for NativeEventEmitter
    }

}
