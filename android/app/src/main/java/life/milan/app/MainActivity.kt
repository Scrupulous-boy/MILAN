package life.milan.app

import androidx.compose.ui.draw.rotate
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
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.pullToRefresh
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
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

val Bg = MT.c(0xFF090B14)
val Purple = MT.c(0xFF7C3AED)
val Cyan = MT.c(0xFF06B6D4)
val Muted = MT.c(0xFF94A3B8)
val Card = MT.c(0xFF1A1D2E)

class MainActivity : ComponentActivity() {
    override fun onStart() { super.onStart(); AppFg.on = true; CallPush.visible = true; CallEngine.onAppVisible(true); CallPush.fromIntent(this, intent); ShareNav.from(intent) }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); ShareNav.from(intent); CallPush.fromIntent(this, intent) }
    override fun onStop() { AppFg.on = false; CallPush.visible = false; CallEngine.onAppVisible(false); super.onStop() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); DpNav.load(this)
        Api.load(this)
        MT.bars(window); setContent {
            val milanD = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(milanD.density * 0.9f, milanD.fontScale * 0.92f)) {
            MaterialTheme(colorScheme = if (MT.cur.light) lightColorScheme(primary = Purple, background = Bg, surface = Bg, onBackground = MT.fg, onSurface = MT.fg) else darkColorScheme(primary = Purple, background = Bg, surface = Bg)) { ThemesHost();  androidx.compose.foundation.layout.Box(Modifier.fillMaxSize()) { Root(); MilanLaunchOverlay() } }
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
        if (loggedIn) TagNavHost(); if (loggedIn) CallHost(); if (loggedIn) ShareHost()
    }
}

@Composable
fun LoginScreen(onToken: (String) -> Unit) {
    PremiumLogin(onToken)
}

