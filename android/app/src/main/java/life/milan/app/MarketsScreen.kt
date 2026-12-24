package life.milan.app

import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarBorder
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/* MILAN-MARKETS: crypto prices read on-chain from Chainlink by MILAN's server; watchlist and portfolio stored only in the user's own DWN */
object MarketsNav { val open = mutableStateOf(false) }

data class Coin(val sym: String, val name: String, val price: Double, val change: Double?, val points: List<Double>)
data class Holding(val sym: String, val qty: Double, val buy: Double)

private val MK_BG = Color(0xFF0B0D1A)
private val MK_CARD = Color(0xFF141826)
private val MK_UP = Color(0xFF22C55E)
private val MK_DOWN = Color(0xFFEF4444)
private val MK_MUTED = Color(0x99FFFFFF)

private fun usd(v: Double): String = "$" + (if (kotlin.math.abs(v) >= 1) String.format(Locale.US, "%,.2f", v) else String.format(Locale.US, "%.4f", v))
private fun pct(v: Double): String = (if (v >= 0) "+" else "") + String.format(Locale.US, "%.2f", v) + "%"
private fun signedUsd(v: Double): String = (if (v >= 0) "+" else "-") + usd(kotlin.math.abs(v))
private fun trimNum(v: Double): String = if (v == Math.floor(v)) String.format(Locale.US, "%.0f", v) else String.format(Locale.US, "%.6f", v).trimEnd('0').trimEnd('.')

private fun parseCoins(s: String): Pair<List<Coin>, String> {
    val o = JSONObject(s); val a = o.optJSONArray("items") ?: JSONArray()
    val list = (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { x ->
        val p = x.optJSONArray("points") ?: JSONArray()
        Coin(x.optString("sym"), x.optString("name"), x.optDouble("price", 0.0), if (x.isNull("change24h")) null else x.optDouble("change24h"), (0 until p.length()).map { p.optDouble(it) })
    } }
    return list to (if (o.isNull("updatedAt")) "" else o.optString("updatedAt"))
}
private fun parsePortfolio(s: String): Pair<List<String>, List<Holding>> {
    val o = JSONObject(s); val w = o.optJSONArray("watch") ?: JSONArray(); val h = o.optJSONArray("holdings") ?: JSONArray()
    return (0 until w.length()).map { w.optString(it) } to (0 until h.length()).mapNotNull { i -> h.optJSONObject(i)?.let { Holding(it.optString("sym"), it.optDouble("qty"), it.optDouble("buy")) } }
}
private fun portfolioJson(w: List<String>, h: List<Holding>): JSONObject = JSONObject().put("watch", JSONArray(w))
    .put("holdings", JSONArray().apply { h.forEach { put(JSONObject().put("sym", it.sym).put("qty", it.qty).put("buy", it.buy)) } })

