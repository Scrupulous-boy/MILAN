package life.milan.app

import android.widget.Toast
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* MILAN-NOTES: short notes your friends see above your photo in Messages for 24 hours */

data class NoteItem(val did: String, val name: String, val text: String, val at: Long)

private val NoteRing = Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))

@Composable
fun NotesRow() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var me by remember { mutableStateOf<NoteItem?>(null) }
    var list by remember { mutableStateOf<List<NoteItem>>(emptyList()) }
    var edit by remember { mutableStateOf(false) }
    var view by remember { mutableStateOf<NoteItem?>(null) }
    LaunchedEffect(Unit) { try { val r = Api.notes(); me = r.first; list = r.second } catch (e: Exception) { } }
    val tr = rememberInfiniteTransition(label = "notes")
    val bob by tr.animateFloat(-3f, 3f, infiniteRepeatable(tween(1800, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "bob")
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 10.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        val m = me
        if (m != null) NoteBubble(m.did, "Your note", m.text.ifEmpty { "+ Note" }, m.text.isEmpty(), bob, 0) { edit = true }
        list.forEachIndexed { i, n -> NoteBubble(n.did, n.name, n.text, false, bob, i + 1) { view = n } }
    }
    if (edit) NoteEditor(me?.text ?: "", onSave = { t ->
        edit = false
        scope.launch {
            try { val r = Api.setNote(t); me = r.first; list = r.second; Toast.makeText(ctx, if (t.isBlank()) "Note removed" else "Note shared with your friends for 24 hours", Toast.LENGTH_SHORT).show() }
            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not save your note."), Toast.LENGTH_SHORT).show() }
        }
    }, onClose = { edit = false })
    view?.let { n -> NoteView(n) { view = null } }
}

@Composable
private fun NoteBubble(did: String, label: String, text: String, empty: Boolean, bob: Float, index: Int, onClick: () -> Unit) {
    val pop = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(index * 60L); pop.animateTo(1f, spring(dampingRatio = 0.5f, stiffness = 300f)) }
    Column(Modifier.width(80.dp).graphicsLayer { scaleX = pop.value; scaleY = pop.value; alpha = pop.value.coerceIn(0f, 1f) }.clickable { onClick() }, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(text, color = if (empty) Color(0xFFC4B5FD) else Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center,
            modifier = Modifier.graphicsLayer { translationY = (if (index % 2 == 0) bob else -bob) * density }.clip(RoundedCornerShape(14.dp))
                .background(if (empty) Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF))) else Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF0891B2))))
                .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(14.dp)).padding(horizontal = 8.dp, vertical = 5.dp))
        Spacer(Modifier.height(4.dp))
        Box(Modifier.size(58.dp).clip(CircleShape).background(NoteRing).padding(2.dp)) { RealDp(did, label, 54.dp) }
        Text(label, color = Muted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 3.dp))
    }
}

@Composable
private fun NoteButton(label: String, main: Boolean, onClick: () -> Unit) {
    Box(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(16.dp))
        .background(if (main) Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4))) else Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF))))
        .clickable { onClick() }.padding(vertical = 13.dp), contentAlignment = Alignment.Center) {
        Text(label, color = if (main) Color.White else Color(0xFFF87171), fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun NoteEditor(start: String, onSave: (String) -> Unit, onClose: () -> Unit) {
    var t by remember { mutableStateOf(start) }
    Dialog(onDismissRequest = onClose) {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020))))
            .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(26.dp)).padding(20.dp)) {
            Text("Share a note", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Text("Your friends see it above your photo in Messages for 24 hours.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
            OutlinedTextField(value = t, onValueChange = { t = it.take(60) }, placeholder = { Text("What's on your mind?") }, modifier = Modifier.fillMaxWidth().padding(top = 12.dp))
            Text("${t.length}/60", color = Muted, fontSize = 11.sp, modifier = Modifier.align(Alignment.End).padding(top = 4.dp))
            NoteButton("Share note", true) { if (t.isNotBlank()) onSave(t.trim()) }
            if (start.isNotEmpty()) NoteButton("Delete note", false) { onSave("") }
        }
    }
}

@Composable
private fun NoteView(n: NoteItem, onClose: () -> Unit) {
    val pop = remember { Animatable(0f) }
    LaunchedEffect(Unit) { pop.animateTo(1f, spring(dampingRatio = 0.55f, stiffness = 320f)) }
    Dialog(onDismissRequest = onClose) {
        Column(Modifier.fillMaxWidth().graphicsLayer { scaleX = 0.85f + 0.15f * pop.value; scaleY = 0.85f + 0.15f * pop.value; alpha = pop.value.coerceIn(0f, 1f) }
            .clip(RoundedCornerShape(28.dp)).background(Brush.linearGradient(listOf(Color(0xFF2A1B5E), Color(0xFF0F3A52))))
            .border(1.dp, Color(0x44FFFFFF), RoundedCornerShape(28.dp)).padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(86.dp).clip(CircleShape).background(NoteRing).padding(3.dp)) { RealDp(n.did, n.name, 80.dp) }
            Text(n.name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp))
            Text(n.text, color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 14.dp))
            NoteButton("Reply in chat", true) { onClose(); ChatNav.open(n.did, n.name) }
        }
    }
}
