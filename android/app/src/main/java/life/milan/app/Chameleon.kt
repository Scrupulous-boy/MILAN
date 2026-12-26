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
import androidx.webkit.ProfileStore
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.platform.LocalConfiguration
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
    var safe by mutableStateOf(p.getBoolean("safe_browsing", false))
    fun persist() { p.edit().putString("engine_v3", engine).putBoolean("js", js).putInt("zoom", zoom).putBoolean("save", save).putBoolean("safe_browsing", safe).apply() }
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
    if (tab.incognito && WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) runCatching { WebViewCompat.setProfile(w, CHAM_PRIVATE_PROFILE) }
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
    /* MILAN-CHAM-SHIELD: sites see a plain mobile browser, not the MILAN app; Google is asked about pages only with consent */
    val cleanUa = st.userAgentString.replace("; wv)", ")").replace(Regex("Version/\\d+(\\.\\d+)* "), "")
    st.userAgentString = cleanUa
    w.tag = cleanUa
    if (tab.desktop) st.userAgentString = DESKTOP_UA
    if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) runCatching { WebSettingsCompat.setRequestedWithHeaderOriginAllowList(st, emptySet()) }
    if (android.os.Build.VERSION.SDK_INT >= 26) st.safeBrowsingEnabled = cfg.safe
    CookieManager.getInstance().setAcceptThirdPartyCookies(w, false)
    st.setGeolocationEnabled(false)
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
    var siteInfo by remember { mutableStateOf(false) }
    var confirmClear by remember { mutableStateOf(false) }
    var showBm by remember { mutableStateOf(false) }
    var readerOn by remember { mutableStateOf(false) }
    var readerTitle by remember { mutableStateOf("") }
    var readerBody by remember { mutableStateOf("") }
    var speaking by remember { mutableStateOf(false) }
    var tts by remember { mutableStateOf<android.speech.tts.TextToSpeech?>(null) }
    val bms = remember { mutableStateListOf<Pair<String, String>>().apply { (prefs.getString("bookmarks", "") ?: "").split("\n").filter { it.contains('\t') }.forEach { val k = it.indexOf('\t'); add(it.substring(0, k) to it.substring(k + 1)) } } }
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
        scope.launch { runCatching { withContext(Dispatchers.IO) { Api.chamSaveEnc(ChamVault.seal(u, tt, System.currentTimeMillis())) } } }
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
        if (t.incognito && tabs.none { it.incognito }) chamWipePrivate()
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
    fun saveBms() { prefs.edit().putString("bookmarks", bms.joinToString("\n") { it.first + "\t" + it.second.replace("\n", " ").replace("\t", " ") }).apply() }
    fun toggleBm() {
        val u = active.url; if (!u.startsWith("http")) return
        val k = bms.indexOfFirst { it.first == u }
        if (k >= 0) { bms.removeAt(k); Toast.makeText(ctx, "Bookmark removed", Toast.LENGTH_SHORT).show() }
        else { bms.add(0, u to active.title.ifBlank { chamHost(u) }); Toast.makeText(ctx, "Bookmarked", Toast.LENGTH_SHORT).show() }
        saveBms()
    }
    fun clearSiteCookies(u: String) {
        val cm = CookieManager.getInstance(); val raw = cm.getCookie(u) ?: return; val host = Uri.parse(u).host ?: return
        raw.split(";").map { it.substringBefore("=").trim() }.filter { it.isNotEmpty() }.forEach { n ->
            cm.setCookie(u, "$n=; Max-Age=0; Path=/"); cm.setCookie(u, "$n=; Max-Age=0; Path=/; Domain=$host"); cm.setCookie(u, "$n=; Max-Age=0; Path=/; Domain=." + host.removePrefix("www."))
        }
        cm.flush()
    }
    fun readPage(then: (String, String) -> Unit) {
        val w = active.web ?: return
        w.evaluateJavascript(CHAM_READ_JS) { r ->
            val o = runCatching { org.json.JSONObject(r) }.getOrNull()
            val x = o?.optString("x").orEmpty().trim()
            if (x.isEmpty()) Toast.makeText(ctx, "There is no readable text on this page.", Toast.LENGTH_SHORT).show() else then(o?.optString("t").orEmpty(), x.take(60000))
        }
    }
    fun stopSpeak() { tts?.stop(); speaking = false }
    fun speak(text: String) {
        val chunks = text.chunked(3500)
        if (chunks.isEmpty()) return
        val go = { e: android.speech.tts.TextToSpeech ->
            e.setOnUtteranceProgressListener(object : android.speech.tts.UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) { if (utteranceId == "cham" + (chunks.size - 1)) speaking = false }
                @Deprecated("Deprecated in Java") override fun onError(utteranceId: String?) { speaking = false }
            })
            chunks.forEachIndexed { i, c -> e.speak(c, if (i == 0) android.speech.tts.TextToSpeech.QUEUE_FLUSH else android.speech.tts.TextToSpeech.QUEUE_ADD, null, "cham$i") }
            speaking = true
        }
        val cur = tts
        if (cur != null) { go(cur); return }
        var made: android.speech.tts.TextToSpeech? = null
        made = android.speech.tts.TextToSpeech(ctx) { st ->
            val e = made
            if (st == android.speech.tts.TextToSpeech.SUCCESS && e != null) { tts = e; go(e) } else Toast.makeText(ctx, "Text to speech is not available on this phone.", Toast.LENGTH_SHORT).show()
        }
    }
    DisposableEffect(Unit) { onDispose { tts?.stop(); tts?.shutdown() } }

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
            chamWipePrivate()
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
        if (readerOn) ChamReader(readerTitle, readerBody, speaking, onListen = { if (speaking) stopSpeak() else speak(readerBody) }, onClose = { readerOn = false })
        if (showBm) ChamBookmarks(bms, onOpen = { u -> showBm = false; open(u) }, onDelete = { b -> bms.remove(b); saveBms() }, onClose = { showBm = false })
        if (speaking && !readerOn) Row(Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 64.dp).clip(RoundedCornerShape(24.dp)).background(MT.c(0xFF1E2238)).border(1.dp, MT.c(0x3334D399), RoundedCornerShape(24.dp)).clickable { stopSpeak() }.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.GraphicEq, contentDescription = null, tint = CAccent, modifier = Modifier.size(18.dp))
            Text("Listening · tap to stop", color = MT.fg, fontSize = 13.sp, modifier = Modifier.padding(start = 8.dp))
        }
        ChamMenuPopup(menu, active.showHome, active.canBack, active.canFwd, bms.any { it.first == active.url }, active.desktop, active.incognito, onDismiss = { menu = false }) { act ->
            menu = false
            when (act) {
                "back" -> { active.web?.goBack() }
                "forward" -> { active.web?.goForward() }
                "bookmark" -> { toggleBm() }
                "site" -> { siteInfo = true }
                "reload" -> { active.web?.reload() }
                "new" -> { newTab(false) }
                "private" -> { newTab(true) }
                "history" -> { showHist = true }
                "clear" -> { confirmClear = true }
                "downloads" -> { try { ctx.startActivity(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { Toast.makeText(ctx, "Downloads could not be opened.", Toast.LENGTH_SHORT).show() } }
                "bookmarks" -> { showBm = true }
                "tabs" -> { showTabs = true }
                "share" -> { sharePage() }
                "find" -> { findOpen = true }
                "translate" -> { val u = active.url; if (u.startsWith("http")) open("https://translate.google.com/translate?sl=auto&tl=" + java.util.Locale.getDefault().language + "&u=" + java.net.URLEncoder.encode(u, "UTF-8")) }
                "listen" -> { readPage { _, x -> speak(x) } }
                "reader" -> { readPage { ti, x -> readerTitle = ti; readerBody = x; readerOn = true } }
                "desktop" -> { desktopToggle() }
                "full" -> { full = true }
                "settings" -> { setEng = cfg.engine; showSettings = true }
                "help" -> { open("https://milanlife.in/contact") }
                else -> { }
            }
        }
        if (siteInfo) {
            val su = active.url
            val ck = remember(su) { (CookieManager.getInstance().getCookie(su) ?: "").split(";").count { it.contains("=") } }
            AlertDialog(onDismissRequest = { siteInfo = false },
                icon = { Icon(if (su.startsWith("https://")) Icons.Rounded.Lock else Icons.Rounded.Info, contentDescription = null) },
                title = { Text(chamHost(su)) },
                text = { Text((if (su.startsWith("https://")) "Connection is secure. Information you send to this site is encrypted." else "Connection is not secure. Do not enter passwords or payment details on this site.") + "\n\nCookies stored by this site: " + ck + "\nJavaScript: " + (if (cfg.js) "on" else "off")) },
                confirmButton = { TextButton(onClick = { siteInfo = false }) { Text("Done") } },
                dismissButton = { TextButton(onClick = { clearSiteCookies(su); siteInfo = false; Toast.makeText(ctx, "Cookies for this site were cleared", Toast.LENGTH_SHORT).show(); active.web?.reload() }) { Text("Clear cookies") } })
        }
        if (confirmClear) AlertDialog(onDismissRequest = { confirmClear = false },
            title = { Text("Delete browsing data?") },
            text = { Text("This removes cookies, cache and site data from Chameleon. You may be signed out of websites. Your DWN history stays; clear it from History.") },
            confirmButton = { TextButton(onClick = { confirmClear = false; CookieManager.getInstance().removeAllCookies(null); CookieManager.getInstance().flush(); WebStorage.getInstance().deleteAllData(); tabs.forEach { tb -> tb.web?.clearCache(true); tb.web?.clearHistory() }; Toast.makeText(ctx, "Browsing data deleted", Toast.LENGTH_SHORT).show() }) { Text("Delete") } },
            dismissButton = { TextButton(onClick = { confirmClear = false }) { Text("Cancel") } })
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
                SetSwitch("Google Safe Browsing", "Off: Chameleon never asks Google about the sites you open. On: Google checks pages for phishing and malware.", cfg.safe) { v -> cfg.safe = v; cfg.persist(); if (android.os.Build.VERSION.SDK_INT >= 26) tabs.forEach { t -> t.web?.settings?.safeBrowsingEnabled = v } }
                Text("Sites do not see that you use the MILAN app. Third-party cookies and location requests are blocked. Private tabs use separate storage that is wiped when they close, on phones that support it.", color = CDim, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp))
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
        val r = runCatching { withContext(Dispatchers.IO) { chamLoadHistory() } }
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

/* MILAN-CHAM-CHROME: the browser menu laid out like Chrome on Android: a round icon row (back, forward, bookmark,
   page info, reload) and grouped actions with dividers, opening from the top-right corner with a spring scale. */
private const val CHAM_READ_JS = "(function(){var a=document.querySelector('article')||document.querySelector('main')||document.body;return {t:document.title||'',x:(a&&a.innerText)||''};})()"

private class ChamRow(val key: String, val label: String, val icon: ImageVector, val pageOnly: Boolean, val check: Boolean? = null)

@Composable
private fun ChamMenuPopup(visible: Boolean, onHome: Boolean, canBack: Boolean, canFwd: Boolean, bookmarked: Boolean, desktop: Boolean, incognito: Boolean, onDismiss: () -> Unit, onAction: (String) -> Unit) {
    BackHandler(enabled = visible) { onDismiss() }
    val groups = listOf(
        listOf(ChamRow("new", "New tab", Icons.Rounded.AddBox, false), ChamRow("private", "New private tab", Icons.Rounded.VisibilityOff, false)),
        listOf(ChamRow("history", "History", Icons.Rounded.History, false), ChamRow("clear", "Delete browsing data", Icons.Rounded.DeleteOutline, false), ChamRow("site", "Site controls", Icons.Rounded.Tune, true)),
        listOf(ChamRow("downloads", "Downloads", Icons.Rounded.Download, false), ChamRow("bookmarks", "Bookmarks", Icons.Rounded.Star, false), ChamRow("tabs", "Recent tabs", Icons.Rounded.Devices, false)),
        listOf(ChamRow("share", "Share…", Icons.Rounded.Share, true), ChamRow("find", "Find in page", Icons.Rounded.FindInPage, true), ChamRow("translate", "Translate…", Icons.Rounded.Translate, true),
            ChamRow("listen", "Listen to this page", Icons.Rounded.PlayCircleOutline, true), ChamRow("reader", "Show Reading mode", Icons.Rounded.MenuBook, true),
            ChamRow("desktop", "Desktop site", Icons.Rounded.DesktopWindows, true, desktop), ChamRow("full", "Full screen", Icons.Rounded.Fullscreen, false)),
        listOf(ChamRow("settings", "Settings", Icons.Rounded.Settings, false), ChamRow("help", "Help and feedback", Icons.Rounded.HelpOutline, false)))
    val maxH = (LocalConfiguration.current.screenHeightDp * 0.82f).dp
    Box(Modifier.fillMaxSize()) {
        if (visible) Box(Modifier.fillMaxSize().clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { onDismiss() })
        AnimatedVisibility(visible = visible, modifier = Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(top = 6.dp, end = 8.dp),
            enter = scaleIn(spring(dampingRatio = 0.8f, stiffness = 520f), initialScale = 0.82f, transformOrigin = TransformOrigin(1f, 0f)) + fadeIn(tween(140)),
            exit = scaleOut(tween(140), targetScale = 0.9f, transformOrigin = TransformOrigin(1f, 0f)) + fadeOut(tween(120))) {
            val shape = RoundedCornerShape(24.dp)
            Column(Modifier.width(292.dp).heightIn(max = maxH).shadow(18.dp, shape).clip(shape).background(MT.c(0xFF1E2238)).border(1.dp, MT.c(0x1FFFFFFF), shape)
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { }
                .verticalScroll(rememberScrollState()).padding(vertical = 10.dp)) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    ChamRound(Icons.Rounded.ArrowBack, "Back", !onHome && canBack) { onAction("back") }
                    ChamRound(Icons.Rounded.ArrowForward, "Forward", !onHome && canFwd) { onAction("forward") }
                    ChamRound(if (bookmarked) Icons.Rounded.Star else Icons.Rounded.StarBorder, "Bookmark", !onHome && !incognito, tint = if (bookmarked) MT.c(0xFF8AB4F8) else null) { onAction("bookmark") }
                    ChamRound(Icons.Rounded.Info, "Page info", !onHome) { onAction("site") }
                    ChamRound(Icons.Rounded.Refresh, "Reload", !onHome) { onAction("reload") }
                }
                Spacer(Modifier.height(6.dp))
                groups.forEachIndexed { gi, g ->
                    if (gi > 0) HorizontalDivider(Modifier.padding(horizontal = 18.dp, vertical = 6.dp), color = MT.c(0x22FFFFFF))
                    g.forEach { r -> ChamLine(r, !(r.pageOnly && onHome)) { onAction(r.key) } }
                }
            }
        }
    }
}