@Composable
fun MarketsScreen(onAuthFail: () -> Unit, onClose: () -> Unit) {
    BackHandler(onBack = onClose)
    val scope = rememberCoroutineScope()
    var tab by remember { mutableIntStateOf(0) }
    var coins by remember { mutableStateOf<List<Coin>?>(null) }
    var updated by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    var watch by remember { mutableStateOf<List<String>>(emptyList()) }
    var holds by remember { mutableStateOf<List<Holding>>(emptyList()) }
    var pfLoaded by remember { mutableStateOf(false) }
    var addFor by remember { mutableStateOf<Coin?>(null) }
    LaunchedEffect(Unit) {
        try { val p = parsePortfolio(Api.marketsPortfolio()); watch = p.first; holds = p.second; pfLoaded = true } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { pfLoaded = true }
        while (true) {
            try {
                val r = parseCoins(Api.marketsCrypto()); coins = r.first; updated = r.second
                err = if (r.first.isEmpty()) "Prices are being read from the blockchain. Try again in a minute." else ""
            } catch (e: AuthException) { onAuthFail(); break } catch (e: Exception) { if (coins == null) err = "Could not load prices." }
            delay(60000)
        }
    }
    fun save(w: List<String>, h: List<Holding>) {
        watch = w; holds = h
        scope.launch { try { Api.saveMarketsPortfolio(portfolioJson(w, h)) } catch (e: Exception) { err = "Could not save to your DWN." } }
    }
    Column(Modifier.fillMaxSize().background(MK_BG)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(48.dp).clip(CircleShape).clickable(onClick = onClose), contentAlignment = Alignment.Center) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Column(Modifier.weight(1f)) {
                Text("Markets", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("Crypto on-chain via Chainlink. Shares via licensed market data.", color = MK_MUTED, fontSize = 11.sp, maxLines = 1)
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
            listOf("Crypto", "Portfolio", "Stocks").forEachIndexed { i, l ->
                Box(Modifier.padding(end = 8.dp).clip(RoundedCornerShape(20.dp)).background(if (tab == i) Color.White else Color(0x1FFFFFFF)).clickable { tab = i }.padding(horizontal = 16.dp, vertical = 8.dp)) {
                    Text(l, color = if (tab == i) Color(0xFF111827) else Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when (tab) {
                0 -> CryptoTab(coins, err, watch, onStar = { s -> save(if (s in watch) watch - s else watch + s, holds) }, onAdd = { addFor = it })
                1 -> PortfolioTab(coins, holds, pfLoaded, onRemove = { h -> save(watch, holds - h) }, onAdd = { tab = 0 })
                else -> StocksTab(watch, onStar = { s -> save(if (s in watch) watch - s else watch + s, holds) }, onAuthFail = onAuthFail)
            }
        }
        Text("For information only. Not investment advice. MILAN is not a broker." + (if (updated.isNotEmpty()) "  Updated " + updated.take(16).replace("T", " ") + " UTC" else ""),
            color = Color(0x66FFFFFF), fontSize = 10.sp, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
    }
    addFor?.let { c -> AddHoldingDialog(c, onDismiss = { addFor = null }) { q, b -> addFor = null; save(watch, holds + Holding(c.sym, q, b)) } }
}

@Composable
private fun CryptoTab(coins: List<Coin>?, err: String, watch: List<String>, onStar: (String) -> Unit, onAdd: (Coin) -> Unit) {
    if (coins == null) { Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { if (err.isEmpty()) CircularProgressIndicator(color = Color.White) else Text(err, color = MK_MUTED) }; return }
    val withCh = coins.filter { it.change != null && it.sym != "USDT" && it.sym != "USDC" }
    val gain = withCh.sortedByDescending { it.change }.take(3)
    val lose = withCh.sortedBy { it.change }.take(3)
    val sorted = coins.sortedWith(compareByDescending<Coin> { it.sym in watch })
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp)) {
        if (withCh.isNotEmpty()) item {
            Row(Modifier.fillMaxWidth()) {
                MoverCard("Top gainers", gain, Modifier.weight(1f)); Spacer(Modifier.width(10.dp)); MoverCard("Top losers", lose, Modifier.weight(1f))
            }
            Spacer(Modifier.height(12.dp))
        }
        if (err.isNotEmpty()) item { Text(err, color = MK_MUTED, fontSize = 13.sp, modifier = Modifier.padding(vertical = 8.dp)) }
        items(sorted, key = { it.sym }) { c -> CoinRow(c, c.sym in watch, { onStar(c.sym) }) { onAdd(c) } }
        item { Text("Tap a coin to add it to your portfolio. Star it to keep it at the top.", color = Color(0x66FFFFFF), fontSize = 11.sp, modifier = Modifier.padding(vertical = 10.dp)) }
    }
}

@Composable
private fun MoverCard(title: String, list: List<Coin>, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(MK_CARD).padding(12.dp)) {
        Text(title, color = MK_MUTED, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        list.forEach { c ->
            val ch = c.change ?: 0.0
            Row(Modifier.fillMaxWidth().padding(top = 6.dp)) {
                Text(c.sym, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                Text(pct(ch), color = if (ch >= 0) MK_UP else MK_DOWN, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun CoinRow(c: Coin, starred: Boolean, onStar: () -> Unit, onTap: () -> Unit) {
    val ch = c.change
    val col = if (ch == null) MK_MUTED else if (ch >= 0) MK_UP else MK_DOWN
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(14.dp)).background(MK_CARD).clickable(onClick = onTap).padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(38.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF22D3EE)))), contentAlignment = Alignment.Center) {
            Text(c.sym.take(4), color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
        Column(Modifier.weight(1f).padding(start = 10.dp)) {
            Text(c.name, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
            Text(c.sym, color = MK_MUTED, fontSize = 12.sp)
        }
        Spark(c.points, col, Modifier.size(60.dp, 26.dp))
        Column(Modifier.padding(start = 10.dp).width(92.dp), horizontalAlignment = Alignment.End) {
            Text(usd(c.price), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
            Text(if (ch == null) "24h \u2026" else pct(ch), color = col, fontSize = 12.sp)
        }
        Box(Modifier.padding(start = 4.dp).size(34.dp).clip(CircleShape).clickable(onClick = onStar), contentAlignment = Alignment.Center) {
            MIcon(if (starred) Icons.Rounded.Star else Icons.Rounded.StarBorder, contentDescription = "Watchlist", tint = if (starred) Color(0xFFFACC15) else MK_MUTED, modifier = Modifier.size(20.dp))
        }
    }
}

@Composable
private fun Spark(p: List<Double>, color: Color, modifier: Modifier) {
    Canvas(modifier) {
        if (p.size < 2) return@Canvas
        val mn = p.min(); val mx = p.max(); val r = if (mx - mn == 0.0) 1.0 else mx - mn
        val path = Path()
        p.forEachIndexed { i, v ->
            val x = size.width * i / (p.size - 1)
            val y = (size.height * (1 - (v - mn) / r)).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, color, style = Stroke(width = 2.dp.toPx()))
    }
}

@Composable
private fun PortfolioTab(coins: List<Coin>?, holds: List<Holding>, loaded: Boolean, onRemove: (Holding) -> Unit, onAdd: () -> Unit) {
    val price = (coins ?: emptyList()).associate { it.sym to it.price }
    val value = holds.sumOf { (price[it.sym] ?: 0.0) * it.qty }
    val cost = holds.sumOf { it.buy * it.qty }
    val pl = value - cost
    val plp = if (cost > 0) pl / cost * 100 else 0.0
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp)) {
        item {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0xFF2A1858), Color(0xFF0B1A2E)))).padding(18.dp)) {
                Text("Portfolio value", color = MK_MUTED, fontSize = 12.sp)
                Text(usd(value), color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold)
                if (holds.isNotEmpty()) Text(signedUsd(pl) + "  (" + pct(plp) + ")", color = if (pl >= 0) MK_UP else MK_DOWN, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Text("Saved only in your own DWN", color = MK_MUTED, fontSize = 11.sp, modifier = Modifier.padding(top = 6.dp))
            }
            Spacer(Modifier.height(12.dp))
        }
        if (!loaded) item { Text("Loading your portfolio\u2026", color = MK_MUTED) }
        else if (holds.isEmpty()) item {
            Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("No holdings yet", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Text("Open Crypto, tap a coin and add what you hold.", color = MK_MUTED, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
                TextButton(onClick = onAdd) { Text("Go to Crypto", color = Color(0xFF60A5FA), fontWeight = FontWeight.Bold) }
            }
        }
        items(holds) { h ->
            val now = price[h.sym]
            val v = (now ?: 0.0) * h.qty
            val p = if (now == null) 0.0 else (now - h.buy) * h.qty
            val pp = if (h.buy > 0 && now != null) (now - h.buy) / h.buy * 100 else 0.0
            Row(Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(14.dp)).background(MK_CARD).padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(h.sym, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Text(trimNum(h.qty) + " @ " + usd(h.buy), color = MK_MUTED, fontSize = 12.sp)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(usd(v), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(signedUsd(p) + " (" + pct(pp) + ")", color = if (p >= 0) MK_UP else MK_DOWN, fontSize = 12.sp)
                }
                Box(Modifier.padding(start = 6.dp).size(32.dp).clip(CircleShape).clickable { onRemove(h) }, contentAlignment = Alignment.Center) {
                    MIcon(Icons.Rounded.Close, contentDescription = "Remove", tint = MK_MUTED, modifier = Modifier.size(18.dp))
                }
            }
        }
    }
}

data class StockQ(val key: String, val sym: String, val name: String, val exchange: String, val currency: String, val price: Double, val change: Double,
                  val open: Double, val high: Double, val low: Double, val prev: Double, val volume: Double, val w52l: Double, val w52h: Double)
data class StockHit(val sym: String, val name: String, val exchange: String, val country: String, val locked: Boolean = false)

private val US_EX = setOf("NASDAQ", "NYSE", "NYSE ARCA", "NYSE AMERICAN", "AMEX", "CBOE", "BATS", "OTC")
private fun stockEx(exchange: String): String = if (exchange.uppercase() in US_EX) "" else exchange.uppercase().replace(" ", "")
private fun dnum(o: JSONObject, k: String): Double = if (o.isNull(k)) Double.NaN else o.optDouble(k, Double.NaN)
private fun parseQ(x: JSONObject): StockQ = StockQ(x.optString("key"), x.optString("sym"), x.optString("name"), x.optString("exchange"), x.optString("currency"),
    dnum(x, "price"), dnum(x, "change"), dnum(x, "open"), dnum(x, "high"), dnum(x, "low"), dnum(x, "prev"), dnum(x, "volume"), dnum(x, "w52low"), dnum(x, "w52high"))
private fun money(v: Double, cur: String): String {
    if (v.isNaN()) return "-"
    val n = String.format(Locale.US, "%,.2f", v)
    return when (cur) { "USD" -> "$" + n; "INR" -> "\u20B9" + n; "" -> n; else -> "$n $cur" }
}
private fun mkCompact(v: Double): String = when {
    v.isNaN() -> "-"; v >= 1e12 -> String.format(Locale.US, "%.2fT", v / 1e12); v >= 1e9 -> String.format(Locale.US, "%.2fB", v / 1e9)
    v >= 1e6 -> String.format(Locale.US, "%.2fM", v / 1e6); v >= 1e3 -> String.format(Locale.US, "%.1fK", v / 1e3); else -> String.format(Locale.US, "%.0f", v)
}

@Composable
private fun StocksTab(watch: List<String>, onStar: (String) -> Unit, onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<StockQ>?>(null) }
    var note by remember { mutableStateOf("") }
    var q by remember { mutableStateOf("") }
    var hits by remember { mutableStateOf<List<StockHit>?>(null) }
    var searching by remember { mutableStateOf(false) }
    var open by remember { mutableStateOf<Pair<String, String>?>(null) }
    val extra = watch.filter { it.startsWith("S:") }.map { it.removePrefix("S:") }.joinToString(",")
    LaunchedEffect(extra) {
        while (true) {
            try {
                val o = JSONObject(Api.marketsStocks(extra)); val a = o.optJSONArray("items") ?: JSONArray()
                list = (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { parseQ(it) } }; note = o.optString("note")
            } catch (e: AuthException) { onAuthFail(); break } catch (e: Exception) { if (list == null) note = "Could not load shares." }
            delay(60000)
        }
    }
    fun search() {
        val s = q.trim(); if (s.isEmpty()) { hits = null; return }
        searching = true
        scope.launch {
            try {
                val o = JSONObject(Api.marketsSearch(s)); val a = o.optJSONArray("items") ?: JSONArray()
                hits = (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { StockHit(it.optString("sym"), it.optString("name"), it.optString("exchange"), it.optString("country"), locked = it.optBoolean("locked")) } }
            } catch (e: Exception) { hits = emptyList() }
            searching = false
        }
    }
    val l = list
    val moving = (l ?: emptyList()).filter { !it.change.isNaN() }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(value = q, onValueChange = { q = it.take(30) }, placeholder = { Text("Search HCL, TCS, Tesla\u2026") }, singleLine = true, modifier = Modifier.weight(1f))
                TextButton(onClick = { search() }) { Text("Search", color = Color(0xFF60A5FA), fontWeight = FontWeight.Bold) }
            }
            Spacer(Modifier.height(8.dp))
        }
        val h = hits
        if (h != null) {
            if (searching) item { CircularProgressIndicator(Modifier.padding(12.dp).size(24.dp), color = Color.White, strokeWidth = 2.dp) }
            else if (h.isEmpty()) item { Text("No companies found.", color = MK_MUTED, modifier = Modifier.padding(vertical = 8.dp)) }
            items(h, key = { "h:" + it.sym + ":" + it.exchange }) { hit ->
                Row(Modifier.fillMaxWidth().padding(vertical = 3.dp).clip(RoundedCornerShape(12.dp)).background(MK_CARD).clickable(enabled = !hit.locked) { open = hit.sym to stockEx(hit.exchange) }.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(hit.name, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                        Text(hit.sym + " \u00b7 " + hit.exchange + (if (hit.country.isNotEmpty()) " \u00b7 " + hit.country else ""), color = MK_MUTED, fontSize = 12.sp)
                        if (hit.locked) Text("Available with MILAN's upgraded market data plan", color = Color(0xFFFBBF24), fontSize = 11.sp)
                    }
                }
            }
            item { TextButton(onClick = { hits = null; q = "" }) { Text("Close search", color = MK_MUTED) } }
        }
        if (moving.size >= 4) item {
            Row(Modifier.fillMaxWidth().padding(top = 4.dp)) {
                StockMovers("Top gainers", moving.sortedByDescending { it.change }.take(3), Modifier.weight(1f)); Spacer(Modifier.width(10.dp))
                StockMovers("Top losers", moving.sortedBy { it.change }.take(3), Modifier.weight(1f))
            }
            Spacer(Modifier.height(10.dp))
        }
        if (note.isNotEmpty()) item { Text(note, color = MK_MUTED, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp)) }
        if (l == null) item { Box(Modifier.fillMaxWidth().padding(30.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Color.White) } }
        else items(l.sortedWith(compareByDescending<StockQ> { ("S:" + it.key) in watch }), key = { "s:" + it.key }) { s ->
            val col = if (s.change.isNaN()) MK_MUTED else if (s.change >= 0) MK_UP else MK_DOWN
            Row(Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(14.dp)).background(MK_CARD).clickable { open = s.sym to (if (s.key.contains(":")) s.key.substringAfter(":") else "") }.padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(s.name, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                    Text(s.sym + " \u00b7 " + s.exchange, color = MK_MUTED, fontSize = 12.sp)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(money(s.price, s.currency), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(if (s.change.isNaN()) "-" else pct(s.change), color = col, fontSize = 12.sp)
                }
                Box(Modifier.padding(start = 4.dp).size(34.dp).clip(CircleShape).clickable { onStar("S:" + s.key) }, contentAlignment = Alignment.Center) {
                    val st = ("S:" + s.key) in watch
                    MIcon(if (st) Icons.Rounded.Star else Icons.Rounded.StarBorder, contentDescription = "Watchlist", tint = if (st) Color(0xFFFACC15) else MK_MUTED, modifier = Modifier.size(20.dp))
                }
            }
        }
        item { Text("US shares are live on MILAN's current market data plan. Shares on NSE and BSE arrive with the upgraded plan. Your watchlist is saved only in your own DWN.", color = Color(0x66FFFFFF), fontSize = 11.sp, modifier = Modifier.padding(vertical = 10.dp)) }
    }
    open?.let { (sym, ex) ->
        val key = if (ex.isEmpty()) sym else "$sym:$ex"
        StockDetail(sym, ex, ("S:" + key) in watch, onStar = { onStar("S:" + key) }) { open = null }
    }
}

