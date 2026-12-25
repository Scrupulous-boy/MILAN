package life.milan.app

import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.ui.draw.rotate
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.fadeOut
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.foundation.border
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MoreHoriz
import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import org.webrtc.ScreenCapturerAndroid
import org.webrtc.RtpSender
import org.webrtc.RtpReceiver
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.rounded.ScreenShare
import androidx.compose.material.icons.rounded.StopScreenShare
import android.os.Build
import androidx.compose.material.icons.rounded.Bluetooth
import androidx.compose.material.icons.rounded.Headset
import android.os.PowerManager
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.Dp
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import kotlin.math.roundToInt
import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.CallEnd
import androidx.compose.material.icons.rounded.Cameraswitch
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.MicOff
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material.icons.rounded.VideocamOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RendererCommon
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoSource
import org.webrtc.VideoTrack

/* MILAN-CALLS: voice and video calls between friends with WebRTC */

object CallNav {
    val state = mutableStateOf("idle")
    var callId = ""
    val peerDid = mutableStateOf(""); val peerName = mutableStateOf(""); val video = mutableStateOf(false)
    val muted = mutableStateOf(false); val speaker = mutableStateOf(false); val camOff = mutableStateOf(false)
    val startedAt = mutableStateOf(0L); val remoteVideo = mutableStateOf(false); val localReady = mutableStateOf(false)
    val mini = mutableStateOf(false)
    val route = mutableStateOf("earpiece"); val btName = mutableStateOf(""); val btAvail = mutableStateOf(false)
    val sharing = mutableStateOf(false); val needCam = mutableStateOf(false)
    val ipProtected = mutableStateOf(false)
    val ringing = mutableStateOf(false)
}

object CallEngine {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var factory: PeerConnectionFactory? = null
    var egl: EglBase? = null; private set
    private var pc: PeerConnection? = null
    private var audioSrc: AudioSource? = null
    private var audioTrack: AudioTrack? = null
    private var videoSrc: VideoSource? = null
    var localVideo: VideoTrack? = null; private set
    var remoteVideoTrack: VideoTrack? = null; private set
    private var capturer: CameraVideoCapturer? = null
    private var helper: SurfaceTextureHelper? = null
    private var ice: List<PeerConnection.IceServer> = emptyList()
    private val pendingIce = mutableListOf<IceCandidate>()
    private var remoteSet = false
    private var wantOffer = false
    private var pendingOffer: JSONObject? = null
    private var app: Context? = null
    private var ring: Ringtone? = null
    /* MILAN-GROUP-BRIDGE: GroupCall reuses this engine's factory, camera and microphone, so a call can grow without hanging up */
    fun groupFactory(): PeerConnectionFactory? = factory
    fun groupAudio(): AudioTrack? = audioTrack
    fun groupVideo(): VideoTrack? = localVideo
    fun groupIce(): List<PeerConnection.IceServer> = ice
    fun groupSetIceJson(a: JSONArray?) { val l = parseIce(a); if (l.isNotEmpty()) ice = l }
    fun groupPrepare(ctx: Context, video: Boolean) { init(ctx); if (audioTrack == null) startMedia(video); CallNav.localReady.value = localVideo != null }
    fun groupDetach() { try { pc?.close() } catch (e: Exception) { }; pc = null; remoteVideoTrack = null; CallNav.remoteVideo.value = false; stopRing() }

    private open class Sdp(val ok: (SessionDescription?) -> Unit = {}) : SdpObserver {
        override fun onCreateSuccess(d: SessionDescription?) { ok(d) }
        override fun onSetSuccess() {}
        override fun onCreateFailure(e: String?) {}
        override fun onSetFailure(e: String?) {}
    }

