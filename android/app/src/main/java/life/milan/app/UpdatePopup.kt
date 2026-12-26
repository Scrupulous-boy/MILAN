package life.milan.app

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.outlined.SystemUpdate
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

private data class Rel(val code: Int, val name: String, val url: String, val notes: String, val sizeMb: Float)

private suspend fun latestRelease(): Rel? = withContext(Dispatchers.IO) {
    try {
        val req = okhttp3.Request.Builder().url("https://api.github.com/repos/milan-life/MILAN/releases/latest").header("Accept", "application/vnd.github+json").build()
        okhttp3.OkHttpClient().newCall(req).execute().use { resp ->
            if (!resp.isSuccessful) return@withContext null
            val j = JSONObject(resp.body?.string() ?: return@withContext null)
            val assets = j.optJSONArray("assets") ?: return@withContext null
            for (i in 0 until assets.length()) {
                val a = assets.getJSONObject(i)
                val m = Regex("^MILAN-(\\d+)\\.apk$").find(a.optString("name")) ?: continue
                return@withContext Rel(m.groupValues[1].toInt(), j.optString("tag_name").removePrefix("v"), a.optString("browser_download_url").ifEmpty { "https://milanlife.in/dl/" + a.optString("name") }, j.optString("body").trim(), a.optLong("size") / 1048576f)
            }
            null
        }
    } catch (e: Exception) { null }
}

