package life.milan.app

import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.net.Uri
import android.os.Environment
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items as gridItems
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.graphicsLayer
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/* MILAN-CHAMELEON: in-app browser; every page opened is saved in the user's own DWN space (protocol milan-history)
   MILAN-CHAMELEON-PRO: tabs, private tabs, full screen, desktop site, find in page, downloads, file upload, settings */
data class ChamVisit(val id: String, val url: String, val title: String, val ms: Long)
data class ChamNews(val id: String, val title: String, val source: String, val link: String, val img: Boolean)

object ChameleonNav {
    val open = mutableStateOf(false)
    /* MILAN-CHAT-LINKS: a link tapped in chat opens here in a new tab */
    val pending = mutableStateOf("")
    fun openUrl(u: String) { pending.value = u; open.value = true }
}

private val CAccent = MT.c(0xFF34D399)
private val CDim = MT.c(0x99FFFFFF)
private val CBg = MT.c(0xFF0B0D1A)
private val CBar = MT.c(0xFF101326)
private val CPriv = MT.c(0xFFA78BFA)
private const val DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

private class ChamTab(val id: Int, val incognito: Boolean, startUrl: String) {
    var url by mutableStateOf(startUrl)
    var title by mutableStateOf("")
    var prog by mutableIntStateOf(0)
    var canBack by mutableStateOf(false)
    var canFwd by mutableStateOf(false)
    var desktop by mutableStateOf(false)
    var showHome by mutableStateOf(startUrl.isEmpty())
    var lastSaved = ""
    var web: WebView? = null
}

private class ChamCfg(private val p: SharedPreferences) {
    var engine by mutableStateOf(p.getString("engine_v3", "chameleon") ?: "ddg")
    var js by mutableStateOf(p.getBoolean("js", true))
    var zoom by mutableIntStateOf(p.getInt("zoom", 100))
    var save by mutableStateOf(p.getBoolean("save", true))
    fun persist() { p.edit().putString("engine_v3", engine).putBoolean("js", js).putInt("zoom", zoom).putBoolean("save", save).apply() }
}

private fun chamUrl(raw: String, engine: String): String? {
    val s = raw.trim()
    if (s.isEmpty()) return null
    if (s.startsWith("http://", true) || s.startsWith("https://", true)) return s
    if (!s.contains(" ") && s.contains(".") && !s.endsWith(".")) return "https://" + s
    val q = java.net.URLEncoder.encode(s, "UTF-8")
    return when (engine) { "chameleon" -> "https://milanlife.in/search?q=" + q; "yahoo" -> "https://search.yahoo.com/search?p=" + q; "brave" -> "https://search.brave.com/search?q=" + q; "google" -> "https://www.google.com/search?q=" + q; "bing" -> "https://www.bing.com/search?q=" + q; else -> "https://duckduckgo.com/?q=" + q }
}
private fun chamHost(u: String): String = runCatching { Uri.parse(u).host }.getOrNull()?.removePrefix("www.") ?: u
private fun chamTime(ms: Long): String = runCatching { java.text.SimpleDateFormat("d MMM, h:mm a", java.util.Locale.getDefault()).format(java.util.Date(ms)) }.getOrDefault("")
private fun Context.findActivity(): Activity? { var c: Context? = this; while (c is ContextWrapper) { if (c is Activity) return c; c = c.baseContext }; return null }

