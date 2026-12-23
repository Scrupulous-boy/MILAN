package life.milan.app

import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* MILAN-PREMIUM-COMPOSER: animated new-post screen */

@Composable
private fun Modifier.composeRise(i: Int): Modifier {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(90L + i * 70L); a.animateTo(1f, spring(dampingRatio = 0.78f, stiffness = 240f)) }
    return this.graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationY = (1f - a.value) * 70f }
}

@Composable
private fun SegItem(label: String, icon: ImageVector, modifier: Modifier, onClick: () -> Unit) {
    Row(
        modifier.fillMaxHeight().clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { onClick() },
        horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically
    ) {
        MIcon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
        Spacer(Modifier.width(6.dp))
        Text(label, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun PostedBurst() {
    val s = remember { Animatable(0.3f) }
    LaunchedEffect(Unit) { s.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 300f)) }
    Box(Modifier.fillMaxSize().background(Color(0xCC050816)), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(
                Modifier.size(96.dp).graphicsLayer { scaleX = s.value; scaleY = s.value }.clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF06B6D4)))),
                contentAlignment = Alignment.Center
            ) { MIcon(Icons.Rounded.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(48.dp)) }
            Text("Posted", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 16.dp))
        }
    }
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
    var text by remember { mutableStateOf(ShareNav.takeText()) }
    var isPublic by remember { mutableStateOf(true) }
    var story by remember { mutableStateOf(false) }
    var closeOnly by remember { mutableStateOf(false) }
    var editClose by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var posted by remember { mutableStateOf(false) }
    var progress by remember { mutableFloatStateOf(0f) }
    var msg by remember { mutableStateOf("") }
    var extras by remember { mutableStateOf<List<SlidePick>>(emptyList()) }
    DisposableEffect(Unit) { TagPick.pending.value = emptyList(); MentionPick.pending.value = emptyList(); onDispose { TagPick.pending.value = emptyList(); MentionPick.pending.value = emptyList() } }
    val onPicked: (List<Uri>) -> Unit = pk@{ picked: List<Uri> ->
        /* MILAN-CAROUSEL: up to 10 photos or videos; the first is the cover, the rest become slides */
        val u = picked.firstOrNull() ?: return@pk
        extras = picked.drop(1).take(9).mapNotNull { x -> slideInfo(ctx, x) }
        val m = ctx.contentResolver.getType(u) ?: ""
        if (!m.startsWith("image/") && !m.startsWith("video/")) { msg = "Choose a photo or a video."; return@pk }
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
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { onPicked(it) }
    /* MILAN-DRAFTS */
    val dctx = LocalContext.current
    var askDraft by remember { mutableStateOf(false) }
    var drafts by remember { mutableStateOf(Drafts.list(dctx)) }
    var showDrafts by remember { mutableStateOf(drafts.isNotEmpty()) }
    var draftId by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { StickerPick.pending.value = null }
    fun publish() {
        scope.launch {
            busy = true; msg = ""; progress = 0f
            val u = uri
            var id = ""
            var ok = false
            val made = mutableListOf<String>()
            try {
                val r = Api.createPost(text.trim(), (if (story && closeOnly) "close" else if (isPublic) "public" else "private"), if (u != null) mime else null, size, fname, story && u != null)
                if (story && u != null) StickerPick.pending.value?.let { sk -> try { Api.setSticker(r.first, sk) } catch (e: Exception) { } }
                if (story) StickerPick.pending.value = null
                id = r.first
                val up = r.second
                val total = 1 + extras.size
                if (u != null && up != null) Api.uploadMedia(ctx, up, u, mime, size) { progress = it / total }
                /* MILAN-MULTI-POST: every extra item becomes its own post (grid, home and reels) with the same caption, song, tags, privacy and story choice */
                if (u != null) extras.forEachIndexed { k, s ->
                    val r2 = Api.createPost(text.trim(), (if (story && closeOnly) "close" else if (isPublic) "public" else "private"), s.mime, s.size, s.name, story)
                    made.add(r2.first)
                    r2.second?.let { up2 -> Api.uploadMedia(ctx, up2, s.uri, s.mime, s.size) { f -> progress = (k + 1 + f) / total } }
                }
                ok = true
            } catch (e: Exception) {
                if (id.isNotEmpty() && u != null) { try { Api.deletePost(id) } catch (x: Exception) { } }; made.forEach { m -> if (m.isNotEmpty()) try { Api.deletePost(m) } catch (x: Exception) { } }
                msg = niceErr(e, "Could not publish. Try again."); busy = false
            }
            if (ok) { busy = false; posted = true; delay(900); onPosted() }
        }
    }

    val purple = Color(0xFF7C3AED); val cyan = Color(0xFF06B6D4); val pink = Color(0xFFDB2777)
    val inf = rememberInfiniteTransition(label = "composer")
    val flow by inf.animateFloat(0f, 600f, infiniteRepeatable(tween(2800, easing = LinearEasing), RepeatMode.Restart), label = "flow")
    val pulse by inf.animateFloat(0.92f, 1.08f, infiniteRepeatable(tween(1400, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "pulse")
    val sheet = remember { Animatable(0f) }
    LaunchedEffect(Unit) { sheet.animateTo(1f, spring(dampingRatio = 0.82f, stiffness = 220f)) }
    val shownProgress by animateFloatAsState(progress, tween(250), label = "up")
    /* MILAN-COMPOSER-COMPACT: slim media strip that opens into a preview */
    val mediaH by animateDpAsState(if (uri == null) 84.dp else 220.dp, spring(dampingRatio = 0.8f, stiffness = 300f), label = "mh")
    val can = !busy && !posted && (text.isNotBlank() || uri != null)
    val pubSrc = remember { MutableInteractionSource() }
    val pubPressed by pubSrc.collectIsPressedAsState()
    val pubScale by animateFloatAsState(if (pubPressed) 0.9f else 1f, spring(dampingRatio = 0.5f, stiffness = 600f), label = "pub")

    if (askDraft) SaveDraftDialog(
        onSave = { Drafts.save(dctx, draftId, text, listOfNotNull(uri) + extras.map { it.uri }, story); askDraft = false; onClose() },
        onDiscard = { askDraft = false; onClose() }, onKeep = { askDraft = false })
    if (showDrafts && uri == null && text.isBlank()) DraftsDialog(drafts,
        onPick = { dr ->
            showDrafts = false; Drafts.remove(dctx, dr.id); drafts = Drafts.list(dctx); draftId = dr.id
            try { if (dr.uris.isNotEmpty()) onPicked(dr.uris.map { Uri.parse(it) }) } catch (e: Exception) { android.widget.Toast.makeText(dctx, "This draft's photos are no longer on your phone.", android.widget.Toast.LENGTH_SHORT).show() }
            text = dr.text; story = dr.story
        },
        onDelete = { dr -> Drafts.remove(dctx, dr.id); drafts = Drafts.list(dctx); if (drafts.isEmpty()) showDrafts = false },
        onNew = { showDrafts = false })
    Dialog(onDismissRequest = { if (!busy) { if (uri != null || text.isNotBlank()) askDraft = true else onClose() } }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().milanBg()) {
            Column(Modifier.fillMaxSize().imePadding().graphicsLayer { alpha = sheet.value.coerceIn(0f, 1f); translationY = (1f - sheet.value) * 500f }) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        Modifier.size(40.dp).clip(CircleShape).background(Color(0x1AFFFFFF)).border(1.dp, Color(0x22FFFFFF), CircleShape).clickable(enabled = !busy) { if (uri != null || text.isNotBlank()) askDraft = true else onClose() },
                        contentAlignment = Alignment.Center
                    ) { MIcon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White) }
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text("New post", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                        Text("Share a moment on MILAN", color = Muted, fontSize = 12.sp)
                    }
                    Box(
                        Modifier.graphicsLayer { scaleX = pubScale; scaleY = pubScale }.clip(RoundedCornerShape(22.dp))
                            .background(
                                if (can || busy) Brush.linearGradient(listOf(purple, pink, cyan), start = Offset(flow, 0f), end = Offset(flow + 320f, 140f), tileMode = TileMode.Mirror)
                                else Brush.linearGradient(listOf(Color(0x22FFFFFF), Color(0x22FFFFFF)))
                            )
                            .clickable(interactionSource = pubSrc, indication = null, enabled = can) { publish() }
                            .padding(horizontal = 20.dp, vertical = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        if (busy) Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(modifier = Modifier.size(14.dp), color = Color.White, strokeWidth = 2.dp)
                            Spacer(Modifier.width(8.dp))
                            Text("Posting", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        } else Text("Publish", color = if (can) Color.White else Muted, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                }
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(
                        Modifier.composeRise(0).fillMaxWidth().height(mediaH).clip(RoundedCornerShape(22.dp))
                            .background(Brush.verticalGradient(listOf(Color(0x1A7C3AED), Color(0x0D06B6D4))))
                            .border(1.5.dp, Brush.linearGradient(listOf(purple, cyan, pink), start = Offset(flow, 0f), end = Offset(flow + 520f, 520f), tileMode = TileMode.Mirror), RoundedCornerShape(22.dp))
                            .clickable(enabled = !busy && uri == null) { pick.launch(arrayOf("image/*", "video/*")) },
                        contentAlignment = Alignment.Center
                    ) {
                        Crossfade(targetState = uri, label = "media") { cu ->
                            if (cu == null) Row(Modifier.fillMaxSize().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    Modifier.size(48.dp).graphicsLayer { scaleX = pulse; scaleY = pulse }.clip(RoundedCornerShape(16.dp)).background(Brush.linearGradient(listOf(purple, cyan))),
                                    contentAlignment = Alignment.Center
                                ) { MIcon(Icons.Outlined.AddPhotoAlternate, contentDescription = null, tint = Color.White, modifier = Modifier.size(24.dp)) }
                                Column(Modifier.weight(1f).padding(start = 14.dp)) {
                                    Text("Add photos or videos", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                    Text("Up to 10 from your gallery \u00b7 500 MB each", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp))
                                }
                                Box(Modifier.size(32.dp).clip(CircleShape).background(Color(0x1FFFFFFF)).border(1.dp, Color(0x22FFFFFF), CircleShape), contentAlignment = Alignment.Center) {
                                    MIcon(Icons.Rounded.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                                }
                            } else if (mime.startsWith("image/")) AsyncImage(model = cu, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                            else VideoPreview(cu)
                        }
                        if (uri != null) {
                            Row(
                                Modifier.align(Alignment.TopStart).padding(12.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x99000000)).padding(horizontal = 10.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                MIcon(if (mime.startsWith("video/")) Icons.Rounded.Videocam else Icons.Rounded.Image, contentDescription = null, tint = Color.White, modifier = Modifier.size(14.dp))
                                Spacer(Modifier.width(5.dp))
                                Text((if (mime.startsWith("video/")) "Video" else "Photo") + (if (extras.isNotEmpty()) " + ${extras.size} more (${extras.size + 1} posts)" else ""), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            }
                            Row(Modifier.align(Alignment.TopEnd).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    Modifier.clip(RoundedCornerShape(14.dp)).background(Color(0x99000000)).clickable(enabled = !busy) { pick.launch(arrayOf("image/*", "video/*")) }
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                ) { Text("Change", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
                                Box(
                                    Modifier.size(30.dp).clip(CircleShape).background(Color(0x99000000)).clickable(enabled = !busy) { uri = null; mime = ""; size = 0L; story = false; extras = emptyList() },
                                    contentAlignment = Alignment.Center
                                ) { MIcon(Icons.Rounded.Close, contentDescription = "Remove", tint = Color.White, modifier = Modifier.size(16.dp)) }
                            }
                        }
                    }
                    Column(
                        Modifier.composeRise(1).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color(0x12FFFFFF))
                            .border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(22.dp)).padding(6.dp)
                    ) {
                        OutlinedTextField(
                            text, { text = it.take(5000) }, placeholder = { Text("Write a caption...") }, minLines = 2, maxLines = 6, modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White, unfocusedTextColor = Color.White, cursorColor = Color(0xFFC4B5FD),
                                focusedBorderColor = Color.Transparent, unfocusedBorderColor = Color.Transparent,
                                focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
                                focusedPlaceholderColor = Muted, unfocusedPlaceholderColor = Muted
                            )
                        )
                        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Spacer(Modifier.weight(1f))
                            Text("${text.length}/5000", color = Muted, fontSize = 11.sp)
                        }
                        Box(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 4.dp)) { AiCaptionBar(text) { text = it } }
                        MentionSuggest(text) { t -> text = t }
                    }
                    Box(Modifier.composeRise(2).fillMaxWidth()) { ComposerSongRow() }
                    Box(Modifier.composeRise(3).fillMaxWidth()) { TagPeopleRow(busy) }
                    Column(Modifier.composeRise(3).fillMaxWidth()) {
                        Text("Who can see this", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(start = 4.dp, bottom = 8.dp))
                        val seg by animateFloatAsState(if (isPublic) 0f else 1f, spring(dampingRatio = 0.75f, stiffness = 380f), label = "seg")
                        BoxWithConstraints(
                            Modifier.fillMaxWidth().height(44.dp).clip(RoundedCornerShape(22.dp)).background(Color(0x14FFFFFF))
                                .border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(22.dp)).padding(4.dp)
                        ) {
                            val w = maxWidth / 2
                            Box(Modifier.offset(x = w * seg).width(w).fillMaxHeight().clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(purple, pink))))
                            Row(Modifier.fillMaxSize()) {
                                SegItem("Public", Icons.Rounded.Public, Modifier.weight(1f)) { if (!busy) isPublic = true }
                                SegItem("Only me", Icons.Rounded.Lock, Modifier.weight(1f)) { if (!busy) isPublic = false }
                            }
                        }
                    }
                    AnimatedVisibility(visible = uri != null, enter = fadeIn() + expandVertically(), exit = fadeOut() + shrinkVertically()) {
                        Row(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Color(0x12FFFFFF)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(20.dp))
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(Modifier.size(36.dp).clip(CircleShape).background(Brush.linearGradient(listOf(pink, purple))), contentAlignment = Alignment.Center) {
                                MIcon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                            }
                            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                                Text("Share as story", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                Text("Shows on your story circle for 24 hours", color = Muted, fontSize = 11.sp)
                            }
                            Switch(checked = story, onCheckedChange = { story = it }, colors = SwitchDefaults.colors(checkedTrackColor = Purple))
                            if (story) StickerChip()
                        }
                    }
                    AnimatedVisibility(visible = story && uri != null, enter = fadeIn() + expandVertically(), exit = fadeOut() + shrinkVertically()) {
                        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Color(0x1422C55E)).border(1.dp, Color(0x4422C55E), RoundedCornerShape(20.dp)).padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(36.dp).clip(CircleShape).background(Color(0xFF22C55E)), contentAlignment = Alignment.Center) { MIcon(Icons.Rounded.Star, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp)) }
                            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                                Text("Close Friends only", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                Text("Only your Close Friends list sees this story", color = Muted, fontSize = 11.sp)
                            }
                            TextButton(onClick = { editClose = true }) { Text("Edit list", color = Color(0xFF22C55E), fontSize = 12.sp) }
                            Switch(checked = closeOnly, onCheckedChange = { closeOnly = it }, colors = SwitchDefaults.colors(checkedTrackColor = Color(0xFF22C55E)))
                        }
                    }
                    if (editClose) CloseFriendsSheet { editClose = false }
                    AnimatedVisibility(visible = busy && uri != null, enter = fadeIn() + expandVertically(), exit = fadeOut() + shrinkVertically()) {
                        Column(Modifier.fillMaxWidth()) {
                            Box(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).background(Color(0x1FFFFFFF))) {
                                Box(
                                    Modifier.fillMaxWidth(shownProgress.coerceIn(0f, 1f)).fillMaxHeight().clip(RoundedCornerShape(4.dp))
                                        .background(Brush.linearGradient(listOf(purple, cyan, pink), start = Offset(flow, 0f), end = Offset(flow + 300f, 0f), tileMode = TileMode.Mirror))
                                )
                            }
                            Text("Uploading " + (shownProgress * 100).toInt() + "%", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                        }
                    }
                    if (msg.isNotEmpty()) Text(msg, color = Color(0xFFF87171))
                    Spacer(Modifier.height(24.dp))
                }
            }
            if (posted) PostedBurst()
        }
    }
}