@Composable
private fun ChamRound(icon: ImageVector, desc: String, enabled: Boolean, tint: Color? = null, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.88f else 1f, spring(stiffness = 700f), label = "chamRound")
    Box(Modifier.size(48.dp).graphicsLayer { scaleX = sc; scaleY = sc; alpha = if (enabled) 1f else 0.38f }.clip(CircleShape).background(MT.c(0x14FFFFFF))
        .clickable(interactionSource = src, indication = null, enabled = enabled) { onClick() }, contentAlignment = Alignment.Center) {
        Icon(icon, contentDescription = desc, tint = tint ?: MT.fg, modifier = Modifier.size(22.dp))
    }
}

@Composable
private fun ChamLine(r: ChamRow, enabled: Boolean, onClick: () -> Unit) {
    val c = r.check
    Row(Modifier.fillMaxWidth().clickable(enabled = enabled) { onClick() }.padding(horizontal = 18.dp, vertical = 13.dp).graphicsLayer { alpha = if (enabled) 1f else 0.38f }, verticalAlignment = Alignment.CenterVertically) {
        Icon(r.icon, contentDescription = null, tint = MT.c(0xFFE3E3E8), modifier = Modifier.size(24.dp))
        Text(r.label, color = MT.fg, fontSize = 16.sp, modifier = Modifier.weight(1f).padding(start = 18.dp))
        if (c != null) Box(Modifier.size(22.dp).clip(RoundedCornerShape(5.dp)).background(if (c) MT.c(0xFF8AB4F8) else Color.Transparent).border(2.dp, if (c) MT.c(0xFF8AB4F8) else MT.c(0xFFC4C7C5), RoundedCornerShape(5.dp)), contentAlignment = Alignment.Center) {
            if (c) Icon(Icons.Rounded.Check, contentDescription = null, tint = MT.c(0xFF0B0D1A), modifier = Modifier.size(16.dp))
        }
    }
}

