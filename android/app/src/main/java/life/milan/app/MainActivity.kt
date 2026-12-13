package life.milan.app

import androidx.compose.runtime.CompositionLocalProvider

import androidx.compose.ui.unit.Density

import androidx.compose.ui.platform.LocalDensity

import androidx.compose.animation.AnimatedContent

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.view.ViewGroup
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.WebStorage
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

val Bg = Color(0xFF090B14)
val Purple = Color(0xFF7C3AED)
val Cyan = Color(0xFF06B6D4)
val Muted = Color(0xFF94A3B8)
val Card = Color(0xFF1A1D2E)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = 0xFF090B14.toInt()
        window.navigationBarColor = 0xFF090B14.toInt()
        Api.load(this)
        setContent {
            val milanD = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(milanD.density * 0.9f, milanD.fontScale * 0.92f)) {
            MaterialTheme(colorScheme = darkColorScheme(primary = Purple, background = Bg, surface = Bg)) { Root() }
        }
        }
    }
}

@Composable
fun Root() {
    val ctx = LocalContext.current
    var loggedIn by remember { mutableStateOf(Api.token.isNotEmpty()) }
    val logout: () -> Unit = { Api.save(ctx, ""); WebStorage.getInstance().deleteAllData(); CookieManager.getInstance().removeAllCookies(null); loggedIn = false }
    Surface(Modifier.fillMaxSize(), color = Bg) {
        if (!loggedIn) LoginScreen { t -> Api.save(ctx, t); loggedIn = true }
        else MainScreen(onAuthFail = logout, onLogout = logout)
        UpdatePopup()
    }
}

@Composable
fun LoginScreen(onToken: (String) -> Unit) {
    PremiumLogin(onToken)
}

