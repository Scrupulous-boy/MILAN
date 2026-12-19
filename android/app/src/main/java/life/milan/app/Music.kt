package life.milan.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.webkit.WebChromeClient
import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/* MILAN-MUSIC: drawer screen - YouTube (Bollywood, Hollywood, everything) + Audius; Audius keeps playing in the background */
data class MTrack(val id: String, val title: String, val artist: String, val art: String, val duration: Int, val genre: String, val src: String = "audius")

object MusicNav { val open = mutableStateOf(false) }

object MusicPlayer {
    private var p: ExoPlayer? = null
    val now = mutableStateOf<MTrack?>(null)
    val playing = mutableStateOf(false)
    val buffering = mutableStateOf(false)
    val error = mutableStateOf("")
    val pos = mutableLongStateOf(0L)
    val dur = mutableLongStateOf(0L)
    private var queue: List<MTrack> = emptyList()
    private val tried = HashSet<String>()
    private var errs = 0

    fun exo(c: Context): ExoPlayer {
        p?.let { return it }
        val x = ExoPlayer.Builder(c.applicationContext).setWakeMode(C.WAKE_MODE_NETWORK).build()
        x.setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
        x.setHandleAudioBecomingNoisy(true)
        x.repeatMode = Player.REPEAT_MODE_ALL
        x.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) { if (now.value?.src != "youtube") playing.value = isPlaying }
            override fun onPlaybackStateChanged(state: Int) {
                buffering.value = state == Player.STATE_BUFFERING
                if (state == Player.STATE_READY) { errs = 0; if (x.duration > 0) dur.longValue = x.duration }
            }
            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                val id = mediaItem?.mediaId ?: return
                val t = queue.firstOrNull { it.id == id } ?: return
                if (now.value?.src == "youtube") return
                now.value = t; error.value = ""; pos.longValue = 0L; dur.longValue = t.duration * 1000L
            }
            override fun onPlayerError(e: PlaybackException) {
                val item = x.currentMediaItem ?: return
                val i = x.currentMediaItemIndex
                if (tried.add(item.mediaId)) { x.replaceMediaItem(i, item.buildUpon().setUri(Api.musicAudioUrl(item.mediaId)).build()); x.prepare(); x.play(); return }
                errs++
                if (errs <= 3 && x.mediaItemCount > 1) { error.value = "That song could not be played, moving to the next one."; x.seekToNextMediaItem(); x.prepare(); x.play() }
                else { error.value = "This song could not be played. Try another one."; playing.value = false }
            }
        })
        p = x
        return x
    }

    private fun item(t: MTrack): MediaItem = MediaItem.Builder().setMediaId(t.id).setUri(Api.musicStreamUrl(t.id))
        .setMediaMetadata(MediaMetadata.Builder().setTitle(t.title.trim()).setArtist(t.artist).setArtworkUri(if (t.art.isNotEmpty()) Uri.parse(t.art) else null).build()).build()

    fun play(c: Context, list: List<MTrack>, t: MTrack) {
        SongPlayer.now.value = null
        error.value = ""
        if (t.src == "youtube") { p?.pause(); now.value = t; playing.value = true; pos.longValue = 0L; dur.longValue = 0L; return }
        val q = list.filter { it.src != "youtube" }
        val i = q.indexOfFirst { it.id == t.id }.coerceAtLeast(0)
        queue = q; tried.clear(); errs = 0
        now.value = t; pos.longValue = 0L; dur.longValue = t.duration * 1000L
        val x = exo(c)
        x.setMediaItems(q.map { item(it) }, i, 0L)
        x.prepare(); x.play()
        runCatching { c.startService(Intent(c, MusicService::class.java)) }
    }
    fun toggle() {
        if (now.value?.src == "youtube") return
        val x = p ?: return
        if (x.isPlaying) x.pause() else { if (x.playbackState == Player.STATE_IDLE) x.prepare(); x.play() }
    }
    fun step(c: Context, list: List<MTrack>, dir: Int) {
        val cur = now.value ?: return
        val x = p
        if (cur.src != "youtube" && x != null && queue.isNotEmpty()) {
            if (dir > 0) x.seekToNextMediaItem() else if (x.currentPosition > 3000) x.seekTo(0) else x.seekToPreviousMediaItem()
            x.play(); return
        }
        if (list.isEmpty()) return
        val i = list.indexOfFirst { it.id == cur.id && it.src == cur.src }
        val n = ((if (i < 0) 0 else i + dir) % list.size + list.size) % list.size
        play(c, list, list[n])
    }
    fun stopYt() { if (now.value?.src == "youtube") { now.value = null; playing.value = false } }
    fun pause() { p?.pause() }
    fun seek(f: Float) { val x = p ?: return; val d = x.duration; if (d > 0) x.seekTo((d * f).toLong()) }
    fun tick() { val x = p ?: return; if (now.value?.src == "youtube") return; pos.longValue = x.currentPosition; if (x.duration > 0) dur.longValue = x.duration }
}