@Composable
private fun ChamReader(title: String, body: String, speaking: Boolean, onListen: () -> Unit, onClose: () -> Unit) {
    BackHandler { onClose() }
    var size by remember { mutableIntStateOf(18) }
    Box(Modifier.fillMaxSize().background(MT.c(0xFF0F1222)).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.Close, contentDescription = "Close reading mode", tint = MT.fg) }
                Text("Reading mode", color = MT.fg, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                TextButton(onClick = { size = (size - 2).coerceAtLeast(14) }) { Text("A-", color = MT.fg, fontSize = 15.sp) }
                TextButton(onClick = { size = (size + 2).coerceAtMost(28) }) { Text("A+", color = MT.fg, fontSize = 15.sp) }
                IconButton(onClick = onListen) { Icon(if (speaking) Icons.Rounded.Stop else Icons.Rounded.VolumeUp, contentDescription = "Listen", tint = CAccent) }
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).navigationBarsPadding().padding(horizontal = 22.dp, vertical = 8.dp)) {
                if (title.isNotBlank()) Text(title, color = MT.fg, fontSize = (size + 8).sp, fontWeight = FontWeight.Bold, lineHeight = (size + 14).sp)
                Spacer(Modifier.height(16.dp))
                Text(body, color = MT.c(0xFFDADCE6), fontSize = size.sp, lineHeight = (size * 1.65f).sp)
                Spacer(Modifier.height(40.dp))
            }
        }
    }
}

