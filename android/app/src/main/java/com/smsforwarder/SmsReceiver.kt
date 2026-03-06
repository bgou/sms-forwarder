package com.smsforwarder

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.ReactApplication
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        // Group message parts by sender (multi-part SMS)
        val grouped = mutableMapOf<String, StringBuilder>()
        for (msg in messages) {
            val sender = msg.displayOriginatingAddress ?: "Unknown"
            grouped.getOrPut(sender) { StringBuilder() }.append(msg.displayMessageBody ?: "")
        }

        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date())

        for ((sender, body) in grouped) {
            // Store in pending queue via shared preferences for the service to pick up
            val prefs = context.getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
            val queueJson = prefs.getString("pending", "[]")
            val entry = """{"sender":"${sender.replace("\"", "\\\"")}","body":"${body.toString().replace("\"", "\\\"").replace("\n", "\\n")}","timestamp":"$timestamp"}"""
            val updatedQueue = if (queueJson == "[]") "[$entry]" else "${queueJson!!.dropLast(1)},$entry]"
            prefs.edit().putString("pending", updatedQueue).apply()

            // Emit event to React Native if app is in foreground
            try {
                val reactApp = context.applicationContext as? ReactApplication
                val reactContext = reactApp?.reactHost?.currentReactContext
                reactContext?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    ?.emit("onSmsReceived", Arguments.createMap().apply {
                        putString("sender", sender)
                        putString("body", body.toString())
                        putString("timestamp", timestamp)
                    })
            } catch (_: Exception) {
                // App might not be in foreground — service will handle the queued message
            }

            // Ensure the forwarding service is running
            SmsForwarderService.start(context)
        }
    }
}
