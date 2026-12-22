package life.milan.app

import androidx.compose.foundation.basicMarquee
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.*
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

data class YtSong(val id: String, val title: String, val channel: String, val start: Int = 0, val dur: Int = 0, val end: Int = 0, val src: String = "", val len: Int = 0) {
    fun json(): JSONObject = JSONObject().put("id", id).put("title", title).put("channel", channel).apply { if (start > 0) put("start", start); if (dur > 0) put("dur", dur); if (end > start) put("end", end); if (src.isNotEmpty()) put("src", src) }
}

object SongPick { val sheet = mutableStateOf(""); val pending = mutableStateOf<YtSong?>(null) }
object SongPlayer { val now = mutableStateOf<YtSong?>(null) }
object SongClip { private val m = java.util.concurrent.ConcurrentHashMap<String, IntArray>(); fun put(id: String, st: Int, d: Int) { if (id.isNotEmpty()) m[id] = intArrayOf(st, d) }; fun get(id: String): IntArray = m[id] ?: intArrayOf(0, 0) }
object SongCtl { val paused = mutableStateOf(false) }
object SongSrc { private val m = java.util.concurrent.ConcurrentHashMap<String, String>(); fun put(id: String, v: String) { if (id.isNotEmpty()) m[id] = v }; fun get(id: String): String = m[id] ?: "" }

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun YtPlayer(id: String, modifier: Modifier, start: Int = 0, end: Int = 0) {
    val url = "$BASE/api/yt/embed/$id" + (if (start > 0 || end > 0) "?start=$start&end=$end" else "")
    AndroidView(
        factory = { c -> WebView(c).apply {
            settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
            setBackgroundColor(android.graphics.Color.BLACK); webChromeClient = WebChromeClient(); tag = url; loadUrl(url)
        } },
        update = { w -> if (w.tag != url) { w.tag = url; w.loadUrl(url) } },
        onRelease = { w -> w.stopLoading(); w.loadUrl("about:blank"); w.destroy() },
        modifier = modifier
    )
}

@Composable
fun SongDisc(d: Dp) {
    val inf = rememberInfiniteTransition(label = "disc")
    val rot by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(4000, easing = LinearEasing)), label = "r")
    Canvas(Modifier.size(d)) {
        val r = size.minDimension / 2f
        rotate(rot) {
            drawCircle(Color(0xFF111111), radius = r)
            drawCircle(Brush.sweepGradient(listOf(Color(0x40FFFFFF), Color(0x05FFFFFF), Color(0x40FFFFFF), Color(0x05FFFFFF), Color(0x40FFFFFF))), radius = r * 0.95f)
            for (k in 1..3) drawCircle(Color(0x26FFFFFF), radius = r * (0.45f + k * 0.15f), style = Stroke(0.6.dp.toPx()))
            drawCircle(Brush.linearGradient(listOf(Purple, Cyan)), radius = r * 0.38f)
            drawCircle(Color(0xFF111111), radius = r * 0.08f)
        }
    }
}

@Composable
private fun EqBars() {
    val inf = rememberInfiniteTransition(label = "eq")
    val t by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(700, easing = LinearEasing)), label = "t")
    Row(Modifier.height(12.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        for (k in 0..2) {
            val h = 0.35f + 0.65f * kotlin.math.abs(kotlin.math.sin((t + k * 0.33f) * Math.PI.toFloat()))
            Box(Modifier.width(3.dp).fillMaxHeight(h).clip(RoundedCornerShape(1.dp)).background(Cyan))
        }
    }
}