    private fun init(ctx: Context) {
        val c = ctx.applicationContext
        app = c
        if (factory != null) return
        PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(c).createInitializationOptions())
        val e = EglBase.create(); egl = e
        factory = PeerConnectionFactory.builder()
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(e.eglBaseContext, true, true))
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(e.eglBaseContext))
            .createPeerConnectionFactory()
    }

    private fun toast(msg: String) { app?.let { Toast.makeText(it, msg, Toast.LENGTH_SHORT).show() } }

    private fun parseIce(a: JSONArray?): List<PeerConnection.IceServer> {
        if (a == null) return emptyList()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { o ->
            val u = o.optJSONArray("urls")
            val urls = if (u != null) (0 until u.length()).map { u.optString(it) } else listOf(o.optString("urls"))
            PeerConnection.IceServer.builder(urls).setUsername(o.optString("username")).setPassword(o.optString("credential")).createIceServer()
        }
    }

    private fun startMedia(video: Boolean) {
        val f = factory ?: return
        val ctx = app ?: return
        audioSrc = f.createAudioSource(MediaConstraints())
        audioTrack = f.createAudioTrack("milan-a", audioSrc)
        if (video) {
            try {
                val en = Camera2Enumerator(ctx)
                val name = en.deviceNames.firstOrNull { en.isFrontFacing(it) } ?: en.deviceNames.firstOrNull()
                val e = egl
                if (name != null && e != null) {
                    val cap = en.createCapturer(name, null)
                    val h = SurfaceTextureHelper.create("milan-cam", e.eglBaseContext)
                    val vs = f.createVideoSource(false)
                    cap.initialize(h, ctx, vs.capturerObserver)
                    cap.startCapture(1280, 720, 30); camRunning = true
                    capturer = cap; helper = h; videoSrc = vs
                    localVideo = f.createVideoTrack("milan-v", vs)
                }
            } catch (x: Exception) { toast("Could not open the camera") }
        }
        (ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager).mode = AudioManager.MODE_IN_COMMUNICATION
        CallAudio.start(ctx, video)
        CallNav.localReady.value = true
    }

    private fun makePc() {
        val f = factory ?: return
        val cfg = PeerConnection.RTCConfiguration(ice).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
            /* MILAN-PROTECT-IP: relay-only, so this phone never sends its own IP address to the other person */
            if (app?.getSharedPreferences("milan_calls", Context.MODE_PRIVATE)?.getBoolean("protect_ip", false) == true) { iceTransportsType = PeerConnection.IceTransportsType.RELAY; CallNav.ipProtected.value = true } else CallNav.ipProtected.value = false
        }
        pc = f.createPeerConnection(cfg, object : PeerConnection.Observer {
            override fun onSignalingChange(s: PeerConnection.SignalingState?) {}
            override fun onIceConnectionChange(s: PeerConnection.IceConnectionState?) {
                scope.launch {
                    if (s == PeerConnection.IceConnectionState.CONNECTED || s == PeerConnection.IceConnectionState.COMPLETED) {
                        if (CallNav.state.value != "active" && CallNav.state.value != "idle") { CallNav.state.value = "active"; CallNav.startedAt.value = System.currentTimeMillis() }
                    } else if (s == PeerConnection.IceConnectionState.FAILED && CallNav.state.value != "idle") { toast("The call could not connect"); hangup() }
                }
            }
            override fun onIceConnectionReceivingChange(b: Boolean) {}
            override fun onIceGatheringChange(s: PeerConnection.IceGatheringState?) {}
            override fun onIceCandidate(c: IceCandidate?) { if (c != null) send("ice", JSONObject().put("sdpMid", c.sdpMid).put("sdpMLineIndex", c.sdpMLineIndex).put("candidate", c.sdp)) }
            override fun onIceCandidatesRemoved(c: Array<out IceCandidate>?) {}
            override fun onAddStream(s: MediaStream?) {}
            override fun onRemoveStream(s: MediaStream?) {}
            override fun onDataChannel(d: DataChannel?) {}
            override fun onRenegotiationNeeded() {}
            override fun onRemoveTrack(r: RtpReceiver?) { if (r?.track() is VideoTrack) scope.launch { CallNav.remoteVideo.value = false } }
            override fun onTrack(t: RtpTransceiver?) {
                val tr = t?.receiver?.track()
                if (tr is VideoTrack) scope.launch { remoteVideoTrack = tr; CallNav.remoteVideo.value = true; if (!CallNav.video.value) { CallNav.video.value = true; if (localVideo == null) CallNav.camOff.value = true; CallAudio.videoOn() } }
            }
        })
        audioTrack?.let { pc?.addTrack(it, listOf("milan")) }
        localVideo?.let { videoSender = pc?.addTrack(it, listOf("milan")) }
        if (wantOffer) { wantOffer = false; makeOffer() }
        pendingOffer?.let { pendingOffer = null; onOffer(it) }
    }

    private fun send(kind: String, data: JSONObject? = null) {
        val id = CallNav.callId
        if (id.isEmpty()) return
        scope.launch(Dispatchers.IO) { try { Api.callSignal(id, kind, data) } catch (e: Exception) { } }
    }

    private fun makeOffer() {
        val p = pc ?: return
        p.createOffer(Sdp { d -> if (d != null) { p.setLocalDescription(Sdp(), d); send("offer", JSONObject().put("type", d.type.canonicalForm()).put("sdp", d.description)) } }, MediaConstraints())
    }

    private fun onOffer(o: JSONObject) {
        val p = pc ?: return
        p.setRemoteDescription(object : Sdp() {
            override fun onSetSuccess() {
                scope.launch {
                    remoteSet = true; flushIce()
                    p.createAnswer(Sdp { d -> if (d != null) { p.setLocalDescription(Sdp(), d); send("answer", JSONObject().put("type", d.type.canonicalForm()).put("sdp", d.description)) } }, MediaConstraints())
                }
            }
        }, SessionDescription(SessionDescription.Type.OFFER, o.optString("sdp")))
    }

    private fun onAnswer(o: JSONObject) {
        pc?.setRemoteDescription(object : Sdp() { override fun onSetSuccess() { scope.launch { remoteSet = true; flushIce() } } }, SessionDescription(SessionDescription.Type.ANSWER, o.optString("sdp")))
    }

    private fun onIce(o: JSONObject) {
        val c = IceCandidate(o.optString("sdpMid"), o.optInt("sdpMLineIndex"), o.optString("candidate"))
        val p = pc
        if (remoteSet && p != null) p.addIceCandidate(c) else pendingIce.add(c)
    }

    private fun flushIce() { val p = pc ?: return; pendingIce.forEach { p.addIceCandidate(it) }; pendingIce.clear() }

    private fun resetFlags() { CallNav.ringing.value = false; CallNav.muted.value = false; CallNav.camOff.value = false; CallNav.remoteVideo.value = false; CallNav.localReady.value = false; CallNav.startedAt.value = 0L }

    fun startCall(ctx: Context, did: String, name: String, video: Boolean) {
        if (CallNav.state.value != "idle") return
        init(ctx)
        CallNav.peerDid.value = did; CallNav.peerName.value = name; CallNav.video.value = video; resetFlags()
        CallNav.state.value = "outgoing"
        scope.launch {
            try {
                val r = withContext(Dispatchers.IO) { Api.callStart(did, video) }
                if (r.optBoolean("busy")) { toast("$name is on another call"); cleanup(); return@launch }
                if (CallNav.state.value == "idle") return@launch
                CallNav.callId = r.optString("callId")
                ice = parseIce(r.optJSONArray("iceServers"))
                startMedia(video); makePc()
            } catch (e: Exception) { toast(niceErr(e, "Could not start the call.")); cleanup() }
        }
    }

    fun accept() {
        if (CallNav.state.value != "incoming") return
        stopRing(); CallNav.state.value = "connecting"
        scope.launch {
            try {
                val r = withContext(Dispatchers.IO) { Api.callSignal(CallNav.callId, "accept") }
                ice = parseIce(r.optJSONArray("iceServers"))
                startMedia(CallNav.video.value); makePc()
            } catch (e: Exception) { toast(niceErr(e, "Could not answer.")); cleanup() }
        }
    }

    fun reject() { send("reject"); cleanup() }
    fun hangup() { send("end"); cleanup() }

    fun onEvent(ctx: Context, e: JSONObject) {
        val kind = e.optString("kind"); val id = e.optString("callId")
        if (kind == "ring") {
            if (id.isNotEmpty() && id == CallNav.callId) return
            if (CallNav.state.value != "idle") { scope.launch(Dispatchers.IO) { try { Api.callSignal(id, "busy") } catch (x: Exception) { } }; return }
            init(ctx)
            CallNav.callId = id; CallNav.peerDid.value = e.optString("from"); CallNav.peerName.value = e.optString("name"); CallNav.video.value = e.optBoolean("video")
            resetFlags(); CallNav.state.value = "incoming"; startRing(); send("ringing")
            return
        }
        if (id.isEmpty() || id != CallNav.callId) return
        val d = e.optJSONObject("data")
        when (kind) {
            "accept" -> { CallNav.state.value = "connecting"; if (pc != null) makeOffer() else wantOffer = true }
            "offer" -> if (d != null) { if (pc != null) onOffer(d) else pendingOffer = d }
            "answer" -> if (d != null) onAnswer(d)
            "ringing" -> if (CallNav.state.value == "outgoing") CallNav.ringing.value = true
            "ice" -> if (d != null) onIce(d)
            "reject" -> { toast("${CallNav.peerName.value} declined the call"); cleanup() }
            "busy" -> { toast("${CallNav.peerName.value} is on another call"); cleanup() }
            "missed" -> { toast("No answer"); cleanup() }
            "end" -> { if (CallNav.state.value == "incoming") toast("Missed call from ${CallNav.peerName.value}"); cleanup() }
        }
    }

    /* MILAN-CALL-SENSORS: screen goes off at the ear on voice calls; the camera restarts after lock/unlock and camera off/on */
    private var prox: PowerManager.WakeLock? = null
    private var camRunning = false
    fun updateProximity() {
        val c = app ?: return
        val st = CallNav.state.value
        val want = (st == "outgoing" || st == "connecting" || st == "active") && !CallNav.video.value && !CallNav.speaker.value
        try {
            if (want && prox == null) {
                val pm = c.getSystemService(Context.POWER_SERVICE) as PowerManager
                if (pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK))
                    prox = pm.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "milan:call-proximity").apply { setReferenceCounted(false); acquire(4 * 60 * 60 * 1000L) }
            } else if (!want) releaseProx()
        } catch (e: Exception) { }
    }
    private fun releaseProx() { try { prox?.let { if (it.isHeld) it.release(PowerManager.RELEASE_FLAG_WAIT_FOR_NO_PROXIMITY) } } catch (e: Exception) { }; prox = null }
    private fun camStart() { val cap = capturer ?: return; if (camRunning) return; try { cap.startCapture(1280, 720, 30); camRunning = true } catch (e: Exception) { } }
    private fun camStop() { val cap = capturer ?: return; try { cap.stopCapture() } catch (e: Exception) { }; camRunning = false }
    fun onAppVisible(v: Boolean) {
        if (shareCap != null) return
        if (capturer == null) return
        if (!v) camStop() else if (!CallNav.camOff.value) { camStop(); camStart() }
    }

    /* MILAN-SCREEN-SHARE: screen sharing and switching a voice call to video, by renegotiating the same peer connection */
    private var videoSender: RtpSender? = null
    private var shareData: Intent? = null
    private var shareCap: ScreenCapturerAndroid? = null
    private var shareHelper: SurfaceTextureHelper? = null
    private var shareSrc: VideoSource? = null
    private var shareTrack: VideoTrack? = null
    fun hasCamera(): Boolean = localVideo != null

    fun startVideo() {
        val f = factory ?: return; val ctx = app ?: return; val p = pc ?: return
        if (localVideo != null) { setCamOff(false); return }
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) { CallNav.needCam.value = true; return }
        val e = egl ?: return
        try {
            val en = Camera2Enumerator(ctx)
            val name = en.deviceNames.firstOrNull { en.isFrontFacing(it) } ?: en.deviceNames.firstOrNull() ?: return
            val cap = en.createCapturer(name, null)
            val h = SurfaceTextureHelper.create("milan-cam", e.eglBaseContext)
            val vs = f.createVideoSource(false)
            cap.initialize(h, ctx, vs.capturerObserver)
            cap.startCapture(1280, 720, 30); camRunning = true
            capturer = cap; helper = h; videoSrc = vs
            val t = f.createVideoTrack("milan-v", vs); localVideo = t
            if (shareCap == null) { val s = videoSender; if (s != null) s.setTrack(t, false) else { videoSender = p.addTrack(t, listOf("milan")); makeOffer() } }
            CallNav.video.value = true; CallNav.camOff.value = false; CallNav.localReady.value = true
            CallAudio.videoOn()
        } catch (x: Exception) { toast("Could not open the camera") }
    }

    fun startShare(ctx: Context, data: Intent) {
        if (pc == null || CallNav.state.value != "active" || shareCap != null) return
        shareData = data
        val c = ctx.applicationContext
        val i = Intent(c, ScreenShareService::class.java)
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i) } catch (e: Exception) { shareData = null; toast("Could not start screen sharing") }
    }
    fun onShareReady() { scope.launch { beginShare() } }
    fun onShareFailed() { scope.launch { shareData = null; toast("Could not start screen sharing") } }

    private fun beginShare() {
        val f = factory ?: return; val ctx = app ?: return; val e = egl ?: return; val p = pc ?: return; val data = shareData ?: return
        shareData = null
        try {
            val cap = ScreenCapturerAndroid(data, object : MediaProjection.Callback() { override fun onStop() { scope.launch { stopShare() } } })
            val h = SurfaceTextureHelper.create("milan-screen", e.eglBaseContext)
            val vs = f.createVideoSource(true)
            cap.initialize(h, ctx, vs.capturerObserver)
            val dm = ctx.resources.displayMetrics
            val sc = minOf(1f, 1280f / maxOf(dm.widthPixels, dm.heightPixels).toFloat())
            cap.startCapture((dm.widthPixels * sc).toInt() / 2 * 2, (dm.heightPixels * sc).toInt() / 2 * 2, 15)
            val t = f.createVideoTrack("milan-s", vs)
            shareCap = cap; shareHelper = h; shareSrc = vs; shareTrack = t
            if (capturer != null) camStop()
            val s = videoSender
            if (s != null) s.setTrack(t, false) else { videoSender = p.addTrack(t, listOf("milan")); makeOffer() }
            CallNav.sharing.value = true; CallNav.video.value = true
            CallAudio.videoOn()
        } catch (x: Exception) { toast("Could not start screen sharing"); stopShare() }
    }

    fun stopShare(restartCam: Boolean = true) {
        val cap = shareCap ?: run { CallNav.sharing.value = false; return }
        try { cap.stopCapture() } catch (e: Exception) { }
        try { cap.dispose() } catch (e: Exception) { }
        shareCap = null
        val cam = localVideo; val p = pc
        try {
            val s = videoSender
            if (s != null) {
                if (cam != null) s.setTrack(cam, false)
                else if (p != null && restartCam) { p.removeTrack(s); videoSender = null; makeOffer() }
                else s.setTrack(null, false)
            }
        } catch (e: Exception) { }
        try { shareTrack?.dispose() } catch (e: Exception) { }; shareTrack = null
        try { shareSrc?.dispose() } catch (e: Exception) { }; shareSrc = null
        try { shareHelper?.dispose() } catch (e: Exception) { }; shareHelper = null
        CallNav.sharing.value = false
        if (restartCam && cam == null) CallNav.video.value = false
        app?.let { try { it.stopService(Intent(it, ScreenShareService::class.java)) } catch (e: Exception) { } }
        if (restartCam && cam != null && !CallNav.camOff.value) camStart()
    }

    fun setMute(m: Boolean) { CallNav.muted.value = m; audioTrack?.setEnabled(!m) }
    fun setCamOff(o: Boolean) { if (!o && localVideo == null) { startVideo(); return }; if (shareCap != null) { CallNav.camOff.value = o; return }; CallNav.camOff.value = o; if (o) { localVideo?.setEnabled(false); camStop() } else { camStop(); camStart(); localVideo?.setEnabled(true) } }
    fun switchCam() { try { capturer?.switchCamera(null) } catch (e: Exception) { } }
    @Suppress("DEPRECATION")
    fun setSpeaker(on: Boolean) { CallAudio.set(if (on) "speaker" else CallAudio.defaultRoute()) }

    private fun startRing() {
        CallVibe.start(app); try { val c = app ?: return; ring = RingtoneManager.getRingtone(c, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)); ring?.play() } catch (e: Exception) { }
    }
    private fun stopRing() { CallVibe.stop(); try { ring?.stop() } catch (e: Exception) { }; ring = null }

    @Suppress("DEPRECATION")
    fun cleanup() { CallVibe.stop();
        CallNav.mini.value = false
        releaseProx(); camRunning = false
        stopShare(false); videoSender = null
        CallNav.ipProtected.value = false
        stopRing()
        app?.let { CallPush.cancel(it) }
        try { capturer?.stopCapture() } catch (e: Exception) { }
        try { capturer?.dispose() } catch (e: Exception) { }; capturer = null
        try { pc?.close() } catch (e: Exception) { }
        try { pc?.dispose() } catch (e: Exception) { }; pc = null
        try { helper?.dispose() } catch (e: Exception) { }; helper = null
        try { videoSrc?.dispose() } catch (e: Exception) { }; videoSrc = null
        try { audioSrc?.dispose() } catch (e: Exception) { }; audioSrc = null
        localVideo = null; audioTrack = null; remoteVideoTrack = null
        remoteSet = false; pendingIce.clear(); wantOffer = false; pendingOffer = null
        CallAudio.stop()
        app?.let { (it.getSystemService(Context.AUDIO_SERVICE) as AudioManager).apply { mode = AudioManager.MODE_NORMAL; isSpeakerphoneOn = false } }
        CallNav.callId = ""; CallNav.state.value = "idle"; resetFlags()
    }
}

