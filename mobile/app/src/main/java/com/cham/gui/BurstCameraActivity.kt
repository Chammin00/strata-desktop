package com.cham.gui

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.ImageFormat
import android.graphics.SurfaceTexture
import android.graphics.drawable.GradientDrawable
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.ImageReader
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.provider.MediaStore
import android.util.Size
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.atomic.AtomicInteger

/**
 * Shake-triggered native Camera2 burst camera.
 * Opens straight into live preview, lets AF/AE settle briefly, then automatically
 * captures 10 consecutive JPEGs directly into Pictures/ChamBurst (Gallery).
 */
class BurstCameraActivity : AppCompatActivity() {

    private lateinit var textureView: TextureView
    private lateinit var statusLabel: TextView
    private lateinit var subLabel: TextView
    private lateinit var flashOverlay: View
    private lateinit var actionRow: LinearLayout
    private lateinit var cancelBtn: Button

    private val uiHandler = Handler(Looper.getMainLooper())
    private var bgThread: HandlerThread? = null
    private var bgHandler: Handler? = null

    private var cameraDevice: CameraDevice? = null
    private var captureSession: CameraCaptureSession? = null
    private var imageReader: ImageReader? = null
    private var sensorOrientation: Int = 90
    private var captureSize: Size = Size(1920, 1080)

    private var burstTarget = 10
    private var shotsRequested = 0
    private val shotsSaved = AtomicInteger(0)
    private var burstActive = false
    private var batchStamp = ""