@Composable
fun SongTag(postId: String, id: String, title: String, artist: String, mine: Boolean) {
    val tagCtx = LocalContext.current
    DisposableEffect(postId) { onDispose { SongAudio.stop(postId) } }
    val scope = rememberCoroutineScope()
    var gone by remember(postId) { mutableStateOf(false) }
    var ask by remember(postId) { mutableStateOf(false) }
    val a = remember(postId) { Animatable(0f) }
    LaunchedEffect(postId) { a.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 240f)) }
    if (gone || id.isEmpty()) return
    Row(
        Modifier.padding(top = 8.dp).graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationX = (1f - a.value) * -30.dp.toPx() }
            .clip(RoundedCornerShape(50)).background(Color(0x66000000)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(50))
            .clickable { val c = SongClip.get(postId); if (SongSrc.get(postId) == "au") { if (SongAudio.isOwner(postId)) SongAudio.pause() else SongAudio.play(tagCtx, postId, id, c[0], c[1]) } else SongPlayer.now.value = YtSong(id, title, artist, start = c[0], end = c[1]) }.padding(start = 4.dp, end = 10.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        SongDisc(22.dp)
        Box(Modifier.padding(start = 6.dp)) { EqBars() }
        Text(title + (if (artist.isNotEmpty()) " \u00b7 $artist" else ""), color = Color.White, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 6.dp).widthIn(max = 200.dp))
        if (mine) Box(Modifier.padding(start = 6.dp).size(20.dp).clip(CircleShape).background(Color(0x33FFFFFF)).clickable { ask = true }, contentAlignment = Alignment.Center) {
            MIcon(Icons.Rounded.Close, contentDescription = "Remove song", tint = Color.White, modifier = Modifier.size(12.dp))
        }
    }
    if (ask) AlertDialog(
        onDismissRequest = { ask = false }, title = { Text("Remove this song?") }, text = { Text("The song will be removed from this post.") },
        confirmButton = { TextButton(onClick = { ask = false; scope.launch { try { Api.setSong(postId, null); gone = true } catch (e: Exception) { } } }) { Text("Remove") } },
        dismissButton = { TextButton(onClick = { ask = false }) { Text("Cancel") } }
    )
}

@Composable
fun MiniPlayer() {
    val s = SongPlayer.now.value ?: return
    val ctx = LocalContext.current
    val a = remember(s.id) { Animatable(0f) }
    LaunchedEffect(s.id) { a.animateTo(1f, spring(dampingRatio = 0.7f, stiffness = 260f)) }
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.BottomEnd) {
        Column(
            Modifier.padding(end = 12.dp, bottom = 96.dp).width(240.dp).graphicsLayer { val v = a.value; alpha = v.coerceIn(0f, 1f); scaleX = 0.8f + 0.2f * v; scaleY = 0.8f + 0.2f * v; translationY = (1f - v) * 60.dp.toPx() }
                .clip(RoundedCornerShape(18.dp)).background(Color(0xF0101326)).border(1.dp, Color(0x44A78BFA), RoundedCornerShape(18.dp))
        ) {
            YtPlayer(s.id, Modifier.fillMaxWidth().height(200.dp), s.start, if (s.end > s.start) s.end else if (s.dur > 0) s.start + s.dur else 0)
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                SongDisc(22.dp)
                Text(s.title, color = Color.White, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f).padding(horizontal = 6.dp))
                Text("YouTube", color = Color(0xFFFF4D6D), fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(6.dp)).clickable { try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=" + s.id))) } catch (e: Exception) { } }.padding(4.dp))
                Box(Modifier.padding(start = 4.dp).size(24.dp).clip(CircleShape).background(Color(0x33FFFFFF)).clickable { SongPlayer.now.value = null }, contentAlignment = Alignment.Center) {
                    MIcon(Icons.Rounded.Close, contentDescription = "Close player", tint = Color.White, modifier = Modifier.size(14.dp))
                }
            }
        }
    }
}

