package com.cham.gui.remote

import android.content.Context
import android.net.wifi.WifiManager
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.SocketTimeoutException
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

/**
 * Direct phone-to-LG webOS link (SSAP over WebSocket). Gives the Magic Remote pointer,
 * d-pad buttons, text entry, volume, app launch, power off and Wake-on-LAN power on.
 */
class LgTvClient(context: Context, private val onChange: () -> Unit) {

    enum class Status { IDLE, CONNECTING, AWAITING_ACCEPT, READY, ERROR }

    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences("cham_remote_lg", Context.MODE_PRIVATE)
    private val ticker = Executors.newSingleThreadScheduledExecutor()

    // LG TVs use a self-signed certificate on port 3001; this client only ever talks to a LAN TV the user picked.
    private val trustAll = object : X509TrustManager {
        override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
        override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
    }
    private val http: OkHttpClient = run {
        val ssl = SSLContext.getInstance("TLS").apply { init(null, arrayOf<TrustManager>(trustAll), SecureRandom()) }
        OkHttpClient.Builder()
            .sslSocketFactory(ssl.socketFactory, trustAll)
            .hostnameVerifier { _, _ -> true }
            .connectTimeout(4, TimeUnit.SECONDS)
            .pingInterval(20, TimeUnit.SECONDS)
            .build()
    }

    @Volatile var status = Status.IDLE
        private set
    @Volatile var ip: String = ""
        private set
    @Volatile var message: String = ""
        private set
    @Volatile var pointerReady = false
        private set

    private var main: WebSocket? = null
    private var pointer: WebSocket? = null
    private var triedPlain = false
    private var nextId = 1
    private var generation = 0

    private val moveLock = Any()
    private var pendingDx = 0f
    private var pendingDy = 0f
    private var moveQueued = false

    fun stateJson(): JSONObject = JSONObject()
        .put("status", status.name.lowercase())
        .put("ip", ip)
        .put("pointer", pointerReady)
        .put("message", message)

    fun connect(targetIp: String) {
        disconnect()
        ip = targetIp.trim()
        if (ip.isEmpty()) return
        triedPlain = false
        status = Status.CONNECTING
        message = "Connecting to $ip"
        onChange()
        open("wss://$ip:3001")
    }

