package com.cham.gui

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.ActivityOptions
import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.SearchManager
import android.media.session.PlaybackState
import android.bluetooth.BluetoothDevice
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.database.ContentObserver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.Rect
import android.media.ExifInterface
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
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.provider.Telephony
import android.speech.RecognizerIntent
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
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
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.webkit.WebViewAssetLoader
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlin.math.roundToInt
import kotlin.math.sqrt

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var iconsDir: File
    private lateinit var chamGifsDir: File
    private lateinit var homePhotosDir: File
    private var pendingGifScanAll: Boolean = false
    private var safeTopDp: Int = 0
    private var safeBottomDp: Int = 0
    private var wolRelayServer: java.net.ServerSocket? = null
    @Volatile
    private var wolRelayRunning: Boolean = false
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
    private var pcBridgeToken: String = ""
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
    private var pendingVoiceTarget: String = "memo"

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
        val target = pendingVoiceTarget
        pendingVoiceTarget = "memo"
        if (result.resultCode == RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val text = matches?.firstOrNull()?.trim().orEmpty()
            if (text.isNotEmpty() && webReady) {
                when (target) {
                    "gemini" -> {
                        sendToUi("voicePrompt", JSONObject().put("target", "gemini").put("text", text))
                        launchGeminiWithPrompt(text)
                    }
                    "antigravity" -> {
                        sendToUi("voicePrompt", JSONObject().put("target", "antigravity").put("text", text))
                        dispatchAntigravityRequest(text)
                    }
                    else -> sendToUi("voiceMemo", JSONObject().put("text", text))
                }
            }
        }
    }

    private val vaultUnlockLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == RESULT_OK && webReady) {
            sendToUi("vaultUnlocked", JSONObject().put("unlocked", true))
        }
    }

    private val commsPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        lifecycleScope.launch(Dispatchers.IO) {
            pushRecentComms()
            pushCalendarEvents()
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult
        if (result.resultCode == RESULT_OK) {
            val clip = result.data?.clipData
            val dataUri = result.data?.data
            when {
                clip != null && clip.itemCount > 0 -> {
                    val uris = Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                    callback.onReceiveValue(uris)
                }
                dataUri != null -> callback.onReceiveValue(arrayOf(dataUri))
                else -> callback.onReceiveValue(null)
            }
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val pickChamGifsLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode != RESULT_OK) return@registerForActivityResult
        val uris = mutableListOf<Uri>()
        result.data?.clipData?.let { clip ->
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        }
        result.data?.data?.let { if (!uris.contains(it)) uris.add(it) }
        if (uris.isEmpty()) return@registerForActivityResult
        lifecycleScope.launch(Dispatchers.IO) {
            var imported = 0
            for (uri in uris) {
                if (importGifUri(uri, mirrorToGallery = true)) imported++
            }
            pushChamGifs()
            if (webReady) {
                sendToUi(
                    "automationEvent",
                    JSONObject().put(
                        "message",
                        if (imported > 0) "Added $imported GIF(s) to Cham GIFs folder" else "No GIFs imported"
                    )
                )
            }
        }
    }

    private val gifMediaPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            val scanAll = pendingGifScanAll
            lifecycleScope.launch(Dispatchers.IO) {
                scanDeviceGifs(includeAllFolders = scanAll)
            }
        } else if (webReady) {
            sendToUi("automationEvent", JSONObject().put("message", "Allow Photos access or use + Add GIFs to pick files directly"))
        }
    }

    private val pickHomePhotosLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode != RESULT_OK) return@registerForActivityResult
        val uris = mutableListOf<Uri>()
        result.data?.clipData?.let { clip ->
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        }
        result.data?.data?.let { if (!uris.contains(it)) uris.add(it) }
        if (uris.isEmpty()) return@registerForActivityResult
        lifecycleScope.launch(Dispatchers.IO) {
            var imported = 0
            for (uri in uris.take(24)) {
                if (importHomePhotoUri(uri)) imported++
            }
            pushHomePhotos()
            if (webReady) {
                sendToUi(
                    "automationEvent",
                    JSONObject().put(
                        "message",
                        if (imported > 0) "Added $imported photo(s) to Home Frame" else "No photos added"
                    )
                )
            }
        }
    }

    private val homePhotoPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            lifecycleScope.launch(Dispatchers.IO) {
                scanDeviceHomePhotos()
            }
        } else if (webReady) {
            sendToUi("automationEvent", JSONObject().put("message", "Allow Photos access or tap + Photos to pick directly"))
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
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        iconsDir = File(cacheDir, "app_icons").apply { mkdirs() }
        chamGifsDir = File(filesDir, "cham_gifs").apply { mkdirs() }
        homePhotosDir = File(filesDir, "home_photos").apply { mkdirs() }
        pcBridgeToken = getSharedPreferences("cham_security", Context.MODE_PRIVATE)
            .getString("pc_bridge_token", "")
            .orEmpty()
            .trim()
        val photoPrefs = getSharedPreferences("cham_home_photos", Context.MODE_PRIVATE)
        if (!photoPrefs.getBoolean("home_photos_exif_v2", false)) {
            homePhotosDir.listFiles()?.forEach { it.delete() }
            photoPrefs.edit().putBoolean("home_photos_exif_v2", true).apply()
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/icons/", WebViewAssetLoader.InternalStoragePathHandler(this, iconsDir))
            .addPathHandler("/cham-gifs/", WebViewAssetLoader.InternalStoragePathHandler(this, chamGifsDir))
            .addPathHandler("/home-photos/", WebViewAssetLoader.InternalStoragePathHandler(this, homePhotosDir))
            .build()

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(0xFF060913.toInt())
        }

        webView = WebView(this).apply {
            setBackgroundColor(0xFF060913.toInt())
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
            isFocusable = true
            isFocusableInTouchMode = true
            isClickable = true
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
                    WindowInsetsCompat.Type.displayCutout()
            )
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            safeTopDp = (bars.top / density).roundToInt().coerceIn(0, 80)
            safeBottomDp = (bars.bottom / density).roundToInt().coerceIn(0, 84)
            // Keep wallpaper 100% edge-to-edge behind system bars; only lift container for soft keyboard IME.
            view.setPadding(0, 0, 0, ime.bottom)
            if (webReady) pushSafeInsets()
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
        val initMetrics = resources.displayMetrics
        val initWidthDp = initMetrics.widthPixels / initMetrics.density
        currentPosture = if (initWidthDp < 520f) "cover" else "unfolded"
        handleIncomingChamIntent(intent)
        webView.loadUrl("https://appassets.androidplatform.net/assets/ui/index.html?mode=fold")
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val metrics = resources.displayMetrics
        val widthDp = metrics.widthPixels / metrics.density
        currentPosture = if (widthDp < 520f) "cover" else "unfolded"
        if (::rootContainer.isInitialized) {
            ViewCompat.requestApplyInsets(rootContainer)
        }
        if (webReady) {
            pushShellState()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra("cham_close_split", false)) {
            closeSplitAndReturnHome()
            return
        }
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
            pushKeyboardStatus()
            lifecycleScope.launch(Dispatchers.IO) {
                pushRecentComms()
                pushChamGifs()
                pushHomePhotos()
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
        pushSafeInsets()
        pushTelemetry()
        pushNotifications()
        pushClipboard()
        pushKeyboardStatus()
        sendToUi(
            "pcStatus",
            JSONObject()
                .put("online", JSONObject.NULL)
                .put("relayActive", wolRelayRunning)
        )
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
            pushCalendarEvents()
            pushChamGifs()
            pushHomePhotos()
            pushDeviceHealth()
            maybeAutoRefreshGooglePhotosAlbum()
        }
    }

    private fun pushCalendarEvents() {
        val hasCal = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.READ_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED

        val eventsArr = JSONArray()
        if (hasCal) {
            try {
                val nowMs = System.currentTimeMillis()
                val endMs = nowMs + 7L * 24L * 60L * 60L * 1000L
                val builder = CalendarContract.Instances.CONTENT_URI.buildUpon()
                android.content.ContentUris.appendId(builder, nowMs)
                android.content.ContentUris.appendId(builder, endMs)
                val projection = arrayOf(
                    CalendarContract.Instances.EVENT_ID,
                    CalendarContract.Instances.TITLE,
                    CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.ALL_DAY,
                    CalendarContract.Instances.CALENDAR_DISPLAY_NAME
                )
                contentResolver.query(
                    builder.build(),
                    projection,
                    null,
                    null,
                    "${CalendarContract.Instances.BEGIN} ASC"
                )?.use { c ->
                    val timeFmt = SimpleDateFormat("h:mm a", Locale.US)
                    val dayFmt = SimpleDateFormat("EEE, MMM d", Locale.US)
                    var count = 0
                    while (c.moveToNext() && count < 6) {
                        val id = c.getLong(0)
                        val title = c.getString(1)?.trim().orEmpty().ifEmpty { "Event" }
                        val beginMs = c.getLong(2)
                        val allDay = c.getInt(3) == 1
                        val calName = c.getString(4)?.trim().orEmpty()
                        eventsArr.put(
                            JSONObject()
                                .put("id", "cal-$id-$beginMs")
                                .put("title", title)
                                .put("startMs", beginMs)
                                .put("timeLabel", if (allDay) "All day" else timeFmt.format(Date(beginMs)))
                                .put("dayLabel", dayFmt.format(Date(beginMs)))
                                .put("calendarName", calName)
                        )
                        count++
                    }
                }
            } catch (_: Exception) {
                // Ignore provider errors
            }
        }

        val payload = JSONObject()
            .put("hasPermission", hasCal)
            .put("events", eventsArr)
        sendToUi("calendarEvents", payload)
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
            val safeName = pkg.replace(Regex("[^a-zA-Z0-9._-]"), "_") + "_144.png"
            val outFile = File(iconsDir, safeName)
            if (!outFile.exists()) {
                val bitmap = drawableToBitmap(drawable, 144)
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
                val tvRemotesIntent = packageManager.getLaunchIntentForPackage("com.cham.tvremotes")
                if (tvRemotesIntent != null) {
                    startActivity(tvRemotesIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else {
                    startActivity(Intent(this, RemoteActivity::class.java))
                }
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
            "copy-text" -> {
                val text = extra?.trim().orEmpty()
                if (text.isNotEmpty()) {
                    try {
                        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("Cham SuperHub", text))
                        sendToUi("automationEvent", JSONObject().put("message", "Copied to Z Fold 6 clipboard"))
                    } catch (_: Exception) { }
                }
            }
            "superhub-send-pc" -> {
                val text = extra?.trim().orEmpty()
                if (text.isNotEmpty()) {
                    try {
                        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("Cham SuperHub", text))
                    } catch (_: Exception) { }
                    dispatchAntigravityRequest("[SuperHub -> PC]\n$text")
                }
            }
            "run-health-check" -> {
                lifecycleScope.launch(Dispatchers.IO) {
                    pushDeviceHealth()
                    if (webReady) {
                        sendToUi("automationEvent", JSONObject().put("message", "Device Care 7-point health scan complete"))
                    }
                }
            }
            "run-auto-repair" -> {
                lifecycleScope.launch(Dispatchers.IO) {
                    runDeviceAutoRepair()
                }
            }
            "open-privacy-sensors" -> {
                try {
                    startActivity(Intent(Settings.ACTION_PRIVACY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "open-storage-cleaner" -> launchFirstAvailable(
                listOf("com.samsung.android.lool"),
                Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS)
            )
            "open-system-update" -> launchFirstAvailable(
                listOf("com.wssyncmldm", "com.sec.android.soagent"),
                Intent(Settings.ACTION_DEVICE_INFO_SETTINGS)
            )
            "silence-ringer" -> {
                try {
                    val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                    audio.ringerMode = AudioManager.RINGER_MODE_VIBRATE
                    pushTelemetry()
                    sendToUi("automationEvent", JSONObject().put("message", "Stealth Mode: Ringer set to Vibrate"))
                } catch (_: Exception) { }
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
            "accessibility-settings", "open-accessibility-details" -> {
                ChamGestureAccessibilityService.openAccessibilityDetails(this)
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
            "launch-emulator" -> {
                // extra format: "pkg1|pkg2|...::fallbackUrl"
                val raw = extra?.trim().orEmpty()
                val split = raw.split("::", limit = 2)
                val pkgs = split.getOrNull(0)?.split("|")?.map { it.trim() }?.filter { it.isNotEmpty() }.orEmpty()
                val fallback = split.getOrNull(1)?.trim().orEmpty().ifEmpty { "https://play.google.com/store/search?q=emulator&c=apps" }
                if (value == 1) {
                    keepAwakeEnabled = true
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    setWindowBrightness(90)
                    pushTelemetry()
                }
                val matchIntent = pkgs.firstNotNullOfOrNull { pkg ->
                    packageManager.getLaunchIntentForPackage(pkg)
                }
                if (matchIntent != null) {
                    startActivity(matchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else {
                    sendToUi("automationEvent", JSONObject().put("message", "Emulator not installed — opening download page"))
                    launchTarget(fallback)
                }
            }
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
            "set-pc-bridge-token" -> {
                val cleaned = extra?.trim().orEmpty()
                pcBridgeToken = cleaned
                getSharedPreferences("cham_security", Context.MODE_PRIVATE)
                    .edit()
                    .putString("pc_bridge_token", cleaned)
                    .apply()
                sendToUi(
                    "automationEvent",
                    JSONObject().put(
                        "message",
                        if (cleaned.isNotEmpty()) "PC Bridge token paired securely" else "PC Bridge token cleared"
                    )
                )
            }
            "biometric-gate" -> {
                val raw = extra.orEmpty()
                val parts = raw.split("|", limit = 2)
                val reqId = parts.getOrNull(0)?.trim().orEmpty()
                val label = parts.getOrNull(1)?.trim().orEmpty().ifEmpty { "Protected App" }
                try {
                    val builder = android.hardware.biometrics.BiometricPrompt.Builder(this)
                        .setTitle("Verify Fingerprint")
                        .setSubtitle("Unlock $label")
                        .setNegativeButton("Cancel", mainExecutor) { _, _ ->
                            if (webReady) {
                                sendToUi(
                                    "biometricGateResult",
                                    JSONObject().put("requestId", reqId).put("approved", false)
                                )
                            }
                        }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        builder.setAllowedAuthenticators(
                            android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG or
                                android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK
                        )
                    }
                    builder.build().authenticate(
                        android.os.CancellationSignal(),
                        mainExecutor,
                        object : android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
                            override fun onAuthenticationSucceeded(result: android.hardware.biometrics.BiometricPrompt.AuthenticationResult?) {
                                runOnUiThread {
                                    if (webReady) {
                                        sendToUi(
                                            "biometricGateResult",
                                            JSONObject().put("requestId", reqId).put("approved", true)
                                        )
                                    }
                                }
                            }

                            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                                runOnUiThread {
                                    if (webReady) {
                                        sendToUi(
                                            "biometricGateResult",
                                            JSONObject().put("requestId", reqId).put("approved", false)
                                        )
                                        if (errorCode != android.hardware.biometrics.BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED &&
                                            errorCode != android.hardware.biometrics.BiometricPrompt.BIOMETRIC_ERROR_CANCELED
                                        ) {
                                            sendToUi(
                                                "automationEvent",
                                                JSONObject().put("message", errString?.toString() ?: "Fingerprint verification failed")
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    )
                } catch (_: Exception) {
                    if (webReady) {
                        sendToUi(
                            "biometricGateResult",
                            JSONObject().put("requestId", reqId).put("approved", false)
                        )
                        sendToUi(
                            "automationEvent",
                            JSONObject().put("message", "Fingerprint hardware unavailable — check Z Fold 6 Biometrics")
                        )
                    }
                }
            }
            "biometric-unlock" -> {
                val vaultKey = when (extra) {
                    "finance" -> "finance"
                    "shopping" -> "shopping"
                    else -> "social"
                }
                val vaultLabel = when (vaultKey) {
                    "finance" -> "Finance Vault"
                    "shopping" -> "Shopping Vault"
                    else -> "Social Media Vault"
                }
                try {
                    val builder = android.hardware.biometrics.BiometricPrompt.Builder(this)
                        .setTitle(vaultLabel)
                        .setSubtitle("Scan your fingerprint to unlock")
                        .setNegativeButton("Cancel", mainExecutor) { _, _ -> }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        builder.setAllowedAuthenticators(
                            android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG or
                                android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK
                        )
                    }
                    val prompt = builder.build()
                    prompt.authenticate(
                        android.os.CancellationSignal(),
                        mainExecutor,
                        object : android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
                            override fun onAuthenticationSucceeded(result: android.hardware.biometrics.BiometricPrompt.AuthenticationResult?) {
                                runOnUiThread {
                                    if (webReady) {
                                        sendToUi(
                                            "vaultUnlocked",
                                            JSONObject().put("unlocked", true).put("vault", vaultKey)
                                        )
                                    }
                                }
                            }

                            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                                runOnUiThread {
                                    if (errorCode != android.hardware.biometrics.BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED &&
                                        errorCode != android.hardware.biometrics.BiometricPrompt.BIOMETRIC_ERROR_CANCELED
                                    ) {
                                        sendToUi(
                                            "automationEvent",
                                            JSONObject().put("message", errString?.toString() ?: "Fingerprint scan failed")
                                        )
                                    }
                                }
                            }
                        }
                    )
                } catch (_: Exception) {
                    try {
                        val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
                        @Suppress("DEPRECATION")
                        val intent = km.createConfirmDeviceCredentialIntent(
                            vaultLabel,
                            "Scan your fingerprint to unlock"
                        )
                        if (intent != null) {
                            vaultUnlockLauncher.launch(intent)
                        } else if (webReady) {
                            sendToUi("vaultUnlocked", JSONObject().put("unlocked", true).put("vault", vaultKey))
                        }
                    } catch (_: Exception) {
                        sendToUi("automationEvent", JSONObject().put("message", "Register a fingerprint in Android Settings to unlock"))
                    }
                }
            }
            "request-calendar-perm" -> {
                commsPermissionLauncher.launch(arrayOf(Manifest.permission.READ_CALENDAR))
            }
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
                // Supported formats:
                //   "side::pkg1|pkg2[|pkg3]"  -> Equal Side-by-Side (L|R, or 50% L | 25/25 R)
                //   "stack::pkg1|pkg2[|pkg3]" -> Equal Top/Bottom (T/B, or 50% T / 25/25 B)
                //   "pkg1|pkg2[|pkg3]"        -> Defaults to Equal Side-by-Side ("side")
                val raw = extra?.trim().orEmpty()
                val (layoutMode, targetsRaw) = if (raw.contains("::")) {
                    val segs = raw.split("::", limit = 2)
                    val mode = if (segs[0].equals("stack", ignoreCase = true)) {
                        SplitPairActivity.LAYOUT_STACK
                    } else {
                        SplitPairActivity.LAYOUT_SIDE
                    }
                    mode to segs[1]
                } else {
                    SplitPairActivity.LAYOUT_SIDE to raw
                }
                val parts = targetsRaw.split("|").map { it.trim() }.filter { it.isNotEmpty() }
                if (parts.isNotEmpty()) {
                    val isTri = parts.size >= 3
                    val modeLabel = if (layoutMode == SplitPairActivity.LAYOUT_STACK) "Top/Bottom" else "Side-by-Side"
                    postSplitReturnNotification(
                        if (isTri) "Tri-Screen ($modeLabel)" else "Dual-Screen ($modeLabel)"
                    )
                    SplitPairActivity.launch(
                        context = this,
                        first = parts[0],
                        second = parts.getOrNull(1),
                        third = parts.getOrNull(2),
                        layout = layoutMode
                    )
                }
            }
            "close-split-home" -> {
                closeSplitAndReturnHome()
            }
            "wake-pc-wol" -> {
                // extra format: "mac1,mac2|broadcastIp|relayUrl"
                val parts = (extra ?: "").split("|")
                val macRaw = parts.getOrNull(0)?.trim().orEmpty()
                    .ifEmpty { "14:4F:D7:C7:E3:CD,C4:3D:1A:3E:14:35" }
                val bcast = parts.getOrNull(1)?.trim().orEmpty()
                    .ifEmpty { "192.168.1.255" }
                val relayUrl = parts.getOrNull(2)?.trim().orEmpty()
                sendWakeOnLanAndRelay(macRaw, bcast, relayUrl)
            }
            "ping-pc" -> {
                val customHost = extra?.trim().orEmpty()
                pingPcStatus(customHost)
            }
            "toggle-wol-relay" -> {
                val macs = extra?.trim().orEmpty().ifEmpty { "14:4F:D7:C7:E3:CD,C4:3D:1A:3E:14:35" }
                toggleWolRelayServer(macs)
            }
            "gemini-quick-prompt" -> {
                val prompt = extra?.trim().orEmpty()
                launchGeminiWithPrompt(prompt)
            }
            "voice-gemini" -> {
                startVoicePrompt("gemini", "Ask Gemini...")
            }
            "voice-antigravity" -> {
                startVoicePrompt("antigravity", "Send request to Antigravity...")
            }
            "antigravity-quick-request" -> {
                val prompt = extra?.trim().orEmpty()
                if (prompt.isNotEmpty()) {
                    dispatchAntigravityRequest(prompt)
                } else {
                    handleSystemAction("antigravity")
                }
            }
            "open-gboard" -> {
                val pkg = ChamGestureAccessibilityService.GBOARD_PACKAGE
                val launch = packageManager.getLaunchIntentForPackage(pkg)
                if (launch != null) {
                    startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else {
                    openPlayStorePackage(pkg)
                }
            }
            "open-terminal-kb" -> {
                val pkg = ChamGestureAccessibilityService.UNEXPECTED_KB_PACKAGE
                val launch = packageManager.getLaunchIntentForPackage(pkg)
                if (launch != null) {
                    startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else {
                    openPlayStorePackage(pkg)
                }
            }
            "switch-keyboard" -> {
                try {
                    val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
                    imm.showInputMethodPicker()
                } catch (_: Exception) {
                    try {
                        startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) { }
                }
            }
            "keyboard-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "toggle-auto-terminal-kb" -> {
                val next = !ChamGestureAccessibilityService.isAutoTerminalKeyboardEnabled(this)
                ChamGestureAccessibilityService.setAutoTerminalKeyboardEnabled(this, next)
                pushKeyboardStatus()
                sendToUi(
                    "automationEvent",
                    JSONObject().put(
                        "message",
                        if (next) "Auto-Terminal Keyboard ON" else "Auto-Terminal Keyboard OFF"
                    )
                )
            }
            "pick-cham-gifs" -> {
                try {
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/gif"
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                    pickChamGifsLauncher.launch(intent)
                } catch (_: Exception) {
                    sendToUi("error", JSONObject().put("message", "Could not open GIF picker"))
                }
            }
            "scan-cham-gifs", "scan-all-gifs" -> {
                val scanAll = action == "scan-all-gifs"
                val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    Manifest.permission.READ_MEDIA_IMAGES
                } else {
                    Manifest.permission.READ_EXTERNAL_STORAGE
                }
                if (ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED) {
                    lifecycleScope.launch(Dispatchers.IO) {
                        scanDeviceGifs(includeAllFolders = scanAll)
                    }
                } else {
                    pendingGifScanAll = scanAll
                    gifMediaPermissionLauncher.launch(perm)
                }
            }
            "share-cham-gif" -> {
                val fileName = File(extra?.trim().orEmpty()).name
                if (fileName.isNotEmpty()) {
                    shareChamGifFile(fileName)
                }
            }
            "delete-cham-gif" -> {
                val fileName = File(extra?.trim().orEmpty()).name
                if (fileName.isNotEmpty()) {
                    lifecycleScope.launch(Dispatchers.IO) {
                        try {
                            val target = File(chamGifsDir, fileName)
                            if (target.exists() && target.parentFile?.canonicalPath == chamGifsDir.canonicalPath) {
                                target.delete()
                            }
                        } catch (_: Exception) { }
                        pushChamGifs()
                    }
                }
            }
            "pick-home-photos" -> {
                try {
                    val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        val maxPick = minOf(20, MediaStore.getPickImagesMaxLimit().coerceAtLeast(2))
                        Intent(MediaStore.ACTION_PICK_IMAGES).apply {
                            type = "image/*"
                            putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, maxPick)
                        }
                    } else {
                        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "image/*"
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                    }
                    pickHomePhotosLauncher.launch(intent)
                } catch (_: Exception) {
                    try {
                        val fallback = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "image/*"
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                        pickHomePhotosLauncher.launch(fallback)
                    } catch (_: Exception) {
                        sendToUi("error", JSONObject().put("message", "Could not open Google Photos picker"))
                    }
                }
            }
            "sync-google-photos-album" -> {
                val albumUrl = extra?.trim().orEmpty()
                if (albumUrl.isEmpty()) {
                    sendToUi("automationEvent", JSONObject().put("message", "Paste a Google Photos shared album link first"))
                } else {
                    lifecycleScope.launch(Dispatchers.IO) {
                        syncGooglePhotosAlbum(albumUrl, quiet = false)
                    }
                }
            }
            "clear-google-photos-album" -> {
                lifecycleScope.launch(Dispatchers.IO) {
                    getSharedPreferences("cham_home_photos", Context.MODE_PRIVATE)
                        .edit()
                        .remove("google_photos_album_url")
                        .remove("google_photos_album_title")
                        .remove("google_photos_album_urls")
                        .remove("google_photos_album_synced_at")
                        .remove("excluded_album_urls")
                        .apply()
                    pushHomePhotos()
                    if (webReady) {
                        sendToUi("automationEvent", JSONObject().put("message", "Unlinked Google Photos album"))
                    }
                }
            }
            "rotate-home-photo" -> {
                val fileName = File(extra?.trim().orEmpty()).name
                if (fileName.isNotEmpty()) {
                    lifecycleScope.launch(Dispatchers.IO) {
                        rotateHomePhotoFile(fileName)
                    }
                }
            }
            "scan-home-photos" -> {
                val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    Manifest.permission.READ_MEDIA_IMAGES
                } else {
                    Manifest.permission.READ_EXTERNAL_STORAGE
                }
                if (ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED) {
                    lifecycleScope.launch(Dispatchers.IO) {
                        scanDeviceHomePhotos()
                    }
                } else {
                    homePhotoPermissionLauncher.launch(perm)
                }
            }
            "delete-home-photo" -> {
                val rawExtra = extra?.trim().orEmpty()
                if (rawExtra.startsWith("https://")) {
                    lifecycleScope.launch(Dispatchers.IO) {
                        try {
                            val prefs = getSharedPreferences("cham_home_photos", Context.MODE_PRIVATE)
                            val excluded = prefs.getStringSet("excluded_album_urls", emptySet())?.toMutableSet() ?: mutableSetOf()
                            excluded.add(rawExtra)
                            prefs.edit().putStringSet("excluded_album_urls", excluded).apply()
                        } catch (_: Exception) { }
                        pushHomePhotos()
                    }
                } else {
                    val fileName = File(rawExtra).name
                    if (fileName.isNotEmpty()) {
                        lifecycleScope.launch(Dispatchers.IO) {
                            try {
                                val target = File(homePhotosDir, fileName)
                                if (target.exists() && target.parentFile?.canonicalPath == homePhotosDir.canonicalPath) {
                                    target.delete()
                                }
                            } catch (_: Exception) { }
                            pushHomePhotos()
                        }
                    }
                }
            }
            "clear-home-photos" -> {
                lifecycleScope.launch(Dispatchers.IO) {
                    try {
                        homePhotosDir.listFiles()?.forEach { it.delete() }
                    } catch (_: Exception) { }
                    pushHomePhotos()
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
                val direct = listOf("com.samsung.android.app.smartcapture", "com.sec.android.app.screenrecorder")
                    .firstNotNullOfOrNull { pkg -> packageManager.getLaunchIntentForPackage(pkg) }
                if (direct != null) {
                    startActivity(direct.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } else if (expandSystemShade(quickSettings = true)) {
                    sendToUi("automationEvent", JSONObject().put("message", "Tap Screen recorder in Samsung Quick Settings"))
                } else {
                    sendToUi("automationEvent", JSONObject().put("message", "Swipe from top edge for Screen Recorder — or enable Cham GUI Quick Shade once"))
                    try {
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) { }
                }
            }
            "samsung-quick-settings" -> {
                if (!expandSystemShade(quickSettings = true)) {
                    if (extra == "from-swipe") {
                        sendToUi("openChamQuickPanel", JSONObject().put("reason", "fallback"))
                    } else {
                        sendToUi("automationEvent", JSONObject().put("message", "Enable 'Cham GUI Quick Shade & Gestures' once for 1-tap Samsung pull-down"))
                        try {
                            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        } catch (_: Exception) { }
                    }
                }
            }
            "samsung-notifications" -> {
                if (!expandSystemShade(quickSettings = false)) {
                    sendToUi("openChamQuickPanel", JSONObject().put("reason", "fallback"))
                }
            }
            "lock-screen" -> {
                if (!ChamGestureAccessibilityService.lockScreen()) {
                    sendToUi(
                        "automationEvent",
                        JSONObject().put("message", "Enable 'Cham GUI Quick Shade & Gestures' once for Double-Tap Lock")
                    )
                    try {
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) { }
                }
            }
            "keep-awake-on" -> {
                keepAwakeEnabled = true
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                pushTelemetry()
            }
            "maps-navigate" -> {
                val dest = extra?.trim().orEmpty()
                if (dest.isNotEmpty()) {
                    try {
                        val navIntent = Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=${Uri.encode(dest)}"))
                            .setPackage("com.google.android.apps.maps")
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        startActivity(navIntent)
                    } catch (_: Exception) {
                        launchTarget("https://www.google.com/maps/dir/?api=1&destination=${Uri.encode(dest)}")
                    }
                } else {
                    handleSystemAction("google-maps")
                }
            }
            "airplane-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                }
            }
            "mobile-data-settings" -> {
                try {
                    startActivity(Intent(Settings.ACTION_DATA_ROAMING_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {
                    try {
                        startActivity(Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) {
                        startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    }
                }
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
            "media-play-pause" -> {
                val controller = ChamNotificationListener.getActiveMediaController(this)
                if (controller != null) {
                    val state = controller.playbackState?.state
                    val isCurrentlyPlaying = state == PlaybackState.STATE_PLAYING || state == PlaybackState.STATE_BUFFERING
                    if (isCurrentlyPlaying) {
                        controller.transportControls.pause()
                    } else {
                        controller.transportControls.play()
                    }
                } else {
                    dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
                }
                mainHandler.postDelayed({ pushNotifications() }, 180L)
                mainHandler.postDelayed({ pushNotifications() }, 550L)
            }
            "media-play-resume" -> {
                val controller = ChamNotificationListener.getActiveMediaController(this)
                if (controller != null) {
                    controller.transportControls.play()
                    mainHandler.postDelayed({ pushNotifications() }, 180L)
                    mainHandler.postDelayed({ pushNotifications() }, 550L)
                } else {
                    // Attempt direct background resume via KEYCODE_MEDIA_PLAY; if still silent after 500ms, auto-play YT Music Supermix
                    dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_PLAY)
                    mainHandler.postDelayed({
                        pushNotifications()
                        val stillSilent = !audio.isMusicActive && ChamNotificationListener.getActiveMediaController(this) == null
                        if (stillSilent) {
                            playYouTubeMusicQuery("My Supermix")
                        }
                    }, 520L)
                }
            }
            "media-play-query" -> {
                val query = extra?.trim().orEmpty().ifEmpty { "My Supermix" }
                playYouTubeMusicQuery(query)
            }
            "media-prev" -> {
                val controller = ChamNotificationListener.getActiveMediaController(this)
                if (controller != null) {
                    controller.transportControls.skipToPrevious()
                } else {
                    dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
                }
                mainHandler.postDelayed({ pushNotifications() }, 220L)
            }
            "media-next" -> {
                val controller = ChamNotificationListener.getActiveMediaController(this)
                if (controller != null) {
                    controller.transportControls.skipToNext()
                } else {
                    dispatchMediaKey(audio, KeyEvent.KEYCODE_MEDIA_NEXT)
                }
                mainHandler.postDelayed({ pushNotifications() }, 220L)
            }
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
            "bt-settings", "bluetooth-settings" -> startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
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

    private fun playYouTubeMusicQuery(query: String) {
        try {
            val playIntent = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).apply {
                setPackage("com.google.android.apps.youtube.music")
                putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
                putExtra(SearchManager.QUERY, query)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(playIntent)
            sendToUi("automationEvent", JSONObject().put("message", "Playing \"$query\" on YouTube Music"))
            mainHandler.postDelayed({ pushNotifications() }, 1400L)
        } catch (_: Exception) {
            try {
                val genericIntent = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).apply {
                    putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
                    putExtra(SearchManager.QUERY, query)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(genericIntent)
            } catch (_: Exception) {
                launchTarget("https://music.youtube.com/search?q=${Uri.encode(query)}")
            }
        }
    }

    private fun postSplitReturnNotification(title: String) {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channelId = "cham_split_return"
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val ch = NotificationChannel(
                    channelId,
                    "Split-Screen Quick Return",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "1-tap close Dual/Tri-Screen and return to Cham Home"
                }
                nm.createNotificationChannel(ch)
            }
            val returnIntent = Intent(this, MainActivity::class.java).apply {
                putExtra("cham_close_split", true)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            val pi = PendingIntent.getActivity(
                this,
                4091,
                returnIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                android.app.Notification.Builder(this, channelId)
            } else {
                @Suppress("DEPRECATION")
                android.app.Notification.Builder(this)
            }
            val notif = builder
                .setSmallIcon(android.R.drawable.ic_menu_revert)
                .setContentTitle("$title · Tap to Close Split")
                .setContentText("Return seamlessly to Cham GUI Home")
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setOngoing(true)
                .build()
            nm.notify(4091, notif)
        } catch (_: Exception) {
            // Notification permission optional; Home button & Accessibility fallback still active.
        }
    }

    private fun pushSafeInsets() {
        val js = "document.documentElement.style.setProperty('--cham-safe-top','${safeTopDp}px');" +
            "document.documentElement.style.setProperty('--cham-safe-bottom','${safeBottomDp}px');"
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(js, null)
            }
        }
    }

    override fun onDestroy() {
        stopWolRelayServer()
        super.onDestroy()
    }

    private fun parseMacBytes(mac: String): ByteArray? {
        val hex = mac.replace(Regex("[^0-9A-Fa-f]"), "")
        if (hex.length != 12) return null
        return ByteArray(6) { i -> hex.substring(i * 2, i * 2 + 2).toInt(16).toByte() }
    }

    private fun fireLanMagicPackets(macListRaw: String, broadcastIp: String): Int {
        val macs = macListRaw.split(",", ";", " ")
            .mapNotNull { parseMacBytes(it.trim()) }
        if (macs.isEmpty()) return 0

        val targets = linkedSetOf(
            broadcastIp.ifBlank { "192.168.1.255" },
            "255.255.255.255",
            "192.168.1.194",
            "192.168.1.67"
        )
        var sentCount = 0
        java.net.DatagramSocket().use { socket ->
            socket.broadcast = true
            for (macBytes in macs) {
                val packet = ByteArray(102)
                for (i in 0 until 6) packet[i] = 0xFF.toByte()
                for (rep in 0 until 16) {
                    System.arraycopy(macBytes, 0, packet, 6 + rep * 6, 6)
                }
                for (ip in targets) {
                    val addr = try {
                        java.net.InetAddress.getByName(ip)
                    } catch (_: Exception) {
                        continue
                    }
                    for (port in intArrayOf(9, 7)) {
                        repeat(2) {
                            try {
                                socket.send(java.net.DatagramPacket(packet, packet.size, addr, port))
                                sentCount++
                            } catch (_: Exception) {
                                // ignore unreachable interface
                            }
                        }
                    }
                }
            }
        }
        return sentCount
    }

    private fun sendWakeOnLanAndRelay(macListRaw: String, broadcastIp: String, relayUrl: String) {
        lifecycleScope.launch(Dispatchers.IO) {
            val lanPackets = try {
                fireLanMagicPackets(macListRaw, broadcastIp)
            } catch (_: Exception) {
                0
            }
            var relayOk = false
            var relayNote = ""
            if (relayUrl.startsWith("http://") || relayUrl.startsWith("https://")) {
                try {
                    val conn = (java.net.URL(relayUrl).openConnection() as java.net.HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 4500
                        readTimeout = 4500
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                    }
                    conn.outputStream.use { it.write("{\"mac\":\"$macListRaw\",\"broadcast\":\"$broadcastIp\"}".toByteArray()) }
                    val code = conn.responseCode
                    conn.disconnect()
                    relayOk = code in 200..299
                    relayNote = if (relayOk) " + Remote Relay OK" else " (Relay HTTP $code)"
                } catch (_: Exception) {
                    relayNote = " (Relay unreachable)"
                }
            }
            val msg = when {
                relayOk -> "Wake-on-LAN sent ($lanPackets LAN pkts) + Tailscale Relay triggered!"
                lanPackets > 0 -> "Wake-on-LAN Magic Packet sent to champc ($lanPackets pkts)$relayNote"
                else -> "Could not send Wake Packet — check Wi-Fi or Relay URL$relayNote"
            }
            mainHandler.post {
                sendToUi("automationEvent", JSONObject().put("message", msg))
            }
            mainHandler.postDelayed({ pingPcStatus("") }, 5000L)
        }
    }

    private fun pingPcStatus(customHost: String) {
        lifecycleScope.launch(Dispatchers.IO) {
            val hosts = linkedSetOf<String>()
            if (customHost.isNotBlank()) hosts.add(customHost)
            hosts.add("192.168.1.194")
            hosts.add("192.168.1.67")
            hosts.add("100.82.93.43")

            var onlineHost: String? = null
            val startMs = System.currentTimeMillis()
            for (h in hosts) {
                if (onlineHost != null) break
                for (port in intArrayOf(4179, 8765, 445, 3389, 135)) {
                    try {
                        java.net.Socket().use { s ->
                            s.connect(java.net.InetSocketAddress(h, port), 550)
                            onlineHost = h
                        }
                        break
                    } catch (_: Exception) {
                    }
                }
                if (onlineHost == null) {
                    try {
                        if (java.net.InetAddress.getByName(h).isReachable(700)) {
                            onlineHost = h
                        }
                    } catch (_: Exception) {
                    }
                }
            }
            val elapsed = (System.currentTimeMillis() - startMs).coerceAtLeast(1L)
            sendToUi(
                "pcStatus",
                JSONObject()
                    .put("online", onlineHost != null)
                    .put("host", onlineHost ?: "")
                    .put("latencyMs", elapsed)
                    .put("relayActive", wolRelayRunning)
            )
        }
    }

    private fun stopWolRelayServer() {
        wolRelayRunning = false
        try {
            wolRelayServer?.close()
        } catch (_: Exception) {
        }
        wolRelayServer = null
    }

    private fun toggleWolRelayServer(defaultMacs: String) {
        if (wolRelayRunning) {
            stopWolRelayServer()
            sendToUi("pcStatus", JSONObject().put("relayActive", false))
            sendToUi("automationEvent", JSONObject().put("message", "Home WoL Relay stopped"))
            return
        }
        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val server = java.net.ServerSocket(8769)
                wolRelayServer = server
                wolRelayRunning = true
                sendToUi("pcStatus", JSONObject().put("relayActive", true))
                sendToUi("automationEvent", JSONObject().put("message", "Home WoL Relay listening on :8769 (Tailscale ready)"))
                while (wolRelayRunning && !server.isClosed) {
                    val client = try {
                        server.accept()
                    } catch (_: Exception) {
                        break
                    }
                    lifecycleScope.launch(Dispatchers.IO) {
                        try {
                            client.soTimeout = 2000
                            val reader = client.getInputStream().bufferedReader()
                            val reqLine = reader.readLine().orEmpty()
                            var providedToken = ""
                            var hdrLine = reader.readLine()
                            while (!hdrLine.isNullOrEmpty()) {
                                val low = hdrLine.lowercase(Locale.US)
                                if (low.startsWith("x-cham-token:")) {
                                    providedToken = hdrLine.substringAfter(":").trim()
                                } else if (low.startsWith("authorization: bearer ")) {
                                    providedToken = hdrLine.substringAfter(" ", "").substringAfter(" ", "").trim()
                                }
                                hdrLine = reader.readLine()
                            }
                            if (providedToken.isEmpty() && reqLine.contains("token=")) {
                                providedToken = reqLine.substringAfter("token=").substringBefore(" ").substringBefore("&").trim()
                            }
                            val authorized = pcBridgeToken.isEmpty() || providedToken == pcBridgeToken
                            if (!authorized) {
                                val errBody = "{\"ok\":false,\"error\":\"unauthorized\"}"
                                val errResp = "HTTP/1.1 401 Unauthorized\r\nContent-Type: application/json\r\nContent-Length: ${errBody.length}\r\nConnection: close\r\n\r\n$errBody"
                                client.getOutputStream().write(errResp.toByteArray())
                                client.getOutputStream().flush()
                                return@launch
                            }
                            val packets = if (reqLine.contains("/wake")) {
                                fireLanMagicPackets(defaultMacs, "192.168.1.255")
                            } else {
                                0
                            }
                            val body = if (reqLine.contains("/wake")) {
                                "{\"ok\":true,\"packets\":$packets}"
                            } else {
                                "{\"ok\":true,\"service\":\"cham-wol-relay\"}"
                            }
                            val resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n$body"
                            client.getOutputStream().write(resp.toByteArray())
                            client.getOutputStream().flush()
                        } catch (_: Exception) {
                        } finally {
                            try {
                                client.close()
                            } catch (_: Exception) {
                            }
                        }
                    }
                }
            } catch (e: Exception) {
                stopWolRelayServer()
                sendToUi("pcStatus", JSONObject().put("relayActive", false))
                sendToUi("error", JSONObject().put("message", "Relay port 8769 failed: ${e.message ?: "in use"}"))
            }
        }
    }

    private fun startVoicePrompt(target: String, promptLabel: String) {
        try {
            pendingVoiceTarget = target
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_PROMPT, promptLabel)
            }
            voiceMemoLauncher.launch(intent)
        } catch (_: Exception) {
            pendingVoiceTarget = "memo"
            sendToUi("error", JSONObject().put("message", "Voice recognizer unavailable"))
        }
    }

    private fun launchGeminiWithPrompt(prompt: String) {
        if (prompt.isNotBlank()) {
            try {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Gemini Prompt", prompt))
            } catch (_: Exception) {
            }
        }
        val geminiPkg = "com.google.android.apps.bard"
        if (prompt.isNotBlank()) {
            try {
                val shareToGemini = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    setPackage(geminiPkg)
                    putExtra(Intent.EXTRA_TEXT, prompt)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (shareToGemini.resolveActivity(packageManager) != null) {
                    startActivity(shareToGemini)
                    sendToUi("automationEvent", JSONObject().put("message", "Sent prompt to Gemini app"))
                    return
                }
            } catch (_: Exception) {
            }
        }
        val launch = packageManager.getLaunchIntentForPackage(geminiPkg)
        if (launch != null) {
            startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            if (prompt.isNotBlank()) {
                sendToUi("automationEvent", JSONObject().put("message", "Prompt copied — paste in Gemini"))
            }
            return
        }
        launchTarget("https://gemini.google.com/app")
        if (prompt.isNotBlank()) {
            sendToUi("automationEvent", JSONObject().put("message", "Prompt copied — opening Gemini Web"))
        }
    }

    private fun dispatchAntigravityRequest(prompt: String) {
        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Antigravity Prompt", prompt))
        } catch (_: Exception) {
        }
        lifecycleScope.launch(Dispatchers.IO) {
            val candidates = linkedSetOf<String>()
            // Prefer encrypted Tailscale WireGuard IP first before local LAN
            candidates.add("http://100.82.93.43:4179")
            if (pcBridgeUrl.startsWith("http")) candidates.add(pcBridgeUrl.trim().trimEnd('/'))
            candidates.add("http://192.168.1.194:4179")
            candidates.add("http://192.168.1.67:4179")

            var delivered = false
            var authRejected = false
            for (base in candidates) {
                try {
                    val conn = (java.net.URL("$base/api/antigravity/task").openConnection() as java.net.HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 2000
                        readTimeout = 2500
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        if (pcBridgeToken.isNotEmpty()) {
                            setRequestProperty("Authorization", "Bearer $pcBridgeToken")
                            setRequestProperty("X-Cham-Token", pcBridgeToken)
                        }
                    }
                    val body = JSONObject().put("prompt", prompt).put("source", "zfold6").toString()
                    conn.outputStream.use { it.write(body.toByteArray()) }
                    val code = conn.responseCode
                    conn.disconnect()
                    if (code == 401 || code == 403) {
                        authRejected = true
                        break
                    }
                    if (code in 200..299) {
                        delivered = true
                        break
                    }
                } catch (_: Exception) {
                }
            }
            mainHandler.post {
                sendToUi(
                    "automationEvent",
                    JSONObject().put(
                        "message",
                        when {
                            delivered -> "Sent to Antigravity on champc & added to Tasks"
                            authRejected -> "PC Bridge rejected token (401) — pair Bridge Token in Quick Panel"
                            else -> "Queued in Antigravity Tasks & copied to clipboard"
                        }
                    )
                )
            }
        }
    }

    private fun openPlayStorePackage(pkg: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {
            launchTarget("https://play.google.com/store/apps/details?id=$pkg")
        }
    }

    private fun pushKeyboardStatus() {
        try {
            sendToUi("keyboardStatus", ChamGestureAccessibilityService.getKeyboardStatusJson(this))
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun queryDisplayName(uri: Uri): String {
        try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val raw = c.getString(0)?.trim().orEmpty()
                    if (raw.isNotEmpty()) return raw
                }
            }
        } catch (_: Exception) { }
        return "cham-gif-${System.currentTimeMillis()}.gif"
    }

    private fun sanitizeGifFileName(raw: String): String {
        val base = raw.substringAfterLast('/').substringAfterLast('\\')
            .replace(Regex("[^a-zA-Z0-9._-]"), "_")
            .trim('_')
            .ifEmpty { "cham-gif-${System.currentTimeMillis()}" }
        return if (base.lowercase(Locale.US).endsWith(".gif")) base else "$base.gif"
    }

    private fun importGifUri(uri: Uri, mirrorToGallery: Boolean): Boolean {
        return try {
            val rawName = queryDisplayName(uri)
            val safeName = sanitizeGifFileName(rawName)
            var dest = File(chamGifsDir, safeName)
            val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return false
            if (bytes.isEmpty()) return false
            // Deduplicate identical-sized same-name files cleanly
            if (dest.exists() && dest.length() == bytes.size.toLong()) {
                return true
            }
            if (dest.exists()) {
                val stem = safeName.removeSuffix(".gif")
                dest = File(chamGifsDir, "${stem}_${System.currentTimeMillis() % 10000}.gif")
            }
            FileOutputStream(dest).use { it.write(bytes) }
            if (mirrorToGallery && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                mirrorGifToPublicChamFolder(dest.name, bytes)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun mirrorGifToPublicChamFolder(fileName: String, bytes: ByteArray) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        try {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
                put(MediaStore.Images.Media.MIME_TYPE, "image/gif")
                put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Cham GIFs")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }
            val itemUri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return
            contentResolver.openOutputStream(itemUri)?.use { it.write(bytes) }
            values.clear()
            values.put(MediaStore.Images.Media.IS_PENDING, 0)
            contentResolver.update(itemUri, values, null, null)
        } catch (_: Exception) {
            // Optional public gallery mirror; internal cham_gifs copy already succeeded.
        }
    }

    private fun scanDeviceGifs(includeAllFolders: Boolean) {
        var added = 0
        val cols = mutableListOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.MIME_TYPE
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            cols.add(MediaStore.Images.Media.RELATIVE_PATH)
        }
        try {
            contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                cols.toTypedArray(),
                "${MediaStore.Images.Media.MIME_TYPE} = ? OR ${MediaStore.Images.Media.DISPLAY_NAME} LIKE ?",
                arrayOf("image/gif", "%.gif"),
                "${MediaStore.Images.Media.DATE_MODIFIED} DESC"
            )?.use { c ->
                val matches = mutableListOf<Pair<Uri, String>>()
                val fallbackAll = mutableListOf<Pair<Uri, String>>()
                while (c.moveToNext() && fallbackAll.size < 60) {
                    val id = c.getLong(0)
                    val name = c.getString(1).orEmpty()
                    val relPath = if (cols.size > 3) c.getString(3).orEmpty() else ""
                    val uri = Uri.withAppendedPath(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id.toString())
                    val entry = Pair(uri, name)
                    fallbackAll.add(entry)
                    val hay = "$relPath $name".lowercase(Locale.US)
                    if (includeAllFolders || hay.contains("cham") || hay.contains("gif")) {
                        matches.add(entry)
                    }
                }
                val targets = if (matches.isNotEmpty()) matches else fallbackAll
                for ((uri, _) in targets.take(40)) {
                    if (importGifUri(uri, mirrorToGallery = false)) added++
                }
            }
        } catch (_: Exception) { }

        pushChamGifs()
        if (webReady) {
            sendToUi(
                "automationEvent",
                JSONObject().put(
                    "message",
                    if (added > 0) "Synced $added personal GIF(s) into Cham GIFs folder" else "No GIFs found on phone — tap + Add GIFs to pick from Drive/Gallery"
                )
            )
        }
    }

    private fun pushChamGifs() {
        val arr = JSONArray()
        try {
            val files = chamGifsDir.listFiles { f ->
                f.isFile && f.name.lowercase(Locale.US).endsWith(".gif")
            }?.sortedByDescending { it.lastModified() }.orEmpty()
            for (f in files) {
                arr.put(
                    JSONObject()
                        .put("id", "native-gif-${f.name}")
                        .put("fileName", f.name)
                        .put("name", f.name.removeSuffix(".gif").replace('_', ' '))
                        .put("url", "https://appassets.androidplatform.net/cham-gifs/${Uri.encode(f.name)}")
                        .put("sizeKb", ((f.length() + 1023L) / 1024L))
                        .put("addedAt", f.lastModified())
                )
            }
        } catch (_: Exception) { }
        sendToUi("chamGifs", arr)
    }

    private fun sanitizePhotoFileName(raw: String): String {
        val stem = raw.substringAfterLast('/').substringAfterLast('\\')
            .substringBeforeLast('.')
            .replace(Regex("[^a-zA-Z0-9._-]"), "_")
            .trim('_')
            .ifEmpty { "memory_${System.currentTimeMillis()}" }
        return "${stem.take(48)}.jpg"
    }

    private fun queryMediaStoreOrientation(uri: Uri): Int {
        return try {
            contentResolver.query(
                uri,
                arrayOf(MediaStore.Images.Media.ORIENTATION),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getInt(0) else 0
            } ?: 0
        } catch (_: Exception) {
            0
        }
    }

    private fun applyOrientationMatrix(source: Bitmap, exifOrientation: Int, fallbackDegrees: Int): Bitmap {
        val matrix = Matrix()
        var needsTransform = true
        when (exifOrientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> {
                matrix.postRotate(90f)
                matrix.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_TRANSVERSE -> {
                matrix.postRotate(270f)
                matrix.postScale(-1f, 1f)
            }
            else -> {
                val deg = ((fallbackDegrees % 360) + 360) % 360
                if (deg == 90 || deg == 180 || deg == 270) {
                    matrix.postRotate(deg.toFloat())
                } else {
                    needsTransform = false
                }
            }
        }
        if (!needsTransform) return source
        val rotated = Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
        if (rotated !== source) source.recycle()
        return rotated
    }

    private fun importHomePhotoUri(uri: Uri, overrideName: String? = null): Boolean {
        return try {
            val exifOrientation = try {
                contentResolver.openInputStream(uri)?.use { stream ->
                    ExifInterface(stream).getAttributeInt(
                        ExifInterface.TAG_ORIENTATION,
                        ExifInterface.ORIENTATION_UNDEFINED
                    )
                } ?: ExifInterface.ORIENTATION_UNDEFINED
            } catch (_: Exception) {
                ExifInterface.ORIENTATION_UNDEFINED
            }
            val mediaStoreDegrees = if (
                exifOrientation == ExifInterface.ORIENTATION_UNDEFINED ||
                exifOrientation == ExifInterface.ORIENTATION_NORMAL
            ) {
                queryMediaStoreOrientation(uri)
            } else {
                0
            }

            val maxDim = 1440
            var finalBmp: Bitmap? = try {
                val source = ImageDecoder.createSource(contentResolver, uri)
                ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                    val w = info.size.width
                    val h = info.size.height
                    if (w > maxDim || h > maxDim) {
                        val scale = minOf(maxDim.toFloat() / w.toFloat(), maxDim.toFloat() / h.toFloat())
                        decoder.setTargetSize(
                            (w * scale).roundToInt().coerceAtLeast(1),
                            (h * scale).roundToInt().coerceAtLeast(1)
                        )
                    }
                }
            } catch (_: Exception) {
                null
            }

            if (finalBmp != null) {
                if (mediaStoreDegrees == 90 || mediaStoreDegrees == 180 || mediaStoreDegrees == 270) {
                    finalBmp = applyOrientationMatrix(finalBmp, ExifInterface.ORIENTATION_NORMAL, mediaStoreDegrees)
                }
            } else {
                val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, boundsOpts) }
                val srcW = boundsOpts.outWidth
                val srcH = boundsOpts.outHeight
                if (srcW <= 0 || srcH <= 0) return false

                var sample = 1
                while (srcW / sample > maxDim * 2 || srcH / sample > maxDim * 2) {
                    sample *= 2
                }
                val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
                val decoded = contentResolver.openInputStream(uri)?.use {
                    BitmapFactory.decodeStream(it, null, decodeOpts)
                } ?: return false
                val oriented = applyOrientationMatrix(decoded, exifOrientation, mediaStoreDegrees)
                val scale = minOf(1f, maxDim.toFloat() / maxOf(oriented.width, oriented.height).toFloat())
                finalBmp = if (scale < 0.99f) {
                    Bitmap.createScaledBitmap(
                        oriented,
                        (oriented.width * scale).roundToInt().coerceAtLeast(1),
                        (oriented.height * scale).roundToInt().coerceAtLeast(1),
                        true
                    ).also { if (it !== oriented) oriented.recycle() }
                } else {
                    oriented
                }
            }

            val bmpToSave = finalBmp ?: return false
            val rawName = overrideName?.takeIf { it.isNotBlank() } ?: queryDisplayName(uri)
            val safeName = sanitizePhotoFileName(rawName)
            val outFile = File(homePhotosDir, safeName)
            FileOutputStream(outFile).use { fos ->
                bmpToSave.compress(Bitmap.CompressFormat.JPEG, 85, fos)
            }
            bmpToSave.recycle()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun rotateHomePhotoFile(fileName: String) {
        try {
            val target = File(homePhotosDir, fileName)
            if (!target.exists() || target.parentFile?.canonicalPath != homePhotosDir.canonicalPath) return
            val src = BitmapFactory.decodeFile(target.absolutePath) ?: return
            val matrix = Matrix().apply { postRotate(90f) }
            val rotated = Bitmap.createBitmap(src, 0, 0, src.width, src.height, matrix, true)
            if (rotated !== src) src.recycle()
            FileOutputStream(target).use { fos ->
                rotated.compress(Bitmap.CompressFormat.JPEG, 86, fos)
            }
            rotated.recycle()
            target.setLastModified(System.currentTimeMillis())
            pushHomePhotos()
        } catch (_: Exception) { }
    }

    private fun maybeAutoRefreshGooglePhotosAlbum() {
        try {
            val prefs = getSharedPreferences("cham_home_photos", Context.MODE_PRIVATE)
            val savedUrl = prefs.getString("google_photos_album_url", null)?.trim().orEmpty()
            if (savedUrl.isEmpty()) return
            val lastSync = prefs.getLong("google_photos_album_synced_at", 0L)
            if (System.currentTimeMillis() - lastSync < 30 * 60 * 1000L) return
            syncGooglePhotosAlbum(savedUrl, quiet = true)
        } catch (_: Exception) { }
    }

    private fun syncGooglePhotosAlbum(rawUrl: String, quiet: Boolean) {
        val normalized = if (rawUrl.startsWith("http://", true) || rawUrl.startsWith("https://", true)) {
            rawUrl.trim()
        } else {
            "https://${rawUrl.trim()}"
        }
        val parsedUri = try {
            Uri.parse(normalized)
        } catch (_: Exception) {
            null
        }
        val host = parsedUri?.host?.lowercase(Locale.US).orEmpty()
        if (host != "photos.app.goo.gl" && host != "photos.google.com") {
            if (!quiet && webReady) {
                sendToUi(
                    "automationEvent",
                    JSONObject().put("message", "Use a Google Photos link (photos.app.goo.gl or photos.google.com/share)")
                )
            }
            return
        }
        try {
            val client = OkHttpClient.Builder()
                .followRedirects(true)
                .followSslRedirects(true)
                .connectTimeout(12, TimeUnit.SECONDS)
                .readTimeout(15, TimeUnit.SECONDS)
                .build()
            val req = Request.Builder()
                .url(normalized)
                .header(
                    "User-Agent",
                    "Mozilla/5.0 (Linux; Android 14; SM-F956U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
                )
                .header("Accept-Language", "en-US,en;q=0.9")
                .build()
            val html = client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) "" else resp.body?.string().orEmpty()
            }
            if (html.isBlank()) {
                if (!quiet && webReady) {
                    sendToUi("automationEvent", JSONObject().put("message", "Could not reach Google Photos album — check link sharing"))
                }
                return
            }

            val titleMatch = Regex("""<meta\s+property="og:title"\s+content="([^"]+)"""")
                .find(html)
                ?.groupValues
                ?.getOrNull(1)
                ?.replace("&#39;", "'")
                ?.replace("&amp;", "&")
                ?.replace("&quot;", "\"")
                ?.trim()
                ?.take(48)
                .orEmpty()
                .ifEmpty { "Google Photos" }

            val photoRegex = Regex("""https://lh3\.googleusercontent\.com/(?:pw|lr)/[A-Za-z0-9_-]{20,}""")
            val seen = LinkedHashSet<String>()
            for (m in photoRegex.findAll(html)) {
                seen.add("${m.value}=w1600-h1600-no")
                if (seen.size >= 24) break
            }
            if (seen.isEmpty()) {
                if (!quiet && webReady) {
                    sendToUi(
                        "automationEvent",
                        JSONObject().put("message", "No shared photos found — make sure Link Sharing is turned on in Google Photos")
                    )
                }
                return
            }

            val urlsJson = JSONArray()
            seen.forEach { urlsJson.put(it) }
            getSharedPreferences("cham_home_photos", Context.MODE_PRIVATE)
                .edit()
                .putString("google_photos_album_url", normalized)
                .putString("google_photos_album_title", titleMatch)
                .putString("google_photos_album_urls", urlsJson.toString())
                .putLong("google_photos_album_synced_at", System.currentTimeMillis())
                .remove("excluded_album_urls")
                .apply()

            pushHomePhotos()
            if (!quiet && webReady) {
                sendToUi(
                    "automationEvent",
                    JSONObject().put("message", "Synced ${seen.size} Google Photos from $titleMatch")
                )
            }
        } catch (_: Exception) {
            if (!quiet && webReady) {
                sendToUi("automationEvent", JSONObject().put("message", "Google Photos sync failed — check network & album link"))
            }
        }
    }

    private fun scanDeviceHomePhotos() {
        var added = 0
        val cols = mutableListOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.MIME_TYPE,
            MediaStore.Images.Media.WIDTH,
            MediaStore.Images.Media.HEIGHT
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            cols.add(MediaStore.Images.Media.RELATIVE_PATH)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            cols.add(MediaStore.Images.Media.IS_FAVORITE)
        }
        try {
            val favs = mutableListOf<Pair<Uri, String>>()
            val cameraShots = mutableListOf<Pair<Uri, String>>()
            val fallbackShots = mutableListOf<Pair<Uri, String>>()
            contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                cols.toTypedArray(),
                "${MediaStore.Images.Media.MIME_TYPE} != ?",
                arrayOf("image/gif"),
                "${MediaStore.Images.Media.DATE_MODIFIED} DESC"
            )?.use { c ->
                while (c.moveToNext() && fallbackShots.size < 40) {
                    val id = c.getLong(0)
                    val name = c.getString(1).orEmpty()
                    val w = c.getInt(3)
                    val h = c.getInt(4)
                    if (w > 0 && h > 0 && (w < 320 || h < 320)) continue
                    val relPath = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) c.getString(5).orEmpty() else ""
                    val isFav = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) c.getInt(6) == 1 else false
                    val lower = "$relPath $name".lowercase(Locale.US)
                    if (lower.contains("cham gifs") || lower.contains("stickers")) continue
                    val uri = Uri.withAppendedPath(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id.toString())
                    val entry = Pair(uri, name)
                    fallbackShots.add(entry)
                    when {
                        isFav -> favs.add(entry)
                        lower.contains("dcim/camera") || lower.contains("pictures") -> {
                            if (!lower.contains("screenshot")) cameraShots.add(entry)
                        }
                    }
                }
            }
            val chosen = (favs + cameraShots).distinctBy { it.first }.ifEmpty { fallbackShots }.take(14)
            for ((uri, name) in chosen) {
                if (importHomePhotoUri(uri, overrideName = name)) added++
            }
        } catch (_: Exception) { }

        pushHomePhotos()
        if (webReady) {
            sendToUi(
                "automationEvent",
                JSONObject().put(
                    "message",
                    if (added > 0) "Synced $added photo(s) from your Gallery" else "No photos found — tap + Photos to pick directly"
                )
            )
        }
    }

    private fun directorySizeBytes(dir: File?): Long {
        if (dir == null || !dir.exists()) return 0L
        var total = 0L
        try {
            dir.listFiles()?.forEach { f ->
                total += if (f.isDirectory) directorySizeBytes(f) else f.length()
            }
        } catch (_: Exception) { }
        return total
    }

    private fun buildDeviceHealthReport(lastRepairSummary: String? = null): JSONObject {
        val items = JSONArray()
        var score = 100

        // 1. Battery Health & Thermal
        val batteryIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val tempTenthsC = batteryIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
        val voltageMv = batteryIntent?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) ?: 0
        val healthCode = batteryIntent?.getIntExtra(BatteryManager.EXTRA_HEALTH, BatteryManager.BATTERY_HEALTH_GOOD)
            ?: BatteryManager.BATTERY_HEALTH_GOOD
        val batteryPct = if (level >= 0 && scale > 0) ((level * 100f) / scale).roundToInt() else 100
        val tempF = if (tempTenthsC > 0) (((tempTenthsC / 10.0) * 9.0 / 5.0) + 32.0).roundToInt() else null
        val healthLabel = when (healthCode) {
            BatteryManager.BATTERY_HEALTH_OVERHEAT -> "Overheat"
            BatteryManager.BATTERY_HEALTH_DEAD -> "Degraded"
            BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "Over Voltage"
            BatteryManager.BATTERY_HEALTH_COLD -> "Cold"
            else -> "Good"
        }
        val batStatus = when {
            healthCode == BatteryManager.BATTERY_HEALTH_OVERHEAT || healthCode == BatteryManager.BATTERY_HEALTH_DEAD || (tempF != null && tempF >= 108) -> {
                score -= 22; "critical"
            }
            (tempF != null && tempF >= 101) || batteryPct <= 20 -> {
                score -= 10; "warn"
            }
            else -> "ok"
        }
        val voltStr = if (voltageMv > 0) String.format(Locale.US, "%.2fV", voltageMv / 1000.0) else ""
        items.put(
            JSONObject()
                .put("id", "battery")
                .put("title", "Battery & Thermal")
                .put("status", batStatus)
                .put("value", "${batteryPct}% · ${tempF?.let { "${it}°F" } ?: healthLabel}")
                .put("detail", listOfNotNull("Health: $healthLabel", voltStr.ifEmpty { null }).joinToString(" · "))
                .put("fixAction", "samsung-battery-protect")
                .put("fixLabel", "Battery Protect")
                .put("autoFixable", false)
        )

        // 2. RAM & Memory Pressure
        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am.getMemoryInfo(memInfo)
        val totalGb = ((memInfo.totalMem / (1024.0 * 1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
        val availGb = ((memInfo.availMem / (1024.0 * 1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
        val usedGb = (((memInfo.totalMem - memInfo.availMem) / (1024.0 * 1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
        val memPct = if (memInfo.totalMem > 0) (((memInfo.totalMem - memInfo.availMem) * 100.0) / memInfo.totalMem).roundToInt() else 0
        val memStatus = when {
            memInfo.lowMemory || memPct >= 90 -> { score -= 18; "critical" }
            memPct >= 80 -> { score -= 8; "warn" }
            else -> "ok"
        }
        items.put(
            JSONObject()
                .put("id", "ram")
                .put("title", "RAM & Memory Pressure")
                .put("status", memStatus)
                .put("value", "$memPct% · ${availGb} GB free")
                .put("detail", "${usedGb} / ${totalGb} GB used${if (memInfo.lowMemory) " · Low-memory pressure" else ""}")
                .put("fixAction", "roomba-cleanup")
                .put("fixLabel", "Optimize RAM")
                .put("autoFixable", true)
        )

        // 3. Storage & Cham Cache
        var storagePct = 0
        var freeStorageGb = 0.0
        try {
            val stat = StatFs(Environment.getDataDirectory().path)
            val total = stat.totalBytes
            val avail = stat.availableBytes
            freeStorageGb = ((avail / (1024.0 * 1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
            if (total > 0) storagePct = (((total - avail) * 100.0) / total).roundToInt()
        } catch (_: Exception) { }
        val cacheBytes = directorySizeBytes(cacheDir)
        val cacheMb = ((cacheBytes / (1024.0 * 1024.0)) * 10.0).roundToInt() / 10.0
        val storageStatus = when {
            storagePct >= 92 -> { score -= 18; "critical" }
            storagePct >= 82 || cacheMb >= 35.0 -> { score -= 8; "warn" }
            else -> "ok"
        }
        items.put(
            JSONObject()
                .put("id", "storage")
                .put("title", "Storage & Launcher Cache")
                .put("status", storageStatus)
                .put("value", "$storagePct% · ${freeStorageGb} GB free")
                .put("detail", "Cham cache: ${cacheMb} MB")
                .put("fixAction", "open-storage-cleaner")
                .put("fixLabel", "Clean Storage")
                .put("autoFixable", true)
        )

        // 4. Power-Drain Guard
        val highDrainReasons = mutableListOf<String>()
        if (torchEnabled) highDrainReasons.add("Flashlight on")
        if (keepAwakeEnabled && batteryPct <= 35) highDrainReasons.add("Keep Screen On")
        if (brightnessPercent >= 95 && batteryPct <= 25) highDrainReasons.add("Max brightness on low battery")
        val drainStatus = if (highDrainReasons.isNotEmpty()) {
            score -= 8
            "warn"
        } else {
            "ok"
        }
        items.put(
            JSONObject()
                .put("id", "power-drain")
                .put("title", "Power-Drain Guard")
                .put("status", drainStatus)
                .put("value", if (highDrainReasons.isEmpty()) "Clean" else "${highDrainReasons.size} active")
                .put("detail", if (highDrainReasons.isEmpty()) "No forgotten flashlight or wake-lock drains" else highDrainReasons.joinToString(" · "))
                .put("fixAction", "run-auto-repair")
                .put("fixLabel", "Auto-Fix")
                .put("autoFixable", true)
        )

        // 5. Launcher Core Services (Accessibility Auto-Dock + Notification Access)
        val kbStatus = ChamGestureAccessibilityService.getKeyboardStatusJson(this)
        val a11yOn = kbStatus.optBoolean("accessibilityEnabled", false)
        val notifOn = ChamNotificationListener.buildSnapshot().optBoolean("connected", false)
        val missingServices = mutableListOf<String>()
        if (!a11yOn) missingServices.add("Auto-Dock Accessibility")
        if (!notifOn) missingServices.add("Notification Peeks")
        val serviceStatus = if (missingServices.isEmpty()) "ok" else {
            score -= (missingServices.size * 5)
            "warn"
        }
        items.put(
            JSONObject()
                .put("id", "services")
                .put("title", "Fold Services & Controls")
                .put("status", serviceStatus)
                .put("value", if (missingServices.isEmpty()) "All Active" else "${2 - missingServices.size}/2 Active")
                .put("detail", if (missingServices.isEmpty()) "Auto-Dock Split & Live Media/Peeks connected" else "Enable: ${missingServices.joinToString(", ")}")
                .put("fixAction", if (!a11yOn) "open-accessibility-details" else "notification-access")
                .put("fixLabel", if (!a11yOn) "Enable Auto-Dock" else "Enable Peeks")
                .put("autoFixable", false)
        )

        // 6. Network & Connectivity
        var netLabel = "Offline"
        var netValidated = false
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val caps = cm.getNetworkCapabilities(cm.activeNetwork)
            if (caps != null) {
                netValidated = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
                netLabel = when {
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "5G / Cellular"
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) -> "VPN / Tailscale"
                    else -> "Connected"
                }
            }
        } catch (_: Exception) { }
        val netStatus = if (netValidated) "ok" else {
            score -= 8
            "warn"
        }
        items.put(
            JSONObject()
                .put("id", "network")
                .put("title", "Network & PC Link")
                .put("status", netStatus)
                .put("value", if (netValidated) "$netLabel · Online" else netLabel)
                .put("detail", if (netValidated) "Validated internet for Google Photos & PC Bridge" else "Check Wi-Fi or Tailscale link")
                .put("fixAction", "wifi-settings")
                .put("fixLabel", "Wi-Fi Settings")
                .put("autoFixable", false)
        )

        // 7. Icon / Asset Integrity & Security Patch
        var corruptFiles = 0
        try {
            iconsDir.listFiles()?.forEach { if (it.isFile && it.length() == 0L) corruptFiles++ }
            homePhotosDir.listFiles()?.forEach { if (it.isFile && it.length() == 0L) corruptFiles++ }
        } catch (_: Exception) { }
        val patchDate = Build.VERSION.SECURITY_PATCH ?: "Up to date"
        val assetStatus = if (corruptFiles > 0) {
            score -= 6
            "warn"
        } else {
            "ok"
        }
        items.put(
            JSONObject()
                .put("id", "integrity")
                .put("title", "Assets & Security Patch")
                .put("status", assetStatus)
                .put("value", if (corruptFiles > 0) "$corruptFiles corrupt file(s)" else "Patch $patchDate")
                .put("detail", if (corruptFiles > 0) "Auto-Repair will clean & rebuild missing thumbnails" else "Icons & Home Photos verified · Android ${Build.VERSION.RELEASE}")
                .put("fixAction", if (corruptFiles > 0) "run-auto-repair" else "open-system-update")
                .put("fixLabel", if (corruptFiles > 0) "Repair Files" else "Updates")
                .put("autoFixable", corruptFiles > 0)
        )

        val finalScore = score.coerceIn(0, 100)
        val grade = when {
            finalScore >= 90 -> "Optimal"
            finalScore >= 75 -> "Good"
            else -> "Attention"
        }
        val report = JSONObject()
            .put("score", finalScore)
            .put("grade", grade)
            .put("scannedAt", System.currentTimeMillis())
            .put("items", items)
            .put("cacheMb", cacheMb)
            .put("batteryTempF", tempF ?: JSONObject.NULL)
        if (!lastRepairSummary.isNullOrBlank()) {
            report.put("lastRepairSummary", lastRepairSummary)
        }
        return report
    }

    private fun pushDeviceHealth(lastRepairSummary: String? = null) {
        try {
            sendToUi("deviceHealth", buildDeviceHealthReport(lastRepairSummary))
        } catch (_: Exception) { }
    }

    private fun runDeviceAutoRepair() {
        val before = buildDeviceHealthReport()
        val beforeScore = before.optInt("score", 0)
        var bytesFreed = 0L
        var filesRemoved = 0
        val actions = mutableListOf<String>()

        // 1. Purge corrupt 0-byte icons/photos & stale >3-day cached thumbnails
        try {
            val cutoff = System.currentTimeMillis() - 3L * 24 * 60 * 60 * 1000
            iconsDir.listFiles()?.forEach { f ->
                if (f.isFile && (f.length() == 0L || f.lastModified() < cutoff)) {
                    bytesFreed += f.length()
                    if (f.delete()) filesRemoved++
                }
            }
            homePhotosDir.listFiles()?.forEach { f ->
                if (f.isFile && f.length() == 0L) {
                    if (f.delete()) filesRemoved++
                }
            }
            cacheDir.listFiles()?.forEach { f ->
                if (f.isFile && f.name.endsWith(".tmp", true)) {
                    bytesFreed += f.length()
                    if (f.delete()) filesRemoved++
                }
            }
        } catch (_: Exception) { }

        // 2. Clear WebView HTTP cache & resolve power-drain items on UI thread
        val batteryIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val batteryPct = if (level >= 0 && scale > 0) ((level * 100f) / scale).roundToInt() else 100

        val hadTorch = torchEnabled
        val hadWake = keepAwakeEnabled && batteryPct <= 35
        val hadHighBright = brightnessPercent >= 95 && batteryPct <= 25

        runOnUiThread {
            try {
                webView.clearCache(false)
            } catch (_: Exception) { }
            if (hadTorch) {
                toggleTorch()
            }
            if (hadWake) {
                keepAwakeEnabled = false
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
            if (hadHighBright) {
                setWindowBrightness(65)
            }
        }
        try {
            Thread.sleep(140)
        } catch (_: Exception) { }
        actions.add("cleared WebView cache")
        if (filesRemoved > 0) {
            val mb = String.format(Locale.US, "%.1f", bytesFreed / (1024.0 * 1024.0))
            actions.add("cleaned $filesRemoved stale file(s) (${mb} MB)")
        }
        if (hadTorch) actions.add("shut off flashlight")
        if (hadWake) actions.add("cleared wake-lock")
        if (hadHighBright) actions.add("tuned low-battery brightness")

        // 3. Trim memory & refresh live snapshots
        System.gc()
        pushTelemetry()
        pushInstalledApps()
        pushNotifications()
        pushHomePhotos()

        val after = buildDeviceHealthReport()
        val afterScore = after.optInt("score", beforeScore)
        val deltaStr = if (afterScore != beforeScore) " ($beforeScore -> $afterScore)" else " ($afterScore/100)"
        val summary = "Repaired: ${actions.joinToString(", ")}$deltaStr"
        pushDeviceHealth(summary)
        if (webReady) {
            sendToUi("automationEvent", JSONObject().put("message", summary))
        }
    }

    private fun pushHomePhotos() {
        val arr = JSONArray()
        val dateFmt = SimpleDateFormat("MMM d", Locale.US)
        try {
            val prefs = getSharedPreferences("cham_home_photos", Context.MODE_PRIVATE)
            val albumTitle = prefs.getString("google_photos_album_title", "Google Photos").orEmpty().ifBlank { "Google Photos" }
            val albumJson = prefs.getString("google_photos_album_urls", null)
            val excluded = prefs.getStringSet("excluded_album_urls", emptySet()).orEmpty()
            val syncedAt = prefs.getLong("google_photos_album_synced_at", System.currentTimeMillis())
            if (!albumJson.isNullOrBlank()) {
                val parsed = JSONArray(albumJson)
                for (i in 0 until parsed.length()) {
                    val photoUrl = parsed.optString(i, "")
                    if (photoUrl.isBlank() || excluded.contains(photoUrl)) continue
                    arr.put(
                        JSONObject()
                            .put("id", "gphotos-album-$i-${photoUrl.hashCode()}")
                            .put("fileName", photoUrl)
                            .put("name", albumTitle)
                            .put("url", photoUrl)
                            .put("dateLabel", "Google Photos")
                            .put("kind", "google-album")
                            .put("addedAt", syncedAt - i)
                    )
                }
            }
        } catch (_: Exception) { }
        try {
            val files = homePhotosDir.listFiles { f ->
                f.isFile && (f.name.endsWith(".jpg", true) || f.name.endsWith(".jpeg", true) || f.name.endsWith(".png", true) || f.name.endsWith(".webp", true))
            }?.sortedByDescending { it.lastModified() }.orEmpty()
            for (f in files) {
                val cleanTitle = f.name.substringBeforeLast('.').replace('_', ' ').trim().ifEmpty { "Photo" }
                arr.put(
                    JSONObject()
                        .put("id", "native-photo-${f.name}")
                        .put("fileName", f.name)
                        .put("name", cleanTitle)
                        .put("url", "https://appassets.androidplatform.net/home-photos/${Uri.encode(f.name)}?v=${f.lastModified()}")
                        .put("dateLabel", dateFmt.format(Date(f.lastModified())))
                        .put("kind", "device")
                        .put("addedAt", f.lastModified())
                )
            }
        } catch (_: Exception) { }
        sendToUi("homePhotos", arr)
    }

    private fun shareChamGifFile(fileName: String) {
        try {
            val target = File(chamGifsDir, fileName)
            if (!target.exists() || target.parentFile?.canonicalPath != chamGifsDir.canonicalPath) {
                sendToUi("error", JSONObject().put("message", "GIF file not found"))
                return
            }
            val contentUri = FileProvider.getUriForFile(this, "com.cham.gui.fileprovider", target)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "image/gif"
                putExtra(Intent.EXTRA_STREAM, contentUri)
                clipData = ClipData.newRawUri(fileName, contentUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(Intent.createChooser(intent, "Share Cham GIF").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            sendToUi("error", JSONObject().put("message", e.message ?: "Could not share GIF"))
        }
    }

    private fun closeSplitAndReturnHome() {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(4091)
        } catch (_: Exception) {
        }
        // GLOBAL_ACTION_HOME collapses the entire Android 2-way / 3-way split stack in 1 shot!
        ChamGestureAccessibilityService.goHome()
        mainHandler.postDelayed({
            try {
                val homeIntent = Intent(this, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                startActivity(homeIntent)
            } catch (_: Exception) {
            }
            if (webReady) {
                sendToUi("goHome", JSONObject())
            }
        }, 120L)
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

    @SuppressLint("WrongConstant")
    private fun expandSystemShade(quickSettings: Boolean): Boolean {
        val viaA11y = if (quickSettings) {
            ChamGestureAccessibilityService.expandQuickSettings()
        } else {
            ChamGestureAccessibilityService.expandNotifications()
        }
        if (viaA11y) return true

        return try {
            val statusBarService = getSystemService("statusbar") ?: return false
            val cls = Class.forName("android.app.StatusBarManager")
            val methodName = if (quickSettings) "expandSettingsPanel" else "expandNotificationsPanel"
            val method = cls.getMethod(methodName)
            method.invoke(statusBarService)
            true
        } catch (_: Exception) {
            false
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
