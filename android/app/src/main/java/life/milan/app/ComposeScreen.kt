package life.milan.app

import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import kotlinx.coroutines.launch

@Composable
private fun ModeChip(label: String, on: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.clip(RoundedCornerShape(18.dp)).background(if (on) Purple else Color(0x1AFFFFFF)).clickable { onClick() }.padding(horizontal = 18.dp, vertical = 9.dp)
    ) { Text(label, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
}

@Composable
private fun VideoPreview(u: Uri) {
    val ctx = LocalContext.current
    val player = remember(u) {
        ExoPlayer.Builder(ctx).build().apply { setMediaItem(MediaItem.fromUri(u)); volume = 0f; repeatMode = Player.REPEAT_MODE_ONE; prepare(); playWhenReady = true }
    }
    DisposableEffect(player) { onDispose { player.release() } }
    AndroidView(
        factory = { c -> PlayerView(c).apply { useController = false; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM } },
        update = { it.player = player }, modifier = Modifier.fillMaxSize()
    )
}

@Composable
fun Composer(onClose: () -> Unit, onPosted: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var uri by remember { mutableStateOf<Uri?>(null) }
    var mime by remember { mutableStateOf("") }
    var size by remember { mutableLongStateOf(0L) }
    var fname by remember { mutableStateOf("media") }
    var text by remember { mutableStateOf("") }
    var isPublic by remember { mutableStateOf(true) }
    var story by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var progress by remember { mutableFloatStateOf(0f) }
    var msg by remember { mutableStateOf("") }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u: Uri? ->
        if (u == null) return@rememberLauncherForActivityResult
        val m = ctx.contentResolver.getType(u) ?: ""
        if (!m.startsWith("image/") && !m.startsWith("video/")) { msg = "Choose a photo or a video."; return@rememberLauncherForActivityResult }
        var n = "media"; var sz = 0L
        try {
            ctx.contentResolver.query(u, null, null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); val j = c.getColumnIndex(OpenableColumns.SIZE)
                    if (i >= 0) n = c.getString(i) ?: n
                    if (j >= 0) sz = c.getLong(j)
                }
            }
        } catch (e: Exception) { }
        if (sz <= 0L) { msg = "Could not read this file." }
        else if (sz > 500L * 1024 * 1024) { msg = "File is too large (max 500 MB)." }
        else { uri = u; mime = m; size = sz; fname = n; msg = "" }
    }
    fun publish() {
        scope.launch {
            busy = true; msg = ""; progress = 0f
            val u = uri
            var id = ""
            try {
                val r = Api.createPost(text.trim(), if (isPublic) "public" else "private", if (u != null) mime else null, size, fname, story && u != null)
                id = r.first
                val up = r.second
                if (u != null && up != null) Api.uploadMedia(ctx, up, u, mime, size) { progress = it }
                busy = false
                onPosted()
            } catch (e: Exception) {
                if (id.isNotEmpty() && u != null) { try { Api.deletePost(id) } catch (x: Exception) { } }
                msg = niceErr(e, "Could not publish. Try again."); busy = false
            }
        }
    }
    Dialog(onDismissRequest = { if (!busy) onClose() }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().milanBg()) {
            Row(Modifier.fillMaxWidth().padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { if (!busy) onClose() }) { MIcon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White) }
                Text("New post", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                val can = !busy && (text.isNotBlank() || uri != null)
                TextButton(onClick = { publish() }, enabled = can) {
                    Text(if (busy) "Publishing..." else "Publish", color = if (can) Color(0xFFC4B5FD) else Muted, fontWeight = FontWeight.Bold)
                }
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Box(
                    Modifier.fillMaxWidth().aspectRatio(0.8f).clip(RoundedCornerShape(16.dp)).background(Card)
                        .border(1.dp, Color(0x337C3AED), RoundedCornerShape(16.dp))
                        .clickable(enabled = !busy) { pick.launch(arrayOf("image/*", "video/*")) },
                    contentAlignment = Alignment.Center
                ) {
                    val u = uri
                    if (u == null) Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        MIcon(Icons.Outlined.AddPhotoAlternate, contentDescription = null, tint = Color(0xFFC4B5FD), modifier = Modifier.size(48.dp))
                        Text("Tap to choose a photo or video", color = Muted, modifier = Modifier.padding(top = 8.dp))
                    }
                    else if (mime.startsWith("image/")) AsyncImage(model = u, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    else VideoPreview(u)
                }
                OutlinedTextField(text, { text = it.take(5000) }, placeholder = { Text("Write a caption...") }, minLines = 3, maxLines = 8, modifier = Modifier.fillMaxWidth())
                AiCaptionBar(text) { text = it }
                ComposerSongRow()
                Text("Who can see this", color = Muted, fontSize = 13.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ModeChip("Public", isPublic) { isPublic = true }
                    ModeChip("Only me", !isPublic) { isPublic = false }
                }
                if (uri != null) Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Share as story", color = Color.White, modifier = Modifier.weight(1f))
                    Switch(checked = story, onCheckedChange = { story = it }, colors = SwitchDefaults.colors(checkedTrackColor = Purple))
                }
                if (busy && uri != null) {
                    LinearProgressIndicator(progress = { progress }, color = Purple, modifier = Modifier.fillMaxWidth())
                    Text("Uploading " + (progress * 100).toInt() + "%", color = Muted, fontSize = 12.sp)
                }
                if (msg.isNotEmpty()) Text(msg, color = Color(0xFFF87171))
            }
        }
    }
}