@Composable
fun MainScreen(onAuthFail: () -> Unit, onLogout: () -> Unit) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    var me by remember { mutableStateOf<Me?>(null) }
    var notifOpen by remember { mutableStateOf(false) }
    var settingsOpen by remember { mutableStateOf(false) }
    var openUser by remember { mutableStateOf<Pair<String, String>?>(null) }
    var unread by remember { mutableIntStateOf(0) }
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) { try { me = Api.me() } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { } }
    LaunchedEffect(Unit) { while (true) { try { unread = Api.unreadCount() } catch (e: Exception) { }; delay(30000) } }
    val didCtx = androidx.compose.ui.platform.LocalContext.current
    LaunchedEffect(Unit) { try { DidDevice.ensureEnrolled(didCtx) } catch (e: Exception) { } }
    LaunchedEffect(StorageNav.open.value) { if (StorageNav.open.value) drawer.close() }
    LaunchedEffect(ReelNav.target.value) { if (ReelNav.target.value.isNotEmpty()) { tab = 1; notifOpen = false; settingsOpen = false; openUser = null; StorageNav.open.value = false } }
    LaunchedEffect(DrawerNav.close.intValue) { if (DrawerNav.close.intValue > 0) drawer.close() }
    LaunchedEffect(drawer.targetValue) { if (drawer.targetValue == androidx.compose.material3.DrawerValue.Open) MotionNav.drawerPulse.intValue++ }
    LaunchedEffect(ChatNav.target.value) { if (ChatNav.target.value != null) { openUser = null; notifOpen = false; settingsOpen = false; tab = 2 } }
    BackHandler(enabled = openUser != null || notifOpen || settingsOpen || drawer.isOpen || tab != 0) {
        when {
            drawer.isOpen -> scope.launch { drawer.close() }
            openUser != null -> openUser = null
            notifOpen -> notifOpen = false
            settingsOpen -> settingsOpen = false
            else -> tab = 0
        }
    }
    ModalNavigationDrawer(drawerState = drawer, drawerContent = {
        MilanDrawer(me) { what ->
            DrawerNav.close.intValue++
            fun go(t: Int) { tab = t; notifOpen = false; settingsOpen = false; openUser = null; StorageNav.open.value = false; NotifPrefs.open.value = false }
            when (what) {
                "home" -> go(0)
                "reels" -> go(1)
                "people" -> go(3)
                "profile" -> go(4)
                "notifs" -> { go(tab); NotifPrefs.open.value = true }
                "settings" -> { go(tab); settingsOpen = true }
                "storage" -> { go(tab); StorageNav.open.value = true }
                else -> {
            scope.launch { drawer.close() }
            notifOpen = false; settingsOpen = false
            when (what) {
                "home" -> tab = 0
                "reels" -> tab = 1
                "people" -> tab = 3
                "profile" -> tab = 4
                "notifs" -> { notifOpen = true; unread = 0 }
                "settings" -> settingsOpen = true
                "logout" -> onLogout()
            }
        }
            }
        }
    }) {
        Column(Modifier.fillMaxSize().background(Bg)) {
            if (tab != 1) MilanTopBar(unread, onHeart = { notifOpen = true; unread = 0 }, onMenu = { scope.launch { drawer.open() } })
            if (tab == 0 && !notifOpen && !settingsOpen) StoriesRow(me, onAuthFail)
            Box(Modifier.weight(1f).fillMaxWidth()) {
                ReelsScreen(active = tab <= 1 && !notifOpen && !settingsOpen && !drawer.isOpen && openUser == null && !StorageNav.open.value && !NotifPrefs.open.value, showHeader = false, onAuthFail = onAuthFail)
                AnimatedContent(targetState = tab, modifier = Modifier.fillMaxSize(), transitionSpec = { milanScreenSpec(initialState, targetState) }, label = "tabs") { t ->
                    when (t) {
                        2 -> MessagesScreen(onAuthFail)
                        3 -> PeopleScreen2(onAuthFail) { d, n -> openUser = d to n }
                        4 -> MyProfile(me, onAuthFail)
                    }
                }
                MilanOverlay(settingsOpen) { SettingsScreen(onAuthFail, onLogout) { settingsOpen = false } }
                MilanOverlay(StorageNav.open.value) { StorageScreen(onAuthFail) { StorageNav.open.value = false } }
                if (NotifPrefs.open.value) NotifPrefsScreen(onOpenList = { NotifPrefs.open.value = false; notifOpen = true }) { NotifPrefs.open.value = false }
                MilanClockDriver()
                StorageAlert()
                MilanOverlay(notifOpen) { NotificationsScreen(onAuthFail) { notifOpen = false } }
                openUser?.let { (d, n) -> ProfileView(d, n, d == me?.did, onAuthFail) { openUser = null } }
            }
            MilanBottomBar(tab, me) { tab = it; notifOpen = false; settingsOpen = false; openUser = null }
        }
    }
}

val MilanGradient = Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFC4B5FD), Color(0xFFA78BFA)))

@Composable
fun MilanTopBar(unread: Int, onHeart: () -> Unit, onMenu: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(36.dp).clip(CircleShape).background(Color(0xFF111426)), contentAlignment = Alignment.Center) {
            Image(painterResource(R.mipmap.ic_launcher_foreground), contentDescription = null, modifier = Modifier.size(36.dp).milanLogoIn())
        }
        Text("Milan", modifier = Modifier.padding(start = 10.dp).weight(1f), fontSize = 22.sp, fontWeight = FontWeight.Bold, style = TextStyle(brush = milanShimmerBrush()))
        Box(
            Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF151827)).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(12.dp)).clickable { onHeart() },
            contentAlignment = Alignment.Center
        ) {
            Icon(Icons.Outlined.FavoriteBorder, contentDescription = "Notifications", tint = Color.White)
            if (unread > 0) Box(
                Modifier.align(Alignment.TopEnd).padding(5.dp).size(17.dp).clip(CircleShape).background(Color(0xFFEF4444)),
                contentAlignment = Alignment.Center
            ) { Text(if (unread > 9) "9+" else "$unread", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold) }
        }
        Spacer(Modifier.width(8.dp))
        Box(
            Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF151827)).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(12.dp)).clickable { onMenu() },
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Filled.Menu, contentDescription = "Menu", tint = Color.White) }
    }
}

