package life.milan.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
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
import org.webrtc.DataChannel
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.RendererCommon
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoTrack

/* MILAN-GROUP-CALL: group calls of up to four people as a full mesh. Every pair of phones has its own peer connection, end to
   end encrypted with DTLS-SRTP; the server only relays signalling. The newest member sends the offers, so two phones never
   offer to each other at the same time. Camera and microphone come from CallEngine, so a 1:1 call grows without hanging up. */
class GPeer(val did: String, val name: String) {
    var pc: PeerConnection? = null
    val track = mutableStateOf<VideoTrack?>(null)
    val state = mutableStateOf("connecting")
    val pendingIce = mutableListOf<IceCandidate>()
    @Volatile var remoteSet = false
}

object GroupNav {
    val active = mutableStateOf(false)
    var roomId = ""
    val peers = mutableStateListOf<GPeer>()
    val inviting = mutableStateListOf<String>()
    val invite = mutableStateOf<JSONObject?>(null)
    val picker = mutableStateOf(false)
}

object GroupCall {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var app: Context? = null
    private fun toast(m: String) { val c = app ?: return; scope.launch { Toast.makeText(c, m, Toast.LENGTH_SHORT).show() } }

    private class Obs(val onCreate: (SessionDescription) -> Unit = {}, val onSet: () -> Unit = {}) : SdpObserver {
        override fun onCreateSuccess(d: SessionDescription?) { if (d != null) onCreate(d) }
        override fun onSetSuccess() { onSet() }
        override fun onCreateFailure(e: String?) {}
        override fun onSetFailure(e: String?) {}
    }

    fun startFromCall(ctx: Context) {
        app = ctx.applicationContext
        if (GroupNav.active.value) { GroupNav.picker.value = true; return }
        val with = CallNav.peerDid.value; val from = CallNav.callId; val video = CallNav.video.value; val peerName = CallNav.peerName.value
        scope.launch {
            try {
                val r = withContext(Dispatchers.IO) { Api.roomCreate(video, with, from) }
                val id = r.optString("roomId")
                if (id.isEmpty()) { toast(r.optString("error").ifEmpty { "Could not start a group call." }); return@launch }
                CallEngine.groupSetIceJson(r.optJSONArray("iceServers"))
                CallEngine.groupDetach()
                GroupNav.roomId = id; GroupNav.peers.clear(); GroupNav.inviting.clear()
                if (with.isNotEmpty()) GroupNav.inviting.add(peerName.ifEmpty { "MILAN member" })
                GroupNav.active.value = true; GroupNav.picker.value = true
            } catch (e: Exception) { toast("Could not start a group call.") }
        }
    }

    fun onEvent(ctx: Context, e: JSONObject) {
        app = ctx.applicationContext
        val kind = e.optString("kind"); val rid = e.optString("roomId")
        if (kind == "room-invite") {
            if (e.optBoolean("upgrade") && CallNav.state.value != "idle" && e.optString("fromCall") == CallNav.callId) { CallEngine.groupDetach(); join(ctx, rid, e.optBoolean("video")); return }
            if (GroupNav.active.value || CallNav.state.value != "idle" || GroupNav.invite.value != null) { scope.launch(Dispatchers.IO) { try { Api.roomDecline(rid) } catch (x: Exception) { } }; return }
            GroupNav.invite.value = e; CallVibe.start(ctx); return
        }
        if (kind == "room-cancel") { if (GroupNav.invite.value?.optString("roomId") == rid) { GroupNav.invite.value = null; CallVibe.stop() }; return }
        if (!GroupNav.active.value || rid != GroupNav.roomId) return
        when (kind) {
            "room-joined" -> {
                val did = e.optString("did"); val n = e.optString("name")
                if (GroupNav.peers.none { it.did == did }) { val p = GPeer(did, n); GroupNav.peers.add(p); makePc(p) }
                GroupNav.inviting.remove(n); CallVibe.tick(ctx)
            }
            "room-inviting" -> { val n = e.optString("name"); if (n.isNotEmpty() && n !in GroupNav.inviting) GroupNav.inviting.add(n) }
            "room-declined" -> { val n = e.optString("name"); GroupNav.inviting.remove(n); toast(n.ifEmpty { "They" } + " did not join") }
            "room-left" -> {
                val did = e.optString("did"); GroupNav.peers.firstOrNull { it.did == did }?.let { drop(it) }
                toast(e.optString("name").ifEmpty { "Someone" } + " left the call")
                if (GroupNav.peers.isEmpty() && GroupNav.inviting.isEmpty()) end()
            }
            "room-end" -> end()
            "room-signal" -> onSignal(e.optString("from"), e.optString("sig"), e.optJSONObject("data"))
        }
    }

