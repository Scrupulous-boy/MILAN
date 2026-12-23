package life.milan.app

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/* MILAN-CHAT-EXTRAS: react, reply, edit and unsend on chat messages */

data class ChatExtras(val reacts: Map<String, Map<String, String>> = emptyMap(), val edits: Map<String, String> = emptyMap(), val replies: Map<String, String> = emptyMap(), val vanishOn: Boolean = false)

val CHAT_EMOJI = listOf("\u2764\uFE0F", "\uD83D\uDE02", "\uD83D\uDE2E", "\uD83D\uDE22", "\uD83D\uDD25", "\uD83D\uDC4D")

fun applyExtras(m: ChatMsg, x: ChatExtras): ChatMsg = x.edits[m.id]?.let { m.copy(text = it) } ?: m
fun quoteText(m: ChatMsg): String = if (m.deleted) "Message deleted" else if (voiceOf(m.text) != null) "Voice message" else m.text
fun chatWithin(iso: String, minutes: Int): Boolean = try {
    val f = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US); f.timeZone = TimeZone.getTimeZone("UTC")
    System.currentTimeMillis() - (f.parse(iso)?.time ?: 0L) < minutes * 60_000L
} catch (e: Exception) { false }

@Composable
fun ReactChips(reacts: Map<String, String>) {
    val groups = reacts.values.groupingBy { it }.eachCount().entries.sortedByDescending { it.value }
    val pop = remember { Animatable(1f) }
    LaunchedEffect(reacts.size, reacts.values.joinToString()) { pop.snapTo(0.6f); pop.animateTo(1f, spring(dampingRatio = 0.4f, stiffness = 500f)) }
    Row(Modifier.padding(top = 4.dp).graphicsLayer { scaleX = pop.value; scaleY = pop.value }.clip(RoundedCornerShape(12.dp)).background(Color(0x40000000))
        .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(12.dp)).padding(horizontal = 6.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        groups.forEach { (e, n) -> Text(e, fontSize = 13.sp); if (n > 1) Text("$n ", color = Color.White, fontSize = 11.sp) }
    }
}

@Composable
fun ChatQuote(text: String) {
    Row(Modifier.padding(bottom = 6.dp).clip(RoundedCornerShape(10.dp)).background(Color(0x33000000)).padding(end = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(3.dp).height(30.dp).background(Color(0xCCFFFFFF)))
        Text(text, color = Color(0xD9FFFFFF), fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 8.dp, top = 4.dp, bottom = 4.dp))
    }
}

@Composable
fun ChatReplyBar(title: String, text: String, onClose: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp).padding(top = 6.dp).clip(RoundedCornerShape(16.dp)).background(Color(0x26FFFFFF))
        .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(16.dp)).padding(start = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(3.dp).height(34.dp).clip(RoundedCornerShape(2.dp)).background(Brush.verticalGradient(listOf(Purple, Cyan))))
        Column(Modifier.weight(1f).padding(horizontal = 10.dp, vertical = 6.dp)) {
            Text(title, color = Color(0xFFC4B5FD), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            Text(text, color = Color.White, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        IconButton(onClick = onClose) { MIcon(Icons.Rounded.Close, contentDescription = "Cancel", tint = Muted) }
    }
}

@Composable
fun ChatActionsDialog(m: ChatMsg, myReact: String, onDismiss: () -> Unit, onReact: (String) -> Unit, onReply: () -> Unit, onCopy: () -> Unit, onEdit: (() -> Unit)?, onUnsend: (() -> Unit)?) {
    Dialog(onDismissRequest = onDismiss) {
        val a = remember { Animatable(0f) }
        LaunchedEffect(Unit) { a.animateTo(1f, spring(dampingRatio = 0.7f, stiffness = 380f)) }
        Column(Modifier.fillMaxWidth().graphicsLayer { alpha = a.value.coerceIn(0f, 1f); scaleX = 0.9f + 0.1f * a.value; scaleY = 0.9f + 0.1f * a.value }
            .clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020)))).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(24.dp)).padding(16.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                CHAT_EMOJI.forEachIndexed { i, e ->
                    val s = remember { Animatable(0f) }
                    LaunchedEffect(Unit) { delay(40L * i); s.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 420f)) }
                    Box(Modifier.size(44.dp).graphicsLayer { scaleX = s.value; scaleY = s.value }.clip(CircleShape).background(if (e == myReact) Color(0x557C3AED) else Color(0x14FFFFFF))
                        .clickable { onReact(if (e == myReact) "" else e) }, contentAlignment = Alignment.Center) { Text(e, fontSize = 22.sp) }
                }
            }
            Spacer(Modifier.height(12.dp))
            ChatActionRow(Icons.Rounded.Reply, "Reply", Color.White, onReply)
            if (voiceOf(m.text) == null) ChatActionRow(Icons.Rounded.ContentCopy, "Copy", Color.White, onCopy)
            onEdit?.let { ChatActionRow(Icons.Rounded.Edit, "Edit", Color.White, it) }
            onUnsend?.let { ChatActionRow(Icons.Rounded.Undo, "Unsend", Color(0xFFF87171), it) }
        }
    }
}

@Composable
private fun ChatActionRow(icon: ImageVector, label: String, tint: Color, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { onClick() }.padding(horizontal = 10.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(20.dp))
        Text("   $label", color = tint, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
    }
}
