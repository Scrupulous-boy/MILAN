package life.milan.app

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.util.Calendar
import java.io.File
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.border
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import kotlinx.coroutines.delay

private val IBg = Color(0xFF161B3D)
private val IPurple = Color(0xFF8B5CF6)
private val ICyan = Color(0xFF22D3EE)
private val IMuted = Color(0xFF9CA3AF)
private val IRed = Color(0xFFF87171)

@Composable
fun InsightSheet(label: String, onClose: () -> Unit) {
    val best = label == "Best Time"
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var err by remember { mutableStateOf("") }
    LaunchedEffect(label) {
        try { data = if (best) Api.insightBestTime() else Api.insightAudience() }
        catch (e: Exception) { err = "Could not load your insights. Check your connection and try again." }
    }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).fillMaxHeight(0.8f).clip(RoundedCornerShape(22.dp)).background(IBg).padding(18.dp).verticalScroll(rememberScrollState())) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(40.dp).clip(CircleShape).background(Brush.linearGradient(listOf(IPurple, ICyan))))
                Column(Modifier.padding(start = 12.dp).weight(1f)) {
                    Text(label, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    Text(if (best) "When your viewers are most active" else "Who follows and watches you", color = IMuted, fontSize = 12.sp)
                }
                TextButton(onClick = onClose) { Text("Close", color = ICyan) }
            }
            Spacer(Modifier.height(14.dp))
            val d = data
            if (err.isNotEmpty()) Text(err, color = IRed, fontSize = 13.sp)
            else if (d == null) Box(Modifier.fillMaxWidth().padding(30.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = ICyan) }
            else if (best) BestTimeBody(d)
            else AudienceBody(d)
        }
    }
}

private fun fmtHour(h: Int): String = when { h == 0 -> "12 AM"; h < 12 -> "$h AM"; h == 12 -> "12 PM"; else -> "${h - 12} PM" }