@Composable
fun ComposerSongRow() {
    DisposableEffect(Unit) { onDispose { SongPick.pending.value = null } }
    val s = SongPick.pending.value
    Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        if (s == null) Row(
            Modifier.clip(RoundedCornerShape(50)).background(Brush.horizontalGradient(listOf(Color(0x33FF0033), Color(0x337C3AED)))).border(1.dp, Color(0x55FFFFFF), RoundedCornerShape(50))
                .clickable { SongPick.sheet.value = "compose" }.padding(horizontal = 14.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            MIcon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
            Text("Add song", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 6.dp))
        } else Row(Modifier.clip(RoundedCornerShape(50)).background(Color(0x33FFFFFF)).padding(start = 4.dp, end = 6.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            SongDisc(24.dp)
            Text(s.title, color = Color.White, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(horizontal = 6.dp).widthIn(max = 200.dp))
            Box(Modifier.size(20.dp).clip(CircleShape).background(Color(0x33FFFFFF)).clickable { SongPick.pending.value = null }, contentAlignment = Alignment.Center) {
                MIcon(Icons.Rounded.Close, contentDescription = "Remove song", tint = Color.White, modifier = Modifier.size(12.dp))
            }
        }
    }
}

@Composable
private fun ResultRow(s: YtSong, i: Int, playing: Boolean, onClick: () -> Unit) {
    val a = remember(s.id) { Animatable(0f) }
    LaunchedEffect(s.id) { delay(i * 60L); a.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 280f)) }
    Row(
        Modifier.padding(vertical = 4.dp).fillMaxWidth().graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationY = (1f - a.value) * 26.dp.toPx() }
            .clip(RoundedCornerShape(14.dp)).background(if (playing) Color(0x337C3AED) else Color(0x12FFFFFF)).clickable { onClick() }.padding(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (playing) SongDisc(44.dp) else Box(Modifier.size(44.dp).clip(RoundedCornerShape(10.dp)).background(Brush.linearGradient(listOf(Color(0xFFFF0033), Purple))), contentAlignment = Alignment.Center) {
            MIcon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
        }
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(s.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(if (playing) "Playing preview" else s.channel, color = if (playing) Cyan else Muted, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
fun SongSheet() {
    val mode = SongPick.sheet.value
    if (mode.isEmpty()) return
    val scope = rememberCoroutineScope()
    var q by remember(mode) { mutableStateOf("") }
    var results by remember(mode) { mutableStateOf<List<YtSong>>(emptyList()) }
    var loading by remember(mode) { mutableStateOf(false) }
    var err by remember(mode) { mutableStateOf("") }
    var preview by remember(mode) { mutableStateOf<YtSong?>(null) }
    var chosen by remember(mode) { mutableStateOf<YtSong?>(null) }
    var posts by remember(mode) { mutableStateOf<List<Post>?>(null) }
    var done by remember(mode) { mutableStateOf(false) }
    val a = remember(mode) { Animatable(0f) }
    LaunchedEffect(mode) { SongPlayer.now.value = null; a.animateTo(1f, spring(dampingRatio = 0.8f, stiffness = 260f)) }
    val pop = remember(mode) { Animatable(0f) }
    LaunchedEffect(done) { if (done) pop.animateTo(1f, spring(dampingRatio = 0.4f, stiffness = 260f)) }
    LaunchedEffect(q) {
        val t = q.trim()
        if (t.length < 2) { results = emptyList(); return@LaunchedEffect }
        delay(400); loading = true; err = ""
        try { results = if (mode == "compose") Api.auSearch(t) else Api.ytSearch(t) } catch (e: Exception) { err = niceErr(e, "Search failed. Try again.") }
        loading = false
    }
    fun close() { SongPick.sheet.value = "" }
    fun pick(s: YtSong) {
        preview = null
        if (mode == "compose") { SongPick.pending.value = s; close(); return }
        chosen = s; posts = null; err = ""
        scope.launch { try { posts = Api.posts("mine", 30).filter { !it.story } } catch (e: Exception) { err = niceErr(e, "Could not load your posts."); posts = emptyList() } }
    }
    var adding by remember(mode) { mutableStateOf(false) }
    var doneMsg by remember(mode) { mutableStateOf("Song added") }
    fun addVideo(s: YtSong) {
        if (adding) return
        adding = true; err = ""
        scope.launch { try { val nid = Api.createYtPost(s); FeedNav.refresh.intValue++; if (nid.isNotEmpty()) ReelNav.target.value = nid; preview = null; doneMsg = "Added to your feed"; chosen = s; done = true; delay(1400); close() } catch (e: Exception) { err = niceErr(e, "Could not add the video.") }; adding = false }
    }
    fun attach(p: Post) {
        val s = chosen ?: return
        scope.launch { try { Api.setSong(p.id, s); FeedNav.refresh.intValue++; done = true; delay(1300); close() } catch (e: Exception) { err = niceErr(e, "Could not add the song.") } }
    }
    Dialog(onDismissRequest = { close() }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color(0x99000000)), contentAlignment = Alignment.BottomCenter) {
            Column(
                Modifier.fillMaxWidth().fillMaxHeight(0.9f).graphicsLayer { translationY = (1f - a.value) * 600.dp.toPx() }
                    .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(Brush.verticalGradient(listOf(Color(0xFF1A1530), Bg)))
                    .navigationBarsPadding().imePadding().padding(18.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    SongDisc(42.dp)
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text(if (chosen == null) "Add a song" else "Choose your post", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                        Text(if (chosen == null) if (mode == "attach") "Search, tap to watch, then add it" else "Search, tap to listen, then use it" else "\u266a " + (chosen?.title ?: ""), color = Muted, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    IconButton(onClick = { if (chosen != null && !done) chosen = null else close() }) { MIcon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White) }
                }
                if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                AnimatedContent(
                    targetState = chosen == null, modifier = Modifier.weight(1f).fillMaxWidth(), label = "step",
                    transitionSpec = { (slideInHorizontally { w -> if (targetState) -w else w } + fadeIn()) togetherWith (slideOutHorizontally { w -> if (targetState) w else -w } + fadeOut()) }
                ) { searching ->
                    if (searching) Column(Modifier.fillMaxSize()) {
                        val pv = preview
                        if (pv != null) {
                            if (pv.src == "au") AuPreview(pv) else YtPlayer(pv.id, Modifier.padding(top = 12.dp).fillMaxWidth().height(200.dp).clip(RoundedCornerShape(14.dp)))
                            if (mode == "attach") Box(Modifier.padding(top = 10.dp).fillMaxWidth().height(46.dp).clip(RoundedCornerShape(14.dp)).background(Brush.horizontalGradient(listOf(Color(0xFFFF0033), Purple, Cyan))).clickable { addVideo(pv) }, contentAlignment = Alignment.Center) {
                                Text(if (adding) "Adding..." else "Add video to my feed", color = Color.White, fontWeight = FontWeight.Bold)
                            }
                            Box(Modifier.padding(top = 8.dp).fillMaxWidth().height(44.dp).clip(RoundedCornerShape(14.dp)).background(if (mode == "attach") Brush.horizontalGradient(listOf(Color(0x26FFFFFF), Color(0x26FFFFFF))) else Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan))).clickable { pick(pv) }, contentAlignment = Alignment.Center) {
                                Text(if (mode == "attach") "Use as song on a post" else "Use this song", color = Color.White, fontWeight = FontWeight.Bold)
                            }
                        }
                        OutlinedTextField(
                            q, { q = it.take(100) }, placeholder = { Text("Song or artist") }, singleLine = true, shape = RoundedCornerShape(16.dp),
                            leadingIcon = { MIcon(Icons.Outlined.Search, contentDescription = null, tint = Muted) },
                            modifier = Modifier.fillMaxWidth().padding(top = 12.dp),
                            colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = Purple, unfocusedBorderColor = Color(0x33FFFFFF), cursorColor = Cyan)
                        )
                        if (loading) LinearProgressIndicator(color = Purple, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
                        LazyColumn(Modifier.fillMaxSize().padding(top = 8.dp)) { itemsIndexed(results, key = { _, s -> s.id }) { i, s -> ResultRow(s, i, preview?.id == s.id) { preview = s } } }
                    } else Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        if (done) Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(Modifier.size(84.dp).graphicsLayer { scaleX = pop.value; scaleY = pop.value }.clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))), contentAlignment = Alignment.Center) {
                                MIcon(Icons.Rounded.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(44.dp))
                            }
                            Text(doneMsg, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 12.dp))
                        } else {
                            val list = posts
                            if (list == null) CircularProgressIndicator(color = Purple)
                            else if (list.isEmpty()) Text("You have no posts yet. Create a post and use Add song.", color = Muted, fontSize = 14.sp)
                            else LazyColumn(Modifier.fillMaxSize().padding(top = 10.dp)) {
                                itemsIndexed(list, key = { _, p -> p.id }) { i, p ->
                                    val pa = remember(p.id) { Animatable(0f) }
                                    LaunchedEffect(p.id) { delay(i * 50L); pa.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 280f)) }
                                    Row(
                                        Modifier.padding(vertical = 4.dp).fillMaxWidth().graphicsLayer { alpha = pa.value.coerceIn(0f, 1f); translationX = (1f - pa.value) * 40.dp.toPx() }
                                            .clip(RoundedCornerShape(14.dp)).background(Color(0x12FFFFFF)).clickable { attach(p) }.padding(12.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(if (p.isVideo) "Reel" else if (p.isImage) "Photo" else "Post", color = Cyan, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.width(52.dp))
                                        Text(p.text.ifEmpty { "No caption" }, color = Color.White, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                                        if (p.songId.isNotEmpty()) MIcon(Icons.Rounded.MusicNote, contentDescription = null, tint = Muted, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                        }
                    }
                }
                Text("Songs play through YouTube's official player.", color = Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 8.dp))
            }
        }
    }
}