@OptIn(ExperimentalMaterial3Api::class)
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
    /* MILAN-INSTANT-NAV: any option closes every open screen first */
    fun clearOverlays() { ShopNav.open.value = false; OndcNav.close(); GamesNav.open.value = false; notifOpen = false; settingsOpen = false; openUser = null; StorageNav.open.value = false; NotifPrefs.open.value = false; AiNav.open.value = false; TravelNav.open.value = false; MusicNav.open.value = false; ChameleonNav.open.value = false; VerifyNav.open.value = false }
    var globalBusy by remember { mutableStateOf(false) }
    val globalPull = rememberPullToRefreshState()
    val globalHaptic = androidx.compose.ui.platform.LocalHapticFeedback.current
    val globalPullOn = !GamesNav.open.value && !AiNav.open.value && !ChameleonNav.open.value && !TravelNav.open.value && !MarketsNav.open.value && !MusicNav.open.value && !VerifyNav.open.value && !ShopNav.open.value && OndcNav.item.value == null && !OndcNav.orders.value
    LaunchedEffect(globalBusy) {
        if (globalBusy) {
            FeedNav.refresh.intValue++; RefreshNav.tick.intValue++
            try { me = Api.me() } catch (e: Exception) { }
            delay(900); globalBusy = false
        }
    }
    LaunchedEffect(Unit) { try { me = Api.me() } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { } }
    LaunchedEffect(Unit) { while (true) { try { unread = Api.unreadCount() } catch (e: Exception) { }; delay(30000) } }
    LaunchedEffect(Unit) { refreshVerified() }
    val didCtx = androidx.compose.ui.platform.LocalContext.current
    LaunchedEffect(Unit) { try { DidDevice.ensureEnrolled(didCtx) } catch (e: Exception) { } }
    LaunchedEffect(StorageNav.open.value) { if (StorageNav.open.value) drawer.close() }
    LaunchedEffect(AiNav.open.value) { if (AiNav.open.value) drawer.close() }
    LaunchedEffect(ReelNav.target.value) { if (ReelNav.target.value.isNotEmpty()) { tab = 1; clearOverlays() } }
    LaunchedEffect(tab, MusicNav.open.value, StoryNav.open.value, SongPlayer.now.value) { if (!MusicNav.open.value && (tab == 1 || StoryNav.open.value || SongPlayer.now.value != null)) MusicPlayer.pause() }
    LaunchedEffect(DrawerNav.close.intValue) { if (DrawerNav.close.intValue > 0) drawer.close() }
    LaunchedEffect(drawer.targetValue) { if (drawer.targetValue == androidx.compose.material3.DrawerValue.Open) MotionNav.drawerPulse.intValue++ }
    LaunchedEffect(ChatNav.target.value) { if (ChatNav.target.value != null) { clearOverlays(); tab = 2 } }
    BackHandler(enabled = openUser != null || notifOpen || settingsOpen || drawer.isOpen || tab != 0) {
        when {
            drawer.isOpen -> scope.launch { drawer.close() }
            openUser != null -> openUser = null
            notifOpen -> notifOpen = false
            settingsOpen -> settingsOpen = false
            else -> tab = 0
        }
    }
    ModalNavigationDrawer(
            /* MILAN-DRAWER-NOSWIPE: no swipe-to-open while a full-screen tool is open, so pages scroll freely */
            gesturesEnabled = drawer.isOpen || !(GamesNav.open.value || ChameleonNav.open.value || MusicNav.open.value || TravelNav.open.value || AiNav.open.value || VerifyNav.open.value),drawerState = drawer, drawerContent = {
        MilanDrawer(me) { what ->
            DrawerNav.close.intValue++
            fun go(t: Int) { tab = t; clearOverlays() }
            when (what) {
                "home" -> go(0)
                "reels" -> go(1)
                "people" -> go(3)
                "profile" -> go(4)
                "notifs" -> { go(tab); NotifPrefs.open.value = true }
                "settings" -> { go(tab); settingsOpen = true }
                "storage" -> { go(tab); StorageNav.open.value = true }
                "ai" -> { go(tab); AiNav.open.value = true }
                "shop" -> { go(tab); ShopNav.open.value = true }
                "markets" -> { go(tab); MarketsNav.open.value = true }
                "themes" -> { go(tab); ThemeNav.open.value = true }
                "travel" -> { go(tab); TravelNav.open.value = true }
                "music" -> { go(tab); MusicNav.open.value = true }
                "chameleon" -> { go(tab); ChameleonNav.open.value = true }
                "games" -> { go(tab); GamesNav.open.value = true }
                "verify" -> { go(tab); VerifyNav.open.value = true }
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
            if (tab != 1 && !ChameleonNav.open.value) MilanTopBar(unread, onHeart = { clearOverlays(); notifOpen = true; unread = 0 }, onMenu = { scope.launch { drawer.open() } })
            if (tab == 0 && !notifOpen && !settingsOpen && !ChameleonNav.open.value) StoriesRow(me, onAuthFail)
            Box(Modifier.weight(1f).fillMaxWidth().pullToRefresh(isRefreshing = globalBusy, state = globalPull, enabled = globalPullOn, onRefresh = { globalHaptic.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress); globalBusy = true })) {
                val reelMode = remember { intArrayOf(0) }.also { if (tab <= 1) it[0] = tab }[0]
                val reelActive = !GamesNav.open.value && tab <= 1 && !notifOpen && !settingsOpen && !drawer.isOpen && openUser == null && !StorageNav.open.value && !AiNav.open.value && !NotifPrefs.open.value && !TravelNav.open.value && !MusicNav.open.value && !ChameleonNav.open.value && !VerifyNav.open.value && !StoryNav.open.value
                key(reelMode) { if (reelMode == 0) HomeFeed(active = reelActive, onAuthFail = onAuthFail) else ReelsScreen(active = reelActive, showHeader = false, onAuthFail = onAuthFail) }
                AnimatedContent(targetState = tab, modifier = Modifier.fillMaxSize(), transitionSpec = { milanScreenSpec(initialState, targetState) }, label = "tabs") { t ->
                    androidx.compose.runtime.key(RefreshNav.tick.intValue) { when (t) {
                        2 -> MessagesScreen(onAuthFail)
                        3 -> PeopleScreen2(onAuthFail) { d, n -> openUser = d to n }
                        4 -> MyProfile(me, onAuthFail)
                    } }
                }
                MilanOverlay(settingsOpen) { androidx.compose.runtime.key(RefreshNav.tick.intValue) { SettingsScreen(onAuthFail, onLogout) { settingsOpen = false } } }
                MilanOverlay(StorageNav.open.value) { androidx.compose.runtime.key(RefreshNav.tick.intValue) { StorageScreen(onAuthFail) { StorageNav.open.value = false } } }
                MilanOverlay(NotifPrefs.open.value) { NotifPrefsScreen(onOpenList = { NotifPrefs.open.value = false; notifOpen = true }) { NotifPrefs.open.value = false } }
                MilanClockDriver()
                MilanOverlay(AiNav.open.value) { MilanAiScreen(onAuthFail) { AiNav.open.value = false } }
                MilanOverlay(TravelNav.open.value) { TravelAgentScreen(onAuthFail) { TravelNav.open.value = false } }
                MilanOverlay(ShopNav.open.value) { ShopScreen(onAuthFail) { ShopNav.open.value = false } }
                MilanOverlay(OndcNav.item.value != null) { OndcCheckoutScreen(onAuthFail) }
                MilanOverlay(OndcNav.orders.value) { OndcOrdersScreen(onAuthFail) }
                MilanOverlay(MarketsNav.open.value) { MarketsScreen(onAuthFail) { MarketsNav.open.value = false } }
                MilanOverlay(MusicNav.open.value) { MilanMusicScreen { MusicNav.open.value = false } }
                MilanOverlay(GamesNav.open.value) { MilanGamesScreen { GamesNav.open.value = false } }
                MilanOverlay(VerifyNav.open.value) { VerifyScreen(onAuthFail) { VerifyNav.open.value = false } }
                StorageAlert()
                SongSheet()
                if (!StoryNav.open.value) MiniPlayer()
                AiToolSheet()
                MilanOverlay(notifOpen) { androidx.compose.runtime.key(RefreshNav.tick.intValue) { NotificationsScreen(onAuthFail) { notifOpen = false } } }
                openUser?.let { (d, n) -> androidx.compose.runtime.key(RefreshNav.tick.intValue) { ProfileView(d, n, d == me?.did, onAuthFail) { openUser = null } } }
                MilanOverlay(ChameleonNav.open.value) { ChameleonScreen { ChameleonNav.open.value = false } }
                PullToRefreshDefaults.Indicator(state = globalPull, isRefreshing = globalBusy, modifier = Modifier.align(Alignment.TopCenter), containerColor = MT.c(0xFF1A1530), color = MT.c(0xFF22D3EE))
            }
            if (!ChameleonNav.open.value) MilanBottomBar(tab, me) { tab = it; clearOverlays() }
        }
    }
}

