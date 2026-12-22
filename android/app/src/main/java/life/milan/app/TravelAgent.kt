package life.milan.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Looper
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/* MILAN-TRAVEL-AGENT: live location saved only in the user's DWN (GPS only), live clock, steps, distance, places passed. */
object TravelNav { val open = mutableStateOf(false) }

private class TravelPlace(val title: String, val sub: String)

private fun travelPlace(o: JSONObject?): TravelPlace? {
    if (o == null) return null
    fun g(k: String): String { val v = o.optString(k, "").trim(); return if (v == "null") "" else v }
    val loc = g("locality"); val city = g("city")
    val st = listOf(g("state"), g("admin"), g("region")).firstOrNull { it.isNotEmpty() } ?: ""
    val cc = listOf(g("country"), g("cc")).firstOrNull { it.isNotEmpty() } ?: ""
    val title = listOf(loc, city, g("name")).firstOrNull { it.isNotEmpty() } ?: return null
    val sub = listOf(if (city != title) city else "", st, cc).filter { it.isNotEmpty() }.distinct().joinToString(", ")
    return TravelPlace(title, sub)
}

private fun travelHas(c: Context, p: String): Boolean = ContextCompat.checkSelfPermission(c, p) == PackageManager.PERMISSION_GRANTED

private fun travelDur(ms: Long): String { val m = ms / 60000; val h = m / 60; return if (h > 0) "${h}h ${m % 60}m" else "${m}m" }

private fun travelAgo(ms: Long): String { val s = ms / 1000; return when { s < 10 -> "just now"; s < 60 -> "${s}s ago"; s < 3600 -> "${s / 60}m ago"; else -> "${s / 3600}h ago" } }

@Composable
private fun TravelPulse(on: Boolean) {
    val inf = rememberInfiniteTransition(label = "live")
    val a by inf.animateFloat(0.25f, 1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "a")
    Box(Modifier.size(10.dp).clip(CircleShape).background(if (on) Color(0xFF39E58C).copy(alpha = a) else Color(0x66FFFFFF)))
}

@Composable
private fun RowScope.TravelStat(label: String, value: String) {
    Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(Color(0x14FFFFFF)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(18.dp)).padding(vertical = 14.dp, horizontal = 12.dp)) {
        Text(value, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, maxLines = 1)
        Text(label, color = Muted, fontSize = 11.sp)
    }
}

