package life.milan.app

/* MILAN-ONDC-CHECKOUT: buy ONDC products inside MILAN Shopping: the seller's price and delivery time, a delivery address (remembered on
   this phone), the order, and My ONDC orders with status and cancel. While MILAN is on ONDC's pre-production network the server opens
   this only to MILAN admins; everyone else sees that it is arriving in a future update. */

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

object OndcNav {
    val item = mutableStateOf<ShopItem?>(null)
    val orders = mutableStateOf(false)
    fun open(p: ShopItem) { item.value = p }
    fun close() { item.value = null; orders.value = false }
}

@Composable
private fun OndcTop(title: String, onClose: () -> Unit) {
    Row(Modifier.fillMaxWidth().statusBarsPadding().padding(start = 18.dp, end = 6.dp, top = 10.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, color = MT.fg, fontSize = 19.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
        TextButton(onClick = onClose) { Text("Close", color = MT.fg) }
    }
}

@Composable
private fun OCard(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp).clip(RoundedCornerShape(18.dp)).background(MT.c(0x1A7C3AED)).padding(14.dp), content = content)
}

@Composable
private fun OField(label: String, value: String, number: Boolean = false, onChange: (String) -> Unit) {
    OutlinedTextField(value = value, onValueChange = onChange, label = { Text(label) }, singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = if (number) KeyboardType.Number else KeyboardType.Text),
        modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp))
}