    fun join(ctx: Context, rid: String, video: Boolean) {
        app = ctx.applicationContext
        scope.launch {
            try {
                CallEngine.groupPrepare(ctx, video)
                val r = withContext(Dispatchers.IO) { Api.roomJoin(rid) }
                if (r.optString("roomId").isEmpty()) { toast(r.optString("error").ifEmpty { "This group call has ended." }); if (CallNav.state.value != "idle") CallEngine.cleanup(); return@launch }
                CallEngine.groupSetIceJson(r.optJSONArray("iceServers"))
                GroupNav.roomId = rid; GroupNav.peers.clear(); GroupNav.inviting.clear()
                CallNav.video.value = r.optBoolean("video", video)
                if (CallNav.state.value == "idle") { CallNav.state.value = "active"; CallNav.startedAt.value = System.currentTimeMillis() }
                GroupNav.active.value = true
                val m = r.optJSONArray("members") ?: JSONArray()
                for (i in 0 until m.length()) { val o = m.optJSONObject(i) ?: continue; val p = GPeer(o.optString("did"), o.optString("name")); GroupNav.peers.add(p); makePc(p); offer(p) }
            } catch (e: Exception) { toast("Could not join the group call.") }
        }
    }

    fun acceptInvite(ctx: Context) { val e = GroupNav.invite.value ?: return; GroupNav.invite.value = null; CallVibe.stop(); join(ctx, e.optString("roomId"), e.optBoolean("video")) }
    fun declineInvite() { val e = GroupNav.invite.value ?: return; GroupNav.invite.value = null; CallVibe.stop(); val rid = e.optString("roomId"); scope.launch(Dispatchers.IO) { try { Api.roomDecline(rid) } catch (x: Exception) { } } }

    fun invite(ctx: Context, did: String, name: String) {
        app = ctx.applicationContext
        val rid = GroupNav.roomId; if (rid.isEmpty()) return
        scope.launch {
            try {
                val r = withContext(Dispatchers.IO) { Api.roomInvite(rid, did) }
                when {
                    r.optBoolean("busy") -> toast("$name is on another call")
                    r.has("error") -> toast(r.optString("error"))
                    else -> if (name !in GroupNav.inviting) GroupNav.inviting.add(name)
                }
            } catch (e: Exception) { toast("Could not add $name.") }
        }
    }

    fun leave() { val rid = GroupNav.roomId; if (rid.isNotEmpty()) scope.launch(Dispatchers.IO) { try { Api.roomLeave(rid) } catch (e: Exception) { } }; end() }

    private fun end() {
        GroupNav.peers.toList().forEach { drop(it) }
        GroupNav.peers.clear(); GroupNav.inviting.clear(); GroupNav.picker.value = false; GroupNav.roomId = ""; GroupNav.active.value = false
        CallEngine.cleanup()
    }

    private fun drop(p: GPeer) { try { p.pc?.close() } catch (e: Exception) { }; p.pc = null; GroupNav.peers.remove(p) }

    private fun sig(to: String, kind: String, data: JSONObject) {
        val rid = GroupNav.roomId; if (rid.isEmpty()) return
        scope.launch(Dispatchers.IO) { try { Api.roomSignal(rid, to, kind, data) } catch (e: Exception) { } }
    }