@Composable
private fun ChamBookmarks(list: List<Pair<String, String>>, onOpen: (String) -> Unit, onDelete: (Pair<String, String>) -> Unit, onClose: () -> Unit) {
    BackHandler { onClose() }
    Box(Modifier.fillMaxSize().background(CBg).clickable(enabled = false) {}) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = MT.fg) }
                Text("Bookmarks", color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Row(Modifier.padding(horizontal = 20.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Lock, contentDescription = null, tint = CAccent, modifier = Modifier.size(14.dp))
                Text("Saved only on this phone.", color = CAccent, fontSize = 12.sp, modifier = Modifier.padding(start = 6.dp))
            }
            if (list.isEmpty()) Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                Text("No bookmarks yet. Tap the star in the menu to save a page.", color = CDim, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(24.dp))
            } else LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(vertical = 8.dp)) {
                items(list, key = { it.first }) { b ->
                    Row(Modifier.fillMaxWidth().clickable { onOpen(b.first) }.padding(start = 16.dp, end = 4.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(36.dp).clip(CircleShape).background(MT.c(0x2634D399)), contentAlignment = Alignment.Center) {
                            Text(chamHost(b.first).take(1).uppercase(), color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        }
                        Column(Modifier.weight(1f).padding(start = 12.dp)) {
                            Text(b.second, color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(chamHost(b.first), color = CDim, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        IconButton(onClick = { onDelete(b) }) { Icon(Icons.Rounded.Delete, contentDescription = "Remove bookmark", tint = CDim) }
                    }
                }
            }
        }
    }
}

/* MILAN-CHAM-SHIELD: private tabs live in their own WebView profile; its cookies and site storage are wiped when the last private tab closes */
private const val CHAM_PRIVATE_PROFILE = "milan-private"
private fun chamWipePrivate() {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) return
    runCatching { val pr = ProfileStore.getInstance().getProfile(CHAM_PRIVATE_PROFILE) ?: return; pr.cookieManager.removeAllCookies(null); pr.webStorage.deleteAllData() }
}

