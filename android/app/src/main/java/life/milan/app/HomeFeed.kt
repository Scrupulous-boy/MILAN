package life.milan.app

import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import android.view.TextureView
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.graphicsLayer
import androidx.media3.common.VideoSize
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import coil.compose.AsyncImage
import androidx.compose.ui.platform.LocalLifecycleOwner

/* MILAN-HOME-FEED: Home is a scrolling feed like Instagram: header, photo or video, then like / comment / repost / share / save, then the caption and time */

/* the video fills its box like a cropped photo and never draws outside it */
fun feedCrop(tv: TextureView, vs: VideoSize) {
    val vw = vs.width * (if (vs.pixelWidthHeightRatio > 0f) vs.pixelWidthHeightRatio else 1f); val vh = vs.height.toFloat()
    val w = tv.width.toFloat(); val h = tv.height.toFloat()
    if (vw <= 0f || vh <= 0f || w <= 0f || h <= 0f) return
    val s = maxOf(w / vw, h / vh)
    tv.setTransform(android.graphics.Matrix().apply { setScale(vw * s / w, vh * s / h, w / 2f, h / 2f) })
}

fun feedCount(n: Int): String = when {
    n >= 1_000_000 -> String.format(Locale.US, "%.1fM", n / 1_000_000.0).replace(".0M", "M")
    n >= 10_000 -> String.format(Locale.US, "%.1fK", n / 1000.0).replace(".0K", "K")
    else -> String.format(Locale.US, "%,d", n)
}

fun feedAgo(iso: String): String {
    val t = (try { SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.parse(iso)?.time } catch (e: Exception) { null }) ?: return ""
    val s = (System.currentTimeMillis() - t) / 1000
    fun n(v: Long, u: String) = "$v $u" + (if (v == 1L) "" else "s") + " ago"
    return when {
        s < 60 -> "Just now"
        s < 3600 -> n(s / 60, "minute")
        s < 86400 -> n(s / 3600, "hour")
        s < 7 * 86400 -> n(s / 86400, "day")
        else -> {
            val y = SimpleDateFormat("yyyy", Locale.US)
            SimpleDateFormat(if (y.format(Date(t)) == y.format(Date())) "d MMMM" else "d MMMM yyyy", Locale.US).format(Date(t))
        }
    }
}

@Composable
fun HomeFeed(active: Boolean, onAuthFail: () -> Unit) {
    val ctx = LocalContext.current
    val activeNow by rememberUpdatedState(active)
    var feed by remember { mutableStateOf<List<Post>>(emptyList()) }
    var loaded by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    var following by remember { mutableStateOf<Set<String>>(emptySet()) }
    var muted by remember { mutableStateOf(true) }
    var commentFor by remember { mutableStateOf<String?>(null) }
    var moreFor by remember { mutableStateOf<Post?>(null) }
    val listState = rememberLazyListState()
    val player = remember { ExoPlayer.Builder(ctx).setMediaSourceFactory(ReelCache.sourceFactory(ctx)).setLoadControl(ReelCache.loadControl()).build().apply { repeatMode = Player.REPEAT_MODE_ONE; volume = 0f } }
    DisposableEffect(Unit) { onDispose { player.release() } }
    var vsize by remember { mutableStateOf(VideoSize.UNKNOWN) }
    DisposableEffect(player) {
        val l = object : Player.Listener { override fun onVideoSizeChanged(videoSize: VideoSize) { vsize = videoSize } }
        player.addListener(l); onDispose { player.removeListener(l) }
    }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e ->
            if (e == Lifecycle.Event.ON_PAUSE) player.pause()
            else if (e == Lifecycle.Event.ON_RESUME && activeNow) player.play()
        }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    LaunchedEffect(FeedNav.refresh.intValue, RefreshNav.tick.intValue) {
        try {
            val home = try { Api.posts("home", 30) } catch (e: AuthException) { throw e } catch (e: Exception) { emptyList() }
            val pub = Api.posts("public", 30)
            feed = (home + pub).distinctBy { it.id }
                .filter { !it.story && !it.id.startsWith("cv_") && it.ytId.isEmpty() && (it.isVideo || it.isImage) }
                .sortedByDescending { it.createdAt }
            err = ""
        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not load posts.") }
        loaded = true
        try { following = Api.followingSet() } catch (e: Exception) { }
    }
    val playId by remember {
        derivedStateOf {
            val info = listState.layoutInfo
            info.visibleItemsInfo.mapNotNull { v ->
                val p = feed.getOrNull(v.index)
                if (p == null || !p.isVideo) null
                else { val top = maxOf(v.offset, info.viewportStartOffset); val bot = minOf(v.offset + v.size, info.viewportEndOffset); p.id to (bot - top) }
            }.filter { it.second > 0 }.maxByOrNull { it.second }?.first ?: ""
        }
    }
    LaunchedEffect(playId) {
        if (playId.isEmpty()) { player.playWhenReady = false; return@LaunchedEffect }
        val p = feed.firstOrNull { it.id == playId } ?: return@LaunchedEffect
        player.setMediaItem(MediaItem.fromUri(Api.mediaUrl(p))); player.prepare(); player.playWhenReady = activeNow
        delay(2000); try { Api.view(p.id) } catch (e: Exception) { }
    }
    LaunchedEffect(active) { player.playWhenReady = active && playId.isNotEmpty() }
    LaunchedEffect(muted) { player.volume = if (muted) 0f else 1f }
    Box(Modifier.fillMaxSize().background(Bg)) {
        if (feed.isEmpty()) Text(if (!loaded) "Loading posts..." else if (err.isNotEmpty()) err else "No posts yet. Follow people to see their posts here.", color = Muted, modifier = Modifier.align(Alignment.Center).padding(24.dp))
        else LazyColumn(state = listState, modifier = Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 96.dp)) {
            items(feed, key = { it.id }) { p ->
                Box(Modifier.animateItem().milanFeedFx(p.id, listState)) {
                FeedPost(p, active && p.id == playId, player, vsize, muted, p.did in following,
                    onMute = { muted = !muted }, onFollow = { following = following + p.did }, onComments = { commentFor = p.id },
                    onMore = { moreFor = p }, onGone = { feed = feed.filter { x -> x.id != p.id } })
                }
            }
        }
        commentFor?.let { id -> CommentsSheet(id) { commentFor = null } }
        moreFor?.let { mp -> ReelMoreSheet(mp, 1f, false, onSpeed = { }, onHide = { feed = feed.filter { x -> x.id != mp.id } }) { moreFor = null } }
    }
}

