package com.cham.gui

import android.app.Notification
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class ChamNotificationListener : NotificationListenerService() {

    companion object {
        @Volatile
        var instance: ChamNotificationListener? = null

        @Volatile
        var onNotificationsChanged: ((JSONObject) -> Unit)? = null

        @Volatile
        var onSecurityMotion: ((String, String) -> Unit)? = null

        @Volatile
        var onOtpDetected: ((String, String) -> Unit)? = null

        private val otpRegex = Regex("\\b(?:code|otp|pin|verification|passcode)[^0-9]{0,16}(\\d{4,8})\\b", RegexOption.IGNORE_CASE)
        private val fallbackSixDigit = Regex("\\b(\\d{6})\\b")

        fun buildSnapshot(): JSONObject {
            val svc = instance
            val items = JSONArray()
            val badgeCounts = JSONObject()
            var nowPlayingTitle: String? = null
            var nowPlayingArtist: String? = null
            var nowPlayingPkg: String? = null

            if (svc != null) {
                try {
                    val active = svc.activeNotifications ?: emptyArray()
                    val pm = svc.packageManager
                    val sorted = active.sortedByDescending { it.postTime }

                    for (sbn in sorted) {
                        val pkg = sbn.packageName ?: continue
                        if (pkg == svc.packageName) continue

                        val notif = sbn.notification ?: continue
                        val extras = notif.extras
                        val title = extras?.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
                        val text = extras?.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
                            .ifEmpty { extras?.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty() }

                        if (title.isEmpty() && text.isEmpty()) continue

                        // Capture active media for Samsung Now Bar
                        if (nowPlayingTitle == null &&
                            (notif.category == Notification.CATEGORY_TRANSPORT ||
                                pkg.contains("music") ||
                                pkg.contains("spotify") ||
                                pkg.contains("soundcloud") ||
                                pkg.contains("youtube"))
                        ) {
                            nowPlayingTitle = title
                            nowPlayingArtist = text
                            nowPlayingPkg = pkg
                        }

                        val appLabel = try {
                            val appInfo = pm.getApplicationInfo(pkg, 0)
                            pm.getApplicationLabel(appInfo).toString()
                        } catch (_: Exception) {
                            pkg.substringAfterLast('.')
                        }

                        if (!sbn.isOngoing) {
                            val prev = badgeCounts.optInt(pkg, 0)
                            badgeCounts.put(pkg, prev + 1)
                        }

                        if (items.length() < 25) {
                            items.put(
                                JSONObject()
                                    .put("key", sbn.key)
                                    .put("packageName", pkg)
                                    .put("appName", appLabel)
                                    .put("title", title.take(80))
                                    .put("text", text.take(140))
                                    .put("postTime", sbn.postTime)
                                    .put("ongoing", sbn.isOngoing)
                            )
                        }
                    }
                } catch (_: Exception) {
                    // Ignore transient listener disconnects.
                }
            }

            val nowPlaying = if (nowPlayingTitle != null) {
                JSONObject()
                    .put("title", nowPlayingTitle)
                    .put("artist", nowPlayingArtist ?: "")
                    .put("packageName", nowPlayingPkg ?: "")
            } else {
                JSONObject.NULL
            }

            return JSONObject()
                .put("connected", svc != null)
                .put("items", items)
                .put("badges", badgeCounts)
                .put("nowPlaying", nowPlaying)
        }

        fun dismissByKey(key: String) {
            try {
                instance?.cancelNotification(key)
            } catch (_: Exception) {
                // ignore
            }
        }

        fun clearAll() {
            try {
                instance?.cancelAllNotifications()
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
        notifyUi()
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (instance === this) instance = null
        notifyUi()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        super.onNotificationPosted(sbn)
        if (sbn != null) {
            try {
                val pkg = sbn.packageName.orEmpty().lowercase()
                val extras = sbn.notification?.extras
                val title = extras?.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
                val text = extras?.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
                val combined = "$title $text"
                val lower = combined.lowercase()

                // #6 Smart Home: Auto-Pop Camera on Nest Doorbell or Blink motion/ring
                if ((pkg.contains("nest") || pkg.contains("chromecast") || pkg.contains("blink")) &&
                    (lower.contains("motion") || lower.contains("doorbell") || lower.contains("person") || lower.contains("ring"))
                ) {
                    val feed = if (pkg.contains("blink")) "blink" else "nest"
                    onSecurityMotion?.invoke(feed, title.ifEmpty { "Motion Detected" })
                }

                // #9/#10 Auto 2FA / OTP Code Extractor
                if (!sbn.isOngoing && (lower.contains("code") || lower.contains("verif") || lower.contains("otp") || lower.contains("pin"))) {
                    val match = otpRegex.find(combined)?.groupValues?.getOrNull(1)
                        ?: fallbackSixDigit.find(combined)?.groupValues?.getOrNull(1)
                    if (!match.isNullOrEmpty()) {
                        onOtpDetected?.invoke(match, title.ifEmpty { "Verification Code" })
                    }
                }
            } catch (_: Exception) {
                // ignore
            }
        }
        notifyUi()
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        super.onNotificationRemoved(sbn)
        notifyUi()
    }

    private fun notifyUi() {
        onNotificationsChanged?.invoke(buildSnapshot())
    }
}
