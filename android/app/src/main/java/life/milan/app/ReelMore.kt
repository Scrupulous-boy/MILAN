package life.milan.app

import android.content.Context
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.ThumbUp
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* MILAN-REEL-MORE: Save button, More sheet with Fortloom "About this reel", playback speed, interested, not interested, report */
object ReelPrefs {
    private val about = HashMap<String, String>()
    private fun sp(ctx: Context) = ctx.getSharedPreferences("milan_reel_prefs", Context.MODE_PRIVATE)
    private fun get(ctx: Context, k: String): Set<String> = sp(ctx).getStringSet(k, emptySet())?.toSet() ?: emptySet()
    private fun add(ctx: Context, k: String, v: String, max: Int = 3000) {
        val s = get(ctx, k).toMutableList(); s.remove(v); s.add(v)
        val t = if (s.size > max) s.takeLast(max) else s
        sp(ctx).edit().putStringSet(k, t.toSet()).apply()
    }
    private fun del(ctx: Context, k: String, v: String) { val s = get(ctx, k).toMutableSet(); s.remove(v); sp(ctx).edit().putStringSet(k, s).apply() }
    fun isSaved(ctx: Context, id: String): Boolean = id in get(ctx, "saved")
    fun setSaved(ctx: Context, id: String, on: Boolean) { if (on) add(ctx, "saved", id) else del(ctx, "saved", id) }
    fun interested(ctx: Context, did: String) { if (did.isNotEmpty()) { add(ctx, "more", did, 500); del(ctx, "less", did) } }
    fun notInterested(ctx: Context, id: String, did: String) { add(ctx, "hide", id); if (did.isNotEmpty()) { add(ctx, "less", did, 500); del(ctx, "more", did) } }
    fun hide(ctx: Context, id: String) { add(ctx, "hide", id) }
    fun cached(id: String): String = about[id] ?: ""
    fun cache(id: String, text: String) { about[id] = text }
    fun rank(ctx: Context, list: List<Post>): List<Post> {
        val hide = get(ctx, "hide"); val more = get(ctx, "more"); val less = get(ctx, "less")
        val v = list.filter { it.id !in hide }
        return v.filter { it.did in more } + v.filter { it.did !in more && it.did !in less } + v.filter { it.did in less && it.did !in more }
    }
}

private val REASONS = listOf(
    "spam" to "Spam", "nudity" to "Nudity or sexual content", "hate" to "Hate speech or harassment",
    "violence" to "Violence or dangerous acts", "false_info" to "False information",
    "copyright" to "Copyright or stolen content", "other" to "Something else"
)

private fun reelPrompt(p: Post, question: String): String {
    val b = StringBuilder("You are Fortloom, the AI inside the MILAN app. A viewer is asking about one reel. Answer in 2 to 4 short, clear sentences, in the same language as the question. Use only the reel details below. If the details do not contain the answer, say so honestly; for example, you cannot confirm whether a video is genuine from its details alone. Do not invent facts. Question: \"" + question.take(300) + "\". Reel details: ")
    b.append("Creator: ").append(p.name.ifEmpty { "a MILAN creator" }).append(". ")
    if (p.text.isNotBlank()) b.append("Caption: \"").append(p.text.take(400)).append("\". ")
    if (p.songTitle.isNotBlank()) b.append("Song: ").append(p.songTitle).append(if (p.songArtist.isNotBlank()) " by " + p.songArtist else "").append(". ")
    if (p.ytTitle.isNotBlank()) b.append("Video title: ").append(p.ytTitle).append(". ")
    if (p.id.startsWith("cv_")) b.append("This is a stock video from Coverr. ")
    b.append("Likes: ").append(p.likes).append(". Comments: ").append(p.comments).append(".")
    return b.toString()
}

private fun reelFacts(p: Post): String {
    val parts = mutableListOf("By " + p.name.ifEmpty { "MILAN" })
    if (p.songTitle.isNotBlank()) parts.add("Song: " + p.songTitle)
    parts.add("${p.likes} likes"); parts.add("${p.comments} comments")
    return parts.joinToString("  \u00b7  ")
}

private fun speedLabel(s: Float): String = (if (s % 1f == 0f) s.toInt().toString() else s.toString()) + "x"