    private fun makePc(p: GPeer) {
        val f = CallEngine.groupFactory() ?: return
        val cfg = PeerConnection.RTCConfiguration(CallEngine.groupIce()).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
            if (app?.getSharedPreferences("milan_calls", Context.MODE_PRIVATE)?.getBoolean("protect_ip", false) == true) iceTransportsType = PeerConnection.IceTransportsType.RELAY
        }
        p.pc = f.createPeerConnection(cfg, object : PeerConnection.Observer {
            override fun onSignalingChange(s: PeerConnection.SignalingState?) {}
            override fun onIceConnectionChange(s: PeerConnection.IceConnectionState?) {
                scope.launch {
                    when (s) {
                        PeerConnection.IceConnectionState.CONNECTED, PeerConnection.IceConnectionState.COMPLETED -> p.state.value = "live"
                        PeerConnection.IceConnectionState.DISCONNECTED -> p.state.value = "reconnecting"
                        PeerConnection.IceConnectionState.FAILED -> p.state.value = "failed"
                        else -> {}
                    }
                }
            }
            override fun onIceConnectionReceivingChange(b: Boolean) {}
            override fun onIceGatheringChange(s: PeerConnection.IceGatheringState?) {}
            override fun onIceCandidate(c: IceCandidate?) { if (c != null) sig(p.did, "ice", JSONObject().put("sdpMid", c.sdpMid).put("sdpMLineIndex", c.sdpMLineIndex).put("candidate", c.sdp)) }
            override fun onIceCandidatesRemoved(c: Array<out IceCandidate>?) {}
            override fun onAddStream(s: MediaStream?) {}
            override fun onRemoveStream(s: MediaStream?) {}
            override fun onDataChannel(d: DataChannel?) {}
            override fun onRenegotiationNeeded() {}
            override fun onTrack(t: RtpTransceiver?) { val tr = t?.receiver?.track(); if (tr is VideoTrack) scope.launch { p.track.value = tr } }
        })
        CallEngine.groupAudio()?.let { p.pc?.addTrack(it, listOf("milan")) }
        CallEngine.groupVideo()?.let { p.pc?.addTrack(it, listOf("milan")) }
    }

    private fun offer(p: GPeer) {
        val pc = p.pc ?: return
        pc.createOffer(Obs(onCreate = { d -> pc.setLocalDescription(Obs(), d); sig(p.did, "offer", JSONObject().put("type", d.type.canonicalForm()).put("sdp", d.description)) }), MediaConstraints())
    }

    private fun flush(p: GPeer) {
        val pc = p.pc ?: return
        val l = synchronized(p.pendingIce) { val x = p.pendingIce.toList(); p.pendingIce.clear(); x }
        l.forEach { pc.addIceCandidate(it) }
    }

    private fun onSignal(from: String, kind: String, d: JSONObject?) {
        if (d == null || from.isEmpty()) return
        val peer = GroupNav.peers.firstOrNull { it.did == from } ?: GPeer(from, "").also { GroupNav.peers.add(it); makePc(it) }
        val pc = peer.pc ?: return
        when (kind) {
            "offer" -> pc.setRemoteDescription(Obs(onSet = {
                peer.remoteSet = true; flush(peer)
                pc.createAnswer(Obs(onCreate = { a -> pc.setLocalDescription(Obs(), a); sig(peer.did, "answer", JSONObject().put("type", a.type.canonicalForm()).put("sdp", a.description)) }), MediaConstraints())
            }), SessionDescription(SessionDescription.Type.OFFER, d.optString("sdp")))
            "answer" -> pc.setRemoteDescription(Obs(onSet = { peer.remoteSet = true; flush(peer) }), SessionDescription(SessionDescription.Type.ANSWER, d.optString("sdp")))
            "ice" -> {
                val c = IceCandidate(d.optString("sdpMid"), d.optInt("sdpMLineIndex"), d.optString("candidate"))
                if (peer.remoteSet) pc.addIceCandidate(c) else synchronized(peer.pendingIce) { peer.pendingIce.add(c) }
            }
        }
    }
}