private fun hasPerms(ctx: Context, video: Boolean): Boolean =
    (listOf(Manifest.permission.RECORD_AUDIO) + if (video) listOf(Manifest.permission.CAMERA) else emptyList()).all { ContextCompat.checkSelfPermission(ctx, it) == PackageManager.PERMISSION_GRANTED }
private fun permsFor(video: Boolean) = (listOf(Manifest.permission.RECORD_AUDIO) + if (video) listOf(Manifest.permission.CAMERA) else emptyList()).toTypedArray()

@Composable
fun ChatCallButtons(did: String, name: String) {
    val ctx = LocalContext.current
    var wantVideo by remember { mutableStateOf(false) }
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        if (r.values.all { it }) CallEngine.startCall(ctx, did, name, wantVideo) else Toast.makeText(ctx, "Allow the microphone and camera to call.", Toast.LENGTH_SHORT).show()
    }
    fun go(video: Boolean) { wantVideo = video; if (hasPerms(ctx, video)) CallEngine.startCall(ctx, did, name, video) else perm.launch(permsFor(video)) }
    IconButton(onClick = { go(false) }) { MIcon(Icons.Rounded.Call, contentDescription = "Voice call", tint = Color.White) }
    IconButton(onClick = { go(true) }) { MIcon(Icons.Rounded.Videocam, contentDescription = "Video call", tint = Color.White) }
}

