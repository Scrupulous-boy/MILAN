package life.milan.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/* MILAN-CHAMELEON: in-app browser; every page opened is saved in the user's own DWN space (protocol milan-history) */
data class ChamVisit(val id: String, val url: String, val title: String, val ms: Long)
data class ChamNews(val id: String, val title: String, val source: String, val link: String, val img: Boolean)

object ChameleonNav { val open = mutableStateOf(false) }

private val CAccent = Color(0xFF34D399)
private val CDim = Color(0x99FFFFFF)
private val CBg = Color(0xFF0B0D1A)

private fun chamUrl(raw: String): String? {
    val s = raw.trim()
    if (s.isEmpty()) return null
    if (s.startsWith("http://", true) || s.startsWith("https://", true)) return s
    if (!s.contains(" ") && s.contains(".") && !s.endsWith(".")) return "https://" + s
    return "https://duckduckgo.com/?q=" + java.net.URLEncoder.encode(s, "UTF-8")
}
private fun chamHost(u: String): String = runCatching { Uri.parse(u).host }.getOrNull()?.removePrefix("www.") ?: u
private fun chamTime(ms: Long): String = runCatching { java.text.SimpleDateFormat("d MMM, h:mm a", java.util.Locale.getDefault()).format(java.util.Date(ms)) }.getOrDefault("")

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ChameleonScreen(onClose: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val prefs = remember { ctx.getSharedPreferences("milan_chameleon", Context.MODE_PRIVATE) }
    var saveOn by remember { mutableStateOf(prefs.getBoolean("save", true)) }
    var input by remember { mutableStateOf("") }
    var start by remember { mutableStateOf("") }
    var web by remember { mutableStateOf<WebView?>(null) }
    var canBack by remember { mutableStateOf(false) }
    var canFwd by remember { mutableStateOf(false) }
    var prog by remember { mutableIntStateOf(0) }
    var showHist by remember { mutableStateOf(false) }
    var lastSaved by remember { mutableStateOf("") }

    fun open(raw: String) {
        val u = chamUrl(raw) ?: return
        focus.clearFocus()
        input = u
        val w = web
        if (w != null) w.loadUrl(u) else start = u
    }
    fun home() { web = null; start = ""; input = ""; canBack = false; canFwd = false; prog = 0 }
    fun save(url: String?, title: String?) {
        val u = url ?: return
        if (!saveOn || u == lastSaved || !(u.startsWith("http://") || u.startsWith("https://"))) return
        lastSaved = u
        val t = title ?: ""
        scope.launch { runCatching { withContext(Dispatchers.IO) { Api.chamSave(u, t) } } }
    }

    BackHandler {
        val w = web
        when {
            showHist -> { showHist = false }
            w != null && w.canGoBack() -> { w.goBack() }
            start.isNotEmpty() -> { home() }
            else -> { onClose() }
        }
    }

    Box(Modifier.fillMaxSize().background(CBg).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White) }
                Row(Modifier.weight(1f).clip(RoundedCornerShape(22.dp)).background(Color(0x1AFFFFFF)).border(1.dp, Color(0x3334D399), RoundedCornerShape(22.dp)).padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(if (start.isEmpty()) Icons.Rounded.Search else Icons.Rounded.Lock, contentDescription = null, tint = if (start.isEmpty()) CDim else CAccent, modifier = Modifier.size(16.dp))
                    Box(Modifier.weight(1f).padding(start = 8.dp)) {
                        if (input.isEmpty()) Text("Search or type a web address", color = Color(0x66FFFFFF), fontSize = 14.sp, maxLines = 1)
                        BasicTextField(value = input, onValueChange = { input = it }, singleLine = true, textStyle = TextStyle(color = Color.White, fontSize = 14.sp), cursorBrush = SolidColor(CAccent),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go), keyboardActions = KeyboardActions(onGo = { open(input) }), modifier = Modifier.fillMaxWidth())
                    }
                }
                IconButton(onClick = { showHist = true }) { Icon(Icons.Rounded.History, contentDescription = "History", tint = Color.White) }
            }
            if (start.isNotEmpty() && prog in 1..99) LinearProgressIndicator(progress = { prog / 100f }, color = CAccent, trackColor = Color(0x22FFFFFF), modifier = Modifier.fillMaxWidth().height(2.dp))
            if (start.isEmpty()) {
                ChamHome(saveOn, { v -> saveOn = v; prefs.edit().putBoolean("save", v).apply() }, { u -> open(u) }, Modifier.weight(1f).fillMaxWidth())
            } else {
                AndroidView(factory = { c ->
                    WebView(c).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.loadWithOverviewMode = true
                        settings.useWideViewPort = true
                        settings.builtInZoomControls = true
                        settings.displayZoomControls = false
                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                                val u = request.url.toString()
                                if (u.startsWith("http://") || u.startsWith("https://")) return false
                                try { c.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
                                return true
                            }
                            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) { if (url != null) input = url }
                            override fun onPageFinished(view: WebView, url: String?) {
                                canBack = view.canGoBack(); canFwd = view.canGoForward()
                                if (url != null) input = url
                                save(url, view.title)
                            }
                        }
                        webChromeClient = object : WebChromeClient() { override fun onProgressChanged(view: WebView, newProgress: Int) { prog = newProgress } }
                        web = this
                        loadUrl(start)
                    }
                }, onRelease = { w -> w.stopLoading(); w.destroy() }, modifier = Modifier.weight(1f).fillMaxWidth())
                Row(Modifier.fillMaxWidth().background(Color(0xFF101326)).navigationBarsPadding(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    IconButton(onClick = { web?.goBack() }, enabled = canBack) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = if (canBack) Color.White else Color(0x44FFFFFF)) }
                    IconButton(onClick = { web?.goForward() }, enabled = canFwd) { Icon(Icons.Rounded.ArrowForward, contentDescription = "Forward", tint = if (canFwd) Color.White else Color(0x44FFFFFF)) }
                    IconButton(onClick = { web?.reload() }) { Icon(Icons.Rounded.Refresh, contentDescription = "Reload", tint = Color.White) }
                    IconButton(onClick = { home() }) { Icon(Icons.Rounded.Home, contentDescription = "Chameleon home", tint = Color.White) }
                }
            }
        }
        if (showHist) ChamHistory(onOpen = { u -> showHist = false; open(u) }, onClose = { showHist = false })
    }
}