private val MAccent = Color(0xFFA78BFA)
private val MDim = Color(0x99FFFFFF)
private val MYt = Color(0xFFFF4D6D)
private val YT_QUERIES = mapOf("All" to "trending songs", "Bollywood" to "latest bollywood songs", "Hollywood" to "top english songs", "Punjabi" to "latest punjabi songs")

private fun fmt(ms: Long): String { val s = (ms / 1000).coerceAtLeast(0); return "%d:%02d".format(s / 60, s % 60) }
private fun mix(y: List<MTrack>, a: List<MTrack>): List<MTrack> {
    val out = ArrayList<MTrack>()
    for (i in 0 until maxOf(y.size, a.size)) { if (i < y.size) out.add(y[i]); if (i < a.size) out.add(a[i]) }
    return out
}
private fun same(a: MTrack?, b: MTrack): Boolean = a != null && a.id == b.id && a.src == b.src

@Composable
fun MilanMusicScreen(onClose: () -> Unit) {
    BackHandler { onClose() }
    val ctx = LocalContext.current
    val genres = listOf("All", "Bollywood", "Hollywood", "Punjabi", "Electronic", "Hip-Hop/Rap", "Pop", "Lo-Fi", "R&B/Soul", "Devotional")
    var genre by remember { mutableStateOf("All") }
    var q by remember { mutableStateOf("") }
    var searching by remember { mutableStateOf("") }
    var list by remember { mutableStateOf<List<MTrack>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var err by remember { mutableStateOf("") }
    var srcF by remember { mutableStateOf("All") }
    LaunchedEffect(q) {
        val t = q.trim()
        if (t.isEmpty()) { searching = ""; return@LaunchedEffect }
        delay(500)
        if (t.length >= 2) searching = t
    }
    LaunchedEffect(genre, searching) {
        loading = true
        val res = withContext(Dispatchers.IO) {
            if (searching.length >= 2) {
                val y = async { runCatching { Api.musicYt(searching) }.getOrDefault(emptyList()) }
                val a = async { runCatching { Api.musicSearch(searching) }.getOrDefault(emptyList()) }
                mix(y.await(), a.await())
            } else if (genre == "All") {
                val y = async { runCatching { Api.musicYt(YT_QUERIES.getValue("All")) }.getOrDefault(emptyList()) }
                val a = async { runCatching { Api.musicTrending("") }.getOrDefault(emptyList()) }
                mix(y.await(), a.await())
            } else if (YT_QUERIES.containsKey(genre)) {
                runCatching { Api.musicYt(YT_QUERIES.getValue(genre)) }.getOrDefault(emptyList())
            } else runCatching { Api.musicTrending(genre) }.getOrDefault(emptyList())
        }
        list = res.distinctBy { it.src + ":" + it.id }
        err = if (list.isEmpty()) "No songs found right now. Check your internet and try again." else ""
        loading = false
    }
    LaunchedEffect(Unit) { while (true) { MusicPlayer.tick(); delay(500) } }
    DisposableEffect(Unit) { onDispose { MusicPlayer.stopYt() } }
    val shown = when (srcF) { "YouTube" -> list.filter { it.src == "youtube" }; "Audius" -> list.filter { it.src != "youtube" }; else -> list }
    val both = list.any { it.src == "youtube" } && list.any { it.src != "youtube" }

    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF151036), Color(0xFF0B0D1A), Color(0xFF07080F)))).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("MILAN Music", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                Text("YouTube + Audius", color = MAccent, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(end = 12.dp))
            }
            Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0x1AFFFFFF)).border(1.dp, Color(0x33A78BFA), RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Search, contentDescription = null, tint = MDim, modifier = Modifier.size(20.dp))
                Box(Modifier.weight(1f).padding(horizontal = 8.dp)) {
                    if (q.isEmpty()) Text("Search any song, Bollywood or Hollywood", color = Color(0x66FFFFFF), fontSize = 15.sp)
                    BasicTextField(value = q, onValueChange = { q = it }, singleLine = true, textStyle = TextStyle(color = Color.White, fontSize = 15.sp), cursorBrush = SolidColor(MAccent),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { searching = q.trim() }), modifier = Modifier.fillMaxWidth())
                }
                if (q.isNotEmpty()) Icon(Icons.Rounded.Close, contentDescription = "Clear", tint = MDim, modifier = Modifier.size(20.dp).clip(CircleShape).clickable { q = ""; searching = "" })
            }
            Text("YouTube songs play while MILAN is open. Audius songs keep playing even when the app is closed.", color = Color(0x77FFFFFF), fontSize = 11.sp, modifier = Modifier.padding(horizontal = 20.dp, vertical = 2.dp))
            if (searching.isEmpty()) LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 8.dp)) {
                items(genres) { g ->
                    val on = g == genre
                    Text(g, color = if (on) Color.White else Color(0xCCFFFFFF), fontSize = 13.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal,
                        modifier = Modifier.clip(RoundedCornerShape(20.dp)).background(if (on) Color(0xFF7C3AED) else Color(0x1AFFFFFF)).clickable { genre = g }.padding(horizontal = 14.dp, vertical = 7.dp))
                }
            }
            if (both) Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("All", "YouTube", "Audius").forEach { s ->
                    val on = s == srcF
                    Text(s, color = if (s == "YouTube") MYt else if (s == "Audius") MAccent else Color.White, fontSize = 12.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal,
                        modifier = Modifier.clip(RoundedCornerShape(20.dp)).background(if (on) Color(0x33FFFFFF) else Color.Transparent).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(20.dp)).clickable { srcF = s }.padding(horizontal = 12.dp, vertical = 5.dp))
                }
            }
            Text(if (searching.isNotEmpty()) "Results for \"" + searching + "\"" else if (genre == "All") "Trending now" else genre, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 16.dp, top = 6.dp, bottom = 6.dp))
            Box(Modifier.weight(1f).fillMaxWidth()) {
                when {
                    loading -> CircularProgressIndicator(color = MAccent, modifier = Modifier.align(Alignment.Center))
                    shown.isEmpty() -> Text(if (err.isNotEmpty()) err else "No songs here.", color = MDim, fontSize = 14.sp, modifier = Modifier.align(Alignment.Center).padding(24.dp))
                    else -> LazyColumn(contentPadding = PaddingValues(bottom = 12.dp)) {
                        items(shown, key = { it.src + ":" + it.id }) { t ->
                            val cur = same(MusicPlayer.now.value, t)
                            TrackRow(t, cur, cur && MusicPlayer.playing.value) {
                                if (cur) { if (t.src != "youtube") MusicPlayer.toggle() } else { MusicPlayer.play(ctx, shown, t) }
                            }
                        }
                    }
                }
            }
            MusicPlayer.now.value?.let { NowBar(it, shown) }
        }
    }
}

