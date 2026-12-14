package life.milan.app

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Slideshow
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Slideshow
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.sin

private val navIcons: List<Pair<ImageVector, ImageVector>> = listOf(
    Icons.Outlined.Home to Icons.Rounded.Home,
    Icons.Outlined.Slideshow to Icons.Rounded.Slideshow,
    Icons.Outlined.ChatBubbleOutline to Icons.Rounded.ChatBubble,
    Icons.Outlined.Search to Icons.Rounded.Search
)

@Composable
fun MilanNavBar(tab: Int, me: Me?, onTab: (Int) -> Unit) {
    val inf = rememberInfiniteTransition(label = "nav")
    val breath by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(2200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "b")
    val spin by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(3600, easing = LinearEasing)), label = "s")
    val pos by animateFloatAsState(tab.toFloat(), spring(dampingRatio = 0.68f, stiffness = 320f), label = "pos")
    Box(
        Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp).height(62.dp)
            .clip(RoundedCornerShape(24.dp))
            .background(Brush.verticalGradient(listOf(Color(0xF0151A33), Color(0xF00B0E1E))))
            .border(1.dp, Brush.horizontalGradient(listOf(Color(0x557C3AED), Color(0x22FFFFFF), Color(0x5506B6D4))), RoundedCornerShape(24.dp))
            .drawBehind {
                val slot = size.width / 5f; val cx = slot * (pos + 0.5f); val cy = size.height / 2f
                val pw = slot * 0.72f; val ph = size.height * 0.68f; val r = slot * 0.9f
                drawCircle(Brush.radialGradient(listOf(Purple.copy(alpha = 0.22f + 0.14f * breath), Color.Transparent), center = Offset(cx, cy), radius = r), radius = r, center = Offset(cx, cy))
                drawRoundRect(Brush.linearGradient(listOf(Color(0x557C3AED), Color(0x4406B6D4)), start = Offset(cx - pw / 2, 0f), end = Offset(cx + pw / 2, size.height)), topLeft = Offset(cx - pw / 2, (size.height - ph) / 2f), size = Size(pw, ph), cornerRadius = CornerRadius(ph / 2f))
                val dw = 18.dp.toPx()
                drawRoundRect(Brush.horizontalGradient(listOf(Purple, Cyan), startX = cx - dw / 2, endX = cx + dw / 2), topLeft = Offset(cx - dw / 2, size.height - 5.dp.toPx()), size = Size(dw, 3.dp.toPx()), cornerRadius = CornerRadius(2.dp.toPx()))
            }
    ) {
        Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            for (i in 0..3) NavIcon(i, tab == i, navIcons[i], Modifier.weight(1f)) { onTab(i) }
            NavAvatar(tab == 4, me, spin, Modifier.weight(1f)) { onTab(4) }
        }
    }
}

@Composable
private fun NavIcon(i: Int, selected: Boolean, icons: Pair<ImageVector, ImageVector>, modifier: Modifier, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val kick = remember { Animatable(1f) }
    LaunchedEffect(selected) { if (selected) { kick.snapTo(0f); kick.animateTo(1f, tween(640, easing = FastOutSlowInEasing)) } }
    val sc by animateFloatAsState(if (pressed) 0.82f else if (selected) 1.12f else 1f, spring(dampingRatio = 0.42f, stiffness = 420f), label = "sc")
    val tint by animateColorAsState(if (selected) Color.White else Color(0xFF8E94B3), tween(220), label = "t")
    Box(modifier.fillMaxHeight().clickable(interactionSource = src, indication = null) { onClick() }, contentAlignment = Alignment.Center) {
        MIcon(
            if (selected) icons.second else icons.first, contentDescription = null, tint = tint,
            modifier = Modifier.size(25.dp).graphicsLayer {
                val k = kick.value; val wave = sin(k * PI.toFloat())
                scaleX = sc; scaleY = sc
                when (i) {
                    0 -> translationY = -wave * 7.dp.toPx()
                    1 -> rotationZ = if (k < 1f) k * 360f else 0f
                    2 -> rotationZ = sin(k * PI.toFloat() * 4f) * (1f - k) * 20f
                    else -> { rotationZ = (1f - k) * -40f; translationX = -wave * 3.dp.toPx() }
                }
            }.then(
                if (selected) Modifier.graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen).drawWithContent {
                    drawContent(); drawRect(Brush.linearGradient(listOf(Color(0xFFF3E8FF), Color(0xFFA78BFA), Cyan)), blendMode = BlendMode.SrcAtop)
                } else Modifier
            )
        )
    }
}

@Composable
private fun NavAvatar(selected: Boolean, me: Me?, spin: Float, modifier: Modifier, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.85f else if (selected) 1.1f else 1f, spring(dampingRatio = 0.42f, stiffness = 420f), label = "as")
    Box(modifier.fillMaxHeight().clickable(interactionSource = src, indication = null) { onClick() }, contentAlignment = Alignment.Center) {
        Box(
            Modifier.size(32.dp).graphicsLayer { scaleX = sc; scaleY = sc }.drawBehind {
                if (selected) rotate(spin) { drawCircle(Brush.sweepGradient(listOf(Purple, Cyan, Color(0xFFF472B6), Purple)), radius = size.minDimension / 2f, style = Stroke(2.dp.toPx())) }
                else drawCircle(Color(0x55FFFFFF), radius = size.minDimension / 2f, style = Stroke(1.dp.toPx()))
            }.padding(3.dp),
            contentAlignment = Alignment.Center
        ) { Avatar(me?.did, me?.name ?: "", 26.dp) }
    }
}
