package life.milan.app

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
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
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/* MILAN-MUSIC: drawer screen for Audius music - trending, genres, search, player */
data class MTrack(val id: String, val title: String, val artist: String, val art: String, val duration: Int, val genre: String)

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
    private var idx = 0
    private var triedAudio = false

    private fun player(c: Context): ExoPlayer {
        p?.let { return it }
        val ctx = c.applicationContext
        val x = ExoPlayer.Builder(ctx).build()
        x.setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
        x.setHandleAudioBecomingNoisy(true)
        x.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) { playing.value = isPlaying }
            override fun onPlaybackStateChanged(state: Int) {
                buffering.value = state == Player.STATE_BUFFERING
                if (state == Player.STATE_READY && x.duration > 0) dur.longValue = x.duration
                if (state == Player.STATE_ENDED) next(ctx)
            }
            override fun onPlayerError(e: PlaybackException) {
                val t = now.value ?: return
                if (!triedAudio) { triedAudio = true; x.setMediaItem(MediaItem.fromUri(Api.musicAudioUrl(t.id))); x.prepare(); x.play() }
                else { error.value = "This song could not be played. Try another one."; playing.value = false }
            }
        })
        p = x
        return x
    }

    fun play(c: Context, list: List<MTrack>, i: Int) {
        if (list.isEmpty()) return
        queue = list; idx = i.coerceIn(0, list.size - 1)
        val t = queue[idx]
        SongPlayer.now.value = null
        error.value = ""; triedAudio = false; pos.longValue = 0L; dur.longValue = t.duration * 1000L
        now.value = t
        val x = player(c)
        x.setMediaItem(MediaItem.fromUri(Api.musicStreamUrl(t.id)))
        x.prepare(); x.play()
    }
    fun toggle(c: Context) {
        val x = p ?: return
        if (x.isPlaying) { x.pause(); return }
        if (x.playbackState == Player.STATE_IDLE || x.playbackState == Player.STATE_ENDED) { if (now.value != null) play(c, queue, idx) } else x.play()
    }
    fun next(c: Context) { if (queue.isNotEmpty()) play(c, queue, (idx + 1) % queue.size) }
    fun prev(c: Context) {
        val x = p
        if (x != null && x.currentPosition > 3000) { x.seekTo(0); return }
        if (queue.isNotEmpty()) play(c, queue, (idx - 1 + queue.size) % queue.size)
    }
    fun pause() { p?.pause() }
    fun seek(f: Float) { val x = p ?: return; val d = x.duration; if (d > 0) x.seekTo((d * f).toLong()) }
    fun tick() { val x = p ?: return; pos.longValue = x.currentPosition; if (x.duration > 0) dur.longValue = x.duration }
}

private val MAccent = Color(0xFFA78BFA)
private val MDim = Color(0x99FFFFFF)

private fun fmt(ms: Long): String { val s = (ms / 1000).coerceAtLeast(0); return "%d:%02d".format(s / 60, s % 60) }

@Composable
fun MilanMusicScreen(onClose: () -> Unit) {
    BackHandler { onClose() }
    val ctx = LocalContext.current
    val genres = listOf("All", "Electronic", "Hip-Hop/Rap", "Pop", "Lo-Fi", "R&B/Soul", "Rock", "Ambient", "Devotional", "Latin")
    var genre by remember { mutableStateOf("All") }
    var q by remember { mutableStateOf("") }
    var searching by remember { mutableStateOf("") }
    var list by remember { mutableStateOf<List<MTrack>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var err by remember { mutableStateOf("") }
    LaunchedEffect(q) {
        val t = q.trim()
        if (t.isEmpty()) { searching = ""; return@LaunchedEffect }
        delay(450)
        if (t.length >= 2) searching = t
    }
    LaunchedEffect(genre, searching) {
        loading = true; err = ""
        val r = runCatching { withContext(Dispatchers.IO) { if (searching.length >= 2) Api.musicSearch(searching) else Api.musicTrending(if (genre == "All") "" else genre) } }
        list = r.getOrDefault(emptyList()).distinctBy { it.id }
        err = if (r.isFailure) "Music is not reachable right now. Please try again." else if (list.isEmpty()) "No songs found." else ""
        loading = false
    }
    LaunchedEffect(Unit) { while (true) { MusicPlayer.tick(); delay(500) } }

    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF151036), Color(0xFF0B0D1A), Color(0xFF07080F)))).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("MILAN Music", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                Text("Powered by Audius", color = MAccent, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(end = 12.dp))
            }
            Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0x1AFFFFFF)).border(1.dp, Color(0x33A78BFA), RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Search, contentDescription = null, tint = MDim, modifier = Modifier.size(20.dp))
                Box(Modifier.weight(1f).padding(horizontal = 8.dp)) {
                    if (q.isEmpty()) Text("Search songs or artists", color = Color(0x66FFFFFF), fontSize = 15.sp)
                    BasicTextField(value = q, onValueChange = { q = it }, singleLine = true, textStyle = TextStyle(color = Color.White, fontSize = 15.sp), cursorBrush = SolidColor(MAccent),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { searching = q.trim() }), modifier = Modifier.fillMaxWidth())
                }
                if (q.isNotEmpty()) Icon(Icons.Rounded.Close, contentDescription = "Clear", tint = MDim, modifier = Modifier.size(20.dp).clip(CircleShape).clickable { q = ""; searching = "" })
            }
            if (searching.isEmpty()) LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 8.dp)) {
                items(genres) { g ->
                    val on = g == genre
                    Text(g, color = if (on) Color.White else Color(0xCCFFFFFF), fontSize = 13.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal,
                        modifier = Modifier.clip(RoundedCornerShape(20.dp)).background(if (on) Color(0xFF7C3AED) else Color(0x1AFFFFFF)).clickable { genre = g }.padding(horizontal = 14.dp, vertical = 7.dp))
                }
            }
            Text(if (searching.isEmpty()) "Trending now" else "Results for \"" + searching + "\"", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 16.dp, top = 6.dp, bottom = 6.dp))
            Box(Modifier.weight(1f).fillMaxWidth()) {
                when {
                    loading -> CircularProgressIndicator(color = MAccent, modifier = Modifier.align(Alignment.Center))
                    err.isNotEmpty() -> Text(err, color = MDim, fontSize = 14.sp, modifier = Modifier.align(Alignment.Center).padding(24.dp))
                    else -> LazyColumn(contentPadding = PaddingValues(bottom = 12.dp)) {
                        itemsIndexed(list, key = { _, t -> t.id }) { i, t ->
                            val cur = MusicPlayer.now.value?.id == t.id
                            TrackRow(t, cur, cur && MusicPlayer.playing.value) { if (cur) MusicPlayer.toggle(ctx) else MusicPlayer.play(ctx, list, i) }
                        }
                    }
                }
            }
            MusicPlayer.now.value?.let { NowBar(it) }
        }
    }
}

