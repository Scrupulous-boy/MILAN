package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.launch

/* MILAN-HIGHLIGHTS: stories kept on the profile in named circles */

object HlNav { val refresh = mutableIntStateOf(0) }

@Composable
private fun HlCover(p: Post?, size: Dp) {
    Box(Modifier.size(size).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFF2A1F5C), Color(0xFF0E1A33)))), contentAlignment = Alignment.Center) {
        if (p != null) AsyncImage(model = if (p.isImage) Api.mediaUrl(p) else "https://milanlife.in/api/thumb/${p.id}.jpg", contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun HighlightsRow(did: String, isMe: Boolean, onAuthFail: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var list by remember(did) { mutableStateOf<List<Highlight>>(emptyList()) }
    var open by remember { mutableStateOf<Highlight?>(null) }
    var manage by remember { mutableStateOf<Highlight?>(null) }
    var hint by remember { mutableStateOf(false) }
    LaunchedEffect(did, HlNav.refresh.intValue, FeedNav.refresh.intValue) {
        try { list = Api.highlights(did) } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { }
    }
    if (list.isEmpty() && !isMe) return
    LazyRow(Modifier.fillMaxWidth(), contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        if (isMe) item {
            Column(Modifier.width(68.dp).clickable { hint = true }, horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(64.dp).clip(CircleShape).border(1.dp, Color(0x33FFFFFF), CircleShape), contentAlignment = Alignment.Center) {
                    MIcon(Icons.Rounded.Add, contentDescription = "New highlight", tint = Color.White, modifier = Modifier.size(26.dp))
                }
                Text("New", color = Color.White, fontSize = 12.sp, modifier = Modifier.padding(top = 5.dp))
            }
        }
        items(list, key = { it.id }) { h ->
            Column(Modifier.width(68.dp).combinedClickable(onClick = { open = h }, onLongClick = { if (isMe) manage = h }), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(68.dp).clip(CircleShape).border(2.dp, Color(0x55FFFFFF), CircleShape).padding(3.dp)) { HlCover(h.items.firstOrNull(), 62.dp) }
                Text(h.title, color = Color.White, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 5.dp))
            }
        }
    }
    open?.let { h -> StoryViewer(StoryUser(did, h.title, h.items)) { open = null; HlNav.refresh.intValue++ } }
    if (hint) AlertDialog(onDismissRequest = { hint = false }, confirmButton = { TextButton(onClick = { hint = false }) { Text("OK") } },
        title = { Text("Make a highlight") }, text = { Text("Open your story, tap More, then Add to Highlight. Stories in a highlight stay on your profile after 24 hours.") })
    manage?.let { h ->
        var name by remember(h.id) { mutableStateOf(h.title) }
        var busy by remember(h.id) { mutableStateOf(false) }
        AlertDialog(onDismissRequest = { if (!busy) manage = null },
            title = { Text("Edit highlight") },
            text = { Column {
                OutlinedTextField(value = name, onValueChange = { name = it.take(30) }, label = { Text("Name") }, singleLine = true)
                Text("Deleting a highlight also removes its stories that are older than 24 hours.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
            } },
            confirmButton = { TextButton(enabled = !busy && name.isNotBlank(), onClick = { busy = true; scope.launch {
                try { Api.editHighlight(h.id, name.trim(), false); HlNav.refresh.intValue++ } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not rename it."), Toast.LENGTH_SHORT).show() }
                busy = false; manage = null } }) { Text("Save") } },
            dismissButton = { TextButton(enabled = !busy, onClick = { busy = true; scope.launch {
                try { Api.editHighlight(h.id, h.title, true); HlNav.refresh.intValue++ } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not delete it."), Toast.LENGTH_SHORT).show() }
                busy = false; manage = null } }) { Text("Delete", color = Color(0xFFF87171)) } })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddToHighlightSheet(item: Post, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Highlight>?>(null) }
    var name by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { list = try { Api.highlights(item.did) } catch (e: Exception) { emptyList() } }
    fun add(id: String, title: String, at: Long) {
        if (busy) return
        busy = true
        scope.launch {
            try { Api.addToHighlight(item.id, id, title, at); HlNav.refresh.intValue++; Toast.makeText(ctx, "Added to $title", Toast.LENGTH_SHORT).show(); onDone() }
            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not add it."), Toast.LENGTH_SHORT).show() }
            busy = false
        }
    }
    ModalBottomSheet(onDismissRequest = onDone, containerColor = Color(0xFF16181F), dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x66FFFFFF)) }) {
        Text("Add to Highlight", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, bottom = 6.dp))
        Text("Stories in a highlight stay on your profile after 24 hours.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(start = 20.dp, end = 20.dp, bottom = 10.dp))
        val l = list
        if (l == null) CircularProgressIndicator(color = Purple, modifier = Modifier.padding(20.dp).size(24.dp))
        else if (l.isNotEmpty()) LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            items(l, key = { it.id }) { h ->
                Column(Modifier.width(68.dp).clickable(enabled = !busy && h.id != item.hlId) { add(h.id, h.title, h.at) }, horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(Modifier.size(62.dp).clip(CircleShape).border(2.dp, if (h.id == item.hlId) Color(0xFF22D3EE) else Color(0x55FFFFFF), CircleShape).padding(3.dp)) { HlCover(h.items.firstOrNull(), 56.dp) }
                    Text(h.title, color = Color.White, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 5.dp))
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(value = name, onValueChange = { name = it.take(30) }, placeholder = { Text("New highlight name") }, singleLine = true, modifier = Modifier.weight(1f),
                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White))
            Spacer(Modifier.width(10.dp))
            Button(enabled = !busy && name.isNotBlank(), onClick = { add("", name.trim(), 0L) }, colors = ButtonDefaults.buttonColors(containerColor = Purple)) { Text("Add") }
        }
        if (item.hlId.isNotEmpty()) TextButton(enabled = !busy, onClick = { busy = true; scope.launch {
            try { Api.removeFromHighlight(item.id); HlNav.refresh.intValue++; Toast.makeText(ctx, "Removed from highlight", Toast.LENGTH_SHORT).show(); onDone() } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not remove it."), Toast.LENGTH_SHORT).show() }
            busy = false } }, modifier = Modifier.padding(start = 8.dp)) { Text("Remove from highlight", color = Color(0xFFF87171)) }
        Box(Modifier.navigationBarsPadding().padding(bottom = 12.dp))
    }
}