@Composable
fun CallHost() {
    val ctx = LocalContext.current
    LaunchedEffect(Unit) { CallPush.register(ctx) }
    CallPermissions()
    GroupInviteHost()
    LaunchedEffect(CallNav.state.value, CallNav.video.value, CallNav.speaker.value) { CallEngine.updateProximity() }
    LaunchedEffect(CallNav.state.value, CallNav.ringing.value) { if (CallNav.state.value == "outgoing" && CallNav.ringing.value) CallRingback.start() else CallRingback.stop() }
    LaunchedEffect(Unit) {
        while (true) {
            if (CallNav.state.value == "idle") AppFg.awaitOn()
            try {
                val evs = Api.callPoll()
                for (i in 0 until evs.length()) evs.optJSONObject(i)?.let { if (it.optString("kind").startsWith("room-")) GroupCall.onEvent(ctx, it) else CallEngine.onEvent(ctx, it) }
            } catch (e: AuthException) { delay(10000) } catch (e: Exception) { delay(3000) }
        }
    }
    if (CallNav.state.value != "idle") { if (CallNav.mini.value && CallNav.state.value != "incoming") CallMini() else CallScreen() }
}

@Composable
private fun VideoView(remote: Boolean, modifier: Modifier) {
    val egl = CallEngine.egl ?: return
    val track = (if (remote) CallEngine.remoteVideoTrack else CallEngine.localVideo) ?: return
    key(track) {
        AndroidView(factory = { c ->
            SurfaceViewRenderer(c).apply {
                init(egl.eglBaseContext, null)
                setScalingType(RendererCommon.ScalingType.SCALE_ASPECT_FILL)
                setEnableHardwareScaler(true)
                if (!remote) { setMirror(true); setZOrderMediaOverlay(true) }
                track.addSink(this)
            }
        }, onRelease = { r -> try { track.removeSink(r) } catch (e: Exception) { }; r.release() }, modifier = modifier)
    }
}

