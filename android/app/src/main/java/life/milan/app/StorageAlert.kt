package life.milan.app

import android.content.Context
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay

@Composable
fun StorageAlert() {
    val ctx = LocalContext.current
    var info by remember { mutableStateOf<StoreState?>(null) }
    var kind by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        delay(5000)
        while (true) { AppFg.awaitOn();
            if (!StorageNav.open.value && info == null) {
                try {
                    val i = fetchStorage()
                    val prefs = ctx.getSharedPreferences("milan_storage", Context.MODE_PRIVATE)
                    val left = stDaysLeft(i.expires)
                    val k = when { i.frac >= 0.9f -> "full"; i.plan != "free" && left in 0..7 -> "expiring"; i.plan == "free" && i.endedPlan.isNotEmpty() && stDaysLeft(i.endedAt) >= -30 -> "ended"; else -> "" }
                    if (k.isNotEmpty() && System.currentTimeMillis() > prefs.getLong("snooze_$k", 0L)) { kind = k; info = i }
                } catch (e: Exception) { }
            }
            delay(180000L)
        }
    }
    val i = info ?: return
    val full = kind == "full"
    val pct = (i.frac * 100).toInt().coerceIn(0, 100)
    val left = stDaysLeft(i.expires)
    fun close(hours: Long) { ctx.getSharedPreferences("milan_storage", Context.MODE_PRIVATE).edit().putLong("snooze_$kind", System.currentTimeMillis() + hours * 3600000L).apply(); info = null }
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { a.animateTo(1f, spring(dampingRatio = 0.72f, stiffness = 240f)) }
    val bar = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(250); bar.animateTo(i.frac.coerceIn(0f, 1f), spring(dampingRatio = 0.7f, stiffness = 60f)) }
    val inf = rememberInfiniteTransition(label = "sa")
    val pulse by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = LinearEasing)), label = "p")
    val ended = kind == "ended"
    val title = if (ended) "Your ${stGb(i.endedGb)} plan has ended" else if (full) (if (pct >= 100) "Your storage is full" else "Your storage is $pct% full") else "Your ${stGb(i.gb)} plan ends " + (if (left <= 0) "today" else if (left == 1) "tomorrow" else "in $left days")
    val msg = if (ended) "Your 3 months are over, so your space is back to the free 1.5 GB. Renew to get ${stGb(i.endedGb)} again for another 3 months." else if (full) "You have used ${stBytes(i.used)} of ${stBytes(i.quota)}. Upgrade to 5 GB or 10 GB, or renew your plan, to keep uploading."
              else "Active until ${stDate(i.expires)}. Renew now to keep ${stGb(i.gb)}. If you don't, your space goes back to the free 1.5 GB."
    Dialog(onDismissRequest = { close(if (full) 6 else 24) }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color(0x99000000)), contentAlignment = Alignment.BottomCenter) {
            Column(
                Modifier.fillMaxWidth().graphicsLayer { translationY = (1f - a.value) * 500.dp.toPx(); alpha = a.value.coerceIn(0f, 1f) }
                    .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(Brush.verticalGradient(listOf(Color(0xFF161B3D), Bg)))
                    .navigationBarsPadding().padding(19.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(Modifier.size(width = 40.dp, height = 4.dp).clip(RoundedCornerShape(50)).background(Color(0x33FFFFFF)))
                Box(Modifier.padding(top = 11.dp).size(92.dp), contentAlignment = Alignment.Center) {
                    Canvas(Modifier.fillMaxSize()) {
                        for (k in 0..2) { val t = (pulse + k / 3f) % 1f; drawCircle(Color(0xFFFBBF24).copy(alpha = (1f - t) * 0.45f), radius = size.minDimension / 2f * (0.4f + 0.6f * t), style = Stroke(2.dp.toPx())) }
                    }
                    Box(Modifier.size(54.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFF59E0B), Color(0xFFEF4444)))), contentAlignment = Alignment.Center) {
                        MIcon(Icons.Rounded.Warning, contentDescription = null, tint = Color.White, modifier = Modifier.size(27.dp))
                    }
                }
                Text(title, color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
                Text(msg, color = Muted, fontSize = 12.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
                if (i.used >= 0) {
                    Box(Modifier.padding(top = 14.dp).fillMaxWidth().height(8.dp).clip(RoundedCornerShape(50)).background(Color(0x22FFFFFF))) {
                        Box(Modifier.fillMaxWidth(bar.value).fillMaxHeight().clip(RoundedCornerShape(50)).background(Brush.horizontalGradient(listOf(Color(0xFFF59E0B), Color(0xFFEF4444)))))
                    }
                    Text("${stBytes(i.used)} of ${stBytes(i.quota)} used", color = Muted, fontSize = 10.sp, modifier = Modifier.padding(top = 5.dp))
                }
                Box(Modifier.padding(top = 16.dp).fillMaxWidth().height(45.dp).clip(RoundedCornerShape(16.dp)).background(Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan)))
                    .clickable { close(1); StorageNav.open.value = true }, contentAlignment = Alignment.Center) {
                    Text(if (full) "Upgrade storage" else if (ended) "Renew ${stGb(i.endedGb)}" else "Renew now", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                }
                Text("Later", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp).clip(RoundedCornerShape(12.dp)).clickable { close(if (full) 6 else 24) }.padding(10.dp))
            }
        }
    }
}