@Composable
private fun TrackRow(t: MTrack, current: Boolean, playing: Boolean, onClick: () -> Unit) {
    val yt = t.src == "youtube"
    Row(Modifier.fillMaxWidth().background(if (current) Color(0x1FA78BFA) else Color.Transparent).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        AsyncImage(model = t.art, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(50.dp).clip(RoundedCornerShape(10.dp)).background(Color(0x22FFFFFF)))
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            Text(t.title.trim(), color = if (current) Color(0xFFC4B5FD) else Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (yt) "YouTube" else "Audius", color = if (yt) MYt else MAccent, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(6.dp)).background(Color(0x14FFFFFF)).padding(horizontal = 6.dp, vertical = 1.dp))
                Text(t.artist, color = MDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 6.dp))
            }
        }
        if (t.duration > 0) Text(fmt(t.duration * 1000L), color = Color(0x77FFFFFF), fontSize = 12.sp)
        Icon(if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = null, tint = Color.White, modifier = Modifier.padding(start = 10.dp).size(24.dp))
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun MusicYt(id: String, modifier: Modifier) {
    val owner = LocalLifecycleOwner.current
    var web by remember { mutableStateOf<WebView?>(null) }
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e ->
            val w = web
            if (w != null && e == Lifecycle.Event.ON_STOP) w.loadUrl("about:blank")
            if (w != null && e == Lifecycle.Event.ON_START && w.tag == id) w.loadUrl(Api.musicYtEmbed(id))
        }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    AndroidView(
        factory = { c -> WebView(c).apply {
            settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
            setBackgroundColor(android.graphics.Color.BLACK); webChromeClient = WebChromeClient(); tag = id; loadUrl(Api.musicYtEmbed(id)); web = this
        } },
        update = { w -> if (w.tag != id) { w.tag = id; w.loadUrl(Api.musicYtEmbed(id)) } },
        onRelease = { w -> w.stopLoading(); w.loadUrl("about:blank"); w.destroy() },
        modifier = modifier
    )
}

