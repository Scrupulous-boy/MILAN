package life.milan.app

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import kotlinx.coroutines.delay

/* Premium profile grid tile: server thumbnail for public photos and videos, YouTube thumbnail, likes, play badge, entrance and press motion. */
@Composable
fun ProfileTile(p: Post, onClick: () -> Unit) {
    val ctx = LocalContext.current
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val press by animateFloatAsState(if (pressed) 0.94f else 1f, spring(dampingRatio = 0.6f, stiffness = 500f), label = "tp")
    val shown = remember(p.id) { Animatable(0f) }
    LaunchedEffect(p.id) { delay(((p.id.hashCode() and 7) * 35).toLong()); shown.animateTo(1f, tween(420, easing = FastOutSlowInEasing)) }
    val isYt = p.ytId.isNotEmpty()
    Box(
        Modifier.aspectRatio(1f).padding(1.5.dp)
            .graphicsLayer { val v = shown.value; alpha = v; val s = press * (0.9f + 0.1f * v); scaleX = s; scaleY = s }
            .clip(RoundedCornerShape(14.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF2A1F5C), Color(0xFF0E1A33))))
            .clickable(interactionSource = src, indication = null) { onClick() }
    ) {
        when {
            isYt -> AsyncImage(
                model = ImageRequest.Builder(ctx).data("https://i.ytimg.com/vi/${p.ytId}/hqdefault.jpg").crossfade(250).build(),
                contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()
            )
            p.isVideo || p.isImage -> {
                var fallback by remember(p.id) { mutableStateOf(p.accessMode != "public") }
                if (!fallback) AsyncImage(
                    model = ImageRequest.Builder(ctx).data("https://milanlife.in/api/thumb/${p.id}.jpg").crossfade(250).build(),
                    contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize(), onError = { fallback = true }
                ) else if (p.isImage) AsyncImage(
                    model = ImageRequest.Builder(ctx).data(Api.mediaUrl(p)).crossfade(250).build(),
                    contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()
                )
            }
            else -> Text(p.text, color = Color.White, fontSize = 12.sp, lineHeight = 16.sp, maxLines = 6, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(10.dp))
        }
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0.55f to Color.Transparent, 1f to Color(0x99000000))))
        if (p.carousel.isNotEmpty()) CarouselBadge(Modifier.align(Alignment.TopEnd).padding(6.dp)) else if (p.isVideo || isYt) Box(
            Modifier.align(Alignment.TopEnd).padding(6.dp).size(22.dp).clip(CircleShape).background(Color(0x66000000)),
            contentAlignment = Alignment.Center
        ) { MIcon(Icons.Rounded.PlayArrow, contentDescription = "Video", tint = Color.White, modifier = Modifier.size(16.dp)) }
        if (p.likes > 0) Row(Modifier.align(Alignment.BottomStart).padding(7.dp), verticalAlignment = Alignment.CenterVertically) {
            MIcon(Icons.Rounded.Favorite, contentDescription = null, tint = Color.White, modifier = Modifier.size(12.dp))
            Text(compact(p.likes), color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 3.dp))
        }
    }
}