@Composable
private fun CallBtn(icon: ImageVector, bg: Color, label: String, scale: Float = 1f, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(horizontal = 8.dp)) {
        Box(Modifier.size(64.dp).graphicsLayer { scaleX = scale; scaleY = scale }.clip(CircleShape).background(bg).clickable { onClick() }, contentAlignment = Alignment.Center) {
            MIcon(icon, contentDescription = label, tint = Color.White, modifier = Modifier.size(28.dp))
        }
        Text(label, color = Color(0xCCFFFFFF), fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
    }
}

/* MILAN-CALL-PANEL: WhatsApp-style call screen - top bar with minimize, name and encryption status; a bottom panel with
   Audio, Video, Mute, More, Share and End; More holds Flip camera, every audio device and Minimize */
@Composable
private fun CallScreen() {
    val ctx = LocalContext.current
    if (GroupNav.active.value) { GroupScreen(); return }
    val st = CallNav.state.value; val video = CallNav.video.value; val name = CallNav.peerName.value; val did = CallNav.peerDid.value
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        if (r.values.all { it }) CallEngine.accept() else { Toast.makeText(ctx, "Allow the microphone and camera to answer.", Toast.LENGTH_SHORT).show(); CallEngine.reject() }
    }
    val btPerm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { CallAudio.refresh(true) }
    val cvPrev = remember { arrayOf(st) }
    LaunchedEffect(st) { val p = cvPrev[0]; if ((p == "outgoing" || p == "connecting") && st != "outgoing" && st != "connecting") CallVibe.tick(ctx); cvPrev[0] = st }
    LaunchedEffect(st) {
        if ((st == "outgoing" || st == "connecting" || st == "active") && Build.VERSION.SDK_INT >= 31 &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            val p = ctx.getSharedPreferences("milan_push", Context.MODE_PRIVATE)
            if (!p.getBoolean("bt_asked", false)) { p.edit().putBoolean("bt_asked", true).apply(); btPerm.launch(Manifest.permission.BLUETOOTH_CONNECT) }
        }
    }
    val camPerm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (ok) CallEngine.startVideo() else Toast.makeText(ctx, "Allow the camera to turn on video.", Toast.LENGTH_SHORT).show() }
    LaunchedEffect(CallNav.needCam.value) { if (CallNav.needCam.value) { CallNav.needCam.value = false; camPerm.launch(Manifest.permission.CAMERA) } }
    val pmgr = remember { ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager }
    val shareLaunch = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r -> val d = r.data; if (r.resultCode == Activity.RESULT_OK && d != null) CallEngine.startShare(ctx, d) }
    var secs by remember { mutableIntStateOf(0) }
    LaunchedEffect(st) { while (CallNav.state.value == "active") { secs = ((System.currentTimeMillis() - CallNav.startedAt.value) / 1000).toInt(); delay(1000) } }
    val tr = rememberInfiniteTransition(label = "call")
    val pulse by tr.animateFloat(1f, 1.1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "pulse")
    var more by remember { mutableStateOf(false) }
    val sharing = CallNav.sharing.value
    val status = when (st) {
        "outgoing" -> if (CallNav.ringing.value) "Ringing\u2026" else if (video) "Video calling\u2026" else "Calling\u2026"
        "incoming" -> if (video) "Incoming video call" else "Incoming voice call"
        "connecting" -> "Connecting\u2026"
        else -> "End-to-end encrypted \u00b7 " + (if (CallNav.ipProtected.value) "IP protected \u00b7 " else "") + (if (secs >= 3600) "%d:%02d:%02d".format(secs / 3600, secs % 3600 / 60, secs % 60) else "%d:%02d".format(secs / 60, secs % 60))
    }
    Dialog(onDismissRequest = { if (CallNav.state.value != "incoming") CallNav.mini.value = true }, properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnBackPress = true, dismissOnClickOutside = false)) {
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF1A1035), Color(0xFF0B1A2E), Color(0xFF05060F))))) {
            val remoteOn = video && CallNav.remoteVideo.value && st == "active"
            if (remoteOn) {
                VideoView(true, Modifier.fillMaxSize())
                Box(Modifier.fillMaxWidth().height(150.dp).background(Brush.verticalGradient(listOf(Color(0xAA000000), Color.Transparent))))
            } else {
                Box(Modifier.align(Alignment.Center).offset(y = (-60).dp).size(184.dp).graphicsLayer { val s = if (st == "active") 1f else pulse; scaleX = s; scaleY = s }.clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(4.dp)) { RealDp(did, name, 176.dp) }
            }
            Row(Modifier.fillMaxWidth().padding(top = 36.dp, start = 16.dp, end = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                if (st != "incoming") CallRound(Icons.Rounded.KeyboardArrowDown, "Minimize") { CallNav.mini.value = true } else Spacer(Modifier.size(48.dp))
                Column(Modifier.weight(1f).padding(horizontal = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(name, color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                    Row(Modifier.padding(top = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (st == "active") MIcon(Icons.Rounded.Lock, contentDescription = null, tint = Color(0xB3FFFFFF), modifier = Modifier.padding(end = 4.dp).size(13.dp))
                        Text(status, color = Color(0xCCFFFFFF), fontSize = 13.sp, maxLines = 1)
                    }
                }
                if (st == "active") CallRound(Icons.Rounded.PersonAdd, "Add people") { GroupCall.startFromCall(ctx) } else Spacer(Modifier.size(48.dp))
            }
            if (sharing) Text("You are sharing your screen", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.align(Alignment.TopCenter).padding(top = 104.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xCC7C3AED)).padding(horizontal = 12.dp, vertical = 6.dp))
            if (video && CallNav.localReady.value && !CallNav.camOff.value && !sharing && CallEngine.hasCamera() && st != "incoming")
                VideoView(false, Modifier.align(Alignment.TopEnd).padding(top = 104.dp, end = 16.dp).size(108.dp, 156.dp).clip(RoundedCornerShape(18.dp)))
            if (st == "incoming") {
                Row(Modifier.align(Alignment.BottomCenter).padding(bottom = 64.dp), verticalAlignment = Alignment.CenterVertically) {
                    SlideUpBtn(Icons.Rounded.CallEnd, Color(0xFFEF4444), "Decline") { CallVibe.tick(ctx); CallEngine.reject() }
                    Spacer(Modifier.width(72.dp))
                    SlideUpBtn(if (video) Icons.Rounded.Videocam else Icons.Rounded.Call, Color(0xFF22C55E), "Accept") {
                        CallVibe.tick(ctx); if (hasPerms(ctx, video)) CallEngine.accept() else perm.launch(permsFor(video))
                    }
                }
            } else {
                val route = CallNav.route.value
                val camOn = video && !CallNav.camOff.value && CallEngine.hasCamera()
                var pOpen by remember { mutableStateOf(true) }
                Column(Modifier.align(Alignment.BottomCenter).padding(start = 14.dp, end = 14.dp, bottom = 22.dp).fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                    CallPanelHandle(pOpen) { pOpen = !pOpen }
                    AnimatedVisibility(visible = pOpen, enter = slideInVertically { it } + fadeIn(), exit = slideOutVertically { it } + fadeOut()) {
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(32.dp))
                    .background(Color(0xE6141826)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(32.dp)).padding(vertical = 18.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        PanelBtn(callRouteIcon(route), CallAudio.label(), active = route != "earpiece") { CallAudio.next() }
                        PanelBtn(if (camOn) Icons.Rounded.Videocam else Icons.Rounded.VideocamOff, "Video", active = camOn) { if (!video || !CallEngine.hasCamera()) CallEngine.startVideo() else CallEngine.setCamOff(!CallNav.camOff.value) }
                        PanelBtn(if (CallNav.muted.value) Icons.Rounded.MicOff else Icons.Rounded.Mic, "Mute", active = CallNav.muted.value) { CallEngine.setMute(!CallNav.muted.value) }
                    }
                    Spacer(Modifier.height(18.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        Box {
                            PanelBtn(Icons.Rounded.MoreHoriz, "More") { more = true }
                            CallMoreMenu(more, video) { more = false }
                        }
                        PanelBtn(if (sharing) Icons.Rounded.StopScreenShare else Icons.Rounded.ScreenShare, if (sharing) "Stop" else "Share", active = sharing, enabled = st == "active") {
                            if (sharing) CallEngine.stopShare() else try { shareLaunch.launch(pmgr.createScreenCaptureIntent()) } catch (e: Exception) { }
                        }
                        PanelBtn(Icons.Rounded.CallEnd, "End", danger = true) { CallEngine.hangup() }
                    }
                }
                    }
                }
            }
        }
    }
}