@Composable
private fun TrackRow(t: MTrack, current: Boolean, playing: Boolean, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().background(if (current) Color(0x1FA78BFA) else Color.Transparent).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        AsyncImage(model = t.art, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(50.dp).clip(RoundedCornerShape(10.dp)).background(Color(0x22FFFFFF)))
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            Text(t.title.trim(), color = if (current) Color(0xFFC4B5FD) else Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(listOf(t.artist, t.genre).filter { it.isNotBlank() }.joinToString(" \u00B7 "), color = MDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text(fmt(t.duration * 1000L), color = Color(0x77FFFFFF), fontSize = 12.sp)
        Icon(if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = null, tint = Color.White, modifier = Modifier.padding(start = 10.dp).size(24.dp))
    }
}

@Composable
private fun NowBar(t: MTrack) {
    val ctx = LocalContext.current
    val d = MusicPlayer.dur.longValue
    val p = MusicPlayer.pos.longValue
    val e = MusicPlayer.error.value
    Column(Modifier.fillMaxWidth().navigationBarsPadding().padding(12.dp).clip(RoundedCornerShape(20.dp)).background(Color(0xF01A1440)).border(1.dp, Color(0x44A78BFA), RoundedCornerShape(20.dp)).padding(horizontal = 12.dp, vertical = 10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            AsyncImage(model = t.art, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(52.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x22FFFFFF)))
            Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                Text(t.title.trim(), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(if (e.isNotEmpty()) e else t.artist, color = if (e.isNotEmpty()) Color(0xFFFF8FA3) else MDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            IconButton(onClick = { MusicPlayer.prev(ctx) }) { Icon(Icons.Rounded.SkipPrevious, contentDescription = "Previous", tint = Color.White) }
            Box(Modifier.size(46.dp).clip(CircleShape).background(Color.White).clickable { MusicPlayer.toggle(ctx) }, contentAlignment = Alignment.Center) {
                if (MusicPlayer.buffering.value && !MusicPlayer.playing.value) CircularProgressIndicator(color = Color(0xFF7C3AED), strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                else Icon(if (MusicPlayer.playing.value) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = if (MusicPlayer.playing.value) "Pause" else "Play", tint = Color(0xFF0B0D1A))
            }
            IconButton(onClick = { MusicPlayer.next(ctx) }) { Icon(Icons.Rounded.SkipNext, contentDescription = "Next", tint = Color.White) }
        }
        Slider(value = if (d > 0) (p.toFloat() / d).coerceIn(0f, 1f) else 0f, onValueChange = { MusicPlayer.seek(it) },
            colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = MAccent, inactiveTrackColor = Color(0x33FFFFFF)), modifier = Modifier.fillMaxWidth().height(28.dp))
        Row(Modifier.fillMaxWidth()) {
            Text(fmt(p), color = MDim, fontSize = 11.sp)
            Spacer(Modifier.weight(1f))
            Text(fmt(d), color = MDim, fontSize = 11.sp)
        }
    }
}
