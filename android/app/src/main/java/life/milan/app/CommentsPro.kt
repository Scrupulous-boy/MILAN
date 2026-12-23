package life.milan.app

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

/* MILAN-COMMENTS-PRO: Instagram-style comments - hearts, replies, delete, Fortloom translation, emoji row */
private val COMMENT_EMOJIS = listOf("\u2764\uFE0F", "\uD83D\uDE4C", "\uD83D\uDD25", "\uD83D\uDC4F", "\uD83D\uDE22", "\uD83D\uDE0D", "\uD83D\uDE2E", "\uD83D\uDE02")

@Composable
private fun CommentRow(postId: String, c: Comment, reply: Boolean, onReply: () -> Unit, onDeleted: () -> Unit) {
    val scope = rememberCoroutineScope()
    var liked by remember(c.id, c.liked) { mutableStateOf(c.liked) }
    var likes by remember(c.id, c.likes) { mutableIntStateOf(c.likes) }
    var tr by remember(c.id) { mutableStateOf("") }
    var trBusy by remember { mutableStateOf(false) }
    var ask by remember { mutableStateOf(false) }
    val sc by animateFloatAsState(if (liked) 1.18f else 1f, spring(dampingRatio = 0.4f, stiffness = 500f), label = "cl")
    Row(Modifier.fillMaxWidth().padding(start = if (reply) 62.dp else 16.dp, end = 12.dp, top = 10.dp, bottom = 10.dp)) {
        Avatar(c.did, c.name, if (reply) 30.dp else 40.dp)
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(c.name.ifEmpty { "MILAN member" }, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                val a = ago(c.createdAt)
                if (a.isNotEmpty()) Text("  $a", color = Muted, fontSize = 13.sp)
            }
            RichText(c.text, emptyList(), Color(0xFFE8EAF0), 15.sp, Int.MAX_VALUE, Modifier.padding(top = 2.dp))
            if (tr.isNotEmpty()) Text(tr, color = Color(0xFFC4B5FD), fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
            Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                Text("Reply", color = Muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable { onReply() })
                if (c.text.any { it.isLetter() }) Text(
                    if (trBusy) "Translating..." else if (tr.isEmpty()) "See translation" else "Hide translation",
                    color = Muted, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.clickable {
                        if (tr.isNotEmpty()) tr = ""
                        else if (!trBusy) {
                            trBusy = true
                            scope.launch {
                                tr = try { Api.aiTranslate(c.text, if (c.text.any { it.code in 0x0900..0x097F }) "English" else "Hindi") } catch (e: Exception) { "" }
                                trBusy = false
                            }
                        }
                    }
                )
                if (c.canDelete) Text("Delete", color = Color(0xFFFF7C8A), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable { ask = true })
            }
        }
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(start = 8.dp, top = 4.dp).clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {
                val was = liked; liked = !was; likes += if (was) -1 else 1
                scope.launch {
                    try { val r = Api.likeComment(postId, c.id); liked = r.first; likes = r.second }
                    catch (e: Exception) { liked = was; likes += if (was) 1 else -1 }
                }
            }
        ) {
            MIcon(if (liked) Icons.Rounded.Favorite else Icons.Outlined.FavoriteBorder, contentDescription = "Like",
                tint = if (liked) Color(0xFFEF4444) else Color(0xCCFFFFFF), modifier = Modifier.size(22.dp).graphicsLayer { scaleX = sc; scaleY = sc })
            if (likes > 0) Text("$likes", color = Color(0xCCFFFFFF), fontSize = 12.sp)
        }
    }
    if (ask) AlertDialog(
        onDismissRequest = { ask = false },
        title = { Text("Delete this comment?") },
        text = { Text(if (reply) "It will be removed for everyone." else "It and its replies will be removed for everyone.") },
        confirmButton = { TextButton(onClick = { ask = false; scope.launch { try { Api.deleteComment(postId, c.id); onDeleted() } catch (e: Exception) { } } }) { Text("Delete", color = Color(0xFFF87171)) } },
        dismissButton = { TextButton(onClick = { ask = false }) { Text("Cancel") } }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommentsSheetV2(postId: String, onClose: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Comment>?>(null) }
    var text by remember { mutableStateOf("") }
    var replyTo by remember { mutableStateOf<Comment?>(null) }
    var err by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    val me = remember { MeCache.read(ctx) }
    suspend fun reload() { list = try { Api.comments(postId) } catch (e: Exception) { list ?: emptyList() } }
    LaunchedEffect(postId) { reload() }
    fun send(t0: String) {
        val t = t0.trim(); if (t.isEmpty() || sending) return
        sending = true; err = ""
        val r = replyTo?.let { it.re.ifEmpty { it.id } } ?: ""
        scope.launch {
            try { Api.addComment(postId, t, r); text = ""; replyTo = null; reload() }
            catch (e: Exception) { err = niceErr(e, "Could not post the comment.") }
            sending = false
        }
    }
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onClose, sheetState = sheet, containerColor = Color(0xFF16181F), dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x66FFFFFF)) }) {
        Column(Modifier.fillMaxWidth().fillMaxHeight(0.82f).imePadding()) {
            Text("Comments", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.CenterHorizontally).padding(bottom = 6.dp))
            Box(Modifier.weight(1f).fillMaxWidth()) {
                val l = list
                when {
                    l == null -> CircularProgressIndicator(color = Purple, modifier = Modifier.align(Alignment.Center))
                    l.isEmpty() -> Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("No comments yet", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                        Text("Start the conversation.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
                    }
                    else -> {
                        val tops = l.filter { it.re.isEmpty() || l.none { p -> p.id == it.re } }
                        LazyColumn(Modifier.fillMaxSize()) {
                            tops.forEach { c ->
                                item(key = c.id) { CommentRow(postId, c, false, onReply = { replyTo = c }, onDeleted = { scope.launch { reload() } }) }
                                items(l.filter { it.re == c.id }, key = { it.id }) { r -> CommentRow(postId, r, true, onReply = { replyTo = r }, onDeleted = { scope.launch { reload() } }) }
                            }
                        }
                    }
                }
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                COMMENT_EMOJIS.forEach { e -> Text(e, fontSize = 26.sp, modifier = Modifier.clip(CircleShape).clickable(enabled = !sending) { text = (text + e).take(1000) }.padding(4.dp)) }
            }
            replyTo?.let { r ->
                Row(Modifier.fillMaxWidth().background(Color(0x14FFFFFF)).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Replying to " + r.name.ifEmpty { "MILAN member" }, color = Muted, fontSize = 12.sp, modifier = Modifier.weight(1f))
                    Text("\u2715", color = Color.White, fontSize = 14.sp, modifier = Modifier.clickable { replyTo = null }.padding(4.dp))
                }
            }
            if (err.isNotEmpty()) Text(err, color = Color(0xFFFF7C8A), fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp))
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp).navigationBarsPadding(), verticalAlignment = Alignment.CenterVertically) {
                Avatar(me.first.ifEmpty { null }, me.second, 40.dp)
                Row(
                    Modifier.weight(1f).padding(start = 10.dp).clip(RoundedCornerShape(26.dp)).border(1.dp, Color(0x55FFFFFF), RoundedCornerShape(26.dp)).padding(start = 16.dp, end = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    BasicTextField(
                        text, { text = it.take(1000) }, textStyle = TextStyle(color = Color.White, fontSize = 15.sp), cursorBrush = SolidColor(Color(0xFFC4B5FD)),
                        modifier = Modifier.weight(1f).padding(vertical = 14.dp),
                        decorationBox = { inner -> if (text.isEmpty()) Text(if (replyTo != null) "Add a reply..." else "Join the conversation...", color = Muted, fontSize = 15.sp); inner() }
                    )
                    if (text.isNotBlank()) Text(if (sending) "..." else "Post", color = Color(0xFF8AB4FF), fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable(enabled = !sending) { send(text) }.padding(horizontal = 10.dp, vertical = 8.dp))
                }
            }
        }
    }
}
