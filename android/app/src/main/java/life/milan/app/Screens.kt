package life.milan.app

import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import android.widget.Toast
import androidx.compose.material.icons.outlined.SportsEsports
import androidx.compose.material.icons.outlined.Public

import androidx.compose.material.icons.outlined.LibraryMusic

import androidx.compose.material.icons.outlined.AutoAwesome

import androidx.compose.material.icons.outlined.Cloud

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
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
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

val StoryRing = Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF06B6D4), Color(0xFFF472B6)))

@Composable
fun Avatar(did: String?, name: String, size: Dp) {
    val actx = androidx.compose.ui.platform.LocalContext.current
    var st by remember(did, DpNav.key()) { mutableStateOf(if (did.isNullOrEmpty()) 2 else 0) }
    Box(Modifier.size(size)) {
    Box(Modifier.size(size).clip(CircleShape).background(Card), contentAlignment = Alignment.Center) {
        if (st == 2) Text(name.trim().take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.42f).sp)
        if (!did.isNullOrEmpty()) AsyncImage(
            model = Api.avatarUrl(did), contentDescription = null, imageLoader = AvatarImages.loader(actx), contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().clip(CircleShape), onSuccess = { st = 1 }, onError = { st = 2 }
        )
    }
    if (!did.isNullOrEmpty() && did in VerifiedNav.dids.value && size >= 28.dp) VerifiedTick(size * 0.34f, Modifier.align(Alignment.BottomStart))
    }
}

fun ago(s: String): String {
    val patterns = listOf("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'", "yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd HH:mm:ss")
    for (p in patterns) {
        try {
            val f = SimpleDateFormat(p, Locale.US); f.timeZone = TimeZone.getTimeZone("UTC")
            val t = f.parse(s) ?: continue
            val m = (System.currentTimeMillis() - t.time) / 60000
            return when { m < 1 -> "now"; m < 60 -> "${m}m"; m < 1440 -> "${m / 60}h"; m < 10080 -> "${m / 1440}d"; else -> "${m / 10080}w" }
        } catch (e: Exception) { }
    }
    return ""
}

@Composable
fun StoryCircle(did: String?, label: String, ring: Boolean, plus: Boolean, close: Boolean = false, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(72.dp).clickable { onClick() }) {
        Box(Modifier.size(68.dp)) {
            Box(Modifier.fillMaxSize().clip(CircleShape).background(if (ring && close) SolidColor(Color(0xFF22C55E)) else if (ring) StoryRing else SolidColor(Color(0x33FFFFFF))).padding(3.dp)) {
                Box(Modifier.fillMaxSize().clip(CircleShape).milanBg().padding(2.dp)) { Avatar(did, label, 58.dp) }
            }
            if (plus) Box(
                Modifier.align(Alignment.BottomEnd).size(22.dp).clip(CircleShape).background(Purple).border(2.dp, Bg, CircleShape),
                contentAlignment = Alignment.Center
            ) { Text("+", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold) }
        }
        Text(label, color = Color.White, fontSize = 11.sp, maxLines = 1, modifier = Modifier.padding(top = 4.dp))
    }
}

@Composable
fun StoriesRow(me: Me?, onAuthFail: () -> Unit) {
    var users by remember { mutableStateOf<List<StoryUser>>(emptyList()) }
    var open by remember { mutableStateOf<StoryUser?>(null) }
    val sctx = androidx.compose.ui.platform.LocalContext.current
    val cachedMe = remember { MeCache.read(sctx) }
    LaunchedEffect(me) { if (me != null) MeCache.save(sctx, me.did, me.name) }
    LaunchedEffect(FeedNav.refresh.intValue) {
        try { users = Api.stories().filter { it.items.isNotEmpty() } } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { }
    }
    LazyRow(contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            val mine = users.firstOrNull { it.did == me?.did }
            MyStoryCircle(me?.did ?: cachedMe.first.ifEmpty { null }, (me?.name ?: cachedMe.second).trim().split(" ").first(), mine != null) { if (mine != null) open = mine }
        }
        items(users.filter { it.did != me?.did }, key = { it.did }) { u ->
            StoryCircle(u.did, u.name.trim().split(" ").first(), ring = true, plus = false, close = u.items.any { it.accessMode == "close" }) { open = u }
        }
    }
    open?.let { u -> StoryViewer(u) { open = null } }
}

