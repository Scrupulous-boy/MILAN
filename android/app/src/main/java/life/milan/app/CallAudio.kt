package life.milan.app

import android.content.Context
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.annotation.RequiresApi

/* MILAN-CALL-AUDIO: call audio routing - earpiece, speaker, Bluetooth (classic SCO and LE Audio) and wired headsets.
   Android 12 to 17 (17 manages SCO inside the audio framework): setCommunicationDevice. Older Android: Bluetooth SCO. */
object CallAudio {
    private var am: AudioManager? = null
    private var video = false
    private var cb: AudioDeviceCallback? = null
    private var userPicked = false
    private val BT = intArrayOf(AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_BLE_HEADSET)
    private val WIRED = intArrayOf(AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_USB_HEADSET)

    private fun devs(): List<AudioDeviceInfo> {
        val a = am ?: return emptyList()
        return try { if (Build.VERSION.SDK_INT >= 31) comm(a) else a.getDevices(AudioManager.GET_DEVICES_OUTPUTS).toList() } catch (e: Exception) { emptyList() }
    }
    @RequiresApi(31) private fun comm(a: AudioManager): List<AudioDeviceInfo> = a.availableCommunicationDevices
    @RequiresApi(31) private fun setComm(a: AudioManager, d: AudioDeviceInfo): Boolean = try { a.setCommunicationDevice(d) } catch (e: Exception) { false }
    @RequiresApi(31) private fun clearComm(a: AudioManager) { try { a.clearCommunicationDevice() } catch (e: Exception) { } }
    private fun find(types: IntArray): AudioDeviceInfo? = devs().firstOrNull { it.type in types }
    private fun deviceFor(r: String): AudioDeviceInfo? = when (r) {
        "bluetooth" -> find(BT); "wired" -> find(WIRED)
        "speaker" -> find(intArrayOf(AudioDeviceInfo.TYPE_BUILTIN_SPEAKER))
        else -> find(intArrayOf(AudioDeviceInfo.TYPE_BUILTIN_EARPIECE))
    }
    private fun scoOff(a: AudioManager) { try { if (a.isBluetoothScoOn) { a.isBluetoothScoOn = false; a.stopBluetoothSco() } } catch (e: Exception) { } }
    private fun fallback() = if (video) "speaker" else "earpiece"

    fun videoOn() { if (video) return; video = true; if (CallNav.route.value == "earpiece") set("speaker", false) }

    fun defaultRoute(): String = when { find(BT) != null -> "bluetooth"; find(WIRED) != null -> "wired"; else -> fallback() }

    fun start(ctx: Context, isVideo: Boolean) {
        val a = ctx.applicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am = a; video = isVideo; userPicked = false
        cb?.let { try { a.unregisterAudioDeviceCallback(it) } catch (e: Exception) { } }
        val c = object : AudioDeviceCallback() {
            override fun onAudioDevicesAdded(added: Array<out AudioDeviceInfo>?) { refresh(added?.any { it.type in BT || it.type in WIRED } == true) }
            override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>?) { refresh(false) }
        }
        cb = c
        try { a.registerAudioDeviceCallback(c, Handler(Looper.getMainLooper())) } catch (e: Exception) { }
        set(defaultRoute(), false)
    }

    /* a headset that appears takes over; a route that disappears falls back; a user's choice is kept otherwise */
    fun refresh(newHeadset: Boolean) {
        if (am == null) return
        val r = CallNav.route.value
        val gone = (r == "bluetooth" && find(BT) == null) || (r == "wired" && find(WIRED) == null)
        if (newHeadset || gone || !userPicked) set(defaultRoute(), false) else names()
    }

    fun set(route: String, user: Boolean = true) {
        val a = am ?: return
        if (user) userPicked = true
        var r = route
        if (Build.VERSION.SDK_INT >= 31) {
            val d = deviceFor(r) ?: run { r = fallback(); deviceFor(r) }
            if (d == null || !setComm(a, d)) { clearComm(a); a.isSpeakerphoneOn = r == "speaker" }
        } else {
            when (r) {
                "speaker" -> { scoOff(a); a.isSpeakerphoneOn = true }
                "bluetooth" -> {
                    if (find(BT) == null) { r = fallback(); scoOff(a); a.isSpeakerphoneOn = r == "speaker" }
                    else { a.isSpeakerphoneOn = false; try { a.startBluetoothSco(); a.isBluetoothScoOn = true } catch (e: Exception) { r = fallback(); a.isSpeakerphoneOn = r == "speaker" } }
                }
                else -> { scoOff(a); a.isSpeakerphoneOn = false }
            }
        }
        CallNav.route.value = r
        CallNav.speaker.value = r != "earpiece"
        CallEngine.updateProximity()
        names()
    }

    private fun names() {
        val b = find(BT)
        CallNav.btAvail.value = b != null
        CallNav.btName.value = try { b?.productName?.toString()?.trim().orEmpty() } catch (e: Exception) { "" }
    }

    fun next() {
        val base = if (find(WIRED) != null) "wired" else "earpiece"
        val opts = listOf(base, "speaker") + (if (find(BT) != null) listOf("bluetooth") else emptyList())
        val i = opts.indexOf(CallNav.route.value)
        set(opts[(if (i < 0) 0 else i + 1) % opts.size], true)
    }

    fun label(): String = labelOf(CallNav.route.value)
    fun routes(): List<String> { val base = if (find(WIRED) != null) "wired" else "earpiece"; return listOf(base, "speaker") + (if (find(BT) != null) listOf("bluetooth") else emptyList()) }
    fun labelOf(r: String): String = when (r) {
        "speaker" -> "Speaker"
        "bluetooth" -> CallNav.btName.value.ifEmpty { "Bluetooth" }.take(12)
        "wired" -> "Headset"
        else -> "Phone"
    }

    fun stop() {
        val a = am ?: return
        cb?.let { try { a.unregisterAudioDeviceCallback(it) } catch (e: Exception) { } }; cb = null
        if (Build.VERSION.SDK_INT >= 31) clearComm(a) else scoOff(a)
        try { a.isSpeakerphoneOn = false } catch (e: Exception) { }
        am = null; userPicked = false
        CallNav.route.value = "earpiece"; CallNav.btName.value = ""; CallNav.btAvail.value = false
    }
}
