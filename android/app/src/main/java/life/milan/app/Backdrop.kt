package life.milan.app

import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import kotlin.math.cos
import kotlin.math.sin

object MilanClock { val t = mutableFloatStateOf(0f) }

@Composable
fun MilanClockDriver() {
    LaunchedEffect(Unit) {
        val start = withFrameNanos { it }
        var last = 0L
        while (true) withFrameNanos { now -> if (now - last > 33_000_000L) { last = now; MilanClock.t.floatValue = (now - start) / 1_000_000_000f } }
    }
}

fun Modifier.milanBg(): Modifier = this.drawBehind {
    drawRect(Bg)
    val w = size.width; val h = size.height
    if (w < 8f || h < 8f) return@drawBehind
    val t = MilanClock.t.floatValue
    fun blob(cx: Float, cy: Float, r: Float, c: Color) { drawCircle(Brush.radialGradient(listOf(c, Color.Transparent), center = Offset(cx, cy), radius = r), radius = r, center = Offset(cx, cy)) }
    val m = maxOf(w, h)
    blob(w * (0.2f + 0.15f * sin(t * 0.21f)), h * (0.18f + 0.08f * cos(t * 0.17f)), m * 0.6f, Color(0x2E7C3AED))
    blob(w * (0.85f + 0.1f * cos(t * 0.19f)), h * (0.55f + 0.1f * sin(t * 0.13f)), m * 0.55f, Color(0x2406B6D4))
    blob(w * (0.4f + 0.2f * sin(t * 0.11f + 2f)), h * (0.95f + 0.05f * cos(t * 0.23f)), m * 0.6f, Color(0x1CEC4899))
    if (h > 380.dp.toPx() && w > 240.dp.toPx()) {
        val n = 22; val px = FloatArray(n); val py = FloatArray(n)
        for (k in 0 until n) {
            val a = k * 2.399f
            px[k] = (0.5f + 0.46f * sin(a * 3.1f + t * (0.05f + (k % 5) * 0.012f))) * w
            py[k] = (0.5f + 0.47f * cos(a * 1.7f + t * (0.04f + (k % 7) * 0.01f))) * h
        }
        val maxD = 120.dp.toPx(); val sw = 1.dp.toPx()
        for (i in 0 until n) for (j in i + 1 until n) {
            val dx = px[i] - px[j]; val dy = py[i] - py[j]; val d = kotlin.math.sqrt(dx * dx + dy * dy)
            if (d < maxD) drawLine(Color(0xFFA78BFA).copy(alpha = (1f - d / maxD) * 0.22f), Offset(px[i], py[i]), Offset(px[j], py[j]), strokeWidth = sw)
        }
        for (k in 0 until n) { val tw = 0.5f + 0.5f * sin(t * 1.3f + k); drawCircle(Color(0xFFC4B5FD).copy(alpha = 0.25f + 0.35f * tw), radius = (1.2f + 1.4f * tw).dp.toPx(), center = Offset(px[k], py[k])) }
    }
}