@Composable
fun StoryViewer(u: StoryUser, onClose: () -> Unit) {
    val ctx = LocalContext.current
    DisposableEffect(Unit) { StoryNav.open.value = true; onDispose { StoryNav.open.value = false } }
    var i by remember { mutableIntStateOf(0) }
    val item = u.items.getOrNull(i)
    if (item == null) { LaunchedEffect(Unit) { onClose() }; return }
    val next: () -> Unit = { if (i < u.items.size - 1) i++ else onClose() }
    LaunchedEffect(item.id) { Api.view(item.id) }
    LaunchedEffect(i, StoryHold.on.value) { if (!item.isVideo && !StoryHold.on.value) { delay(5000); next() } }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black).pointerInput(i) {
            detectTapGestures(onTap = { o -> if (o.x < size.width / 3f) { if (i > 0) i-- } else next() })
        }) {
            if (item.isVideo) {
                val player = remember(item.id) {
                    ExoPlayer.Builder(ctx).build().apply { setMediaItem(MediaItem.fromUri(Api.mediaUrl(item))); prepare(); playWhenReady = true }
                }
                DisposableEffect(item.id) {
                    val l = object : Player.Listener { override fun onPlaybackStateChanged(state: Int) { if (state == Player.STATE_ENDED) next() } }
                    player.addListener(l)
                    onDispose { player.removeListener(l); player.release() }
                }
                AndroidView(
                    factory = { c -> PlayerView(c).apply { useController = false; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT; this.player = player } },
                    update = { it.player = player }, modifier = Modifier.fillMaxSize()
                )
            } else if (item.isImage) {
                AsyncImage(model = Api.mediaUrl(item), contentDescription = null, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
            } else {
                Text(item.text, color = Color.White, fontSize = 22.sp, modifier = Modifier.align(Alignment.Center).padding(24.dp))
            }
            Row(Modifier.fillMaxWidth().padding(10.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                u.items.forEachIndexed { k, _ ->
                    Box(Modifier.weight(1f).height(3.dp).clip(RoundedCornerShape(2.dp)).background(if (k <= i) Color.White else Color(0x55FFFFFF)))
                }
            }
            Row(Modifier.padding(top = 22.dp, start = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                Avatar(u.did, u.name, 32.dp)
                Text(u.name, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 8.dp))
                if (item.accessMode == "close") Text("Close Friends", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 8.dp).clip(RoundedCornerShape(10.dp)).background(Color(0xFF22C55E)).padding(horizontal = 8.dp, vertical = 2.dp))
            }
            StoryStickerView(item, Modifier.align(Alignment.Center).padding(horizontal = 28.dp))
            StoryDelete(item, Modifier.align(Alignment.TopEnd).padding(top = 14.dp, end = 48.dp)) { onClose() }
            if (item.mine) StoryOwnerBar(item, Modifier.align(Alignment.BottomCenter)) { onClose() }
            IconButton(onClick = onClose, modifier = Modifier.align(Alignment.TopEnd).padding(top = 14.dp)) {
                MIcon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White)
            }
        }
    }
}

fun notifText(n: Notif): String {
    val who = n.fromName.ifEmpty { "Someone" }
    val t = n.type.lowercase()
    return when {
        t.contains("missed_call") -> "You missed a ${if (n.text == "video") "video" else "voice"} call from $who"
        t.contains("like") -> "$who liked your post"
        t.contains("comment") -> "$who commented: ${n.text}"
        t.contains("unfollow") -> "$who unfollowed you"
        t.contains("follow") -> "$who started following you"
        t.contains("accept") -> "$who accepted your friend request"
        t.contains("request") || t.contains("connection") || t.contains("friend") -> "$who sent you a friend request"
        else -> "$who ${n.text}".trim()
    }
}

