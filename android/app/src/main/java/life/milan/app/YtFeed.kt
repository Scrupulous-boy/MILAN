package life.milan.app

import android.annotation.SuppressLint
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage

object FeedNav { val refresh = mutableIntStateOf(0) }

@Composable
fun YtCard(id: String) {
    val inf = rememberInfiniteTransition(label = "yc")
    val rot by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(1100, easing = LinearEasing)), label = "r")
    val glow by inf.animateFloat(0.25f, 0.7f, infiniteRepeatable(tween(1600, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "g")
    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF14082E), Color.Black, Color(0xFF041A2A)))), contentAlignment = Alignment.Center) {
        AsyncImage(model = "https://i.ytimg.com/vi/$id/hqdefault.jpg", contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().graphicsLayer { alpha = 0.28f; scaleX = 1.35f; scaleY = 1.35f })
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x99000000), Color(0x33000000), Color(0xCC000000)))))
        Box(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp).aspectRatio(16f / 9f)
                .drawBehind { val g = 8.dp.toPx(); drawRoundRect(Brush.linearGradient(listOf(Purple.copy(alpha = glow), Cyan.copy(alpha = glow * 0.8f))), topLeft = Offset(-g / 2, -g / 2), size = Size(size.width + g, size.height + g), cornerRadius = CornerRadius(22.dp.toPx()), style = Stroke(2.5.dp.toPx())) }
                .clip(RoundedCornerShape(18.dp)).background(Color.Black),
            contentAlignment = Alignment.Center
        ) {
            AsyncImage(model = "https://i.ytimg.com/vi/$id/hqdefault.jpg", contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
            Canvas(Modifier.size(50.dp)) { drawArc(Brush.sweepGradient(listOf(Purple, Cyan, Purple)), rot, 270f, false, style = Stroke(4.dp.toPx(), cap = StrokeCap.Round)) }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ReelYtLayer(id: String?, active: Boolean, scrolling: Boolean) {
    val show = id != null && active && !scrolling
    val fade by animateFloatAsState(if (show) 1f else 0f, tween(if (show) 280 else 80), label = "yt")
    val web = remember { mutableStateOf<WebView?>(null) }
    val want = rememberUpdatedState(if (active) id else null)
    LaunchedEffect(id, active) {
        val w = web.value ?: return@LaunchedEffect
        val cur = want.value
        if (cur != null) w.evaluateJavascript("milanPlay('$cur')", null) else w.evaluateJavascript("milanPause()", null)
    }
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        AndroidView(
            factory = { c -> WebView(c).apply {
                settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
                setBackgroundColor(android.graphics.Color.BLACK); webChromeClient = WebChromeClient()
                webViewClient = object : WebViewClient() { override fun onPageFinished(v: WebView, u: String) { val cur = want.value; if (cur != null) v.evaluateJavascript("milanPlay('$cur')", null) } }
                loadUrl("$BASE/api/yt/player"); web.value = this
            } },
            onRelease = { w -> w.evaluateJavascript("milanPause()", null); w.loadUrl("about:blank"); w.destroy(); web.value = null },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp).aspectRatio(16f / 9f).then(if (show) Modifier else Modifier.offset(x = 4000.dp))
                .graphicsLayer { alpha = fade }.clip(RoundedCornerShape(18.dp))
        )
    }
}