val MilanGradient = Brush.linearGradient(listOf(MT.c(0xFFF5D0A9), MT.c(0xFFC4B5FD), MT.c(0xFFA78BFA)))

@Composable
fun MilanTopBar(unread: Int, onHeart: () -> Unit, onMenu: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(36.dp).clip(CircleShape).background(MT.c(0xFF111426)), contentAlignment = Alignment.Center) {
            Image(painterResource(R.drawable.milan_logo), contentDescription = null, modifier = Modifier.size(30.dp).milanLogoIn())
        }
        Text("MILAN", modifier = Modifier.padding(start = 10.dp).weight(1f), fontSize = 22.sp, fontWeight = FontWeight.Bold, style = TextStyle(brush = milanShimmerBrush()))
        Box(
            Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(MT.c(0xFF151827)).border(1.dp, MT.c(0x22FFFFFF), RoundedCornerShape(12.dp)).clickable { onHeart() },
            contentAlignment = Alignment.Center
        ) {
            MIcon(Icons.Outlined.FavoriteBorder, contentDescription = "Notifications", tint = MT.fg)
            if (unread > 0) Box(
                Modifier.align(Alignment.TopEnd).padding(5.dp).size(17.dp).clip(CircleShape).background(MT.c(0xFFEF4444)),
                contentAlignment = Alignment.Center
            ) { Text(if (unread > 9) "9+" else "$unread", color = MT.fg, fontSize = 9.sp, fontWeight = FontWeight.Bold) }
        }
        Spacer(Modifier.width(8.dp))
        Box(
            Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(MT.c(0xFF151827)).border(1.dp, MT.c(0x22FFFFFF), RoundedCornerShape(12.dp)).clickable { onMenu() },
            contentAlignment = Alignment.Center
        ) { MIcon(Icons.Rounded.Menu, contentDescription = "Menu", tint = MT.fg) }
    }
}