@Composable
fun ReelSaveButton(id: String) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var saved by remember(id) { mutableStateOf(ReelPrefs.isSaved(ctx, id)) }
    val sc by animateFloatAsState(if (saved) 1.15f else 1f, spring(dampingRatio = 0.4f, stiffness = 500f), label = "save")
    IconButton(onClick = {
        saved = !saved
        scope.launch {
            try { val s = Api.savePost(id); saved = s; ReelPrefs.setSaved(ctx, id, s) }
            catch (e: AuthException) { saved = !saved } catch (e: Exception) { saved = !saved }
        }
    }) {
        MIcon(if (saved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, contentDescription = "Save",
            tint = if (saved) Color(0xFFFFC84A) else Color.White, modifier = Modifier.size(28.dp).graphicsLayer { scaleX = sc; scaleY = sc })
    }
}

@Composable
fun ReelMoreButton(onClick: () -> Unit) {
    IconButton(onClick = onClick) { MIcon(Icons.Rounded.MoreHoriz, contentDescription = "More", tint = Color.White, modifier = Modifier.size(28.dp)) }
}

@Composable
private fun SheetRow(icon: ImageVector, title: String, sub: String, danger: Boolean = false, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(16.dp)).background(Color(0x0FFFFFFF)).clickable { onClick() }.padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(36.dp).clip(CircleShape).background(if (danger) Color(0x33EF4444) else Color(0x1FFFFFFF)), contentAlignment = Alignment.Center) {
            MIcon(icon, contentDescription = null, tint = if (danger) Color(0xFFFF7C8A) else Color.White, modifier = Modifier.size(18.dp))
        }
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(title, color = if (danger) Color(0xFFFF7C8A) else Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            if (sub.isNotEmpty()) Text(sub, color = Muted, fontSize = 12.sp)
        }
        MIcon(Icons.Rounded.ChevronRight, contentDescription = null, tint = Color(0x66FFFFFF), modifier = Modifier.size(20.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReelMoreSheet(p: Post, speed: Float, canSpeed: Boolean, onSpeed: (Float) -> Unit, onHide: () -> Unit, onClose: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var about by remember(p.id) { mutableStateOf(ReelPrefs.cached(p.id)) }
    var aboutErr by remember(p.id) { mutableStateOf(false) }
    var reporting by remember { mutableStateOf(false) }
    var note by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val purple = Color(0xFF7C3AED); val pink = Color(0xFFDB2777); val cyan = Color(0xFF06B6D4)
    fun close() { scope.launch { try { state.hide() } catch (e: Exception) { }; onClose() } }
    var q by remember(p.id) { mutableStateOf("") }
    var asked by remember(p.id) { mutableStateOf("") }
    var asking by remember { mutableStateOf(false) }
    fun ask(text: String) {
        val t = text.trim()
        if (t.isEmpty() || asking) return
        asking = true; aboutErr = false; about = ""; asked = t
        scope.launch {
            try { val a = Api.aiChat(reelPrompt(p, t), emptyList()).trim(); if (a.isNotEmpty()) about = a else aboutErr = true }
            catch (e: Exception) { aboutErr = true }
            asking = false
        }
    }
    val glow = 0.8f
    ModalBottomSheet(
        onDismissRequest = onClose, sheetState = state, containerColor = Color(0xFF0E1230), contentColor = Color.White,
        dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x55FFFFFF)) }
    ) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp).padding(bottom = 28.dp)) {
            if (p.mine && !p.story && !reporting) ArchiveRow(p) { onHide(); close() }
            if (p.mine && !p.story && !reporting && p.accessMode != "private") CollabRow(p) { close() }
            if (!reporting) {
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brush.linearGradient(listOf(Color(0xFF2A1B5E), Color(0xFF0F3A52))))
                        .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(22.dp)).padding(16.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(34.dp).graphicsLayer { alpha = glow }.clip(CircleShape).background(Brush.linearGradient(listOf(purple, cyan))), contentAlignment = Alignment.Center) {
                            MIcon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                        }
                        Column(Modifier.padding(start = 10.dp)) {
                            Text("About this reel", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                            Text("Fortloom AI", color = Color(0xFFC4B5FD), fontSize = 11.sp)
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    OutlinedTextField(
                        q, { q = it.take(300) }, placeholder = { Text("Ask anything about this reel", color = Muted) }, maxLines = 3,
                        modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = Color.White, unfocusedTextColor = Color.White, cursorColor = Color(0xFFC4B5FD),
                            focusedBorderColor = Color(0x88C4B5FD), unfocusedBorderColor = Color(0x33FFFFFF),
                            focusedContainerColor = Color(0x14000000), unfocusedContainerColor = Color(0x14000000)
                        )
                    )
                    Row(Modifier.fillMaxWidth().padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Row(Modifier.weight(1f).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf("Who sang this song?", "Is this reel genuine?", "What is this reel about?").forEach { s ->
                                Text(s, color = Color(0xFFE9E3FF), fontSize = 11.sp, modifier = Modifier.clip(RoundedCornerShape(12.dp)).background(Color(0x1FFFFFFF)).clickable { q = s; ask(s) }.padding(horizontal = 10.dp, vertical = 6.dp))
                            }
                        }
                        Spacer(Modifier.width(8.dp))
                        Box(
                            Modifier.clip(RoundedCornerShape(18.dp))
                                .background(if (q.isNotBlank() && !asking) Brush.linearGradient(listOf(purple, pink)) else Brush.linearGradient(listOf(Color(0x22FFFFFF), Color(0x22FFFFFF))))
                                .clickable(enabled = q.isNotBlank() && !asking) { ask(q) }.padding(horizontal = 18.dp, vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) { Text(if (asking) "Asking..." else "Ask", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold) }
                    }
                    if (asked.isNotEmpty()) {
                        Spacer(Modifier.height(12.dp))
                        Text(asked, color = Color(0xFFC4B5FD), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(4.dp))
                        when {
                            about.isNotEmpty() -> Text(about, color = Color(0xE6FFFFFF), fontSize = 14.sp, lineHeight = 20.sp)
                            aboutErr -> Text("Fortloom could not answer right now. Try again.", color = Color(0xFFFF7C8A), fontSize = 13.sp)
                            else -> Text("Fortloom is thinking...", color = Color.White.copy(alpha = glow), fontSize = 13.sp)
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(reelFacts(p), color = Muted, fontSize = 12.sp)
                }
                Spacer(Modifier.height(18.dp))
                Text("Playback speed", color = Muted, fontSize = 13.sp)
                if (canSpeed) {
                    Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(0.5f, 1f, 1.5f, 2f).forEach { s ->
                            val on = speed == s
                            Box(
                                Modifier.weight(1f).clip(RoundedCornerShape(14.dp))
                                    .background(if (on) Brush.linearGradient(listOf(purple, pink)) else Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF))))
                                    .clickable { onSpeed(s) }.padding(vertical = 10.dp),
                                contentAlignment = Alignment.Center
                            ) { Text(speedLabel(s), color = Color.White, fontSize = 14.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium) }
                        }
                    }
                } else Text("Speed cannot be changed on YouTube reels.", color = Color(0x99FFFFFF), fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
                Spacer(Modifier.height(14.dp))
                SheetRow(Icons.Rounded.ThumbUp, "Interested", "Show me more reels like this") {
                    ReelPrefs.interested(ctx, p.did); note = "Got it. You will see more reels like this."
                    scope.launch { delay(900); close() }
                }
                SheetRow(Icons.Rounded.VisibilityOff, "Not interested", "Hide this reel and show fewer like it") {
                    ReelPrefs.notInterested(ctx, p.id, p.did); onHide(); close()
                }
                SheetRow(Icons.Rounded.Flag, "Report", "Tell us what is wrong with this reel", danger = true) { reporting = true; note = "" }
            } else {
                Text("Why are you reporting this reel?", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                Text("Your report is anonymous. The creator will not know who reported it.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp, bottom = 8.dp))
                REASONS.forEach { (key, label) ->
                    SheetRow(Icons.Rounded.Flag, label, "") {
                        if (!busy) {
                            busy = true
                            scope.launch {
                                try {
                                    Api.reportPost(p.id, key); ReelPrefs.hide(ctx, p.id)
                                    note = "Thanks. We will review this reel."
                                    delay(900); onHide(); close()
                                } catch (e: AuthException) { note = "Please sign in again."; busy = false }
                                catch (e: Exception) { note = niceErr(e, "Could not send the report. Try again."); busy = false }
                            }
                        }
                    }
                }
            }
            if (note.isNotEmpty()) Text(note, color = if (note.startsWith("Thanks") || note.startsWith("Got it")) Color(0xFF7CE0A3) else Color(0xFFFF7C8A), fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
        }
    }
}
