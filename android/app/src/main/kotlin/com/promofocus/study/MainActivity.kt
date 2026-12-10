package com.promofocus.study

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.AppOpsManager
import android.app.NotificationManager
import android.app.admin.DevicePolicyManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Process
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.net.URLConnection

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var isStrictFocusActive: Boolean = false
    private var lockedBackPressCount: Int = 0
    private var backGuardCallback: OnBackPressedCallback? = null

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { emitNativeStateToWeb() }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Android 15-16 edge-to-edge safe inset handling
        WindowCompat.setDecorFitsSystemWindows(window, false)
        FocusTimerService.createChannels(this)

        webView = WebView(this)
        setContentView(webView)

        ViewCompat.setOnApplyWindowInsetsListener(webView) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.updatePadding(
                left = bars.left,
                top = bars.top,
                right = bars.right,
                bottom = bars.bottom
            )
            insets
        }

        configureWebView()
        requestPostNotificationsIfNeeded()
        setupBackNavigationGuard()

        webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    override fun onResume() {
        super.onResume()
        emitNativeStateToWeb()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            emitNativeStateToWeb()
        }
    }

    private fun emitNativeStateToWeb() {
        if (!::webView.isInitialized) return
        webView.post {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('promofocus:native-capabilities-changed'));",
                null
            )
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/", PublicAssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webView.addJavascriptInterface(FocusJsBridge(), "PromoFocusAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest
            ): WebResourceResponse? {
                if (request.url.host == "appassets.androidplatform.net") {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url.toString()
                if (url.startsWith("https://appassets.androidplatform.net/")) {
                    return false
                }
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    true
                } catch (_: ActivityNotFoundException) {
                    true
                }
            }
        }
    }

    private fun requestPostNotificationsIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun setupBackNavigationGuard() {
        val callback = object : OnBackPressedCallback(false) {
            override fun handleOnBackPressed() {
                if (isStrictFocusActive) {
                    lockedBackPressCount += 1
                    emitNativeStateToWeb()
                    Toast.makeText(
                        this@MainActivity,
                        "Strict Focus Lock is active. Stay focused until the session finishes.",
                        Toast.LENGTH_SHORT
                    ).show()
                    return
                }
                if (webView.canGoBack()) {
                    webView.goBack()
                }
            }
        }
        backGuardCallback = callback
        onBackPressedDispatcher.addCallback(this, callback)
    }

    private fun updateBackGuardState(enabled: Boolean) {
        isStrictFocusActive = enabled
        runOnUiThread {
            backGuardCallback?.isEnabled = enabled
        }
    }

    private fun currentLockTaskStateName(): String {
        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        return when (am.lockTaskModeState) {
            ActivityManager.LOCK_TASK_MODE_LOCKED -> "locked"
            ActivityManager.LOCK_TASK_MODE_PINNED -> "pinned"
            else -> "none"
        }
    }

    private fun tryStartLockTaskSafely() {
        runOnUiThread {
            try {
                val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                if (am.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_NONE) {
                    startLockTask()
                }
            } catch (_: Exception) {
                Toast.makeText(
                    this@MainActivity,
                    "Android Screen Pinning is unavailable. Enable App Pinning in Security settings.",
                    Toast.LENGTH_LONG
                ).show()
            } finally {
                emitNativeStateToWeb()
            }
        }
    }

    private fun tryStopLockTaskSafely() {
        runOnUiThread {
            try {
                val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                if (am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE) {
                    stopLockTask()
                }
            } catch (_: Exception) {
                // Ignored
            } finally {
                emitNativeStateToWeb()
            }
        }
    }

    private fun hasNotificationPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun hasUsageStatsPermission(): Boolean {
        return try {
            val appOps = getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                appOps.unsafeCheckOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    packageName
                )
            } else {
                @Suppress("DEPRECATION")
                appOps.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    packageName
                )
            }
            mode == AppOpsManager.MODE_ALLOWED
        } catch (_: Exception) {
            false
        }
    }

    inner class FocusJsBridge {

        @JavascriptInterface
        fun getCapabilitiesJson(): String {
            val dpm = getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val isDeviceOwner = try {
                dpm.isDeviceOwnerApp(packageName)
            } catch (_: Exception) {
                false
            }
            val lockTaskState = currentLockTaskStateName()

            return JSONObject().apply {
                put("isNativeAndroidApk", true)
                put("androidRelease", Build.VERSION.RELEASE)
                put("sdkInt", Build.VERSION.SDK_INT)
                put("isDeviceOwner", isDeviceOwner)
                put("lockTaskState", lockTaskState)
                put("isLockTaskActive", lockTaskState != "none")
                put("hasDndPolicyAccess", nm.isNotificationPolicyAccessGranted)
                put("hasNotificationPermission", hasNotificationPermission())
                put("hasUsageStatsAccess", hasUsageStatsPermission())
                put("hasOverlayPermission", Settings.canDrawOverlays(this@MainActivity))
                put("apkVersionName", BuildConfig.VERSION_NAME)
            }.toString()
        }

        @JavascriptInterface
        fun startFocusLockService(
            sessionId: String,
            endTimeMs: Double,
            subjectName: String,
            configJson: String
        ) {
            lockedBackPressCount = 0
            updateBackGuardState(true)

            val shouldPin = try {
                JSONObject(configJson).optBoolean("androidScreenPinning", true)
            } catch (_: Exception) {
                true
            }

            val intent = Intent(this@MainActivity, FocusTimerService::class.java).apply {
                action = FocusTimerService.ACTION_START
                putExtra(FocusTimerService.EXTRA_SESSION_ID, sessionId)
                putExtra(FocusTimerService.EXTRA_END_TIME_MS, endTimeMs.toLong())
                putExtra(FocusTimerService.EXTRA_SUBJECT, subjectName)
                putExtra(FocusTimerService.EXTRA_CONFIG_JSON, configJson)
            }
            ContextCompat.startForegroundService(this@MainActivity, intent)

            if (shouldPin) {
                tryStartLockTaskSafely()
            } else {
                emitNativeStateToWeb()
            }
        }

        @JavascriptInterface
        fun startBreakReleaseService(
            endTimeMs: Double,
            breakLabel: String
        ) {
            // Release all focus restrictions (Back guard, Lock Task, DND) during break
            updateBackGuardState(false)
            tryStopLockTaskSafely()

            val intent = Intent(this@MainActivity, FocusTimerService::class.java).apply {
                action = FocusTimerService.ACTION_START_BREAK
                putExtra(FocusTimerService.EXTRA_END_TIME_MS, endTimeMs.toLong())
                putExtra(FocusTimerService.EXTRA_SUBJECT, breakLabel)
            }
            ContextCompat.startForegroundService(this@MainActivity, intent)
        }

        @JavascriptInterface
        fun stopFocusLockService() {
            updateBackGuardState(false)
            tryStopLockTaskSafely()

            val intent = Intent(this@MainActivity, FocusTimerService::class.java).apply {
                action = FocusTimerService.ACTION_STOP
            }
            startService(intent)
        }

        @JavascriptInterface
        fun requestScreenPinning(): Boolean {
            tryStartLockTaskSafely()
            return currentLockTaskStateName() != "none"
        }

        @JavascriptInterface
        fun stopScreenPinning() {
            tryStopLockTaskSafely()
        }

        @JavascriptInterface
        fun openEmergencyDialer() {
            runOnUiThread {
                // Temporarily exit Lock Task pinning so the Phone Dialer opens cleanly,
                // while keeping FocusTimerService running in the background.
                try {
                    val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                    if (am.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_PINNED) {
                        stopLockTask()
                    }
                } catch (_: Exception) {
                    // Ignored
                }

                try {
                    startActivity(Intent(Intent.ACTION_DIAL))
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(
                        this@MainActivity,
                        "No phone dialer app is available on this device.",
                        Toast.LENGTH_SHORT
                    ).show()
                } finally {
                    emitNativeStateToWeb()
                }
            }
        }

        @JavascriptInterface
        fun openPermissionSettings(kind: String) {
            runOnUiThread {
                val intent = when (kind) {
                    "dnd" -> Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                    "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
                    "overlay" -> Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                        putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                    }
                    else -> Intent(Settings.ACTION_SECURITY_SETTINGS)
                }

                try {
                    startActivity(intent)
                } catch (_: Exception) {
                    try {
                        startActivity(
                            Intent(
                                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                Uri.parse("package:$packageName")
                            )
                        )
                    } catch (_: Exception) {
                        // Ignored
                    }
                }
            }
        }

        @JavascriptInterface
        fun getLockedBackPressCount(): Int = lockedBackPressCount
    }

    private class PublicAssetsPathHandler(
        private val context: Context
    ) : WebViewAssetLoader.PathHandler {

        override fun handle(path: String): WebResourceResponse? {
            val trimmed = path.trimStart('/')
            val normalized = if (trimmed.isEmpty()) "index.html" else trimmed
            val targetPath = if (!normalized.contains('.')) "index.html" else normalized

            return openAssetResponse("public/$targetPath")
                ?: if (targetPath != "index.html") openAssetResponse("public/index.html") else null
        }

        private fun openAssetResponse(assetPath: String): WebResourceResponse? {
            return try {
                val stream = context.assets.open(assetPath)
                WebResourceResponse(guessMimeType(assetPath), "UTF-8", stream)
            } catch (_: Exception) {
                if (assetPath == "public/index.html") {
                    WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        ByteArrayInputStream("Missing assets/public/index.html. Run npm run android:prepare.".toByteArray())
                    )
                } else {
                    null
                }
            }
        }

        private fun guessMimeType(path: String): String {
            return when {
                path.endsWith(".html") -> "text/html"
                path.endsWith(".js") || path.endsWith(".mjs") -> "application/javascript"
                path.endsWith(".css") -> "text/css"
                path.endsWith(".json") || path.endsWith(".webmanifest") -> "application/json"
                path.endsWith(".svg") -> "image/svg+xml"
                path.endsWith(".png") -> "image/png"
                path.endsWith(".jpg") || path.endsWith(".jpeg") -> "image/jpeg"
                path.endsWith(".woff2") -> "font/woff2"
                path.endsWith(".woff") -> "font/woff"
                else -> URLConnection.guessContentTypeFromName(path) ?: "application/octet-stream"
            }
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
