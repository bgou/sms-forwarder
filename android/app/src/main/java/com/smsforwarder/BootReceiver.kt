package com.smsforwarder

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (
            intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            val configPrefs = context.getSharedPreferences("app_config", Context.MODE_PRIVATE)
            val isEnabled = configPrefs.getBoolean("forwarding_enabled", false)

            if (isEnabled) {
                SmsForwarderService.start(context)
            }
        }
    }
}