@Composable
private fun GRound(icon: ImageVector, label: String, active: Boolean = false, danger: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(60.dp).clip(CircleShape).background(when { danger -> Color(0xFFE11D48); active -> Color.White; else -> Color(0x26FFFFFF) }).clickable(enabled = enabled, onClick = onClick), contentAlignment = Alignment.Center) {
            Icon(icon, contentDescription = label, tint = when { danger -> Color.White; active -> Color(0xFF111827); enabled -> Color.White; else -> Color(0x55FFFFFF) }, modifier = Modifier.size(28.dp))
        }
        Text(label, color = if (enabled) Color.White else Color(0x55FFFFFF), fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
    }
}

@Composable
private fun GTile(track: VideoTrack?, name: String, mirror: Boolean, state: String, modifier: Modifier) {
    Box(modifier.clip(RoundedCornerShape(20.dp)).background(Color(0xFF141826))) {
        val egl = CallEngine.egl
        if (track != null && egl != null) {
            key(track) {
                AndroidView(factory = { c ->
                    SurfaceViewRenderer(c).apply {
                        init(egl.eglBaseContext, null)
                        setScalingType(RendererCommon.ScalingType.SCALE_ASPECT_FILL)
                        setEnableHardwareScaler(true)
                        if (mirror) setMirror(true)
                        track.addSink(this)
                    }
                }, onRelease = { r -> try { track.removeSink(r); r.release() } catch (e: Exception) { } }, modifier = Modifier.fillMaxSize())
            }
        } else {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Box(Modifier.size(84.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFA78BFA), Color(0xFF22D3EE)))), contentAlignment = Alignment.Center) {
                    Text(name.take(1).uppercase(), color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Row(Modifier.align(Alignment.BottomStart).padding(10.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x99000000)).padding(horizontal = 10.dp, vertical = 4.dp)) {
            Text(name + when (state) { "live" -> ""; "failed" -> " \u00b7 connection lost"; "reconnecting" -> " \u00b7 reconnecting"; else -> " \u00b7 connecting" }, color = Color.White, fontSize = 12.sp, maxLines = 1)
        }
    }
}

@Composable
fun GroupScreen() {
    val peers = GroupNav.peers
    val inviting = GroupNav.inviting
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { delay(1000); now = System.currentTimeMillis() } }
    val secs = ((now - CallNav.startedAt.value) / 1000).coerceAtLeast(0)
    val total = 1 + peers.size
    Box(Modifier.fillMaxSize().background(Color(0xFF090B14))) {
        Column(Modifier.fillMaxSize().padding(top = 34.dp, bottom = 118.dp, start = 8.dp, end = 8.dp)) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Group call \u00b7 $total of 4", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("End-to-end encrypted \u00b7 " + (if (inviting.isNotEmpty()) "Ringing " + inviting.joinToString(", ") else "%d:%02d".format(secs / 60, secs % 60)), color = Color(0xCCFFFFFF), fontSize = 13.sp, maxLines = 1)
                }
                GRound(Icons.Rounded.PersonAdd, "Add", enabled = total + inviting.size < 4) { GroupNav.picker.value = true }
            }
            val all: List<GPeer?> = listOf<GPeer?>(null) + peers.toList()
            all.chunked(if (all.size <= 2) 1 else 2).forEach { row ->
                Row(Modifier.weight(1f).fillMaxWidth()) {
                    row.forEach { p ->
                        GTile(if (p == null) CallEngine.groupVideo() else p.track.value, if (p == null) "You" else p.name.ifEmpty { "MILAN member" }, p == null, p?.state?.value ?: "live",
                            Modifier.weight(1f).fillMaxHeight().padding(4.dp))
                    }
                }
            }
        }
        Row(Modifier.align(Alignment.BottomCenter).padding(bottom = 28.dp), horizontalArrangement = Arrangement.spacedBy(26.dp)) {
            GRound(if (CallNav.muted.value) Icons.Rounded.MicOff else Icons.Rounded.Mic, "Mute", active = CallNav.muted.value) { CallEngine.setMute(!CallNav.muted.value) }
            GRound(Icons.Rounded.VolumeUp, "Speaker") { CallAudio.next() }
            GRound(Icons.Rounded.CallEnd, "Leave", danger = true) { GroupCall.leave() }
        }
        if (GroupNav.picker.value) GroupPicker()
    }
}