@Composable
private fun FeedPost(p: Post, playing: Boolean, player: ExoPlayer, vsize: VideoSize, muted: Boolean, iFollow: Boolean, onMute: () -> Unit, onFollow: () -> Unit, onComments: () -> Unit, onMore: () -> Unit, onGone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var liked by remember(p.id) { mutableStateOf(p.liked) }
    var likes by remember(p.id) { mutableIntStateOf(p.likes) }
    var rp by remember(p.id) { mutableStateOf(p.reposted) }
    var rn by remember(p.id) { mutableIntStateOf(p.reposts) }
    var followBusy by remember(p.id) { mutableStateOf(false) }
    val pop = remember(p.id) { Animatable(0f) }
    var popLiked by remember(p.id) { mutableStateOf(true) }
    val bump = remember(p.id) { Animatable(1f) }
    val spin = remember(p.id) { Animatable(0f) }
    val doLike: () -> Unit = {
        val now = !liked; liked = now; likes = (likes + if (now) 1 else -1).coerceAtLeast(0)
        scope.launch { bump.snapTo(0.6f); bump.animateTo(1f, spring(dampingRatio = 0.3f, stiffness = 500f)) }
        scope.launch {
            try { val r = Api.like(p.id); liked = r.first; likes = r.second }
            catch (e: Exception) { liked = !now; likes = (likes + if (now) -1 else 1).coerceAtLeast(0) }
        }
    }
    val doubleTap: () -> Unit = {
        popLiked = !liked; doLike()
        scope.launch { pop.snapTo(0f); pop.animateTo(1.15f, spring(dampingRatio = 0.45f, stiffness = 380f)); delay(380); pop.animateTo(0f, tween(220)) }
    }
    val openUser: () -> Unit = { TagNav.user.value = p.did to p.name }
    val who = p.name.ifEmpty { "MILAN user" }
    Column(Modifier.fillMaxWidth().padding(bottom = 16.dp)) {
        Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = 2.dp, top = 6.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(38.dp).clip(CircleShape).background(Brush.linearGradient(listOf(MT.c(0xFFF5D0A9), MT.c(0xFFA78BFA), MT.c(0xFF22D3EE)))).padding(2.dp).clickable { openUser() }) {
                AsyncImage(model = Api.avatarUrl(p.did), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().clip(CircleShape).background(MT.c(0xFF151827)))
            }
            Column(Modifier.weight(1f).padding(start = 10.dp).clickable { openUser() }) {
                Text(if (p.collabName.isNotEmpty()) "$who & ${p.collabName}" else who, color = MT.fg, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                val sub = if (p.songId.isNotEmpty()) p.songTitle + (if (p.songArtist.isNotEmpty()) " · " + p.songArtist else "") else if (p.isVideo) "$who · Original audio" else ""
                if (sub.isNotEmpty()) Row(verticalAlignment = Alignment.CenterVertically) {
                    MIcon(Icons.Rounded.MusicNote, contentDescription = "Audio", tint = MT.fg, modifier = Modifier.size(12.dp))
                    Text(" $sub", color = MT.c(0xCCFFFFFF), fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            if (!p.mine && !iFollow) Text("Follow", color = MT.fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clip(RoundedCornerShape(8.dp)).border(1.dp, MT.c(0x99FFFFFF), RoundedCornerShape(8.dp)).clickable(enabled = !followBusy) {
                    followBusy = true
                    scope.launch {
                        try { Api.follow(p.did); onFollow() } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not follow."), Toast.LENGTH_SHORT).show() }
                        followBusy = false
                    }
                }.padding(horizontal = 14.dp, vertical = 6.dp))
            if (p.mine) ReelDelete(p.id) { onGone() }
            IconButton(onClick = onMore) { MIcon(Icons.Rounded.MoreVert, contentDescription = "More", tint = MT.fg) }
        }
        Box(Modifier.fillMaxWidth().aspectRatio(if (p.isVideo) 0.6f else 0.8f).clipToBounds().background(Color.Black).pointerInput(p.id) {
            detectTapGestures(onTap = { if (p.isVideo) onMute() }, onDoubleTap = { doubleTap() })
        }) {
            if (p.isImage) {
                if (p.carousel.isNotEmpty()) SlidePager(p, Modifier.fillMaxSize())
                else AsyncImage(model = Api.mediaUrl(p), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
            } else {
                AsyncImage(model = "https://milanlife.in/api/thumb/${p.id}.jpg", contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                if (playing) AndroidView(
                    factory = { c -> TextureView(c).also { tv -> player.setVideoTextureView(tv); tv.addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ -> feedCrop(v as TextureView, player.videoSize) } } },
                    update = { feedCrop(it, vsize) }, onRelease = { player.clearVideoTextureView(it) }, modifier = Modifier.fillMaxSize()
                )
                Box(Modifier.align(Alignment.BottomEnd).padding(10.dp).size(30.dp).clip(CircleShape).background(MT.c(0x99000000)).clickable { onMute() }, contentAlignment = Alignment.Center) {
                    MIcon(if (muted) Icons.Rounded.VolumeOff else Icons.Rounded.VolumeUp, contentDescription = "Sound", tint = MT.fg, modifier = Modifier.size(16.dp))
                }
            }
            if (pop.value > 0.01f) MIcon(if (popLiked) Icons.Rounded.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like", tint = if (popLiked) MT.c(0xFFEF4444) else Color.White,
                modifier = Modifier.align(Alignment.Center).size(110.dp).graphicsLayer { scaleX = pop.value; scaleY = pop.value; alpha = pop.value.coerceIn(0f, 1f) })
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = doLike) {
                MIcon(if (liked) Icons.Rounded.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like", tint = if (liked) MT.c(0xFFEF4444) else Color.White, modifier = Modifier.size(27.dp).graphicsLayer { scaleX = bump.value; scaleY = bump.value })
            }
            if (likes > 0) AnimatedContent(targetState = likes, transitionSpec = {
                if (targetState > initialState) (slideInVertically { it } + fadeIn()) togetherWith (slideOutVertically { -it } + fadeOut())
                else (slideInVertically { -it } + fadeIn()) togetherWith (slideOutVertically { it } + fadeOut())
            }, label = "likes") { n -> Text(feedCount(n), color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
            IconButton(onClick = onComments) { MIcon(MilanIcons.Comment, contentDescription = "Comments", tint = MT.fg, modifier = Modifier.size(25.dp)) }
            if (p.comments > 0) Text(feedCount(p.comments), color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            if (!p.mine && p.accessMode == "public") {
                IconButton(onClick = {
                    scope.launch {
                        try {
                            val r = Api.repost(p.id); rp = r.first; rn = r.second; launch { spin.snapTo(0f); spin.animateTo(360f, tween(450)) }
                            Toast.makeText(ctx, if (r.first) "Reposted to your profile" else "Repost removed", Toast.LENGTH_SHORT).show()
                        } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not repost."), Toast.LENGTH_SHORT).show() }
                    }
                }) { MIcon(Icons.Rounded.Repeat, contentDescription = "Repost", tint = if (rp) MT.c(0xFF22C55E) else Color.White, modifier = Modifier.size(26.dp).graphicsLayer { rotationZ = spin.value }) }
                if (rn > 0) Text(feedCount(rn), color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            }
            IconButton(onClick = {
                val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "See this on MILAN: https://milanlife.in/r/${p.id}")
                ctx.startActivity(Intent.createChooser(i, "Share"))
            }) { MIcon(Icons.Outlined.Send, contentDescription = "Share", tint = MT.fg, modifier = Modifier.size(25.dp).rotate(-25f)) }
            Spacer(Modifier.weight(1f))
            ReelSaveButton(p.id)
        }
        if (p.text.isNotEmpty()) Row(Modifier.padding(horizontal = 14.dp)) {
            Text("$who ", color = MT.fg, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, modifier = Modifier.clickable { openUser() })
            RichText(p.text, p.mentions, Color.White, 14.sp, 2, Modifier.weight(1f))
        }
        val t = feedAgo(p.createdAt)
        if (t.isNotEmpty()) Text(t, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(start = 14.dp, top = 4.dp))
    }
}
