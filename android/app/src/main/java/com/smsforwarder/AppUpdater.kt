package com.smsforwarder

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

object AppUpdater {
    private const val TAG = "AppUpdater"
    private const val REPO = "bgou/sms-forwarder"
    private const val LATEST_RELEASE_URL = "https://api.github.com/repos/$REPO/releases/latest"
    private const val UPDATES_SUBDIR = "updates"
    private const val USER_AGENT = "SmsForwarder-Android"
    private const val GITHUB_API_VERSION = "2022-11-28"
    private const val MAX_REDIRECTS = 5

    data class AppVersion(
        val versionCode: Long,
        val versionName: String,
    )

    data class UpdateCheckResult(
        val updateAvailable: Boolean,
        val authRequired: Boolean,
        val currentVersionName: String,
        val currentVersionCode: Long,
        val latestVersionName: String,
        val latestVersionCode: Long?,
        val tagName: String,
        val releaseNotes: String,
        val assetName: String,
        val assetUrl: String,
        val assetSize: Long,
        val assetSha256: String?,
        val htmlUrl: String,
    )

    data class DownloadResult(
        val filePath: String,
        val installedPromptLaunched: Boolean,
        val needsInstallPermission: Boolean,
    )

    fun getAppVersion(context: Context): AppVersion {
        val pm = context.packageManager
        val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(context.packageName, PackageManager.PackageInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(context.packageName, 0)
        }
        return AppVersion(
            versionCode = PackageInfoCompat.getLongVersionCode(pkgInfo),
            versionName = pkgInfo.versionName ?: "1.0.0",
        )
    }

    fun resolveGithubToken(context: Context): String {
        val prefs = context.getSharedPreferences("app_config", Context.MODE_PRIVATE)
        val saved = prefs.getString("github_token", null)?.trim()
        if (!saved.isNullOrEmpty()) return saved
        return BuildConfig.GITHUB_UPDATE_TOKEN.trim()
    }

    fun canInstallPackages(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
    }

    fun openInstallPermissionSettings(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }

    internal fun parseVersionCodeFromNotes(notes: String): Long? {
        val match = Regex("""versionCode\s+`?(\d+)`?""").find(notes)
        return match?.groupValues?.getOrNull(1)?.toLongOrNull()
    }

    internal fun compareSemver(a: String, b: String): Int {
        val partsA = a.removePrefix("v").split("-", "+")[0].split(".").map { it.toIntOrNull() ?: 0 }
        val partsB = b.removePrefix("v").split("-", "+")[0].split(".").map { it.toIntOrNull() ?: 0 }
        val maxLen = maxOf(partsA.size, partsB.size)
        for (i in 0 until maxLen) {
            val va = partsA.getOrElse(i) { 0 }
            val vb = partsB.getOrElse(i) { 0 }
            if (va != vb) return va.compareTo(vb)
        }
        return 0
    }

