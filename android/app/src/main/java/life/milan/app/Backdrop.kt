package life.milan.app

import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import kotlin.math.cos
import kotlin.math.sin

/* MILAN-COOL: the backdrop used to redraw about 30 times a second on every screen, which kept the GPU
   busy and heated the phone. It now looks the same but is drawn once per screen size and stays still. */
object MilanClock { val t = mutableFloatStateOf(12f) }

@Composable
fun MilanClockDriver() { }

fun Modifier.milanBg(): Modifier = this.drawWithCache {
    val w = size.width; val h = size.height
    val t = MilanClock.t.floatValue
    val m = maxOf(w, h)
    val ok = w >= 8f && h >= 8f
    val blobC = if (!ok) emptyList() else listOf(
        Offset(w * (0.2f + 0.15f * sin(t * 0.21f)), h * (0.18f + 0.08f * cos(t * 0.17f))),
        Offset(w * (0.85f + 0.1f * cos(t * 0.19f)), h * (0.55f + 0.1f * sin(t * 0.13f))),
        Offset(w * (0.4f + 0.2f * sin(t * 0.11f + 2f)), h * (0.95f + 0.05f * cos(t * 0.23f))))
    val blobR = listOf(m * 0.6f, m * 0.55f, m * 0.6f)
    val blobCol = listOf(Color(0x2E7C3AED), Color(0x2406B6D4), Color(0x1CEC4899))
    val brushes = blobC.indices.map { i -> Brush.radialGradient(listOf(blobCol[i], Color.Transparent), center = blobC[i], radius = blobR[i]) }
    val net = ok && h > 380.dp.toPx() && w > 240.dp.toPx()
    val n = 22; val px = FloatArray(n); val py = FloatArray(n)
    if (net) for (k in 0 until n) {
        val a = k * 2.399f
        px[k] = (0.5f + 0.46f * sin(a * 3.1f + t * (0.05f + (k % 5) * 0.012f))) * w
        py[k] = (0.5f + 0.47f * cos(a * 1.7f + t * (0.04f + (k % 7) * 0.01f))) * h
    }
    val maxD = 120.dp.toPx(); val sw = 1.dp.toPx()
    val la = ArrayList<Offset>(); val lb = ArrayList<Offset>(); val lAlpha = ArrayList<Float>()
    if (net) for (i in 0 until n) for (j in i + 1 until n) {
        val dx = px[i] - px[j]; val dy = py[i] - py[j]; val d = kotlin.math.sqrt(dx * dx + dy * dy)
        if (d < maxD) { la.add(Offset(px[i], py[i])); lb.add(Offset(px[j], py[j])); lAlpha.add((1f - d / maxD) * 0.22f) }
    }
    val dR = FloatArray(n); val dA = FloatArray(n)
    if (net) for (k in 0 until n) { val tw = 0.5f + 0.5f * sin(t * 1.3f + k); dR[k] = (1.2f + 1.4f * tw).dp.toPx(); dA[k] = 0.25f + 0.35f * tw }
    val lineC = Color(0xFFA78BFA); val dotC = Color(0xFFC4B5FD)
    onDrawBehind {
        drawRect(Bg)
        for (i in brushes.indices) drawCircle(brushes[i], radius = blobR[i], center = blobC[i])
        for (i in la.indices) drawLine(lineC.copy(alpha = lAlpha[i]), la[i], lb[i], strokeWidth = sw)
        if (net) for (k in 0 until n) drawCircle(dotC.copy(alpha = dA[k]), radius = dR[k], center = Offset(px[k], py[k]))
    }
}