@Composable
private fun ChamHome(saveOn: Boolean, onToggle: (Boolean) -> Unit, onOpen: (String) -> Unit, modifier: Modifier) {
    var news by remember { mutableStateOf<List<ChamNews>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    LaunchedEffect(Unit) {
        news = runCatching { withContext(Dispatchers.IO) { Api.chamNews() } }.getOrDefault(emptyList()).distinctBy { it.id }
        loading = false
    }
    val sites = listOf("wikipedia.org" to "Wikipedia", "youtube.com" to "YouTube", "github.com" to "GitHub", "news.google.com" to "News")
    LazyColumn(modifier, contentPadding = PaddingValues(bottom = 24.dp)) {
        item {
            Column(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 18.dp)) {
                Text("Chameleon", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold)
                Text("The MILAN browser. Your history lives in your own space.", color = CDim, fontSize = 13.sp)
            }
        }
        item {
            Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Brush.horizontalGradient(listOf(Color(0x2234D399), Color(0x227C3AED)))).border(1.dp, Color(0x3334D399), RoundedCornerShape(18.dp)).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(38.dp).clip(CircleShape).background(Color(0x3334D399)), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Lock, contentDescription = null, tint = CAccent, modifier = Modifier.size(20.dp)) }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text("Saved in your own DWN space", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(if (saveOn) "Every page you open is stored only in your personal DWN, linked to your MILAN identity. Delete it any time." else "History is off. Pages you open now are not saved anywhere.", color = CDim, fontSize = 12.sp)
                }
                Switch(checked = saveOn, onCheckedChange = onToggle, colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = CAccent))
            }
        }
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                sites.forEach { (u, n) ->
                    Text(n, color = Color.White, fontSize = 13.sp, textAlign = TextAlign.Center, maxLines = 1,
                        modifier = Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(Color(0x14FFFFFF)).clickable { onOpen(u) }.padding(vertical = 12.dp))
                }
            }
        }
        item { Text("Live news", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, top = 4.dp, bottom = 8.dp)) }
        if (loading) item { Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = CAccent) } }
        else if (news.isEmpty()) item { Text("News is not available right now.", color = CDim, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 20.dp)) }
        items(news, key = { it.id }) { n ->
            Row(Modifier.fillMaxWidth().clickable { onOpen(n.link) }.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(n.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 3, overflow = TextOverflow.Ellipsis)
                    Text(n.source, color = CAccent, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
                }
                if (n.img) AsyncImage(model = Api.chamNewsImg(n.id), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.padding(start = 12.dp).size(width = 92.dp, height = 68.dp).clip(RoundedCornerShape(10.dp)).background(Color(0x22FFFFFF)))
            }
        }
    }
}