@SuppressLint("MissingPermission")
@Composable
fun TravelAgentScreen(onAuthFail: () -> Unit, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { ctx.getSharedPreferences("milan_travel", Context.MODE_PRIVATE) }
    var hasLoc by remember { mutableStateOf(travelHas(ctx, Manifest.permission.ACCESS_FINE_LOCATION)) }
    var tracking by remember { mutableStateOf(prefs.getBoolean("on", false) && travelHas(ctx, Manifest.permission.ACCESS_FINE_LOCATION)) }
    var cur by remember { mutableStateOf<JSONObject?>(null) }
    var status by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var steps by remember { mutableLongStateOf(prefs.getLong("last", -1L)) }
    var lastSent by remember { mutableLongStateOf(0L) }
    val trail = remember { mutableStateListOf<String>() }
    val tf = remember { SimpleDateFormat("hh:mm:ss a", Locale.getDefault()) }
    val df = remember { SimpleDateFormat("EEEE, d MMMM yyyy", Locale.getDefault()) }

    BackHandler { onBack() }

    fun setOn(v: Boolean) { tracking = v; prefs.edit().putBoolean("on", v).apply() }

    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { _ ->
        hasLoc = travelHas(ctx, Manifest.permission.ACCESS_FINE_LOCATION)
        if (hasLoc) { err = ""; setOn(true) } else err = "Allow precise location so Travel Agent can show where you are."
    }

    fun start() {
        err = ""
        val need = mutableListOf<String>()
        if (!travelHas(ctx, Manifest.permission.ACCESS_FINE_LOCATION)) { need.add(Manifest.permission.ACCESS_FINE_LOCATION); need.add(Manifest.permission.ACCESS_COARSE_LOCATION) }
        if (Build.VERSION.SDK_INT >= 29 && !travelHas(ctx, Manifest.permission.ACTIVITY_RECOGNITION)) need.add(Manifest.permission.ACTIVITY_RECOGNITION)
        if (need.isEmpty()) { hasLoc = true; setOn(true) } else ask.launch(need.toTypedArray())
    }

    fun send(loc: Location) {
        status = ""
        val t = System.currentTimeMillis()
        if (t - lastSent < 8000) return
        lastSent = t
        scope.launch {
            try {
                val o = JSONObject(Api.travelPost(loc.latitude, loc.longitude, loc.accuracy))
                cur = o.optJSONObject("current")
                val sp = o.optJSONObject("step")?.optString("place", "") ?: ""
                if (sp.isNotEmpty() && sp != "null" && trail.firstOrNull() != sp) { trail.add(0, sp); if (trail.size > 12) trail.removeAt(trail.size - 1) }
                err = ""
            } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not save your location. Retrying.") }
        }
    }

    LaunchedEffect(Unit) {
        try { cur = JSONObject(Api.travelGet()).optJSONObject("current") } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Travel Agent could not load.") }
    }
    LaunchedEffect(Unit) { while (true) { AppFg.awaitOn(); now = System.currentTimeMillis(); delay(1000) } }

    DisposableEffect(tracking, hasLoc) {
        val lm = ctx.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        var used: LocationListener? = null
        if (tracking && hasLoc && lm != null) {
            val provs = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER).filter { p -> try { lm.isProviderEnabled(p) } catch (e: Exception) { false } }
            status = if (provs.isEmpty()) "Turn on Location in your phone settings." else "Finding your location..."
            val l = object : LocationListener {
                override fun onLocationChanged(location: Location) { send(location) }
                override fun onProviderEnabled(provider: String) { if (cur == null) status = "Finding your location..." }
                override fun onProviderDisabled(provider: String) { }
                @Deprecated("Deprecated in Java")
                override fun onStatusChanged(provider: String?, st: Int, extras: Bundle?) { }
            }
            try {
                val best = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER)
                    .mapNotNull { p -> try { lm.getLastKnownLocation(p) } catch (e: Exception) { null } }
                    .filter { System.currentTimeMillis() - it.time < 600000 }
                    .maxByOrNull { it.time }
                if (best != null) send(best)
                provs.forEach { p -> lm.requestLocationUpdates(p, 3000L, 5f, l, Looper.getMainLooper()) }
                used = l
            } catch (e: Exception) { err = "Location could not start. " + (e.message ?: "") }
        } else status = ""
        onDispose { used?.let { try { lm?.removeUpdates(it) } catch (e: Exception) { } } }
    }

    DisposableEffect(tracking) {
        val sm = ctx.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        val sensor = sm?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
        val okPerm = Build.VERSION.SDK_INT < 29 || travelHas(ctx, Manifest.permission.ACTIVITY_RECOGNITION)
        var used: SensorEventListener? = null
        if (tracking && sensor != null && okPerm) {
            val sl = object : SensorEventListener {
                override fun onSensorChanged(event: SensorEvent) {
                    val v = event.values[0].toLong()
                    var base = prefs.getLong("base", -1L)
                    var carry = prefs.getLong("carry", 0L)
                    if (base < 0) { base = v; prefs.edit().putLong("base", base).apply() }
                    else if (v < base) { carry = prefs.getLong("last", 0L); base = v; prefs.edit().putLong("base", base).putLong("carry", carry).apply() }
                    val s = carry + (v - base)
                    prefs.edit().putLong("last", s).apply()
                    steps = s
                }
                override fun onAccuracyChanged(s: Sensor?, accuracy: Int) { }
            }
            sm?.registerListener(sl, sensor, SensorManager.SENSOR_DELAY_UI)
            used = sl
        }
        onDispose { used?.let { sm?.unregisterListener(it) } }
    }

    val c = cur
    val place = travelPlace(c?.optJSONObject("place"))
    val sub = place?.sub ?: ""
    val travelled = c?.optDouble("travelledM", 0.0) ?: 0.0
    val started = c?.optLong("startedMs", 0L) ?: 0L
    val updated = c?.optLong("updatedMs", 0L) ?: 0L
    val stepText = if (steps >= 0) steps.toString() else if (travelled > 0) "~" + (travelled / 0.762).toLong() else "0"
    val distText = if (travelled < 1000) "${travelled.toLong()} m" else String.format(Locale.US, "%.2f km", travelled / 1000.0)

    Box(Modifier.fillMaxSize().milanBg().pointerInput(Unit) {}) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Column(Modifier.padding(start = 6.dp)) {
                    Text("Travel Agent", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    Text("Live \u00b7 saved only in your DWN", color = Muted, fontSize = 12.sp)
                }
            }
            Column(Modifier.padding(horizontal = 16.dp, vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(26.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF2B1D63), Color(0xFF123F55))))
                .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(26.dp)).padding(20.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TravelPulse(tracking)
                    Spacer(Modifier.width(8.dp))
                    Text(if (tracking) "LIVE" else "PAUSED", color = if (tracking) Color(0xFF39E58C) else Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.weight(1f))
                    if (updated > 0) Text("Updated " + travelAgo(now - updated), color = Muted, fontSize = 11.sp)
                }
                Spacer(Modifier.height(14.dp))
                Text("You are in", color = Color(0xB3FFFFFF), fontSize = 13.sp)
                Text(place?.title ?: if (c != null) "Your current spot" else "Not located yet", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold)
                if (sub.isNotEmpty()) Text(sub, color = Color(0xCCFFFFFF), fontSize = 15.sp)
                if (c != null) Text(String.format(Locale.US, "%.5f, %.5f  \u00b7  \u00b1%d m", c.optDouble("lat", 0.0), c.optDouble("lng", 0.0), c.optDouble("accuracy", 0.0).toInt()), color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                if (status.isNotEmpty()) Text(status, color = Color(0xFFFFC46B), fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                Spacer(Modifier.height(16.dp))
                Text(tf.format(Date(now)), color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.SemiBold)
                Text(df.format(Date(now)), color = Color(0xB3FFFFFF), fontSize = 13.sp)
            }
            Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TravelStat("Steps", stepText)
                TravelStat("Distance", distText)
                TravelStat("Journey", if (started > 0) travelDur(now - started) else "0m")
            }
            if (err.isNotEmpty()) Text(err, color = Color(0xFFFF7C8A), fontSize = 13.sp, modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp))
            Box(Modifier.padding(horizontal = 16.dp, vertical = 10.dp).fillMaxWidth().height(54.dp).clip(RoundedCornerShape(27.dp))
                .background(Brush.horizontalGradient(if (tracking) listOf(Color(0xFF3A3A4C), Color(0xFF2A2A38)) else listOf(Color(0xFF7B5CFF), Color(0xFFFF5C9A))))
                .clickable { if (tracking) setOn(false) else start() }, contentAlignment = Alignment.Center) {
                Text(if (tracking) "Pause live tracking" else "Start live tracking", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            }
            if (trail.isNotEmpty()) {
                Text("Places you passed", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, top = 10.dp, bottom = 6.dp))
                trail.forEach { p ->
                    Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0x10FFFFFF)).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(8.dp).clip(CircleShape).background(Color(0xFF7B5CFF)))
                        Spacer(Modifier.width(10.dp))
                        Text(p, color = Color.White, fontSize = 14.sp)
                    }
                }
            }
            Text("Your location is saved only in your own DWN. MILAN finds area names on its own offline map and never shares your location with anyone. Live tracking runs while this screen is open.",
                color = Muted, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp))
            Text("Delete my location from DWN", color = Color(0xFFFF7C8A), fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 20.dp).clickable {
                    scope.launch {
                        try {
                            Api.travelDelete(); cur = null; trail.clear(); steps = -1L
                            prefs.edit().remove("base").remove("carry").remove("last").apply()
                        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not delete. Try again.") }
                    }
                })
            Spacer(Modifier.height(40.dp))
        }
    }
}