@Composable
private fun OQuote(v: JSONObject) {
    val q = v.optJSONObject("quote") ?: return
    val lines = q.optJSONArray("lines") ?: JSONArray()
    OCard {
        for (i in 0 until lines.length()) {
            val l = lines.optJSONObject(i) ?: continue
            Row(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                Text(l.optString("title"), color = MT.fg, fontSize = 13.sp, modifier = Modifier.weight(1f))
                Text("\u20B9" + l.optString("value"), color = MT.fg, fontSize = 13.sp)
            }
        }
        Spacer(Modifier.height(6.dp))
        Row(Modifier.fillMaxWidth()) {
            Text("Total", color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            Text("\u20B9" + q.optString("total"), color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        }
        val tat = v.optString("tat")
        if (tat.isNotEmpty()) Text("Delivery time from the seller: " + tat, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
    }
}

@Composable
fun OndcCheckoutScreen(onAuthFail: () -> Unit) {
    val p = OndcNav.item.value ?: return
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { ctx.getSharedPreferences("milan_ondc_address", Context.MODE_PRIVATE) }
    var enabled by remember(p.id) { mutableStateOf<Boolean?>(null) }
    var note by remember(p.id) { mutableStateOf("") }
    var qty by remember(p.id) { mutableIntStateOf(1) }
    var pin by remember { mutableStateOf(prefs.getString("pin", "560001") ?: "560001") }
    var name by remember { mutableStateOf(prefs.getString("name", "") ?: "") }
    var phone by remember { mutableStateOf(prefs.getString("phone", "") ?: "") }
    var house by remember { mutableStateOf(prefs.getString("house", "") ?: "") }
    var building by remember { mutableStateOf(prefs.getString("building", "") ?: "") }
    var locality by remember { mutableStateOf(prefs.getString("locality", "") ?: "") }
    var city by remember { mutableStateOf(prefs.getString("city", "Bengaluru") ?: "Bengaluru") }
    var region by remember { mutableStateOf(prefs.getString("state", "Karnataka") ?: "Karnataka") }
    var txn by remember(p.id) { mutableStateOf("") }
    var view by remember(p.id) { mutableStateOf<JSONObject?>(null) }
    var busy by remember(p.id) { mutableStateOf(false) }
    var err by remember(p.id) { mutableStateOf("") }
    LaunchedEffect(p.id) {
        try { val r = Api.ondcCheckout(); enabled = r.optBoolean("enabled"); note = r.optString("note") }
        catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (e: AuthException) { onAuthFail() }
        catch (e: Exception) { enabled = false; note = "Could not reach MILAN. Try again." }
    }
    LaunchedEffect(txn, busy) {
        while (txn.isNotEmpty() && busy) {
            delay(1000)
            try {
                val v = Api.ondcOrder(txn); view = v
                if (!v.optBoolean("busy")) { busy = false; err = v.optString("error") }
            } catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: AuthException) { busy = false; onAuthFail() } catch (e: Exception) { }
        }
    }
    fun run(block: suspend () -> JSONObject) {
        busy = true; err = ""
        scope.launch {
            try {
                val r = block()
                if (!r.optBoolean("ok")) { busy = false; err = r.optString("error").ifEmpty { "Something went wrong. Try again." } }
                else { val t = r.optString("txn"); if (t.isNotEmpty()) txn = t }
            } catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: AuthException) { busy = false; onAuthFail() } catch (e: Exception) { busy = false; err = "Could not reach MILAN. Try again." }
        }
    }
    val v = view
    val phase = v?.optString("phase") ?: "start"
    Box(Modifier.fillMaxSize().background(MT.cur.bg)) {
        Column(Modifier.fillMaxSize()) {
            OndcTop(if (phase == "placed") "Order placed" else "Buy on ONDC") { OndcNav.close() }
            Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
                OCard {
                    Text(p.title, color = MT.fg, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    Text(p.sellerName, color = Muted, fontSize = 13.sp)
                }
                when (enabled) {
                    null -> Text("Checking...", color = Muted, modifier = Modifier.padding(8.dp))
                    false -> {
                        Text(note.ifEmpty { "Buying ONDC products inside MILAN is arriving in a future MILAN update." }, color = MT.fg, modifier = Modifier.padding(vertical = 12.dp))
                        ProfileButton("Close", Modifier.fillMaxWidth()) { OndcNav.close() }
                    }
                    else -> {
                        if (note.isNotEmpty()) Text(note, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp))
                        when (phase) {
                            "placed", "cancelled" -> {
                                OCard {
                                    Text(if (phase == "cancelled") "Order cancelled" else "Your order is placed", color = MT.fg, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                                    Text("Order " + (v?.optString("order_id") ?: ""), color = Muted, fontSize = 13.sp)
                                    Text("Status: " + (v?.optString("state") ?: ""), color = MT.fg, fontSize = 14.sp)
                                }
                                if (v != null) OQuote(v)
                                ProfileButton("My ONDC orders", Modifier.fillMaxWidth(), primary = true) { OndcNav.orders.value = true }
                            }
                            "ready" -> {
                                if (v != null) OQuote(v)
                                Text(if (v?.optString("payment") == "cod") "Payment: cash on delivery." else "Payment: test payment on ONDC's test network (no real money).", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(vertical = 6.dp))
                                ProfileButton(if (busy) "Placing your order..." else "Place order", Modifier.fillMaxWidth(), primary = true) {
                                    if (!busy) run { Api.ondcPlace(JSONObject().put("txn", txn)) }
                                }
                            }
                            "quoted" -> {
                                if (v != null) OQuote(v)
                                Text("Delivery address", color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp, bottom = 2.dp))
                                OField("Full name", name) { name = it.take(60) }
                                OField("Phone (10 digits)", phone, true) { phone = it.filter { c -> c.isDigit() }.take(10) }
                                OField("House or flat number", house) { house = it.take(60) }
                                OField("Building or area", building) { building = it.take(80) }
                                OField("Street or locality", locality) { locality = it.take(80) }
                                OField("City", city) { city = it.take(40) }
                                OField("State", region) { region = it.take(40) }
                                Text("Pincode " + pin, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(vertical = 4.dp))
                                ProfileButton(if (busy) "Sending your address..." else "Continue", Modifier.fillMaxWidth(), primary = true) {
                                    if (!busy) {
                                        if (name.isBlank() || phone.length != 10 || house.isBlank() || locality.isBlank() || city.isBlank() || region.isBlank()) err = "Fill in your name, a 10-digit phone, house, locality, city and state."
                                        else {
                                            prefs.edit().putString("name", name).putString("phone", phone).putString("house", house).putString("building", building)
                                                .putString("locality", locality).putString("city", city).putString("state", region).putString("pin", pin).apply()
                                            run { Api.ondcAddress(JSONObject().put("txn", txn).put("name", name).put("phone", phone).put("house", house).put("building", building)
                                                .put("locality", locality).put("city", city).put("state", region)) }
                                        }
                                    }
                                }
                            }
                            else -> {
                                Text("Quantity", color = MT.fg, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    TextButton(onClick = { if (qty > 1) qty-- }) { Text("-", color = MT.fg, fontSize = 22.sp) }
                                    Text(qty.toString(), color = MT.fg, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                                    TextButton(onClick = { if (qty < 10) qty++ }) { Text("+", color = MT.fg, fontSize = 22.sp) }
                                }
                                OField("Delivery pincode", pin, true) { pin = it.filter { c -> c.isDigit() }.take(6) }
                                ProfileButton(if (busy) "Asking the seller for the price..." else "Get price and delivery", Modifier.fillMaxWidth(), primary = true) {
                                    if (!busy) { if (pin.length != 6) err = "Enter a 6-digit pincode." else run { Api.ondcQuote(JSONObject().put("item", p.id).put("qty", qty).put("pincode", pin)) } }
                                }
                            }
                        }
                        if (err.isNotEmpty()) Text(err, color = MT.c(0xFFEF4444), fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
                        TextButton(onClick = { OndcNav.orders.value = true }, modifier = Modifier.padding(top = 6.dp)) { Text("My ONDC orders", color = MT.fg) }
                    }
                }
                Spacer(Modifier.height(32.dp))
                Spacer(Modifier.navigationBarsPadding())
            }
        }
    }
}

@Composable
fun OndcOrdersScreen(onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var msg by remember { mutableStateOf("Loading...") }
    var tick by remember { mutableIntStateOf(0) }
    var working by remember { mutableStateOf("") }
    LaunchedEffect(tick) {
        try { val a = Api.ondcOrders(); list = (0 until a.length()).mapNotNull { a.optJSONObject(it) }; msg = if (list.isEmpty()) "No ONDC orders yet." else "" }
        catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = "Could not reach MILAN. Try again." }
    }
    fun act(txn: String, action: String) {
        working = txn
        scope.launch {
            try { val r = Api.ondcOrderAction(txn, action, JSONObject().put("reason", "010")); if (!r.optBoolean("ok")) msg = r.optString("error"); delay(4000) }
            catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = "Could not reach MILAN. Try again." }
            working = ""; tick++
        }
    }
    Box(Modifier.fillMaxSize().background(MT.cur.bg)) {
        Column(Modifier.fillMaxSize()) {
            OndcTop("My ONDC orders") { OndcNav.orders.value = false }
            Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
                if (msg.isNotEmpty()) Text(msg, color = Muted, modifier = Modifier.padding(vertical = 8.dp))
                list.forEach { o ->
                    val txn = o.optString("txn")
                    OCard {
                        Text(o.optString("title"), color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        Text("Order " + o.optString("order_id") + "  \u00b7  Qty " + o.optInt("qty"), color = Muted, fontSize = 12.sp)
                        val fl = o.optString("fulfillment")
                        Text("Status: " + o.optString("state") + (if (fl.isNotEmpty()) " (" + fl + ")" else ""), color = MT.fg, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                        val total = o.optJSONObject("quote")?.optString("total") ?: ""
                        if (total.isNotEmpty()) Text("Total \u20B9" + total, color = MT.fg, fontSize = 14.sp)
                        Row {
                            TextButton(onClick = { if (working.isEmpty()) act(txn, "refresh") }) { Text(if (working == txn) "Updating..." else "Refresh status", color = MT.fg) }
                            if (o.optBoolean("cancellable")) TextButton(onClick = { if (working.isEmpty()) act(txn, "cancel") }) { Text("Cancel order", color = MT.c(0xFFEF4444)) }
                        }
                    }
                }
                Spacer(Modifier.height(32.dp))
                Spacer(Modifier.navigationBarsPadding())
            }
        }
    }
}
