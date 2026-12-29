package com.smsforwarder

import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.util.Log
import org.json.JSONArray

class ForwarderTileService : TileService() {

    companion object {
        private const val TAG = "ForwarderTileService"

        fun requestTileUpdate(context: Context) {
            try {
                requestListeningState(
                    context,
                    ComponentName(context, ForwarderTileService::class.java),
                )
            } catch (e: Exception) {
                Log.w(TAG, "requestListeningState failed: ${e.message}")
            }
        }
    }

    override fun onTileAdded() {
        super.onTileAdded()
        syncTileState()
    }

    override fun onStartListening() {
        super.onStartListening()
        syncTileState()
    }

    override fun onClick() {
        super.onClick()
        val prefs = getSharedPreferences("app_config", Context.MODE_PRIVATE)
        if (!isConfigured(prefs)) {
            syncTileState()
            return
        }

        val currentlyEnabled = prefs.getBoolean("forwarding_enabled", false)
        val nextEnabled = !currentlyEnabled
        prefs.edit().putBoolean("forwarding_enabled", nextEnabled).apply()

        try {
            if (nextEnabled) {
                SmsForwarderService.start(this)
                HeartbeatScheduler.schedule(this)
            } else {
                SmsForwarderService.stop(this)
                HeartbeatScheduler.cancel(this)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed to toggle forwarding from Quick Settings tile", e)
            prefs.edit().putBoolean("forwarding_enabled", currentlyEnabled).apply()
        }

        syncTileState()
    }

    private fun isConfigured(prefs: android.content.SharedPreferences): Boolean {
        val apiKey = prefs.getString("brevo_api_key", "") ?: ""
        val toEmail = prefs.getString("to_email", "") ?: ""
        val fromEmail = prefs.getString("from_email", "") ?: ""
        return apiKey.isNotBlank() && toEmail.isNotBlank() && fromEmail.isNotBlank()
    }

    private fun getPendingCount(): Int {
        return try {
            val queuePrefs = getSharedPreferences("sms_queue", Context.MODE_PRIVATE)
            val queueJson = queuePrefs.getString("pending", "[]") ?: "[]"
            JSONArray(queueJson).length()
        } catch (_: Exception) {
            0
        }
    }

    private fun syncTileState() {
        val tile = qsTile ?: return
        val prefs = getSharedPreferences("app_config", Context.MODE_PRIVATE)
        val configured = isConfigured(prefs)
        val enabled = prefs.getBoolean("forwarding_enabled", false)
        val pending = getPendingCount()

        tile.label = "SMS Relay"
        if (!configured) {
            tile.state = Tile.STATE_UNAVAILABLE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.subtitle = "Setup needed"
            }
        } else if (enabled) {
            tile.state = Tile.STATE_ACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.subtitle = if (pending > 0) "$pending queued" else "Active"
            }
        } else {
            tile.state = Tile.STATE_INACTIVE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                tile.subtitle = "Paused"
            }
        }
        tile.updateTile()
    }
}
