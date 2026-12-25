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
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalConfiguration
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.JointType
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.MapStyleOptions
import com.google.android.gms.maps.model.RoundCap
import com.google.maps.android.compose.CameraMoveStartedReason
import com.google.maps.android.compose.Circle
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Polyline
import com.google.maps.android.compose.rememberCameraPositionState
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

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

/* MILAN-TRAVEL-MAP: Google Maps view. Dark themes get a night map in the theme's own background color. */
private const val TRAVEL_NIGHT = """[{"elementType":"geometry","stylers":[{"color":"BG"}]},{"elementType":"labels.text.fill","stylers":[{"color":"#8a8fb5"}]},{"elementType":"labels.text.stroke","stylers":[{"color":"BG"}]},{"featureType":"road","elementType":"geometry","stylers":[{"color":"#262a4d"}]},{"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#3b2f7d"}]},{"featureType":"water","elementType":"geometry","stylers":[{"color":"#071b2d"}]},{"featureType":"poi","elementType":"geometry","stylers":[{"color":"#161a34"}]},{"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#0f2a24"}]},{"featureType":"transit","elementType":"geometry","stylers":[{"color":"#1b1f3d"}]}]"""

private fun travelMeters(a: LatLng, b: LatLng): Double {
    val dLat = Math.toRadians(b.latitude - a.latitude); val dLng = Math.toRadians(b.longitude - a.longitude)
    val h = sin(dLat / 2).pow(2) + cos(Math.toRadians(a.latitude)) * cos(Math.toRadians(b.latitude)) * sin(dLng / 2).pow(2)
    return 2 * 6371000.0 * asin(sqrt(h))
}

private fun travelDur(ms: Long): String { val m = ms / 60000; val h = m / 60; return if (h > 0) "${h}h ${m % 60}m" else "${m}m" }

private fun travelAgo(ms: Long): String { val s = ms / 1000; return when { s < 10 -> "just now"; s < 60 -> "${s}s ago"; s < 3600 -> "${s / 60}m ago"; else -> "${s / 3600}h ago" } }

@Composable
private fun TravelPulse(on: Boolean) {
    val inf = rememberInfiniteTransition(label = "live")
    val a by inf.animateFloat(0.25f, 1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "a")
    Box(Modifier.size(10.dp).clip(CircleShape).background(if (on) MT.c(0xFF39E58C).copy(alpha = a) else MT.c(0x66FFFFFF)))
}

