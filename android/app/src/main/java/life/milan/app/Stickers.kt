package life.milan.app

import android.widget.Toast
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/* MILAN-STICKERS: poll, question and quiz stickers on stories */

object StickerPick { val pending = mutableStateOf<JSONObject?>(null) }

private class StickerData(o: JSONObject) {
    val type = o.optString("type"); val q = o.optString("q")
    val opts = o.optJSONArray("opts")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList()
    val counts = o.optJSONArray("counts")?.let { a -> (0 until a.length()).map { a.optInt(it) } } ?: emptyList()
    val total = o.optInt("total"); val mine = o.optInt("mine", -1); val answer = o.optInt("answer", -1); val answered = o.optBoolean("answered")
    val answers = o.optJSONArray("answers")?.let { a -> (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { it.optString("did") to it.optString("text") } } ?: emptyList()
}

@Composable
private fun StickerButton(label: String, main: Boolean, onClick: () -> Unit) {
    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
        .background(if (main) Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4))) else Brush.linearGradient(listOf(Color(0x22FFFFFF), Color(0x22FFFFFF))))
        .clickable { onClick() }.padding(vertical = 12.dp), contentAlignment = Alignment.Center) {
        Text(label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun StickerCard(modifier: Modifier, content: @Composable ColumnScope.() -> Unit) {
    val pop = remember { Animatable(0f) }
    LaunchedEffect(Unit) { pop.animateTo(1f, spring(dampingRatio = 0.5f, stiffness = 300f)) }
    Column(modifier.graphicsLayer { scaleX = pop.value; scaleY = pop.value; alpha = pop.value.coerceIn(0f, 1f); rotationZ = -3f * (1f - pop.value) }
        .clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xF22A1B5E), Color(0xF20F3A52))))
        .border(1.dp, Color(0x44FFFFFF), RoundedCornerShape(24.dp)).padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally, content = content)
}