/* MILAN-CHAM-FULLSCREEN: videos on any site (YouTube and others) can go full screen, rotate with the phone and keep the screen on */
private object ChamFull {
    private var view: android.view.View? = null
    private var cb: WebChromeClient.CustomViewCallback? = null
    private var back: androidx.activity.OnBackPressedCallback? = null
    private var oldOrient = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    private var barsWereShown = true
    fun show(act: Activity?, v: android.view.View, c: WebChromeClient.CustomViewCallback?) {
        val decor = act?.window?.decorView as? ViewGroup
        if (act == null || decor == null) { try { c?.onCustomViewHidden() } catch (e: Exception) { }; return }
        if (view != null) hide(act, true)
        (v.parent as? ViewGroup)?.removeView(v)
        v.setBackgroundColor(android.graphics.Color.BLACK)
        decor.addView(v, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        view = v; cb = c
        barsWereShown = androidx.core.view.ViewCompat.getRootWindowInsets(decor)?.isVisible(WindowInsetsCompat.Type.statusBars()) ?: true
        val ctl = WindowCompat.getInsetsController(act.window, decor)
        ctl.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        ctl.hide(WindowInsetsCompat.Type.systemBars())
        act.window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        oldOrient = act.requestedOrientation
        act.requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
        (act as? androidx.activity.ComponentActivity)?.let { ca ->
            val b = object : androidx.activity.OnBackPressedCallback(true) { override fun handleOnBackPressed() { hide(act, true) } }
            back = b; ca.onBackPressedDispatcher.addCallback(b)
        }
    }
    fun hide(act: Activity?, tellWeb: Boolean) {
        val v = view ?: return
        view = null
        back?.remove(); back = null
        (v.parent as? ViewGroup)?.removeView(v)
        if (act != null) {
            act.window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            act.requestedOrientation = oldOrient
            if (barsWereShown) WindowCompat.getInsetsController(act.window, act.window.decorView).show(WindowInsetsCompat.Type.systemBars())
        }
        val c = cb; cb = null
        if (tellWeb) try { c?.onCustomViewHidden() } catch (e: Exception) { }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun makeWeb(ctx: Context, tab: ChamTab, cfg: ChamCfg, onSave: (ChamTab, String?, String?) -> Unit, onFile: (ValueCallback<Array<Uri>>) -> Unit): WebView {
    val w = WebView(ctx)
    val st = w.settings
    st.javaScriptEnabled = cfg.js
    st.domStorageEnabled = true
    st.loadWithOverviewMode = true
    st.useWideViewPort = true
    st.builtInZoomControls = true
    st.displayZoomControls = false
    st.setSupportMultipleWindows(false)
    st.javaScriptCanOpenWindowsAutomatically = false
    st.textZoom = cfg.zoom
    if (tab.incognito) st.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
    w.tag = st.userAgentString
    if (tab.desktop) st.userAgentString = DESKTOP_UA
    w.webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val u = request.url.toString()
            if (u.startsWith("http://") || u.startsWith("https://")) return false
            try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
            return true
        }
        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) { if (url != null) tab.url = url; tab.prog = 5 }
        override fun onPageFinished(view: WebView, url: String?) {
            tab.canBack = view.canGoBack(); tab.canFwd = view.canGoForward()
            if (url != null) tab.url = url
            tab.title = view.title ?: ""
            onSave(tab, url, view.title)
        }
        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
            tab.canBack = view.canGoBack(); tab.canFwd = view.canGoForward(); if (url != null) tab.url = url
        }
    }
    w.webChromeClient = object : WebChromeClient() {
        override fun onProgressChanged(view: WebView, newProgress: Int) { tab.prog = newProgress }
        override fun onReceivedTitle(view: WebView, title: String?) { tab.title = title ?: "" }
        override fun onShowCustomView(view: android.view.View?, callback: CustomViewCallback?) {
            if (view == null) { try { callback?.onCustomViewHidden() } catch (e: Exception) { }; return }
            ChamFull.show(ctx.findActivity(), view, callback)
        }
        override fun onHideCustomView() { ChamFull.hide(ctx.findActivity(), false) }
        override fun onShowFileChooser(webView: WebView?, filePathCallback: ValueCallback<Array<Uri>>?, fileChooserParams: FileChooserParams?): Boolean {
            if (filePathCallback == null) return false
            onFile(filePathCallback); return true
        }
    }
    w.setDownloadListener { url, ua, cd, mime, _ ->
        try {
            val name = URLUtil.guessFileName(url, cd, mime)
            val rq = DownloadManager.Request(Uri.parse(url)).setMimeType(mime).addRequestHeader("User-Agent", ua)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "MILAN/" + name).setTitle(name)
            CookieManager.getInstance().getCookie(url)?.let { rq.addRequestHeader("Cookie", it) }
            (ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(rq)
            Toast.makeText(ctx, "Downloading " + name, Toast.LENGTH_SHORT).show()
        } catch (e: Exception) { Toast.makeText(ctx, "This file could not be downloaded.", Toast.LENGTH_SHORT).show() }
    }
    tab.web = w
    return w
}

@Composable
private fun MItem(label: String, icon: ImageVector, checked: Boolean = false, onClick: () -> Unit) {
    val trail: (@Composable () -> Unit)? = if (checked) { { Icon(Icons.Rounded.Check, contentDescription = null, tint = CAccent, modifier = Modifier.size(18.dp)) } } else null
    DropdownMenuItem(text = { Text(label, color = MT.fg, fontSize = 14.sp) }, onClick = onClick,
        leadingIcon = { Icon(icon, contentDescription = null, tint = CDim, modifier = Modifier.size(20.dp)) }, trailingIcon = trail)
}