    fun checkForUpdate(context: Context): UpdateCheckResult {
        val current = getAppVersion(context)
        val token = resolveGithubToken(context)

        val conn = (URL(LATEST_RELEASE_URL).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            setRequestProperty("Accept", "application/vnd.github+json")
            setRequestProperty("X-GitHub-Api-Version", GITHUB_API_VERSION)
            setRequestProperty("User-Agent", USER_AGENT)
            if (token.isNotEmpty()) {
                setRequestProperty("Authorization", "Bearer $token")
            }
            connectTimeout = 15_000
            readTimeout = 15_000
        }

        return try {
            val code = conn.responseCode
            if (code == 401 || code == 403 || code == 404) {
                if (token.isEmpty()) {
                    return UpdateCheckResult(
                        updateAvailable = false,
                        authRequired = true,
                        currentVersionName = current.versionName,
                        currentVersionCode = current.versionCode,
                        latestVersionName = current.versionName,
                        latestVersionCode = null,
                        tagName = "",
                        releaseNotes = "",
                        assetName = "",
                        assetUrl = "",
                        assetSize = 0L,
                        assetSha256 = null,
                        htmlUrl = "",
                    )
                }
                val errBody = conn.errorStream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                Log.w(TAG, "GitHub release check failed: HTTP $code, body=$errBody")
                throw IllegalStateException(
                    when (code) {
                        401 -> "GitHub token is invalid or expired (HTTP 401)."
                        403 -> "GitHub token lacks permission or rate limit exceeded (HTTP 403)."
                        else -> "No published release found or token lacks access to $REPO (HTTP 404)."
                    }
                )
            }

            if (code !in 200..299) {
                throw IllegalStateException("GitHub API returned HTTP $code.")
            }

            val bodyText = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val release = JSONObject(bodyText)
            val tagName = release.optString("tag_name", "")
            val latestVersionName = tagName.removePrefix("v").ifEmpty { current.versionName }
            val notes = release.optString("body", "")
            val htmlUrl = release.optString("html_url", "")
            val remoteVersionCode = parseVersionCodeFromNotes(notes)

            val assets = release.optJSONArray("assets")
            var apkAsset: JSONObject? = null
            if (assets != null) {
                for (i in 0 until assets.length()) {
                    val item = assets.getJSONObject(i)
                    val name = item.optString("name", "")
                    if (name.endsWith(".apk", ignoreCase = true)) {
                        apkAsset = item
                        break
                    }
                }
            }

            if (apkAsset == null) {
                return UpdateCheckResult(
                    updateAvailable = false,
                    authRequired = false,
                    currentVersionName = current.versionName,
                    currentVersionCode = current.versionCode,
                    latestVersionName = latestVersionName,
                    latestVersionCode = remoteVersionCode,
                    tagName = tagName,
                    releaseNotes = notes,
                    assetName = "",
                    assetUrl = "",
                    assetSize = 0L,
                    assetSha256 = null,
                    htmlUrl = htmlUrl,
                )
            }

            val assetName = apkAsset.getString("name")
            val assetUrl = apkAsset.getString("url")
            val assetSize = apkAsset.optLong("size", 0L)
            val rawDigest = apkAsset.optString("digest", "")
            val sha256 = if (rawDigest.startsWith("sha256:", ignoreCase = true)) {
                rawDigest.substringAfter(":").trim().ifEmpty { null }
            } else {
                null
            }

            val isNewer = if (remoteVersionCode != null) {
                remoteVersionCode > current.versionCode
            } else {
                compareSemver(latestVersionName, current.versionName) > 0
            }

            UpdateCheckResult(
                updateAvailable = isNewer,
                authRequired = false,
                currentVersionName = current.versionName,
                currentVersionCode = current.versionCode,
                latestVersionName = latestVersionName,
                latestVersionCode = remoteVersionCode,
                tagName = tagName,
                releaseNotes = notes,
                assetName = assetName,
                assetUrl = assetUrl,
                assetSize = assetSize,
                assetSha256 = sha256,
                htmlUrl = htmlUrl,
            )
        } finally {
            conn.disconnect()
        }
    }

