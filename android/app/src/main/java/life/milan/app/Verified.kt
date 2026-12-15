package life.milan.app

import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import kotlinx.coroutines.launch
import org.json.JSONObject

/* MILAN-VERIFIED: MILAN Verification (blue tick) - drawer screen, PayU in-app payment, tick on verified profile photos */
object VerifyNav { val open = mutableStateOf(false) }
object VerifiedNav { val dids = mutableStateOf<Set<String>>(emptySet()) }

suspend fun refreshVerified() { try { VerifiedNav.dids.value = Api.verifiedDids().toSet() } catch (e: Exception) { } }

@Composable
fun VerifiedTick(size: Dp, modifier: Modifier = Modifier) {
    val inf = rememberInfiniteTransition(label = "vt")
    val shine by inf.animateFloat(0.82f, 1f, infiniteRepeatable(tween(1400), RepeatMode.Reverse), label = "s")
    Box(modifier.size(size), contentAlignment = Alignment.Center) {
        Box(Modifier.size(size * 0.5f).clip(CircleShape).background(Color.White))
        Icon(Icons.Rounded.Verified, contentDescription = "Verified", tint = Color(0xFF1D9BF0).copy(alpha = shine), modifier = Modifier.size(size))
    }
}

@Composable
private fun Perk(text: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(24.dp).clip(CircleShape).background(Color(0x331D9BF0)), contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.Check, contentDescription = null, tint = Color(0xFF5AB8FF), modifier = Modifier.size(15.dp))
        }
        Text(text, color = Color.White, fontSize = 14.sp, modifier = Modifier.padding(start = 12.dp))
    }
}

@Composable
fun VerifyScreen(onAuthFail: () -> Unit, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var st by remember { mutableStateOf<JSONObject?>(null) }
    var phone by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    var waiting by remember { mutableStateOf(false) }
    var justDone by remember { mutableStateOf(false) }
    BackHandler { onBack() }
    suspend fun load() {
        try { val o = Api.verifiedStatus(); st = o; if (o.optBoolean("verified")) refreshVerified() }
        catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not load. Try again.") }
    }
    LaunchedEffect(Unit) { load() }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, ev ->
            if (ev == Lifecycle.Event.ON_RESUME && waiting) {
                waiting = false
                scope.launch {
                    val was = st?.optBoolean("verified") == true
                    load()
                    val now = st?.optBoolean("verified") == true
                    if (now && !was) justDone = true
                    else if (!now) err = if (StorageNav.lastResult.value == "failed") "Payment failed. No money was taken." else "Payment not completed. If money was deducted, your blue tick will appear within a few minutes."
                }
            }
        }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    fun checkout() {
        busy = true; err = ""
        scope.launch {
            try {
                val o = JSONObject(Api.verifyCheckout(phone.filter { it.isDigit() }))
                val action = o.optString("action"); val f = o.optJSONObject("fields")
                if (action.isEmpty() || f == null) throw Exception("Payment could not start.")
                val h = JSONObject(Api.payHandoff(JSONObject().put("action", action).put("fields", f)))
                val url = h.optString("url")
                if (!url.startsWith("https://")) throw Exception("Payment could not start.")
                StorageNav.lastResult.value = ""; waiting = true
                ctx.startActivity(Intent(ctx, PayActivity::class.java).putExtra("url", url))
            } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Payment could not start. Try again.") }
            busy = false
        }
    }
    val inf = rememberInfiniteTransition(label = "vs")
    val pulse by inf.animateFloat(0.94f, 1.06f, infiniteRepeatable(tween(1300), RepeatMode.Reverse), label = "p")
    val s = st
    val verified = s?.optBoolean("verified") == true
    val price = s?.optInt("price", 999) ?: 999
    val days = s?.optInt("days", 30) ?: 30
    val until = (s?.optString("verifiedUntil") ?: "").take(10)
    Box(Modifier.fillMaxSize().milanBg().pointerInput(Unit) {}) {
        Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState())) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("MILAN Verification", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            }
            Column(Modifier.fillMaxWidth().padding(horizontal = 22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Spacer(Modifier.height(18.dp))
                Box(Modifier.size(150.dp), contentAlignment = Alignment.Center) {
                    Box(Modifier.size(150.dp).graphicsLayer { scaleX = pulse; scaleY = pulse }.clip(CircleShape).background(Brush.radialGradient(listOf(Color(0x551D9BF0), Color(0x001D9BF0)))))
                    VerifiedTick(96.dp)
                }
                Spacer(Modifier.height(14.dp))
                Text(if (verified) "You are verified" else "Get the blue tick", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                Text(
                    if (verified) "Your blue tick is live" + (if (until.isNotEmpty()) " until $until." else ".") else "A premium blue tick on your MILAN profile photo.",
                    color = Muted, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp)
                )
                if (justDone) Text("Payment successful. Welcome to MILAN Verified.", color = Color(0xFF7CE0A3), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 10.dp))
                Spacer(Modifier.height(20.dp))
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color(0x12FFFFFF)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(22.dp)).padding(18.dp)
                ) {
                    Perk("Blue tick on your profile photo")
                    Perk("Shown wherever your photo appears: stories, comments, profile")
                    Perk("Your account stands out across MILAN")
                    Perk("Supports MILAN's privacy-first platform")
                }
                Spacer(Modifier.height(18.dp))
                Text("\u20B9$price \u00B7 $days days", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text(if (verified) "Renew to add $days more days." else "Renew any time to keep your tick.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp))
                Spacer(Modifier.height(14.dp))
                OutlinedTextField(
                    phone, { phone = it.filter { c -> c.isDigit() }.take(12) }, singleLine = true,
                    placeholder = { Text("Mobile number (for the payment receipt)", color = Muted) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White, unfocusedTextColor = Color.White, cursorColor = Color(0xFF5AB8FF),
                        focusedBorderColor = Color(0x885AB8FF), unfocusedBorderColor = Color(0x33FFFFFF),
                        focusedContainerColor = Color(0x14000000), unfocusedContainerColor = Color(0x14000000)
                    )
                )
                if (err.isNotEmpty()) Text(err, color = Color(0xFFFF7C8A), fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 10.dp))
                Spacer(Modifier.height(14.dp))
                Box(
                    Modifier.fillMaxWidth().height(54.dp).clip(RoundedCornerShape(27.dp))
                        .background(Brush.horizontalGradient(listOf(Color(0xFF1D9BF0), Color(0xFF7C3AED))))
                        .clickable(enabled = !busy && s != null) { checkout() },
                    contentAlignment = Alignment.Center
                ) { Text(if (busy) "Opening payment..." else if (verified) "Renew for \u20B9$price" else "Get verified for \u20B9$price", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold) }
                Text("Secure payment by PayU inside MILAN \u00B7 UPI, cards, net banking", color = Muted, fontSize = 11.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 10.dp, bottom = 40.dp))
            }
        }
    }
}
