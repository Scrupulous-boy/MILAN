package life.milan.app

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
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
import kotlinx.coroutines.launch

data class Stats(val posts: Int, val followers: Int, val following: Int, val friends: Int, val iFollow: Boolean)

fun compact(n: Int): String = when {
    n >= 1_000_000 -> String.format("%.1fM", n / 1_000_000f).replace(".0M", "M")
    n >= 10_000 -> "${n / 1000}K"
    n >= 1_000 -> String.format("%.1fK", n / 1000f).replace(".0K", "K")
    else -> "$n"
}

@Composable
fun StatBox(n: Int?, label: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(n?.let { compact(it) } ?: "-", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        Text(label, color = Muted, fontSize = 11.sp)
    }
}

@Composable
fun ProfileButton(text: String, modifier: Modifier, primary: Boolean = false, onClick: () -> Unit) {
    Box(
        modifier.height(38.dp).clip(RoundedCornerShape(10.dp)).background(if (primary) Purple else Color(0x1AFFFFFF)).clickable { onClick() },
        contentAlignment = Alignment.Center
    ) { Text(text, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
}

@Composable
fun MyProfile(me: Me?, onAuthFail: () -> Unit) {
    if (me == null) { Box(Modifier.fillMaxSize().background(Bg), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }; return }
    ProfileView(me.did, me.name, true, onAuthFail)
}

@Composable
fun ProfileView(did: String, name: String, isMe: Boolean, onAuthFail: () -> Unit, onBack: (() -> Unit)? = null) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var stats by remember(did) { mutableStateOf<Stats?>(null) }
    var posts by remember(did) { mutableStateOf<List<Post>>(emptyList()) }
    var views by remember(did) { mutableStateOf<Map<String, Int>>(emptyMap()) }
    var displayName by remember(did) { mutableStateOf(name) }
    var reelsTab by remember { mutableStateOf(false) }
    var shown by remember { mutableStateOf<Post?>(null) }
    var info by remember { mutableStateOf<String?>(null) }
    var editing by remember { mutableStateOf(false) }
    var composing by remember { mutableStateOf(false) }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(did, reload) {
        try {
            val st = Api.followStats(did)
            val pc = try { Api.postCount(did) } catch (e: AuthException) { throw e } catch (e: Exception) { 0 }
            val fr = try { Api.friendsCount(did) } catch (e: AuthException) { throw e } catch (e: Exception) { 0 }
            val list = if (isMe) Api.posts("mine", 60).filter { !it.story } else Api.posts("public", 60).filter { it.did == did && !it.story }
            posts = list
            stats = Stats(if (pc > 0) pc else list.size, st.followers, st.following, fr, st.iFollow)
            views = try { Api.viewCounts(list.map { it.id }) } catch (e: Exception) { emptyMap() }
        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { }
    }
    val list = if (reelsTab) posts.filter { it.isVideo } else posts
    LazyVerticalGrid(
        columns = GridCells.Fixed(3), modifier = Modifier.fillMaxSize().background(Bg),
        horizontalArrangement = Arrangement.spacedBy(2.dp), verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column(Modifier.fillMaxWidth()) {
                if (onBack != null) Row(Modifier.fillMaxWidth().padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack) { Icon(Icons.Filled.ArrowBack, contentDescription = "Back", tint = Color.White) }
                    Text(displayName, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                }
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(90.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))).padding(3.dp)) {
                        Box(Modifier.fillMaxSize().clip(CircleShape).background(Bg).padding(2.dp)) { Avatar(did, displayName, 80.dp) }
                    }
                    Column(Modifier.padding(start = 14.dp).weight(1f)) {
                        Text(displayName, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                        Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                            StatBox(stats?.posts, "Posts"); StatBox(stats?.followers, "Followers")
                            StatBox(stats?.following, "Following"); StatBox(stats?.friends, "Friends")
                        }
                    }
                }
                Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (isMe) {
                        ProfileButton("New post", Modifier.weight(1f), primary = true) { composing = true }
                        ProfileButton("Edit profile", Modifier.weight(1f)) { editing = true }
                        ProfileButton("Share profile", Modifier.weight(1f)) {
                            ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Join me on MILAN: https://milanlife.in"), "Share"))
                        }
                    } else {
                        val f = stats?.iFollow == true
                        ProfileButton(if (f) "Following" else "Follow", Modifier.weight(1f), primary = !f) {
                            scope.launch { try { if (f) Api.unfollow(did) else Api.follow(did); reload++ } catch (e: Exception) { info = e.message ?: "Could not update follow." } }
                        }
                        ProfileButton("Message", Modifier.weight(1f)) { ChatNav.open(did, displayName) }
                    }
                }
                if (isMe) {
                    val pro: List<Pair<String, ImageVector>> = listOf(
                        "Smart Caption" to Icons.Outlined.AutoAwesome, "Style Filter" to Icons.Outlined.Palette, "Best Time" to Icons.Outlined.Schedule,
                        "Translate" to Icons.Outlined.Translate, "Audience" to Icons.Outlined.TrackChanges, "YouTube" to Icons.Outlined.SmartDisplay
                    )
                    Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 14.dp)) {
                        pro.forEach { (label, ic) ->
                            Column(
                                Modifier.weight(1f).clickable { info = "$label is a MILAN PRO tool. It is coming to the app soon." },
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Box(
                                    Modifier.size(46.dp).clip(CircleShape).background(Color(0x297C3AED)).border(1.dp, Color(0x60A78BFA), CircleShape),
                                    contentAlignment = Alignment.Center
                                ) { Icon(ic, contentDescription = label, tint = Color(0xFFC4B5FD), modifier = Modifier.size(21.dp)) }
                                Text(label.split(" ").first(), color = Color(0xFFE2E8F0), fontSize = 10.sp, maxLines = 1, modifier = Modifier.padding(top = 4.dp))
                                Text("PRO", color = Color.White, fontSize = 8.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(4.dp)).background(Purple).padding(horizontal = 4.dp, vertical = 1.dp))
                            }
                        }
                    }
                } else Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth()) {
                    listOf(false to Icons.Outlined.GridOn, true to Icons.Outlined.Slideshow).forEach { (r, ic) ->
                        Box(
                            Modifier.weight(1f).height(46.dp).clickable { reelsTab = r }.background(if (reelsTab == r) Color(0x14FFFFFF) else Color.Transparent),
                            contentAlignment = Alignment.Center
                        ) { Icon(ic, contentDescription = null, tint = if (reelsTab == r) Color.White else Muted) }
                    }
                }
            }
        }
        if (list.isEmpty()) item(span = { GridItemSpan(maxLineSpan) }) {
            Text(if (reelsTab) "No reels yet." else "No posts yet.", color = Muted, modifier = Modifier.padding(32.dp))
        }
        items(list, key = { it.id }) { p ->
            Box(Modifier.aspectRatio(0.75f).background(Color(0xFF151826)).clickable { shown = p }) {
                when {
                    p.isImage -> AsyncImage(model = Api.mediaUrl(p), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    p.isVideo -> Icon(Icons.Filled.PlayArrow, contentDescription = null, tint = Color.White, modifier = Modifier.align(Alignment.Center).size(34.dp))
                    else -> Text(p.text, color = Color.White, fontSize = 12.sp, maxLines = 6, modifier = Modifier.padding(8.dp))
                }
                Row(Modifier.align(Alignment.BottomStart).padding(5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Visibility, contentDescription = null, tint = Color.White, modifier = Modifier.size(15.dp))
                    Text(compact(views[p.id] ?: 0), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 3.dp))
                }
            }
        }
    }
    shown?.let { p ->
        PostViewer(p, canDelete = isMe, onClose = { shown = null }, onDeleted = { posts = posts.filter { it.id != p.id }; shown = null; reload++ })
    }
    if (composing) Composer(onClose = { composing = false }, onPosted = { composing = false; reload++ })
    info?.let { msg -> AlertDialog(onDismissRequest = { info = null }, confirmButton = { TextButton(onClick = { info = null }) { Text("OK") } }, text = { Text(msg) }) }
    if (editing) {
        var v by remember { mutableStateOf(displayName) }
        var err by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { editing = false },
            title = { Text("Edit profile") },
            text = {
                Column {
                    OutlinedTextField(value = v, onValueChange = { v = it }, label = { Text("Name") }, singleLine = true)
                    if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), modifier = Modifier.padding(top = 8.dp))
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    val n = v.trim()
                    if (n.isNotEmpty()) scope.launch { try { Api.updateName(n); displayName = n; editing = false } catch (e: Exception) { err = e.message ?: "Could not save." } }
                }) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { editing = false }) { Text("Cancel") } }
        )
    }
}