@Composable
fun ChameleonScreen(onClose: () -> Unit) {
    val ctx = LocalContext.current
    val view = LocalView.current
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val clip = LocalClipboardManager.current
    val prefs = remember { ctx.getSharedPreferences("milan_chameleon", Context.MODE_PRIVATE) }
    val cfg = remember { ChamCfg(prefs) }
    val seq = remember { intArrayOf(0) }
    val tabs = remember {
        mutableStateListOf<ChamTab>().apply {
            (prefs.getString("tabs", "") ?: "").split("\n").filter { it.startsWith("http") && it != CS_HOME }.take(10).forEach { add(ChamTab(seq[0]++, false, it)) }
            add(0, ChamTab(seq[0]++, false, CS_HOME))
        }
    }
    var activeId by remember { mutableIntStateOf(tabs.last().id) }
    LaunchedEffect(ChameleonNav.pending.value) {
        val u = ChameleonNav.pending.value
        if (u.startsWith("http")) { ChameleonNav.pending.value = ""; val t = ChamTab(seq[0]++, false, u); tabs.add(t); activeId = t.id }
    }
    val active = tabs.firstOrNull { it.id == activeId } ?: tabs.first()
    var input by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf(false) }
    var full by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf(false) }
    var showTabs by remember { mutableStateOf(false) }
    var showHist by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var setEng by remember { mutableStateOf("") }
    var findOpen by remember { mutableStateOf(false) }
    var findQ by remember { mutableStateOf("") }
    var findN by remember { mutableIntStateOf(0) }
    var findI by remember { mutableIntStateOf(0) }
    val findFocus = remember { FocusRequester() }
    var fileCb by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    val filePick = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris ->
        fileCb?.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray()); fileCb = null
    }

    fun persist() { prefs.edit().putString("tabs", tabs.filter { !it.incognito && it.url.startsWith("http") }.joinToString("\n") { it.url }).apply() }
    fun saveVisit(t: ChamTab, url: String?, title: String?) {
        persist()
        val u = url ?: return
        if (t.incognito || !cfg.save || u == t.lastSaved || !(u.startsWith("http://") || u.startsWith("https://"))) return
        t.lastSaved = u
        val tt = title ?: ""
        scope.launch { runCatching { withContext(Dispatchers.IO) { Api.chamSave(u, tt) } } }
    }
    val onFile: (ValueCallback<Array<Uri>>) -> Unit = { cb ->
        fileCb?.onReceiveValue(null); fileCb = cb
        try { filePick.launch("*/*") } catch (e: Exception) { cb.onReceiveValue(null); fileCb = null }
    }
    fun open(raw: String) {
        val u = chamUrl(raw, cfg.engine) ?: return
        focus.clearFocus(); editing = false
        val t = active
        t.url = u; t.showHome = false; input = u
        t.web?.loadUrl(u)
    }
    fun newTab(incognito: Boolean) {
        val t = ChamTab(seq[0]++, incognito, CS_HOME)
        tabs.add(t); activeId = t.id; showTabs = false; input = ""; findOpen = false
    }
    fun closeTab(t: ChamTab) {
        t.web?.let { w -> (w.parent as? ViewGroup)?.removeView(w); w.stopLoading(); w.destroy() }
        t.web = null
        val idx = tabs.indexOf(t)
        tabs.remove(t)
        if (tabs.isEmpty()) tabs.add(ChamTab(seq[0]++, false, CS_HOME))
        if (activeId == t.id) activeId = tabs[(idx - 1).coerceIn(0, tabs.size - 1)].id
        persist()
    }
    fun desktopToggle() {
        val t = active; t.desktop = !t.desktop
        t.web?.let { w -> w.settings.userAgentString = if (t.desktop) DESKTOP_UA else (w.tag as? String); w.reload() }
    }
    fun sharePage() {
        val u = active.url; if (u.isEmpty()) return
        try { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, u), "Share page")) } catch (e: Exception) { }
    }
    fun closeFind() { findOpen = false; findQ = ""; findN = 0; findI = 0; active.web?.clearMatches() }
    val progAnim by animateFloatAsState(targetValue = active.prog / 100f, animationSpec = tween(220), label = "chamProg")
    LaunchedEffect(findOpen) { if (findOpen) { delay(150); runCatching { findFocus.requestFocus() } } }

    LaunchedEffect(active.id, active.url, active.showHome) { if (!editing) input = if (active.showHome) "" else active.url }
    LaunchedEffect(full) {
        val act = ctx.findActivity() ?: return@LaunchedEffect
        val c = WindowCompat.getInsetsController(act.window, view)
        if (full) { c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; c.hide(WindowInsetsCompat.Type.systemBars()) }
        else c.show(WindowInsetsCompat.Type.systemBars())
    }
    DisposableEffect(Unit) {
        onDispose {
            persist()
            ctx.findActivity()?.let { WindowCompat.getInsetsController(it.window, view).show(WindowInsetsCompat.Type.systemBars()) }
            ChamFull.hide(ctx.findActivity(), true)
            tabs.forEach { t -> t.web?.let { w -> (w.parent as? ViewGroup)?.removeView(w); w.stopLoading(); w.destroy() }; t.web = null }
        }
    }
    BackHandler {
        val w = active.web
        when {
            showSettings -> { showSettings = false; if (setEng.isNotEmpty() && cfg.engine != setEng) open(chamHomeOf(cfg.engine)) }
            showTabs -> { showTabs = false }
            findOpen -> { closeFind() }
            full -> { full = false }
            !active.showHome && w != null && w.canGoBack() -> { w.goBack() }
            !active.showHome -> { active.showHome = true }
            else -> { onClose() }
        }
    }

    Box(Modifier.fillMaxSize().background(CBg).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().then(if (full) Modifier else Modifier.statusBarsPadding())) {
            if (!full) {
                Row(Modifier.fillMaxWidth().background(CBar).padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onClose) { Icon(Icons.Rounded.Close, contentDescription = "Close", tint = MT.fg) }
                    val secure = !active.showHome && active.url.startsWith("https://")
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(22.dp)).background(MT.c(0x1AFFFFFF)).border(1.dp, if (active.incognito) MT.c(0x66A78BFA) else MT.c(0x3334D399), RoundedCornerShape(22.dp)).padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(if (active.incognito) Icons.Rounded.VisibilityOff else if (secure) Icons.Rounded.Lock else Icons.Rounded.Search, contentDescription = null, tint = if (active.incognito) CPriv else if (secure) CAccent else CDim, modifier = Modifier.size(16.dp))
                        Box(Modifier.weight(1f).padding(start = 8.dp)) {
                            if (input.isEmpty()) Text(if (active.incognito) "Private: search or type an address" else "Search or type a web address", color = MT.c(0x66FFFFFF), fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            BasicTextField(value = input, onValueChange = { input = it }, singleLine = true, textStyle = TextStyle(color = MT.fg, fontSize = 14.sp), cursorBrush = SolidColor(CAccent),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go), keyboardActions = KeyboardActions(onGo = { open(input) }),
                                modifier = Modifier.fillMaxWidth().onFocusChanged { editing = it.isFocused })
                        }
                        if (editing && input.isNotEmpty()) Icon(Icons.Rounded.Close, contentDescription = "Clear", tint = CDim, modifier = Modifier.size(18.dp).clip(CircleShape).clickable { input = "" })
                    }
                    Box(Modifier.padding(start = 4.dp).size(40.dp).clip(RoundedCornerShape(10.dp)).clickable { focus.clearFocus(); showTabs = true }, contentAlignment = Alignment.Center) {
                        Box(Modifier.size(24.dp).border(1.5.dp, Color.White, RoundedCornerShape(6.dp)), contentAlignment = Alignment.Center) {
                            Text(if (tabs.size > 99) "99+" else tabs.size.toString(), color = MT.fg, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    IconButton(onClick = { focus.clearFocus(); menu = true }) { Icon(Icons.Rounded.MoreVert, contentDescription = "Menu", tint = MT.fg) }
                }
                if (!active.showHome && active.prog in 1..99) LinearProgressIndicator(progress = { progAnim }, color = CAccent, trackColor = MT.c(0x22FFFFFF), modifier = Modifier.fillMaxWidth().height(2.dp))
                if (findOpen && !active.showHome) Row(Modifier.fillMaxWidth().background(CBar).padding(horizontal = 10.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(MT.c(0x1AFFFFFF)).padding(horizontal = 12.dp, vertical = 8.dp)) {
                        if (findQ.isEmpty()) Text("Find in page", color = MT.c(0x66FFFFFF), fontSize = 14.sp)
                        BasicTextField(value = findQ, onValueChange = { q ->
                            findQ = q
                            val w = active.web
                            if (w != null) { w.setFindListener { a, n, _ -> findI = a; findN = n }; if (q.isEmpty()) { w.clearMatches(); findN = 0 } else w.findAllAsync(q) }
                        }, singleLine = true, textStyle = TextStyle(color = MT.fg, fontSize = 14.sp), cursorBrush = SolidColor(CAccent), modifier = Modifier.fillMaxWidth().focusRequester(findFocus))
                    }
                    Text(if (findN > 0) "${findI + 1}/$findN" else "0/0", color = CDim, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 8.dp))
                    IconButton(onClick = { active.web?.findNext(false) }) { Icon(Icons.Rounded.KeyboardArrowUp, contentDescription = "Previous match", tint = MT.fg) }
                    IconButton(onClick = { active.web?.findNext(true) }) { Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Next match", tint = MT.fg) }
                    IconButton(onClick = { closeFind() }) { Icon(Icons.Rounded.Close, contentDescription = "Close find", tint = MT.fg) }
                }
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                if (active.showHome) ChamHome(cfg.save, { v -> cfg.save = v; cfg.persist() }, { u -> open(u) }, Modifier.fillMaxSize(), active.incognito)
                else key(active.id) {
                    val t = active
                    AndroidView(factory = { c ->
                        val w = t.web ?: makeWeb(c, t, cfg, { tb, u, ti -> saveVisit(tb, u, ti) }, onFile).also { if (t.url.isNotEmpty()) it.loadUrl(t.url) }
                        (w.parent as? ViewGroup)?.removeView(w)
                        w
                    }, onRelease = { w -> (w.parent as? ViewGroup)?.removeView(w) }, modifier = Modifier.fillMaxSize())
                }
                if (full) Box(Modifier.align(Alignment.TopEnd).padding(12.dp).size(38.dp).clip(CircleShape).background(MT.c(0x88000000)).clickable { full = false }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.FullscreenExit, contentDescription = "Exit full screen", tint = MT.fg, modifier = Modifier.size(22.dp))
                }
            }
            if (!full) Row(Modifier.fillMaxWidth().background(CBar).navigationBarsPadding(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
                val w = active.web
                val onPage = !active.showHome
                val loading = onPage && active.prog in 1..99
                IconButton(onClick = { w?.goBack() }, enabled = onPage && active.canBack) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = if (onPage && active.canBack) Color.White else MT.c(0x44FFFFFF)) }
                IconButton(onClick = { w?.goForward() }, enabled = onPage && active.canFwd) { Icon(Icons.Rounded.ArrowForward, contentDescription = "Forward", tint = if (onPage && active.canFwd) Color.White else MT.c(0x44FFFFFF)) }
                IconButton(onClick = { if (loading) w?.stopLoading() else w?.reload() }, enabled = onPage) { Icon(if (loading) Icons.Rounded.Close else Icons.Rounded.Refresh, contentDescription = if (loading) "Stop" else "Refresh", tint = if (onPage) Color.White else MT.c(0x44FFFFFF)) }
                IconButton(onClick = { active.showHome = true; findOpen = false }) { Icon(Icons.Rounded.Home, contentDescription = "Home", tint = MT.fg) }
                IconButton(onClick = { newTab(false) }) { Icon(Icons.Rounded.Add, contentDescription = "New tab", tint = MT.fg) }
            }
        }
        if (showTabs) TabSwitcher(tabs, activeId, onPick = { t -> activeId = t.id; showTabs = false; findOpen = false }, onCloseTab = { t -> closeTab(t) }, onNew = { inc -> newTab(inc) }, onCloseAll = { tabs.toList().forEach { t -> closeTab(t) } }, onDone = { showTabs = false })
        if (showSettings) ChamSettings(cfg, tabs, onClose = { showSettings = false; if (setEng.isNotEmpty() && cfg.engine != setEng) open(chamHomeOf(cfg.engine)) }, onHistory = { showSettings = false; showHist = true })
        if (showHist) ChamHistory(onOpen = { u -> showHist = false; open(u) }, onClose = { showHist = false })
        ChamMenuSheet(menu, active.showHome, active.incognito, active.desktop, if (active.showHome) "" else active.title, if (active.showHome) "" else active.url, onDismiss = { menu = false }) { act ->
            menu = false
            when (act) {
                "new" -> { newTab(false) }
                "private" -> { newTab(true) }
                "history" -> { showHist = true }
                "share" -> { sharePage() }
                "copy" -> { clip.setText(AnnotatedString(active.url)); Toast.makeText(ctx, "Link copied", Toast.LENGTH_SHORT).show() }
                "find" -> { findOpen = true }
                "desktop" -> { desktopToggle() }
                "full" -> { full = true }
                "reload" -> { active.web?.reload() }
                "settings" -> { setEng = cfg.engine; showSettings = true }
                else -> { }
            }
        }
    }
}

