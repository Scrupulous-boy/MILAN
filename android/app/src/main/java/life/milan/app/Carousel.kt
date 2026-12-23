package life.milan.app

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Collections
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage

/* MILAN-CAROUSEL: a post with up to 10 photos or videos, swiped left and right */

data class SlidePick(val uri: Uri, val mime: String, val size: Long, val name: String)

fun slideInfo(ctx: Context, u: Uri): SlidePick? {
    val m = ctx.contentResolver.getType(u) ?: return null
    if (!m.startsWith("image/") && !m.startsWith("video/")) return null
    var n = "media"; var sz = 0L
    try {
        ctx.contentResolver.query(u, null, null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); val j = c.getColumnIndex(OpenableColumns.SIZE)
                if (i >= 0) n = c.getString(i) ?: n
                if (j >= 0) sz = c.getLong(j)
            }
        }
    } catch (e: Exception) { return null }
    if (sz <= 0L || sz > 500L * 1024 * 1024) return null
    return SlidePick(u, m, sz, n)
}

@Composable
fun SlidePager(p: Post, modifier: Modifier = Modifier, fit: ContentScale = ContentScale.Fit) {
    val slides = remember(p.id, p.carousel) { Api.slides(p) }
    val state = rememberPagerState(pageCount = { slides.size })
    Box(modifier) {
        HorizontalPager(state = state, modifier = Modifier.fillMaxSize()) { k ->
            val s = slides[k]
            if (s.mime.startsWith("video/")) SlideVideo(s.url, k == state.currentPage)
            else AsyncImage(model = s.url, contentDescription = null, contentScale = fit, modifier = Modifier.fillMaxSize())
        }
        if (slides.size > 1) {
            Text("${state.currentPage + 1}/${slides.size}", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.align(Alignment.TopEnd).padding(top = 56.dp, end = 12.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x99000000)).padding(horizontal = 9.dp, vertical = 4.dp))
            Row(Modifier.align(Alignment.BottomCenter).padding(bottom = 86.dp), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                repeat(slides.size) { k ->
                    Box(Modifier.size(if (k == state.currentPage) 7.dp else 6.dp).clip(CircleShape).background(if (k == state.currentPage) Color.White else Color(0x77FFFFFF)))
                }
            }
        }
    }
}

@Composable
private fun SlideVideo(url: String, active: Boolean) {
    val ctx = LocalContext.current
    val player = remember(url) { ExoPlayer.Builder(ctx).build().apply { setMediaItem(MediaItem.fromUri(url)); repeatMode = Player.REPEAT_MODE_ONE; prepare() } }
    LaunchedEffect(active) { player.playWhenReady = active }
    DisposableEffect(url) { onDispose { player.release() } }
    AndroidView(factory = { c -> PlayerView(c).apply { useController = false; resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT; this.player = player } }, modifier = Modifier.fillMaxSize())
}

@Composable
fun CarouselBadge(modifier: Modifier = Modifier) {
    Box(modifier.size(22.dp).clip(CircleShape).background(Color(0x66000000)), contentAlignment = Alignment.Center) {
        MIcon(Icons.Rounded.Collections, contentDescription = "Several photos", tint = Color.White, modifier = Modifier.size(14.dp))
    }
}
