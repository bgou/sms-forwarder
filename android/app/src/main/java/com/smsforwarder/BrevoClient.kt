package com.smsforwarder

import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object BrevoClient {
    private const val TAG = "BrevoClient"
    private const val ENDPOINT = "https://api.brevo.com/v3/smtp/email"

    fun send(
        apiKey: String,
        fromEmail: String,
        fromName: String,
        toEmail: String,
        subject: String,
        body: String,
    ): Boolean {
        return try {
            val conn = (URL(ENDPOINT).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("api-key", apiKey.trim())
                setRequestProperty("accept", "application/json")
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                doOutput = true
                connectTimeout = 15_000
                readTimeout = 15_000
            }

            val payload = JSONObject().apply {
                put("sender", JSONObject()
                    .put("email", fromEmail)
                    .put("name", fromName))
                put("to", JSONArray().put(JSONObject().put("email", toEmail)))
                put("subject", subject)
                put("textContent", body)
            }

            conn.outputStream.write(payload.toString().toByteArray(Charsets.UTF_8))
            val code = conn.responseCode

            if (code !in 200..299) {
                val errBody = conn.errorStream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
                Log.e(TAG, "Brevo send failed: HTTP $code, body=$errBody")
            }

            conn.disconnect()
            code in 200..299
        } catch (e: Exception) {
            Log.e(TAG, "Brevo send exception", e)
            false
        }
    }
}