@Composable
fun NotificationsScreen(onAuthFail: () -> Unit, onClose: () -> Unit) {
    /* MILAN-FOLLOW-ACCEPT: premium notifications; a follow shows Accept, and accepting makes you friends */
    var list by remember { mutableStateOf<List<Notif>?>(null) }
    var conn by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    LaunchedEffect(Unit) {
        try {
            val seen = HashSet<String>()
            list = Api.notifications().filter { !notifIsFollow(it) || seen.add(it.fromDid) }
            try { conn = Api.connectionMap() } catch (e: AuthException) { throw e } catch (e: Exception) { }
            try { Api.readAll() } catch (e: Exception) { }
        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { list = emptyList() }
    }
    Column(Modifier.fillMaxSize().milanBg()) {
        Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Column {
                Text("Notifications", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text("Follows, likes, comments and friends", color = Muted, fontSize = 12.sp)
            }
        }
        val l = list
        when {
            l == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            l.isEmpty() -> Column(Modifier.fillMaxSize().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Box(Modifier.size(84.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))), contentAlignment = Alignment.Center) { MIcon(Icons.Outlined.Notifications, contentDescription = null, tint = Color.White, modifier = Modifier.size(40.dp)) }
                Text("No notifications yet.", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 14.dp))
                Text("When someone follows you, it shows here.", color = Muted, fontSize = 13.sp)
            }
            else -> LazyColumn(contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                itemsIndexed(l, key = { _, n -> n.id }) { i, n ->
                    NotifCard(n, i, conn[n.fromDid] ?: "none") { conn = conn + (n.fromDid to "friends") }
                }
            }
        }
    }
}

private fun notifIsFollow(n: Notif) = n.type == "follow" || n.type == "follow_request"