@Composable
private fun GroupPicker() {
    val ctx = LocalContext.current
    var items by remember { mutableStateOf<List<Triple<String, String, Boolean>>?>(null) }
    LaunchedEffect(Unit) {
        items = try {
            val a = withContext(Dispatchers.IO) { Api.roomFriends() }
            (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { Triple(it.optString("did"), it.optString("name"), it.optBoolean("busy")) }
        } catch (e: Exception) { emptyList() }
    }
    Dialog(onDismissRequest = { GroupNav.picker.value = false }) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Color(0xFF141826)).padding(18.dp)) {
            Text("Add people", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
            Text("Up to 4 people. Everyone connects directly, end to end encrypted.", color = Color(0x99FFFFFF), fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp, bottom = 10.dp))
            val inCall = GroupNav.peers.map { it.did }.toSet()
            val l = items
            when {
                l == null -> Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Color.White) }
                l.none { it.first !in inCall } -> Text("No friends to add right now.", color = Color(0xCCFFFFFF), modifier = Modifier.padding(vertical = 16.dp))
                else -> LazyColumn(Modifier.heightIn(max = 380.dp)) {
                    items(l.filter { it.first !in inCall }, key = { it.first }) { f ->
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable(enabled = !f.third) { GroupCall.invite(ctx, f.first, f.second); GroupNav.picker.value = false }.padding(vertical = 10.dp, horizontal = 6.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFA78BFA), Color(0xFF22D3EE)))), contentAlignment = Alignment.Center) {
                                Text(f.second.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold)
                            }
                            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                                Text(f.second, color = if (f.third) Color(0x66FFFFFF) else Color.White, fontSize = 15.sp, maxLines = 1)
                                if (f.third) Text("On another call", color = Color(0x66FFFFFF), fontSize = 12.sp)
                            }
                            Icon(Icons.Rounded.PersonAdd, contentDescription = "Add", tint = if (f.third) Color(0x44FFFFFF) else Color(0xFFA78BFA))
                        }
                    }
                }
            }
            TextButton(onClick = { GroupNav.picker.value = false }, modifier = Modifier.align(Alignment.End)) { Text("Close", color = Color(0xCCFFFFFF)) }
        }
    }
}

@Composable
fun GroupInviteHost() {
    val inv = GroupNav.invite.value ?: return
    val ctx = LocalContext.current
    val video = inv.optBoolean("video")
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r -> if (r.values.all { it }) GroupCall.acceptInvite(ctx) else GroupCall.declineInvite() }
    Dialog(onDismissRequest = {}, properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnBackPress = false, dismissOnClickOutside = false)) {
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF1A1530), Color(0xFF090B14))))) {
            Column(Modifier.align(Alignment.Center).padding(bottom = 120.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(120.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFA78BFA), Color(0xFF22D3EE)))), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.Groups, contentDescription = null, tint = Color.White, modifier = Modifier.size(56.dp))
                }
                Text(inv.optString("name").ifEmpty { "A friend" } + " is calling", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 18.dp))
                Text(if (video) "Group video call" else "Group voice call", color = Color(0xCCFFFFFF), fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
            }
            Row(Modifier.align(Alignment.BottomCenter).padding(bottom = 64.dp), verticalAlignment = Alignment.CenterVertically) {
                SlideUpBtn(Icons.Rounded.CallEnd, Color(0xFFEF4444), "Decline") { CallVibe.tick(ctx); GroupCall.declineInvite() }
                Spacer(Modifier.width(72.dp))
                SlideUpBtn(if (video) Icons.Rounded.Videocam else Icons.Rounded.Call, Color(0xFF22C55E), "Accept") {
                    CallVibe.tick(ctx)
                    val need = if (video) arrayOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA) else arrayOf(Manifest.permission.RECORD_AUDIO)
                    if (need.all { ContextCompat.checkSelfPermission(ctx, it) == PackageManager.PERMISSION_GRANTED }) GroupCall.acceptInvite(ctx) else perm.launch(need)
                }
            }
        }
    }
}