@Composable
fun UpdatePopup() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var rel by remember { mutableStateOf<Rel?>(null) }
    var phase by remember { mutableIntStateOf(0) }
    var progress by remember { mutableFloatStateOf(0f) }
    var msg by remember { mutableStateOf("") }
    var file by remember { mutableStateOf<java.io.File?>(null) }
    LaunchedEffect(Unit) {
        delay(1800)
        val r = latestRelease() ?: return@LaunchedEffect
        if (r.code > BuildConfig.VERSION_CODE) { rel = r; phase = 1; UpdPrefetch.start(ctx, r.code, r.url, r.name) }
    }
    val shown = phase != 0 && rel != null
    val vis by animateFloatAsState(if (shown) 1f else 0f, spring(dampingRatio = 0.72f, stiffness = 200f), label = "upd")
    if (!shown && vis <= 0.002f) return
    val r = rel ?: return
    val shownProgress by animateFloatAsState(progress, tween(300), label = "p")
    val inf = rememberInfiniteTransition(label = "u")
    val spin by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(3500, easing = LinearEasing)), label = "s")
    val glow by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "g")
    val shine by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(2600, easing = LinearEasing)), label = "sh")
    val purple = MT.c(0xFF7C3AED); val cyan = MT.c(0xFF06B6D4)
    fun install() {
        val f = file ?: return
        if (Build.VERSION.SDK_INT >= 26 && !ctx.packageManager.canRequestPackageInstalls()) {
            msg = "Allow MILAN to install updates, then tap Install now again."
            try { ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
            return
        }
        try {
            val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
            ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) { msg = "Could not open the installer. Try again."; phase = 9 }
    }
    fun start() {
        phase = 2; progress = 0f; msg = ""
        scope.launch {
            try {
                val name = "milanlife-" + r.code + ".apk"
                val f = java.io.File(ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name)
                val dm = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                val pre = UpdPrefetch.reuse(ctx, dm, r.code, f)
                if (pre == -2L) { progress = 1f; file = f; delay(250); phase = 3; install(); return@launch }
                if (pre < 0L && f.exists()) f.delete()
                val id = if (pre >= 0L) pre else dm.enqueue(
                    DownloadManager.Request(Uri.parse(r.url)).setTitle("MILAN " + r.name)
                        .setMimeType("application/vnd.android.package-archive")
                        .setDestinationInExternalFilesDir(ctx, Environment.DIRECTORY_DOWNLOADS, name)
                        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                )
                var st = 0
                while (st != DownloadManager.STATUS_SUCCESSFUL && st != DownloadManager.STATUS_FAILED) {
                    delay(250)
                    dm.query(DownloadManager.Query().setFilterById(id)).use { c ->
                        if (c != null && c.moveToFirst()) {
                            st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
                            val done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                            val tot = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                            if (tot > 0) progress = (done.toFloat() / tot).coerceIn(0f, 1f)
                        } else st = DownloadManager.STATUS_FAILED
                    }
                }
                if (st == DownloadManager.STATUS_SUCCESSFUL) { progress = 1f; file = f; delay(600); phase = 3; install() }
                else { phase = 9; msg = "The download did not finish. Check your connection and try again." }
            } catch (e: Exception) { phase = 9; msg = "Could not start the download. Try again." }
        }
    }
    Box(
        Modifier.fillMaxSize().graphicsLayer { alpha = vis.coerceIn(0f, 1f) }.background(MT.c(0xB3020617)).pointerInput(Unit) {},
        contentAlignment = Alignment.BottomCenter
    ) {
        Column(
            Modifier.fillMaxWidth().graphicsLayer { translationY = (1f - vis) * 700f }.navigationBarsPadding().padding(11.dp)
                .clip(RoundedCornerShape(30.dp)).background(Brush.verticalGradient(listOf(MT.c(0xFF131C4A), MT.c(0xFF070F2E))))
                .border(1.dp, MT.c(0x40A78BFA), RoundedCornerShape(30.dp)).padding(horizontal = 19.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(Modifier.size(42.dp, 4.dp).clip(RoundedCornerShape(2.dp)).background(MT.c(0x33FFFFFF)))
            Spacer(Modifier.height(12.dp))
            Box(Modifier.size(108.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    val c = center; val r0 = size.minDimension / 2f
                    drawCircle(Brush.radialGradient(listOf(purple.copy(alpha = 0.22f + 0.28f * glow), Color.Transparent), center = c, radius = r0), radius = r0, center = c)
                    val st = Stroke(5.dp.toPx(), cap = StrokeCap.Round)
                    val pad = 16.dp.toPx(); val tl = Offset(pad, pad); val sz = Size(size.width - 2 * pad, size.height - 2 * pad)
                    if (phase >= 2) {
                        drawArc(MT.c(0x22FFFFFF), 0f, 360f, false, topLeft = tl, size = sz, style = st)
                        drawArc(Brush.sweepGradient(listOf(purple, cyan, purple)), -90f, 360f * shownProgress, false, topLeft = tl, size = sz, style = st)
                    } else rotate(spin) { drawArc(Brush.sweepGradient(listOf(Color.Transparent, purple, cyan)), 0f, 300f, false, topLeft = tl, size = sz, style = st) }
                }
                when (phase) {
                    2 -> Text("${(shownProgress * 100).toInt()}%", color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    3 -> Box(Modifier.size(44.dp).clip(CircleShape).background(Brush.linearGradient(listOf(purple, cyan))), contentAlignment = Alignment.Center) {
                        MIcon(Icons.Rounded.Check, contentDescription = null, tint = MT.fg, modifier = Modifier.size(25.dp))
                    }
                    else -> MIcon(Icons.Outlined.SystemUpdate, contentDescription = null, tint = MT.fg, modifier = Modifier.size(35.dp).graphicsLayer { val k = 1f + 0.06f * glow; scaleX = k; scaleY = k })
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(
                when (phase) { 1 -> "A new MILAN is here"; 2 -> "Downloading update"; 3 -> "Ready to install"; else -> "Update paused" },
                color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(8.dp))
            Text(
                "Version " + r.name + "  \u00b7  " + String.format("%.1f MB", r.sizeMb), color = MT.c(0xFFC4B5FD), fontSize = 11.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(MT.c(0x1F7C3AED)).border(1.dp, MT.c(0x557C3AED), RoundedCornerShape(50)).padding(horizontal = 11.dp, vertical = 5.dp)
            )
            Spacer(Modifier.height(12.dp))
            val notes = r.notes.lines().map { it.trim().trimStart('-', '*', ' ') }.filter { it.isNotBlank() && !it.startsWith("#") }.take(4)
            Text(
                when (phase) {
                    1 -> if (notes.isNotEmpty()) notes.joinToString("\n") { "\u2022  $it" } else "Smoother motion, a faster app and the latest security fixes. Your account and data stay exactly as they are."
                    2 -> "Keep MILAN open. The update downloads securely and installs in one tap."
                    3 -> "Tap Install now to finish. MILAN will open the installer for you."
                    else -> msg
                },
                color = MT.c(0xFF94A3B8), fontSize = 12.sp, textAlign = TextAlign.Center, lineHeight = 20.sp
            )
            if (msg.isNotEmpty() && phase != 9) Text(msg, color = MT.c(0xFFFBBF24), fontSize = 11.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
            Spacer(Modifier.height(17.dp))
            if (phase != 2) {
                val label = when (phase) { 1 -> "Update now"; 3 -> "Install now"; else -> "Try again" }
                Box(
                    Modifier.fillMaxWidth().height(45.dp).clip(RoundedCornerShape(16.dp))
                        .background(Brush.horizontalGradient(listOf(purple, MT.c(0xFF6366F1), cyan)))
                        .drawWithContent { drawContent(); val x = shine * size.width * 2.2f - size.width * 0.6f; drawRect(Brush.linearGradient(listOf(Color.Transparent, MT.c(0x55FFFFFF), Color.Transparent), start = Offset(x - 90f, 0f), end = Offset(x + 90f, size.height))) }
                        .clickable { if (phase == 3) install() else start() },
                    contentAlignment = Alignment.Center
                ) { Text(label, color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.Bold) }
                if (phase == 1 || phase == 9) Text(
                    "Later", color = MT.c(0xFF94A3B8), fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(top = 5.dp).clip(RoundedCornerShape(12.dp)).clickable { phase = 0 }.padding(horizontal = 19.dp, vertical = 10.dp)
                )
            }
        }
    }
}
