package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Folder
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject

/* MILAN-COLLECTIONS: saved posts sorted into named folders */

object ColNav { val refresh = mutableIntStateOf(0) }

@Composable
private fun ColChip(label: String, on: Boolean, modifier: Modifier = Modifier) {
    Box(modifier.clip(RoundedCornerShape(18.dp)).background(if (on) Color.White else Color(0x1AFFFFFF)).padding(horizontal = 14.dp, vertical = 8.dp)) {
        Text(label, color = if (on) Color.Black else Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
    }
}

@Composable
private fun ColNameDialog(title: String, start: String, onDismiss: () -> Unit, onDelete: (() -> Unit)? = null, onSave: (String) -> Unit) {
    var v by remember { mutableStateOf(start) }
    AlertDialog(onDismissRequest = onDismiss, title = { Text(title) },
        text = { Column {
            OutlinedTextField(value = v, onValueChange = { v = it.take(40) }, label = { Text("Name") }, singleLine = true)
            if (onDelete != null) Text("Deleting a collection keeps its posts in All saved.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
        } },
        confirmButton = { TextButton(enabled = v.isNotBlank(), onClick = { onSave(v.trim()) }) { Text("Save") } },
        dismissButton = { if (onDelete != null) TextButton(onClick = onDelete) { Text("Delete", color = Color(0xFFF87171)) } else TextButton(onClick = onDismiss) { Text("Cancel") } })
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun SavedCollectionsBar(selected: String, onSelect: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var cols by remember { mutableStateOf<List<SavedCol>>(emptyList()) }
    var creating by remember { mutableStateOf(false) }
    var manage by remember { mutableStateOf<SavedCol?>(null) }
    LaunchedEffect(ColNav.refresh.intValue) { try { cols = Api.collections() } catch (e: Exception) { } }
    LazyRow(Modifier.fillMaxWidth(), contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        item { ColChip("All", selected.isEmpty(), Modifier.clickable { onSelect("") }) }
        items(cols, key = { it.id }) { c -> ColChip(c.name + " \u00b7 " + c.count, selected == c.id, Modifier.combinedClickable(onClick = { onSelect(c.id) }, onLongClick = { manage = c })) }
        item { ColChip("+ New", false, Modifier.clickable { creating = true }) }
    }
    if (creating) ColNameDialog("New collection", "", onDismiss = { creating = false }) { n ->
        scope.launch { try { Api.newCollection(n); ColNav.refresh.intValue++ } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not create it."), Toast.LENGTH_SHORT).show() }; creating = false }
    }
    manage?.let { c ->
        ColNameDialog("Edit collection", c.name, onDismiss = { manage = null }, onDelete = {
            scope.launch { try { Api.editCollection(c.id, JSONObject().put("delete", true)); if (selected == c.id) onSelect(""); ColNav.refresh.intValue++ } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not delete it."), Toast.LENGTH_SHORT).show() }; manage = null }
        }) { n -> scope.launch { try { Api.editCollection(c.id, JSONObject().put("name", n)); ColNav.refresh.intValue++ } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not rename it."), Toast.LENGTH_SHORT).show() }; manage = null } }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CollectionSheet(postId: String, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var cols by remember { mutableStateOf<List<SavedCol>?>(null) }
    var name by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { cols = try { Api.collections() } catch (e: Exception) { emptyList() } }
    fun toggle(c: SavedCol) {
        if (busy) return
        busy = true
        val inIt = postId in c.ids
        scope.launch {
            try {
                Api.editCollection(c.id, JSONObject().put(if (inIt) "remove" else "add", postId))
                if (!inIt) ReelPrefs.setSaved(ctx, postId, true)
                ColNav.refresh.intValue++
                Toast.makeText(ctx, if (inIt) "Removed from ${c.name}" else "Saved to ${c.name}", Toast.LENGTH_SHORT).show(); onDone()
            } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not update it."), Toast.LENGTH_SHORT).show() }
            busy = false
        }
    }
    ModalBottomSheet(onDismissRequest = onDone, containerColor = Color(0xFF16181F), dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x66FFFFFF)) }) {
        Text("Save to collection", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, bottom = 8.dp))
        val l = cols
        if (l == null) CircularProgressIndicator(color = Purple, modifier = Modifier.padding(20.dp).size(24.dp))
        else LazyColumn(Modifier.fillMaxWidth().heightIn(max = 320.dp)) {
            items(l, key = { it.id }) { c ->
                Row(Modifier.fillMaxWidth().clickable(enabled = !busy) { toggle(c) }.padding(horizontal = 20.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    MIcon(Icons.Outlined.Folder, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
                    Text(c.name, color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f).padding(start = 14.dp))
                    if (postId in c.ids) MIcon(Icons.Rounded.Check, contentDescription = "In this collection", tint = Color(0xFF22D3EE), modifier = Modifier.size(20.dp))
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(value = name, onValueChange = { name = it.take(40) }, placeholder = { Text("New collection name") }, singleLine = true, modifier = Modifier.weight(1f),
                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White))
            Spacer(Modifier.width(10.dp))
            Button(enabled = !busy && name.isNotBlank(), colors = ButtonDefaults.buttonColors(containerColor = Purple), onClick = {
                busy = true
                val n = name.trim()
                scope.launch {
                    try {
                        val id = Api.newCollection(n); Api.editCollection(id, JSONObject().put("add", postId)); ReelPrefs.setSaved(ctx, postId, true); ColNav.refresh.intValue++
                        Toast.makeText(ctx, "Saved to $n", Toast.LENGTH_SHORT).show(); onDone()
                    } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not create it."), Toast.LENGTH_SHORT).show() }
                    busy = false
                }
            }) { Text("Create") }
        }
        Box(Modifier.navigationBarsPadding().padding(bottom = 12.dp))
    }
}
