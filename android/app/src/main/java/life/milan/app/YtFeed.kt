package life.milan.app

import android.annotation.SuppressLint
import android.content.Context
import android.view.MotionEvent
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage

object FeedNav { val refresh = mutableIntStateOf(0) }

@SuppressLint("SetJavaScriptEnabled", "StaticFieldLeak")
object YtCtl {
    private var web: WebView? = null
    private var wantId: String? = null
    private var muted = false
    private fun js(s: String) { web?.evaluateJavascript(s, null) }
    fun view(c: Context): WebView {
        val w = web ?: (object : WebView(c.applicationContext) { override fun dispatchTouchEvent(ev: MotionEvent?): Boolean = false }).apply {
            settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
            setBackgroundColor(android.graphics.Color.TRANSPARENT); webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() { override fun onPageFinished(v: WebView, u: String) { v.evaluateJavascript("milanMute($muted)", null); wantId?.let { v.evaluateJavascript("milanPlay('$it')", null) } } }
            loadUrl("$BASE/api/yt/player")
        }.also { web = it }
        (w.parent as? ViewGroup)?.removeView(w)
        return w
    }
    fun prewarm(c: Context) { if (web == null) view(c) }
    fun play(id: String) { wantId = id; js("milanPlay('$id')") }
    fun pauseIf(id: String) { if (wantId == id) { wantId = null; js("milanPause()") } }
    fun toggle() { js("milanToggle()") }
    fun mute(m: Boolean) { muted = m; js("milanMute($m)") }
}

@Composable
fun YtFull(id: String, current: Boolean, active: Boolean) {
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        AsyncImage(model = "https://i.ytimg.com/vi/$id/hqdefault.jpg", contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().graphicsLayer { alpha = 0.45f; scaleX = 1.25f; scaleY = 1.25f })
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x66000000), Color(0x22000000), Color(0x99000000)))))
        if (current && active) {
            AndroidView(factory = { c -> YtCtl.view(c) }, modifier = Modifier.fillMaxSize())
            LaunchedEffect(id) { YtCtl.play(id) }
            DisposableEffect(id) { onDispose { YtCtl.pauseIf(id) } }
        }
    }
}
