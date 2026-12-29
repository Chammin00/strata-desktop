package com.cham.gui

import android.Manifest
import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.annotation.SuppressLint
import android.app.ActivityOptions
import android.app.PendingIntent
import android.content.ClipData
import android.content.ClipDescription
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Point
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityWindowInfo
import android.view.inputmethod.InputMethodManager
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.roundToInt

class ChamGestureAccessibilityService : AccessibilityService() {

    private var lastObservedPkg: String = ""
    private var inTerminalSession: Boolean = false
    private var savedDailyIme: String? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var dropSourceView: View? = null

    enum class DropZone {
        RIGHT,
        BOTTOM,
        BOTTOM_RIGHT_FROM_SIDE,
        BOTTOM_RIGHT_FROM_STACK
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString()?.trim().orEmpty()
        if (pkg.isEmpty() || pkg == lastObservedPkg) return
        if (IGNORED_OVERLAY_PACKAGES.contains(pkg) || pkg.contains("inputmethod") || pkg.contains("keyboard")) return

        lastObservedPkg = pkg
        handleAutoTerminalKeyboard(pkg)
    }

    private fun handleAutoTerminalKeyboard(pkg: String) {
        if (!isAutoTerminalKeyboardEnabled(this)) return
        if (!hasWriteSecureSettings(this)) return

        val isTerminal = TERMINAL_PACKAGES.contains(pkg)
        if (isTerminal == inTerminalSession) return

        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return
        val enabledImes = try {
            imm.enabledInputMethodList
        } catch (_: Exception) {
            emptyList()
        }
        val currentIme = try {
            Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD).orEmpty()
        } catch (_: Exception) {
            ""
        }