@Composable
private fun BestTimeBody(d: JSONObject) {
    val a = d.optJSONArray("hours")
    val byHour = IntArray(24)
    val byDay = IntArray(7)
    val cal = Calendar.getInstance()
    if (a != null) for (i in 0 until a.length()) {
        val h = a.optJSONArray(i) ?: continue
        cal.timeInMillis = h.optLong(0) * 3600000L
        val n = h.optInt(1)
        byHour[cal.get(Calendar.HOUR_OF_DAY)] += n
        byDay[cal.get(Calendar.DAY_OF_WEEK) - 1] += n
    }
    val total = byHour.sum()
    if (total < 10) {
        Text("Not enough views yet", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        Text("MILAN needs at least 10 views on your posts to find your best time. You have $total so far. Keep posting and check again in a few days.", color = IMuted, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
        return
    }
    var bestStart = 0
    var bestSum = -1
    for (s in 0 until 24) { val sum = byHour[s] + byHour[(s + 1) % 24]; if (sum > bestSum) { bestSum = sum; bestStart = s } }
    val days = listOf("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")
    var bestDay = 0
    for (x in 0 until 7) if (byDay[x] > byDay[bestDay]) bestDay = x
    Text("Best time to post", color = IMuted, fontSize = 12.sp)
    Text(fmtHour(bestStart) + " to " + fmtHour((bestStart + 2) % 24), color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
    Text("Best day: " + days[bestDay], color = ICyan, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
    Spacer(Modifier.height(16.dp))
    val max = (byHour.maxOrNull() ?: 1).coerceAtLeast(1)
    Row(Modifier.fillMaxWidth().height(110.dp), verticalAlignment = Alignment.Bottom) {
        for (hr in 0 until 24) {
            val frac = (byHour[hr].toFloat() / max).coerceAtLeast(0.03f)
            val hot = hr == bestStart || hr == (bestStart + 1) % 24
            Box(Modifier.weight(1f).padding(horizontal = 1.dp).fillMaxHeight(frac).clip(RoundedCornerShape(3.dp)).background(if (hot) ICyan else IPurple.copy(alpha = 0.55f)))
        }
    }
    Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        listOf("12 AM", "6 AM", "12 PM", "6 PM", "11 PM").forEach { Text(it, color = IMuted, fontSize = 10.sp) }
    }
    Text("Based on $total views of your posts in the last 90 days, shown in your phone's time zone.", color = IMuted, fontSize = 12.sp, modifier = Modifier.padding(top = 12.dp))
}

@Composable
private fun InStat(n: Int, label: String, m: Modifier) {
    Column(m.clip(RoundedCornerShape(14.dp)).background(Color(0x14FFFFFF)).padding(14.dp)) {
        Text(n.toString(), color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text(label, color = IMuted, fontSize = 12.sp)
    }
}

@Composable
private fun AudienceBody(d: JSONObject) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        InStat(d.optInt("followers"), "Followers", Modifier.weight(1f))
        InStat(d.optInt("new30"), "New in 30 days", Modifier.weight(1f))
    }
    Spacer(Modifier.height(10.dp))
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        InStat(d.optInt("views30"), "Views in 30 days", Modifier.weight(1f))
        InStat(d.optInt("viewers30"), "People who viewed", Modifier.weight(1f))
    }
    val v = d.optInt("viewers30")
    val fv = d.optInt("followerViewers30")
    if (v > 0) Text("${(fv * 100) / v}% of the people who viewed your posts in the last 30 days follow you.", color = IMuted, fontSize = 13.sp, modifier = Modifier.padding(top = 14.dp))
    Text("New followers in the last 7 days: " + d.optInt("new7"), color = Color.White, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
    val top = d.optJSONArray("top")
    if (top != null && top.length() > 0) {
        Text("Your most engaged viewers", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp, modifier = Modifier.padding(top = 18.dp, bottom = 6.dp))
        for (i in 0 until top.length()) {
            val o = top.optJSONObject(i) ?: continue
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${i + 1}", color = ICyan, fontWeight = FontWeight.Bold, modifier = Modifier.width(26.dp))
                Text(o.optString("name", "MILAN user"), color = Color.White, fontSize = 14.sp, modifier = Modifier.weight(1f))
                Text("${o.optInt("n")} views", color = IMuted, fontSize = 12.sp)
            }
        }
    } else Text("When people view your posts, your most engaged viewers will appear here.", color = IMuted, fontSize = 13.sp, modifier = Modifier.padding(top = 18.dp))
}

private fun sat(s: Float): FloatArray = ColorMatrix().apply { setSaturation(s) }.array

private val FILTERS: List<Pair<String, FloatArray?>> = listOf(
    "Original" to null,
    "Warm" to floatArrayOf(1.1f, 0f, 0f, 0f, 12f, 0f, 1.02f, 0f, 0f, 4f, 0f, 0f, 0.9f, 0f, -8f, 0f, 0f, 0f, 1f, 0f),
    "Cool" to floatArrayOf(0.92f, 0f, 0f, 0f, -6f, 0f, 1f, 0f, 0f, 0f, 0f, 0f, 1.12f, 0f, 12f, 0f, 0f, 0f, 1f, 0f),
    "Vivid" to sat(1.45f),
    "Mono" to sat(0f),
    "Vintage" to floatArrayOf(0.393f, 0.769f, 0.189f, 0f, 0f, 0.349f, 0.686f, 0.168f, 0f, 0f, 0.272f, 0.534f, 0.131f, 0f, 0f, 0f, 0f, 0f, 1f, 0f),
    "Fade" to floatArrayOf(0.85f, 0f, 0f, 0f, 25f, 0f, 0.85f, 0f, 0f, 25f, 0f, 0f, 0.85f, 0f, 25f, 0f, 0f, 0f, 1f, 0f),
    "Bright" to floatArrayOf(1.15f, 0f, 0f, 0f, 15f, 0f, 1.15f, 0f, 0f, 15f, 0f, 0f, 1.15f, 0f, 15f, 0f, 0f, 0f, 1f, 0f)
)

private fun applyFilter(src: Bitmap, m: FloatArray?): Bitmap {
    if (m == null) return src
    val out = Bitmap.createBitmap(src.width, src.height, Bitmap.Config.ARGB_8888)
    val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    p.colorFilter = ColorMatrixColorFilter(ColorMatrix(m))
    Canvas(out).drawBitmap(src, 0f, 0f, p)
    return out
}

private fun loadScaled(ctx: Context, uri: Uri, maxSide: Int): Bitmap? {
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o) }
    if (o.outWidth <= 0 || o.outHeight <= 0) return null
    var s = 1
    while (o.outWidth / s > maxSide || o.outHeight / s > maxSide) s *= 2
    val o2 = BitmapFactory.Options().apply { inSampleSize = s }
    val b = ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o2) } ?: return null
    val rot = try { ctx.contentResolver.openInputStream(uri)?.use { android.media.ExifInterface(it).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1) } ?: 1 } catch (e: Exception) { 1 }
    val deg = when (rot) { 6 -> 90f; 3 -> 180f; 8 -> 270f; else -> 0f }
    if (deg == 0f) return b
    return Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postRotate(deg) }, true)
}

