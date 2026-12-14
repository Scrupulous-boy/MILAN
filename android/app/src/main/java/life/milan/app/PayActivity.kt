package life.milan.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView

/* MILAN-INAPP-PAY: PayU checkout inside the app (no external browser). UPI apps open and return here. */
class PayActivity : Activity() {
    private var web: WebView? = null
    private var done = false
    private var sub: TextView? = null

    private fun dp(v: Int): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val url = intent?.getStringExtra("url") ?: ""
        if (!url.startsWith("https://")) { finish(); return }
        window.statusBarColor = Color.parseColor("#0B0B12")
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.parseColor("#0B0B12")) }
        val bar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(16), dp(10), dp(8), dp(10)) }
        val texts = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        texts.addView(TextView(this).apply { text = "Secure payment"; setTextColor(Color.WHITE); setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); typeface = Typeface.DEFAULT_BOLD })
        val s = TextView(this).apply { text = "Connecting to PayU..."; setTextColor(Color.parseColor("#99FFFFFF")); setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f) }
        sub = s
        texts.addView(s)
        bar.addView(texts, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        bar.addView(TextView(this).apply { text = "Close"; setTextColor(Color.parseColor("#FF7CA8")); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); typeface = Typeface.DEFAULT_BOLD; setPadding(dp(12), dp(8), dp(12), dp(8)); setOnClickListener { close("") } })
        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        val w = WebView(this)
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.useWideViewPort = true
        w.settings.loadWithOverviewMode = true
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true)
        w.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = handle(view, request.url.toString())
            override fun onPageStarted(view: WebView, u: String, favicon: Bitmap?) { if (!handle(view, u)) sub?.text = "Connecting to PayU..." }
            override fun onPageFinished(view: WebView, u: String) { sub?.text = "PayU secure checkout inside MILAN" }
        }
        root.addView(w, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        web = w
        setContentView(root)
        w.loadUrl(url)
    }

    private fun result(u: Uri): String? {
        if (u.scheme == "milanlife" && u.host == "pay") return u.getQueryParameter("r") ?: ""
        val h = u.host ?: return null
        if (h != "milanlife.in" && !h.endsWith(".milanlife.in")) return null
        return u.getQueryParameter("pay")
    }

    private fun handle(v: WebView, s: String): Boolean {
        val u = try { Uri.parse(s) } catch (e: Exception) { return false }
        val r = try { result(u) } catch (e: Exception) { null }
        if (r != null) { v.stopLoading(); close(r); return true }
        val sc = u.scheme ?: return false
        if (sc == "http" || sc == "https" || sc == "about" || sc == "data" || sc == "javascript" || sc == "blob") return false
        try {
            val i = if (sc == "intent") Intent.parseUri(s, Intent.URI_INTENT_SCHEME).apply { addCategory(Intent.CATEGORY_BROWSABLE); component = null; selector = null } else Intent(Intent.ACTION_VIEW, u)
            startActivity(i)
        } catch (e: Exception) {
            try { val f = Intent.parseUri(s, Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url"); if (f != null && f.startsWith("https://")) v.loadUrl(f) } catch (e2: Exception) { }
        }
        return true
    }

    private fun close(r: String) {
        if (done) return
        done = true
        StorageNav.lastResult.value = r
        finish()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (!done) { done = true; StorageNav.lastResult.value = "" }
        super.onBackPressed()
    }

    override fun onDestroy() {
        web?.let { (it.parent as? ViewGroup)?.removeView(it); it.stopLoading(); it.destroy() }
        web = null
        super.onDestroy()
    }
}