        if (isTerminal) {
            val terminalIme = enabledImes.firstOrNull { TERMINAL_IME_PACKAGES.contains(it.packageName) }?.id
                ?: return
            if (currentIme.isNotEmpty() && !TERMINAL_IME_PACKAGES.any { currentIme.startsWith("$it/") }) {
                savedDailyIme = currentIme
            }
            if (currentIme != terminalIme) {
                try {
                    Settings.Secure.putString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD, terminalIme)
                    inTerminalSession = true
                } catch (_: Exception) {
                    // Permission revoked or blocked by OEM policy.
                }
            } else {
                inTerminalSession = true
            }
        } else {
            inTerminalSession = false
            val preferredDaily = enabledImes.firstOrNull { it.packageName == GBOARD_PACKAGE }?.id
                ?: savedDailyIme?.takeIf { id -> enabledImes.any { it.id == id } }
                ?: enabledImes.firstOrNull { !TERMINAL_IME_PACKAGES.contains(it.packageName) }?.id
                ?: return
            if (currentIme != preferredDaily) {
                try {
                    Settings.Secure.putString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD, preferredDaily)
                } catch (_: Exception) {
                    // Ignore if blocked.
                }
            }
        }
    }

    override fun onInterrupt() {
        // No-op
    }

    override fun onDestroy() {
        mainHandler.removeCallbacksAndMessages(null)
        removeDropSource()
        super.onDestroy()
        if (instance === this) {
            instance = null
        }
    }

    private fun screenBounds(): Rect {
        val wm = getSystemService(WindowManager::class.java)
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                wm.maximumWindowMetrics.bounds
            } else {
                val dm = resources.displayMetrics
                Rect(0, 0, dm.widthPixels, dm.heightPixels)
            }
        } catch (_: Exception) {
            val dm = resources.displayMetrics
            Rect(0, 0, dm.widthPixels, dm.heightPixels)
        }
    }

    private fun removeDropSource() {
        val v = dropSourceView ?: return
        dropSourceView = null
        runCatching { getSystemService(WindowManager::class.java).removeViewImmediate(v) }
    }

    /**
     * Performs the exact same system global app-drag drop that Samsung One UI's Taskbar and
     * Edge Panel use to snap an app into Top/Bottom 50/50 split or a 3-Way Tri-Screen quarter.
     * Drops strictly into outer edge / corner split zones (never the center Pop-up View zone).
     */
    @SuppressLint("ClickableViewAccessibility")
    private fun performAppDrop(targetIntent: Intent, zone: DropZone, attempt: Int = 0) {
        removeDropSource()
        val screen = screenBounds()
        val w = screen.width().toFloat().coerceAtLeast(360f)
        val h = screen.height().toFloat().coerceAtLeast(640f)

        val (fromPt, toPt) = when (zone) {
            DropZone.RIGHT -> Point((w * 0.48f).roundToInt(), (h * 0.50f).roundToInt()) to
                Point((w * 0.90f).roundToInt(), (h * 0.50f).roundToInt())
            DropZone.BOTTOM -> Point((w * 0.50f).roundToInt(), (h * 0.46f).roundToInt()) to
                Point((w * 0.50f).roundToInt(), (h * 0.90f).roundToInt())
            DropZone.BOTTOM_RIGHT_FROM_SIDE -> Point((w * 0.52f).roundToInt(), (h * 0.44f).roundToInt()) to
                Point((w * 0.78f).roundToInt(), (h * 0.88f).roundToInt())
            DropZone.BOTTOM_RIGHT_FROM_STACK -> Point((w * 0.46f).roundToInt(), (h * 0.54f).roundToInt()) to
                Point((w * 0.88f).roundToInt(), (h * 0.78f).roundToInt())
        }

        val piOptions = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ActivityOptions.makeBasic()
                .setPendingIntentBackgroundActivityStartMode(
                    ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED
                )
                .toBundle()
        } else {
            null
        }
        val reqCode = dropReqCounter.incrementAndGet()
        val pending = PendingIntent.getActivity(
            this,
            reqCode,
            Intent(targetIntent).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            piOptions
        )
        val clip = ClipData(
            ClipDescription("Cham Split", arrayOf(MIME_APPLICATION_ACTIVITY)),
            ClipData.Item(
                Intent()
                    .putExtra(EXTRA_PENDING_INTENT, pending)
                    .putExtra(Intent.EXTRA_USER, Process.myUserHandle())
            )
        )

        val sizePx = (48 * resources.displayMetrics.density).roundToInt().coerceAtLeast(64)
        var dragging = false
        val source = object : View(this) {
            override fun onTouchEvent(event: MotionEvent): Boolean {
                if (event.actionMasked == MotionEvent.ACTION_DOWN && !dragging) {
                    dragging = startDragAndDrop(clip, InvisibleShadow(), null, View.DRAG_FLAG_GLOBAL)
                }
                return true
            }
        }
        source.setBackgroundColor(Color.argb(1, 0, 0, 0))

        val lp = WindowManager.LayoutParams(
            sizePx,
            sizePx,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = fromPt.x - sizePx / 2
            y = fromPt.y - sizePx / 2
            title = "Cham Split Drop"
        }

        val wm = getSystemService(WindowManager::class.java)
        if (runCatching { wm.addView(source, lp) }.isFailure) return
        dropSourceView = source

        val pressStroke = GestureDescription.StrokeDescription(
            Path().apply { moveTo(fromPt.x.toFloat(), fromPt.y.toFloat()) },
            0L,
            DROP_PRESS_MS,
            true
        )

        fun carryOrRetry(waitedMs: Long) {
            if (dropSourceView !== source) return
            if (!dragging && waitedMs < DROP_DRAG_WAIT_MS) {
                mainHandler.postDelayed({ carryOrRetry(waitedMs + DROP_DRAG_POLL_MS) }, DROP_DRAG_POLL_MS)
                return
            }
            if (!dragging) {
                // Release held finger and retry once
                val release = pressStroke.continueStroke(
                    Path().apply { moveTo(fromPt.x.toFloat(), fromPt.y.toFloat()) },
                    0L,
                    30L,
                    false
                )
                dispatchGesture(GestureDescription.Builder().addStroke(release).build(), null, null)
                removeDropSource()
                if (attempt < 2) {
                    mainHandler.postDelayed({ performAppDrop(targetIntent, zone, attempt + 1) }, 260L)
                }
                return
            }
            val carry = pressStroke.continueStroke(
                Path().apply {
                    moveTo(fromPt.x.toFloat(), fromPt.y.toFloat())
                    lineTo(toPt.x.toFloat(), toPt.y.toFloat())
                },
                0L,
                DROP_CARRY_MS,
                true
            )
            val holdRelease = carry.continueStroke(
                Path().apply {
                    moveTo(toPt.x.toFloat(), toPt.y.toFloat())
                    lineTo(toPt.x.toFloat() + 1f, toPt.y.toFloat())
                },
                0L,
                DROP_HOLD_MS,
                false
            )
            dispatchGesture(
                GestureDescription.Builder().addStroke(carry).build(),
                object : GestureResultCallback() {
                    override fun onCompleted(gestureDescription: GestureDescription?) {
                        dispatchGesture(GestureDescription.Builder().addStroke(holdRelease).build(), null, null)
                    }
                },
                null
            )
            mainHandler.postDelayed({ removeDropSource() }, DROP_CARRY_MS + DROP_HOLD_MS + 650L)
        }

        var pressed = false
        val startPress = Runnable {
            if (pressed || dropSourceView !== source) return@Runnable
            pressed = true
            dispatchGesture(
                GestureDescription.Builder().addStroke(pressStroke).build(),
                object : GestureResultCallback() {
                    override fun onCompleted(gestureDescription: GestureDescription?) {
                        carryOrRetry(0L)
                    }

                    override fun onCancelled(gestureDescription: GestureDescription?) {
                        removeDropSource()
                        if (attempt < 2) {
                            mainHandler.postDelayed({ performAppDrop(targetIntent, zone, attempt + 1) }, 260L)
                        }
                    }
                },
                null
            )
        }

        waitUntilOverlayListed(source, fromPt, 0L) { startPress.run() }
    }

    private fun waitUntilOverlayListed(source: View, pt: Point, waitedMs: Long, then: () -> Unit) {
        if (dropSourceView !== source) return
        val rect = Rect()
        val listed = runCatching { windows }.getOrNull().orEmpty().any { win ->
            win.type == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY &&
                rect.also { win.getBoundsInScreen(it) }.contains(pt.x, pt.y)
        }
        when {
            listed -> source.postDelayed(then, 36L)
            waitedMs >= 650L -> then()
            else -> mainHandler.postDelayed({ waitUntilOverlayListed(source, pt, waitedMs + 20L, then) }, 20L)
        }
    }

    private class InvisibleShadow : View.DragShadowBuilder() {
        override fun onProvideShadowMetrics(outShadowSize: Point, outShadowTouchPoint: Point) {
            outShadowSize.set(1, 1)
            outShadowTouchPoint.set(0, 0)
        }

        override fun onDrawShadow(canvas: Canvas) = Unit
    }

    companion object {
        const val PREFS_NAME = "cham_gui_prefs"
        const val KEY_AUTO_TERMINAL_KB = "auto_terminal_kb"
        const val GBOARD_PACKAGE = "com.google.android.inputmethod.latin"
        const val UNEXPECTED_KB_PACKAGE = "juloo.keyboard2"
        const val HACKERS_KB_PACKAGE = "org.pocketworkstation.pckeyboard"

        val TERMINAL_IME_PACKAGES = setOf(
            UNEXPECTED_KB_PACKAGE,
            HACKERS_KB_PACKAGE,
            "juloo.keyboard2.debug"
        )

        val TERMINAL_PACKAGES = setOf(
            "com.cham.rhel10study",
            "com.cham.certguide",
            "com.cham.certstudio3d",
            "com.cham.secplussim",
            "com.cham.awsstudy",
            "com.cham.learningstudio",
            "com.cham.shelldeck",
            "com.scripting.zerotohero",
            "com.termux",
            "com.server.auditor.ssh.client",
            "com.sonelli.juicessh",
            "org.connectbot",
            "com.termoneplus",
            "jackpal.androidterm"
        )

        private val IGNORED_OVERLAY_PACKAGES = setOf(
            "com.android.systemui",
            "android",
            "com.samsung.android.app.cocktailbarservice",
            "com.samsung.android.honeyboard",
            GBOARD_PACKAGE,
            UNEXPECTED_KB_PACKAGE,
            HACKERS_KB_PACKAGE
        )

        @Volatile
        var instance: ChamGestureAccessibilityService? = null

        fun isEnabled(): Boolean = instance != null

        fun hasWriteSecureSettings(ctx: Context): Boolean =
            ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.WRITE_SECURE_SETTINGS
            ) == PackageManager.PERMISSION_GRANTED

        fun isAutoTerminalKeyboardEnabled(ctx: Context): Boolean =
            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getBoolean(KEY_AUTO_TERMINAL_KB, true)

        fun setAutoTerminalKeyboardEnabled(ctx: Context, enabled: Boolean) {
            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_AUTO_TERMINAL_KB, enabled)
                .apply()
        }

        fun getKeyboardStatusJson(ctx: Context): JSONObject {
            val imm = ctx.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            val installedImes = try {
                imm?.inputMethodList.orEmpty()
            } catch (_: Exception) {
                emptyList()
            }
            val enabledImes = try {
                imm?.enabledInputMethodList.orEmpty()
            } catch (_: Exception) {
                emptyList()
            }
            val currentImeId = try {
                Settings.Secure.getString(ctx.contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD).orEmpty()
            } catch (_: Exception) {
                ""
            }
            val currentInfo = installedImes.firstOrNull { it.id == currentImeId }
            val currentLabel = try {
                currentInfo?.loadLabel(ctx.packageManager)?.toString()?.trim().orEmpty()
            } catch (_: Exception) {
                ""
            }.ifEmpty {
                when {
                    currentImeId.contains("latin") -> "Gboard"
                    currentImeId.contains("honeyboard") -> "Samsung Keyboard"
                    currentImeId.contains("keyboard2") -> "Unexpected Keyboard"
                    currentImeId.contains("pckeyboard") -> "Hacker's Keyboard"
                    else -> "System Keyboard"
                }
            }

            val hasGboard = installedImes.any { it.packageName == GBOARD_PACKAGE } ||
                ctx.packageManager.getLaunchIntentForPackage(GBOARD_PACKAGE) != null
            val gboardEnabled = enabledImes.any { it.packageName == GBOARD_PACKAGE }
            val hasUnexpected = installedImes.any { it.packageName == UNEXPECTED_KB_PACKAGE } ||
                ctx.packageManager.getLaunchIntentForPackage(UNEXPECTED_KB_PACKAGE) != null
            val unexpectedEnabled = enabledImes.any { it.packageName == UNEXPECTED_KB_PACKAGE }
            val hasHackers = installedImes.any { it.packageName == HACKERS_KB_PACKAGE }

            return JSONObject()
                .put("activeLabel", currentLabel)
                .put("activeId", currentImeId)
                .put("hasGboard", hasGboard)
                .put("gboardEnabled", gboardEnabled)
                .put("hasUnexpected", hasUnexpected)
                .put("unexpectedEnabled", unexpectedEnabled)
                .put("hasHackers", hasHackers)
                .put("accessibilityEnabled", isEnabled())
                .put("canAutoSwitch", hasWriteSecureSettings(ctx))
                .put("autoTerminalEnabled", isAutoTerminalKeyboardEnabled(ctx))
        }

        fun takeSystemScreenshot(): Boolean {
            val svc = instance ?: return false
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                svc.performGlobalAction(GLOBAL_ACTION_TAKE_SCREENSHOT)
            } else {
                false
            }
        }

        fun expandQuickSettings(): Boolean {
            val svc = instance ?: return false
            return try {
                svc.performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS)
            } catch (_: Exception) {
                false
            }
        }

        fun expandNotifications(): Boolean {
            val svc = instance ?: return false
            return try {
                svc.performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
            } catch (_: Exception) {
                false
            }
        }

        fun lockScreen(): Boolean {
            val svc = instance ?: return false
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                try {
                    svc.performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
                } catch (_: Exception) {
                    false
                }
            } else {
                false
            }
        }

        fun goHome(): Boolean {
            val svc = instance ?: return false
            return try {
                svc.performGlobalAction(GLOBAL_ACTION_HOME)
            } catch (_: Exception) {
                false
            }
        }

        private const val MIME_APPLICATION_ACTIVITY = "application/vnd.android.activity"
        private const val EXTRA_PENDING_INTENT = "android.intent.extra.PENDING_INTENT"
        private const val DROP_PRESS_MS = 70L
        private const val DROP_DRAG_WAIT_MS = 180L
        private const val DROP_DRAG_POLL_MS = 20L
        private const val DROP_CARRY_MS = 240L
        private const val DROP_HOLD_MS = 220L
        private val dropReqCounter = AtomicInteger(7000)

        fun dropAppIntoZone(targetIntent: Intent, zone: DropZone, delayMs: Long = 0L): Boolean {
            val svc = instance ?: return false
            svc.mainHandler.postDelayed({
                instance?.performAppDrop(targetIntent, zone)
            }, delayMs.coerceAtLeast(0L))
            return true
        }

        fun openAccessibilityDetails(context: Context) {
            val component = ComponentName(context, ChamGestureAccessibilityService::class.java).flattenToString()
            if (Build.MANUFACTURER.equals("samsung", ignoreCase = true)) {
                val details = Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                    .putExtra(Intent.EXTRA_COMPONENT_NAME, component)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (runCatching { context.startActivity(details); true }.getOrDefault(false)) return
            }
            val fallback = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                .putExtra(":settings:fragment_args_key", component)
                .putExtra(":settings:show_fragment_args", Bundle().apply { putString(":settings:fragment_args_key", component) })
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { context.startActivity(fallback) }
        }

        fun openRecents(): Boolean {
            val svc = instance ?: return false
            return try {
                svc.performGlobalAction(GLOBAL_ACTION_RECENTS)
            } catch (_: Exception) {
                false
            }
        }
    }
}
