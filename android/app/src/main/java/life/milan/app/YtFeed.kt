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
    private var curId: String? = null
    private var muted = false
    private var paused = false
    private val keep = "(function(){var v=document.querySelector('video');if(v){v.muted=!!window.__m;if(window.__p){if(!v.paused)v.pause();}else if(v.paused){v.play().catch(function(){});}}})();"
    private fun js(s: String) { web?.evaluateJavascript(s, null) }
    private fun sync() { js("window.__m=$muted;window.__p=$paused;$keep") }
    private fun setup(c: Context): WebView = (object : WebView(c) { override fun dispatchTouchEvent(ev: MotionEvent?): Boolean = false }).apply {
        settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
        settings.userAgentString = settings.userAgentString.replace("; wv", "")
        setBackgroundColor(android.graphics.Color.TRANSPARENT); webChromeClient = WebChromeClient()
        webViewClient = object : WebViewClient() {
            override fun onPageFinished(v: WebView, u: String) {
                v.evaluateJavascript("window.__m=$muted;window.__p=$paused;clearInterval(window.__t);window.__t=setInterval(function(){$keep},400);" +
                    "var s=document.createElement('style');s.textContent='html,body,#player,.html5-video-player,.html5-video-container{background:transparent!important}';document.head.appendChild(s);", null)
            }
        }
    }
    fun view(c: Context): WebView {
        val w = web ?: setup(c).also { web = it }
        (w.parent as? ViewGroup)?.removeView(w)
        return w
    }
    fun prewarm(c: Context) { if (web == null) web = setup(c) }
    fun play(id: String) {
        paused = false
        if (curId == id) { sync(); return }
        curId = id
        web?.loadUrl("https://www.youtube-nocookie.com/embed/$id?autoplay=1&playsinline=1&controls=0&rel=0&modestbranding=1&loop=1&playlist=$id&origin=https://milanlife.in", mapOf("Referer" to "https://milanlife.in/"))
    }
    fun pauseIf(id: String) { if (curId == id) { paused = true; sync() } }
    fun toggle() { paused = !paused; sync() }
    fun mute(m: Boolean) { muted = m; sync() }
    fun release() { web?.let { it.stopLoading(); it.loadUrl("about:blank"); it.destroy() }; web = null; curId = null }
}

@Composable
fun YtFull(id: String, current: Boolean, active: Boolean) {
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        AsyncImage(model = "https://i.ytimg.com/vi/$id/hqdefault.jpg", contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize().graphicsLayer { alpha = 0.5f; scaleX = 1.25f; scaleY = 1.25f })
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x66000000), Color(0x11000000), Color(0x99000000)))))
        if (current && active) {
            AndroidView(factory = { c -> YtCtl.view(c) }, modifier = Modifier.fillMaxSize())
            LaunchedEffect(id) { YtCtl.play(id) }
            DisposableEffect(id) { onDispose { YtCtl.pauseIf(id) } }
        }
    }
}
