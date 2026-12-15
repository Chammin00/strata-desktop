package com.ios26.os

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.Settings
import android.provider.Telephony
import android.view.KeyEvent
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        insetsController.hide(WindowInsetsCompat.Type.statusBars())

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#050816"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = true

            addJavascriptInterface(IOS26Bridge(this@MainActivity), "iOS26Bridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    request.grant(request.resources)
                }
            }
        }

        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/ui/index.html")
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Keep standalone OS launcher focused on Home
    }
}

class IOS26Bridge(private val activity: MainActivity) {

    private val context: Context = activity

    @JavascriptInterface
    fun getDeviceTelemetry(): String {
        val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val level = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: 90
        val charging = bm?.isCharging ?: false

        val wm = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        val wifiEnabled = try { wm?.isWifiEnabled ?: true } catch (_: Exception) { true }

        val btm = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        val btEnabled = try { btm?.adapter?.isEnabled ?: false } catch (_: Exception) { false }

        val airplane = try {
            Settings.Global.getInt(context.contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0
        } catch (_: Exception) {
            false
        }

        val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        val volPct = if (am != null) {
            val maxV = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
            val curV = am.getStreamVolume(AudioManager.STREAM_MUSIC)
            ((curV * 100f) / maxV).toInt().coerceIn(0, 100)
        } else {
            65
        }

        val sysBrightness = try {
            val raw = Settings.System.getInt(context.contentResolver, Settings.System.SCREEN_BRIGHTNESS, 200)
            ((raw * 100f) / 255f).toInt().coerceIn(15, 100)
        } catch (_: Exception) {
            85
        }

        val notifConnected = IOS26NotificationListener.instance != null

        return JSONObject().apply {
            put("platform", "android-apk")
            put("model", "${Build.MANUFACTURER} ${Build.MODEL}")
            put("batteryLevel", level.coerceIn(0, 100))
            put("charging", charging)
            put("networkType", if (airplane) "Airplane" else if (wifiEnabled) "Wi-Fi" else "5G")
            put("androidVersion", Build.VERSION.RELEASE ?: "15")
            put("wifiEnabled", wifiEnabled)
            put("bluetoothEnabled", btEnabled)
            put("airplaneMode", airplane)
            put("volumePercent", volPct)
            put("brightnessPercent", sysBrightness)
            put("notificationListenerActive", notifConnected)
        }.toString()
    }

    @JavascriptInterface
    fun setMediaVolume(percent: Int) {
        try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
            val maxV = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
            val target = ((percent.coerceIn(0, 100) / 100f) * maxV).toInt()
            am.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun setScreenBrightness(percent: Int) {
        val norm = (percent.coerceIn(10, 100) / 100f)
        activity.runOnUiThread {
            try {
                val lp = activity.window.attributes
                lp.screenBrightness = norm
                activity.window.attributes = lp
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun openWifiPanel() {
        try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY)
            } else {
                Intent(Settings.ACTION_WIFI_SETTINGS)
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openBluetoothSettings() {
        try {
            val intent = Intent(Settings.ACTION_BLUETOOTH_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openAirplaneSettings() {
        try {
            val intent = Intent(Settings.ACTION_AIRPLANE_MODE_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openNotificationAccessSettings() {
        try {
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun requestPhoneSyncPermissions() {
        activity.runOnUiThread {
            val perms = arrayOf(
                Manifest.permission.READ_CONTACTS,
                Manifest.permission.READ_CALL_LOG,
                Manifest.permission.READ_SMS,
                Manifest.permission.CAMERA
            )
            ActivityCompat.requestPermissions(activity, perms, 2602)
        }
    }

    @JavascriptInterface
    fun getRealNotifications(): String = IOS26NotificationListener.getActiveNotificationsJson(context)

    @JavascriptInterface
    fun dismissRealNotification(key: String) = IOS26NotificationListener.dismissByKey(key)

    @JavascriptInterface
    fun getNowPlaying(): String = IOS26NotificationListener.getNowPlayingJson(context)

    @JavascriptInterface
    fun sendMediaControl(action: String): Boolean {
        if (IOS26NotificationListener.sendMediaAction(context, action)) return true
        return try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
            val code = when (action) {
                "play" -> KeyEvent.KEYCODE_MEDIA_PLAY
                "pause" -> KeyEvent.KEYCODE_MEDIA_PAUSE
                "toggle" -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
                "next" -> KeyEvent.KEYCODE_MEDIA_NEXT
                "prev" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
                else -> return false
            }
            am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
            am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getRealCallLog(): String {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) {
            return "[]"
        }
        val arr = JSONArray()
        val fmt = SimpleDateFormat("MMM d, h:mm a", Locale.getDefault())
        try {
            context.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(CallLog.Calls.CACHED_NAME, CallLog.Calls.NUMBER, CallLog.Calls.DATE, CallLog.Calls.TYPE),
                null,
                null,
                "${CallLog.Calls.DATE} DESC"
            )?.use { c ->
                var count = 0
                while (c.moveToNext() && count < 20) {
                    val name = c.getString(0)
                    val number = c.getString(1) ?: ""
                    val date = c.getLong(2)
                    val type = c.getInt(3)
                    val role = when (type) {
                        CallLog.Calls.MISSED_TYPE -> "Missed"
                        CallLog.Calls.OUTGOING_TYPE -> "Outgoing"
                        else -> "Incoming"
                    }
                    arr.put(
                        JSONObject().apply {
                            put("name", if (!name.isNullOrBlank()) name else number)
                            put("number", number)
                            put("role", "$role · ${fmt.format(Date(date))}")
                        }
                    )
                    count++
                }
            }
        } catch (_: Exception) {
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun getRealContacts(): String {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            return "[]"
        }
        val arr = JSONArray()
        val seen = HashSet<String>()
        try {
            context.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                ),
                null,
                null,
                "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} ASC"
            )?.use { c ->
                while (c.moveToNext() && arr.length() < 40) {
                    val name = c.getString(0) ?: continue
                    val number = c.getString(1) ?: continue
                    if (seen.add(name + number)) {
                        arr.put(
                            JSONObject().apply {
                                put("name", name)
                                put("number", number)
                                put("role", "Contact")
                            }
                        )
                    }
                }
            }
        } catch (_: Exception) {
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun getRealSmsThreads(): String {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            return "[]"
        }
        val grouped = LinkedHashMap<String, MutableList<JSONObject>>()
        val fmt = SimpleDateFormat("h:mm a", Locale.getDefault())
        try {
            context.contentResolver.query(
                Telephony.Sms.CONTENT_URI,
                arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE, Telephony.Sms.TYPE),
                null,
                null,
                "${Telephony.Sms.DATE} DESC"
            )?.use { c ->
                var rows = 0
                while (c.moveToNext() && rows < 60) {
                    val addr = c.getString(0) ?: continue
                    val body = c.getString(1) ?: ""
                    val date = c.getLong(2)
                    val type = c.getInt(3)
                    val list = grouped.getOrPut(addr) { mutableListOf() }
                    if (list.size < 8) {
                        list.add(
                            JSONObject().apply {
                                put("id", "sms-$rows-$date")
                                put("sender", if (type == Telephony.Sms.MESSAGE_TYPE_SENT) "me" else "them")
                                put("text", body)
                                put("time", fmt.format(Date(date)))
                            }
                        )
                    }
                    rows++
                }
            }
        } catch (_: Exception) {
        }

        val out = JSONArray()
        val palette = arrayOf("#38bdf8", "#a855f7", "#30d158", "#ff9f0a", "#ff375f")
        var idx = 0
        for ((addr, msgs) in grouped) {
            val msgArr = JSONArray()
            msgs.reversed().forEach { msgArr.put(it) }
            out.put(
                JSONObject().apply {
                    put("id", "real-$addr")
                    put("contact", addr)
                    put("handle", addr)
                    put("avatarColor", palette[idx % palette.size])
                    put("unread", false)
                    put("messages", msgArr)
                }
            )
            idx++
            if (idx >= 15) break
        }
        return out.toString()
    }

    @JavascriptInterface
    fun sendNativeSms(address: String, body: String) {
        try {
            val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$address")).apply {
                putExtra("sms_body", body)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun launchNativeEquivalent(appId: String): Boolean {
        val candidates = when (appId) {
            "mail" -> listOf("com.google.android.gm", "com.samsung.android.email.provider", "com.microsoft.office.outlook")
            "maps" -> listOf("com.google.android.apps.maps")
            "calendar" -> listOf("com.samsung.android.calendar", "com.google.android.calendar")
            "photos" -> listOf("com.sec.android.gallery3d", "com.google.android.apps.photos")
            "music" -> listOf("com.google.android.apps.youtube.music", "com.spotify.music", "com.sec.android.app.music")
            "health" -> listOf("com.sec.android.app.shealth", "com.google.android.apps.fitness")
            "wallet" -> listOf("com.google.android.apps.walletnfcrel", "com.samsung.android.spay")
            "safari" -> listOf("com.android.chrome", "com.sec.android.app.sbrowser")
            "appstore" -> listOf("com.android.vending")
            "camera" -> listOf("com.sec.android.app.camera", "com.google.android.GoogleCamera")
            "reminders" -> listOf("com.samsung.android.app.reminder", "com.google.android.keep")
            else -> emptyList()
        }
        for (pkg in candidates) {
            if (launchPackage(pkg)) return true
        }
        return false
    }

    @JavascriptInterface
    fun vibrate(ms: Long) {
        try {
            val duration = ms.coerceIn(5L, 80L)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator?.vibrate(
                    VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE)
                )
            } else {
                @Suppress("DEPRECATION")
                val v = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                v?.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE))
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun setFlashlight(enabled: Boolean): Boolean {
        return try {
            val cm = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameraId = cm.cameraIdList.firstOrNull() ?: return false
            cm.setTorchMode(cameraId, enabled)
            enabled
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun getInstalledApps(): String {
        val pm = context.packageManager
        val intent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val list = pm.queryIntentActivities(intent, PackageManager.MATCH_ALL)
        val arr = JSONArray()
        list
            .filter { it.activityInfo.packageName != context.packageName }
            .sortedBy { it.loadLabel(pm).toString().lowercase() }
            .forEach { ri ->
                arr.put(
                    JSONObject().apply {
                        put("label", ri.loadLabel(pm).toString())
                        put("packageName", ri.activityInfo.packageName)
                    }
                )
            }
        return arr.toString()
    }

    @JavascriptInterface
    fun launchPackage(packageName: String): Boolean {
        return try {
            val intent = context.packageManager.getLaunchIntentForPackage(packageName) ?: return false
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun openDialer(number: String) {
        try {
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$number")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openDefaultLauncherSettings() {
        try {
            val intent = Intent(Settings.ACTION_HOME_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun openAndroidSettings() {
        try {
            val intent = Intent(Settings.ACTION_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }
}
