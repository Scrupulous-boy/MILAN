package life.milan.app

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
    var st by remember(did, DpNav.ver.intValue) { mutableStateOf(if (did.isNullOrEmpty()) 2 else 0) }
    Box(Modifier.size(size).clip(CircleShape).background(Card), contentAlignment = Alignment.Center) {
        if (st == 2) Text(name.trim().take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.42f).sp)
        if (!did.isNullOrEmpty()) AsyncImage(
            model = Api.avatarUrl(did), contentDescription = null, imageLoader = AvatarImages.loader(actx), contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().clip(CircleShape), onSuccess = { st = 1 }, onError = { st = 2 }
        )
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
fun StoryCircle(did: String?, label: String, ring: Boolean, plus: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(72.dp).clickable { onClick() }) {
        Box(Modifier.size(68.dp)) {
            Box(Modifier.fillMaxSize().clip(CircleShape).background(if (ring) StoryRing else SolidColor(Color(0x33FFFFFF))).padding(3.dp)) {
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
            StoryCircle(u.did, u.name.trim().split(" ").first(), ring = true, plus = false) { open = u }
        }
    }
    open?.let { u -> StoryViewer(u) { open = null } }
}

@Composable
fun StoryViewer(u: StoryUser, onClose: () -> Unit) {
    val ctx = LocalContext.current
    var i by remember { mutableIntStateOf(0) }
    val item = u.items.getOrNull(i)
    if (item == null) { LaunchedEffect(Unit) { onClose() }; return }
    val next: () -> Unit = { if (i < u.items.size - 1) i++ else onClose() }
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
            }
            StoryDelete(item, Modifier.align(Alignment.TopEnd).padding(top = 14.dp, end = 48.dp)) { onClose() }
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
    var list by remember { mutableStateOf<List<Notif>?>(null) }
    LaunchedEffect(Unit) {
        try { list = Api.notifications(); Api.readAll() } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { list = emptyList() }
    }
    Column(Modifier.fillMaxSize().milanBg()) {
        Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Text("Notifications", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        }
        val l = list
        when {
            l == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            l.isEmpty() -> Text("No notifications yet.", color = Muted, modifier = Modifier.padding(24.dp))
            else -> LazyColumn {
                items(l) { n ->
                    Row(
                        Modifier.fillMaxWidth().background(if (n.read) Color.Transparent else Color(0x147C3AED)).padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Avatar(n.fromDid, n.fromName, 46.dp)
                        Column(Modifier.padding(start = 12.dp).weight(1f)) {
                            Text(notifText(n), color = Color.White, fontSize = 14.sp)
                            Text(ago(n.createdAt), color = Muted, fontSize = 12.sp)
                        }
                        if (!n.read) Box(Modifier.size(9.dp).clip(CircleShape).background(Cyan))
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommentsSheet(postId: String, onClose: () -> Unit) {
    var list by remember { mutableStateOf<List<Comment>?>(null) }
    var text by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    LaunchedEffect(postId) { list = try { Api.comments(postId) } catch (e: Exception) { emptyList() } }
    ModalBottomSheet(onDismissRequest = onClose, containerColor = Color(0xFF111426)) {
        Text("Comments", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
        Box(Modifier.fillMaxWidth().heightIn(min = 140.dp, max = 420.dp)) {
            val l = list
            when {
                l == null -> CircularProgressIndicator(color = Purple, modifier = Modifier.align(Alignment.Center))
                l.isEmpty() -> Text("No comments yet. Be the first.", color = Muted, modifier = Modifier.align(Alignment.Center))
                else -> LazyColumn {
                    items(l) { c ->
                        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
                            Avatar(c.did, c.name, 34.dp)
                            Column(Modifier.padding(start = 10.dp)) {
                                Text(c.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                                Text(c.text, color = Color(0xFFE2E8F0), fontSize = 14.sp)
                            }
                        }
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(12.dp).navigationBarsPadding().imePadding(), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = text, onValueChange = { text = it }, placeholder = { Text("Add a comment...") },
                singleLine = true, shape = RoundedCornerShape(24.dp), modifier = Modifier.weight(1f)
            )
            TextButton(enabled = text.isNotBlank(), onClick = {
                val t = text.trim(); text = ""
                scope.launch { try { Api.addComment(postId, t); list = Api.comments(postId) } catch (e: Exception) { } }
            }) { Text("Post") }
        }
    }
}

@Composable
fun MilanDrawer(me: Me?, onPick: (String) -> Unit) {
    ModalDrawerSheet(drawerContainerColor = Color(0xFF0D1020)) {
        Column(Modifier.padding(20.dp)) {
            Box(Modifier.size(84.dp).milanHalo(MotionNav.drawerPulse.intValue).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))).padding(3.dp)) {
                DpAvatar(me?.did, me?.name ?: "", 78.dp)
            }
            Text(me?.name ?: "", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp))
            Text(me?.email ?: "", color = Muted, fontSize = 13.sp)
        }
        HorizontalDivider(color = Color(0x22FFFFFF))
        val rows = listOf(
            Triple("home", Icons.Outlined.Home, "Home Feed"), Triple("reels", Icons.Outlined.Slideshow, "Reels"),
            Triple("people", Icons.Outlined.People, "People"), Triple("notifs", Icons.Outlined.Notifications, "Notifications"),
            Triple("profile", Icons.Outlined.Person, "My Profile"), Triple("storage", Icons.Outlined.Cloud, "Upgrade storage"), Triple("ai", Icons.Outlined.AutoAwesome, "MILAN AI"), Triple("travel", Icons.Outlined.Explore, "Travel Agent"), Triple("settings", Icons.Outlined.Settings, "Settings")
        )
        val colors = NavigationDrawerItemDefaults.colors(unselectedContainerColor = Color.Transparent, unselectedTextColor = Color.White, unselectedIconColor = Color.White)
        val pulse = MotionNav.drawerPulse.intValue
        rows.forEachIndexed { idx, (k, ic, label) ->
            Box(Modifier.milanStagger(idx, pulse)) { NavigationDrawerItem(label = { Text(label) }, selected = false, onClick = { onPick(k) }, icon = { MIcon(ic, contentDescription = null) }, colors = colors, modifier = Modifier.padding(horizontal = 12.dp)) }
        }
        Spacer(Modifier.weight(1f))
        NavigationDrawerItem(
            label = { Text("Log out") }, selected = false, onClick = { onPick("logout") },
            icon = { MIcon(Icons.Outlined.Logout, contentDescription = null) }, colors = colors, modifier = Modifier.padding(12.dp).milanStagger(7, MotionNav.drawerPulse.intValue)
        )
    }
}
