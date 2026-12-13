package life.milan.app

import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

object StorageNav { val open = mutableStateOf(false); val lastResult = mutableStateOf("") }

private data class SPlan(val id: String, val name: String, val gb: Double, val price: Int, val days: Int)

private fun gbText(g: Double): String = if (g % 1.0 == 0.0) "${g.toInt()} GB" else "$g GB"
private fun rupees(n: Int): String = "\u20b9" + String.format("%,d", n)

private fun Modifier.sreveal(i: Int): Modifier = composed {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(120L + i * 80L); a.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = Spring.StiffnessLow)) }
    graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationY = (1f - a.value) * 40.dp.toPx() }
}

@Composable
private fun Tag(t: String) {
    Text(t, color = Color(0xFFC4B5FD), fontSize = 10.sp, fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(start = 8.dp).clip(RoundedCornerShape(50)).background(Color(0x297C3AED)).padding(horizontal = 8.dp, vertical = 2.dp))
}

@Composable
private fun PlanCard(p: SPlan, i: Int, selected: Boolean, current: Boolean, best: Boolean, onClick: () -> Unit) {
    val sc by animateFloatAsState(if (selected) 1.03f else 1f, spring(dampingRatio = 0.5f, stiffness = 300f), label = "pc")
    val bc by animateColorAsState(if (selected) Color(0xFFA78BFA) else Color(0x1FFFFFFF), tween(250), label = "bc")
    Row(
        Modifier.fillMaxWidth().sreveal(i).graphicsLayer { scaleX = sc; scaleY = sc }.clip(RoundedCornerShape(20.dp))
            .background(if (selected) Brush.linearGradient(listOf(Color(0x337C3AED), Color(0x2206B6D4))) else Brush.linearGradient(listOf(Color(0x0DFFFFFF), Color(0x0DFFFFFF))))
            .border(if (selected) 1.5.dp else 1.dp, bc, RoundedCornerShape(20.dp)).clickable(enabled = p.price > 0) { onClick() }.padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(56.dp).clip(RoundedCornerShape(16.dp)).background(Brush.linearGradient(listOf(Purple, Cyan))), contentAlignment = Alignment.Center) {
            Text(gbText(p.gb), color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp)
        }
        Column(Modifier.weight(1f).padding(start = 14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(p.name, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                if (best) Tag("BEST VALUE")
                if (current) Tag("CURRENT")
            }
            Text(if (p.price == 0) "Included with every account" else "Valid for " + (if (p.days == 365) "1 year" else "${p.days} days"), color = Muted, fontSize = 13.sp)
        }
        Text(if (p.price == 0) "Free" else rupees(p.price), color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun StorageScreen(onAuthFail: () -> Unit, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    val owner = remember(ctx) { var c: Context? = ctx; while (c is ContextWrapper && c !is LifecycleOwner) c = c.baseContext; c as? LifecycleOwner }
    var plans by remember { mutableStateOf<List<SPlan>?>(null) }
    var curPlan by remember { mutableStateOf("free") }
    var curGb by remember { mutableStateOf(1.5) }
    var expires by remember { mutableStateOf("") }
    var enabled by remember { mutableStateOf(true) }
    var sel by remember { mutableStateOf("plus10") }
    var err by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var done by remember { mutableStateOf("") }
    var waiting by remember { mutableStateOf(false) }
    var checking by remember { mutableStateOf(false) }
    var before by remember { mutableStateOf("") }
    var job by remember { mutableStateOf<Job?>(null) }

    suspend fun load(): Boolean {
        return try {
            val o = JSONObject(Api.billingPlans())
            val a = o.optJSONArray("plans") ?: JSONArray()
            plans = (0 until a.length()).map { a.getJSONObject(it) }.map { SPlan(it.optString("id"), it.optString("name"), it.optDouble("gb", 0.0), it.optInt("price"), it.optInt("days")) }
            enabled = o.optJSONObject("checkout")?.optBoolean("enabled", true) ?: true
            var cur: JSONObject? = o.optJSONObject("current")
            if (cur == null) for (k in o.keys()) { val v = o.optJSONObject(k); if (v != null && v.has("gb") && v.has("plan")) { cur = v; break } }
            if (cur == null && o.has("gb")) cur = o
            if (cur != null) { curPlan = cur.optString("plan", "free"); curGb = cur.optDouble("gb", 1.5); expires = if (cur.isNull("expires_at")) "" else cur.optString("expires_at").take(10) }
            true
        } catch (e: AuthException) { onAuthFail(); false } catch (e: Exception) { err = niceErr(e, "Could not load plans."); if (plans == null) plans = emptyList(); false }
    }
    LaunchedEffect(Unit) { load() }

    fun confirm() {
        job?.cancel(); checking = true; err = ""
        job = scope.launch {
            val r0 = StorageNav.lastResult.value
            StorageNav.lastResult.value = ""
            if (r0.isNotEmpty() && r0 != "success") { checking = false; done = "failure"; return@launch }
            var ok = false
            for (k in 0 until 8) {
                if (load() && "$curPlan|$expires" != before && curPlan != "free") { ok = true; break }
                delay(2000)
            }
            checking = false
            done = if (ok || r0 == "success") "success" else "pending"
        }
    }
    DisposableEffect(owner) {
        if (owner == null) return@DisposableEffect onDispose { }
        val obs = LifecycleEventObserver { _, ev -> if (ev == Lifecycle.Event.ON_RESUME && waiting) { waiting = false; confirm() } }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    BackHandler { when { done.isNotEmpty() -> done = ""; checking -> { job?.cancel(); checking = false }; else -> onBack() } }

    fun checkout() {
        busy = true; err = ""
        scope.launch {
            try {
                val o = JSONObject(Api.billingCheckout(sel))
                val action = o.optString("action"); val f = o.optJSONObject("fields")
                if (action.isEmpty() || f == null) throw Exception("Payment could not start.")
                val h = JSONObject(Api.payHandoff(JSONObject().put("action", action).put("fields", f)))
                val url = h.optString("url")
                if (!url.startsWith("https://")) throw Exception("Payment could not start.")
                before = "$curPlan|$expires"
                StorageNav.lastResult.value = ""
                waiting = true
                ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (e: AuthException) { waiting = false; onAuthFail() } catch (e: Exception) { waiting = false; err = niceErr(e, "Payment could not start. Try again.") }
            busy = false
        }
    }

    val inf = rememberInfiniteTransition(label = "st")
    val shine by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(2600, easing = LinearEasing)), label = "sh")
    val ring by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "ring")
    val fillA = remember { Animatable(0f) }
    LaunchedEffect(curGb) { fillA.animateTo((curGb / 10.0).toFloat().coerceIn(0.06f, 1f), spring(dampingRatio = 0.6f, stiffness = 90f)) }
    Box(Modifier.fillMaxSize().background(Bg)) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp)) {
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.Filled.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("Upgrade storage", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Box(Modifier.fillMaxWidth().sreveal(0), contentAlignment = Alignment.Center) {
                Canvas(Modifier.size(190.dp)) {
                    val st = Stroke(13.dp.toPx(), cap = StrokeCap.Round); val pad = 12.dp.toPx(); val tl = Offset(pad, pad); val sz = Size(size.width - 2 * pad, size.height - 2 * pad)
                    drawCircle(Brush.radialGradient(listOf(Color(0x447C3AED), Color.Transparent)), radius = size.minDimension / 2f)
                    drawArc(Color(0x22FFFFFF), 135f, 270f, false, topLeft = tl, size = sz, style = st)
                    drawArc(Brush.sweepGradient(listOf(Purple, Cyan, Purple)), 135f, 270f * fillA.value, false, topLeft = tl, size = sz, style = st)
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(gbText(curGb), color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
                    Text(if (curPlan == "free") "Free plan" else "Active until $expires", color = Muted, fontSize = 13.sp)
                }
            }
            Text("Choose more space", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp, bottom = 12.dp).sreveal(1))
            val list = plans
            if (list == null) Box(Modifier.fillMaxWidth().padding(30.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            else Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                list.forEachIndexed { i, p -> PlanCard(p, i + 2, sel == p.id, curPlan == p.id, p.id == "plus10") { sel = p.id } }
            }
            Column(Modifier.padding(top = 18.dp).sreveal(5), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("More room for reels, photos and stories", "Your space stays in your own DWN", "Valid for one year from the day you pay").forEach {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Check, contentDescription = null, tint = Cyan, modifier = Modifier.size(16.dp))
                        Text(it, color = Color(0xFFCBD5E1), fontSize = 14.sp, modifier = Modifier.padding(start = 8.dp))
                    }
                }
            }
            if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 13.sp, modifier = Modifier.padding(top = 12.dp))
            val sp = list?.firstOrNull { it.id == sel }
            val can = enabled && sp != null && sp.price > 0 && !busy && !checking
            val label = when { !enabled -> "Payments are paused right now"; sp == null || sp.price == 0 -> "Choose a plan"; sel == curPlan -> "Renew for " + rupees(sp.price); else -> "Pay " + rupees(sp.price) + " securely" }
            Box(
                Modifier.padding(top = 20.dp).fillMaxWidth().height(56.dp).sreveal(6).clip(RoundedCornerShape(16.dp))
                    .background(if (can) Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan)) else Brush.horizontalGradient(listOf(Color(0x33FFFFFF), Color(0x33FFFFFF))))
                    .drawWithContent { drawContent(); if (can) { val x = shine * size.width * 2.2f - size.width * 0.6f; drawRect(Brush.linearGradient(listOf(Color.Transparent, Color(0x55FFFFFF), Color.Transparent), start = Offset(x - 90f, 0f), end = Offset(x + 90f, size.height))) } }
                    .clickable(enabled = can) { checkout() },
                contentAlignment = Alignment.Center
            ) { if (busy) CircularProgressIndicator(color = Color.White, strokeWidth = 2.5.dp, modifier = Modifier.size(24.dp)) else Text(label, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold) }
            Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 30.dp).sreveal(7), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Lock, contentDescription = null, tint = Muted, modifier = Modifier.size(14.dp))
                Text("Opens PayU secure checkout \u00b7 UPI, Google Pay, cards", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(start = 6.dp))
            }
        }
        if (checking) {
            Box(Modifier.fillMaxSize().background(Color(0xEB050E2B)).pointerInput(Unit) {}, contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(28.dp)) {
                    Box(Modifier.size(150.dp), contentAlignment = Alignment.Center) {
                        Canvas(Modifier.fillMaxSize()) {
                            val w = 6.dp.toPx(); val st = Stroke(w, cap = StrokeCap.Round); val tl = Offset(w, w); val sz = Size(size.width - 2 * w, size.height - 2 * w)
                            drawArc(Color(0x22FFFFFF), 0f, 360f, false, topLeft = tl, size = sz, style = st)
                            drawArc(Brush.sweepGradient(listOf(Purple, Cyan, Purple)), ring * 360f, 110f, false, topLeft = tl, size = sz, style = st)
                        }
                        Icon(Icons.Outlined.Lock, contentDescription = null, tint = Color.White, modifier = Modifier.size(34.dp))
                    }
                    Text("Confirming your payment", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp))
                    Text("This takes a few seconds.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
                    Text("Cancel", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(top = 18.dp).clip(RoundedCornerShape(12.dp)).clickable { job?.cancel(); checking = false }.padding(12.dp))
                }
            }
        }
        if (done.isNotEmpty()) {
            val kind = done
            val accent = when (kind) { "success" -> Cyan; "pending" -> Color(0xFFFBBF24); else -> Color(0xFFF87171) }
            val grad = when (kind) { "success" -> listOf(Purple, Cyan); "pending" -> listOf(Color(0xFFF59E0B), Color(0xFFFBBF24)); else -> listOf(Color(0xFFEF4444), Color(0xFFF87171)) }
            val icon = when (kind) { "success" -> Icons.Filled.Check; "pending" -> Icons.Filled.Schedule; else -> Icons.Filled.Close }
            val title = when (kind) { "success" -> "Storage upgraded"; "pending" -> "Payment not confirmed yet"; else -> "Payment not completed" }
            val msg = when (kind) {
                "success" -> "Your new space is ready. It can take a minute to show everywhere."
                "pending" -> "If you completed the payment, your storage updates on its own in a few minutes. If you cancelled, you can try again any time."
                else -> "The payment did not go through. You can try again."
            }
            val pop = remember(kind) { Animatable(0f) }
            LaunchedEffect(kind) { pop.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 200f)) }
            Box(Modifier.fillMaxSize().background(Color(0xEB050E2B)).pointerInput(Unit) {}, contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(28.dp)) {
                    Box(Modifier.size(180.dp), contentAlignment = Alignment.Center) {
                        Canvas(Modifier.fillMaxSize()) {
                            for (k in 0..2) { val t = (ring + k / 3f) % 1f; drawCircle(accent.copy(alpha = (1f - t) * 0.5f), radius = size.minDimension / 2f * (0.35f + 0.65f * t), style = Stroke(2.dp.toPx())) }
                        }
                        Box(Modifier.size(88.dp).graphicsLayer { scaleX = pop.value; scaleY = pop.value }.clip(CircleShape).background(Brush.linearGradient(grad)), contentAlignment = Alignment.Center) {
                            Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(46.dp))
                        }
                    }
                    Text(title, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
                    Text(msg, color = Muted, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp))
                    Box(Modifier.padding(top = 22.dp).fillMaxWidth().height(52.dp).clip(RoundedCornerShape(16.dp)).background(Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan))).clickable { done = ""; scope.launch { load() } }, contentAlignment = Alignment.Center) {
                        Text("Done", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}