@Composable
private fun TabSwitcher(tabs: List<ChamTab>, activeId: Int, onPick: (ChamTab) -> Unit, onCloseTab: (ChamTab) -> Unit, onNew: (Boolean) -> Unit, onCloseAll: () -> Unit, onDone: () -> Unit) {
    BackHandler { onDone() }
    Box(Modifier.fillMaxSize().background(CBg).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(tabs.size.toString() + (if (tabs.size == 1) " tab" else " tabs"), color = MT.fg, fontSize = 19.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f).padding(start = 10.dp))
                TextButton(onClick = onCloseAll) { Text("Close all", color = MT.c(0xFFFF8FA3)) }
                TextButton(onClick = onDone) { Text("Done", color = CAccent, fontWeight = FontWeight.Bold) }
            }
            LazyVerticalGrid(columns = GridCells.Fixed(2), contentPadding = PaddingValues(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                gridItems(tabs, key = { it.id }) { t ->
                    val on = t.id == activeId
                    val host = if (t.url.isEmpty()) "" else chamHost(t.url)
                    Column(Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(16.dp)).background(if (t.incognito) MT.c(0xFF1E1838) else MT.c(0xFF151A33)).border(if (on) 2.dp else 1.dp, if (on) CAccent else MT.c(0x22FFFFFF), RoundedCornerShape(16.dp)).clickable { onPick(t) }.padding(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(26.dp).clip(CircleShape).background(if (t.incognito) MT.c(0x55A78BFA) else MT.c(0x3334D399)), contentAlignment = Alignment.Center) {
                                Text(if (host.isEmpty()) "+" else host.take(1).uppercase(), color = MT.fg, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                            Spacer(Modifier.weight(1f))
                            Box(Modifier.size(28.dp).clip(CircleShape).clickable { onCloseTab(t) }, contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Close, contentDescription = "Close tab", tint = CDim, modifier = Modifier.size(18.dp)) }
                        }
                        Spacer(Modifier.height(10.dp))
                        Text(if (t.showHome || t.url.isEmpty()) "New tab" else t.title.ifBlank { host }, color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 3, overflow = TextOverflow.Ellipsis)
                        Spacer(Modifier.weight(1f))
                        Text(if (t.incognito) "Private" else if (host.isEmpty()) "Chameleon" else host, color = if (t.incognito) CPriv else CDim, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            Row(Modifier.fillMaxWidth().navigationBarsPadding().padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(14.dp)).background(Brush.horizontalGradient(listOf(MT.c(0xFF10B981), MT.c(0xFF34D399)))).clickable { onNew(false) }, horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.Add, contentDescription = null, tint = MT.fg)
                    Text("New tab", color = MT.fg, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 6.dp))
                }
                Row(Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(14.dp)).background(MT.c(0x33A78BFA)).border(1.dp, MT.c(0x66A78BFA), RoundedCornerShape(14.dp)).clickable { onNew(true) }, horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.VisibilityOff, contentDescription = null, tint = MT.c(0xFFC4B5FD))
                    Text("Private tab", color = MT.c(0xFFC4B5FD), fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 6.dp))
                }
            }
        }
    }
}