@Composable
fun MilanBottomBar(tab: Int, me: Me?, onTab: (Int) -> Unit) {
    MilanNavBar(tab, me, onTab)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReelsScreen(active: Boolean, showHeader: Boolean, onAuthFail: () -> Unit) {
    val ctx = LocalContext.current
    val activeNow by rememberUpdatedState(active)
    var reels by remember { mutableStateOf<List<Post>>(emptyList()) }
    var err by remember { mutableStateOf("") }
    var pullBusy by remember { mutableStateOf(false) }
    val pullState = rememberPullToRefreshState()
    val haptic = androidx.compose.ui.platform.LocalHapticFeedback.current
    LaunchedEffect(pullBusy) {
        if (pullBusy) {
            val before = reels
            FeedNav.refresh.intValue++
            val t0 = System.currentTimeMillis()
            delay(600)
            while (reels === before && System.currentTimeMillis() - t0 < 6000) delay(100)
            pullBusy = false
        }
    }
    var muted by remember { mutableStateOf(false) }
    var commentFor by remember { mutableStateOf<String?>(null) }
    var moreFor by remember { mutableStateOf<Post?>(null) }
    var speed by remember { mutableStateOf(1f) }
    val player = remember { ExoPlayer.Builder(ctx).setMediaSourceFactory(ReelCache.sourceFactory(ctx)).setLoadControl(ReelCache.loadControl()).build().apply { repeatMode = Player.REPEAT_MODE_ONE; volume = 0f; addListener(object : Player.Listener { override fun onPlayerError(error: androidx.media3.common.PlaybackException) { if (hasNextMediaItem()) seekToNextMediaItem(); prepare() } }) } }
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
    LaunchedEffect(FeedNav.refresh.intValue) {
        try { reels = ReelPrefs.rank(ctx, Api.posts("public", 50).filter { (it.isVideo || it.ytId.isNotEmpty() || (it.songId.isNotEmpty() && it.mime.startsWith("image/"))) && !it.story }) }
        catch (e: AuthException) { onAuthFail() }
        catch (e: Exception) { err = e.message ?: "Could not load reels" }
    }
    LaunchedEffect(reels) {
        if (reels.isNotEmpty()) { player.setMediaItems(reels.map { MediaItem.fromUri(Api.mediaUrl(it)) }); player.prepare() }
    }
    val pager = rememberPagerState { reels.size }
    LaunchedEffect(Unit) { YtCtl.prewarm(ctx) }
    DisposableEffect(Unit) { onDispose { YtCtl.release() } }
    LaunchedEffect(reels, ReelNav.target.value) { val rid = ReelNav.target.value; if (rid.isNotEmpty()) { val ix = reels.indexOfFirst { it.id == rid }; if (ix >= 0) { pager.scrollToPage(ix); ReelNav.target.value = "" } } }
    LaunchedEffect(pager.currentPage, reels.size) {
        if (reels.isNotEmpty()) { val cur = reels[pager.currentPage.coerceIn(0, reels.size - 1)]; if (cur.ytId.isNotEmpty() || cur.mime.startsWith("image/")) player.playWhenReady = false else { player.seekToDefaultPosition(pager.currentPage); player.playWhenReady = activeNow } }
    }
    LaunchedEffect(active) { player.playWhenReady = active && reels.getOrNull(pager.currentPage)?.ytId.isNullOrEmpty() && reels.getOrNull(pager.currentPage)?.mime?.startsWith("image/") != true }
    LaunchedEffect(muted) { player.volume = if (muted) 0f else 1f; YtCtl.mute(muted); SongCtl.paused.value = muted }
    LaunchedEffect(pager.currentPage, reels) { if (reels.isNotEmpty()) ReelCache.preload(ctx, reels, pager.currentPage) }
    LaunchedEffect(speed) { player.setPlaybackSpeed(speed) }
    LaunchedEffect(pager.currentPage, reels.size) { if (reels.isNotEmpty()) { val id = reels[pager.currentPage.coerceIn(0, reels.size - 1)].id; delay(2000); Api.view(id) } }
    /* MILAN-REEL-MIX: the Reels tab plays its own random order, so it never repeats what Home is showing */
    LaunchedEffect(reels.isNotEmpty(), pullBusy) { if (!showHeader && !pullBusy && reels.size > 1) reels = reels.shuffled() }
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (reels.isEmpty()) {
            Text(if (err.isNotEmpty()) err else "Loading reels...", color = Muted, modifier = Modifier.align(Alignment.Center))
        } else {
            PullToRefreshBox(isRefreshing = pullBusy, onRefresh = { haptic.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress); pullBusy = true }, modifier = Modifier.fillMaxSize(), state = pullState, indicator = {
                PullToRefreshDefaults.Indicator(state = pullState, isRefreshing = pullBusy, modifier = Modifier.align(Alignment.TopCenter), containerColor = MT.c(0xFF1A1530), color = MT.c(0xFF22D3EE))
            }) {
            VerticalPager(state = pager, modifier = Modifier.fillMaxSize().milanReelFx(pager), flingBehavior = milanReelFling(pager)) { page ->
                val p = reels[page]
                val scope = rememberCoroutineScope()
                var liked by remember(p.id) { mutableStateOf(p.liked) }
                var likes by remember(p.id) { mutableIntStateOf(p.likes) }
                val doLike: () -> Unit = {
                    scope.launch { try { val r = Api.like(p.id); liked = r.first; likes = r.second } catch (e: Exception) { } }
                }
                Box(Modifier.fillMaxSize().pointerInput(p.id) {
                    detectTapGestures(
                        onTap = { if (p.ytId.isNotEmpty()) YtCtl.toggle() else if (!p.mime.startsWith("image/")) player.playWhenReady = !player.playWhenReady },
                        onDoubleTap = { if (!liked) doLike() }
                    )
                }) {
                    if (p.mime.startsWith("image/")) { if (p.carousel.isNotEmpty()) SlidePager(p, Modifier.fillMaxSize()) else AsyncImage(model = Api.mediaUrl(p), contentDescription = null, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize()) } else if (p.ytId.isEmpty() && !p.id.startsWith("cv_")) AsyncImage(model = "https://milanlife.in/api/thumb/${p.id}.jpg", contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    if (p.ytId.isNotEmpty()) { YtFull(p.ytId, page == pager.currentPage, activeNow) } else if (page == pager.currentPage && !p.mime.startsWith("image/")) {
                        AndroidView(
                            factory = { c -> PlayerView(c).apply { useController = false; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM; setShutterBackgroundColor(android.graphics.Color.TRANSPARENT); this.player = player } },
                            update = { it.player = player }, modifier = Modifier.fillMaxSize()
                        )
                    }
                    Row(Modifier.align(Alignment.TopStart).padding(start = 12.dp, end = 72.dp, top = if (showHeader) 64.dp else 14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(40.dp).clip(CircleShape).background(androidx.compose.ui.graphics.Brush.linearGradient(listOf(MT.c(0xFFF5D0A9), MT.c(0xFFA78BFA), MT.c(0xFF22D3EE)))).padding(2.dp)) {
                            AsyncImage(model = Api.avatarUrl(p.did), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().clip(CircleShape).background(MT.c(0xFF151827)))
                        }
                        Column(Modifier.padding(start = 10.dp)) {
                            Text(p.name.ifEmpty { "MILAN" } + (if (p.collabName.isNotEmpty()) " & " + p.collabName else ""), color = MT.fg, fontWeight = FontWeight.Bold, fontSize = 14.sp, style = androidx.compose.ui.text.TextStyle(shadow = androidx.compose.ui.graphics.Shadow(color = MT.c(0x99000000), blurRadius = 8f)))
                            if (p.songId.isNotEmpty()) SongHeaderLine(p.id, p.songId, p.songTitle, p.songArtist, !p.isVideo && p.ytId.isEmpty())
                            if (page == pager.currentPage && activeNow && p.songId.isNotEmpty() && !p.isVideo && p.ytId.isEmpty()) SongAutoPlayer(p.id, p.songId)
                        }
                    }
                    Column(Modifier.align(Alignment.BottomStart).padding(start = 14.dp, end = if (showHeader) 14.dp else 84.dp, bottom = if (showHeader) 66.dp else 18.dp)) {
                        if (p.text.isNotEmpty()) RichText(p.text, p.mentions, Color.White, 15.sp, 2, Modifier.padding(top = 8.dp))
                        if (p.ytId.isNotEmpty()) YtBadge()
                    }
                    val acts: @Composable () -> Unit = {
                        IconButton(onClick = doLike) {
                            Box(Modifier.milanLikeBurst(liked), contentAlignment = Alignment.Center) { MIcon(
                                if (liked) Icons.Rounded.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like",
                                tint = if (liked) MT.c(0xFFEF4444) else Color.White, modifier = Modifier.size(30.dp)
                            ) }
                        }
                        Text("$likes", color = MT.fg, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        if (!p.id.startsWith("cv_")) IconButton(onClick = { commentFor = p.id }) { MIcon(MilanIcons.Comment, contentDescription = "Comments", tint = MT.fg, modifier = Modifier.size(28.dp)) }
                        if (!p.id.startsWith("cv_")) Text("${p.comments}", color = MT.fg, fontSize = 13.sp)
                        Spacer(Modifier.height(10.dp))
                        IconButton(onClick = {
                            val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Watch this MILAN Reel: https://milanlife.in/r/${p.id}")
                            ctx.startActivity(Intent.createChooser(i, "Share"))
                        }) { MIcon(Icons.Outlined.Send, contentDescription = "Share", tint = MT.fg, modifier = Modifier.size(28.dp).rotate(-25f)) }
                        if (!p.id.startsWith("cv_") && !p.mine && p.accessMode == "public") RepostButton(p, small = showHeader)
                        if (!p.id.startsWith("cv_")) { Spacer(Modifier.height(10.dp)); ReelSaveButton(p.id) }
                        Spacer(Modifier.height(10.dp))
                        ReelMoreButton { moreFor = p }
                        if (p.mine) { Spacer(Modifier.height(10.dp)); ReelDelete(p.id) { reels = reels.filter { x -> x.id != p.id } } }
                        if (p.id.startsWith("cv_")) { Spacer(Modifier.height(14.dp)); Text("Coverr", color = MT.fg, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(8.dp)).background(MT.c(0x80000000)).clickable { try { ctx.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://coverr.co/?utm_source=milan&utm_medium=app"))) } catch (e: Exception) { } }.padding(horizontal = 8.dp, vertical = 4.dp)) }
                        Spacer(Modifier.height(14.dp))
                        IconButton(onClick = { muted = !muted }) {
                            MIcon(if (muted) Icons.Rounded.VolumeOff else Icons.Rounded.VolumeUp, contentDescription = "Sound", tint = MT.fg)
                        }
                    }
                    if (showHeader) Row(Modifier.align(Alignment.BottomStart).fillMaxWidth().background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color.Transparent, MT.c(0x99000000)))).padding(start = 4.dp, end = 4.dp, top = 10.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) { acts() }
                    else Column(Modifier.align(Alignment.BottomEnd).padding(end = 10.dp, bottom = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) { acts() }
                }
            }
            }
        }
        commentFor?.let { id -> CommentsSheet(id) { commentFor = null } }
        moreFor?.let { mp -> ReelMoreSheet(mp, speed, mp.ytId.isEmpty(), onSpeed = { speed = it }, onHide = { reels = reels.filter { x -> x.id != mp.id } }) { moreFor = null } }
        if (showHeader) {
            Text("MILAN", color = MT.fg, fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.TopStart).padding(16.dp))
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

object RefreshNav { val tick = androidx.compose.runtime.mutableIntStateOf(0) }

/* MILAN-FG: true while MILAN is on screen. Polling and frame loops wait here, so nothing runs while the app is in the background. */
object AppFg {
    @Volatile var on = true
    suspend fun awaitOn() { while (!on) kotlinx.coroutines.delay(400) }
}
