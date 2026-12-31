package com.cham.rhel10study

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import java.util.Locale

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var pendingSpeak: Triple<String, Float, String>? = null
    @Volatile private var activeUtteranceId: String? = null

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        tts = TextToSpeech(this, this)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0D0F12"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0D0F12"))
            isFocusable = true
            isFocusableInTouchMode = true
            isClickable = true
            overScrollMode = View.OVER_SCROLL_NEVER

            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.setSupportZoom(false)
            settings.builtInZoomControls = false
            settings.displayZoomControls = false
            settings.textZoom = 100
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE

            setOnTouchListener { view, event ->
                if (event.action == MotionEvent.ACTION_DOWN || event.action == MotionEvent.ACTION_UP) {
                    if (!view.hasFocus()) {
                        view.requestFocus()
                    }
                }
                false
            }

            val bridge = StudyBridge(this@MainActivity)
            addJavascriptInterface(bridge, "RhelStudyBridge")
            addJavascriptInterface(bridge, "MobileImeBridge")
            addJavascriptInterface(bridge, "NativeTTS")

            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url ?: return false
                    val host = uri.host ?: ""
                    val scheme = uri.scheme ?: ""
                    if (host == "appassets.androidplatform.net" || scheme == "file") {
                        return false
                    }
                    if (scheme == "http" || scheme == "https") {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                        } catch (_: Exception) {
                        }
                        return true
                    }
                    return false
                }
            }
        }

        rootContainer.addView(webView)
        setContentView(rootContainer)

        // Android 15 (targetSdk 35) & Z Fold 6: apply exact system bar + IME bottom padding so keyboard never hides terminals
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val sysBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            val bottomPad = maxOf(sysBars.bottom, ime.bottom)
            view.setPadding(sysBars.left, sysBars.top, sysBars.right, bottomPad)
            val imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime())
            val imePx = if (imeVisible) ime.bottom else 0
            webView.post {
                webView.evaluateJavascript(
                    "if(window.__onAndroidImeChange){window.__onAndroidImeChange($imePx);}",
                    null
                )
            }
            WindowInsetsCompat.CONSUMED
        }

        webView.requestFocus(View.FOCUS_DOWN)
        webView.loadUrl("https://appassets.androidplatform.net/assets/ui/index.html")
    }

    private fun forceShowSoftKeyboard() {
        runOnUiThread {
            if (!::webView.isInitialized) return@runOnUiThread
            webView.isFocusable = true
            webView.isFocusableInTouchMode = true
            webView.requestFocusFromTouch()
            webView.requestFocus(View.FOCUS_DOWN)
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                window.insetsController?.show(WindowInsets.Type.ime())
            }
            webView.postDelayed({
                if (!::webView.isInitialized) return@postDelayed
                webView.requestFocus()
                imm.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    window.insetsController?.show(WindowInsets.Type.ime())
                }
            }, 55L)
        }
    }

    private fun forceHideSoftKeyboard() {
        runOnUiThread {
            if (!::webView.isInitialized) return@runOnUiThread
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.hideSoftInputFromWindow(webView.windowToken, 0)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                window.insetsController?.hide(WindowInsets.Type.ime())
            }
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.language = Locale.US
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                tts?.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
            }
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) {
                    val uid = utteranceId ?: return
                    if (uid == activeUtteranceId) {
                        activeUtteranceId = null
                        notifyJsTtsEnd(uid)
                    }
                }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    val uid = utteranceId ?: return
                    if (uid == activeUtteranceId) {
                        activeUtteranceId = null
                        notifyJsTtsEnd(uid)
                    }
                }
                override fun onError(utteranceId: String?, errorCode: Int) {
                    val uid = utteranceId ?: return
                    if (uid == activeUtteranceId) {
                        activeUtteranceId = null
                        notifyJsTtsEnd(uid)
                    }
                }
                override fun onStop(utteranceId: String?, interrupted: Boolean) {
                    // Intentionally do NOT fire notifyJsTtsEnd on stop/interrupt so cancelled utterances never skip ahead
                }
            })
            ttsReady = true
            pendingSpeak?.let { (txt, rate, uid) ->
                pendingSpeak = null
                speakNative(txt, rate, uid)
            }
        }
    }

    private fun notifyJsTtsEnd(utteranceId: String) {
        val safeId = utteranceId.replace("\\", "\\\\").replace("'", "\\'")
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(
                    "if(window.__onNativeTtsEnd){window.__onNativeTtsEnd('$safeId');}",
                    null
                )
            }
        }
    }

    private fun splitSpeechChunks(text: String, maxLen: Int = 1400): List<String> {
        val clean = text.replace(Regex("\\s+"), " ").trim()
        if (clean.isEmpty()) return emptyList()
        if (clean.length <= maxLen) return listOf(clean)
        val out = mutableListOf<String>()
        var start = 0
        while (start < clean.length) {
            var end = minOf(start + maxLen, clean.length)
            if (end < clean.length) {
                val period = clean.lastIndexOf(". ", end)
                val qmark = clean.lastIndexOf("? ", end)
                val bang = clean.lastIndexOf("! ", end)
                val bestBreak = maxOf(period, qmark, bang)
                if (bestBreak > start + 200) {
                    end = bestBreak + 1
                } else {
                    val sp = clean.lastIndexOf(' ', end)
                    if (sp > start + 200) end = sp
                }
            }
            val part = clean.substring(start, end).trim()
            if (part.isNotEmpty()) out.add(part)
            start = end
        }
        return out
    }

    private fun speakNative(text: String, rate: Float, utteranceId: String) {
        runOnUiThread {
            if (!ttsReady) {
                pendingSpeak = Triple(text, rate, utteranceId)
                return@runOnUiThread
            }
            val chunks = splitSpeechChunks(text, 320)
            if (chunks.isEmpty()) {
                notifyJsTtsEnd(utteranceId)
                return@runOnUiThread
            }
            val clampedRate = rate.coerceIn(0.5f, 2.0f)
            tts?.setSpeechRate(clampedRate)
            activeUtteranceId = utteranceId
            val params = Bundle().apply {
                putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, android.media.AudioManager.STREAM_MUSIC)
            }
            chunks.forEachIndexed { idx, chunk ->
                val mode = if (idx == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
                val uid = if (idx == chunks.lastIndex) utteranceId else "${utteranceId}_part_$idx"
                tts?.speak(chunk, mode, params, uid)
            }
        }
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK && ::webView.isInitialized) {
            webView.evaluateJavascript(
                "window.__handleAndroidBack ? window.__handleAndroidBack() : false"
            ) { result ->
                if (result != "true") {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            }
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    inner class StudyBridge(private val ctx: Context) {
        @JavascriptInterface
        fun showKeyboard() {
            forceShowSoftKeyboard()
        }

        @JavascriptInterface
        fun hideKeyboard() {
            forceHideSoftKeyboard()
        }

        @JavascriptInterface
        fun speak(text: String) {
            speakNative(text, 1.0f, "study_tts")
        }

        @JavascriptInterface
        fun speakEx(text: String, rate: Float, utteranceId: String) {
            speakNative(text, rate, utteranceId)
        }

        @JavascriptInterface
        fun stopSpeaking() {
            pendingSpeak = null
            activeUtteranceId = null
            runOnUiThread { tts?.stop() }
        }

        @JavascriptInterface
        fun setKeepScreenOn(keepOn: Boolean) {
            runOnUiThread {
                if (keepOn) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }
        }

        @JavascriptInterface
        fun haptic(kind: String) {
            try {
                val duration = if (kind == "success") 35L else 14L
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                    vm.defaultVibrator.vibrate(
                        VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE)
                    )
                } else {
                    @Suppress("DEPRECATION")
                    val v = ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                    v.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE))
                }
            } catch (_: Exception) {
            }
        }

        @JavascriptInterface
        fun copyText(text: String) {
            try {
                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("study_cmd", text))
            } catch (_: Exception) {
            }
        }
    }
}
