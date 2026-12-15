package com.ios26.os

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class IOS26NotificationListener : NotificationListenerService() {

    companion object {
        @Volatile
        var instance: IOS26NotificationListener? = null

        fun getActiveNotificationsJson(context: Context): String {
            val svc = instance ?: return "[]"
            val pm = context.packageManager
            val arr = JSONArray()
            val fmt = SimpleDateFormat("h:mm a", Locale.getDefault())

            try {
                val list: Array<StatusBarNotification> = svc.activeNotifications ?: emptyArray()
                list.take(20).forEach { sbn ->
                    if (sbn.packageName == context.packageName) return@forEach
                    val extras = sbn.notification.extras
                    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
                    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
                    if (title.isEmpty() && text.isEmpty()) return@forEach

                    val appLabel = try {
                        val ai = pm.getApplicationInfo(sbn.packageName, 0)
                        pm.getApplicationLabel(ai).toString()
                    } catch (_: Exception) {
                        sbn.packageName
                    }

                    arr.put(
                        JSONObject().apply {
                            put("id", sbn.key)
                            put("packageName", sbn.packageName)
                            put("appName", appLabel)
                            put("title", title.ifEmpty { appLabel })
                            put("body", text)
                            put("timestamp", fmt.format(Date(sbn.postTime)))
                        }
                    )
                }
            } catch (_: Exception) {
            }
            return arr.toString()
        }

        fun dismissByKey(key: String) {
            try {
                instance?.cancelNotification(key)
            } catch (_: Exception) {
            }
        }

        fun getNowPlayingJson(context: Context): String {
            val svc = instance ?: return "{}"
            return try {
                val msm = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
                    ?: return "{}"
                val cn = ComponentName(context, IOS26NotificationListener::class.java)
                val controllers: List<MediaController> = msm.getActiveSessions(cn)
                val active = controllers.firstOrNull {
                    it.playbackState?.state == PlaybackState.STATE_PLAYING
                } ?: controllers.firstOrNull() ?: return "{}"

                val meta = active.metadata
                val title = meta?.getString(MediaMetadata.METADATA_KEY_TITLE).orEmpty()
                val artist = meta?.getString(MediaMetadata.METADATA_KEY_ARTIST).orEmpty()
                val album = meta?.getString(MediaMetadata.METADATA_KEY_ALBUM).orEmpty()
                val playing = active.playbackState?.state == PlaybackState.STATE_PLAYING

                JSONObject().apply {
                    put("active", title.isNotEmpty() || playing)
                    put("playing", playing)
                    put("title", title.ifEmpty { "Media Playing" })
                    put("artist", artist.ifEmpty { active.packageName })
                    put("album", album)
                    put("packageName", active.packageName)
                }.toString()
            } catch (_: Exception) {
                "{}"
            }
        }

        fun sendMediaAction(context: Context, action: String): Boolean {
            val svc = instance ?: return false
            return try {
                val msm = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
                    ?: return false
                val cn = ComponentName(context, IOS26NotificationListener::class.java)
                val controller = msm.getActiveSessions(cn).firstOrNull() ?: return false
                val controls = controller.transportControls
                when (action) {
                    "play" -> controls.play()
                    "pause" -> controls.pause()
                    "toggle" -> {
                        if (controller.playbackState?.state == PlaybackState.STATE_PLAYING) {
                            controls.pause()
                        } else {
                            controls.play()
                        }
                    }
                    "next" -> controls.skipToNext()
                    "prev" -> controls.skipToPrevious()
                    else -> return false
                }
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (instance === this) instance = null
    }
}