/* MILAN-CHAM-E2E: history is sealed on the phone with AES-256-GCM; the key is created in the Android Keystore and never leaves this device */
private object ChamVault {
    private const val ALIAS = "milan_chameleon_history_v1"
    private const val B64 = android.util.Base64.NO_WRAP or android.util.Base64.URL_SAFE
    private fun key(): javax.crypto.SecretKey {
        val ks = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(ALIAS, null) as? javax.crypto.SecretKey)?.let { return it }
        val g = javax.crypto.KeyGenerator.getInstance(android.security.keystore.KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        g.init(android.security.keystore.KeyGenParameterSpec.Builder(ALIAS, android.security.keystore.KeyProperties.PURPOSE_ENCRYPT or android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build())
        return g.generateKey()
    }
    fun seal(url: String, title: String, ms: Long): String {
        val c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
        c.init(javax.crypto.Cipher.ENCRYPT_MODE, key())
        val plain = org.json.JSONObject().put("u", url).put("t", title).put("ms", ms).toString().toByteArray(Charsets.UTF_8)
        return "v1." + android.util.Base64.encodeToString(c.iv + c.doFinal(plain), B64)
    }
    fun open(s: String): Triple<String, String, Long>? = runCatching {
        val raw = android.util.Base64.decode(s.removePrefix("v1."), B64)
        val c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
        c.init(javax.crypto.Cipher.DECRYPT_MODE, key(), javax.crypto.spec.GCMParameterSpec(128, raw, 0, 12))
        val o = org.json.JSONObject(String(c.doFinal(raw, 12, raw.size - 12), Charsets.UTF_8))
        Triple(o.optString("u"), o.optString("t"), o.optLong("ms"))
    }.getOrNull()
}

/* Reads history, decrypting on the phone; any older readable record is re-saved encrypted and its plain copy deleted. */
private suspend fun chamLoadHistory(): List<ChamVisit> {
    val arr = Api.chamHistoryRaw()
    val out = ArrayList<ChamVisit>()
    for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        val id = o.optString("id")
        val enc = o.optString("enc")
        if (enc.isNotEmpty()) { ChamVault.open(enc)?.let { (u, ti, ms) -> out.add(ChamVisit(id, u, ti, ms)) }; continue }
        val u = o.optString("url"); if (u.isEmpty()) continue
        val ti = o.optString("title"); val ms = o.optLong("ms")
        val newId = runCatching { val n = Api.chamSaveEnc(ChamVault.seal(u, ti, ms)); if (n.isNotEmpty()) Api.chamDelete(id); n }.getOrNull()
        out.add(ChamVisit(if (newId.isNullOrEmpty()) id else newId, u, ti, ms))
    }
    return out.sortedByDescending { it.ms }
}