@Composable
fun SongAutoPlayer(postId: String, songId: String) {
    if (SongSrc.get(postId) == "au") { SongAudioAuto(postId, songId); return }
    val c = SongClip.get(postId)
    val paused = SongCtl.paused.value
    val life = androidx.compose.ui.platform.LocalLifecycleOwner.current
    Box(Modifier.padding(top = 8.dp).size(84.dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(2.dp).clip(RoundedCornerShape(16.dp)).background(Color(0xFF0E1230))) {
        AndroidView(factory = { cx -> SongLive.view(cx) }, modifier = Modifier.fillMaxSize())
    }
    LaunchedEffect(postId, songId) { SongPlayer.now.value = null; SongLive.play(postId, songId, c[0], c[1]); if (SongCtl.paused.value) SongLive.pause() }
    LaunchedEffect(paused) { if (paused) SongLive.pause() else SongLive.resume() }
    DisposableEffect(life, postId) {
        val obs = androidx.lifecycle.LifecycleEventObserver { _, ev ->
            if (ev == androidx.lifecycle.Lifecycle.Event.ON_PAUSE) SongLive.pause()
            else if (ev == androidx.lifecycle.Lifecycle.Event.ON_RESUME && !SongCtl.paused.value) SongLive.resume()
        }
        life.lifecycle.addObserver(obs)
        onDispose { life.lifecycle.removeObserver(obs); SongLive.stop(postId) }
    }
}

object SongLive {
    private var web: WebView? = null
    private var key: String? = null
    private var owner: String? = null
    private var paused = false
    private var st = 0
    private var en = 0
    private const val KEEP = "(function(){var v=document.querySelector('video');if(!v)return;v.muted=false;if(window.__e>window.__s&&v.currentTime>=window.__e-0.3){v.currentTime=window.__s;}if(window.__p){if(!v.paused)v.pause();}else if(v.paused){v.play().catch(function(){});}})();"
    private fun js(x: String) { web?.evaluateJavascript(x, null) }
    private fun vars(): String = "window.__p=" + paused + ";window.__s=" + st + ";window.__e=" + en + ";"
    private fun setup(c: android.content.Context): WebView = (object : WebView(c) { override fun dispatchTouchEvent(ev: android.view.MotionEvent?): Boolean = false }).apply {
        settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
        settings.userAgentString = settings.userAgentString.replace("; wv", "")
        setBackgroundColor(android.graphics.Color.TRANSPARENT); webChromeClient = WebChromeClient()
        webViewClient = object : android.webkit.WebViewClient() {
            override fun onPageFinished(v: WebView, u: String) {
                v.evaluateJavascript(vars() + "clearInterval(window.__t);window.__t=setInterval(function(){" + KEEP + "},300);" +
                    "var s=document.createElement('style');s.textContent='html,body,#player,.html5-video-player,.html5-video-container{background:#0E1230!important}';document.head.appendChild(s);", null)
            }
        }
    }
    fun view(c: android.content.Context): WebView { val w = web ?: setup(c).also { web = it }; (w.parent as? android.view.ViewGroup)?.removeView(w); return w }
    fun play(post: String, id: String, s: Int, e: Int) {
        owner = post; paused = false; st = s; en = e
        val k = id + ":" + s + ":" + e
        if (key == k) { js(vars() + KEEP); return }
        key = k
        web?.loadUrl("https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&playsinline=1&controls=0&rel=0&modestbranding=1&start=" + s + (if (e > s) "" else "&loop=1&playlist=" + id) + "&origin=https://milanlife.in", mapOf("Referer" to "https://milanlife.in/"))
    }
    fun pause() { paused = true; js(vars() + KEEP) }
    fun resume() { paused = false; js(vars() + KEEP) }
    fun stop(post: String) { if (owner == post) { owner = null; key = null; web?.loadUrl("about:blank") } }
}

@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
fun SongTopStrip(title: String, artist: String, modifier: Modifier) {
    val paused = SongCtl.paused.value
    Row(modifier.clip(RoundedCornerShape(50)).background(Color(0x66000000)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(50)).clickable { SongCtl.paused.value = !paused }.padding(start = 4.dp, end = 10.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(24.dp).clip(CircleShape).background(Color(0x33FFFFFF)), contentAlignment = Alignment.Center) {
            MIcon(if (paused) Icons.Rounded.PlayArrow else Icons.Rounded.Pause, contentDescription = if (paused) "Play song" else "Pause song", tint = Color.White, modifier = Modifier.size(15.dp))
        }
        Text(title + (if (artist.isNotEmpty()) " \u00b7 " + artist else ""), color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.padding(start = 6.dp).widthIn(max = 220.dp).basicMarquee())
    }
}

object SongAudio {
    private var p: androidx.media3.exoplayer.ExoPlayer? = null
    private var owner: String? = null
    private var key: String? = null
    fun url(id: String): String = "https://api.audius.co/v1/tracks/" + id + "/stream?app_name=MILAN"
    private fun pl(c: android.content.Context): androidx.media3.exoplayer.ExoPlayer = p ?: androidx.media3.exoplayer.ExoPlayer.Builder(c.applicationContext).build().also { it.repeatMode = androidx.media3.common.Player.REPEAT_MODE_ONE; p = it }
    fun play(c: android.content.Context, post: String, id: String, s: Int, e: Int) {
        val x = pl(c); owner = post
        val k = id + ":" + s + ":" + e
        if (key != k) {
            key = k
            val cb = androidx.media3.common.MediaItem.ClippingConfiguration.Builder().setStartPositionMs(s * 1000L)
            if (e > s) cb.setEndPositionMs(e * 1000L)
            x.setMediaItem(androidx.media3.common.MediaItem.Builder().setUri(url(id)).setClippingConfiguration(cb.build()).build())
            x.prepare()
        }
        x.playWhenReady = true
    }
    fun pause() { p?.playWhenReady = false }
    fun resume() { if (owner != null) p?.playWhenReady = true }
    fun isOwner(post: String): Boolean = owner == post && p?.playWhenReady == true
    fun stop(post: String) { if (owner == post) { owner = null; key = null; p?.stop(); p?.clearMediaItems() } }
}

@Composable
fun SongAudioAuto(postId: String, songId: String) {
    val ctx = LocalContext.current
    val c = SongClip.get(postId)
    val paused = SongCtl.paused.value
    val life = androidx.compose.ui.platform.LocalLifecycleOwner.current
    LaunchedEffect(postId, songId) { SongPlayer.now.value = null; SongAudio.play(ctx, postId, songId, c[0], c[1]); if (SongCtl.paused.value) SongAudio.pause() }
    LaunchedEffect(paused) { if (paused) SongAudio.pause() else SongAudio.resume() }
    DisposableEffect(life, postId) {
        val obs = androidx.lifecycle.LifecycleEventObserver { _, ev ->
            if (ev == androidx.lifecycle.Lifecycle.Event.ON_PAUSE) SongAudio.pause()
            else if (ev == androidx.lifecycle.Lifecycle.Event.ON_RESUME && !SongCtl.paused.value) SongAudio.resume()
        }
        life.lifecycle.addObserver(obs)
        onDispose { life.lifecycle.removeObserver(obs); SongAudio.stop(postId) }
    }
}

@Composable
fun AuPreview(s: YtSong) {
    val ctx = LocalContext.current
    LaunchedEffect(s.id) { SongAudio.play(ctx, "sheet", s.id, 0, 0) }
    DisposableEffect(s.id) { onDispose { SongAudio.stop("sheet") } }
    Row(Modifier.padding(top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0x22FFFFFF)).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
        SongDisc(40.dp)
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(s.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("Playing preview", color = Color(0xFF22D3EE), fontSize = 12.sp)
        }
        EqBars()
    }
}