@Composable
fun StoryStickerView(p: Post, modifier: Modifier) {
    if (p.sticker.isEmpty()) return
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var raw by remember(p.id) { mutableStateOf(p.sticker) }
    val s = remember(raw) { try { StickerData(JSONObject(raw)) } catch (e: Exception) { null } } ?: return
    var busy by remember(p.id) { mutableStateOf(false) }
    var asking by remember(p.id) { mutableStateOf(false) }
    var showAnswers by remember(p.id) { mutableStateOf(false) }
    fun vote(choice: Int, text: String = "") {
        if (busy) return
        busy = true
        scope.launch {
            try { val r = Api.stickerVote(p.id, choice, text); if (r.isNotEmpty()) raw = r }
            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not send."), Toast.LENGTH_SHORT).show() }
            busy = false
        }
    }
    val icon = when (s.type) { "poll" -> "\uD83D\uDCCA"; "quiz" -> "\uD83E\uDDE0"; else -> "\u2753" }
    StickerCard(modifier.fillMaxWidth()) {
        Text(icon + "  " + s.q, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Spacer(Modifier.height(12.dp))
        if (s.type == "question") {
            if (p.mine) StickerButton(if (s.total == 1) "1 answer" else "${s.total} answers", true) { if (s.total > 0) { showAnswers = true; StoryHold.on.value = true } }
            else if (s.answered) StickerButton("Answer sent \u2713", false) { }
            else StickerButton("Tap to answer", true) { asking = true; StoryHold.on.value = true }
        } else {
            val done = p.mine || s.mine > -1
            s.opts.forEachIndexed { i, label ->
                val pct = if (s.total > 0 && i < s.counts.size) s.counts[i].toFloat() / s.total else 0f
                val fill by animateFloatAsState(if (done) pct else 0f, tween(700), label = "fill")
                val good = s.type == "quiz" && done && i == s.answer
                val bad = s.type == "quiz" && done && i == s.mine && s.mine != s.answer
                val edge by animateColorAsState(if (good) Color(0xFF22C55E) else if (bad) Color(0xFFEF4444) else if (i == s.mine) Color(0xFFC4B5FD) else Color(0x33FFFFFF), tween(400), label = "edge")
                Box(Modifier.fillMaxWidth().padding(vertical = 4.dp).height(46.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x1FFFFFFF)).border(1.5.dp, edge, RoundedCornerShape(14.dp))
                    .clickable(enabled = !done && !busy) { vote(i) }) {
                    Box(Modifier.fillMaxHeight().fillMaxWidth(fill).background(Brush.horizontalGradient(
                        if (good) listOf(Color(0x8822C55E), Color(0x4422C55E)) else if (bad) listOf(Color(0x88EF4444), Color(0x44EF4444)) else listOf(Color(0x887C3AED), Color(0x4406B6D4)))))
                    Row(Modifier.fillMaxSize().padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                        if (done) Text("${(pct * 100).toInt()}%", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
            if (done) Text(if (s.total == 1) "1 vote" else "${s.total} votes", color = Color(0xCCFFFFFF), fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
        }
    }
    if (asking) StickerAskDialog(s.q, onSend = { t -> asking = false; StoryHold.on.value = false; vote(-1, t) }, onClose = { asking = false; StoryHold.on.value = false })
    if (showAnswers) Dialog(onDismissRequest = { showAnswers = false; StoryHold.on.value = false }) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Color(0xFF0D1020)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(24.dp)).padding(16.dp)) {
            Text("Answers", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()).padding(top = 8.dp)) {
                s.answers.forEach { (d, t) ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        RealDp(d, "", 34.dp)
                        Text(t, color = Color.White, fontSize = 14.sp, modifier = Modifier.padding(start = 10.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun StickerAskDialog(q: String, onSend: (String) -> Unit, onClose: () -> Unit) {
    var t by remember { mutableStateOf("") }
    Dialog(onDismissRequest = onClose) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020)))).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(24.dp)).padding(18.dp)) {
            Text(q, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
            OutlinedTextField(value = t, onValueChange = { t = it.take(200) }, placeholder = { Text("Type your answer") }, modifier = Modifier.fillMaxWidth().padding(top = 10.dp))
            Spacer(Modifier.height(12.dp))
            StickerButton("Send", true) { if (t.isNotBlank()) onSend(t.trim()) }
        }
    }
}

@Composable
fun StickerChip() {
    var open by remember { mutableStateOf(false) }
    val has = StickerPick.pending.value != null
    Text(if (has) "\u2713 Sticker" else "+ Sticker", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(start = 8.dp).clip(RoundedCornerShape(12.dp))
            .background(Brush.linearGradient(if (has) listOf(Color(0xFF16A34A), Color(0xFF0891B2)) else listOf(Purple, Color(0xFFDB2777))))
            .clickable { open = true }.padding(horizontal = 12.dp, vertical = 7.dp))
    if (open) StickerEditor(StickerPick.pending.value, onDone = { StickerPick.pending.value = it; open = false }, onRemove = { StickerPick.pending.value = null; open = false }, onClose = { open = false })
}

@Composable
private fun StickerEditor(start: JSONObject?, onDone: (JSONObject) -> Unit, onRemove: () -> Unit, onClose: () -> Unit) {
    var type by remember { mutableStateOf(start?.optString("type")?.ifEmpty { null } ?: "poll") }
    var q by remember { mutableStateOf(start?.optString("q") ?: "") }
    val opts = remember { mutableStateListOf("", "", "", "").also { l -> start?.optJSONArray("opts")?.let { a -> for (i in 0 until minOf(4, a.length())) l[i] = a.optString(i) } } }
    var answer by remember { mutableIntStateOf((start?.optInt("answer", 0) ?: 0).coerceAtLeast(0)) }
    var err by remember { mutableStateOf("") }
    Dialog(onDismissRequest = onClose) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020))))
            .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(26.dp)).verticalScroll(rememberScrollState()).padding(18.dp)) {
            Text("Add a sticker", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Row(Modifier.padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("poll" to "\uD83D\uDCCA Poll", "question" to "\u2753 Question", "quiz" to "\uD83E\uDDE0 Quiz").forEach { (k, l) ->
                    Text(l, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.clip(RoundedCornerShape(12.dp))
                        .background(if (type == k) Purple else Color(0x14FFFFFF)).clickable { type = k; err = "" }.padding(horizontal = 12.dp, vertical = 8.dp))
                }
            }
            OutlinedTextField(value = q, onValueChange = { q = it.take(120) }, placeholder = { Text(when (type) { "poll" -> "Ask something, like Tea or coffee?"; "quiz" -> "Ask a quiz question"; else -> "Ask me anything" }) }, modifier = Modifier.fillMaxWidth())
            val n = when (type) { "poll" -> 2; "quiz" -> 4; else -> 0 }
            for (i in 0 until n) Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (type == "quiz") Box(Modifier.size(26.dp).clip(CircleShape).background(if (answer == i) Color(0xFF22C55E) else Color(0x22FFFFFF)).clickable { answer = i }, contentAlignment = Alignment.Center) {
                    if (answer == i) Text("\u2713", color = Color.White, fontSize = 13.sp)
                }
                OutlinedTextField(value = opts[i], onValueChange = { opts[i] = it.take(30) }, placeholder = { Text(if (type == "quiz" && i >= 2) "Option ${i + 1} (optional)" else "Option ${i + 1}") },
                    singleLine = true, modifier = Modifier.weight(1f).padding(start = if (type == "quiz") 8.dp else 0.dp))
            }
            if (type == "quiz") Text("Tap the circle next to the right answer.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
            if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
            Spacer(Modifier.height(12.dp))
            StickerButton("Add sticker", true) {
                val o = opts.take(n).map { it.trim() }
                val filled = o.filter { it.isNotEmpty() }
                when {
                    q.isBlank() -> err = "Write a question first."
                    type == "poll" && filled.size < 2 -> err = "A poll needs two answers."
                    type == "quiz" && (filled.size < 2 || answer >= o.size || o[answer].isEmpty()) -> err = "Fill at least two options and mark the right one."
                    else -> onDone(JSONObject().put("type", type).put("q", q.trim()).put("opts", JSONArray(filled)).put("answer", if (type == "quiz") filled.indexOf(o[answer]) else -1))
                }
            }
            if (start != null) { Spacer(Modifier.height(8.dp)); StickerButton("Remove sticker", false) { onRemove() } }
        }
    }
}
