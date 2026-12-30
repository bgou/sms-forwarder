package com.smsforwarder

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters

class HeartbeatWorker(
    context: Context,
    params: WorkerParameters,
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        val mode = prefs.getString("heartbeat_mode", HeartbeatDispatcher.MODE_EMAIL)
            ?: HeartbeatDispatcher.MODE_EMAIL
        if (mode == HeartbeatDispatcher.MODE_OFF) {
            return Result.success()
        }

        val outcome = HeartbeatDispatcher.send(applicationContext)
        return if (outcome.success) Result.success() else Result.retry()
    }
}
