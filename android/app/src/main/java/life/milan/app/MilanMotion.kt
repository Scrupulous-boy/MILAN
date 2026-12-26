package life.milan.app

/* MILAN-MOTION: premium motion for the home feed and reels.
   Home: each post enters once (rise, slight 3D tilt, spring scale, staggered), and recedes with depth and parallax as it scrolls off the top.
   Reels: while swiping, the two pages become rounded cards with a dark gutter, the page moving away sinks into shadow, a purple-cyan seam glows,
   and a heavier spring snaps the page home. The reel effect is drawn as a layer above the pager, so it looks the same on every video surface. */

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.pager.PagerDefaults
import androidx.compose.foundation.pager.PagerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlin.math.abs

object MilanMotion {
    val seen = HashSet<Any>()
    private var lastAt = 0L
    private var burst = 0
    fun stagger(): Int {
        val now = android.os.SystemClock.uptimeMillis()
        burst = if (now - lastAt < 350) (burst + 1).coerceAtMost(5) else 0
        lastAt = now
        return burst
    }
}

@Composable
fun Modifier.milanFeedFx(key: Any, state: LazyListState): Modifier {
    val ctx = LocalContext.current
    val motionOn = remember { try { android.provider.Settings.Global.getFloat(ctx.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f } catch (e: Exception) { true } }
    val first = remember(key) { MilanMotion.seen.add(key) }
    val enter = remember(key) { Animatable(if (first && motionOn) 0f else 1f) }
    LaunchedEffect(key) {
        if (enter.value < 1f) { delay(MilanMotion.stagger() * 70L); enter.animateTo(1f, spring(dampingRatio = 0.8f, stiffness = 220f)) }
    }
    val rise = with(LocalDensity.current) { 64.dp.toPx() }
    return this.graphicsLayer {
        val e = enter.value
        val info = state.layoutInfo.visibleItemsInfo.firstOrNull { it.key == key }
        val off = info?.offset ?: 0
        val exitP = if (info != null && info.size > 0 && off < 0) (-off.toFloat() / info.size).coerceIn(0f, 1f) else 0f
        val s = (0.92f + 0.08f * e) * (1f - 0.06f * exitP)
        scaleX = s; scaleY = s
        alpha = e.coerceIn(0f, 1f) * (1f - 0.5f * exitP)
        translationY = (1f - e) * rise + (-off).coerceAtLeast(0) * 0.2f
        rotationX = (1f - e) * 10f
        cameraDistance = 18f * density
        transformOrigin = TransformOrigin(0.5f, if (exitP > 0f) 1f else 0.5f)
    }
}

@Composable
fun milanReelFling(pager: PagerState) = PagerDefaults.flingBehavior(state = pager, snapAnimationSpec = spring(dampingRatio = 0.86f, stiffness = 380f))

fun Modifier.milanReelFx(pager: PagerState): Modifier = this.drawWithContent {
    drawContent()
    val f = pager.currentPageOffsetFraction
    val a = abs(f)
    if (a < 0.002f || size.height <= 0f) return@drawWithContent
    val w = size.width; val h = size.height
    val t = (a * 2f).coerceIn(0f, 1f); val e = t * t * (3f - 2f * t)
    val gap = 12.dp.toPx() * e; val side = 12.dp.toPx() * e; val r = 28.dp.toPx() * e
    val topCur = -f * h
    val topNb = if (f > 0f) topCur + h else topCur - h
    val cur = Rect(side, topCur + gap / 2f, w - side, topCur + h - gap / 2f)
    val nb = Rect(side, topNb + gap / 2f, w - side, topNb + h - gap / 2f)
    val cards = Path().apply { addRoundRect(RoundRect(cur, CornerRadius(r))); addRoundRect(RoundRect(nb, CornerRadius(r))) }
    val mask = Path().apply { op(Path().apply { addRect(Rect(0f, 0f, w, h)) }, cards, PathOperation.Difference) }
    drawPath(mask, Color.Black)
    val dimCur = (abs(topCur) / h * 0.6f).coerceIn(0f, 0.6f)
    val dimNb = (abs(topNb) / h * 0.6f).coerceIn(0f, 0.6f)
    if (dimCur > 0.01f) drawRoundRect(Color.Black.copy(alpha = dimCur), cur.topLeft, cur.size, CornerRadius(r))
    if (dimNb > 0.01f) drawRoundRect(Color.Black.copy(alpha = dimNb), nb.topLeft, nb.size, CornerRadius(r))
    val seam = if (f > 0f) topCur + h else topCur
    val glow = 3.dp.toPx()
    drawRect(Brush.horizontalGradient(listOf(Color.Transparent, Color(0xFFA855F7).copy(alpha = 0.9f * e), Color(0xFF22D3EE).copy(alpha = 0.9f * e), Color.Transparent)),
        Offset(side, seam - glow / 2f), Size(w - 2f * side, glow))
}
