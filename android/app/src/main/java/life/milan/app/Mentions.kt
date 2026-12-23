package life.milan.app

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.ClickableText
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties

/* MILAN-MENTIONS + MILAN-HASHTAGS: tappable @people and #topics in captions and comments */

object MentionPick {
    val pending = mutableStateOf<List<Pair<String, String>>>(emptyList())
    fun add(did: String, name: String) { if (pending.value.none { it.first == did }) pending.value = pending.value + (did to name) }
}

object TagNav {
    val tag = mutableStateOf<String?>(null)
    val user = mutableStateOf<Pair<String, String>?>(null)
}

@Suppress("DEPRECATION")
@Composable
fun RichText(text: String, mentions: List<Pair<String, String>>, color: Color, size: TextUnit, maxLines: Int, modifier: Modifier = Modifier) {
    val link = Color(0xFF8AB4FF)
    val ann = remember(text, mentions) {
        buildAnnotatedString {
            append(text)
            Regex("#([\\p{L}\\p{N}_]{1,50})").findAll(text).forEach { m ->
                addStyle(SpanStyle(color = link, fontWeight = FontWeight.SemiBold), m.range.first, m.range.last + 1)
                addStringAnnotation("tag", m.groupValues[1], m.range.first, m.range.last + 1)
            }
            mentions.forEach { (d, n) ->
                if (n.isNotBlank()) {
                    var i = text.indexOf("@$n")
                    while (i >= 0) {
                        val e = i + n.length + 1
                        addStyle(SpanStyle(color = link, fontWeight = FontWeight.SemiBold), i, e)
                        addStringAnnotation("user", "$d|$n", i, e)
                        i = text.indexOf("@$n", e)
                    }
                }
            }
        }
    }
    ClickableText(ann, modifier = modifier, style = TextStyle(color = color, fontSize = size), maxLines = maxLines, overflow = TextOverflow.Ellipsis) { off ->
        val u = ann.getStringAnnotations("user", off, off).firstOrNull()
        if (u != null) { val parts = u.item.split("|", limit = 2); TagNav.user.value = parts[0] to parts.getOrElse(1) { "" } }
        else ann.getStringAnnotations("tag", off, off).firstOrNull()?.let { TagNav.tag.value = it.item.lowercase() }
    }
}

@Composable
fun MentionSuggest(text: String, onText: (String) -> Unit) {
    var people by remember { mutableStateOf<List<Person>>(emptyList()) }
    LaunchedEffect(Unit) { people = try { Api.people() } catch (e: Exception) { emptyList() } }
    val q = Regex("@([\\p{L}\\p{N}_.]{0,30})$").find(text)?.groupValues?.get(1) ?: return
    val hits = people.filter { it.name.isNotBlank() && it.name.contains(q, ignoreCase = true) }.take(8)
    if (hits.isEmpty()) return
    LazyRow(contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(hits, key = { it.did }) { p ->
            Row(Modifier.clip(RoundedCornerShape(18.dp)).background(Color(0x1AFFFFFF)).clickable {
                MentionPick.add(p.did, p.name); onText(text.dropLast(q.length + 1) + "@" + p.name + " ")
            }.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Avatar(p.did, p.name, 24.dp)
                Text(p.name, color = Color.White, fontSize = 13.sp, modifier = Modifier.padding(start = 6.dp))
            }
        }
    }
}

@Composable
fun TagNavHost() {
    val u = TagNav.user.value
    val t = TagNav.tag.value
    if (u != null) Dialog(onDismissRequest = { TagNav.user.value = null }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().milanBg()) { ProfileView(u.first, u.second, false, onAuthFail = {}, onBack = { TagNav.user.value = null }) }
    } else if (t != null) TagPage(t) { TagNav.tag.value = null }
}

@Composable
private fun TagPage(tag: String, onClose: () -> Unit) {
    var list by remember(tag) { mutableStateOf<List<Post>?>(null) }
    var shown by remember { mutableStateOf<Post?>(null) }
    LaunchedEffect(tag) { list = try { Api.tagPosts(tag) } catch (e: Exception) { emptyList() } }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().milanBg()) {
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Column {
                    Text("#$tag", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    list?.let { Text("${it.size} public posts", color = Muted, fontSize = 12.sp) }
                }
            }
            val l = list
            when {
                l == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
                l.isEmpty() -> Text("No public posts with #$tag yet.", color = Muted, modifier = Modifier.padding(24.dp))
                else -> LazyVerticalGrid(columns = GridCells.Fixed(3), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    items(l, key = { it.id }) { p -> ProfileTile(p) { shown = p } }
                }
            }
        }
    }
    shown?.let { p -> PostViewer(p, canDelete = false, onClose = { shown = null }, onDeleted = { shown = null }) }
}
