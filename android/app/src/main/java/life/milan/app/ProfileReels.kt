package life.milan.app

import android.content.Intent
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* MILAN-PROFILE-REELS: a person's reels open full screen from their profile, swipeable, with every reel option */
@OptIn(ExperimentalFoundationApi::class)
@androidx.annotation.OptIn(markerClass = [UnstableApi::class])
@Composable
fun ProfileReelPager(list: List<Post>, start: Int, canDelete: Boolean, onClose: () -> Unit, onDeleted: (String) -> Unit) {
    val ctx = LocalContext.current
    var reels by remember { mutableStateOf(list) }
    if (reels.isEmpty()) { LaunchedEffect(Unit) { onClose() }; return }
    var muted by remember { mutableStateOf(false) }
    var speed by remember { mutableStateOf(1f) }
    var commentFor by remember { mutableStateOf<String?>(null) }
    var moreFor by remember { mutableStateOf<Post?>(null) }
    val player = remember {
        ExoPlayer.Builder(ctx).setMediaSourceFactory(ReelCache.sourceFactory(ctx)).setLoadControl(ReelCache.loadControl()).build().apply { repeatMode = Player.REPEAT_MODE_ONE }
    }
    DisposableEffect(Unit) { onDispose { player.release() } }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e -> if (e == Lifecycle.Event.ON_PAUSE) player.pause() }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    val pager = rememberPagerState(initialPage = start.coerceIn(0, list.size - 1)) { reels.size }
    LaunchedEffect(pager.currentPage, reels) {
        val cur = reels.getOrNull(pager.currentPage) ?: return@LaunchedEffect
        if (cur.ytId.isNotEmpty()) { player.stop(); player.clearMediaItems() }
        else {
            val u = Api.mediaUrl(cur)
            if (u.isNotEmpty()) { player.setMediaItem(MediaItem.fromUri(u)); player.prepare(); player.playWhenReady = true }
        }
        ReelCache.preload(ctx, reels, pager.currentPage)
        delay(2000)
        try { Api.view(cur.id) } catch (e: Exception) { }
    }
    LaunchedEffect(muted) { player.volume = if (muted) 0f else 1f; SongCtl.paused.value = muted }
    LaunchedEffect(speed) { player.setPlaybackSpeed(speed) }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            VerticalPager(state = pager, modifier = Modifier.fillMaxSize()) { page ->
                val p = reels[page]
                val scope = rememberCoroutineScope()
                var liked by remember(p.id) { mutableStateOf(p.liked) }
                var likes by remember(p.id) { mutableIntStateOf(p.likes) }
                val doLike: () -> Unit = { scope.launch { try { val r = Api.like(p.id); liked = r.first; likes = r.second } catch (e: Exception) { } } }
                Box(Modifier.fillMaxSize().pointerInput(p.id) {
                    detectTapGestures(onTap = { if (p.ytId.isEmpty()) player.playWhenReady = !player.playWhenReady }, onDoubleTap = { if (!liked) doLike() })
                }) {
                    if (p.ytId.isNotEmpty()) {
                        AsyncImage(model = "https://i.ytimg.com/vi/${p.ytId}/hqdefault.jpg", contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        Box(
                            Modifier.align(Alignment.Center).size(72.dp).clip(CircleShape).background(Color(0x99000000)).clickable { ReelNav.target.value = p.id; onClose() },
                            contentAlignment = Alignment.Center
                        ) { MIcon(Icons.Rounded.PlayArrow, contentDescription = "Play", tint = Color.White, modifier = Modifier.size(40.dp)) }
                    } else {
                        AsyncImage(model = "https://milanlife.in/api/thumb/${p.id}.jpg", contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        if (page == pager.currentPage) AndroidView(
                            factory = { c -> PlayerView(c).apply { useController = false; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM; setShutterBackgroundColor(android.graphics.Color.TRANSPARENT); this.player = player } },
                            update = { it.player = player }, modifier = Modifier.fillMaxSize()
                        )
                    }
                    Row(Modifier.align(Alignment.TopStart).padding(start = 12.dp, end = 72.dp, top = 64.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(40.dp).clip(CircleShape).background(androidx.compose.ui.graphics.Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(2.dp)) {
                            AsyncImage(model = Api.avatarUrl(p.did), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().clip(CircleShape).background(Color(0xFF151827)))
                        }
                        Column(Modifier.padding(start = 10.dp)) {
                            Text(p.name.ifEmpty { "MILAN" }, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp, style = androidx.compose.ui.text.TextStyle(shadow = androidx.compose.ui.graphics.Shadow(color = Color(0x99000000), blurRadius = 8f)))
                            if (p.songId.isNotEmpty()) SongHeaderLine(p.id, p.songId, p.songTitle, p.songArtist, !p.isVideo && p.ytId.isEmpty())
                            if (page == pager.currentPage && p.songId.isNotEmpty() && !p.isVideo && p.ytId.isEmpty()) SongAutoPlayer(p.id, p.songId)
                        }
                    }
                    Column(Modifier.align(Alignment.BottomStart).padding(start = 14.dp, end = 84.dp, bottom = 18.dp)) {
                        if (p.text.isNotEmpty()) RichText(p.text, p.mentions, Color.White, 15.sp, 2, Modifier.padding(top = 8.dp))
                        if (p.ytId.isNotEmpty()) YtBadge()
                    }
                    Column(Modifier.align(Alignment.BottomEnd).padding(end = 10.dp, bottom = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        IconButton(onClick = doLike) {
                            Box(Modifier.milanLikeBurst(liked), contentAlignment = Alignment.Center) {
                                MIcon(if (liked) Icons.Rounded.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like", tint = if (liked) Color(0xFFEF4444) else Color.White, modifier = Modifier.size(30.dp))
                            }
                        }
                        Text("$likes", color = Color.White, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        IconButton(onClick = { commentFor = p.id }) { MIcon(MilanIcons.Comment, contentDescription = "Comments", tint = Color.White, modifier = Modifier.size(28.dp)) }
                        Text("${p.comments}", color = Color.White, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        IconButton(onClick = {
                            val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Watch this MILAN Reel: https://milanlife.in/r/${p.id}")
                            ctx.startActivity(Intent.createChooser(i, "Share"))
                        }) { MIcon(Icons.Outlined.Share, contentDescription = "Share", tint = Color.White, modifier = Modifier.size(28.dp)) }
                        Spacer(Modifier.height(10.dp))
                        if (!p.mine && p.accessMode == "public") RepostButton(p)
                        ReelSaveButton(p.id)
                        Spacer(Modifier.height(10.dp))
                        ReelMoreButton { moreFor = p }
                        if (canDelete && p.mine) {
                            Spacer(Modifier.height(10.dp))
                            ReelDelete(p.id) { onDeleted(p.id); val left = reels.filter { x -> x.id != p.id }; if (left.isEmpty()) onClose() else reels = left }
                        }
                        Spacer(Modifier.height(14.dp))
                        IconButton(onClick = { muted = !muted }) { MIcon(if (muted) Icons.Rounded.VolumeOff else Icons.Rounded.VolumeUp, contentDescription = "Sound", tint = Color.White) }
                    }
                }
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("Reels", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                Text("${pager.currentPage + 1} / ${reels.size}", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(end = 12.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x66000000)).padding(horizontal = 10.dp, vertical = 4.dp))
            }
            commentFor?.let { id -> CommentsSheet(id) { commentFor = null } }
            moreFor?.let { mp -> ReelMoreSheet(mp, speed, mp.ytId.isEmpty(), onSpeed = { speed = it }, onHide = { val left = reels.filter { x -> x.id != mp.id }; if (left.isEmpty()) onClose() else reels = left }) { moreFor = null } }
        }
    }
}
