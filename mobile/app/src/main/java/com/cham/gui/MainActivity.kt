package com.cham.gui

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.ActivityOptions
import android.bluetooth.BluetoothDevice
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Rect
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.util.Base64
import java.io.ByteArrayOutputStream
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.provider.AlarmClock
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import android.provider.Telephony
import android.speech.RecognizerIntent
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.webkit.WebViewAssetLoader
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt
import kotlin.math.sqrt

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var iconsDir: File
    private var miniCamCard: LinearLayout? = null
    private var miniCamWebView: WebView? = null
    private var miniCamTitleView: TextView? = null
    private var miniCamExpanded = false
    private val mainHandler = Handler(Looper.getMainLooper())
    private var currentPosture: String = "unfolded"
    private var hingeRatio: Double = 0.5
    private var webReady = false
    private var torchEnabled = false
    private var keepAwakeEnabled = false
    private var brightnessPercent = 75
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var shakeAction: String = "camera"
    private var autoPopDoorbell: Boolean = true
    private var batteryCapAlert: Boolean = true
    private var batteryAlertSent: Boolean = false
    private var lastShakeMs: Long = 0L
    private var shakeHits: Int = 0
    private var lastChopMs: Long = 0L
    private var chopHits: Int = 0
    private var lastKnockMs: Long = 0L
    private var knockHits: Int = 0
    private var lastThrowMs: Long = 0L
    private var faceDownSinceMs: Long = 0L
    private var zenFlipFired: Boolean = false
    private var isFlatOnDesk: Boolean = false
    private var lastTwistMs: Long = 0L
    private var twistHits: Int = 0
    private var lastSpinMs: Long = 0L
    private var pocketSmartEnabled: Boolean = true
    private var autoDropScreenshots: Boolean = true
    private var pcBridgeUrl: String = ""
    private var lastLux: Float = 50f
    private var isProxNear: Boolean = false
    private var pocketSinceMs: Long = 0L
    private var inPocket: Boolean = false
    private var lastUploadedScreenshotId: Long = -1L
    private var screenshotObserverRegistered: Boolean = false
    private var sensorManager: SensorManager? = null
    private var btReceiverRegistered = false
    private var pendingChamBotText: String? = null
    private var pendingChamBotImage: JSONObject? = null
    private var pendingChamBotVideo: JSONObject? = null
    private var lastSharedVideoUri: Uri? = null

    private val btReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action != BluetoothDevice.ACTION_ACL_CONNECTED) return
            val device: BluetoothDevice? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
            }
            val name = try {
                device?.name?.trim().orEmpty()
            } catch (_: SecurityException) {
                ""
            }
            val lower = name.lowercase()
            val kind = when {
                lower.contains("xbox") || lower.contains("controller") || lower.contains("gamepad") || lower.contains("dualsense") -> "controller"
                lower.contains("car") || lower.contains("sync") || lower.contains("honda") || lower.contains("toyota") ||
                    lower.contains("ford") || lower.contains("chevy") || lower.contains("bmw") || lower.contains("tesla") ||
                    lower.contains("uconnect") || lower.contains("mazda") || lower.contains("hyundai") || lower.contains("kia") -> "car"
                lower.contains("buds") || lower.contains("airpods") || lower.contains("bose") || lower.contains("sony") ||
                    lower.contains("beats") || lower.contains("jbl") || lower.contains("headphone") -> "earbuds"
                else -> "other"
            }
            if (webReady) {
                sendToUi("btEvent", JSONObject().put("name", name.ifEmpty { "Bluetooth Device" }).put("kind", kind))
            }
        }
    }

    private val shakeListener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent?) {
            if (event == null) return
            val x = event.values[0] / SensorManager.GRAVITY_EARTH
            val y = event.values[1] / SensorManager.GRAVITY_EARTH
            val z = event.values[2] / SensorManager.GRAVITY_EARTH
            val gForce = sqrt(x * x + y * y + z * z)
            val now = System.currentTimeMillis()
            isFlatOnDesk = z > 0.84f && kotlin.math.abs(x) < 0.35f && kotlin.math.abs(y) < 0.35f

            // #6 Face-Down Zen Flip (sustained face-down > 1.1s)
            if (z < -0.88f && kotlin.math.abs(x) < 0.35f && kotlin.math.abs(y) < 0.35f) {
                if (faceDownSinceMs == 0L) faceDownSinceMs = now
                if (!zenFlipFired && now - faceDownSinceMs > 1100L) {
                    zenFlipFired = true
                    mainHandler.post {
                        try {
                            val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                            audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE
                        } catch (_: Exception) { }
                        if (webReady) sendToUi("motionEvent", JSONObject().put("kind", "zen-flip"))
                    }
                }
            } else {
                faceDownSinceMs = 0L
                if (z > -0.4f) zenFlipFired = false
            }

            // #B Kickstand & Table Double-Knock (gravity-independent stationary tap impulse)
            val impulse = kotlin.math.abs(gForce - 1.0f)
            if (impulse > 0.34f && impulse < 1.25f && gForce < 2.25f) {
                if (now - lastKnockMs in 95L..460L) {
                    knockHits++
                } else if (now - lastKnockMs > 460L) {
                    knockHits = 1
                }
                lastKnockMs = now
                if (knockHits >= 2) {
                    knockHits = 0
                    lastKnockMs = now + 950L
                    mainHandler.post {
                        if (webReady) sendToUi("motionEvent", JSONObject().put("kind", "table-knock"))
                    }
                }
            }

            // #A Air-Flick Forward (upright forward flick -> throw link/clipboard to PC)
            if (y > 0.55f && z < -1.95f && now - lastThrowMs > 1800L) {
                lastThrowMs = now
                mainHandler.post {
                    if (webReady) {
                        val clip = try {
                            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.primaryClip?.getItemAt(0)?.coerceToText(this@MainActivity)?.toString()?.trim().orEmpty()
                        } catch (_: Exception) {
                            ""
                        }
                        sendToUi("motionEvent", JSONObject().put("kind", "air-throw").put("clip", clip.take(500)))
                    }
                }
                return
            }

            // #1A Double-Chop (Karate Chop -> Instant Flashlight Toggle)
            if (kotlin.math.abs(z) > 2.25f && kotlin.math.abs(x) < 1.85f) {
                if (now - lastChopMs in 110L..580L) {
                    chopHits++
                } else if (now - lastChopMs > 580L) {
                    chopHits = 1
                }
                lastChopMs = now
                if (chopHits >= 2) {
                    chopHits = 0
                    lastChopMs = now + 1000L
                    mainHandler.post {
                        toggleTorch()
                        if (webReady) {
                            sendToUi("motionEvent", JSONObject().put("kind", "double-chop").put("on", torchEnabled))
                        }
                    }
                    return
                }
            }

            // #1B Lateral Shake Action (Regular Camera by default)
            if (shakeAction != "off" && (kotlin.math.abs(x) > 2.25f || (gForce > 2.45f && kotlin.math.abs(z) <= 2.25f))) {
                if (now - lastShakeMs < 650L) {
                    shakeHits++
                } else {
                    shakeHits = 1
                }
                lastShakeMs = now
                if (shakeHits >= 2) {
                    shakeHits = 0
                    lastShakeMs = now + 950L
                    mainHandler.post {
                        when (shakeAction) {
                            "burst10" -> handleSystemAction("camera-burst-10")
                            "screenshot" -> handleSystemAction("take-screenshot")
                            "camera" -> handleSystemAction("camera-photo")
                            "flashlight" -> toggleTorch()
                        }
                    }
                }
            }
        }
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    private val gyroListener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent?) {
            if (event == null) return
            val gy = event.values[1]
            val gz = event.values[2]
            val now = System.currentTimeMillis()

            // #2 Double-Twist Wrist -> Camera / AI Vision
            if (kotlin.math.abs(gy) > 5.8f) {
                if (now - lastTwistMs in 140L..750L) {
                    twistHits++
                } else if (now - lastTwistMs > 750L) {
                    twistHits = 1
                }
                lastTwistMs = now
                if (twistHits >= 2) {
                    twistHits = 0
                    lastTwistMs = now + 1200L
                    mainHandler.post {
                        if (webReady) sendToUi("motionEvent", JSONObject().put("kind", "wrist-twist"))
                    }
                }
            }

            // #D Desk-Spin Compass Dial (flat on table + Z-axis spin)
            if (isFlatOnDesk && kotlin.math.abs(gz) > 2.4f && now - lastSpinMs > 1100L) {
                lastSpinMs = now
                val dir = if (gz < 0f) "cw" else "ccw"
                mainHandler.post {
                    if (webReady) sendToUi("motionEvent", JSONObject().put("kind", "desk-spin").put("dir", dir))
                }
            }
        }
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    // #5 Pocket-Pull Smart Wake / Sleep (Proximity + Ambient Light)
    private val pocketListener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent?) {
            if (event == null || !pocketSmartEnabled) return
            when (event.sensor.type) {
                Sensor.TYPE_LIGHT -> lastLux = event.values[0]
                Sensor.TYPE_PROXIMITY -> isProxNear = event.values[0] < event.sensor.maximumRange
            }
            val now = System.currentTimeMillis()
            if (isProxNear && lastLux < 10f) {
                if (pocketSinceMs == 0L) pocketSinceMs = now
                if (!inPocket && now - pocketSinceMs > 1200L) {
                    inPocket = true
                    mainHandler.post {
                        if (webReady) sendToUi("motionEvent", JSONObject().put("kind", "pocket-sleep"))
                    }
                }
            } else {
                pocketSinceMs = 0L
                if (inPocket && !isProxNear && lastLux > 15f) {
                    inPocket = false
                    mainHandler.post {
                        if (webReady) sendToUi("motionEvent", JSONObject().put("kind", "pocket-wake"))
                    }
                }
            }
        }
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    // #6 Quick Screenshot-to-PC Drop (watches MediaStore for newly saved screenshots)
    private val screenshotObserver = object : ContentObserver(mainHandler) {
        override fun onChange(selfChange: Boolean) {
            if (!autoDropScreenshots || pcBridgeUrl.isBlank()) return
            lifecycleScope.launch(Dispatchers.IO) {
                tryUploadLatestScreenshot()
            }
        }
    }

    private fun tryUploadLatestScreenshot() {
        val base = pcBridgeUrl.trim().trimEnd('/')
        if (base.isEmpty()) return
        val hasPerm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) == PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
        }
        if (!hasPerm) return

        val cols = mutableListOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.DATE_ADDED
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            cols.add(MediaStore.Images.Media.RELATIVE_PATH)
        }
        try {
            contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                cols.toTypedArray(),
                null,
                null,
                "${MediaStore.Images.Media.DATE_ADDED} DESC"
            )?.use { c ->
                if (!c.moveToFirst()) return
                val id = c.getLong(0)
                if (id == lastUploadedScreenshotId) return
                val name = c.getString(1).orEmpty()
                val addedSec = c.getLong(2)
                val relPath = if (cols.size > 3) c.getString(3).orEmpty() else ""
                val ageSec = (System.currentTimeMillis() / 1000L) - addedSec
                if (ageSec > 15L) return
                if (!name.contains("screenshot", ignoreCase = true) && !relPath.contains("screenshot", ignoreCase = true)) return

                lastUploadedScreenshotId = id
                val uri = Uri.withAppendedPath(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id.toString())
                val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return
                if (bytes.isEmpty()) return

                val conn = (java.net.URL("$base/api/upload").openConnection() as java.net.HttpURLConnection).apply {
                    requestMethod = "POST"
                    doOutput = true
                    connectTimeout = 3000
                    readTimeout = 5000
                    setRequestProperty("X-Filename", name.ifBlank { "screenshot-${System.currentTimeMillis()}.png" })
                    setRequestProperty("Content-Type", "application/octet-stream")
                }
                conn.outputStream.use { it.write(bytes) }
                val code = conn.responseCode
                conn.disconnect()
                if (code in 200..299 && webReady) {
                    sendToUi("motionEvent", JSONObject().put("kind", "screenshot-dropped").put("fileName", name))
                }
            }
        } catch (_: Exception) {
            // PC offline or file still pending
        }
    }

    private val voiceMemoLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val text = matches?.firstOrNull()?.trim().orEmpty()
            if (text.isNotEmpty() && webReady) {
                sendToUi("voiceMemo", JSONObject().put("text", text))
            }
        }
    }

    private val commsPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        lifecycleScope.launch(Dispatchers.IO) {
            pushRecentComms()
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult
        val dataUri = result.data?.data
        if (result.resultCode == RESULT_OK && dataUri != null) {
            callback.onReceiveValue(arrayOf(dataUri))
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val telemetryRunnable = object : Runnable {
        override fun run() {
            if (webReady) {
                pushTelemetry()
            }
            mainHandler.postDelayed(this, 2500)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)

        iconsDir = File(cacheDir, "app_icons").apply { mkdirs() }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/icons/", WebViewAssetLoader.InternalStoragePathHandler(this, iconsDir))
            .build()

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(0xFF14161A.toInt())
        }

        webView = WebView(this).apply {
            setBackgroundColor(0xFF14161A.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            overScrollMode = WebView.OVER_SCROLL_NEVER

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    request?.grant(request.resources)
                }

                override fun onGeolocationPermissionsShowPrompt(
                    origin: String?,
                    callback: GeolocationPermissions.Callback?
                ) {
                    callback?.invoke(origin, true, false)
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = filePathCallback
                    return try {
                        val intent = fileChooserParams?.createIntent()
                            ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = "*/*"
                            }
                        fileChooserLauncher.launch(intent)
                        true
                    } catch (_: Exception) {
                        this@MainActivity.filePathCallback = null
                        false
                    }
                }
            }

            addJavascriptInterface(ChamBridge(), "ChamAndroid")
        }

        rootContainer.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.tappableElement()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            windowInsets
        }

        setContentView(rootContainer)
        ViewCompat.requestApplyInsets(rootContainer)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (miniCamCard?.visibility == View.VISIBLE) {
                    closeMiniCamera()
                    return
                }
                if (webReady) {
                    sendToUi("androidBack", JSONObject())
                }
            }
        })

        observeFoldPosture()
        handleIncomingChamIntent(intent)
        webView.loadUrl("https://appassets.androidplatform.net/assets/ui/index.html")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingChamIntent(intent)
    }

    private fun handleIncomingChamIntent(incoming: Intent?) {
        if (incoming == null) return
        if (incoming.action == Intent.ACTION_SEND && incoming.type?.startsWith("image/") == true) {
            val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                incoming.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                incoming.getParcelableExtra(Intent.EXTRA_STREAM)
            }
            if (uri != null) {
                lifecycleScope.launch(Dispatchers.IO) {
                    try {
                        contentResolver.openInputStream(uri)?.use { stream ->
                            val rawBmp = BitmapFactory.decodeStream(stream)
                            if (rawBmp != null) {
                                val maxW = 1080
                                val scale = if (rawBmp.width > maxW) maxW.toFloat() / rawBmp.width.toFloat() else 1f
                                val scaled = if (scale < 1f) {
                                    Bitmap.createScaledBitmap(
                                        rawBmp,
                                        (rawBmp.width * scale).roundToInt(),
                                        (rawBmp.height * scale).roundToInt(),
                                        true
                                    )
                                } else rawBmp
                                val baos = ByteArrayOutputStream()
                                scaled.compress(Bitmap.CompressFormat.JPEG, 82, baos)
                                val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                                val payload = JSONObject()
                                    .put("dataUrl", "data:image/jpeg;base64,$b64")
                                    .put("fileName", "phone-shot-${System.currentTimeMillis()}.jpg")
                                if (webReady) {
                                    sendToUi("sendImageToChamBot", payload)
                                } else {
                                    pendingChamBotImage = payload
                                }
                            }
                        }
                    } catch (_: Exception) {
                        // ignore
                    }
                }
            }
            return
        }
        if (incoming.action == Intent.ACTION_SEND && incoming.type?.startsWith("video/") == true) {
            val uri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                incoming.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                incoming.getParcelableExtra(Intent.EXTRA_STREAM)
            }
            if (uri != null) {
                lastSharedVideoUri = uri
                var displayName = "xbox-clip-${System.currentTimeMillis()}.mp4"
                try {
                    contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                        if (c.moveToFirst()) {
                            val n = c.getString(0)
                            if (!n.isNullOrBlank()) displayName = n
                        }
                    }
                } catch (_: Exception) {
                    // keep fallback name
                }
                val payload = JSONObject()
                    .put("fileName", displayName)
                    .put("uri", uri.toString())
                    .put("source", "Xbox / Phone Share")
                if (webReady) {
                    sendToUi("sendVideoToChamBot", payload)
                } else {
                    pendingChamBotVideo = payload
                }
            }
            return
        }
        val text = when (incoming.action) {
            Intent.ACTION_PROCESS_TEXT -> incoming.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()?.trim()
            Intent.ACTION_SEND -> incoming.getStringExtra(Intent.EXTRA_TEXT)?.trim()
            else -> null
        }
        if (!text.isNullOrEmpty()) {
            if (webReady) {
                sendToUi("sendToChamBot", JSONObject().put("text", text.take(2000)))
            } else {
                pendingChamBotText = text.take(2000)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.onResume()
            webView.resumeTimers()
        }
        ChamNotificationListener.onNotificationsChanged = { snap ->
            if (webReady) sendToUi("notifications", snap)
        }
        ChamNotificationListener.onSecurityMotion = { feed, title ->
            if (autoPopDoorbell) {
                mainHandler.post {
                    if (feed == "blink") {
                        handleSystemAction("blink-camera")
                    } else {
                        handleSystemAction("nest-camera")
                    }
                    if (webReady) {
                        sendToUi("automationEvent", JSONObject().put("message", "Security Auto-Pop: $title"))
                    }
                }
            }
        }
        ChamNotificationListener.onOtpDetected = { code, source ->
            mainHandler.post {
                try {
                    val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("OTP Code", code))
                } catch (_: Exception) {
                    // ignore
                }
                if (webReady) {
                    sendToUi("otpCode", JSONObject().put("code", code).put("source", source))
                }
            }
        }
        try {
            val sm = sensorManager ?: (getSystemService(Context.SENSOR_SERVICE) as SensorManager).also { sensorManager = it }
            val accel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
            if (accel != null) {
                sm.registerListener(shakeListener, accel, SensorManager.SENSOR_DELAY_UI)
            }
            val gyro = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
            if (gyro != null) {
                sm.registerListener(gyroListener, gyro, SensorManager.SENSOR_DELAY_UI)
            }
            sm.getDefaultSensor(Sensor.TYPE_PROXIMITY)?.let {
                sm.registerListener(pocketListener, it, SensorManager.SENSOR_DELAY_NORMAL)
            }
            sm.getDefaultSensor(Sensor.TYPE_LIGHT)?.let {
                sm.registerListener(pocketListener, it, SensorManager.SENSOR_DELAY_NORMAL)
            }
            if (!screenshotObserverRegistered) {
                contentResolver.registerContentObserver(
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                    true,
                    screenshotObserver
                )
                screenshotObserverRegistered = true
            }
            if (!btReceiverRegistered) {
                val filter = IntentFilter(BluetoothDevice.ACTION_ACL_CONNECTED)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    registerReceiver(btReceiver, filter, Context.RECEIVER_EXPORTED)
                } else {
                    registerReceiver(btReceiver, filter)
                }
                btReceiverRegistered = true
            }
        } catch (_: Exception) {
            // ignore
        }
        mainHandler.removeCallbacks(telemetryRunnable)
        mainHandler.post(telemetryRunnable)
        if (webReady) {
            pushNotifications()
            pushClipboard()
            lifecycleScope.launch(Dispatchers.IO) {
                pushRecentComms()
            }
        }
    }

    override fun onPause() {
        super.onPause()
        mainHandler.removeCallbacks(telemetryRunnable)
        if (::webView.isInitialized) {
            webView.onPause()
            webView.pauseTimers()
        }
        try {
            sensorManager?.unregisterListener(shakeListener)
            sensorManager?.unregisterListener(gyroListener)
            sensorManager?.unregisterListener(pocketListener)
            if (screenshotObserverRegistered) {
                contentResolver.unregisterContentObserver(screenshotObserver)
                screenshotObserverRegistered = false
            }
            if (btReceiverRegistered) {
                unregisterReceiver(btReceiver)
                btReceiverRegistered = false
            }
        } catch (_: Exception) {
            // ignore
        }
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= TRIM_MEMORY_UI_HIDDEN && ::webView.isInitialized) {
            try {
                webView.clearCache(false)
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun observeFoldPosture() {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                WindowInfoTracker.getOrCreate(this@MainActivity)
                    .windowLayoutInfo(this@MainActivity)
                    .collect { layoutInfo ->
                        val folding = layoutInfo.displayFeatures
                            .filterIsInstance<FoldingFeature>()
                            .firstOrNull()

                        val metrics = resources.displayMetrics
                        val widthDp = metrics.widthPixels / metrics.density

                        currentPosture = when {
                            folding != null &&
                                folding.state == FoldingFeature.State.HALF_OPENED &&
                                folding.orientation == FoldingFeature.Orientation.HORIZONTAL -> {
                                hingeRatio = if (metrics.heightPixels > 0) {
                                    folding.bounds.centerY().toDouble() / metrics.heightPixels.toDouble()
                                } else {
                                    0.5
                                }
                                "flex"
                            }
                            widthDp < 520f -> "cover"
                            else -> "unfolded"
                        }

                        if (webReady) {
                            pushShellState()
                        }
                    }
            }
        }
    }

    private fun sendToUi(type: String, payload: Any) {
        val envelope = JSONObject()
            .put("type", type)
            .put("payload", payload)
            .toString()

        val js = "window.__chamReceive && window.__chamReceive($envelope);"
        runOnUiThread {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun pushFullSnapshot() {
        pushShellState()
        pushTelemetry()
        pushNotifications()
        pushClipboard()
        pendingChamBotText?.let { txt ->
            pendingChamBotText = null
            sendToUi("sendToChamBot", JSONObject().put("text", txt))
        }
        pendingChamBotImage?.let { img ->
            pendingChamBotImage = null
            sendToUi("sendImageToChamBot", img)
        }
        pendingChamBotVideo?.let { vid ->
            pendingChamBotVideo = null
            sendToUi("sendVideoToChamBot", vid)
        }
        lifecycleScope.launch(Dispatchers.IO) {
            pushInstalledApps()
            pushRecentComms()
        }
    }

    private fun pushNotifications() {
        sendToUi("notifications", ChamNotificationListener.buildSnapshot())
    }

    private fun pushClipboard() {
        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val text = cm.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString()?.trim().orEmpty()
            if (text.isNotEmpty()) {
                sendToUi("clipboard", JSONObject().put("text", text.take(240)))
            }
        } catch (_: Exception) {
            // Ignore background clipboard restrictions on Android 10+.
        }
    }

    private fun formatShortTime(epochMs: Long): String {
        if (epochMs <= 0L) return ""
        return try {
            val now = System.currentTimeMillis()
            val diffMin = ((now - epochMs) / 60000L).coerceAtLeast(0L)
            when {
                diffMin < 1L -> "Just now"
                diffMin < 60L -> "${diffMin}m ago"
                diffMin < 24L * 60L -> "${diffMin / 60L}h ago"
                else -> SimpleDateFormat("MMM d", Locale.US).format(Date(epochMs))
            }
        } catch (_: Exception) {
            ""
        }
    }

    private fun resolveContactName(number: String): String {
        if (number.isBlank()) return "Unknown"
        val hasContacts = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasContacts) return number
        return try {
            val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
            contentResolver.query(uri, arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0)?.takeIf { it.isNotBlank() } ?: number else number
            } ?: number
        } catch (_: Exception) {
            number
        }
    }

    private fun pushRecentComms() {
        val hasCall = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.READ_CALL_LOG
        ) == PackageManager.PERMISSION_GRANTED
        val hasSms = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.READ_SMS
        ) == PackageManager.PERMISSION_GRANTED

        val callsArr = JSONArray()
        if (hasCall) {
            try {
                val projection = arrayOf(
                    CallLog.Calls.CACHED_NAME,
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DATE
                )
                contentResolver.query(
                    CallLog.Calls.CONTENT_URI,
                    projection,
                    null,
                    null,
                    "${CallLog.Calls.DATE} DESC"
                )?.use { cursor ->
                    var count = 0
                    while (cursor.moveToNext() && count < 3) {
                        val cachedName = cursor.getString(0)?.trim().orEmpty()
                        val number = cursor.getString(1)?.trim().orEmpty()
                        val typeInt = cursor.getInt(2)
                        val dateMs = cursor.getLong(3)
                        val name = cachedName.ifEmpty { resolveContactName(number) }
                        val direction = when (typeInt) {
                            CallLog.Calls.INCOMING_TYPE -> "incoming"
                            CallLog.Calls.OUTGOING_TYPE -> "outgoing"
                            CallLog.Calls.MISSED_TYPE -> "missed"
                            else -> "call"
                        }
                        callsArr.put(
                            JSONObject()
                                .put("id", "call-$count-$dateMs")
                                .put("name", name)
                                .put("number", number)
                                .put("direction", direction)
                                .put("time", formatShortTime(dateMs))
                        )
                        count++
                    }
                }
            } catch (_: Exception) {
                // Ignore query restrictions.
            }
        }

        val msgsArr = JSONArray()
        if (hasSms) {
            try {
                val projection = arrayOf(
                    Telephony.Sms.ADDRESS,
                    Telephony.Sms.BODY,
                    Telephony.Sms.DATE
                )
                contentResolver.query(
                    Telephony.Sms.Inbox.CONTENT_URI,
                    projection,
                    null,
                    null,
                    "${Telephony.Sms.DATE} DESC"
                )?.use { cursor ->
                    var count = 0
                    while (cursor.moveToNext() && count < 3) {
                        val address = cursor.getString(0)?.trim().orEmpty()
                        val body = cursor.getString(1)?.trim().orEmpty().replace(Regex("\\s+"), " ").take(72)
                        val dateMs = cursor.getLong(2)
                        val sender = resolveContactName(address)
                        msgsArr.put(
                            JSONObject()
                                .put("id", "sms-$count-$dateMs")
                                .put("sender", sender)
                                .put("address", address)
                                .put("preview", body)
                                .put("time", formatShortTime(dateMs))
                        )
                        count++
                    }
                }
            } catch (_: Exception) {
                // Ignore query restrictions.
            }
        }

        val payload = JSONObject()
            .put("calls", callsArr)
            .put("messages", msgsArr)
            .put("hasCallPermission", hasCall)
            .put("hasSmsPermission", hasSms)

        sendToUi("recentComms", payload)
    }

    private fun pushShellState() {
        val textures = JSONObject()
            .put("walnut", "https://appassets.androidplatform.net/assets/surfaces/walnut-desk.jpg")
            .put("gunmetal", "https://appassets.androidplatform.net/assets/surfaces/gunmetal-desk.jpg")
            .put("cutting-mat", "https://appassets.androidplatform.net/assets/surfaces/cutting-mat-desk.jpg")
            .put("marble", "https://appassets.androidplatform.net/assets/surfaces/marble-desk.jpg")
            .put("mahogany", "https://appassets.androidplatform.net/assets/surfaces/mahogany-desk.jpg")

        val state = JSONObject()
            .put("replaceMode", false)
            .put("isVisible", true)
            .put("hotkey", "Z Fold 6")
            .put("platform", "android")
            .put("posture", currentPosture)
            .put("hingeRatio", hingeRatio)
            .put("wallpaperUrl", JSONObject.NULL)
            .put("deskTextureUrl", textures.getString("walnut"))
            .put("deskTextures", textures)
            .put("displays", JSONArray())
            .put("autoStartEnabled", false)

        sendToUi("shellState", state)
    }

    private fun pushTelemetry() {
        val batteryIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val status = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val tempTenthsC = batteryIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
        val batteryTempF = if (tempTenthsC > 0) (((tempTenthsC / 10.0) * 9.0 / 5.0) + 32.0).roundToInt() else null
        val batteryPct = if (level >= 0 && scale > 0) ((level * 100f) / scale).roundToInt() else 100
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            status == BatteryManager.BATTERY_STATUS_FULL

        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am.getMemoryInfo(memInfo)
        val totalGb = ((memInfo.totalMem / (1024.0 * 1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
        val usedMem = memInfo.totalMem - memInfo.availMem
        val usedGb = ((usedMem / (1024.0 * 1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
        val memPct = if (memInfo.totalMem > 0) ((usedMem * 100.0) / memInfo.totalMem).roundToInt() else 0

        val storagePct = try {
            val stat = StatFs(Environment.getDataDirectory().path)
            val total = stat.totalBytes
            val avail = stat.availableBytes
            if (total > 0) (((total - avail) * 100.0) / total).roundToInt() else 0
        } catch (_: Exception) {
            0
        }

        val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val ringerMode = when (audio.ringerMode) {
            AudioManager.RINGER_MODE_VIBRATE -> "vibrate"
            AudioManager.RINGER_MODE_SILENT -> "silent"
            else -> "normal"
        }
        val maxVol = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
        val curVol = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
        val volumePercent = ((curVol * 100.0) / maxVol).roundToInt().coerceIn(0, 100)

        val telemetry = JSONObject()
            .put("cpuPercent", batteryPct)
            .put("memoryPercent", memPct)
            .put("memoryUsedGb", usedGb)
            .put("memoryTotalGb", totalGb)
            .put("batteryPercent", batteryPct)
            .put("isCharging", charging)
            .put("batteryTempF", batteryTempF ?: JSONObject.NULL)
            .put("storagePercent", storagePct)
            .put("torchEnabled", torchEnabled)
            .put("keepAwake", keepAwakeEnabled)
            .put("ringerMode", ringerMode)
            .put("brightnessPercent", brightnessPercent)
            .put("volumePercent", volumePercent)
            .put("machineName", Build.MODEL ?: "Z Fold 6")
            .put("userName", "Cham GUI")

        sendToUi("telemetry", telemetry)

        if (!charging) {
            batteryAlertSent = false
        } else if (batteryCapAlert && batteryPct >= 80 && !batteryAlertSent) {
            batteryAlertSent = true
            sendToUi(
                "automationEvent",
                JSONObject().put("message", "Battery reached $batteryPct% — Unplug to protect Z Fold 6 battery health")
            )
        }
    }

    private fun pushInstalledApps() {
        val pm = packageManager
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val resolved = pm.queryIntentActivities(intent, PackageManager.MATCH_ALL)
            .filter { it.activityInfo.packageName != packageName }
            .distinctBy { it.activityInfo.packageName }
            .sortedBy { it.loadLabel(pm).toString().lowercase() }

        val startMenuApps = JSONArray()
        val desktopItems = JSONArray()
        val featuredItems = JSONArray()

        val emulatorKeywords = listOf(
            "retroarch", "dolphin", "ppsspp", "duckstation", "aethersx2", "nethersx2",
            "citra", "azahar", "drastic", "melonds", "myboy", "my boy", "m64plus",
            "redream", "flycast", "lemuroid", "yuzu", "sudachi", "vita3k", "rpcsx",
            "winlator", "daijisho", "beacon", "es-de", "snes9x", "pizza boy", "emu"
        )

        for (ri in resolved) {
            val pkg = ri.activityInfo.packageName
            val label = ri.loadLabel(pm).toString().trim().ifEmpty { pkg }
            val iconUrl = cacheAppIcon(pkg, ri.loadIcon(pm))
            val appPath = "android-app://$pkg"

            val lower = "$label $pkg".lowercase()
            val workspace = when {
                emulatorKeywords.any { lower.contains(it) } -> "emulators" to "Emulators"
                lower.contains("xbox") || lower.contains("steam") || lower.contains("chess") ||
                    lower.contains("game") || lower.contains("play games") || lower.contains("roblox") ||
                    lower.contains("minecraft") || lower.contains("geforce") || lower.contains("moonlight") -> "studio" to "3D & Gaming"
                lower.contains("gemini") || lower.contains("ai studio") || lower.contains("antigravity") ||
                    lower.contains("chatgpt") || lower.contains("openai") || lower.contains("claude") ||
                    lower.contains("perplexity") || lower.contains("copilot") || lower.contains("bard") -> "ai" to "AI & Agents"
                lower.contains("yt music") || lower.contains("youtube") || lower.contains("twitch") ||
                    lower.contains("gallery") || lower.contains("photos") || lower.contains("health") ||
                    lower.contains("crunchyroll") || lower.contains("gmail") || lower.contains("spotify") ||
                    lower.contains("instagram") || lower.contains("netflix") || lower.contains("music") ||
                    lower.contains("camera") || lower.contains("messages") || lower.contains("phone") ||
                    lower.contains("discord") || lower.contains("threads") || lower.contains("whatsapp") ||
                    lower.contains("tiktok") || lower.contains("reddit") -> "creator" to "Media & Life"
                else -> "certs" to "Tools & Labs"
            }

            startMenuApps.put(
                JSONObject()
                    .put("id", appPath)
                    .put("name", label)
                    .put("path", appPath)
                    .put("category", workspace.second)
                    .put("iconUrl", iconUrl ?: JSONObject.NULL)
            )

            desktopItems.put(
                JSONObject()
                    .put("id", appPath)
                    .put("name", label)
                    .put("path", appPath)
                    .put("kind", "app")
                    .put("extension", workspace.second)
                    .put("sizeBytes", 0)
                    .put("modifiedIso", "")
                    .put("isPublic", false)
                    .put("iconUrl", iconUrl ?: JSONObject.NULL)
            )

            featuredItems.put(
                JSONObject()
                    .put("id", appPath)
                    .put("workspaceId", workspace.first)
                    .put("workspaceName", workspace.second)
                    .put("name", label)
                    .put("path", appPath)
                    .put("kind", "app")
                    .put("category", workspace.second)
                    .put("iconUrl", iconUrl ?: JSONObject.NULL)
            )
        }

        // Web cards for Google AI Studio, My YouTube, My GitHub & 3D ROM Studio
        featuredItems.put(
            JSONObject()
                .put("id", "https://aistudio.google.com")
                .put("workspaceId", "ai")
                .put("workspaceName", "AI & Agents")
                .put("name", "Google AI Studio")
                .put("path", "https://aistudio.google.com")
                .put("kind", "web")
                .put("category", "AI Studio")
                .put("iconUrl", "https://www.google.com/s2/favicons?domain=aistudio.google.com&sz=128")
        )
        featuredItems.put(
            JSONObject()
                .put("id", "https://www.youtube.com/@chaseham00")
                .put("workspaceId", "creator")
                .put("workspaceName", "Media & Life")
                .put("name", "Chase Hamilton YouTube")
                .put("path", "https://www.youtube.com/@chaseham00")
                .put("kind", "web")
                .put("category", "YouTube")
                .put("iconUrl", "https://www.google.com/s2/favicons?domain=youtube.com&sz=128")
        )
        featuredItems.put(
            JSONObject()
                .put("id", "https://github.com/Chammin00")
                .put("workspaceId", "certs")
                .put("workspaceName", "Tools & Labs")
                .put("name", "My GitHub (Chammin00)")
                .put("path", "https://github.com/Chammin00")
                .put("kind", "web")
                .put("category", "GitHub")
                .put("iconUrl", "https://www.google.com/s2/favicons?domain=github.com&sz=128")
        )
        featuredItems.put(
            JSONObject()
                .put("id", "http://localhost:8086/rom_studio_3d.html")
                .put("workspaceId", "emulators")
                .put("workspaceName", "Emulators")
                .put("name", "3D ROM Studio")
                .put("path", "http://localhost:8086/rom_studio_3d.html")
                .put("kind", "web")
                .put("category", "ROM Studio")
                .put("iconUrl", JSONObject.NULL)
        )
        val extraStudios = listOf(
            Triple("studio", "3D & Studios", Pair("Ollama Studio", "https://github.com/Chammin00/ollama-studio")),
            Triple("studio", "3D & Studios", Pair("Engine Forge", "https://github.com/Chammin00/game-library")),
            Triple("studio", "3D & Studios", Pair("FoldScape / FoldDeck", "https://github.com/Chammin00")),
            Triple("ai", "AI & Agents", Pair("AI Defense Firewall", "https://github.com/Chammin00/ai-defense-firewall")),
            Triple("ai", "AI & Agents", Pair("Agent 365 Copilot", "https://github.com/Chammin00/agent-365")),
            Triple("creator", "Media & Life", Pair("Crunchyroll", "action://media-crunchyroll")),
            Triple("creator", "Media & Life", Pair("DIRECTV", "action://media-directv")),
            Triple("creator", "Media & Life", Pair("Netflix", "action://media-netflix")),
            Triple("creator", "Media & Life", Pair("Amazon Prime", "action://media-amazon")),
            Triple("creator", "Media & Life", Pair("YouTube Studio", "https://studio.youtube.com")),
            Triple("creator", "Media & Life", Pair("Nest Doorbell", "action://nest-camera")),
            Triple("creator", "Media & Life", Pair("Blink Camera", "action://blink-camera"))
        )
        for ((wsId, wsName, pair) in extraStudios) {
            val (name, target) = pair
            featuredItems.put(
                JSONObject()
                    .put("id", target)
                    .put("workspaceId", wsId)
                    .put("workspaceName", wsName)
                    .put("name", name)
                    .put("path", target)
                    .put("kind", if (target.startsWith("http")) "web" else "app")
                    .put("category", wsName)
                    .put("iconUrl", JSONObject.NULL)
            )
        }

        sendToUi("startMenuApps", startMenuApps)
        sendToUi("desktopItems", desktopItems)
        sendToUi("featuredItems", featuredItems)
        sendToUi("quickFolders", JSONArray())
        sendToUi("openWindows", JSONArray())
    }

    private fun cacheAppIcon(pkg: String, drawable: Drawable): String? {
        return try {
            val safeName = pkg.replace(Regex("[^a-zA-Z0-9._-]"), "_") + ".png"
            val outFile = File(iconsDir, safeName)
            if (!outFile.exists()) {
                val bitmap = drawableToBitmap(drawable, 96)
                FileOutputStream(outFile).use { fos ->
                    bitmap.compress(Bitmap.CompressFormat.PNG, 100, fos)
                }
            }
            "https://appassets.androidplatform.net/icons/$safeName"
        } catch (_: Exception) {
            null
        }
    }

    private fun drawableToBitmap(drawable: Drawable, sizePx: Int): Bitmap {
        if (drawable is BitmapDrawable && drawable.bitmap != null) {
            return Bitmap.createScaledBitmap(drawable.bitmap, sizePx, sizePx, true)
        }
        val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        drawable.setBounds(0, 0, sizePx, sizePx)
        drawable.draw(canvas)
        return bitmap
    }

    private fun resolveNativeAndroidApp(rawPath: String): Intent? {
        val lower = rawPath.lowercase(Locale.US)
        val candidates: List<String> = when {
            lower.startsWith("steam://") || lower.contains("steampowered.com") ->
                listOf("com.valvesoftware.android.steam.community", "com.valvesoftware.steamlink")
            lower.startsWith("ms-xbox") || lower.startsWith("xbox://") || lower.contains("xbox.com") ->
                listOf("com.microsoft.xboxone.smartglass", "com.gamepass")
            lower.contains("mail.google.com") -> listOf("com.google.android.gm")
            lower.contains("drive.google.com") -> listOf("com.google.android.apps.docs")
            lower.contains("docs.google.com") -> listOf("com.google.android.apps.docs.editors.docs")
            lower.contains("sheets.google.com") -> listOf("com.google.android.apps.docs.editors.sheets")
            lower.contains("slides.google.com") -> listOf("com.google.android.apps.docs.editors.slides")
            lower.contains("calendar.google.com") -> listOf("com.google.android.calendar")
            lower.contains("gemini.google.com") -> listOf("com.google.android.apps.bard")
            lower.contains("perplexity.ai") -> listOf("ai.perplexity.app.android")
            lower.contains("github.com") -> listOf("com.github.android")
            lower.contains("tv.youtube.com") -> listOf("com.google.android.apps.youtube.unplugged")
            lower.contains("youtube.com") || lower.contains("youtu.be") -> listOf("com.google.android.youtube")
            lower.contains("netflix.com") -> listOf("com.netflix.mediaclient")
            lower.contains("hulu.com") -> listOf("com.hulu.plus")
            lower.contains("crunchyroll.com") -> listOf("com.crunchyroll.crunchyroid")
            lower.contains("spotify.com") -> listOf("com.spotify.music")
            lower.contains("discord.com") -> listOf("com.discord")
            lower.contains("home.google.com") -> listOf("com.google.android.apps.chromecast.app")
            lower.contains("blink") -> listOf("com.immediasemi.android.blink")
            lower.contains("nest.com") -> listOf("com.nest.android", "com.google.android.apps.chromecast.app")
            lower.contains("mail.yahoo.com") -> listOf("com.yahoo.mobile.client.android.mail")
            lower.contains("twitch.tv") -> listOf("tv.twitch.android.app")
            lower.contains("primevideo.com") -> listOf("com.amazon.avod.thirdpartyclient")
            lower.contains("disneyplus.com") -> listOf("com.disney.disneyplus")
            lower.contains("max.com") -> listOf("com.wbd.stream")
            lower.contains("retroarch") -> listOf("com.retroarch.aarch64", "com.retroarch")
            lower.contains("dolphin") -> listOf("org.dolphinemu.dolphinemu")
            lower.contains("ppsspp") -> listOf("org.ppsspp.ppsspp")
            else -> emptyList()
        }
        for (pkg in candidates) {
            val launch = packageManager.getLaunchIntentForPackage(pkg)
            if (launch != null) return launch
        }
        return null
    }

    private fun launchTarget(path: String, launchSize: String = "full") {
        try {
            val intent: Intent? = if (path.startsWith("android-app://")) {
                val pkg = path.removePrefix("android-app://")
                packageManager.getLaunchIntentForPackage(pkg)
            } else {
                resolveNativeAndroidApp(path)
                    ?: if (path.startsWith("http://") || path.startsWith("https://")) {
                        Intent(Intent.ACTION_VIEW, Uri.parse(path))
                    } else if (path.contains(".") && !path.contains("\\") && !path.contains("/")) {
                        packageManager.getLaunchIntentForPackage(path)
                    } else {
                        null
                    }
            }
            if (intent == null) return

            if (launchSize == "half" || launchSize == "third" || launchSize == "float") {
                val dm = resources.displayMetrics
                val sw = dm.widthPixels
                val sh = dm.heightPixels
                val bounds = when (launchSize) {
                    "half" -> Rect(sw / 2, 0, sw, sh)
                    "third" -> Rect((sw * 2) / 3, 0, sw, sh)
                    else -> {
                        val w = (sw * 0.72f).roundToInt()
                        val h = (sh * 0.56f).roundToInt()
                        val l = (sw - w) / 2
                        val t = (sh - h) / 2
                        Rect(l, t, l + w, t + h)
                    }
                }
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)
                try {
                    val opts = ActivityOptions.makeBasic()
                    opts.launchBounds = bounds
                    startActivity(intent, opts.toBundle())
                    return
                } catch (_: Exception) {
                    // Fall through to standard launch
                }
            }

            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(intent)
        } catch (e: Exception) {
            sendToUi("error", JSONObject().put("message", e.message ?: "Could not launch app"))
        }
    }

    private fun toggleTorch() {
        try {
            val camMgr = getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameraId = camMgr.cameraIdList.firstOrNull { id ->
                val chars = camMgr.getCameraCharacteristics(id)
                val hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                val facing = chars.get(CameraCharacteristics.LENS_FACING)
                hasFlash && facing == CameraCharacteristics.LENS_FACING_BACK
            } ?: camMgr.cameraIdList.firstOrNull()

            if (cameraId != null) {
                torchEnabled = !torchEnabled
                camMgr.setTorchMode(cameraId, torchEnabled)
                pushTelemetry()
            }
        } catch (e: Exception) {
            torchEnabled = false
            sendToUi("error", JSONObject().put("message", e.message ?: "Flashlight unavailable"))
        }
    }

    private fun cycleRinger(audio: AudioManager) {
        try {
            val next = when (audio.ringerMode) {
                AudioManager.RINGER_MODE_NORMAL -> AudioManager.RINGER_MODE_VIBRATE
                AudioManager.RINGER_MODE_VIBRATE -> AudioManager.RINGER_MODE_SILENT
                else -> AudioManager.RINGER_MODE_NORMAL
            }
            audio.ringerMode = next
        } catch (_: SecurityException) {
            try {
                audio.ringerMode = if (audio.ringerMode == AudioManager.RINGER_MODE_NORMAL) {
                    AudioManager.RINGER_MODE_VIBRATE
                } else {
                    AudioManager.RINGER_MODE_NORMAL
                }
            } catch (_: Exception) {
                startActivity(Intent(Settings.ACTION_SOUND_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
        }
        pushTelemetry()
    }

    private fun toggleKeepAwake() {
        keepAwakeEnabled = !keepAwakeEnabled
        if (keepAwakeEnabled) {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        pushTelemetry()
    }

    private fun setWindowBrightness(percent: Int) {
        brightnessPercent = percent.coerceIn(5, 100)
        val lp = window.attributes
        lp.screenBrightness = (brightnessPercent / 100f).coerceIn(0.05f, 1.0f)
        window.attributes = lp
        pushTelemetry()
    }

    private fun handleSystemAction(action: String, value: Int? = null, extra: String? = null) {
        val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        when (action) {
            "magic-remote" -> {
                startActivity(Intent(this, RemoteActivity::class.java))
            }
            "bt-mouse" -> {
                startActivity(
                    Intent(this, RemoteActivity::class.java)
                        .putExtra("target", "bt")
                        .putExtra("tab", "pad")
                )
            }
            "bt-wheel" -> {
                startActivity(
                    Intent(this, RemoteActivity::class.java)
                        .putExtra("target", "bt")
                        .putExtra("tab", "wheel")
                )
            }
            "request-screenshot-perm" -> {
                val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    Manifest.permission.READ_MEDIA_IMAGES
                } else {
                    Manifest.permission.READ_EXTERNAL_STORAGE
                }
                commsPermissionLauncher.launch(arrayOf(perm))
            }
            "camera-burst-10" -> {
                startActivity(
                    Intent(this, BurstCameraActivity::class.java)
                        .putExtra("burst_count", (value ?: 10).coerceIn(1, 30))
                )
            }
            "google-search" -> {
                val q = extra?.trim().orEmpty()
                if (q.isNotEmpty()) {
                    val url = "https://www.google.com/search?q=${Uri.encode(q)}"
                    launchTarget(url)
                } else {
                    val googleApp = packageManager.getLaunchIntentForPackage("com.google.android.googlequicksearchbox")
                    if (googleApp != null) {
                        startActivity(googleApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } else {
                        launchTarget("https://www.google.com")
                    }
                }
            }
            "gemini" -> {
                val geminiApp = packageManager.getLaunchIntentForPackage("com.google.android.apps.bard")
                if (geminiApp != null) {
                    startActivity(geminiApp.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else {
                    launchTarget("https://gemini.google.com")
                }
            }
            "nest-camera" -> {
                val googleHomePkg = when {
                    packageManager.getLaunchIntentForPackage("com.google.android.apps.chromecast.app") != null ->
                        "com.google.android.apps.chromecast.app"
                    packageManager.getLaunchIntentForPackage("com.nest.android") != null ->
                        "com.nest.android"
                    else -> null
                }
                if (googleHomePkg != null) {
                    launchAppInMiniPopup(googleHomePkg, "https://home.google.com/cameras")
                } else {
                    showMiniCamera("Google Nest Doorbell", "https://home.google.com/cameras")
                }
            }
            "blink-camera" -> {
                val customUrl = extra?.trim().orEmpty()
                if (customUrl.startsWith("http://") || customUrl.startsWith("https://")) {
                    showMiniCamera("Blink Camera", customUrl)
                } else {
                    launchAppInMiniPopup("com.immediasemi.android.blink", "https://www.amazon.com/blink")
                }
            }
            "mini-camera-url" -> {
                val url = extra?.trim().orEmpty()
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    showMiniCamera("Live Camera", url)
                }
            }
            "close-mini-camera" -> closeMiniCamera()
            "google-home" -> {
                val googleHome = packageManager.getLaunchIntentForPackage("com.google.android.apps.chromecast.app")
                if (googleHome != null) {
                    startActivity(googleHome.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else {
                    launchTarget("https://home.google.com")
                }
            }
            "voice-assistant" -> {
                try {
                    startActivity(Intent(Intent.ACTION_VOICE_COMMAND).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    try {
                        startActivity(Intent(Intent.ACTION_ASSIST).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) {
                        launchTarget("https://gemini.google.com")
                    }
                }
            }
            "share-text" -> {
                val text = extra?.trim().orEmpty()
                if (text.isNotEmpty()) {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, text)
                    }
                    startActivity(Intent.createChooser(shareIntent, "Share from Cham GUI").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "quick-timer" -> {
                val mins = (value ?: 5).coerceIn(1, 240)
                val timerIntent = Intent(AlarmClock.ACTION_SET_TIMER).apply {
                    putExtra(AlarmClock.EXTRA_LENGTH, mins * 60)
                    putExtra(AlarmClock.EXTRA_MESSAGE, "Cham GUI Timer")
                    putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try {
                    startActivity(timerIntent)
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Clock app unavailable"))
                }
            }
            "alarms" -> {
                try {
                    startActivity(Intent(AlarmClock.ACTION_SHOW_ALARMS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Clock app unavailable"))
                }
            }
            "hotspot-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "nfc-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_NFC_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "battery-settings" -> {
                try {
                    startActivity(Intent(Intent.ACTION_POWER_USAGE_SUMMARY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "samsung-interpreter" -> launchFirstAvailable(
                listOf("com.samsung.android.app.interpreter"),
                Intent(Settings.ACTION_SETTINGS)
            )
            "samsung-dex" -> launchFirstAvailable(
                listOf("com.sec.android.desktopmode.uiservice", "com.sec.android.app.dexonpc"),
                Intent(Settings.ACTION_CAST_SETTINGS)
            )
            "samsung-link-windows" -> launchFirstAvailable(
                listOf("com.microsoft.appmanager", "com.samsung.android.mdx"),
                Intent(Settings.ACTION_SETTINGS)
            )
            "samsung-smart-view" -> {
                try {
                    startActivity(Intent(Settings.ACTION_CAST_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_DISPLAY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "samsung-labs" -> launchFirstAvailable(
                listOf("com.samsung.android.goodlock", "com.samsung.android.multistar"),
                Intent(Settings.ACTION_SETTINGS)
            )
            "samsung-routines" -> launchFirstAvailable(
                listOf("com.samsung.android.app.routines"),
                Intent(Settings.ACTION_SETTINGS)
            )
            "samsung-dolby" -> launchFirstAvailable(
                listOf("com.sec.android.app.soundalive"),
                Intent(Settings.ACTION_SOUND_SETTINGS)
            )
            "samsung-secure-folder" -> launchFirstAvailable(
                listOf("com.samsung.knox.securefolder"),
                Intent(Settings.ACTION_SECURITY_SETTINGS)
            )
            "samsung-battery-protect" -> launchFirstAvailable(
                listOf("com.samsung.android.lool"),
                Intent(Intent.ACTION_POWER_USAGE_SUMMARY)
            )
            "roomba-cleanup" -> {
                // Clear cached icon thumbnails older than session & open Samsung Device Care optimizer
                try {
                    iconsDir.listFiles()?.forEach { f ->
                        if (System.currentTimeMillis() - f.lastModified() > 7L * 24 * 60 * 60 * 1000) {
                            f.delete()
                        }
                    }
                } catch (_: Exception) {
                    // ignore
                }
                launchFirstAvailable(
                    listOf("com.samsung.android.lool"),
                    Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS)
                )
            }
            "media-crunchyroll" -> launchFirstAvailable(
                listOf("com.crunchyroll.crunchyroid"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.crunchyroll.com"))
            )
            "media-directv" -> launchFirstAvailable(
                listOf("com.att.tv", "com.directv.dvrscheduler", "com.directv.navigator"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://stream.directv.com"))
            )
            "media-netflix" -> launchFirstAvailable(
                listOf("com.netflix.mediaclient"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.netflix.com"))
            )
            "media-amazon" -> launchFirstAvailable(
                listOf("com.amazon.avod.thirdpartyclient", "com.amazon.mShop.android.shopping"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.primevideo.com"))
            )
            "media-yttv" -> launchFirstAvailable(
                listOf("com.google.android.apps.youtube.unplugged"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://tv.youtube.com"))
            )
            "music-ytmusic" -> launchFirstAvailable(
                listOf("com.google.android.apps.youtube.music"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://music.youtube.com"))
            )
            "music-spotify" -> launchFirstAvailable(
                listOf("com.spotify.music"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://open.spotify.com"))
            )
            "music-soundcloud" -> launchFirstAvailable(
                listOf("com.soundcloud.android"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://soundcloud.com"))
            )
            "my-youtube" -> launchFirstAvailable(
                listOf("com.google.android.youtube"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/@chaseham00"))
            )
            "media-twitch" -> launchFirstAvailable(
                listOf("tv.twitch.android.app"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.twitch.tv"))
            )
            "yt-studio" -> launchTarget("https://studio.youtube.com")
            "my-github" -> launchTarget("https://github.com/Chammin00")
            "rom-studio" -> {
                val url = extra?.trim().orEmpty().ifEmpty { "http://localhost:8086/rom_studio_3d.html" }
                launchTarget(url)
            }
            "calculator" -> launchFirstAvailable(
                listOf("com.sec.android.app.popupcalculator", "com.google.android.calculator"),
                Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CALCULATOR)
            )
            "calendar" -> launchFirstAvailable(
                listOf("com.samsung.android.calendar", "com.google.android.calendar"),
                Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CALENDAR)
            )
            "voice-recorder" -> launchFirstAvailable(
                listOf("com.sec.android.app.voicenote", "com.google.android.apps.recorder"),
                Intent(MediaStore.Audio.Media.RECORD_SOUND_ACTION)
            )
            "xbox-app" -> launchFirstAvailable(
                listOf("com.microsoft.xboxone.smartglass", "com.microsoft.xboxone.smartglass.beta"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.xbox.com"))
            )
            "xbox-cloud" -> launchFirstAvailable(
                listOf("com.gamepass", "com.gamepass.beta"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.xbox.com/play"))
            )
            "take-screenshot" -> {
                val ok = ChamGestureAccessibilityService.takeSystemScreenshot()
                if (ok) {
                    sendToUi("automationEvent", JSONObject().put("message", "Screenshot captured!"))
                } else {
                    sendToUi("automationEvent", JSONObject().put("message", "Enable 'Cham GUI Motion Screenshot' in Accessibility Settings once"))
                    try {
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) { }
                }
            }
            "accessibility-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) { }
            }
            "xbox-power-on" -> {
                val parts = (extra ?: "").split("|")
                val liveId = parts.getOrNull(0)?.trim().orEmpty()
                val ip = parts.getOrNull(1)?.trim().orEmpty().ifEmpty { "255.255.255.255" }
                if (liveId.isBlank()) {
                    sendToUi("automationEvent", JSONObject().put("message", "Enter your Xbox Live Device ID in Xbox Hub first"))
                } else {
                    sendXboxPowerOnPacket(ip, liveId)
                }
            }
            "xbox-game-gui" -> launchTarget("https://github.com/Chammin00/game-library")
            "antigravity" -> {
                val mainIntent = Intent(Intent.ACTION_MAIN, null).addCategory(Intent.CATEGORY_LAUNCHER)
                val matchPkg = packageManager.queryIntentActivities(mainIntent, 0)
                    .firstOrNull { ri ->
                        val lbl = ri.loadLabel(packageManager)?.toString()?.lowercase().orEmpty()
                        val pkg = ri.activityInfo.packageName.lowercase()
                        lbl.contains("antigravity") || pkg.contains("antigravity")
                    }?.activityInfo?.packageName
                if (matchPkg != null) {
                    launchTarget("android-app://$matchPkg")
                } else {
                    launchFirstAvailable(
                        listOf("com.google.android.apps.antigravity", "com.google.antigravity"),
                        Intent(Intent.ACTION_VIEW, Uri.parse("https://antigravity.google"))
                    )
                }
            }
            "contacts", "google-contacts" -> launchFirstAvailable(
                listOf("com.google.android.contacts", "com.samsung.android.app.contacts"),
                Intent(Intent.ACTION_VIEW, ContactsContract.Contacts.CONTENT_URI)
            )
            "google-gmail" -> launchFirstAvailable(
                listOf("com.google.android.gm"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://mail.google.com"))
            )
            "google-drive" -> launchFirstAvailable(
                listOf("com.google.android.apps.docs"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://drive.google.com"))
            )
            "google-docs" -> launchFirstAvailable(
                listOf("com.google.android.apps.docs.editors.docs"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://docs.google.com"))
            )
            "google-sheets" -> launchFirstAvailable(
                listOf("com.google.android.apps.docs.editors.sheets"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://sheets.google.com"))
            )
            "google-slides" -> launchFirstAvailable(
                listOf("com.google.android.apps.docs.editors.slides"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://slides.google.com"))
            )
            "google-calendar" -> launchFirstAvailable(
                listOf("com.google.android.calendar", "com.samsung.android.calendar"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://calendar.google.com"))
            )
            "google-maps" -> launchFirstAvailable(
                listOf("com.google.android.apps.maps"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://maps.google.com"))
            )
            "google-photos" -> launchFirstAvailable(
                listOf("com.google.android.apps.photos"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://photos.google.com"))
            )
            "google-keep" -> launchFirstAvailable(
                listOf("com.google.android.keep"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://keep.google.com"))
            )
            "google-meet" -> launchFirstAvailable(
                listOf("com.google.android.apps.tachyon", "com.google.android.apps.meetings"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://meet.google.com"))
            )
            "google-chrome" -> launchFirstAvailable(
                listOf("com.android.chrome"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com"))
            )
            "google-play" -> launchFirstAvailable(
                listOf("com.android.vending"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com"))
            )
            "google-youtube" -> launchFirstAvailable(
                listOf("com.google.android.youtube"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/@chaseham00"))
            )
            "google-messages" -> launchFirstAvailable(
                listOf("com.google.android.apps.messaging", "com.samsung.android.messaging"),
                Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MESSAGING)
            )
            "google-voice" -> launchFirstAvailable(
                listOf("com.google.android.apps.googlevoice"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://voice.google.com"))
            )
            "google-translate" -> launchFirstAvailable(
                listOf("com.google.android.apps.translate"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://translate.google.com"))
            )
            "google-news" -> launchFirstAvailable(
                listOf("com.google.android.apps.magazines"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://news.google.com"))
            )
            "google-notebooklm" -> launchTarget("https://notebooklm.google.com")
            "google-aistudio" -> launchTarget("https://aistudio.google.com")
            "google-gemini" -> launchFirstAvailable(
                listOf("com.google.android.apps.bard"),
                Intent(Intent.ACTION_VIEW, Uri.parse("https://gemini.google.com"))
            )
            "request-comms-perms" -> {
                val perms = mutableListOf(
                    Manifest.permission.READ_CALL_LOG,
                    Manifest.permission.READ_SMS,
                    Manifest.permission.READ_CONTACTS,
                    Manifest.permission.CAMERA,
                    Manifest.permission.ACCESS_FINE_LOCATION
                )
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    perms.add(Manifest.permission.BLUETOOTH_CONNECT)
                }
                commsPermissionLauncher.launch(perms.toTypedArray())
            }
            "dial-number" -> {
                val num = extra?.trim().orEmpty()
                val intent = if (num.isNotEmpty()) {
                    Intent(Intent.ACTION_DIAL, Uri.parse("tel:${Uri.encode(num)}"))
                } else {
                    Intent(Intent.ACTION_DIAL)
                }
                startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            "sms-number" -> {
                val raw = extra?.trim().orEmpty()
                val parts = raw.split("|", limit = 2)
                val num = parts.getOrNull(0)?.trim().orEmpty()
                val body = parts.getOrNull(1)?.trim().orEmpty()
                val intent = if (num.isNotEmpty()) {
                    Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:${Uri.encode(num)}")).apply {
                        if (body.isNotEmpty()) putExtra("sms_body", body)
                    }
                } else {
                    Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MESSAGING)
                }
                startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            "notification-access" -> {
                try {
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "dismiss-notification" -> {
                val key = extra?.trim().orEmpty()
                if (key.isNotEmpty()) {
                    ChamNotificationListener.dismissByKey(key)
                    mainHandler.postDelayed({ pushNotifications() }, 250L)
                }
            }
            "clear-notifications" -> {
                ChamNotificationListener.clearAll()
                mainHandler.postDelayed({ pushNotifications() }, 250L)
            }
            "launch-floating" -> {
                val pkg = extra?.removePrefix("android-app://")?.trim().orEmpty()
                if (pkg.isNotEmpty()) {
                    launchAppInMiniPopup(pkg, "https://www.google.com")
                }
            }
            "app-pair" -> {
                val parts = extra?.split("|")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
                if (parts.isNotEmpty()) {
                    val first = parts[0]
                    val second = parts.getOrNull(1)
                    if (first.startsWith("http")) {
                        launchTarget(first)
                    } else {
                        val i1 = packageManager.getLaunchIntentForPackage(first)
                        if (i1 != null) startActivity(i1.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    }
                    if (!second.isNullOrEmpty()) {
                        mainHandler.postDelayed({
                            try {
                                val i2 = if (second.startsWith("http")) {
                                    Intent(Intent.ACTION_VIEW, Uri.parse(second))
                                } else {
                                    packageManager.getLaunchIntentForPackage(second)
                                }
                                if (i2 != null) {
                                    i2.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)
                                    startActivity(i2)
                                }
                            } catch (_: Exception) {
                                // Fallback ignore
                            }
                        }, 350L)
                    }
                }
            }
            "song-search" -> {
                try {
                    val intent = Intent("com.google.android.googlequicksearchbox.MUSIC_SEARCH")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(intent)
                } catch (_: Exception) {
                    try {
                        startActivity(Intent(Intent.ACTION_VOICE_COMMAND).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) {
                        launchTarget("https://www.google.com/search?q=hum+to+search")
                    }
                }
            }
            "screen-record" -> {
                launchFirstAvailable(
                    listOf("com.samsung.android.app.smartcapture", "com.sec.android.app.screenrecorder"),
                    Intent(Settings.ACTION_DISPLAY_SETTINGS)
                )
            }
            "dnd-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_SOUND_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "clipboard-sync" -> pushClipboard()
            "voice-memo" -> {
                try {
                    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak note for Cham Desk Pad...")
                    }
                    voiceMemoLauncher.launch(intent)
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Voice recognizer unavailable"))
                }
            }
            "restore-normal" -> {
                keepAwakeEnabled = false
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                setWindowBrightness(70)
                try {
                    audio.ringerMode = AudioManager.RINGER_MODE_NORMAL
                } catch (_: Exception) {
                    // ignore
                }
                pushTelemetry()
            }
            "game-mode" -> {
                keepAwakeEnabled = true
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                setWindowBrightness(90)
                try {
                    audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE
                } catch (_: Exception) {
                    // Ignore if blocked by DND policy.
                }
                pushTelemetry()
            }
            "app-info" -> {
                val pkg = extra?.removePrefix("android-app://")?.trim().orEmpty()
                if (pkg.isNotEmpty()) {
                    val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                        data = Uri.parse("package:$pkg")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(intent)
                }
            }
            "uninstall-app" -> {
                val pkg = extra?.removePrefix("android-app://")?.trim().orEmpty()
                if (pkg.isNotEmpty()) {
                    val intent = Intent(Intent.ACTION_DELETE).apply {
                        data = Uri.parse("package:$pkg")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(intent)
                }
            }
            "volume-up" -> audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
            "volume-down" -> audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
            "volume-mute" -> audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_TOGGLE_MUTE, AudioManager.FLAG_SHOW_UI)
            "media-play-pause" -> dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
            "media-prev" -> dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
            "media-next" -> dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_NEXT)
            "toggle-torch" -> toggleTorch()
            "cycle-ringer" -> cycleRinger(audio)
            "toggle-awake" -> toggleKeepAwake()
            "set-brightness" -> if (value != null) setWindowBrightness(value)
            "set-volume" -> if (value != null) {
                val maxVol = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
                val target = ((value.coerceIn(0, 100) / 100.0) * maxVol).roundToInt()
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
                pushTelemetry()
            }
            "settings" -> startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "wifi-settings" -> {
                try {
                    startActivity(Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_WIFI_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "bt-settings" -> startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "display-settings" -> startActivity(Intent(Settings.ACTION_DISPLAY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "sound-settings" -> startActivity(Intent(Settings.ACTION_SOUND_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "camera", "camera-photo" -> {
                try {
                    startActivity(Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Camera app unavailable"))
                }
            }
            "camera-video" -> {
                try {
                    startActivity(Intent(MediaStore.INTENT_ACTION_VIDEO_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Video camera unavailable"))
                }
            }
            "camera-selfie" -> {
                try {
                    val intent = Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).apply {
                        putExtra("android.intent.extras.CAMERA_FACING", 1)
                        putExtra("android.intent.extras.LENS_FACING_FRONT", 1)
                        putExtra("android.intent.extra.USE_FRONT_CAMERA", true)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(intent)
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Front camera unavailable"))
                }
            }
            "camera-lens" -> launchFirstAvailable(
                listOf("com.google.ar.lens", "com.google.android.googlequicksearchbox"),
                Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
            )
            "camera-raw" -> launchFirstAvailable(
                listOf("com.samsung.android.app.galaxyraw", "com.sec.android.app.camera"),
                Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)
            )
            "phone" -> startActivity(Intent(Intent.ACTION_DIAL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "messages" -> {
                val msgIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MESSAGING).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(msgIntent)
            }
            "gallery" -> {
                val galIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_GALLERY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                try {
                    startActivity(galIntent)
                } catch (_: Exception) {
                    startActivity(Intent(Intent.ACTION_VIEW).setType("image/*").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "explorer" -> startActivity(Intent(Intent.ACTION_VIEW).setType("resource/folder").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "browser" -> launchTarget("https://www.google.com")
        }
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).roundToInt()

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun showMiniCamera(title: String, url: String) {
        if (miniCamCard == null) {
            val cardBg = GradientDrawable().apply {
                setColor(0xF514171D.toInt())
                cornerRadius = dp(16).toFloat()
                setStroke(dp(1), 0xFFC9A45C.toInt())
            }

            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = cardBg
                elevation = dp(16).toFloat()
                clipToOutline = true
            }

            val header = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setBackgroundColor(0xFF1C2028.toInt())
                setPadding(dp(12), dp(8), dp(8), dp(8))
            }

            val titleTv = TextView(this).apply {
                text = title
                setTextColor(0xFFF2EFE9.toInt())
                textSize = 13f
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            miniCamTitleView = titleTv

            fun makeHeaderBtn(label: String, onClick: () -> Unit): TextView = TextView(this).apply {
                text = label
                setTextColor(0xFFE0BF7A.toInt())
                textSize = 13f
                setPadding(dp(10), dp(4), dp(10), dp(4))
                setOnClickListener { onClick() }
            }

            val resizeBtn = makeHeaderBtn("⤢") {
                miniCamExpanded = !miniCamExpanded
                val lp = card.layoutParams as FrameLayout.LayoutParams
                if (miniCamExpanded) {
                    lp.width = (resources.displayMetrics.widthPixels * 0.92f).roundToInt()
                    lp.height = (resources.displayMetrics.heightPixels * 0.62f).roundToInt()
                } else {
                    lp.width = dp(340).coerceAtMost((resources.displayMetrics.widthPixels * 0.88f).roundToInt())
                    lp.height = dp(250)
                }
                card.layoutParams = lp
            }

            val closeBtn = makeHeaderBtn("✕") { closeMiniCamera() }

            header.addView(titleTv)
            header.addView(resizeBtn)
            header.addView(closeBtn)

            // Drag header to reposition mini camera anywhere on screen
            var downRawX = 0f
            var downRawY = 0f
            var startX = 0f
            var startY = 0f
            header.setOnTouchListener { _, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        downRawX = event.rawX
                        downRawY = event.rawY
                        startX = card.translationX
                        startY = card.translationY
                        true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        card.translationX = startX + (event.rawX - downRawX)
                        card.translationY = startY + (event.rawY - downRawY)
                        true
                    }
                    else -> false
                }
            }

            val camWv = WebView(this).apply {
                setBackgroundColor(0xFF0E1014.toInt())
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.useWideViewPort = true
                settings.loadWithOverviewMode = true
                val cm = CookieManager.getInstance()
                cm.setAcceptCookie(true)
                cm.setAcceptThirdPartyCookies(this, true)
                webViewClient = WebViewClient()
                webChromeClient = object : WebChromeClient() {
                    override fun onPermissionRequest(request: PermissionRequest?) {
                        request?.grant(request.resources)
                    }
                }
            }
            miniCamWebView = camWv

            card.addView(header, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
            card.addView(camWv, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))

            val widthPx = dp(340).coerceAtMost((resources.displayMetrics.widthPixels * 0.88f).roundToInt())
            val lp = FrameLayout.LayoutParams(widthPx, dp(250)).apply {
                gravity = Gravity.TOP or Gravity.END
                topMargin = dp(64)
                marginEnd = dp(14)
            }
            rootContainer.addView(card, lp)
            miniCamCard = card
        }

        miniCamTitleView?.text = title
        miniCamCard?.visibility = View.VISIBLE
        miniCamWebView?.loadUrl(url)
    }

    private fun closeMiniCamera() {
        miniCamWebView?.loadUrl("about:blank")
        miniCamCard?.visibility = View.GONE
    }

    private fun launchAppInMiniPopup(pkg: String, fallbackUrl: String) {
        val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
        if (launchIntent == null) {
            showMiniCamera("Blink Camera", fallbackUrl)
            return
        }
        try {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)
            val dm = resources.displayMetrics
            val w = (dm.widthPixels * 0.62f).roundToInt()
            val h = (dm.heightPixels * 0.45f).roundToInt()
            val left = (dm.widthPixels - w) / 2
            val top = (dm.heightPixels - h) / 2
            val opts = ActivityOptions.makeBasic()
            opts.launchBounds = Rect(left, top, left + w, top + h)
            startActivity(launchIntent, opts.toBundle())
        } catch (_: Exception) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(launchIntent)
        }
    }

    private fun launchFirstAvailable(packages: List<String>, fallbackIntent: Intent) {
        for (pkg in packages) {
            val intent = packageManager.getLaunchIntentForPackage(pkg)
            if (intent != null) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                return
            }
        }
        try {
            fallbackIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(fallbackIntent)
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }

    private fun dispatchMediaKey(audio: AudioManager, keyCode: Int) {
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
    }

    private fun switchToSamsungHome() {
        try {
            val oneUi = packageManager.getLaunchIntentForPackage("com.sec.android.app.launcher")
            if (oneUi != null) {
                startActivity(oneUi.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return
            }
            startActivity(Intent(Settings.ACTION_HOME_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {
            moveTaskToBack(true)
        }
    }

    private fun sendXboxPowerOnPacket(targetIp: String, rawLiveId: String) {
        val cleanId = rawLiveId.trim().uppercase(Locale.US)
        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val idBytes = cleanId.toByteArray(Charsets.US_ASCII)
                val payload = ByteArray(idBytes.size + 3)
                payload[0] = 0x00
                payload[1] = idBytes.size.toByte()
                System.arraycopy(idBytes, 0, payload, 2, idBytes.size)
                payload[payload.size - 1] = 0x00

                val packetBytes = ByteArray(6 + payload.size)
                packetBytes[0] = 0xDD.toByte()
                packetBytes[1] = 0x02
                packetBytes[2] = 0x00
                packetBytes[3] = payload.size.toByte()
                packetBytes[4] = 0x00
                packetBytes[5] = 0x00
                System.arraycopy(payload, 0, packetBytes, 6, payload.size)

                val addr = java.net.InetAddress.getByName(targetIp)
                java.net.DatagramSocket().use { socket ->
                    socket.broadcast = true
                    val pkt = java.net.DatagramPacket(packetBytes, packetBytes.size, addr, 5050)
                    repeat(3) {
                        socket.send(pkt)
                        Thread.sleep(150)
                    }
                }
                mainHandler.post {
                    sendToUi("automationEvent", JSONObject().put("message", "Xbox Series X Power-On sent ($targetIp)!"))
                }
            } catch (e: Exception) {
                mainHandler.post {
                    sendToUi("error", JSONObject().put("message", "Xbox Wake failed: ${e.message ?: "Check Wi-Fi"}"))
                }
            }
        }
    }

    private fun shareApprovedVideo(platform: String, caption: String) {
        try {
            if (caption.isNotBlank()) {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Cham Approved Caption", caption))
            }
            val pkg = when (platform) {
                "instagram" -> "com.instagram.android"
                "facebook" -> "com.facebook.katana"
                "threads" -> "com.instagram.barcelona"
                "youtube" -> "com.google.android.youtube"
                else -> null
            }
            val uri = lastSharedVideoUri
            if (uri != null) {
                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "video/*"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    if (caption.isNotBlank()) putExtra(Intent.EXTRA_TEXT, caption)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    if (pkg != null) setPackage(pkg)
                }
                try {
                    startActivity(sendIntent)
                    return
                } catch (_: Exception) {
                    sendIntent.setPackage(null)
                    startActivity(Intent.createChooser(sendIntent, "Share Approved Highlight"))
                    return
                }
            }
            if (pkg != null) {
                val launch = packageManager.getLaunchIntentForPackage(pkg)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launch)
                    return
                }
            }
            val fallbackUrl = when (platform) {
                "instagram" -> "https://www.instagram.com/"
                "facebook" -> "https://business.facebook.com/"
                "threads" -> "https://www.threads.net/"
                "youtube" -> "https://studio.youtube.com/"
                else -> "https://business.facebook.com/"
            }
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            sendToUi("error", JSONObject().put("message", e.message ?: "Could not open share target"))
        }
    }

    inner class ChamBridge {
        @JavascriptInterface
        fun postMessage(rawJson: String) {
            mainHandler.post {
                try {
                    val obj = JSONObject(rawJson)
                    when (obj.optString("type")) {
                        "ready" -> {
                            webReady = true
                            pushFullSnapshot()
                        }
                        "openPath" -> launchTarget(
                            obj.optString("path"),
                            obj.optString("launchSize", "full")
                        )
                        "shareApprovedVideo" -> shareApprovedVideo(
                            obj.optString("platform", "instagram"),
                            obj.optString("caption", "")
                        )
                        "systemAction" -> handleSystemAction(
                            obj.optString("action"),
                            if (obj.has("value")) obj.optInt("value") else null,
                            if (obj.has("extra")) obj.optString("extra") else null
                        )
                        "toggleWindows" -> switchToSamsungHome()
                        "setAutomations" -> {
                            shakeAction = obj.optString("shakeAction", "camera")
                            autoPopDoorbell = obj.optBoolean("autoPopDoorbell", true)
                            batteryCapAlert = obj.optBoolean("batteryCapAlert", true)
                            pocketSmartEnabled = obj.optBoolean("pocketSmartEnabled", true)
                            autoDropScreenshots = obj.optBoolean("autoDropScreenshots", true)
                            val url = obj.optString("pcBridgeUrl", "").trim()
                            if (url.isNotEmpty()) pcBridgeUrl = url
                        }
                        "refreshAll" -> pushFullSnapshot()
                        "exitApp" -> finish()
                    }
                } catch (_: Exception) {
                    // Ignore malformed message.
                }
            }
        }
    }
}