@Composable
private fun SetHead(t: String) { Text(t, color = CAccent, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 18.dp, bottom = 6.dp)) }

@Composable
private fun SetSwitch(title: String, sub: String, on: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, color = MT.fg, fontSize = 15.sp)
            Text(sub, color = CDim, fontSize = 12.sp)
        }
        Switch(checked = on, onCheckedChange = onChange, colors = SwitchDefaults.colors(checkedThumbColor = MT.fg, checkedTrackColor = CAccent))
    }
}

@Composable
private fun ChamSettings(cfg: ChamCfg, tabs: List<ChamTab>, onClose: () -> Unit, onHistory: () -> Unit) {
    val ctx = LocalContext.current
    var confirm by remember { mutableStateOf(false) }
    BackHandler { onClose() }
    Box(Modifier.fillMaxSize().background(CBg).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = MT.fg) }
                Text("Browser settings", color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 18.dp)) {
                SetHead("Search engine")
                listOf("chameleon" to "Chameleon Search (DWN)", "brave" to "Brave Search (private)", "ddg" to "DuckDuckGo (private)", "google" to "Google", "bing" to "Bing", "yahoo" to "Yahoo").forEach { (k, n) ->
                    Row(Modifier.fillMaxWidth().clickable { cfg.engine = k; cfg.persist() }.padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                        RadioButton(selected = cfg.engine == k, onClick = { cfg.engine = k; cfg.persist() }, colors = RadioButtonDefaults.colors(selectedColor = CAccent, unselectedColor = CDim))
                        Text(n, color = MT.fg, fontSize = 15.sp)
                    }
                }
                SetHead("Privacy")
                SetSwitch("Save history in my DWN space", "Pages you open are saved only in your own DWN. Private tabs never save history.", cfg.save) { v -> cfg.save = v; cfg.persist() }
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { onHistory() }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.History, contentDescription = null, tint = CDim, modifier = Modifier.size(20.dp))
                    Text("Open my history", color = MT.fg, fontSize = 15.sp, modifier = Modifier.padding(start = 10.dp))
                }
                SetSwitch("JavaScript", "Many websites need it. Turn it off to make pages lighter.", cfg.js) { v -> cfg.js = v; cfg.persist(); tabs.forEach { t -> t.web?.settings?.javaScriptEnabled = v; t.web?.reload() } }
                Text("Pop-ups are blocked automatically.", color = CDim, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp))
                SetHead("Text size: " + cfg.zoom + "%")
                Slider(value = cfg.zoom.toFloat(), onValueChange = { v -> cfg.zoom = ((v / 10f).toInt() * 10).coerceIn(80, 160) }, onValueChangeFinished = { cfg.persist(); tabs.forEach { t -> t.web?.settings?.textZoom = cfg.zoom } },
                    valueRange = 80f..160f, steps = 7, colors = SliderDefaults.colors(thumbColor = MT.fg, activeTrackColor = CAccent, inactiveTrackColor = MT.c(0x33FFFFFF)))
                SetHead("Clear data")
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MT.c(0x1AFF8FA3)).border(1.dp, MT.c(0x44FF8FA3), RoundedCornerShape(14.dp)).clickable { confirm = true }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.Delete, contentDescription = null, tint = MT.c(0xFFFF8FA3))
                    Text("Clear cookies, cache and site data", color = MT.c(0xFFFF8FA3), fontSize = 15.sp, modifier = Modifier.padding(start = 10.dp))
                }
                Spacer(Modifier.height(28.dp))
            }
        }
    }
    if (confirm) AlertDialog(onDismissRequest = { confirm = false },
        title = { Text("Clear browsing data?") },
        text = { Text("This removes cookies, cache and site data from Chameleon. You may be signed out of websites. Your DWN history is not affected.") },
        confirmButton = { TextButton(onClick = {
            confirm = false
            CookieManager.getInstance().removeAllCookies(null); CookieManager.getInstance().flush()
            WebStorage.getInstance().deleteAllData()
            tabs.forEach { t -> t.web?.clearCache(true) }
            Toast.makeText(ctx, "Browsing data cleared", Toast.LENGTH_SHORT).show()
        }) { Text("Clear") } },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } })
}

