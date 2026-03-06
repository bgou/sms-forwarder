package com.smsforwarder

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.ReactApplication
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        val grouped = mutableMapOf<String, StringBuilder>()
        for (msg in messages) {
            val sender = msg.displayOriginatingAddress ?: "Unknown"
            grouped.getOrPut(sender) { StringBuilder() }.append(msg.displayMessageBody ?: "")
        }

        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())

        for ((sender, body) in grouped) {
            if (!shouldForward(context, sender)) continue

            val prefs = context.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
            val queueJson = prefs.getString("pending", "[]")
            val entry = """{"sender":"${sender.replace("\"", "\\\"")}","body":"${body.toString().replace("\"", "\\\"").replace("\n", "\\n")}","timestamp":"$timestamp"}"""
            val updatedQueue = if (queueJson == "[]") "[$entry]" else "${queueJson!!.dropLast(1)},$entry]"
            prefs.edit().putString("pending", updatedQueue).apply()

            try {
                val reactApp = context.applicationContext as? ReactApplication
                val reactContext = reactApp?.reactHost?.currentReactContext
                reactContext?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    ?.emit("onSmsReceived", Arguments.createMap().apply {
                        putString("sender", sender)
                        putString("body", body.toString())
                        putString("timestamp", timestamp)
                    })
            } catch (_: Exception) {}

            SmsForwarderService.start(context)
        }
    }

    companion object {
        fun shouldForward(context: Context, sender: String): Boolean {
            val prefs = context.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val filterMode = prefs.getString("filter_mode", "all") ?: "all"
            val filterListJson = prefs.getString("filter_list", "[]") ?: "[]"

            if (filterMode == "all") return true

            val filterList = try {
                val arr = JSONArray(filterListJson)
                (0 until arr.length()).map { arr.getString(it).lowercase() }
            } catch (_: Exception) {
                emptyList()
            }

            val normalizedSender = sender.lowercase().replace(Regex("[^0-9a-z+]"), "")

            return when (filterMode) {
                "whitelist" -> filterList.any { normalizedSender.endsWith(it.replace(Regex("[^0-9a-z+]"), "")) }
                "blacklist" -> filterList.none { normalizedSender.endsWith(it.replace(Regex("[^0-9a-z+]"), "")) }
                else -> true
            }
        }
    }
}
