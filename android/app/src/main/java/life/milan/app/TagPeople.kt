package life.milan.app

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage

/* MILAN-TAG-PEOPLE: tag MILAN users in a new post (did to name) */
object TagPick { val pending = mutableStateOf<List<Pair<String, String>>>(emptyList()) }

@Composable
fun TagPeopleRow(busy: Boolean) {
    var open by remember { mutableStateOf(false) }
    val tags = TagPick.pending.value
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Color(0x12FFFFFF)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(20.dp))
            .clickable(enabled = !busy) { open = true }.padding(horizontal = 14.dp, vertical = 12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(36.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFF06B6D4), Color(0xFF7C3AED)))), contentAlignment = Alignment.Center) {
                MIcon(Icons.Rounded.PersonAdd, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
            }
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text("Tag people", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text(if (tags.isEmpty()) "Their profile will show this post" else "${tags.size} tagged", color = Muted, fontSize = 11.sp)
            }
            MIcon(Icons.Rounded.ChevronRight, contentDescription = null, tint = Color(0x66FFFFFF), modifier = Modifier.size(20.dp))
        }
        if (tags.isNotEmpty()) Row(Modifier.padding(top = 10.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            tags.forEach { (d, n) ->
                Row(Modifier.clip(RoundedCornerShape(14.dp)).background(Color(0x337C3AED)).padding(start = 10.dp, end = 6.dp, top = 5.dp, bottom = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("@$n", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.width(4.dp))
                    Box(Modifier.size(18.dp).clip(CircleShape).clickable(enabled = !busy) { TagPick.pending.value = TagPick.pending.value.filter { it.first != d } }, contentAlignment = Alignment.Center) {
                        MIcon(Icons.Rounded.Close, contentDescription = "Remove", tint = Color.White, modifier = Modifier.size(12.dp))
                    }
                }
            }
        }
    }
    if (open) TagPickerDialog { open = false }
}

@Composable
private fun TagPickerDialog(onDone: () -> Unit) {
    var all by remember { mutableStateOf<List<Person>>(emptyList()) }
    var q by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    LaunchedEffect(Unit) { try { all = Api.people() } catch (e: Exception) { err = niceErr(e, "Could not load people.") }; loading = false }
    Dialog(onDismissRequest = onDone, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().milanBg().imePadding()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(40.dp).clip(CircleShape).background(Color(0x1AFFFFFF)).clickable { onDone() }, contentAlignment = Alignment.Center) {
                    MIcon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White)
                }
                Text("Tag people", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f).padding(start = 12.dp))
                Box(
                    Modifier.clip(RoundedCornerShape(20.dp)).background(Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFFDB2777)))).clickable { onDone() }.padding(horizontal = 18.dp, vertical = 9.dp),
                    contentAlignment = Alignment.Center
                ) { Text("Done", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold) }
            }
            OutlinedTextField(
                q, { q = it.take(60) }, placeholder = { Text("Search people", color = Muted) }, singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp), shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White, unfocusedTextColor = Color.White, cursorColor = Color(0xFFC4B5FD),
                    focusedBorderColor = Color(0x88C4B5FD), unfocusedBorderColor = Color(0x33FFFFFF),
                    focusedContainerColor = Color(0x14000000), unfocusedContainerColor = Color(0x14000000)
                )
            )
            val sel = TagPick.pending.value
            val shown = all.filter { q.isBlank() || it.name.contains(q, ignoreCase = true) }
            if (loading) Text("Loading people...", color = Muted, modifier = Modifier.padding(20.dp))
            else if (err.isNotEmpty()) Text(err, color = Color(0xFFFF7C8A), modifier = Modifier.padding(20.dp))
            else if (shown.isEmpty()) Text("No people found.", color = Muted, modifier = Modifier.padding(20.dp))
            LazyColumn(Modifier.weight(1f).padding(top = 8.dp)) {
                items(shown, key = { it.did }) { p ->
                    val on = sel.any { it.first == p.did }
                    Row(
                        Modifier.fillMaxWidth().clickable {
                            val cur = TagPick.pending.value
                            TagPick.pending.value = if (cur.any { it.first == p.did }) cur.filter { it.first != p.did } else if (cur.size >= 20) cur else cur + (p.did to p.name.ifEmpty { "MILAN user" })
                        }.padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        AsyncImage(model = Api.avatarUrl(p.did), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(42.dp).clip(CircleShape).background(Color(0x33FFFFFF)))
                        Text(p.name.ifEmpty { "MILAN user" }, color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f).padding(start = 12.dp))
                        Box(
                            Modifier.size(26.dp).clip(CircleShape).background(if (on) Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF06B6D4))) else Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF))))
                                .border(1.dp, if (on) Color.Transparent else Color(0x44FFFFFF), CircleShape),
                            contentAlignment = Alignment.Center
                        ) { if (on) MIcon(Icons.Rounded.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp)) }
                    }
                }
            }
        }
    }
}