@Composable
fun MilanBottomBar(tab: Int, me: Me?, onTab: (Int) -> Unit) {
    val icons = listOf(Icons.Outlined.Home, Icons.Outlined.Slideshow, Icons.Outlined.ChatBubbleOutline, Icons.Outlined.Search)
    Box(Modifier.fillMaxWidth().background(Bg).padding(horizontal = 12.dp, vertical = 8.dp)) {
        Row(
            Modifier.fillMaxWidth().height(66.dp).clip(RoundedCornerShape(33.dp)).background(Color(0xFF0B0E1A))
                .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(33.dp)).padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            icons.forEachIndexed { i, ic ->
                Box(
                    Modifier.weight(1f).fillMaxHeight().padding(vertical = 7.dp).clip(RoundedCornerShape(26.dp))
                        .milanTabPop(tab == i).background(milanTabColor(tab == i)).clickable { onTab(i) },
                    contentAlignment = Alignment.Center
                ) { Icon(ic, contentDescription = null, tint = Color.White, modifier = Modifier.size(27.dp)) }
            }
            Column(
                Modifier.weight(1f).fillMaxHeight().padding(vertical = 5.dp).clip(RoundedCornerShape(26.dp))
                    .milanTabPop(tab == 4).background(milanTabColor(tab == 4)).clickable { onTab(4) },
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center
            ) {
                Box(Modifier.size(30.dp).clip(CircleShape).background(Card), contentAlignment = Alignment.Center) {
                    Text((me?.name ?: "").trim().take(1).uppercase(), color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    AsyncImage(model = me?.let { Api.avatarUrl(it.did) }, contentDescription = "Profile", contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().clip(CircleShape))
                }
                Text((me?.name ?: "").trim().split(" ").firstOrNull() ?: "", color = Color.White, fontSize = 10.sp, maxLines = 1)
            }
        }
    }
}