@Composable
private fun ChamHome(saveOn: Boolean, onToggle: (Boolean) -> Unit, onOpen: (String) -> Unit, modifier: Modifier, incognito: Boolean) {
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
                Text(if (incognito) "Private tab" else "Chameleon", color = MT.fg, fontSize = 30.sp, fontWeight = FontWeight.Bold)
                Text(if (incognito) "Pages you open in this tab are not saved to your history." else "The MILAN browser. Your history lives in your own space.", color = CDim, fontSize = 13.sp)
            }
        }
        item {
            if (incognito) Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(MT.c(0x22A78BFA)).border(1.dp, MT.c(0x55A78BFA), RoundedCornerShape(18.dp)).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(38.dp).clip(CircleShape).background(MT.c(0x33A78BFA)), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.VisibilityOff, contentDescription = null, tint = CPriv, modifier = Modifier.size(20.dp)) }
                Text("History is not saved in private tabs. Websites can still see your visit.", color = MT.fg, fontSize = 13.sp, modifier = Modifier.weight(1f).padding(horizontal = 12.dp))
            } else Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Brush.horizontalGradient(listOf(MT.c(0x2234D399), MT.c(0x227C3AED)))).border(1.dp, MT.c(0x3334D399), RoundedCornerShape(18.dp)).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(38.dp).clip(CircleShape).background(MT.c(0x3334D399)), contentAlignment = Alignment.Center) { Icon(Icons.Rounded.Lock, contentDescription = null, tint = CAccent, modifier = Modifier.size(20.dp)) }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text("Saved in your own DWN space", color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(if (saveOn) "Every page you open is stored only in your personal DWN, linked to your MILAN identity. Delete it any time." else "History is off. Pages you open now are not saved anywhere.", color = CDim, fontSize = 12.sp)
                }
                Switch(checked = saveOn, onCheckedChange = onToggle, colors = SwitchDefaults.colors(checkedThumbColor = MT.fg, checkedTrackColor = CAccent))
            }
        }
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                sites.forEach { (u, n) ->
                    Text(n, color = MT.fg, fontSize = 13.sp, textAlign = TextAlign.Center, maxLines = 1,
                        modifier = Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(MT.c(0x14FFFFFF)).clickable { onOpen(u) }.padding(vertical = 12.dp))
                }
            }
        }
        item { Text("Live news", color = MT.fg, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, top = 4.dp, bottom = 8.dp)) }
        if (loading) item { Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = CAccent) } }
        else if (news.isEmpty()) item { Text("News is not available right now.", color = CDim, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 20.dp)) }
        items(news, key = { it.id }) { n ->
            Row(Modifier.fillMaxWidth().clickable { onOpen(n.link) }.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(n.title, color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 3, overflow = TextOverflow.Ellipsis)
                    Text(n.source, color = CAccent, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
                }
                if (n.img) AsyncImage(model = Api.chamNewsImg(n.id), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.padding(start = 12.dp).size(width = 92.dp, height = 68.dp).clip(RoundedCornerShape(10.dp)).background(MT.c(0x22FFFFFF)))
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
                IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = MT.fg) }
                Text("History", color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                if (visits.isNotEmpty()) TextButton(onClick = { confirm = true }) { Text("Clear all", color = MT.c(0xFFFF8FA3)) }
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
                                    Text(v.title.ifBlank { chamHost(v.url) }, color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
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

/* MILAN-CHAMELEON-HOME: Chameleon opens on Chameleon Search, and every new tab starts there. */
private const val CS_HOME = "https://milanlife.in/search"

/* MILAN-CHAMELEON-ENGINE-HOME: the page that opens when someone picks a search engine in Chameleon settings. */
private fun chamHomeOf(engine: String): String = when (engine) {
    "google" -> "www.google.com"; "bing" -> "www.bing.com"; "yahoo" -> "search.yahoo.com"
    "brave" -> "search.brave.com"; "ddg" -> "duckduckgo.com"; else -> "milanlife.in/search"
}

/* MILAN-CHAM-MENU: every browser action in one premium sheet: spring slide-up, staggered tiles, press feedback;
   actions that need an open page stay visible but dim on the home screen. */
private data class ChamAct(val key: String, val label: String, val icon: ImageVector, val pageOnly: Boolean)

@Composable
private fun ChamMenuSheet(visible: Boolean, onHome: Boolean, incognito: Boolean, desktop: Boolean, title: String, url: String, onDismiss: () -> Unit, onAction: (String) -> Unit) {
    BackHandler(enabled = visible) { onDismiss() }
    val acts = listOf(
        ChamAct("new", "New tab", Icons.Rounded.Add, false),
        ChamAct("private", "Private tab", Icons.Rounded.VisibilityOff, false),
        ChamAct("history", "History", Icons.Rounded.History, false),
        ChamAct("share", "Share page", Icons.Rounded.Share, true),
        ChamAct("copy", "Copy link", Icons.Rounded.ContentCopy, true),
        ChamAct("find", "Find in page", Icons.Rounded.FindInPage, true),
        ChamAct("desktop", "Desktop site", Icons.Rounded.DesktopWindows, true),
        ChamAct("full", "Full screen", Icons.Rounded.Fullscreen, false),
        ChamAct("reload", "Reload", Icons.Rounded.Refresh, true),
        ChamAct("settings", "Settings", Icons.Rounded.Settings, false))
    val sheet = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    Box(Modifier.fillMaxSize()) {
        AnimatedVisibility(visible = visible, enter = fadeIn(tween(180)), exit = fadeOut(tween(160))) {
            Box(Modifier.fillMaxSize().background(MT.c(0x99000000)).clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { onDismiss() })
        }
        AnimatedVisibility(visible = visible, modifier = Modifier.align(Alignment.BottomCenter),
            enter = slideInVertically(spring(dampingRatio = 0.82f, stiffness = 420f)) { it } + fadeIn(tween(160)),
            exit = slideOutVertically(tween(200)) { it } + fadeOut(tween(160))) {
            Column(Modifier.fillMaxWidth().clip(sheet)
                .background(Brush.verticalGradient(listOf(MT.c(0xFF1B2040), MT.c(0xFF10132A))))
                .border(1.dp, if (incognito) MT.c(0x55A78BFA) else MT.c(0x3334D399), sheet)
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { }
                .navigationBarsPadding().padding(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 14.dp)) {
                Box(Modifier.align(Alignment.CenterHorizontally).size(width = 40.dp, height = 4.dp).clip(CircleShape).background(MT.c(0x44FFFFFF)))
                Spacer(Modifier.height(14.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(40.dp).clip(CircleShape).background(if (incognito) MT.c(0x33A78BFA) else MT.c(0x2634D399)), contentAlignment = Alignment.Center) {
                        Icon(if (incognito) Icons.Rounded.VisibilityOff else if (url.startsWith("https://")) Icons.Rounded.Lock else Icons.Rounded.Public, contentDescription = null, tint = if (incognito) CPriv else CAccent, modifier = Modifier.size(20.dp))
                    }
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text(if (onHome || url.isEmpty()) "Chameleon" else title.ifBlank { chamHost(url) }, color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(if (incognito) "Private tab, history is not saved" else if (onHome || url.isEmpty()) "Your history lives in your own DWN space" else chamHost(url), color = CDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                Spacer(Modifier.height(14.dp))
                acts.chunked(4).forEachIndexed { row, line ->
                    Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        line.forEachIndexed { col, a ->
                            ChamTile(a, !(a.pageOnly && onHome), a.key == "desktop" && desktop, visible, (row * 4 + col) * 28, Modifier.weight(1f)) { onAction(a.key) }
                        }
                        repeat(4 - line.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChamTile(a: ChamAct, enabled: Boolean, checked: Boolean, shown: Boolean, delayMs: Int, modifier: Modifier, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    var appear by remember { mutableStateOf(false) }
    LaunchedEffect(shown) { if (shown) { appear = false; delay(delayMs.toLong()); appear = true } }
    val enter by animateFloatAsState(if (appear) 1f else 0f, spring(dampingRatio = 0.7f, stiffness = 380f), label = "chamTileIn")
    val press by animateFloatAsState(if (pressed && enabled) 0.92f else 1f, spring(stiffness = 600f), label = "chamTilePress")
    val shape = RoundedCornerShape(18.dp)
    Column(modifier.graphicsLayer { val s = (0.86f + 0.14f * enter) * press; scaleX = s; scaleY = s; alpha = (if (enabled) 1f else 0.38f) * enter; translationY = (1f - enter) * 24f }
        .clip(shape)
        .background(if (checked) MT.c(0x2634D399) else MT.c(0x12FFFFFF))
        .border(1.dp, if (checked) MT.c(0x8834D399) else MT.c(0x1AFFFFFF), shape)
        .clickable(interactionSource = src, indication = null, enabled = enabled) { onClick() }
        .padding(vertical = 12.dp, horizontal = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(38.dp).clip(CircleShape).background(if (checked) MT.c(0x3334D399) else MT.c(0x14FFFFFF)), contentAlignment = Alignment.Center) {
            Icon(if (checked) Icons.Rounded.Check else a.icon, contentDescription = null, tint = if (checked) CAccent else MT.fg, modifier = Modifier.size(20.dp))
        }
        Spacer(Modifier.height(7.dp))
        Text(a.label, color = MT.fg, fontSize = 11.5.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center, maxLines = 2, lineHeight = 14.sp)
    }
}