/* MILAN-CALL-PANEL-HANDLE: a small handle above the call controls. Tap it or drag it down to slide the controls away and see
   the other person's video full screen; tap it or drag it up to bring them back. The arrow turns to show which way it goes. */
@Composable
private fun CallPanelHandle(open: Boolean, onToggle: () -> Unit) {
    var acc by remember { mutableStateOf(0f) }
    val rot by animateFloatAsState(if (open) 0f else 180f, label = "handle")
    Box(Modifier.padding(bottom = 8.dp).size(width = 58.dp, height = 28.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x99141826)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(14.dp))
        .clickable(onClickLabel = if (open) "Hide call controls" else "Show call controls") { onToggle() }
        .pointerInput(open) { detectVerticalDragGestures(onDragStart = { acc = 0f }, onDragEnd = { if ((open && acc > 24f) || (!open && acc < -24f)) onToggle() }) { _, d -> acc += d } },
        contentAlignment = Alignment.Center) {
        MIcon(Icons.Rounded.KeyboardArrowDown, contentDescription = if (open) "Hide call controls" else "Show call controls", tint = Color.White, modifier = Modifier.size(24.dp).rotate(rot))
    }
}

private fun callRouteIcon(r: String): ImageVector = when (r) { "speaker" -> Icons.Rounded.VolumeUp; "bluetooth" -> Icons.Rounded.Bluetooth; "wired" -> Icons.Rounded.Headset; else -> Icons.Rounded.Call }