@Composable
private fun NotifCard(n: Notif, index: Int, status: String, onFriends: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val follow = notifIsFollow(n)
    val friends = follow && status == "friends"
    var busy by remember(n.id) { mutableStateOf(false) }
    val enter = remember(n.id) { Animatable(0f) }
    LaunchedEffect(n.id) { delay((index.coerceAtMost(12) * 45).toLong()); enter.animateTo(1f, spring(dampingRatio = 0.7f, stiffness = 260f)) }
    val badge = remember(n.id) { Animatable(0f) }
    LaunchedEffect(friends) { if (friends) badge.animateTo(1f, spring(dampingRatio = 0.35f, stiffness = 420f)) else badge.snapTo(0f) }
    val glow by animateColorAsState(if (friends) Color(0x3322C55E) else if (!n.read) Color(0x267C3AED) else Color(0x0FFFFFFF), tween(500), label = "glow")
    val edge by animateColorAsState(if (friends) Color(0x6622C55E) else Color(0x1FFFFFFF), tween(500), label = "edge")
    val name = n.fromName.ifEmpty { "MILAN user" }
    Row(Modifier.fillMaxWidth().graphicsLayer { alpha = enter.value.coerceIn(0f, 1f); translationY = (1f - enter.value) * 36.dp.toPx() }
        .clip(RoundedCornerShape(20.dp)).background(Brush.linearGradient(listOf(glow, Color(0x0AFFFFFF)))).border(1.dp, edge, RoundedCornerShape(20.dp))
        .clickable { TagNav.user.value = n.fromDid to name }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Box {
            Box(Modifier.size(50.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(2.dp)) { Avatar(n.fromDid, name, 46.dp) }
            if (badge.value > 0.01f) Box(Modifier.align(Alignment.BottomEnd).size(20.dp).graphicsLayer { scaleX = badge.value; scaleY = badge.value }.clip(CircleShape).background(Color(0xFF22C55E)).border(2.dp, Color(0xFF0D1020), CircleShape), contentAlignment = Alignment.Center) {
                MIcon(Icons.Rounded.Check, contentDescription = "Friends", tint = Color.White, modifier = Modifier.size(12.dp))
            }
        }
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            AnimatedContent(targetState = friends, transitionSpec = { (fadeIn(tween(300)) + slideInVertically { it / 2 }) togetherWith fadeOut(tween(200)) }, label = "notif") { fr ->
                Column {
                    if (follow) {
                        Text(buildAnnotatedString { withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(name) }; append(if (fr) " and you are now friends" else " started following you") }, color = Color.White, fontSize = 14.sp)
                        if (fr) Text("Now you both are friends. You can share and message each other.", color = Color(0xFF86EFAC), fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp))
                    } else Text(notifText(n), color = Color.White, fontSize = 14.sp)
                }
            }
            val tm = feedAgo(n.createdAt)
            if (tm.isNotEmpty()) Text(tm, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 3.dp))
        }
        if (follow && !friends) {
            Box(Modifier.clip(RoundedCornerShape(14.dp)).background(Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4)))).clickable(enabled = !busy) {
                busy = true
                scope.launch {
                    try { if (Api.acceptFollow(n.fromDid) == "friends") onFriends() }
                    catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not accept."), Toast.LENGTH_SHORT).show() }
                    busy = false
                }
            }.padding(horizontal = 14.dp, vertical = 9.dp), contentAlignment = Alignment.Center) {
                if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
                else Row(verticalAlignment = Alignment.CenterVertically) {
                    MIcon(Icons.Rounded.Check, contentDescription = "Accept", tint = Color.White, modifier = Modifier.size(18.dp))
                    Text(" Accept", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
            }
        } else if (friends) {
            Box(Modifier.clip(RoundedCornerShape(14.dp)).background(Color(0x2622C55E)).border(1.dp, Color(0x6622C55E), RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 8.dp)) {
                Text("Friends", color = Color(0xFF86EFAC), fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        } else if (!n.read) Box(Modifier.size(9.dp).clip(CircleShape).background(Cyan))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommentsSheet(postId: String, onClose: () -> Unit) { CommentsSheetV2(postId, onClose) }

@Composable
fun MilanDrawer(me: Me?, onPick: (String) -> Unit) {
    ModalDrawerSheet(drawerContainerColor = Color(0xFF0D1020)) {
        /* MILAN-DRAWER-SCROLL: the whole menu scrolls, so every item is reachable on short or tall screens */
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).navigationBarsPadding()) {
        Column(Modifier.padding(20.dp)) {
            Box(Modifier.size(84.dp)) {
                Box(Modifier.size(84.dp).milanHalo(MotionNav.drawerPulse.intValue).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))))
                Box(Modifier.padding(3.dp)) { DpAvatar(me?.did, me?.name ?: "", 78.dp) }
            }
            Text(me?.name ?: "", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp))
            Text(me?.email ?: "", color = Muted, fontSize = 13.sp)
        }
        HorizontalDivider(color = Color(0x22FFFFFF))
        val rows = listOf(
            Triple("home", Icons.Outlined.Home, "Home Feed"), Triple("reels", MilanIcons.Reels, "Reels"),
            Triple("people", Icons.Outlined.People, "People"), Triple("notifs", Icons.Outlined.Notifications, "Notifications"), Triple("verify", Icons.Outlined.Verified, "MILAN Verification"),
            Triple("profile", Icons.Outlined.Person, "My Profile"), Triple("storage", Icons.Outlined.Cloud, "Upgrade storage"), Triple("ai", Icons.Outlined.AutoAwesome, "MILAN AI"), Triple("markets", Icons.Outlined.ShowChart, "Markets"), Triple("games", Icons.Outlined.SportsEsports, "MILAN Games"), Triple("travel", Icons.Outlined.Explore, "Travel Agent"), Triple("music", Icons.Outlined.LibraryMusic, "MILAN Music"), Triple("chameleon", Icons.Outlined.Public, "Chameleon Browser"), Triple("settings", Icons.Outlined.Settings, "Settings")
        )
        val colors = NavigationDrawerItemDefaults.colors(unselectedContainerColor = Color.Transparent, unselectedTextColor = Color.White, unselectedIconColor = Color.White)
        val pulse = MotionNav.drawerPulse.intValue
        rows.forEachIndexed { idx, (k, ic, label) ->
            Box(Modifier.milanStagger(idx, pulse)) { NavigationDrawerItem(label = { Text(label) }, selected = false, onClick = { onPick(k) }, icon = { MIcon(ic, contentDescription = null) }, colors = colors, modifier = Modifier.padding(horizontal = 12.dp)) }
        }
        Spacer(Modifier.height(8.dp))
        NavigationDrawerItem(
            label = { Text("Log out") }, selected = false, onClick = { onPick("logout") },
            icon = { MIcon(Icons.Outlined.Logout, contentDescription = null) }, colors = colors, modifier = Modifier.padding(12.dp).milanStagger(7, MotionNav.drawerPulse.intValue)
        )
        }
    }
}

/* MILAN-ONE-SOUND: while a story is open, reels, YouTube reels and the song player stay quiet */
object StoryNav { val open = androidx.compose.runtime.mutableStateOf(false) }