@Composable
private fun RowScope.TravelStat(label: String, value: String) {
    Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(MT.c(0x14FFFFFF)).border(1.dp, MT.c(0x1FFFFFFF), RoundedCornerShape(18.dp)).padding(vertical = 14.dp, horizontal = 12.dp)) {
        Text(value, color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold, maxLines = 1)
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
    val pts = remember { mutableStateListOf<LatLng>() }
    val tf = remember { SimpleDateFormat("hh:mm:ss a", Locale.getDefault()) }
    val df = remember { SimpleDateFormat("EEEE, d MMMM yyyy", Locale.getDefault()) }

    BackHandler { onBack() }

    fun setOn(v: Boolean) { tracking = v; prefs.edit().putBoolean("on", v).apply() }
    fun addPt(o: JSONObject?) {
        if (o == null || !o.has("lat")) return
        val p = LatLng(o.optDouble("lat"), o.optDouble("lng"))
        val l = pts.lastOrNull()
        if (l == null || travelMeters(l, p) > 3.0) { pts.add(p); if (pts.size > 400) pts.removeAt(0) }
    }
    fun seed(o: JSONObject?) {
        if (o == null) return
        val a = o.optJSONArray("trail")
        if (pts.isEmpty() && a != null) for (i in 0 until a.length()) addPt(a.optJSONObject(i))
        addPt(o)
    }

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
                cur = o.optJSONObject("current"); seed(cur)
                val sp = o.optJSONObject("step")?.optString("place", "") ?: ""
                if (sp.isNotEmpty() && sp != "null" && trail.firstOrNull() != sp) { trail.add(0, sp); if (trail.size > 12) trail.removeAt(trail.size - 1) }
                err = ""
            } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not save your location. Retrying.") }
        }
    }

    LaunchedEffect(Unit) {
        try { cur = JSONObject(Api.travelGet()).optJSONObject("current"); seed(cur) } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Travel Agent could not load.") }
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
    val th = MT.cur
    val accent = th.accent
    val glass = th.bg.copy(alpha = 0.86f)
    val line = th.fg.copy(alpha = 0.12f)
    val cam = rememberCameraPositionState { position = CameraPosition.fromLatLngZoom(LatLng(22.5, 79.0), 4.2f) }
    var follow by remember { mutableStateOf(true) }
    val here = pts.lastOrNull()
    val acc = (c?.optDouble("accuracy", 0.0) ?: 0.0).coerceIn(8.0, 120.0)
    val style = remember(th.id) { if (th.light) null else MapStyleOptions(TRAVEL_NIGHT.replace("BG", String.format("#%06X", 0xFFFFFF and th.bg.toArgb()))) }
    val inf = rememberInfiniteTransition(label = "here")
    val pulse by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1800)), label = "p")
    val panelMax = (LocalConfiguration.current.screenHeightDp * 0.5f).dp
    LaunchedEffect(cam.isMoving) { if (cam.isMoving && cam.cameraMoveStartedReason == CameraMoveStartedReason.GESTURE) follow = false }
    LaunchedEffect(here, follow) {
        val p = here ?: return@LaunchedEffect
        if (follow) try { cam.animate(CameraUpdateFactory.newCameraPosition(CameraPosition.Builder().target(p).zoom(17f).tilt(55f).bearing(cam.position.bearing).build()), 1100) } catch (e: Exception) { }
    }

    Box(Modifier.fillMaxSize().background(th.bg).pointerInput(Unit) {}) {
        GoogleMap(
            modifier = Modifier.fillMaxSize(),
            cameraPositionState = cam,
            properties = MapProperties(isBuildingEnabled = true, mapStyleOptions = style),
            uiSettings = MapUiSettings(zoomControlsEnabled = false, myLocationButtonEnabled = false, mapToolbarEnabled = false, compassEnabled = true),
            contentPadding = PaddingValues(top = 90.dp, bottom = 260.dp)
        ) {
            if (pts.size > 1) {
                Polyline(points = pts.toList(), color = accent.copy(alpha = 0.32f), width = 28f, jointType = JointType.ROUND, startCap = RoundCap(), endCap = RoundCap())
                Polyline(points = pts.toList(), color = accent, width = 11f, jointType = JointType.ROUND, startCap = RoundCap(), endCap = RoundCap())
            }
            if (here != null) {
                val mpp = 156543.03392 * cos(Math.toRadians(here.latitude)) / 2.0.pow(cam.position.zoom.toDouble())
                Circle(center = here, radius = acc, fillColor = accent.copy(alpha = 0.12f), strokeColor = accent.copy(alpha = 0.35f), strokeWidth = 2f)
                Circle(center = here, radius = mpp * (10.0 + 30.0 * pulse), fillColor = accent.copy(alpha = 0.30f * (1f - pulse)), strokeColor = accent.copy(alpha = 0.6f * (1f - pulse)), strokeWidth = 3f, zIndex = 1f)
                Circle(center = here, radius = mpp * 8.0, fillColor = Color.White, strokeColor = accent, strokeWidth = 10f, zIndex = 2f)
            }
        }
        Row(Modifier.align(Alignment.TopCenter).statusBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp))
            .background(glass).border(1.dp, line, RoundedCornerShape(22.dp)).padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = th.fg) }
            Column(Modifier.weight(1f)) {
                Text("Travel Agent", color = th.fg, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TravelPulse(tracking)
                    Spacer(Modifier.width(6.dp))
                    Text(if (tracking) "LIVE" + (if (updated > 0) " \u00b7 " + travelAgo(now - updated) else "") else "PAUSED", color = if (tracking) MT.c(0xFF39E58C) else Muted, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
            Text(tf.format(Date(now)), color = th.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(end = 12.dp))
        }
        if (!follow && here != null) Box(Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(top = 80.dp, end = 16.dp).size(48.dp).clip(CircleShape)
            .background(glass).border(1.dp, line, CircleShape).clickable { follow = true }, contentAlignment = Alignment.Center) {
            MIcon(Icons.Rounded.MyLocation, contentDescription = "Back to me", tint = accent)
        }
        Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(12.dp).clip(RoundedCornerShape(28.dp))
            .background(glass).border(1.dp, line, RoundedCornerShape(28.dp)).heightIn(max = panelMax).verticalScroll(rememberScrollState()).padding(18.dp)) {
            Text(if (c != null) "You are in" else df.format(Date(now)), color = Muted, fontSize = 12.sp)
            Text(place?.title ?: if (c != null) "Your current spot" else "Start live tracking to see where you are", color = th.fg, fontSize = if (place != null) 26.sp else 18.sp, fontWeight = FontWeight.Bold)
            if (sub.isNotEmpty()) Text(sub, color = th.fg.copy(alpha = 0.75f), fontSize = 14.sp)
            if (status.isNotEmpty()) Text(status, color = MT.c(0xFFFFC46B), fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
            if (err.isNotEmpty()) Text(err, color = MT.c(0xFFFF7C8A), fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
            Row(Modifier.padding(top = 14.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TravelStat("Steps", stepText)
                TravelStat("Distance", distText)
                TravelStat("Journey", if (started > 0) travelDur(now - started) else "0m")
            }
            Box(Modifier.padding(top = 14.dp).fillMaxWidth().height(52.dp).clip(RoundedCornerShape(26.dp))
                .background(Brush.horizontalGradient(if (tracking) listOf(MT.c(0xFF3A3A4C), MT.c(0xFF2A2A38)) else listOf(MT.c(0xFF7B5CFF), MT.c(0xFFFF5C9A))))
                .clickable { if (tracking) setOn(false) else start() }, contentAlignment = Alignment.Center) {
                Text(if (tracking) "Pause live tracking" else "Start live tracking", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            }
            if (trail.isNotEmpty()) {
                Text("Places you passed", color = th.fg, fontSize = 14.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 16.dp, bottom = 8.dp))
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    trail.forEach { p ->
                        Row(Modifier.clip(RoundedCornerShape(16.dp)).background(accent.copy(alpha = 0.14f)).border(1.dp, accent.copy(alpha = 0.3f), RoundedCornerShape(16.dp))
                            .padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(7.dp).clip(CircleShape).background(accent))
                            Spacer(Modifier.width(8.dp))
                            Text(p, color = th.fg, fontSize = 13.sp, maxLines = 1)
                        }
                    }
                }
            }
            Text("Your location is saved only in your own DWN, and area names come from MILAN's own offline map. The map itself is drawn by Google Maps, so Google sees which map area you are viewing. Live tracking runs while this screen is open.",
                color = Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 14.dp))
            Text("Delete my location from DWN", color = MT.c(0xFFFF7C8A), fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(top = 10.dp).clickable {
                    scope.launch {
                        try {
                            Api.travelDelete(); cur = null; trail.clear(); pts.clear(); steps = -1L
                            prefs.edit().remove("base").remove("carry").remove("last").apply()
                        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not delete. Try again.") }
                    }
                })
        }
    }
}