@Composable
private fun ChamHistory(onOpen: (String) -> Unit, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    var visits by remember { mutableStateOf<List<ChamVisit>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var err by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        val r = runCatching { withContext(Dispatchers.IO) { Api.chamHistory() } }
        visits = r.getOrDefault(emptyList())
        err = if (r.isFailure) "Could not read your history. Please try again." else ""
        loading = false
    }
    BackHandler { onClose() }
    Box(Modifier.fillMaxSize().background(CBg).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("History", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                if (visits.isNotEmpty()) TextButton(onClick = { confirm = true }) { Text("Clear all", color = Color(0xFFFF8FA3)) }
            }
            Row(Modifier.padding(horizontal = 20.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Lock, contentDescription = null, tint = CAccent, modifier = Modifier.size(14.dp))
                Text("Stored in your own DWN space. Only you can see it.", color = CAccent, fontSize = 12.sp, modifier = Modifier.padding(start = 6.dp))
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                when {
                    loading -> CircularProgressIndicator(color = CAccent, modifier = Modifier.align(Alignment.Center))
                    err.isNotEmpty() -> Text(err, color = CDim, fontSize = 14.sp, modifier = Modifier.align(Alignment.Center).padding(24.dp))
                    visits.isEmpty() -> Text("No history yet. Pages you open in Chameleon will appear here.", color = CDim, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.align(Alignment.Center).padding(24.dp))
                    else -> LazyColumn(contentPadding = PaddingValues(vertical = 8.dp)) {
                        items(visits, key = { it.id }) { v ->
                            Row(Modifier.fillMaxWidth().clickable { onOpen(v.url) }.padding(start = 20.dp, end = 4.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(v.title.ifBlank { chamHost(v.url) }, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(chamHost(v.url) + "   " + chamTime(v.ms), color = CDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                IconButton(onClick = { scope.launch { val ok = runCatching { withContext(Dispatchers.IO) { Api.chamDelete(v.id) } }.isSuccess; if (ok) visits = visits.filter { it.id != v.id } } }) {
                                    Icon(Icons.Rounded.Delete, contentDescription = "Delete", tint = CDim)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    if (confirm) AlertDialog(onDismissRequest = { confirm = false },
        title = { Text("Clear all history?") },
        text = { Text("This deletes every saved page from your DWN space.") },
        confirmButton = { TextButton(onClick = { confirm = false; scope.launch { val ok = runCatching { withContext(Dispatchers.IO) { Api.chamClear() } }.isSuccess; if (ok) visits = emptyList() } }) { Text("Clear") } },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } })
}