@Composable
private fun StockMovers(title: String, list: List<StockQ>, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(MK_CARD).padding(12.dp)) {
        Text(title, color = MK_MUTED, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        list.forEach { s ->
            Row(Modifier.fillMaxWidth().padding(top = 6.dp)) {
                Text(s.sym, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), maxLines = 1)
                Text(pct(s.change), color = if (s.change >= 0) MK_UP else MK_DOWN, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun StockDetail(sym: String, ex: String, starred: Boolean, onStar: () -> Unit, onClose: () -> Unit) {
    var range by remember { mutableStateOf("1M") }
    var q by remember { mutableStateOf<StockQ?>(null) }
    var pts by remember { mutableStateOf<List<Double>>(emptyList()) }
    var span by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(true) }
    LaunchedEffect(range) {
        busy = true; err = ""; pts = emptyList(); span = ""
        var tries = 0
        while (true) {
            var again = false
            try {
                val o = JSONObject(Api.marketsStock(sym, ex, range))
                if (o.has("error")) err = o.optString("message").ifEmpty { "This share is not available right now." }
                else {
                    o.optJSONObject("quote")?.let { q = parseQ(it) }
                    val a = o.optJSONArray("points") ?: JSONArray(); val p = (0 until a.length()).map { a.optDouble(it) }.filter { !it.isNaN() }
                    if (p.size >= 2) { pts = p; span = if (o.optString("from").isNotEmpty()) o.optString("from").take(16) + "  \u2192  " + o.optString("to").take(16) else "" }
                    again = o.optBoolean("busy", p.size < 2)
                }
            } catch (e: Exception) { if (tries >= 2) err = "Could not load this share."; again = tries < 2 }
            tries++
            if (!again || tries >= 8) break
            delay(8000)
        }
        if (pts.size < 2 && err.isEmpty()) err = "The chart could not load right now. Please try again in a moment."
        busy = false
    }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().background(MK_BG).verticalScroll(rememberScrollState())) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(48.dp).clip(CircleShape).clickable(onClick = onClose), contentAlignment = Alignment.Center) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Column(Modifier.weight(1f)) {
                    Text(q?.name ?: sym, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                    Text(sym + (q?.exchange?.let { " \u00b7 $it" } ?: (if (ex.isNotEmpty()) " \u00b7 $ex" else "")), color = MK_MUTED, fontSize = 12.sp)
                }
                Box(Modifier.size(44.dp).clip(CircleShape).clickable(onClick = onStar), contentAlignment = Alignment.Center) {
                    MIcon(if (starred) Icons.Rounded.Star else Icons.Rounded.StarBorder, contentDescription = "Watchlist", tint = if (starred) Color(0xFFFACC15) else Color.White)
                }
            }
            val qq = q
            val col = if (qq == null || qq.change.isNaN()) MK_MUTED else if (qq.change >= 0) MK_UP else MK_DOWN
            if (qq != null) Column(Modifier.padding(horizontal = 18.dp)) {
                Text(money(qq.price, qq.currency), color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Bold)
                if (!qq.change.isNaN()) Text(pct(qq.change) + " today", color = col, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
                listOf("1D", "1W", "1M", "1Y", "5Y").forEach { r ->
                    Box(Modifier.padding(end = 8.dp).clip(RoundedCornerShape(16.dp)).background(if (range == r) Color.White else Color(0x1FFFFFFF)).clickable { range = r }.padding(horizontal = 14.dp, vertical = 7.dp)) {
                        Text(r, color = if (range == r) Color(0xFF111827) else Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            Box(Modifier.fillMaxWidth().height(230.dp).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                if (busy) CircularProgressIndicator(color = Color.White)
                else if (pts.size >= 2) BigChart(pts, if (pts.last() >= pts.first()) MK_UP else MK_DOWN, Modifier.fillMaxSize())
                else Text(if (err.isNotEmpty()) err else "No chart for this range yet.", color = MK_MUTED, fontSize = 13.sp, modifier = Modifier.padding(16.dp))
            }
            if (span.isNotEmpty()) Text(span, color = Color(0x66FFFFFF), fontSize = 11.sp, modifier = Modifier.padding(horizontal = 18.dp, vertical = 4.dp))
            if (qq != null) Column(Modifier.padding(16.dp).clip(RoundedCornerShape(16.dp)).background(MK_CARD).padding(14.dp)) {
                StatRow("Open", money(qq.open, qq.currency), "Prev close", money(qq.prev, qq.currency))
                StatRow("Day high", money(qq.high, qq.currency), "Day low", money(qq.low, qq.currency))
                StatRow("52W high", money(qq.w52h, qq.currency), "52W low", money(qq.w52l, qq.currency))
                StatRow("Volume", mkCompact(qq.volume), "Currency", qq.currency.ifEmpty { "-" })
            }
            if (err.isNotEmpty() && qq == null) Text(err, color = MK_MUTED, fontSize = 14.sp, modifier = Modifier.padding(18.dp))
            Text("For information only. Not investment advice. MILAN is not a broker.", color = Color(0x66FFFFFF), fontSize = 10.sp, modifier = Modifier.padding(18.dp))
        }
    }
}

@Composable
private fun StatRow(l1: String, v1: String, l2: String, v2: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        Column(Modifier.weight(1f)) { Text(l1, color = MK_MUTED, fontSize = 12.sp); Text(v1, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
        Column(Modifier.weight(1f)) { Text(l2, color = MK_MUTED, fontSize = 12.sp); Text(v2, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold) }
    }
}

@Composable
private fun BigChart(p: List<Double>, color: Color, modifier: Modifier) {
    Canvas(modifier) {
        if (p.size < 2) return@Canvas
        val mn = p.min(); val mx = p.max(); val r = if (mx - mn == 0.0) 1.0 else mx - mn
        val line = Path(); val fill = Path()
        p.forEachIndexed { i, v ->
            val x = size.width * i / (p.size - 1)
            val y = (size.height * 0.92f * (1 - (v - mn) / r)).toFloat() + size.height * 0.04f
            if (i == 0) { line.moveTo(x, y); fill.moveTo(x, size.height); fill.lineTo(x, y) } else { line.lineTo(x, y); fill.lineTo(x, y) }
        }
        fill.lineTo(size.width, size.height); fill.close()
        drawPath(fill, Brush.verticalGradient(listOf(color.copy(alpha = 0.35f), Color.Transparent)))
        drawPath(line, color, style = Stroke(width = 2.5.dp.toPx()))
    }
}

@Composable
private fun AddHoldingDialog(c: Coin, onDismiss: () -> Unit, onAdd: (Double, Double) -> Unit) {
    var q by remember { mutableStateOf("") }
    var b by remember { mutableStateOf(String.format(Locale.US, if (c.price >= 1) "%.2f" else "%.4f", c.price)) }
    var e by remember { mutableStateOf("") }
    AlertDialog(onDismissRequest = onDismiss, title = { Text("Add " + c.name) },
        text = {
            Column {
                OutlinedTextField(value = q, onValueChange = { q = it.filter { ch -> ch.isDigit() || ch == '.' }.take(18) }, label = { Text("Quantity") }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                OutlinedTextField(value = b, onValueChange = { b = it.filter { ch -> ch.isDigit() || ch == '.' }.take(18) }, label = { Text("Buy price (USD)") }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), modifier = Modifier.padding(top = 8.dp))
                if (e.isNotEmpty()) Text(e, color = MK_DOWN, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                Text("Saved only in your own DWN.", fontSize = 11.sp, modifier = Modifier.padding(top = 8.dp))
            }
        },
        confirmButton = { TextButton(onClick = {
            val qq = q.toDoubleOrNull(); val bb = b.toDoubleOrNull()
            if (qq == null || qq <= 0 || bb == null || bb < 0) e = "Enter a valid quantity and price." else onAdd(qq, bb)
        }) { Text("Add") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } })
}