@Composable
private fun CallRound(icon: ImageVector, desc: String, onClick: () -> Unit) {
    Box(Modifier.size(48.dp).clip(CircleShape).background(Color(0x33FFFFFF)).clickable(onClick = onClick), contentAlignment = Alignment.Center) {
        MIcon(icon, contentDescription = desc, tint = Color.White, modifier = Modifier.size(26.dp))
    }
}

@Composable
private fun PanelBtn(icon: ImageVector, label: String, active: Boolean = false, danger: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    Column(Modifier.width(96.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(64.dp).clip(CircleShape).background(when { danger -> Color(0xFFE11D48); active -> Color.White; else -> Color(0x26FFFFFF) }).clickable(enabled = enabled, onClick = onClick),
            contentAlignment = Alignment.Center) {
            MIcon(icon, contentDescription = label, tint = when { danger -> Color.White; active -> Color(0xFF111827); enabled -> Color.White; else -> Color(0x55FFFFFF) }, modifier = Modifier.size(28.dp))
        }
        Text(label, color = if (enabled) Color.White else Color(0x55FFFFFF), fontSize = 13.sp, maxLines = 1, modifier = Modifier.padding(top = 8.dp))
    }
}

@Composable
private fun CallMoreMenu(open: Boolean, video: Boolean, onClose: () -> Unit) {
    val ic = Color(0xFF9CA3AF)
    DropdownMenu(expanded = open, onDismissRequest = onClose) {
        if (video && CallEngine.hasCamera()) DropdownMenuItem(text = { Text("Flip camera") }, leadingIcon = { MIcon(Icons.Rounded.Cameraswitch, contentDescription = null, tint = ic) }, onClick = { onClose(); CallEngine.switchCam() })
        CallAudio.routes().forEach { r ->
            DropdownMenuItem(text = { Text(CallAudio.labelOf(r) + (if (CallNav.route.value == r) "  \u2713" else "")) }, leadingIcon = { MIcon(callRouteIcon(r), contentDescription = null, tint = ic) }, onClick = { onClose(); CallAudio.set(r) })
        }
        DropdownMenuItem(text = { Text("Minimize") }, leadingIcon = { MIcon(Icons.Rounded.KeyboardArrowDown, contentDescription = null, tint = ic) }, onClick = { onClose(); CallNav.mini.value = true })
    }
}

