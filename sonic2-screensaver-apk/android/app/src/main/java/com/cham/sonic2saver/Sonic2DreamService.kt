package com.cham.sonic2saver

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.service.dreams.DreamService
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader

class Sonic2DreamService : DreamService(), SensorEventListener {

    private var webView: WebView? = null
    private var sensorManager: SensorManager? = null
    private var tiltSensor: Sensor? = null
    private var lastSensorPushMs = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        isScreenBright = true

        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        tiltSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_GRAVITY)
            ?: sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val wv = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#071226"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = true
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }
        }
        webView = wv
        setContentView(wv)
        wv.loadUrl("https://appassets.androidplatform.net/assets/ui/index.html?mode=dream")
    }

    override fun onDreamingStarted() {
        super.onDreamingStarted()
        tiltSensor?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME)
        }
    }

    override fun onDreamingStopped() {
        sensorManager?.unregisterListener(this)
        super.onDreamingStopped()
    }

    override fun onDetachedFromWindow() {
        sensorManager?.unregisterListener(this)
        webView?.destroy()
        webView = null
        super.onDetachedFromWindow()
    }

    override fun onSensorChanged(event: SensorEvent) {
        val now = System.currentTimeMillis()
        if (now - lastSensorPushMs < 32L) return
        lastSensorPushMs = now
        val tx = (event.values[0] / 9.81f).coerceIn(-1f, 1f)
        val ty = (event.values[1] / 9.81f).coerceIn(-1f, 1f)
        webView?.post {
            webView?.evaluateJavascript("window.__setTilt && window.__setTilt($tx, $ty);", null)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