    fun downloadAndInstall(
        context: Context,
        assetUrl: String,
        assetName: String,
        expectedSha256: String?,
        onProgress: (bytesDownloaded: Long, totalBytes: Long, progress: Double) -> Unit,
    ): DownloadResult {
        val token = resolveGithubToken(context)
        val updatesDir = File(context.cacheDir, UPDATES_SUBDIR).apply { mkdirs() }

        // Clean up any stale APK or partial downloads
        updatesDir.listFiles()?.forEach { it.delete() }

        val safeName = assetName
            .replace(Regex("[^A-Za-z0-9._-]"), "_")
            .let { if (it.endsWith(".apk", ignoreCase = true)) it else "$it.apk" }
        val partFile = File(updatesDir, "$safeName.part")
        val finalFile = File(updatesDir, safeName)

        var currentUrl = URL(assetUrl)
        var conn: HttpURLConnection? = null

        try {
            var redirects = 0
            while (true) {
                val c = (currentUrl.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    instanceFollowRedirects = false
                    connectTimeout = 20_000
                    readTimeout = 60_000
                    setRequestProperty("User-Agent", USER_AGENT)
                    if (currentUrl.host.equals("api.github.com", ignoreCase = true)) {
                        setRequestProperty("Accept", "application/octet-stream")
                        setRequestProperty("X-GitHub-Api-Version", GITHUB_API_VERSION)
                        if (token.isNotEmpty()) {
                            setRequestProperty("Authorization", "Bearer $token")
                        }
                    }
                }
                val code = c.responseCode
                if (code in listOf(301, 302, 303, 307, 308)) {
                    val location = c.getHeaderField("Location")
                    c.disconnect()
                    if (location.isNullOrEmpty() || redirects >= MAX_REDIRECTS) {
                        throw IllegalStateException("Download redirect failed (HTTP $code).")
                    }
                    currentUrl = URL(currentUrl, location)
                    redirects++
                    continue
                }
                if (code !in 200..299) {
                    c.disconnect()
                    throw IllegalStateException("APK download failed with HTTP $code.")
                }
                conn = c
                break
            }

            val totalBytes = conn!!.contentLengthLong
            val digest = MessageDigest.getInstance("SHA-256")
            var downloaded = 0L
            var lastEmitTime = 0L
            var lastEmitPct = -1

            onProgress(0L, totalBytes, 0.0)

            conn.inputStream.use { input ->
                FileOutputStream(partFile).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        val read = input.read(buffer)
                        if (read == -1) break
                        output.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        downloaded += read

                        val progress = if (totalBytes > 0) {
                            (downloaded.toDouble() / totalBytes.toDouble()).coerceIn(0.0, 1.0)
                        } else {
                            0.0
                        }
                        val pct = (progress * 100).toInt()
                        val now = System.currentTimeMillis()
                        if (pct != lastEmitPct && (pct - lastEmitPct >= 2 || now - lastEmitTime >= 150L || pct == 100)) {
                            lastEmitPct = pct
                            lastEmitTime = now
                            onProgress(downloaded, totalBytes, progress)
                        }
                    }
                    output.fd.sync()
                }
            }

            if (downloaded <= 0L) {
                throw IllegalStateException("Downloaded APK is empty.")
            }

            val actualSha256 = digest.digest().joinToString("") { "%02x".format(it) }
            if (!expectedSha256.isNullOrBlank() && !actualSha256.equals(expectedSha256.trim(), ignoreCase = true)) {
                partFile.delete()
                throw IllegalStateException("APK checksum verification failed.")
            }

            if (!partFile.renameTo(finalFile)) {
                partFile.copyTo(finalFile, overwrite = true)
                partFile.delete()
            }

            onProgress(downloaded, if (totalBytes > 0) totalBytes else downloaded, 1.0)

            if (!canInstallPackages(context)) {
                return DownloadResult(
                    filePath = finalFile.absolutePath,
                    installedPromptLaunched = false,
                    needsInstallPermission = true,
                )
            }

            launchInstallIntent(context, finalFile)
            return DownloadResult(
                filePath = finalFile.absolutePath,
                installedPromptLaunched = true,
                needsInstallPermission = false,
            )
        } catch (e: Exception) {
            partFile.delete()
            throw e
        } finally {
            conn?.disconnect()
        }
    }

    fun installDownloadedApk(context: Context, filePath: String): Boolean {
        val updatesDir = File(context.cacheDir, UPDATES_SUBDIR).canonicalFile
        val apkFile = File(filePath).canonicalFile
        require(apkFile.parentFile == updatesDir && apkFile.exists() && apkFile.name.endsWith(".apk", ignoreCase = true)) {
            "Invalid APK file path."
        }
        if (!canInstallPackages(context)) {
            return false
        }
        launchInstallIntent(context, apkFile)
        return true
    }

    private fun launchInstallIntent(context: Context, apkFile: File) {
        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            apkFile
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}