/* MILAN-CALL-MINI: back during a call shrinks it into a small floating window, so MILAN stays usable; tap it to return */
@Composable
private fun CallMini() {
    val dens = LocalDensity.current
    val conf = LocalConfiguration.current
    val st = CallNav.state.value; val video = CallNav.video.value; val name = CallNav.peerName.value; val did = CallNav.peerDid.value
    val remoteOn = video && CallNav.remoteVideo.value && st == "active"
    var secs by remember { mutableIntStateOf(0) }
    LaunchedEffect(st) { while (CallNav.state.value == "active") { secs = ((System.currentTimeMillis() - CallNav.startedAt.value) / 1000).toInt(); delay(1000) } }
    val label = when (st) { "active" -> "%d:%02d".format(secs / 60, secs % 60); "outgoing" -> if (CallNav.ringing.value) "Ringing\u2026" else "Calling\u2026"; else -> "Connecting\u2026" }
    val wPx = with(dens) { (if (remoteOn) 120.dp else 236.dp).roundToPx() }
    val hPx = with(dens) { (if (remoteOn) 172.dp else 64.dp).roundToPx() }
    val maxX = maxOf(0, with(dens) { conf.screenWidthDp.dp.roundToPx() } - wPx)
    val maxY = maxOf(0, with(dens) { conf.screenHeightDp.dp.roundToPx() } - hPx)
    var off by remember { mutableStateOf(IntOffset(with(dens) { 12.dp.roundToPx() }, with(dens) { 110.dp.roundToPx() })) }
    val pos = IntOffset(off.x.coerceIn(0, maxX), off.y.coerceIn(0, maxY))
    val shape = RoundedCornerShape(if (remoteOn) 18.dp else 32.dp)
    Popup(alignment = Alignment.TopStart, offset = pos, properties = PopupProperties(focusable = false)) {
        Box(Modifier
            .pointerInput(remoteOn) { detectDragGestures { ch, d -> ch.consume(); off = IntOffset((off.x + d.x.roundToInt()).coerceIn(0, maxX), (off.y + d.y.roundToInt()).coerceIn(0, maxY)) } }
            .shadow(18.dp, shape).clip(shape)
            .background(Brush.linearGradient(listOf(Color(0xFF2A1858), Color(0xFF0B1A2E))))
            .clickable { CallNav.mini.value = false }) {
            if (remoteOn) {
                Box(Modifier.size(120.dp, 172.dp)) {
                    VideoView(true, Modifier.fillMaxSize())
                    Text(label, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.align(Alignment.BottomStart).padding(8.dp).clip(RoundedCornerShape(8.dp)).background(Color(0x99000000)).padding(horizontal = 6.dp, vertical = 2.dp))
                    MiniEnd(Modifier.align(Alignment.TopEnd).padding(6.dp), 30.dp)
                }
            } else {
                Row(Modifier.size(236.dp, 64.dp).padding(horizontal = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    RealDp(did, name, 44.dp)
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(name, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                        Text((if (video) "Video \u00b7 " else "Voice \u00b7 ") + label, color = Color(0xFF86EFAC), fontSize = 12.sp, maxLines = 1)
                    }
                    MiniEnd(Modifier, 40.dp)
                }
            }
        }
    }
}

@Composable
private fun MiniEnd(m: Modifier, s: Dp) {
    Box(m.size(s).clip(CircleShape).background(Color(0xFFEF4444)).clickable { CallEngine.hangup() }, contentAlignment = Alignment.Center) {
        MIcon(Icons.Rounded.CallEnd, contentDescription = "End call", tint = Color.White, modifier = Modifier.size(s * 0.5f))
    }
}