@Composable
fun AuClipPreview(id: String, s: Int, e: Int) {
    val ctx = LocalContext.current
    LaunchedEffect(id, s, e) { SongAudio.play(ctx, "editor", id, s, e) }
    DisposableEffect(id) { onDispose { SongAudio.stop("editor") } }
    Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        EqBars()
        Text("Playing your part of the song", color = Color(0xFF22D3EE), fontSize = 12.sp, modifier = Modifier.padding(start = 8.dp))
    }
}

@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
fun SongHeaderLine(postId: String, songId: String, title: String, artist: String, photoSong: Boolean) {
    val ctx = LocalContext.current
    if (!photoSong) DisposableEffect(postId) { onDispose { SongAudio.stop(postId) } }
    val paused = SongCtl.paused.value
    Row(Modifier.padding(top = 2.dp).clickable {
        if (photoSong) SongCtl.paused.value = !paused
        else {
            val c = SongClip.get(postId)
            if (SongSrc.get(postId) == "au") { if (SongAudio.isOwner(postId)) SongAudio.pause() else SongAudio.play(ctx, postId, songId, c[0], c[1]) }
            else SongPlayer.now.value = YtSong(songId, title, artist, start = c[0], end = c[1])
        }
    }, verticalAlignment = Alignment.CenterVertically) {
        MIcon(if (!photoSong) Icons.Rounded.MusicNote else if (paused) Icons.Rounded.PlayArrow else Icons.Rounded.Pause, contentDescription = "Song", tint = Color.White, modifier = Modifier.size(14.dp))
        Text(title + (if (artist.isNotEmpty()) " \u00b7 " + artist else ""), color = Color.White, fontSize = 12.sp, maxLines = 1,
            style = androidx.compose.ui.text.TextStyle(shadow = androidx.compose.ui.graphics.Shadow(color = Color(0x99000000), blurRadius = 8f)),
            modifier = Modifier.padding(start = 5.dp).widthIn(max = 230.dp).basicMarquee())
    }
}