    private val cameraPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            if (textureView.isAvailable) openCamera()
        } else {
            Toast.makeText(this, "Camera permission required for Shake Burst.", Toast.LENGTH_LONG).show()
            finish()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        burstTarget = intent.getIntExtra("burst_count", 10).coerceIn(1, 30)

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
        }

        textureView = TextureView(this)
        root.addView(
            textureView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        flashOverlay = View(this).apply {
            setBackgroundColor(Color.WHITE)
            alpha = 0f
            isClickable = false
        }
        root.addView(
            flashOverlay,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        val hudBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(40, 28, 40, 28)
            background = GradientDrawable().apply {
                setColor(0xCC16181C.toInt())
                cornerRadius = 36f
                setStroke(2, 0xFFC9A45C.toInt())
            }
        }

        statusLabel = TextView(this).apply {
            text = "PREPARING $burstTarget-SHOT BURST..."
            setTextColor(0xFFF2EFE9.toInt())
            textSize = 18f
            gravity = Gravity.CENTER
        }
        subLabel = TextView(this).apply {
            text = "Hold steady — saving to Gallery / ChamBurst"
            setTextColor(0xFFB3ADA3.toInt())
            textSize = 13f
            gravity = Gravity.CENTER
        }
        hudBox.addView(statusLabel)
        hudBox.addView(subLabel)

        val hudParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.TOP or Gravity.CENTER_HORIZONTAL
        ).apply {
            topMargin = 110
        }
        root.addView(hudBox, hudParams)

        actionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            visibility = View.GONE
        }

        val moreBtn = makePillButton("Take $burstTarget More", 0xFFC9A45C.toInt(), 0xFF16181C.toInt()) {
            startBurstSequence()
        }
        val galleryBtn = makePillButton("Gallery", 0xFF2B2E35.toInt(), 0xFFF2EFE9.toInt()) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, MediaStore.Images.Media.EXTERNAL_CONTENT_URI))
            } catch (_: Exception) { }
            finish()
        }
        val doneBtn = makePillButton("Done", 0xFF2B2E35.toInt(), 0xFFF2EFE9.toInt()) {
            finish()
        }
        actionRow.addView(moreBtn)
        actionRow.addView(galleryBtn)
        actionRow.addView(doneBtn)

        val bottomBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }
        cancelBtn = makePillButton("Cancel", 0xFFE05A5A.toInt(), 0xFFFFFFFF.toInt()) {
            burstActive = false
            uiHandler.removeCallbacksAndMessages(null)
            finish()
        }
        bottomBox.addView(cancelBtn)
        bottomBox.addView(actionRow)

        val bottomParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        ).apply {
            bottomMargin = 110
        }
        root.addView(bottomBox, bottomParams)

        setContentView(root)

        textureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
                ensurePermissionAndOpen()
            }
            override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}
            override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean = true
            override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
        }
    }

    private fun makePillButton(label: String, bgColor: Int, fgColor: Int, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            setTextColor(fgColor)
            textSize = 14f
            isAllCaps = false
            setPadding(42, 20, 42, 20)
            background = GradientDrawable().apply {
                setColor(bgColor)
                cornerRadius = 999f
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = 12
                marginEnd = 12
            }
            setOnClickListener { onClick() }
        }
    }

    override fun onResume() {
        super.onResume()
        startBackgroundThread()
        if (textureView.isAvailable) {
            ensurePermissionAndOpen()
        }
    }

    override fun onPause() {
        burstActive = false
        uiHandler.removeCallbacksAndMessages(null)
        closeCamera()
        stopBackgroundThread()
        super.onPause()
    }

    private fun startBackgroundThread() {
        if (bgThread != null) return
        bgThread = HandlerThread("ChamBurstCamera").also { it.start() }
        bgHandler = Handler(bgThread!!.looper)
    }

    private fun stopBackgroundThread() {
        bgThread?.quitSafely()
        try {
            bgThread?.join(500)
        } catch (_: InterruptedException) { }
        bgThread = null
        bgHandler = null
    }

    private fun ensurePermissionAndOpen() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            openCamera()
        } else {
            cameraPermLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    @SuppressLint("MissingPermission")
    private fun openCamera() {
        if (cameraDevice != null) return
        try {
            val mgr = getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val camId = mgr.cameraIdList.firstOrNull { id ->
                mgr.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
            } ?: mgr.cameraIdList.firstOrNull() ?: run {
                Toast.makeText(this, "No camera found.", Toast.LENGTH_SHORT).show()
                finish()
                return
            }

            val chars = mgr.getCameraCharacteristics(camId)
            sensorOrientation = chars.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
            val map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
            val jpegSizes = map?.getOutputSizes(ImageFormat.JPEG)?.toList().orEmpty()
            // Pick a fast, crisp JPEG resolution (<= 2560px wide) so 10-shot burst completes smoothly.
            captureSize = jpegSizes
                .filter { it.width <= 2560 && it.height <= 1920 }
                .maxByOrNull { it.width * it.height }
                ?: jpegSizes.minByOrNull { it.width * it.height }
                ?: Size(1920, 1080)

            imageReader = ImageReader.newInstance(captureSize.width, captureSize.height, ImageFormat.JPEG, 4).apply {
                setOnImageAvailableListener({ reader ->
                    val image = reader.acquireLatestImage() ?: return@setOnImageAvailableListener
                    try {
                        val buffer = image.planes[0].buffer
                        val bytes = ByteArray(buffer.remaining())
                        buffer.get(bytes)
                        val idx = shotsSaved.incrementAndGet()
                        saveJpegToGallery(bytes, idx)
                        uiHandler.post {
                            if (idx >= burstTarget && !burstActive) {
                                onBurstFinished(idx)
                            }
                        }
                    } catch (_: Exception) {
                        // ignore single-frame write error
                    } finally {
                        image.close()
                    }
                }, bgHandler)
            }

            mgr.openCamera(camId, object : CameraDevice.StateCallback() {
                override fun onOpened(camera: CameraDevice) {
                    cameraDevice = camera
                    createPreviewSession()
                }
                override fun onDisconnected(camera: CameraDevice) {
                    camera.close()
                    cameraDevice = null
                }
                override fun onError(camera: CameraDevice, error: Int) {
                    camera.close()
                    cameraDevice = null
                    uiHandler.post {
                        Toast.makeText(this@BurstCameraActivity, "Camera error ($error).", Toast.LENGTH_SHORT).show()
                        finish()
                    }
                }
            }, bgHandler)
        } catch (e: Exception) {
            Toast.makeText(this, "Could not open camera: ${e.message}", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    @Suppress("DEPRECATION")
    private fun createPreviewSession() {
        val cam = cameraDevice ?: return
        val reader = imageReader ?: return
        val st = textureView.surfaceTexture ?: return
        st.setDefaultBufferSize(captureSize.width.coerceAtMost(1920), captureSize.height.coerceAtMost(1080))
        val previewSurface = Surface(st)

        try {
            val previewBuilder = cam.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                addTarget(previewSurface)
                set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE)
                set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON)
            }

            cam.createCaptureSession(
                listOf(previewSurface, reader.surface),
                object : CameraCaptureSession.StateCallback() {
                    override fun onConfigured(session: CameraCaptureSession) {
                        if (cameraDevice == null) return
                        captureSession = session
                        try {
                            session.setRepeatingRequest(previewBuilder.build(), null, bgHandler)
                        } catch (_: Exception) { }
                        uiHandler.postDelayed({ startBurstSequence() }, 450L)
                    }
                    override fun onConfigureFailed(session: CameraCaptureSession) {
                        uiHandler.post {
                            Toast.makeText(this@BurstCameraActivity, "Camera preview failed.", Toast.LENGTH_SHORT).show()
                            finish()
                        }
                    }
                },
                bgHandler
            )
        } catch (_: Exception) {
            finish()
        }
    }

    private fun startBurstSequence() {
        if (cameraDevice == null || captureSession == null) return
        burstActive = true
        shotsRequested = 0
        shotsSaved.set(0)
        batchStamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        actionRow.visibility = View.GONE
        cancelBtn.visibility = View.VISIBLE
        statusLabel.text = "BURST 0 / $burstTarget"
        subLabel.text = "Auto-capturing $burstTarget photos..."
        captureNextShot()
    }

    private fun captureNextShot() {
        if (!burstActive) return
        val cam = cameraDevice ?: return
        val session = captureSession ?: return
        val reader = imageReader ?: return

        shotsRequested++
        val shotNum = shotsRequested

        try {
            val captureBuilder = cam.createCaptureRequest(CameraDevice.TEMPLATE_STILL_CAPTURE).apply {
                addTarget(reader.surface)
                set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE)
                set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON)
                set(CaptureRequest.JPEG_ORIENTATION, computeJpegOrientation())
                set(CaptureRequest.JPEG_QUALITY, 90.toByte())
            }
            session.capture(captureBuilder.build(), null, bgHandler)
            uiHandler.post {
                statusLabel.text = "BURST $shotNum / $burstTarget"
                textureView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                flashOverlay.alpha = 0.55f
                flashOverlay.animate().alpha(0f).setDuration(110L).start()
            }
        } catch (_: Exception) { }

        if (shotNum < burstTarget) {
            uiHandler.postDelayed({ captureNextShot() }, 350L)
        } else {
            burstActive = false
            uiHandler.postDelayed({
                if (shotsSaved.get() >= burstTarget || !burstActive) {
                    onBurstFinished(shotsSaved.get().coerceAtLeast(shotNum))
                }
            }, 500L)
        }
    }

    private fun onBurstFinished(total: Int) {
        statusLabel.text = "SAVED $total PHOTOS"
        subLabel.text = "Saved in Gallery → Pictures / ChamBurst"
        cancelBtn.visibility = View.GONE
        actionRow.visibility = View.VISIBLE
    }

    private fun computeJpegOrientation(): Int {
        @Suppress("DEPRECATION")
        val rot = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            display?.rotation ?: Surface.ROTATION_0
        } else {
            windowManager.defaultDisplay.rotation
        }
        val deviceDegrees = when (rot) {
            Surface.ROTATION_90 -> 90
            Surface.ROTATION_180 -> 180
            Surface.ROTATION_270 -> 270
            else -> 0
        }
        return (sensorOrientation - deviceDegrees + 360) % 360
    }

    private fun saveJpegToGallery(bytes: ByteArray, index: Int) {
        val fileName = "CHAM_BURST_${batchStamp}_${index.toString().padStart(2, '0')}.jpg"
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/ChamBurst")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }
        }
        val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return
        contentResolver.openOutputStream(uri)?.use { out ->
            out.write(bytes)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            values.clear()
            values.put(MediaStore.Images.Media.IS_PENDING, 0)
            contentResolver.update(uri, values, null, null)
        }
    }

    private fun closeCamera() {
        try { captureSession?.close() } catch (_: Exception) { }
        captureSession = null
        try { cameraDevice?.close() } catch (_: Exception) { }
        cameraDevice = null
        try { imageReader?.close() } catch (_: Exception) { }
        imageReader = null
    }
}