@Composable
private fun NowBar(t: MTrack, list: List<MTrack>) {
    val ctx = LocalContext.current
    val yt = t.src == "youtube"
    val d = MusicPlayer.dur.longValue
    val p = MusicPlayer.pos.longValue
    val e = MusicPlayer.error.value
    Column(Modifier.fillMaxWidth().navigationBarsPadding().padding(12.dp).clip(RoundedCornerShape(20.dp)).background(Color(0xF01A1440)).border(1.dp, if (yt) Color(0x55FF4D6D) else Color(0x44A78BFA), RoundedCornerShape(20.dp)).padding(horizontal = 12.dp, vertical = 10.dp)) {
        if (yt) MusicYt(t.id, Modifier.fillMaxWidth().height(200.dp).clip(RoundedCornerShape(14.dp)).background(Color.Black))
        Row(Modifier.padding(top = if (yt) 8.dp else 0.dp), verticalAlignment = Alignment.CenterVertically) {
            if (!yt) AsyncImage(model = t.art, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(52.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x22FFFFFF)))
            Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                Text(t.title.trim(), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(if (e.isNotEmpty() && !yt) e else t.artist + (if (yt) " \u00B7 YouTube" else " \u00B7 Audius"), color = if (e.isNotEmpty() && !yt) Color(0xFFFF8FA3) else MDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            IconButton(onClick = { MusicPlayer.step(ctx, list, -1) }) { Icon(Icons.Rounded.SkipPrevious, contentDescription = "Previous", tint = Color.White) }
            if (yt) {
                Box(Modifier.size(46.dp).clip(CircleShape).background(Color.White).clickable { MusicPlayer.stopYt() }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.Close, contentDescription = "Stop", tint = Color(0xFF0B0D1A))
                }
            } else {
                Box(Modifier.size(46.dp).clip(CircleShape).background(Color.White).clickable { MusicPlayer.toggle() }, contentAlignment = Alignment.Center) {
                    if (MusicPlayer.buffering.value && !MusicPlayer.playing.value) CircularProgressIndicator(color = Color(0xFF7C3AED), strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    else Icon(if (MusicPlayer.playing.value) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = if (MusicPlayer.playing.value) "Pause" else "Play", tint = Color(0xFF0B0D1A))
                }
            }
            IconButton(onClick = { MusicPlayer.step(ctx, list, 1) }) { Icon(Icons.Rounded.SkipNext, contentDescription = "Next", tint = Color.White) }
        }
        if (!yt) {
            Slider(value = if (d > 0) (p.toFloat() / d).coerceIn(0f, 1f) else 0f, onValueChange = { MusicPlayer.seek(it) },
                colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = MAccent, inactiveTrackColor = Color(0x33FFFFFF)), modifier = Modifier.fillMaxWidth().height(28.dp))
            Row(Modifier.fillMaxWidth()) {
                Text(fmt(p), color = MDim, fontSize = 11.sp)
                Spacer(Modifier.weight(1f))
                Text(fmt(d), color = MDim, fontSize = 11.sp)
            }
        }
    }
}
