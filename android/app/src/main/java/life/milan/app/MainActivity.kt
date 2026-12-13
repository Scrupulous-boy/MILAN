package life.milan.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.view.ViewGroup
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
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
            MaterialTheme(colorScheme = darkColorScheme(primary = Purple, background = Bg, surface = Bg)) { Root() }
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
        UpdateCheck()
    }
}

@Composable
fun LoginScreen(onToken: (String) -> Unit) {
    var email by remember { mutableStateOf("") }
    var pass by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    Column(
        Modifier.fillMaxSize().background(Bg).padding(28.dp),
        verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Image(painterResource(R.mipmap.ic_launcher_foreground), contentDescription = null, modifier = Modifier.size(110.dp))
        Text("Milan", fontSize = 40.sp, fontWeight = FontWeight.Bold, style = TextStyle(brush = MilanGradient))
        Text("Your Space. Your People.", color = Muted, modifier = Modifier.padding(top = 4.dp, bottom = 32.dp))
        OutlinedTextField(
            value = email, onValueChange = { email = it.trim() }, label = { Text("Email") }, singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = pass, onValueChange = { pass = it }, label = { Text("Password") }, singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth()
        )
        if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), modifier = Modifier.padding(top = 12.dp))
        Spacer(Modifier.height(20.dp))
        Button(
            onClick = {
                if (!busy) {
                    busy = true; err = ""
                    scope.launch {
                        try { onToken(Api.login(email, pass)) } catch (e: Exception) { err = e.message ?: "Login failed" }
                        busy = false
                    }
                }
            },
            enabled = email.isNotEmpty() && pass.isNotEmpty() && !busy,
            modifier = Modifier.fillMaxWidth().height(52.dp), shape = RoundedCornerShape(14.dp)
        ) { Text(if (busy) "Signing in..." else "Log in", fontWeight = FontWeight.SemiBold) }
    }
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
    }) {
        Column(Modifier.fillMaxSize().background(Bg)) {
            if (tab != 1) MilanTopBar(unread, onHeart = { notifOpen = true; unread = 0 }, onMenu = { scope.launch { drawer.open() } })
            if (tab == 0 && !notifOpen && !settingsOpen) StoriesRow(me, onAuthFail)
            Box(Modifier.weight(1f).fillMaxWidth()) {
                ReelsScreen(active = tab <= 1 && !notifOpen && !settingsOpen && !drawer.isOpen && openUser == null, showHeader = false, onAuthFail = onAuthFail)
                when (tab) {
                    2 -> MessagesScreen(onAuthFail)
                    3 -> PeopleScreen2(onAuthFail) { d, n -> openUser = d to n }
                    4 -> MyProfile(me, onAuthFail)
                }
                if (settingsOpen) Placeholder("Settings", "Account, privacy and security settings are coming to the app in the next update.")
                if (notifOpen) NotificationsScreen(onAuthFail) { notifOpen = false }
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
        Box(Modifier.size(44.dp).clip(CircleShape).background(Color(0xFF111426)), contentAlignment = Alignment.Center) {
            Image(painterResource(R.mipmap.ic_launcher_foreground), contentDescription = null, modifier = Modifier.size(44.dp))
        }
        Text("Milan", modifier = Modifier.padding(start = 10.dp).weight(1f), fontSize = 26.sp, fontWeight = FontWeight.Bold, style = TextStyle(brush = MilanGradient))
        Box(
            Modifier.size(46.dp).clip(RoundedCornerShape(14.dp)).background(Color(0xFF151827)).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(14.dp)).clickable { onHeart() },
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
            Modifier.size(46.dp).clip(RoundedCornerShape(14.dp)).background(Color(0xFF151827)).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(14.dp)).clickable { onMenu() },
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
                        .background(if (tab == i) Color(0xFF23263A) else Color.Transparent).clickable { onTab(i) },
                    contentAlignment = Alignment.Center
                ) { Icon(ic, contentDescription = null, tint = Color.White, modifier = Modifier.size(27.dp)) }
            }
            Column(
                Modifier.weight(1f).fillMaxHeight().padding(vertical = 5.dp).clip(RoundedCornerShape(26.dp))
                    .background(if (tab == 4) Color(0xFF23263A) else Color.Transparent).clickable { onTab(4) },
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
    val player = remember { ExoPlayer.Builder(ctx).build().apply { repeatMode = Player.REPEAT_MODE_ONE; volume = 0f } }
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
                            Icon(
                                if (liked) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like",
                                tint = if (liked) Color(0xFFEF4444) else Color.White, modifier = Modifier.size(30.dp)
                            )
                        }
                        Text("$likes", color = Color.White, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        IconButton(onClick = { commentFor = p.id }) { Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = "Comments", tint = Color.White, modifier = Modifier.size(28.dp)) }
                        Text("${p.comments}", color = Color.White, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        IconButton(onClick = {
                            val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Watch this on MILAN: https://milanlife.in/reels")
                            ctx.startActivity(Intent.createChooser(i, "Share"))
                        }) { Icon(Icons.Outlined.Share, contentDescription = "Share", tint = Color.White, modifier = Modifier.size(28.dp)) }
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
fun PeopleScreen(onAuthFail: () -> Unit) {
    var all by remember { mutableStateOf<List<Person>>(emptyList()) }
    var q by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        try { all = Api.people() } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = e.message ?: "" }
    }
    Column(Modifier.fillMaxSize().background(Bg)) {
        OutlinedTextField(
            value = q, onValueChange = { q = it }, placeholder = { Text("Search people") },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) }, singleLine = true,
            shape = RoundedCornerShape(28.dp), modifier = Modifier.fillMaxWidth().padding(14.dp)
        )
        if (err.isNotEmpty()) Text(err, color = Muted, modifier = Modifier.padding(16.dp))
        LazyColumn {
            items(all.filter { q.isBlank() || it.name.contains(q, ignoreCase = true) }, key = { it.did }) { p ->
                Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    AsyncImage(
                        model = Api.avatarUrl(p.did), contentDescription = null, contentScale = ContentScale.Crop,
                        modifier = Modifier.size(48.dp).clip(CircleShape).background(Card)
                    )
                    Column(Modifier.padding(start = 12.dp).weight(1f)) {
                        Text(p.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold)
                        if (p.status.isNotEmpty() && p.status != "null") Text(p.status, color = Muted, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun ProfileScreen(onAuthFail: () -> Unit, onLogout: () -> Unit) {
    var me by remember { mutableStateOf<Me?>(null) }
    var posts by remember { mutableStateOf<List<Post>>(emptyList()) }
    var count by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        try {
            val m = Api.me(); me = m
            posts = Api.posts("mine", 60).filter { !it.story }
            count = try { Api.postCount(m.did) } catch (e: AuthException) { throw e } catch (e: Exception) { posts.size }
        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { }
    }
    Column(Modifier.fillMaxSize().background(Bg)) {
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(86.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))).padding(3.dp)) {
                AsyncImage(
                    model = me?.let { Api.avatarUrl(it.did) }, contentDescription = null, contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize().clip(CircleShape).background(Card)
                )
            }
            Column(Modifier.padding(start = 18.dp).weight(1f)) {
                Text(me?.name ?: "", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                Text("$count posts", color = Muted, modifier = Modifier.padding(top = 4.dp))
            }
            TextButton(onClick = onLogout) { Text("Log out", color = Muted) }
        }
        LazyVerticalGrid(
            columns = GridCells.Fixed(3), horizontalArrangement = Arrangement.spacedBy(2.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp), modifier = Modifier.fillMaxSize()
        ) {
            items(posts, key = { it.id }) { p ->
                Box(Modifier.aspectRatio(0.75f).background(Color(0xFF151826))) {
                    when {
                        p.isImage -> AsyncImage(model = Api.mediaUrl(p), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        p.isVideo -> Icon(Icons.Filled.PlayArrow, contentDescription = null, tint = Color.White, modifier = Modifier.align(Alignment.Center).size(36.dp))
                        else -> Text(p.text, color = Color.White, fontSize = 12.sp, maxLines = 5, modifier = Modifier.padding(8.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun Placeholder(title: String, msg: String) {
    Column(
        Modifier.fillMaxSize().background(Bg).padding(28.dp),
        verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(title, color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text(msg, color = Muted, modifier = Modifier.padding(top = 10.dp))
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

@Composable
fun WebLogin(onToken: (String) -> Unit) {
    var loading by remember { mutableStateOf(true) }
    var useNative by remember { mutableStateOf(false) }
    var showHelp by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(8000); showHelp = true }
    if (useNative) { LoginScreen(onToken); return }
    val done = remember { booleanArrayOf(false) }
    Box(Modifier.fillMaxSize().background(Bg)) {
        AndroidView(modifier = Modifier.fillMaxSize(), factory = { c ->
            WebView(c).apply {
                layoutParams = android.view.ViewGroup.LayoutParams(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT)
                settings.useWideViewPort = true
                settings.loadWithOverviewMode = true
                setBackgroundColor(android.graphics.Color.parseColor("#090B14"))
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.userAgentString = settings.userAgentString + " MILANApp/" + BuildConfig.VERSION_NAME
                fun grab(v: WebView) {
                    v.evaluateJavascript("(function(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}})()") { r ->
                        val t = (r ?: "").trim().removeSurrounding("\"")
                        if (t.length > 20 && !done[0]) { done[0] = true; onToken(t) }
                    }
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                        val u = req.url
                        val host = u.host ?: ""
                        if (host.isNotEmpty() && !host.endsWith("milanlife.in")) {
                            try { c.startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (e: Exception) { }
                            return true
                        }
                        if ((u.path ?: "").startsWith("/app")) { grab(v); return true }
                        return false
                    }
                    override fun onPageFinished(v: WebView, url: String) { loading = false; grab(v) }
                }
                loadUrl("$BASE/")
            }
        })
        if (loading) CircularProgressIndicator(color = Purple, modifier = Modifier.align(Alignment.Center))
        if (showHelp) TextButton(onClick = { useNative = true }, modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 20.dp)) { Text("Trouble signing in? Use quick login", color = Muted, fontSize = 13.sp) }
    }
}

@Composable
fun WebApp() {
    val ctx = LocalContext.current
    val activity = ctx as ComponentActivity
    var loading by remember { mutableStateOf(true) }
    var fileCb by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var pendingPerm by remember { mutableStateOf<PermissionRequest?>(null) }
    val injected = remember { booleanArrayOf(false) }
    val fileLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = fileCb; fileCb = null
        cb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res.resultCode, res.data))
    }
    val permLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        val req = pendingPerm; pendingPerm = null
        if (req != null) { if (r.values.all { it }) req.grant(req.resources) else req.deny() }
    }
    val web = remember {
        WebView(ctx).apply {
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(android.graphics.Color.parseColor("#090B14"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.userAgentString = settings.userAgentString + " MILANApp/" + BuildConfig.VERSION_NAME
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                    val u = req.url
                    val host = u.host ?: ""
                    val scheme = u.scheme ?: ""
                    if ((scheme == "http" || scheme == "https") && host.endsWith("milanlife.in")) return false
                    try { ctx.startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (e: Exception) { }
                    return true
                }
                override fun onPageFinished(v: WebView, url: String) {
                    loading = false
                    val t = Api.token
                    if (!injected[0] && t.isNotEmpty()) {
                        injected[0] = true
                        v.evaluateJavascript("(function(t){try{if(!localStorage.getItem('milan_token')){localStorage.setItem('milan_token',t);location.replace('/app.html');}}catch(e){}})('" + t + "')", null)
                    }
                    v.evaluateJavascript("(function(){try{return localStorage.getItem('milan_token')||''}catch(e){return ''}})()") { r ->
                        val tok = (r ?: "").trim().removeSurrounding("\"")
                        if (tok.length > 20 && tok != Api.token) Api.save(ctx, tok)
                    }
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                    fileCb?.onReceiveValue(null)
                    fileCb = cb
                    return try { fileLauncher.launch(p.createIntent()); true } catch (e: Exception) { fileCb = null; false }
                }
                override fun onPermissionRequest(req: PermissionRequest) {
                    val need = mutableListOf<String>()
                    if (req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) need.add(Manifest.permission.RECORD_AUDIO)
                    if (req.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) need.add(Manifest.permission.CAMERA)
                    if (need.isEmpty()) { req.deny(); return }
                    if (need.all { ContextCompat.checkSelfPermission(ctx, it) == PackageManager.PERMISSION_GRANTED }) req.grant(req.resources)
                    else { pendingPerm = req; permLauncher.launch(need.toTypedArray()) }
                }
            }
            loadUrl("$BASE/")
        }
    }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e ->
            if (e == Lifecycle.Event.ON_PAUSE) web.onPause()
            else if (e == Lifecycle.Event.ON_RESUME) web.onResume()
        }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    BackHandler { if (web.canGoBack()) web.goBack() else activity.moveTaskToBack(true) }
    Box(Modifier.fillMaxSize().background(Bg)) {
        AndroidView(factory = { web }, modifier = Modifier.fillMaxSize())
        if (loading) CircularProgressIndicator(color = Purple, modifier = Modifier.align(Alignment.Center))
    }
}
