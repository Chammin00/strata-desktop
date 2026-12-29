package com.cham.gui

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.Toast

/**
 * Opaque, resizable non-HOME trampoline activity that forms true native 50/50 equal split-screen
 * pairs on Samsung One UI / Android 12L+ without triggering floating Pop-up View windows.
 *
 * Why a separate activity is required:
 * - MainActivity carries CATEGORY_HOME, so Android/One UI will not place it into a split pane.
 * - ActivityOptions.setLaunchBounds() requests Freeform / Samsung Pop-up View instead of split.
 * - By opening App B with FLAG_ACTIVITY_LAUNCH_ADJACENT from this normal foreground activity,
 *   One UI immediately snaps this activity to one 50% half and App B to the other 50% half.
 *   App A then launches into this activity's own 50% half and this trampoline finishes cleanly.
 * - For Top/Bottom (vertical) and 3-Way Tri-Screen layouts, ChamGestureAccessibilityService
 *   performs One UI's native system app-drag drop onto the exact Bottom / Bottom-Right zone.
 */
class SplitPairActivity : Activity() {

    private val main = Handler(Looper.getMainLooper())
    private var firstIntent: Intent? = null
    private var secondIntent: Intent? = null
    private var thirdIntent: Intent? = null
    private var layoutMode: String = LAYOUT_SIDE
    private var started = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) {
            leave()
            return
        }

        val firstRaw = intent.getStringExtra(EXTRA_FIRST)?.trim().orEmpty()
        val secondRaw = intent.getStringExtra(EXTRA_SECOND)?.trim().orEmpty()
        val thirdRaw = intent.getStringExtra(EXTRA_THIRD)?.trim().orEmpty()
        layoutMode = intent.getStringExtra(EXTRA_LAYOUT)?.trim().orEmpty().ifEmpty { LAYOUT_SIDE }

        val usedPkgs = LinkedHashSet<String>()
        val a = resolveTargetIntent(this, firstRaw, usedPkgs)
        val b = if (secondRaw.isNotEmpty()) resolveTargetIntent(this, secondRaw, usedPkgs) else null
        val c = if (thirdRaw.isNotEmpty()) resolveTargetIntent(this, thirdRaw, usedPkgs) else null

        if (a == null) {
            Toast.makeText(this, "Could not launch first app in split", Toast.LENGTH_SHORT).show()
            leave()
            return
        }

        if (b == null) {
            runCatching { startActivity(a) }
            leave()
            return
        }

        val isLargeScreen = resources.configuration.smallestScreenWidthDp >= LARGE_SCREEN_DP
        if (!isLargeScreen) {
            // Cover screen: One UI supports Top/Bottom split via system drop when Accessibility is on.
            if (ChamGestureAccessibilityService.isEnabled()) {
                runCatching { startActivity(a) }
                ChamGestureAccessibilityService.dropAppIntoZone(
                    b,
                    ChamGestureAccessibilityService.DropZone.BOTTOM,
                    delayMs = DROP_AFTER_APP1_MS
                )
                if (c != null) {
                    Toast.makeText(this, "Cover screen supports 2-Way Top/Bottom · Unfold for 3-Way", Toast.LENGTH_SHORT).show()
                }
            } else {
                runCatching { startActivity(a) }
                Toast.makeText(this, "Unfold Z Fold 6 for equal 50/50 split", Toast.LENGTH_SHORT).show()
            }
            leave()
            return
        }

        firstIntent = a
        secondIntent = b
        thirdIntent = c
    }

    override fun onEnterAnimationComplete() {
        super.onEnterAnimationComplete()
        executeSplit()
    }

    override fun onResume() {
        super.onResume()
        window.decorView.postDelayed({ executeSplit() }, SHOWN_FALLBACK_MS)
    }

    private fun executeSplit() {
        if (started || isFinishing) return
        val a = firstIntent ?: return
        val b = secondIntent ?: return
        val c = thirdIntent
        started = true

        val a11yReady = ChamGestureAccessibilityService.isEnabled()

        // Vertical Top/Bottom (equal 50/50 stacked, plus optional 3rd pane bottom-right 25%)
        if (layoutMode == LAYOUT_STACK && a11yReady) {
            runCatching { startActivity(a) }
            ChamGestureAccessibilityService.dropAppIntoZone(
                b,
                ChamGestureAccessibilityService.DropZone.BOTTOM,
                delayMs = DROP_AFTER_APP1_MS
            )
            if (c != null) {
                ChamGestureAccessibilityService.dropAppIntoZone(
                    c,
                    ChamGestureAccessibilityService.DropZone.BOTTOM_RIGHT_FROM_STACK,
                    delayMs = DROP_THIRD_FROM_STACK_MS
                )
            }
            leave()
            return
        }

        // Horizontal Side-by-Side (true native 50/50 Left | Right via LAUNCH_ADJACENT — NO launchBounds!)
        val adjacentB = Intent(b).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)
        }
        runCatching { startActivity(adjacentB) }

        // Wait for One UI to snap the equal 50/50 split, then place App A into our own 50% pane.
        main.postDelayed({
            runCatching {
                startActivity(Intent(a).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
            }
            if (c != null) {
                if (a11yReady) {
                    ChamGestureAccessibilityService.dropAppIntoZone(
                        c,
                        ChamGestureAccessibilityService.DropZone.BOTTOM_RIGHT_FROM_SIDE,
                        delayMs = DROP_THIRD_FROM_SIDE_MS
                    )
                } else {
                    Toast.makeText(
                        applicationContext,
                        "50/50 split active · Enable Cham Accessibility once for auto 3rd pane",
                        Toast.LENGTH_LONG
                    ).show()
                }
            } else if (layoutMode == LAYOUT_STACK) {
                Toast.makeText(
                    applicationContext,
                    "50/50 split active · Enable Cham Accessibility once for auto Top/Bottom",
                    Toast.LENGTH_LONG
                ).show()
            }
            leave()
        }, SPLIT_SETTLE_MS)
    }

    private fun leave() {
        finish()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE, 0, 0)
        } else {
            @Suppress("DEPRECATION")
            overridePendingTransition(0, 0)
        }
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    companion object {
        const val EXTRA_FIRST = "cham_split_first"
        const val EXTRA_SECOND = "cham_split_second"
        const val EXTRA_THIRD = "cham_split_third"
        const val EXTRA_LAYOUT = "cham_split_layout"
        const val LAYOUT_SIDE = "side"
        const val LAYOUT_STACK = "stack"

        private const val LARGE_SCREEN_DP = 600
        private const val SHOWN_FALLBACK_MS = 140L
        private const val SPLIT_SETTLE_MS = 480L
        private const val DROP_AFTER_APP1_MS = 700L
        private const val DROP_THIRD_FROM_SIDE_MS = 850L
        private const val DROP_THIRD_FROM_STACK_MS = 1850L

        fun launch(
            context: Context,
            first: String,
            second: String?,
            third: String?,
            layout: String = LAYOUT_SIDE
        ) {
            val intent = Intent(context, SplitPairActivity::class.java).apply {
                putExtra(EXTRA_FIRST, first)
                if (!second.isNullOrBlank()) putExtra(EXTRA_SECOND, second)
                if (!third.isNullOrBlank()) putExtra(EXTRA_THIRD, third)
                putExtra(EXTRA_LAYOUT, if (layout == LAYOUT_STACK) LAYOUT_STACK else LAYOUT_SIDE)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
            }
            context.startActivity(intent)
        }

        fun resolveTargetIntent(
            context: Context,
            rawTarget: String,
            usedPackages: MutableSet<String>
        ): Intent? {
            val target = rawTarget.removePrefix("android-app://").trim()
            if (target.isEmpty()) return null
            val pm = context.packageManager

            val base: Intent? = if (target.startsWith("http://") || target.startsWith("https://")) {
                Intent(Intent.ACTION_VIEW, Uri.parse(target))
            } else {
                pm.getLaunchIntentForPackage(target)
                    ?: when (target) {
                        "com.google.android.youtube" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com"))
                        "com.google.android.apps.youtube.music" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://music.youtube.com"))
                        "com.google.android.apps.youtube.creator" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://studio.youtube.com"))
                        "com.google.android.apps.maps" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://maps.google.com"))
                        "com.samsung.android.app.notes" -> pm.getLaunchIntentForPackage("com.google.android.keep")
                        "com.google.android.apps.bard" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://gemini.google.com"))
                        "com.google.android.apps.docs" -> Intent(Intent.ACTION_VIEW, Uri.parse("https://drive.google.com"))
                        else -> null
                    }
            }

            if (base == null) return null

            base.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

            // If two panes resolve to the same package (e.g., two Chrome web apps), force a distinct
            // window/task instance so both halves render independently instead of collapsing into one tab.
            val resolvedPkg = runCatching { base.resolveActivity(pm)?.packageName }.getOrNull()
                ?: base.`package`
                ?: target
            if (usedPackages.contains(resolvedPkg)) {
                base.addFlags(Intent.FLAG_ACTIVITY_MULTIPLE_TASK or Intent.FLAG_ACTIVITY_NEW_DOCUMENT)
            } else {
                usedPackages.add(resolvedPkg)
            }
            return base
        }
    }
}
