package life.milan.app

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
                Text("Crypto prices read directly from Chainlink on Ethereum", color = MK_MUTED, fontSize = 11.sp, maxLines = 1)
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
                else -> StocksTab()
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

@Composable
private fun StocksTab() {
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(MK_CARD).padding(18.dp)) {
            Text("Indian and US shares are coming next", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Text("NIFTY 50, Sensex and the largest US companies will appear here once MILAN's licensed market data source is connected. Your stock watchlist will live in your own DWN, just like crypto.",
                color = MK_MUTED, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
        }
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
