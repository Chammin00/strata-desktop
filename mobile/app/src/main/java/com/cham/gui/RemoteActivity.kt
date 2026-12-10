package com.cham.gui

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.HapticFeedbackConstants
import android.view.KeyEvent
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import com.cham.gui.remote.HidKeys
import com.cham.gui.remote.HidRemote
import com.cham.gui.remote.KeyCaptureView
import com.cham.gui.remote.LgTvClient
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * Cham Remote: turns the Z Fold6 into an air-mouse magic remote, trackpad and keyboard
 * for a Windows PC / Fire TV / Google TV over Bluetooth HID, or an LG webOS TV over Wi-Fi.
 */
class RemoteActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var keyCapture: KeyCaptureView
    private lateinit var hid: HidRemote
    private lateinit var lg: LgTvClient

    @Volatile private var target = "bt"
    @Volatile private var webReady = false
    private var volumeKeysEnabled = true
    private var lgPlaying = true

    private var sensorManager: SensorManager? = null
    private var airActive = false
    private var airSensitivity = 26f
    private val gravity = floatArrayOf(0f, 0f, 9.81f)

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { hid.start(); pushState() }

    private val enableBtLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { hid.start(); pushState() }

    private val discoverableLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { pushState() }

    private val btStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val state = intent?.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1)
            if (state == BluetoothAdapter.STATE_ON) hid.start()
            pushState()
        }
    }

    private val gravityListener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent) {
            System.arraycopy(event.values, 0, gravity, 0, 3)
        }
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    private val gyroListener = object : SensorEventListener {
        private var lastNs = 0L
        override fun onSensorChanged(event: SensorEvent) {
            if (!airActive) { lastNs = 0L; return }
            val dt = if (lastNs == 0L) 0.01f else ((event.timestamp - lastNs) / 1e9f).coerceIn(0.001f, 0.05f)
            lastNs = event.timestamp
            val gx = event.values[0]
            val gy = event.values[1]
            val gz = event.values[2]
            val gn = sqrt(gravity[0] * gravity[0] + gravity[1] * gravity[1] + gravity[2] * gravity[2]).takeIf { it > 0.1f } ?: 9.81f
            // Yaw = rotation about the world's vertical axis, so pointing works whether the phone is flat or upright.
            val yaw = (gx * gravity[0] + gy * gravity[1] + gz * gravity[2]) / gn
            val pitch = gx
            val dead = 0.015f
            val yawRate = if (abs(yaw) < dead) 0f else yaw
            val pitchRate = if (abs(pitch) < dead) 0f else pitch
            val gain = airSensitivity * 60f * dt
            // Mild acceleration: slow wrist motion stays precise, fast flicks cross the screen.
            val accel = 1f + 0.35f * sqrt(yawRate * yawRate + pitchRate * pitchRate)
            val dx = -yawRate * gain * accel
            val dy = -pitchRate * gain * accel
            if (dx != 0f || dy != 0f) route { bt -> if (bt) hid.move(dx, dy) else lg.move(dx, dy) }
        }
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        hid = HidRemote(this) { pushState() }
        lg = LgTvClient(this) { pushState() }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val root = FrameLayout(this).apply { setBackgroundColor(0xFF16181C.toInt()) }

        keyCapture = KeyCaptureView(
            this,
            onText = { text -> sendText(text) },
            onKey = { key -> sendKeyboardKey(key) }
        )
        root.addView(keyCapture, FrameLayout.LayoutParams(1, 1))

        webView = WebView(this).apply {
            setBackgroundColor(0xFF16181C.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            overScrollMode = WebView.OVER_SCROLL_NEVER
            isHapticFeedbackEnabled = true
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    assetLoader.shouldInterceptRequest(request.url)
            }
            addJavascriptInterface(Bridge(), "RemoteAndroid")
        }
        root.addView(webView, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        setContentView(root)

        val filter = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(btStateReceiver, filter, Context.RECEIVER_EXPORTED)
        } else {
            registerReceiver(btStateReceiver, filter)
        }

        requestBtPermissionsThenStart()
        webView.loadUrl("https://appassets.androidplatform.net/assets/remote/index.html")
    }

    private fun requestBtPermissionsThenStart() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val needed = listOf(Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_ADVERTISE)
                .filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
            if (needed.isNotEmpty()) {
                permissionLauncher.launch(needed.toTypedArray())
                return
            }
        }
        hid.start()
    }

    override fun onResume() {
        super.onResume()
        val sm = sensorManager ?: (getSystemService(Context.SENSOR_SERVICE) as SensorManager).also { sensorManager = it }
        sm.getDefaultSensor(Sensor.TYPE_GRAVITY)?.let { sm.registerListener(gravityListener, it, SensorManager.SENSOR_DELAY_UI) }
        pushState()
    }

    /** The gyroscope only runs while "Hold to point" is held, so it costs no battery otherwise. */
    private fun setAir(on: Boolean) = runOnUiThread {
        val sm = sensorManager ?: return@runOnUiThread
        if (on == airActive) return@runOnUiThread
        airActive = on
        if (on) {
            sm.getDefaultSensor(Sensor.TYPE_GRAVITY)?.let { sm.registerListener(gravityListener, it, SensorManager.SENSOR_DELAY_GAME) }
            sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE)?.let { sm.registerListener(gyroListener, it, 5_000) }
        } else {
            sm.unregisterListener(gyroListener)
        }
    }

    override fun onPause() {
        super.onPause()
        airActive = false
        sensorManager?.unregisterListener(gravityListener)
        sensorManager?.unregisterListener(gyroListener)
    }

    override fun onDestroy() {
        try { unregisterReceiver(btStateReceiver) } catch (_: Exception) { }
        if (isFinishing) {
            hid.stop()
            lg.shutdown()
        }
        super.onDestroy()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val isVolume = event.keyCode == KeyEvent.KEYCODE_VOLUME_UP || event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN
        if (isVolume && volumeKeysEnabled && targetConnected()) {
            if (event.action == KeyEvent.ACTION_DOWN) {
                media(if (event.keyCode == KeyEvent.KEYCODE_VOLUME_UP) "volup" else "voldown")
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    private fun targetConnected() = if (target == "bt") hid.isConnected else lg.status == LgTvClient.Status.READY

    private fun route(block: (Boolean) -> Unit) = block(target == "bt")

    private fun sendText(text: String) = route { bt -> if (bt) hid.type(text) else lg.insertText(text) }

    private fun sendKeyboardKey(name: String) {
        if (target == "bt") {
            HidKeys.parseCombo(name)?.let { hid.stroke(it) }
            return
        }
        when (name) {
            "backspace" -> lg.deleteChars(1)
            "enter" -> lg.sendEnter()
            "up" -> lg.button("UP")
            "down" -> lg.button("DOWN")
            "left" -> lg.button("LEFT")
            "right" -> lg.button("RIGHT")
            "esc" -> lg.button("BACK")
            "space" -> lg.insertText(" ")
            "tab" -> lg.button("RIGHT")
        }
    }

    private fun media(name: String) {
        if (target == "bt") {
            HidKeys.consumer[name]?.let { hid.consumer(it) }
            return
        }
        when (name) {
            "volup" -> lg.request("ssap://audio/volumeUp")
            "voldown" -> lg.request("ssap://audio/volumeDown")
            "mute" -> lg.button("MUTE")
            "playpause" -> { lg.button(if (lgPlaying) "PAUSE" else "PLAY"); lgPlaying = !lgPlaying }
            "next" -> lg.button("FASTFORWARD")
            "prev" -> lg.button("REWIND")
            "ffwd" -> lg.button("FASTFORWARD")
            "rewind" -> lg.button("REWIND")
            "stop" -> lg.button("STOP")
            "chup" -> lg.button("CHANNELUP")
            "chdown" -> lg.button("CHANNELDOWN")
            "power" -> lg.request("ssap://system/turnOff")
            "home" -> lg.button("HOME")
            "back" -> lg.button("BACK")
            "menu" -> lg.button("MENU")
            "info" -> lg.button("INFO")
            "search" -> lg.button("SEARCH")
        }
    }

    private fun dpad(name: String) {
        if (target == "bt") {
            val key = if (name == "ok") "enter" else name
            HidKeys.parseCombo(key)?.let { hid.stroke(it) }
        } else {
            lg.button(if (name == "ok") "ENTER" else name.uppercase())
        }
    }

    private fun pushState() {
        if (!webReady) return
        val state = JSONObject()
            .put("target", target)
            .put("bt", hid.stateJson())
            .put("lg", lg.stateJson())
            .put("gyro", sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE) != null)
        sendToUi("state", state)
    }

    private fun sendToUi(type: String, payload: Any) {
        val envelope = JSONObject().put("type", type).put("payload", payload).toString()
        runOnUiThread {
            webView.evaluateJavascript("window.__remoteReceive && window.__remoteReceive($envelope);", null)
        }
    }

    private fun buttonMask(name: String) = when (name) {
        "right" -> HidRemote.BUTTON_RIGHT
        "middle" -> HidRemote.BUTTON_MIDDLE
        else -> HidRemote.BUTTON_LEFT
    }

    inner class Bridge {
        @JavascriptInterface fun ready() { webReady = true; pushState() }

        @JavascriptInterface fun setTarget(t: String) {
            target = if (t == "lg") "lg" else "bt"
            pushState()
        }

        @JavascriptInterface fun move(dx: Float, dy: Float) = route { bt -> if (bt) hid.move(dx, dy) else lg.move(dx, dy) }

        @JavascriptInterface fun click(button: String) = route { bt ->
            if (bt) hid.click(buttonMask(button))
            else if (button == "right") lg.button("BACK") else lg.click()
        }

        @JavascriptInterface fun mouseButton(button: String, down: Boolean) {
            if (target == "bt") hid.setButton(buttonMask(button), down)
            else if (!down) lg.click()
        }

        @JavascriptInterface fun scroll(vertical: Int, horizontal: Int) = route { bt ->
            if (bt) hid.scroll(vertical, horizontal) else lg.scroll(-vertical, horizontal)
        }

        @JavascriptInterface fun key(combo: String) = sendKeyboardKey(combo)
        @JavascriptInterface fun text(value: String) = sendText(value)
        @JavascriptInterface fun media(name: String) = this@RemoteActivity.media(name)
        @JavascriptInterface fun dpad(name: String) = this@RemoteActivity.dpad(name)

        @JavascriptInterface fun lgButton(name: String) {
            if (target == "lg") lg.button(name) else HidKeys.parseCombo(name.lowercase())?.let { hid.stroke(it) }
        }

        @JavascriptInterface fun showKeyboard() = runOnUiThread { keyCapture.open() }
        @JavascriptInterface fun hideKeyboard() = runOnUiThread { keyCapture.close() }

        @JavascriptInterface fun airMouse(on: Boolean) = setAir(on)
        @JavascriptInterface fun setAirSensitivity(value: Float) { airSensitivity = value.coerceIn(4f, 80f) }
        @JavascriptInterface fun setVolumeKeys(on: Boolean) { volumeKeysEnabled = on }

        @JavascriptInterface fun haptic() = runOnUiThread {
            webView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        }

        @JavascriptInterface fun btConnect(address: String) = hid.connect(address)
        @JavascriptInterface fun btDisconnect() = hid.disconnect()

        @JavascriptInterface fun btEnable() = runOnUiThread {
            try { enableBtLauncher.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)) } catch (_: Exception) { }
        }

        @JavascriptInterface fun btDiscoverable() = runOnUiThread {
            hid.start()
            try {
                discoverableLauncher.launch(
                    Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE)
                        .putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 180)
                )
            } catch (_: Exception) { }
        }

        @JavascriptInterface fun btSettings() = runOnUiThread {
            startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS))
        }

        @JavascriptInterface fun lgConnect(ip: String) = lg.connect(ip)
        @JavascriptInterface fun lgDisconnect() = lg.disconnect()
        @JavascriptInterface fun lgLaunch(appId: String) = lg.launch(appId)

        @JavascriptInterface fun lgWake(mac: String) {
            Thread {
                val ok = LgTvClient.wakeOnLan(mac)
                sendToUi("toast", JSONObject().put("text", if (ok) "Wake signal sent. The TV can take a few seconds to turn on." else "Add the TV's MAC address to use Power on."))
            }.start()
        }

        @JavascriptInterface fun lgDiscover() {
            Thread {
                val ips = LgTvClient.discover(this@RemoteActivity)
                sendToUi("lgFound", JSONArray(ips))
            }.start()
        }

        @JavascriptInterface fun close() = runOnUiThread { finish() }
    }
}