@Composable
fun ReelsScreen(active: Boolean, showHeader: Boolean, onAuthFail: () -> Unit) {
    val ctx = LocalContext.current
    val activeNow by rememberUpdatedState(active)
    var reels by remember { mutableStateOf<List<Post>>(emptyList()) }
    var err by remember { mutableStateOf("") }
    var muted by remember { mutableStateOf(true) }
    var commentFor by remember { mutableStateOf<String?>(null) }
    val player = remember { ExoPlayer.Builder(ctx).build().apply { repeatMode = Player.REPEAT_MODE_ONE; volume = 0f; addListener(object : Player.Listener { override fun onPlayerError(error: androidx.media3.common.PlaybackException) { if (hasNextMediaItem()) seekToNextMediaItem(); prepare() } }) } }
    DisposableEffect(Unit) { onDispose { player.release() } }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e ->
            if (e == Lifecycle.Event.ON_PAUSE) player.pause()
            else if (e == Lifecycle.Event.ON_RESUME && activeNow) player.play()
        }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    LaunchedEffect(Unit) {
        try { reels = Api.posts("public", 50).filter { it.isVideo && !it.story } }
        catch (e: AuthException) { onAuthFail() }
        catch (e: Exception) { err = e.message ?: "Could not load reels" }
    }
    LaunchedEffect(reels) {
        if (reels.isNotEmpty()) { player.setMediaItems(reels.map { MediaItem.fromUri(Api.mediaUrl(it)) }); player.prepare() }
    }
    val pager = rememberPagerState { reels.size }
    LaunchedEffect(pager.currentPage, reels.size) {
        if (reels.isNotEmpty()) { player.seekToDefaultPosition(pager.currentPage); player.playWhenReady = activeNow }
    }
    LaunchedEffect(active) { player.playWhenReady = active }
    LaunchedEffect(muted) { player.volume = if (muted) 0f else 1f }
    LaunchedEffect(pager.currentPage, reels.size) { if (reels.isNotEmpty()) { val id = reels[pager.currentPage.coerceIn(0, reels.size - 1)].id; delay(2000); Api.view(id) } }
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (reels.isEmpty()) {
            Text(if (err.isNotEmpty()) err else "Loading reels...", color = Muted, modifier = Modifier.align(Alignment.Center))
        } else {
            VerticalPager(state = pager, modifier = Modifier.fillMaxSize()) { page ->
                val p = reels[page]
                val scope = rememberCoroutineScope()
                var liked by remember(p.id) { mutableStateOf(p.liked) }
                var likes by remember(p.id) { mutableIntStateOf(p.likes) }
                val doLike: () -> Unit = {
                    scope.launch { try { val r = Api.like(p.id); liked = r.first; likes = r.second } catch (e: Exception) { } }
                }
                Box(Modifier.fillMaxSize().pointerInput(p.id) {
                    detectTapGestures(
                        onTap = { player.playWhenReady = !player.playWhenReady },
                        onDoubleTap = { if (!liked) doLike() }
                    )
                }) {
                    if (page == pager.currentPage) {
                        AndroidView(
                            factory = { c -> PlayerView(c).apply { useController = false; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM; this.player = player } },
                            update = { it.player = player }, modifier = Modifier.fillMaxSize()
                        )
                    }
                    Column(Modifier.align(Alignment.BottomStart).padding(start = 14.dp, end = 84.dp, bottom = 18.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            AsyncImage(
                                model = Api.avatarUrl(p.did), contentDescription = null, contentScale = ContentScale.Crop,
                                modifier = Modifier.size(34.dp).clip(CircleShape).background(Card)
                            )
                            Text(p.name.ifEmpty { "MILAN" }, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 10.dp))
                        }
                        if (p.text.isNotEmpty()) Text(p.text, color = Color.White, maxLines = 2, modifier = Modifier.padding(top = 8.dp))
                    }
                    Column(
                        Modifier.align(Alignment.BottomEnd).padding(end = 10.dp, bottom = 20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        IconButton(onClick = doLike) {
                            Box(Modifier.milanLikeBurst(liked), contentAlignment = Alignment.Center) { Icon(
                                if (liked) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like",
                                tint = if (liked) Color(0xFFEF4444) else Color.White, modifier = Modifier.size(30.dp)
                            ) }
                        }
                        Text("$likes", color = Color.White, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        if (!p.id.startsWith("cv_")) IconButton(onClick = { commentFor = p.id }) { Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = "Comments", tint = Color.White, modifier = Modifier.size(28.dp)) }
                        if (!p.id.startsWith("cv_")) Text("${p.comments}", color = Color.White, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        IconButton(onClick = {
                            val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Watch this MILAN Reel: https://milanlife.in/r/${p.id}")
                            ctx.startActivity(Intent.createChooser(i, "Share"))
                        }) { Icon(Icons.Outlined.Share, contentDescription = "Share", tint = Color.White, modifier = Modifier.size(28.dp)) }
                        if (p.id.startsWith("cv_")) { Spacer(Modifier.height(14.dp)); Text("Coverr", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(8.dp)).background(Color(0x80000000)).clickable { try { ctx.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://coverr.co/?utm_source=milan&utm_medium=app"))) } catch (e: Exception) { } }.padding(horizontal = 8.dp, vertical = 4.dp)) }
                        Spacer(Modifier.height(14.dp))
                        IconButton(onClick = { muted = !muted }) {
                            Icon(if (muted) Icons.Filled.VolumeOff else Icons.Filled.VolumeUp, contentDescription = "Sound", tint = Color.White)
                        }
                    }
                }
            }
        }
        commentFor?.let { id -> CommentsSheet(id) { commentFor = null } }
        if (showHeader) {
            Text("MILAN", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.TopStart).padding(16.dp))
        }
    }
}




@Composable
fun UpdateCheck() {
    val ctx = LocalContext.current
    var upd by remember { mutableStateOf<AppUpdate?>(null) }
    var state by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { upd = Updater.check() }
    val u = upd ?: return
    AlertDialog(
        onDismissRequest = { if (state.isEmpty()) upd = null },
        title = { Text("Update available") },
        text = { Text(if (state.isNotEmpty()) state else "MILAN ${u.name} is ready. Update now to get the latest improvements.") },
        confirmButton = {
            if (state.isEmpty()) TextButton(onClick = {
                state = "Downloading..."
                Updater.download(ctx, u) { ok -> state = if (ok) "Opening installer..." else "Download failed. Please try again later." }
            }) { Text("Update") }
        },
        dismissButton = { TextButton(onClick = { upd = null }) { Text(if (state.isEmpty()) "Later" else "Close") } }
    )
}


