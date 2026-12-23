package life.milan.app

import coil.compose.AsyncImage
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.RepeatMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.delay
import java.io.File

/* MILAN-VOICE: record, send and play voice messages in chat */

private val VOICE_RE = Regex("\\[milan-voice:(did:milan:[0-9a-f]{32}/[0-9a-f]{24}-[0-9a-f]{16}):(\\d{1,4})\\]")
fun voiceMmss(s: Int) = "%d:%02d".format(s / 60, s % 60)
fun voiceOf(t: String): Pair<String, Int>? = VOICE_RE.find(t)?.let { it.groupValues[1] to (it.groupValues[2].toIntOrNull() ?: 0) }
fun voiceText(ref: String, secs: Int) = "Voice message (" + voiceMmss(secs) + ")\n[milan-voice:" + ref + ":" + secs + "]"

@Composable
fun MicButton(onStart: () -> Unit, onDenied: () -> Unit) {
    val ctx = LocalContext.current
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (ok) onStart() else onDenied() }
    IconButton(onClick = {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) onStart()
        else perm.launch(Manifest.permission.RECORD_AUDIO)
    }) { MIcon(Icons.Rounded.Mic, contentDescription = "Record voice message", tint = Purple) }
}

@Composable
fun VoiceRecordBar(onCancel: () -> Unit, onDone: (File, Int) -> Unit, onErr: (String) -> Unit) {
    val ctx = LocalContext.current
    val rec = remember { arrayOfNulls<MediaRecorder>(1) }
    val file = remember { File(ctx.cacheDir, "voice-" + System.currentTimeMillis() + ".m4a") }
    var secs by remember { mutableIntStateOf(0) }
    var started by remember { mutableStateOf(false) }
    fun stop(): Boolean {
        val r = rec[0] ?: return false
        rec[0] = null
        return try { r.stop(); true } catch (e: Exception) { false } finally { r.release() }
    }
    fun finish() {
        val s = secs
        if (stop() && s >= 1 && file.length() > 0) onDone(file, s) else { file.delete(); onErr("Voice message was too short.") }
    }
    LaunchedEffect(Unit) {
        try {
            val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(ctx) else @Suppress("DEPRECATION") MediaRecorder()
            rec[0] = r
            r.setAudioSource(MediaRecorder.AudioSource.MIC)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setAudioEncodingBitRate(64000)
            r.setAudioSamplingRate(44100)
            r.setOutputFile(file.absolutePath)
            r.prepare(); r.start(); started = true
        } catch (e: Exception) {
            try { rec[0]?.release() } catch (x: Exception) { }
            rec[0] = null; file.delete(); onErr("Could not start the microphone."); return@LaunchedEffect
        }
        val t0 = System.currentTimeMillis()
        while (rec[0] != null) {
            delay(250)
            secs = ((System.currentTimeMillis() - t0) / 1000).toInt()
            if (secs >= 180) { finish(); break }
        }
    }
    DisposableEffect(Unit) { onDispose { if (rec[0] != null) { stop(); file.delete() } } }
    Row(Modifier.fillMaxWidth().padding(8.dp).clip(RoundedCornerShape(24.dp)).background(Card).padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = { stop(); file.delete(); onCancel() }) { MIcon(Icons.Rounded.Delete, contentDescription = "Discard", tint = Color(0xFFF87171)) }
        Box(Modifier.size(10.dp).clip(CircleShape).background(Color(0xFFEF4444)))
        Text("  Recording  " + voiceMmss(secs) + "  /  3:00", color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f))
        IconButton(onClick = { if (started) finish() }) { MIcon(Icons.Rounded.Send, contentDescription = "Send voice message", tint = Purple) }
    }
}

