package life.milan.app

import android.widget.Toast
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.PersonOff
import androidx.compose.material.icons.outlined.VolumeOff
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.launch

/* MILAN-PRIVACY-CONTROLS: mute, restrict and hidden words */

data class PrivCtl(val muted: List<Pair<String, String>> = emptyList(), val restricted: List<Pair<String, String>> = emptyList(), val words: List<String> = emptyList())
object PrivNav { val open = mutableStateOf(false) }

@Composable
private fun PrivCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { a.animateTo(1f, spring(dampingRatio = 0.7f, stiffness = 320f)) }
    Column(modifier.fillMaxWidth().graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationY = (1f - a.value) * 30.dp.toPx() }
        .clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020))))
        .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(24.dp)).padding(18.dp), content = content)
}

@Composable
private fun PrivPill(label: String, danger: Boolean = false, onClick: () -> Unit) {
    Text(label, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(12.dp))
        .background(if (danger) Brush.linearGradient(listOf(Color(0xFFDC2626), Color(0xFFDB2777))) else Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4))))
        .clickable { onClick() }.padding(horizontal = 14.dp, vertical = 8.dp))
}

@Composable
private fun PrivActionRow(icon: ImageVector, title: String, desc: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(18.dp)).background(Color(0x0FFFFFFF)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(18.dp))
        .clickable { onClick() }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(icon, contentDescription = null, tint = Color(0xFFC4B5FD))
        Column(Modifier.padding(start = 12.dp).weight(1f)) {
            Text(title, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            Text(desc, color = Muted, fontSize = 12.sp)
        }
    }
}

@Composable
fun ProfileMoreButton(did: String, name: String) {
    var open by remember { mutableStateOf(false) }
    IconButton(onClick = { open = true }) { MIcon(Icons.Rounded.MoreVert, contentDescription = "More", tint = Color.White) }
    if (open) PersonControlsDialog(did, name) { open = false }
}

@Composable
private fun PersonControlsDialog(did: String, name: String, onClose: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var pc by remember { mutableStateOf<PrivCtl?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { pc = try { Api.privacyControls() } catch (e: Exception) { PrivCtl() } }
    val muted = pc?.muted?.any { it.first == did } == true
    val restricted = pc?.restricted?.any { it.first == did } == true
    fun act(a: String, msg: String) {
        if (busy) return
        busy = true
        scope.launch {
            try { pc = Api.privacyAction(a, did); Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show() }
            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not save."), Toast.LENGTH_SHORT).show() }
            busy = false
        }
    }
    Dialog(onDismissRequest = onClose) {
        PrivCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RealDp(did, name, 44.dp)
                Column(Modifier.padding(start = 12.dp)) {
                    Text(name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text("Only you can see these choices.", color = Muted, fontSize = 12.sp)
                }
            }
            if (pc == null) Box(Modifier.fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            else {
                PrivActionRow(Icons.Outlined.VolumeOff, if (muted) "Unmute" else "Mute",
                    if (muted) "Their posts and stories will show in your feed again." else "Hide their posts and stories from your feed. They will not know.") {
                    act(if (muted) "unmute" else "mute", if (muted) "Unmuted $name" else "Muted $name")
                }
                PrivActionRow(Icons.Outlined.PersonOff, if (restricted) "Unrestrict" else "Restrict",
                    if (restricted) "Their comments on your posts will show to everyone again." else "Their comments on your posts show only to them and you. They will not know.") {
                    act(if (restricted) "unrestrict" else "restrict", if (restricted) "Unrestricted $name" else "Restricted $name")
                }
            }
        }
    }
}

@Composable
private fun PrivSection(title: String, desc: String, content: @Composable ColumnScope.() -> Unit) {
    PrivCard(Modifier.padding(top = 14.dp)) {
        Text(title, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        Text(desc, color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp, bottom = 8.dp))
        content()
    }
}

@Composable
private fun PrivPersonRow(did: String, name: String, action: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        RealDp(did, name, 38.dp)
        Text(name, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 10.dp).weight(1f))
        PrivPill(action) { onClick() }
    }
}

@Composable
fun PrivacyControlsDialog(onClose: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var pc by remember { mutableStateOf<PrivCtl?>(null) }
    var word by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { pc = try { Api.privacyControls() } catch (e: Exception) { PrivCtl() } }
    fun save(block: suspend () -> PrivCtl) {
        scope.launch { try { pc = block() } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not save."), Toast.LENGTH_SHORT).show() } }
    }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().milanBg().verticalScroll(rememberScrollState()).padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("Privacy controls", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            val p = pc
            if (p == null) Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            else {
                PrivSection("Hidden words", "Comments with these words are hidden on your posts. Only the person who wrote it still sees it.") {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(value = word, onValueChange = { word = it.take(30) }, placeholder = { Text("Add a word") }, singleLine = true, modifier = Modifier.weight(1f))
                        Spacer(Modifier.width(8.dp))
                        PrivPill("Add") { val w = word.trim().lowercase(); if (w.isNotEmpty() && w !in p.words) { word = ""; save { Api.hiddenWords(p.words + w) } } }
                    }
                    if (p.words.isEmpty()) Text("No hidden words yet.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
                    p.words.forEach { w ->
                        Row(Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x14FFFFFF)).padding(start = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(w, color = Color.White, fontSize = 14.sp, modifier = Modifier.weight(1f))
                            IconButton(onClick = { save { Api.hiddenWords(p.words - w) } }) { MIcon(Icons.Rounded.Close, contentDescription = "Remove $w", tint = Muted) }
                        }
                    }
                }
                PrivSection("Muted accounts", "Their posts and stories are hidden from your feed. They do not know.") {
                    if (p.muted.isEmpty()) Text("No one is muted.", color = Muted, fontSize = 13.sp)
                    p.muted.forEach { (d, n) -> PrivPersonRow(d, n, "Unmute") { save { Api.privacyAction("unmute", d) } } }
                }
                PrivSection("Restricted accounts", "Their comments on your posts show only to them and you. They do not know.") {
                    if (p.restricted.isEmpty()) Text("No one is restricted.", color = Muted, fontSize = 13.sp)
                    p.restricted.forEach { (d, n) -> PrivPersonRow(d, n, "Unrestrict") { save { Api.privacyAction("unrestrict", d) } } }
                }
                Spacer(Modifier.height(30.dp))
            }
        }
    }
}
