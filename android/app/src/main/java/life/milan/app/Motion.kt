package life.milan.app

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

object MotionNav { val drawerPulse = mutableIntStateOf(0) }

fun milanScreenSpec(from: Int, to: Int): ContentTransform {
    val dir = if (to > from) 1 else -1
    return (fadeIn(tween(240, delayMillis = 40)) + slideInHorizontally(spring(dampingRatio = 0.86f, stiffness = 360f)) { w -> dir * w / 5 } + scaleIn(spring(dampingRatio = 0.8f, stiffness = 360f), initialScale = 0.95f)) togetherWith
        (fadeOut(tween(150)) + slideOutHorizontally(tween(220, easing = FastOutSlowInEasing)) { w -> -dir * w / 8 } + scaleOut(tween(220), targetScale = 0.97f))
}

@Composable
fun MilanOverlay(visible: Boolean, content: @Composable () -> Unit) {
    AnimatedVisibility(
        visible = visible,
        enter = slideInHorizontally(spring(dampingRatio = 0.86f, stiffness = 340f)) { it / 3 } + fadeIn(tween(220)) + scaleIn(spring(dampingRatio = 0.85f, stiffness = 340f), initialScale = 0.96f),
        exit = slideOutHorizontally(tween(240, easing = FastOutSlowInEasing)) { it / 3 } + fadeOut(tween(200)) + scaleOut(tween(240), targetScale = 0.96f)
    ) { Box(Modifier.fillMaxSize()) { content() } }
}

fun Modifier.milanStagger(i: Int, key: Int): Modifier = composed {
    val a = remember { Animatable(1f) }
    LaunchedEffect(key) { if (key > 0) { a.snapTo(0f); delay(70L + i * 45L); a.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 260f)) } }
    graphicsLayer { val v = a.value; alpha = v.coerceIn(0f, 1f); translationX = (1f - v) * -70.dp.toPx(); scaleX = 0.9f + 0.1f * v; scaleY = 0.9f + 0.1f * v }
}

fun Modifier.milanHalo(key: Int): Modifier = composed {
    val inf = rememberInfiniteTransition(label = "halo")
    val rot by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(4200, easing = LinearEasing)), label = "r")
    val glow by inf.animateFloat(0.35f, 0.85f, infiniteRepeatable(tween(1800, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "g")
    val pop = remember { Animatable(1f) }
    LaunchedEffect(key) { if (key > 0) { pop.snapTo(0.7f); pop.animateTo(1f, spring(dampingRatio = 0.4f, stiffness = 260f)) } }
    graphicsLayer { scaleX = pop.value; scaleY = pop.value }.drawBehind {
        val r = size.minDimension / 2f
        drawCircle(Brush.radialGradient(listOf(Purple.copy(alpha = glow * 0.55f), Color.Transparent), center = center, radius = r * 1.6f), radius = r * 1.6f)
        rotate(rot) { drawCircle(Brush.sweepGradient(listOf(Purple, Cyan, Color(0x0006B6D4), Purple)), radius = r + 4.dp.toPx(), style = Stroke(2.5.dp.toPx())) }
    }
}

fun Modifier.milanTabPop(selected: Boolean): Modifier = composed {
    val s by animateFloatAsState(if (selected) 1.1f else 1f, spring(dampingRatio = 0.4f, stiffness = 420f), label = "tp")
    val y by animateFloatAsState(if (selected) -3f else 0f, spring(dampingRatio = 0.5f, stiffness = 380f), label = "ty")
    graphicsLayer { scaleX = s; scaleY = s; translationY = y * density }
}

@Composable
fun milanTabColor(selected: Boolean): Color = animateColorAsState(if (selected) Color(0xFF272A4A) else Color.Transparent, spring(stiffness = 400f), label = "tc").value

@Composable
fun milanShimmerBrush(): Brush {
    val inf = rememberInfiniteTransition(label = "sb")
    val x by inf.animateFloat(-300f, 900f, infiniteRepeatable(tween(3200, easing = LinearEasing)), label = "x")
    return Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFC4B5FD), Color(0xFFFFFFFF), Color(0xFFA78BFA), Color(0xFFF5D0A9)), start = Offset(x, 0f), end = Offset(x + 300f, 60f), tileMode = TileMode.Mirror)
}

fun Modifier.milanLogoIn(): Modifier = composed {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { a.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 120f)) }
    graphicsLayer { scaleX = 0.5f + 0.5f * a.value; scaleY = 0.5f + 0.5f * a.value; rotationZ = (1f - a.value) * -180f; alpha = a.value.coerceIn(0f, 1f) }
}

fun Modifier.milanLikeBurst(liked: Boolean): Modifier = composed {
    val s = remember { Animatable(1f) }
    val b = remember { Animatable(1f) }
    var first by remember { mutableStateOf(true) }
    LaunchedEffect(liked) {
        if (first) { first = false; return@LaunchedEffect }
        if (liked) {
            launch { b.snapTo(0f); b.animateTo(1f, tween(560, easing = FastOutSlowInEasing)) }
            s.snapTo(0.55f); s.animateTo(1f, spring(dampingRatio = 0.32f, stiffness = 500f))
        } else { s.snapTo(0.85f); s.animateTo(1f, spring(dampingRatio = 0.5f, stiffness = 500f)) }
    }
    drawBehind {
        val t = b.value
        if (t < 1f) {
            val r = size.minDimension
            drawCircle(Color(0xFFEF4444).copy(alpha = (1f - t) * 0.6f), radius = r * (0.4f + 0.9f * t), style = Stroke((1f - t) * 3.dp.toPx() + 0.5f))
            for (k in 0 until 8) {
                val ang = (k * PI / 4).toFloat(); val d = r * (0.5f + 0.8f * t)
                drawCircle(if (k % 2 == 0) Color(0xFFF472B6) else Color(0xFFA78BFA), radius = (1f - t) * 2.6.dp.toPx(), center = Offset(center.x + cos(ang) * d, center.y + sin(ang) * d))
            }
        }
    }.graphicsLayer { scaleX = s.value; scaleY = s.value }
}