@Composable
fun PostViewer(p: Post, canDelete: Boolean, onClose: () -> Unit, onDeleted: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var confirm by remember { mutableStateOf(false) }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            when {
                p.isVideo -> {
                    val player = remember(p.id) { ExoPlayer.Builder(ctx).build().apply { setMediaItem(MediaItem.fromUri(Api.mediaUrl(p))); repeatMode = Player.REPEAT_MODE_ONE; prepare(); playWhenReady = true } }
                    DisposableEffect(p.id) { onDispose { player.release() } }
                    AndroidView(
                        factory = { c -> PlayerView(c).apply { useController = true; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT; this.player = player } },
                        modifier = Modifier.fillMaxSize()
                    )
                }
                p.isImage -> AsyncImage(model = Api.mediaUrl(p), contentDescription = null, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
                else -> Text(p.text, color = Color.White, fontSize = 20.sp, modifier = Modifier.align(Alignment.Center).padding(24.dp))
            }
            if (p.text.isNotEmpty() && (p.isImage || p.isVideo)) Text(
                p.text, color = Color.White, fontSize = 14.sp,
                modifier = Modifier.align(Alignment.BottomStart).fillMaxWidth().background(Color(0x99000000)).padding(16.dp)
            )
            IconButton(onClick = onClose, modifier = Modifier.align(Alignment.TopStart).padding(8.dp)) { Icon(Icons.Filled.Close, contentDescription = "Close", tint = Color.White) }
            if (canDelete) IconButton(onClick = { confirm = true }, modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)) {
                Icon(Icons.Outlined.Delete, contentDescription = "Delete", tint = Color.White)
            }
        }
    }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false },
        title = { Text("Delete this post?") },
        text = { Text("It will be removed from MILAN. This cannot be undone.") },
        confirmButton = { TextButton(onClick = { confirm = false; scope.launch { try { Api.deletePost(p.id); onDeleted() } catch (e: Exception) { } } }) { Text("Delete", color = Color(0xFFEF4444)) } },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } }
    )
}