    private fun open(url: String) {
        val gen = ++generation
        main = http.newWebSocket(Request.Builder().url(url).build(), object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (gen != generation) return
                webSocket.send(registerMessage().toString())
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (gen != generation) return
                handleMain(text)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (gen != generation) return
                if (!triedPlain && status == Status.CONNECTING) {
                    triedPlain = true
                    open("ws://$ip:3000")
                    return
                }
                status = Status.ERROR
                pointerReady = false
                message = "Can't reach the TV at $ip. Check that it's on, on the same Wi-Fi, and that LG Connect Apps is enabled."
                onChange()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (gen != generation) return
                status = Status.IDLE
                pointerReady = false
                onChange()
            }
        })
    }

    private fun registerMessage(): JSONObject {
        val manifest = JSONObject(appContext.assets.open("remote/lg-manifest.json").bufferedReader().use { it.readText() })
        val payload = JSONObject()
            .put("forcePairing", false)
            .put("pairingType", "PROMPT")
            .put("manifest", manifest)
        prefs.getString("key_$ip", null)?.let { payload.put("client-key", it) }
        return JSONObject().put("type", "register").put("id", "register_0").put("payload", payload)
    }

    private fun handleMain(text: String) {
        val msg = try { JSONObject(text) } catch (_: Exception) { return }
        val type = msg.optString("type")
        val id = msg.optString("id")
        val payload = msg.optJSONObject("payload")
        when {
            type == "registered" -> {
                payload?.optString("client-key")?.takeIf { it.isNotEmpty() }?.let {
                    prefs.edit().putString("key_$ip", it).apply()
                }
                status = Status.READY
                message = "Connected to LG TV"
                onChange()
                request("ssap://com.webos.service.networkinput/getPointerInputSocket", null, "pointer")
            }
            type == "response" && id == "register_0" && payload?.optString("pairingType") == "PROMPT" -> {
                status = Status.AWAITING_ACCEPT
                message = "Select Accept on the TV screen to pair."
                onChange()
            }
            type == "response" && id == "pointer" -> {
                val path = payload?.optString("socketPath").orEmpty()
                if (path.isNotEmpty()) openPointer(path)
            }
            type == "error" && id == "register_0" -> {
                status = Status.ERROR
                message = "The TV declined pairing. Try again and select Accept on the TV."
                prefs.edit().remove("key_$ip").apply()
                onChange()
            }
        }
    }

    private fun openPointer(path: String) {
        val gen = generation
        pointer = http.newWebSocket(Request.Builder().url(path).build(), object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (gen != generation) return
                pointerReady = true
                onChange()
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (gen != generation) return
                pointerReady = false
                onChange()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (gen != generation) return
                pointerReady = false
                onChange()
            }
        })
    }

    fun disconnect() {
        generation++
        try { pointer?.close(1000, null) } catch (_: Exception) { }
        try { main?.close(1000, null) } catch (_: Exception) { }
        pointer = null
        main = null
        pointerReady = false
        if (status != Status.IDLE) {
            status = Status.IDLE
            message = ""
            onChange()
        }
    }

    fun shutdown() {
        disconnect()
        ticker.shutdownNow()
    }

    fun request(uri: String, payload: JSONObject? = null, id: String? = null) {
        val ws = main ?: return
        val msg = JSONObject()
            .put("type", "request")
            .put("id", id ?: "req_${nextId++}")
            .put("uri", uri)
        if (payload != null) msg.put("payload", payload)
        ws.send(msg.toString())
    }

    private fun pointerSend(frame: String) {
        pointer?.send(frame)
    }

    fun move(dx: Float, dy: Float) {
        synchronized(moveLock) {
            pendingDx += dx
            pendingDy += dy
            if (moveQueued) return
            moveQueued = true
        }
        ticker.schedule({
            val x: Int
            val y: Int
            synchronized(moveLock) {
                x = pendingDx.toInt()
                y = pendingDy.toInt()
                pendingDx -= x
                pendingDy -= y
                moveQueued = false
            }
            if (x != 0 || y != 0) pointerSend("type:move\ndx:$x\ndy:$y\ndown:0\n\n")
        }, 12, TimeUnit.MILLISECONDS)
    }

    fun click() = pointerSend("type:click\n\n")

    fun scroll(dy: Int, dx: Int) = pointerSend("type:scroll\ndx:$dx\ndy:$dy\n\n")

    fun button(name: String) = pointerSend("type:button\nname:$name\n\n")

    fun insertText(text: String) =
        request("ssap://com.webos.service.ime/insertText", JSONObject().put("text", text).put("replace", 0))

    fun deleteChars(count: Int) =
        request("ssap://com.webos.service.ime/deleteCharacters", JSONObject().put("count", count))

    fun sendEnter() = request("ssap://com.webos.service.ime/sendEnterKey")

    fun launch(appId: String) = request("ssap://system.launcher/launch", JSONObject().put("id", appId))

    fun toast(text: String) = request("ssap://system.notifications/createToast", JSONObject().put("message", text))

    companion object {
        fun wakeOnLan(mac: String): Boolean {
            val clean = mac.replace(Regex("[^0-9a-fA-F]"), "")
            if (clean.length != 12) return false
            val macBytes = ByteArray(6) { clean.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
            val packet = ByteArray(102)
            for (i in 0 until 6) packet[i] = 0xFF.toByte()
            for (r in 0 until 16) System.arraycopy(macBytes, 0, packet, 6 + r * 6, 6)
            return try {
                DatagramSocket().use { s ->
                    s.broadcast = true
                    val addr = InetAddress.getByName("255.255.255.255")
                    repeat(3) {
                        s.send(DatagramPacket(packet, packet.size, addr, 9))
                        s.send(DatagramPacket(packet, packet.size, addr, 7))
                    }
                }
                true
            } catch (_: Exception) {
                false
            }
        }

        /** SSDP search for LG webOS second-screen service. Returns list of IPs. Blocking (~3 s). */
        fun discover(context: Context): List<String> {
            val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            val lock = wifi?.createMulticastLock("cham-remote-ssdp")?.apply { setReferenceCounted(false); acquire() }
            val found = linkedSetOf<String>()
            try {
                DatagramSocket().use { s ->
                    s.soTimeout = 700
                    val query = (
                        "M-SEARCH * HTTP/1.1\r\n" +
                            "HOST: 239.255.255.250:1900\r\n" +
                            "MAN: \"ssdp:discover\"\r\n" +
                            "MX: 2\r\n" +
                            "ST: urn:lge-com:service:webos-second-screen:1\r\n\r\n"
                        ).toByteArray()
                    val group = InetAddress.getByName("239.255.255.250")
                    repeat(2) { s.send(DatagramPacket(query, query.size, group, 1900)) }
                    val buf = ByteArray(2048)
                    val deadline = System.currentTimeMillis() + 3000
                    while (System.currentTimeMillis() < deadline) {
                        try {
                            val p = DatagramPacket(buf, buf.size)
                            s.receive(p)
                            val body = String(p.data, 0, p.length)
                            if (body.contains("webos", ignoreCase = true) || body.contains("LGE", ignoreCase = true)) {
                                p.address?.hostAddress?.let { found.add(it) }
                            }
                        } catch (_: SocketTimeoutException) { }
                    }
                }
            } catch (_: Exception) {
            } finally {
                try { lock?.release() } catch (_: Exception) { }
            }
            return found.toList()
        }
    }
}