private fun saveToGallery(ctx: Context, bmp: Bitmap): Boolean {
    val name = "MILAN_" + System.currentTimeMillis() + ".jpg"
    return try {
        if (Build.VERSION.SDK_INT >= 29) {
            val cv = ContentValues()
            cv.put(MediaStore.Images.Media.DISPLAY_NAME, name)
            cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            cv.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/MILAN")
            val uri = ctx.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv) ?: return false
            val os = ctx.contentResolver.openOutputStream(uri) ?: return false
            os.use { bmp.compress(Bitmap.CompressFormat.JPEG, 92, it) }
            true
        } else {
            @Suppress("DEPRECATION")
            MediaStore.Images.Media.insertImage(ctx.contentResolver, bmp, name, "MILAN Style Filter") != null
        }
    } catch (e: Exception) { false }
}

@Composable
fun FilterSheet(onClose: () -> Unit) {
    /* milan-sheet-v2: compact premium bottom sheet */
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var src by remember { mutableStateOf<Bitmap?>(null) }
    var thumb by remember { mutableStateOf<Bitmap?>(null) }
    var shown by remember { mutableStateOf<Bitmap?>(null) }
    var sel by remember { mutableStateOf(0) }
    var note by remember { mutableStateOf("") }
    var good by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    var posting by remember { mutableStateOf(false) }
    var progress by remember { mutableStateOf(0f) }
    var caption by remember { mutableStateOf("") }
    var isPublic by remember { mutableStateOf(true) }
    val enter = remember { androidx.compose.animation.core.Animatable(0f) }
    LaunchedEffect(Unit) { enter.animateTo(1f, androidx.compose.animation.core.spring(dampingRatio = 0.86f, stiffness = 340f)) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            loading = true; note = ""
            scope.launch {
                val b = withContext(Dispatchers.IO) { try { loadScaled(ctx, uri, 1600) } catch (e: Exception) { null } }
                if (b == null) { good = false; note = "Could not open this photo." }
                else {
                    src = b; sel = 0; shown = b
                    thumb = withContext(Dispatchers.Default) { Bitmap.createScaledBitmap(b, 160, (160f * b.height / b.width).toInt().coerceAtLeast(1), true) }
                }
                loading = false
            }
        }
    }
    val thumbs = remember(thumb) { thumb?.let { t -> FILTERS.map { applyFilter(t, it.second) } } }
    LaunchedEffect(sel, src) {
        val s = src
        if (s != null) { val m = FILTERS[sel].second; shown = withContext(Dispatchers.Default) { applyFilter(s, m) } }
    }
    fun post() {
        val b = shown ?: return
        if (posting) return
        posting = true; note = ""; progress = 0f
        scope.launch {
            var id = ""
            try {
                val f = withContext(Dispatchers.IO) {
                    val out = File(ctx.cacheDir, "milan_filter_" + System.currentTimeMillis() + ".jpg")
                    out.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 92, it) }
                    out
                }
                val r = Api.createPost(caption.trim(), if (isPublic) "public" else "private", "image/jpeg", f.length(), f.name, false)
                id = r.first
                val up = r.second ?: throw Exception("Could not start the upload.")
                Api.uploadMedia(ctx, up, Uri.fromFile(f), "image/jpeg", f.length()) { progress = it }
                try { f.delete() } catch (e: Exception) { }
                FeedNav.refresh.intValue++
                good = true
                note = if (SongPick.pending.value != null) "Posted to your feed with your song." else "Posted to your feed."
                delay(1200)
                onClose()
            } catch (e: Exception) {
                if (id.isNotEmpty()) { try { Api.deletePost(id) } catch (x: Exception) { } }
                val m = e.message ?: ""
                val clean = try { JSONObject(m).optString("error").ifEmpty { m } } catch (x: Exception) { m }
                good = false; note = clean.ifBlank { "Could not publish. Try again." }.take(160)
                posting = false
            }
        }
    }
    fun close() { if (!posting) onClose() }
    val maxH = (androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp * 0.88f).dp
    val sheetShape = RoundedCornerShape(topStart = 30.dp, topEnd = 30.dp)
    val song = SongPick.pending.value
    Dialog(onDismissRequest = { close() }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color(0x8C000000)).clickable(interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, indication = null) { close() }, contentAlignment = Alignment.BottomCenter) {
            Column(
                Modifier.fillMaxWidth().heightIn(max = maxH)
                    .graphicsLayer { translationY = (1f - enter.value) * 900f; alpha = enter.value.coerceIn(0f, 1f) }
                    .clip(sheetShape)
                    .background(Brush.verticalGradient(listOf(Color(0xFF1B1340), Color(0xFF0C1028))))
                    .border(1.dp, Brush.verticalGradient(listOf(Color(0x66A78BFA), Color(0x00000000))), sheetShape)
                    .clickable(interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, indication = null) { }
                    .navigationBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(start = 18.dp, end = 18.dp, top = 10.dp, bottom = 16.dp)
            ) {
                Box(Modifier.align(Alignment.CenterHorizontally).size(width = 40.dp, height = 4.dp).clip(RoundedCornerShape(50)).background(Color(0x40FFFFFF)))
                Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(34.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), IPurple, ICyan))))
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text("Style Filter", fontSize = 20.sp, fontWeight = FontWeight.Black, style = TextStyle(brush = Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFC4B5FD), Color(0xFF22D3EE)))))
                        Text("A look, a song, one perfect moment", color = IMuted, fontSize = 12.sp)
                    }
                    Box(Modifier.size(34.dp).clip(CircleShape).background(Color(0x1AFFFFFF)).clickable { close() }, contentAlignment = Alignment.Center) {
                        Text("\u2715", color = Color.White, fontSize = 14.sp)
                    }
                }
                Box(Modifier.padding(top = 14.dp).fillMaxWidth().height(if (src == null) 190.dp else 260.dp).clip(RoundedCornerShape(22.dp))
                    .background(Brush.linearGradient(listOf(Color(0x1AFFFFFF), Color(0x08FFFFFF)))).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(22.dp))
                    .clickable(enabled = src == null && !loading) { pick.launch("image/*") }, contentAlignment = Alignment.Center) {
                    val b = shown
                    if (loading) CircularProgressIndicator(color = ICyan)
                    else if (b != null) {
                        Image(b.asImageBitmap(), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        Box(Modifier.align(Alignment.TopEnd).padding(10.dp).clip(RoundedCornerShape(50)).background(Color(0x99000000)).clickable(enabled = !posting) { pick.launch("image/*") }.padding(horizontal = 12.dp, vertical = 6.dp)) {
                            Text("Change", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    } else Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.size(56.dp).clip(CircleShape).background(Brush.linearGradient(listOf(IPurple, ICyan))), contentAlignment = Alignment.Center) { Text("+", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.Bold) }
                        Text("Choose a photo", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 10.dp))
                        Text("8 looks, any song, any moment", color = IMuted, fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp))
                    }
                }
                val ts = thumbs
                if (ts != null) Row(Modifier.padding(top = 12.dp).fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    ts.forEachIndexed { i, tb ->
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clickable(enabled = !posting) { sel = i }) {
                            Box(Modifier.size(56.dp).clip(RoundedCornerShape(14.dp)).background(if (i == sel) Brush.linearGradient(listOf(IPurple, ICyan)) else Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF)))).padding(2.dp)) {
                                Image(tb.asImageBitmap(), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)))
                            }
                            Text(FILTERS[i].first, color = if (i == sel) Color.White else IMuted, fontSize = 10.sp, fontWeight = if (i == sel) FontWeight.Bold else FontWeight.Normal, modifier = Modifier.padding(top = 4.dp))
                        }
                    }
                }
                if (src != null) {
                    ComposerSongRow()
                    if (song != null) SongClipEditor(song, !posting, posting) { post() }
                    Box(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x12FFFFFF)).padding(horizontal = 14.dp, vertical = 12.dp)) {
                        if (caption.isEmpty()) Text("Write a caption", color = IMuted, fontSize = 13.sp)
                        BasicTextField(value = caption, onValueChange = { if (it.length <= 2000) caption = it }, enabled = !posting, textStyle = TextStyle(color = Color.White, fontSize = 13.sp), cursorBrush = SolidColor(ICyan), maxLines = 3, modifier = Modifier.fillMaxWidth())
                    }
                    Row(Modifier.fillMaxWidth().padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(if (isPublic) "Public, everyone can see it" else "Private, only you", color = IMuted, fontSize = 12.sp, modifier = Modifier.weight(1f))
                        Switch(checked = isPublic, onCheckedChange = { isPublic = it }, enabled = !posting)
                    }
                }
                if (posting) Box(Modifier.fillMaxWidth().padding(top = 6.dp).height(4.dp).clip(RoundedCornerShape(2.dp)).background(Color(0x22FFFFFF))) {
                    Box(Modifier.fillMaxWidth(progress.coerceIn(0.02f, 1f)).fillMaxHeight().background(Brush.horizontalGradient(listOf(IPurple, ICyan))))
                }
                if (note.isNotEmpty()) Text(note, color = if (good) ICyan else IRed, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                Row(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (src == null) {
                        Box(Modifier.weight(1f).height(50.dp).clip(RoundedCornerShape(16.dp)).background(Brush.horizontalGradient(listOf(IPurple, ICyan))).clickable(enabled = !loading) { pick.launch("image/*") }, contentAlignment = Alignment.Center) {
                            Text("Choose photo", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        }
                    } else {
                        Box(Modifier.weight(1f).height(50.dp).clip(RoundedCornerShape(16.dp)).background(Color(0x14FFFFFF)).border(1.dp, Color(0x26FFFFFF), RoundedCornerShape(16.dp)).clickable(enabled = shown != null && !saving && !posting) {
                            val b = shown
                            if (b != null) {
                                saving = true
                                scope.launch {
                                    val ok = withContext(Dispatchers.IO) { saveToGallery(ctx, b) }
                                    saving = false; good = ok
                                    note = if (ok) "Saved to your gallery in Pictures/MILAN." else "Could not save the photo. Please allow storage access and try again."
                                }
                            }
                        }, contentAlignment = Alignment.Center) {
                            if (saving) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(18.dp)) else Text("Save", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        }
                        if (song == null) Box(Modifier.weight(2f).height(50.dp).clip(RoundedCornerShape(16.dp)).background(Brush.horizontalGradient(listOf(Color(0xFFFF0033), IPurple, ICyan))).clickable(enabled = shown != null && !posting) { post() }, contentAlignment = Alignment.Center) {
                            if (posting) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(18.dp)) else Text("Publish", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

private fun mmss(s: Int): String = "%d:%02d".format(s / 60, s % 60)

@Composable
private fun ClipChip(label: String, on: Boolean, enabled: Boolean, onClick: () -> Unit) {
    Box(Modifier.padding(end = 6.dp).clip(RoundedCornerShape(50)).background(if (on) Brush.linearGradient(listOf(IPurple, ICyan)) else Brush.linearGradient(listOf(Color(0x22FFFFFF), Color(0x22FFFFFF)))).clickable(enabled = enabled) { onClick() }.padding(horizontal = 12.dp, vertical = 6.dp)) {
        Text(label, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ClipRow(label: String, sec: Int, enabled: Boolean, minus: () -> Unit, plus: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = IMuted, fontSize = 12.sp, modifier = Modifier.width(44.dp))
        Text(mmss(sec), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
        ClipChip("-1s", false, enabled, minus)
        ClipChip("+1s", false, enabled, plus)
    }
}

@Composable
private fun SongClipEditor(song: YtSong, enabled: Boolean, posting: Boolean, onPublish: () -> Unit) {
    var len by remember(song.id) { mutableStateOf(-1) }
    val total = if (len > 0) len else 600
    var a by remember(song.id) { mutableStateOf(song.start.toFloat()) }
    var b by remember(song.id) { mutableStateOf((if (song.end > song.start) song.end else song.start + (if (song.dur > 0) song.dur else 30)).toFloat()) }
    var playFrom by remember(song.id) { mutableStateOf(0) }
    var playTo by remember(song.id) { mutableStateOf(0) }
    var playing by remember(song.id) { mutableStateOf(true) }
    fun commit() {
        val maxT = (if (len > 0) len else 600).coerceAtLeast(5)
        val st = a.toInt().coerceIn(0, maxT - 5)
        val en = b.toInt().coerceIn(st + 5, maxT)
        a = st.toFloat(); b = en.toFloat()
        val cur = SongPick.pending.value ?: return
        SongPick.pending.value = cur.copy(start = st, dur = 0, end = en)
        playFrom = st; playTo = en
    }
    LaunchedEffect(song.id) {
        SongPlayer.now.value = null
        commit()
        len = if (song.src == "au" && song.len > 0) song.len else try { Api.ytLen(song.id) } catch (e: Exception) { 0 }
        commit()
    }
    val st = a.toInt(); val en = b.toInt()
    val sc = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = ICyan, inactiveTrackColor = Color(0x33FFFFFF))
    Column(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0x332A1B5C), Color(0x2206B6D4)))).border(1.dp, Color(0x33A78BFA), RoundedCornerShape(18.dp)).padding(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            SongDisc(34.dp)
            Column(Modifier.weight(1f).padding(start = 10.dp)) {
                Text(song.title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text("Plays " + mmss(st) + " to " + mmss(en) + "  (" + (en - st) + "s)", color = ICyan, fontSize = 12.sp)
            }
        }
        ClipRow("Start", st, enabled, { a = (a - 1f).coerceAtLeast(0f); commit() }, { a = (a + 1f).coerceAtMost(b - 5f); commit() })
        Slider(value = a.coerceIn(0f, total.toFloat()), onValueChange = { a = it.coerceAtMost(b - 5f).coerceAtLeast(0f) }, onValueChangeFinished = { commit() }, valueRange = 0f..total.toFloat(), enabled = enabled, colors = sc)
        ClipRow("End", en, enabled, { b = (b - 1f).coerceAtLeast(a + 5f); commit() }, { b = (b + 1f).coerceAtMost(total.toFloat()); commit() })
        Slider(value = b.coerceIn(0f, total.toFloat()), onValueChange = { b = it.coerceAtLeast(a + 5f).coerceAtMost(total.toFloat()) }, onValueChangeFinished = { commit() }, valueRange = 0f..total.toFloat(), enabled = enabled, colors = sc)
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), verticalAlignment = Alignment.CenterVertically) {
            listOf(15, 30, 60).forEach { n -> ClipChip(n.toString() + "s", en - st == n, enabled) { b = (a + n).coerceAtMost(total.toFloat()); commit() } }
            ClipChip("Full song", st == 0 && en >= total, enabled) { a = 0f; b = total.toFloat(); commit() }
        }
        Text(if (len > 0) "Song length " + mmss(len) else if (len < 0) "Reading song length..." else "Song length unknown, up to 10:00", color = IMuted, fontSize = 11.sp, modifier = Modifier.padding(top = 6.dp))
        if (playing && playTo > playFrom) { if (song.src == "au") AuClipPreview(song.id, playFrom, playTo) else YtPlayer(song.id, Modifier.padding(top = 8.dp).fillMaxWidth().height(64.dp).clip(RoundedCornerShape(12.dp)), playFrom, playTo) }
        TextButton(onClick = { playing = !playing }, enabled = enabled) { Text(if (playing) "Stop preview" else "Play preview", color = ICyan, fontSize = 12.sp) }
        Box(Modifier.padding(top = 4.dp).fillMaxWidth().height(52.dp).clip(RoundedCornerShape(16.dp)).background(Brush.horizontalGradient(listOf(Color(0xFFFF0033), IPurple, ICyan))).clickable(enabled = enabled) { onPublish() }, contentAlignment = Alignment.Center) {
            if (posting) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
            else Text("Publish   " + mmss(st) + " - " + mmss(en), color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
        }
    }
}