@Composable
fun PeopleScreen2(onAuthFail: () -> Unit, onOpen: (String, String) -> Unit) {
    var all by remember { mutableStateOf<List<Person>>(emptyList()) }
    var following by remember { mutableStateOf<Set<String>>(emptySet()) }
    var q by remember { mutableStateOf("") }
    var loaded by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) {
        try { all = Api.people(); following = try { Api.followingSet() } catch (e: Exception) { emptySet() } }
        catch (e: AuthException) { onAuthFail() } catch (e: Exception) { }
        loaded = true
    }
    Column(Modifier.fillMaxSize().background(Bg)) {
        OutlinedTextField(
            value = q, onValueChange = { q = it }, placeholder = { Text("Search people") },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) }, singleLine = true,
            shape = RoundedCornerShape(28.dp), modifier = Modifier.fillMaxWidth().padding(14.dp)
        )
        val shown = all.filter { q.isBlank() || it.name.contains(q, ignoreCase = true) }
        if (!loaded) Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
        else if (shown.isEmpty()) Text("No people found.", color = Muted, modifier = Modifier.padding(24.dp))
        else LazyColumn {
            items(shown, key = { it.did }) { p ->
                val f = p.did in following
                Row(
                    Modifier.fillMaxWidth().clickable { onOpen(p.did, p.name) }.padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Avatar(p.did, p.name, 50.dp)
                    Column(Modifier.padding(start = 12.dp).weight(1f)) {
                        Text(p.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text("MILAN member", color = Muted, fontSize = 12.sp)
                    }
                    ProfileButton(if (f) "Following" else "Follow", Modifier.width(104.dp), primary = !f) {
                        scope.launch {
                            try { if (f) Api.unfollow(p.did) else Api.follow(p.did); following = if (f) following - p.did else following + p.did } catch (e: Exception) { }
                        }
                    }
                }
            }
        }
    }
}
