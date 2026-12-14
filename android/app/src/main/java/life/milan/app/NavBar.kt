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
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.PI
import kotlin.math.sin

private class NavItem(val off: ImageVector, val on: ImageVector, val label: String)
private val navItems = listOf(
    NavItem(Icons.Outlined.Home, Icons.Rounded.Home, "Home"),
    NavItem(Icons.Outlined.Slideshow, Icons.Rounded.Slideshow, "Reels"),
    NavItem(Icons.Outlined.ChatBubbleOutline, Icons.Rounded.ChatBubble, "Chats"),
    NavItem(Icons.Outlined.Search, Icons.Rounded.Search, "Search")
)

@Composable
fun MilanNavBar(tab: Int, me: Me?, onTab: (Int) -> Unit) {
    val haptic = LocalHapticFeedback.current
    val inf = rememberInfiniteTransition(label = "nav")
    val breath by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(2400, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "b")
    val sheen by inf.animateFloat(-0.4f, 1.4f, infiniteRepeatable(tween(3200, delayMillis = 1400, easing = FastOutSlowInEasing)), label = "sh")
    val spin by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(3600, easing = LinearEasing)), label = "s")
    val pos by animateFloatAsState(tab.toFloat(), spring(dampingRatio = 0.7f, stiffness = 300f), label = "pos")
    val shape = RoundedCornerShape(28.dp)
    Box(
        Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 8.dp).height(66.dp)
            .shadow(18.dp, shape, ambientColor = Purple, spotColor = Purple)
            .clip(shape)
            .background(Brush.verticalGradient(listOf(Color(0xF51A1F3D), Color(0xF50A0D1C))))
            .border(1.dp, Brush.horizontalGradient(listOf(Color(0x667C3AED), Color(0x26FFFFFF), Color(0x6606B6D4))), shape)
            .drawBehind {
                drawRect(Brush.verticalGradient(listOf(Color(0x14FFFFFF), Color.Transparent), endY = size.height * 0.45f))
                val slot = size.width / 5f; val cx = slot * (pos + 0.5f); val cy = size.height / 2f
                val pw = slot * 0.82f; val ph = size.height * 0.80f
                drawCircle(Brush.radialGradient(listOf(Purple.copy(alpha = 0.20f + 0.14f * breath), Color.Transparent), center = Offset(cx, cy), radius = slot), radius = slot, center = Offset(cx, cy))
                val tl = Offset(cx - pw / 2, cy - ph / 2); val cr = CornerRadius(ph / 2)
                drawRoundRect(Brush.linearGradient(listOf(Color(0x667C3AED), Color(0x4406B6D4)), start = tl, end = Offset(cx + pw / 2, cy + ph / 2)), topLeft = tl, size = Size(pw, ph), cornerRadius = cr)
                val sx = tl.x + pw * sheen
                drawRoundRect(Brush.horizontalGradient(listOf(Color.Transparent, Color(0x33FFFFFF), Color.Transparent), startX = sx - pw * 0.25f, endX = sx + pw * 0.25f), topLeft = tl, size = Size(pw, ph), cornerRadius = cr)
                drawRoundRect(Color(0x33FFFFFF), topLeft = tl, size = Size(pw, ph), cornerRadius = cr, style = Stroke(1.dp.toPx()))
                val dw = 16.dp.toPx()
                drawRoundRect(Brush.horizontalGradient(listOf(Purple, Cyan), startX = cx - dw / 2, endX = cx + dw / 2), topLeft = Offset(cx - dw / 2, 0f), size = Size(dw, 3.dp.toPx()), cornerRadius = CornerRadius(2.dp.toPx()))
            }
    ) {
        Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            for (i in 0..3) NavIcon(i, tab == i, navItems[i], Modifier.weight(1f)) { if (tab != i) haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onTab(i) }
            NavAvatar(tab == 4, me, spin, Modifier.weight(1f)) { if (tab != 4) haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onTab(4) }
        }
    }
}

@Composable
private fun NavLabel(text: String, lift: Float) {
    Text(text, fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White, maxLines = 1,
        modifier = Modifier.padding(top = 1.dp).graphicsLayer { alpha = lift; val s = 0.7f + 0.3f * lift; scaleX = s; scaleY = s })
}

@Composable
private fun NavIcon(i: Int, selected: Boolean, item: NavItem, modifier: Modifier, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val kick = remember { Animatable(1f) }
    LaunchedEffect(selected) { if (selected) { kick.snapTo(0f); kick.animateTo(1f, tween(700, easing = FastOutSlowInEasing)) } }
    val sc by animateFloatAsState(if (pressed) 0.8f else if (selected) 1.08f else 1f, spring(dampingRatio = 0.4f, stiffness = 420f), label = "sc")
    val lift by animateFloatAsState(if (selected) 1f else 0f, spring(dampingRatio = 0.62f, stiffness = 340f), label = "lift")
    val tint by animateColorAsState(if (selected) Color.White else Color(0xFF8E94B3), tween(240), label = "t")
    Box(modifier.fillMaxHeight().clickable(interactionSource = src, indication = null) { onClick() }, contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.graphicsLayer { translationY = (1f - lift) * 7.dp.toPx() }) {
            Box(Modifier.size(30.dp), contentAlignment = Alignment.Center) {
                MIcon(
                    if (selected) item.on else item.off, contentDescription = item.label, tint = tint,
                    modifier = Modifier.size(23.dp).graphicsLayer {
                        val k = kick.value; val wave = sin(k * PI.toFloat())
                        scaleX = sc; scaleY = sc
                        when (i) {
                            0 -> translationY = -wave * 6.dp.toPx()
                            1 -> rotationY = if (k < 1f) k * 360f else 0f
                            2 -> rotationZ = sin(k * PI.toFloat() * 4f) * (1f - k) * 18f
                            else -> { rotationZ = (1f - k) * -35f; translationX = -wave * 3.dp.toPx() }
                        }
                    }.then(
                        if (selected) Modifier.graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen).drawWithContent {
                            drawContent(); drawRect(Brush.linearGradient(listOf(Color(0xFFF5EEFF), Color(0xFFB79CFF), Cyan)), blendMode = BlendMode.SrcAtop)
                        } else Modifier
                    )
                )
            }
            NavLabel(item.label, lift)
        }
    }
}

@Composable
private fun NavAvatar(selected: Boolean, me: Me?, spin: Float, modifier: Modifier, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.84f else if (selected) 1.06f else 1f, spring(dampingRatio = 0.42f, stiffness = 420f), label = "as")
    val lift by animateFloatAsState(if (selected) 1f else 0f, spring(dampingRatio = 0.62f, stiffness = 340f), label = "al")
    Box(modifier.fillMaxHeight().clickable(interactionSource = src, indication = null) { onClick() }, contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.graphicsLayer { translationY = (1f - lift) * 7.dp.toPx() }) {
            Box(
                Modifier.size(30.dp).graphicsLayer { scaleX = sc; scaleY = sc }.drawBehind {
                    if (selected) rotate(spin) { drawCircle(Brush.sweepGradient(listOf(Purple, Cyan, Color(0xFFF472B6), Purple)), radius = size.minDimension / 2f, style = Stroke(2.dp.toPx())) }
                    else drawCircle(Color(0x55FFFFFF), radius = size.minDimension / 2f, style = Stroke(1.dp.toPx()))
                }.padding(3.dp),
                contentAlignment = Alignment.Center
            ) { Avatar(me?.did, me?.name ?: "", 24.dp) }
            NavLabel("Profile", lift)
        }
    }
}
