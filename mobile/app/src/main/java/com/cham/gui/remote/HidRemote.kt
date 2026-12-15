package com.cham.gui.remote

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothHidDevice
import android.bluetooth.BluetoothHidDeviceAppSdpSettings
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Presents the phone to a paired host (Windows PC, Fire TV, Google TV) as a
 * composite Bluetooth keyboard + mouse + media remote using the Android HID Device profile.
 */
@SuppressLint("MissingPermission")
class HidRemote(
    context: Context,
    private val onChange: () -> Unit,
    private val onHostDisconnected: ((String) -> Unit)? = null
) {

    private val appContext = context.applicationContext
    private val adapter: BluetoothAdapter? =
        (appContext.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
    private val sender = Executors.newSingleThreadScheduledExecutor()

    private var hid: BluetoothHidDevice? = null
    private var registered = false
    private var host: BluetoothDevice? = null
    private var pendingConnect: String? = null
    private var buttons = 0
    private val heldKeys = LinkedHashSet<Int>()
    private var heldMods = 0

    private val moveLock = Any()
    private var pendingDx = 0f
    private var pendingDy = 0f
    private var moveQueued = false

    var lastError: String = ""
        private set

    val isSupported get() = adapter != null
    val isEnabled get() = adapter?.isEnabled == true
    val isConnected get() = registered && host != null

    private val callback = object : BluetoothHidDevice.Callback() {
        override fun onAppStatusChanged(pluggedDevice: BluetoothDevice?, isRegistered: Boolean) {
            registered = isRegistered
            if (!isRegistered) host = null
            if (isRegistered) {
                val target = pendingConnect
                pendingConnect = null
                if (target != null) connect(target)
                else if (pluggedDevice != null) hid?.connect(pluggedDevice)
            }
            onChange()
        }

        override fun onConnectionStateChanged(device: BluetoothDevice?, state: Int) {
            when (state) {
                BluetoothProfile.STATE_CONNECTED -> { host = device; lastError = "" }
                BluetoothProfile.STATE_DISCONNECTED -> if (host?.address == device?.address) {
                    val lostName = device?.let { safeName(it) } ?: "PC"
                    host = null
                    onHostDisconnected?.invoke(lostName)
                }
            }
            onChange()
        }

        override fun onGetReport(device: BluetoothDevice?, type: Byte, id: Byte, bufferSize: Int) {
            val size = when (id.toInt()) { ID_KEYBOARD -> 8; ID_MOUSE -> 5; else -> 2 }
            hid?.replyReport(device, type, id, ByteArray(size))
        }

        override fun onSetReport(device: BluetoothDevice?, type: Byte, id: Byte, data: ByteArray?) {
            hid?.reportError(device, BluetoothHidDevice.ERROR_RSP_SUCCESS)
        }
    }

    private val profileListener = object : BluetoothProfile.ServiceListener {
        override fun onServiceConnected(profile: Int, proxy: BluetoothProfile?) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            hid = proxy as? BluetoothHidDevice
            register()
        }

        override fun onServiceDisconnected(profile: Int) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            hid = null
            registered = false
            host = null
            onChange()
        }
    }

    fun start() {
        if (adapter == null || !adapter.isEnabled) {
            lastError = if (adapter == null) "This phone has no Bluetooth adapter." else "Turn on Bluetooth to use mouse and keyboard mode."
            onChange()
            return
        }
        if (hid == null) {
            try {
                adapter.getProfileProxy(appContext, profileListener, BluetoothProfile.HID_DEVICE)
            } catch (e: SecurityException) {
                lastError = "Allow Nearby devices permission for Cham GUI."
                onChange()
            }
        } else if (!registered) {
            register()
        }
    }

    private fun register() {
        val proxy = hid ?: return
        val sdp = BluetoothHidDeviceAppSdpSettings(
            "Cham Remote",
            "Z Fold6 mouse, keyboard and media remote",
            "Cham GUI",
            BluetoothHidDevice.SUBCLASS1_COMBO,
            DESCRIPTOR
        )
        try {
            val ok = proxy.registerApp(sdp, null, null, { it.run() }, callback)
            if (!ok) lastError = "Another app is already acting as a Bluetooth keyboard. Close it and retry."
        } catch (e: SecurityException) {
            lastError = "Allow Nearby devices permission for Cham GUI."
        }
        onChange()
    }

    fun stop() {
        try {
            host?.let { hid?.disconnect(it) }
            hid?.unregisterApp()
            hid?.let { adapter?.closeProfileProxy(BluetoothProfile.HID_DEVICE, it) }
        } catch (_: Exception) { }
        hid = null
        registered = false
        host = null
        sender.shutdownNow()
    }

    fun connect(address: String) {
        val proxy = hid
        if (proxy == null || !registered) {
            pendingConnect = address
            start()
            return
        }
        val device = try { adapter?.getRemoteDevice(address) } catch (_: Exception) { null } ?: return
        host?.let { if (it.address != address) proxy.disconnect(it) }
        val ok = proxy.connect(device)
        if (!ok) lastError = "Could not reach ${safeName(device)}. Make sure it is on and nearby."
        onChange()
    }

    fun disconnect() {
        host?.let { hid?.disconnect(it) }
    }

    fun devicesJson(): JSONArray {
        val out = JSONArray()
        val bonded = try { adapter?.bondedDevices.orEmpty() } catch (_: SecurityException) { emptySet() }
        bonded.sortedBy { rank(it) }.forEach { d ->
            out.put(
                JSONObject()
                    .put("name", safeName(d))
                    .put("address", d.address)
                    .put("kind", kind(d))
            )
        }
        return out
    }

    fun stateJson(): JSONObject = JSONObject()
        .put("supported", isSupported)
        .put("enabled", isEnabled)
        .put("registered", registered)
        .put("connected", host?.let { JSONObject().put("name", safeName(it)).put("address", it.address) } ?: JSONObject.NULL)
        .put("error", lastError)
        .put("devices", devicesJson())

    private fun send(id: Int, data: ByteArray) {
        val proxy = hid ?: return
        val dev = host ?: return
        try { proxy.sendReport(dev, id, data) } catch (_: Exception) { }
    }

    fun move(dx: Float, dy: Float) {
        synchronized(moveLock) {
            pendingDx += dx
            pendingDy += dy
            if (moveQueued) return
            moveQueued = true
        }
        sender.execute { flushMove() }
    }

    private fun flushMove() {
        var x: Int
        var y: Int
        synchronized(moveLock) {
            x = pendingDx.toInt()
            y = pendingDy.toInt()
            pendingDx -= x
            pendingDy -= y
            moveQueued = false
        }
        while (x != 0 || y != 0) {
            val sx = x.coerceIn(-127, 127)
            val sy = y.coerceIn(-127, 127)
            send(ID_MOUSE, byteArrayOf(buttons.toByte(), sx.toByte(), sy.toByte(), 0, 0))
            x -= sx
            y -= sy
        }
    }

    fun scroll(vertical: Int, horizontal: Int) = sender.execute {
        send(ID_MOUSE, byteArrayOf(buttons.toByte(), 0, 0, vertical.coerceIn(-127, 127).toByte(), horizontal.coerceIn(-127, 127).toByte()))
    }

    fun setButton(button: Int, down: Boolean) = sender.execute {
        buttons = if (down) buttons or button else buttons and button.inv()
        send(ID_MOUSE, byteArrayOf(buttons.toByte(), 0, 0, 0, 0))
    }

    fun click(button: Int) {
        setButton(button, true)
        sender.schedule({
            buttons = buttons and button.inv()
            send(ID_MOUSE, byteArrayOf(buttons.toByte(), 0, 0, 0, 0))
        }, 30, TimeUnit.MILLISECONDS)
    }

    fun stroke(stroke: HidKeys.Stroke) = sender.execute { pressAndRelease(stroke) }

    /** Holds or releases a key for racing/gamepad controls with up to 6-key rollover. */
    fun setKeyHeld(usage: Int, mods: Int, down: Boolean) = sender.execute {
        if (down) {
            if (mods != 0) heldMods = heldMods or mods
            if (usage != 0 && heldKeys.size < 6) heldKeys.add(usage)
        } else {
            if (mods != 0) heldMods = heldMods and mods.inv()
            if (usage != 0) heldKeys.remove(usage)
        }
        sendHeldKeyboardReport()
    }

    fun releaseAllKeys() = sender.execute {
        heldKeys.clear()
        heldMods = 0
        sendHeldKeyboardReport()
    }

    private fun sendHeldKeyboardReport() {
        val report = ByteArray(8)
        report[0] = heldMods.toByte()
        var idx = 2
        for (k in heldKeys) {
            if (idx >= 8) break
            report[idx++] = k.toByte()
        }
        send(ID_KEYBOARD, report)
    }

    private fun pressAndRelease(stroke: HidKeys.Stroke) {
        if (stroke.mods != 0 && stroke.usage == 0) {
            send(ID_KEYBOARD, byteArrayOf(stroke.mods.toByte(), 0, 0, 0, 0, 0, 0, 0))
        } else {
            if (stroke.mods != 0) {
                send(ID_KEYBOARD, byteArrayOf(stroke.mods.toByte(), 0, 0, 0, 0, 0, 0, 0))
                Thread.sleep(6)
            }
            send(ID_KEYBOARD, byteArrayOf(stroke.mods.toByte(), 0, stroke.usage.toByte(), 0, 0, 0, 0, 0))
        }
        Thread.sleep(12)
        send(ID_KEYBOARD, ByteArray(8))
        Thread.sleep(8)
    }

    fun type(text: String) = sender.execute {
        for (ch in text) {
            val s = HidKeys.forChar(ch) ?: continue
            pressAndRelease(s)
        }
    }

    fun consumer(usage: Int) = sender.execute {
        send(ID_CONSUMER, byteArrayOf((usage and 0xFF).toByte(), ((usage shr 8) and 0xFF).toByte()))
        Thread.sleep(40)
        send(ID_CONSUMER, byteArrayOf(0, 0))
    }

    private fun safeName(d: BluetoothDevice): String =
        try { d.name?.takeIf { it.isNotBlank() } ?: d.address } catch (_: SecurityException) { d.address }

    private fun kind(d: BluetoothDevice): String {
        val major = try { d.bluetoothClass?.majorDeviceClass } catch (_: SecurityException) { null }
        return when (major) {
            BluetoothClass.Device.Major.COMPUTER -> "computer"
            BluetoothClass.Device.Major.AUDIO_VIDEO -> "tv"
            BluetoothClass.Device.Major.PHONE -> "phone"
            BluetoothClass.Device.Major.PERIPHERAL -> "peripheral"
            else -> "other"
        }
    }

    private fun rank(d: BluetoothDevice) = when (kind(d)) { "computer" -> 0; "tv" -> 1; "other" -> 2; "phone" -> 3; else -> 4 }

    companion object {
        const val ID_KEYBOARD = 1
        const val ID_MOUSE = 2
        const val ID_CONSUMER = 3

        const val BUTTON_LEFT = 1
        const val BUTTON_RIGHT = 2
        const val BUTTON_MIDDLE = 4

        private fun b(vararg v: Int) = ByteArray(v.size) { v[it].toByte() }

        val DESCRIPTOR: ByteArray = b(
            // Keyboard, report 1: modifiers, reserved, 6 keys (+ LED output)
            0x05, 0x01, 0x09, 0x06, 0xA1, 0x01, 0x85, ID_KEYBOARD,
            0x05, 0x07, 0x19, 0xE0, 0x29, 0xE7, 0x15, 0x00, 0x25, 0x01, 0x75, 0x01, 0x95, 0x08, 0x81, 0x02,
            0x95, 0x01, 0x75, 0x08, 0x81, 0x01,
            0x95, 0x05, 0x75, 0x01, 0x05, 0x08, 0x19, 0x01, 0x29, 0x05, 0x91, 0x02,
            0x95, 0x01, 0x75, 0x03, 0x91, 0x01,
            0x95, 0x06, 0x75, 0x08, 0x15, 0x00, 0x25, 0x65, 0x05, 0x07, 0x19, 0x00, 0x29, 0x65, 0x81, 0x00,
            0xC0,
            // Mouse, report 2: 3 buttons, X, Y, wheel, horizontal pan
            0x05, 0x01, 0x09, 0x02, 0xA1, 0x01, 0x85, ID_MOUSE, 0x09, 0x01, 0xA1, 0x00,
            0x05, 0x09, 0x19, 0x01, 0x29, 0x03, 0x15, 0x00, 0x25, 0x01, 0x95, 0x03, 0x75, 0x01, 0x81, 0x02,
            0x95, 0x01, 0x75, 0x05, 0x81, 0x01,
            0x05, 0x01, 0x09, 0x30, 0x09, 0x31, 0x09, 0x38, 0x15, 0x81, 0x25, 0x7F, 0x75, 0x08, 0x95, 0x03, 0x81, 0x06,
            0x05, 0x0C, 0x0A, 0x38, 0x02, 0x15, 0x81, 0x25, 0x7F, 0x75, 0x08, 0x95, 0x01, 0x81, 0x06,
            0xC0, 0xC0,
            // Consumer control, report 3: one 16-bit usage
            0x05, 0x0C, 0x09, 0x01, 0xA1, 0x01, 0x85, ID_CONSUMER,
            0x15, 0x00, 0x26, 0xFF, 0x03, 0x19, 0x00, 0x2A, 0xFF, 0x03, 0x75, 0x10, 0x95, 0x01, 0x81, 0x00,
            0xC0
        )
    }
}