@Composable
fun VoicePlayer(ref: String, secs: Int, senderDid: String = ref.substringBefore("/"), senderName: String = "") {
    val ctx = LocalContext.current
    val mp = remember(ref) { arrayOfNulls<MediaPlayer>(1) }
    var playing by remember(ref) { mutableStateOf(false) }
    var busy by remember(ref) { mutableStateOf(false) }
    var pos by remember(ref) { mutableIntStateOf(0) }
    DisposableEffect(ref) { onDispose { try { mp[0]?.release() } catch (e: Exception) { }; mp[0] = null } }
    LaunchedEffect(playing) { while (playing) { try { mp[0]?.let { pos = it.currentPosition } } catch (e: Exception) { }; delay(200) } }
    fun toggle() {
        val p = mp[0]
        if (p != null) { if (p.isPlaying) { p.pause(); playing = false } else { p.start(); playing = true }; return }
        busy = true
        try {
            val m = MediaPlayer()
            m.setAudioAttributes(AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).setUsage(AudioAttributes.USAGE_MEDIA).build())
            m.setDataSource(ctx, Uri.parse(BASE + "/api/voice/" + ref), mapOf("Authorization" to "Bearer " + Api.token))
            m.setOnPreparedListener { busy = false; it.start(); playing = true }
            m.setOnCompletionListener { playing = false; pos = 0; try { it.seekTo(0) } catch (e: Exception) { } }
            m.setOnErrorListener { x, _, _ ->
                busy = false; playing = false; pos = 0
                try { x.release() } catch (e: Exception) { }; mp[0] = null
                Toast.makeText(ctx, "Could not play this voice message.", Toast.LENGTH_SHORT).show(); true
            }
            mp[0] = m
            m.prepareAsync()
        } catch (e: Exception) { busy = false; Toast.makeText(ctx, "Could not play this voice message.", Toast.LENGTH_SHORT).show() }
    }
    val prog = if (secs > 0) (pos / 1000f / secs).coerceIn(0f, 1f) else 0f
    val tr = rememberInfiniteTransition(label = "wave")
    val pulse by tr.animateFloat(0f, 1f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "pulse")
    val bars = remember(ref) { val hh = ref.hashCode(); List(30) { i -> 0.25f + (((hh shr (i % 24)) xor (i * 7919)) and 0xFF) / 255f * 0.75f } }
    Row(Modifier.width(250.dp), verticalAlignment = Alignment.CenterVertically) {
        Box {
            Box(Modifier.size(42.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(2.dp)) { RealDp(senderDid, senderName, 38.dp) }
            Box(Modifier.align(Alignment.BottomEnd).size(16.dp).clip(CircleShape).background(Color(0xFF22C55E)), contentAlignment = Alignment.Center) {
                MIcon(Icons.Rounded.Mic, contentDescription = null, tint = Color.White, modifier = Modifier.size(10.dp))
            }
        }
        Box(Modifier.padding(start = 8.dp).size(36.dp).clip(CircleShape).background(Color.White).clickable(enabled = !busy) { toggle() }, contentAlignment = Alignment.Center) {
            if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Purple, strokeWidth = 2.dp)
            else MIcon(if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = if (playing) "Pause" else "Play", tint = Color(0xFF6D28D9))
        }
        Column(Modifier.weight(1f).padding(start = 8.dp)) {
            Canvas(Modifier.fillMaxWidth().height(28.dp)) {
                val n = bars.size; val gap = size.width / n; val bw = gap * 0.55f
                bars.forEachIndexed { i, v ->
                    val on = (i + 0.5f) / n <= prog
                    val k = if (playing) 0.8f + 0.2f * (if (i % 2 == 0) pulse else 1f - pulse) else 1f
                    val bh = size.height * v * k
                    drawRoundRect(color = if (on) Color.White else Color(0x66FFFFFF), topLeft = Offset(i * gap + (gap - bw) / 2f, (size.height - bh) / 2f), size = Size(bw, bh), cornerRadius = CornerRadius(bw / 2f))
                }
            }
            Text(voiceMmss(if (playing || pos > 0) pos / 1000 else secs), color = Color(0xCCFFFFFF), fontSize = 11.sp)
        }
    }
}

/* the person's real profile photo; their first letter shows only if they have no photo */
@Composable
fun RealDp(did: String, name: String, size: Dp) {
    Box(Modifier.size(size).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF0891B2)))), contentAlignment = Alignment.Center) {
        Text(name.trim().take(1).uppercase().ifEmpty { "M" }, color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.42f).sp)
        if (did.startsWith("did:")) AsyncImage(model = Api.avatarUrl(did), contentDescription = name, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().clip(CircleShape))
    }
}
