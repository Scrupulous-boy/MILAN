package life.milan.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import org.json.JSONArray
import org.json.JSONObject
import coil.compose.AsyncImage

/* MILAN-DRAFTS: unfinished posts saved on this phone */

data class Draft(val id: String, val text: String, val uris: List<String>, val story: Boolean, val at: Long)

object Drafts {
    private fun prefs(c: Context) = c.getSharedPreferences("milan_drafts", Context.MODE_PRIVATE)
    fun list(c: Context): List<Draft> = try {
        val a = JSONArray(prefs(c).getString("d", "[]") ?: "[]")
        (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { o ->
            val u = o.optJSONArray("uris")
            Draft(o.optString("id"), o.optString("text"), if (u == null) emptyList() else (0 until u.length()).map { u.optString(it) }, o.optBoolean("story"), o.optLong("at"))
        }.sortedByDescending { it.at }
    } catch (e: Exception) { emptyList() }
    private fun write(c: Context, l: List<Draft>) {
        val a = JSONArray()
        l.take(20).forEach { d -> a.put(JSONObject().put("id", d.id).put("text", d.text).put("uris", JSONArray(d.uris)).put("story", d.story).put("at", d.at)) }
        prefs(c).edit().putString("d", a.toString()).apply()
    }
    fun save(c: Context, id: String, text: String, uris: List<Uri>, story: Boolean) {
        uris.forEach { u -> try { c.contentResolver.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (e: Exception) { } }
        val nid = id.ifEmpty { "d" + System.currentTimeMillis().toString(36) }
        write(c, listOf(Draft(nid, text, uris.map { it.toString() }, story, System.currentTimeMillis())) + list(c).filter { it.id != nid })
        Toast.makeText(c, "Saved to drafts", Toast.LENGTH_SHORT).show()
    }
    fun remove(c: Context, id: String) { write(c, list(c).filter { it.id != id }) }
}

private fun draftAgo(ms: Long): String {
    val s = (System.currentTimeMillis() - ms) / 1000
    return when { s < 60 -> "Just now"; s < 3600 -> "${s / 60} min ago"; s < 86400 -> "${s / 3600} h ago"; else -> "${s / 86400} d ago" }
}

@Composable
private fun DraftCard(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020))))
        .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(26.dp)).padding(20.dp), content = content)
}

@Composable
private fun DraftButton(label: String, main: Boolean, color: Color = Color.White, onClick: () -> Unit) {
    Box(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(16.dp))
        .background(if (main) Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4))) else Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF))))
        .clickable { onClick() }.padding(vertical = 13.dp), contentAlignment = Alignment.Center) {
        Text(label, color = color, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun SaveDraftDialog(onSave: () -> Unit, onDiscard: () -> Unit, onKeep: () -> Unit) {
    Dialog(onDismissRequest = onKeep) {
        DraftCard {
            MIcon(Icons.Outlined.EditNote, contentDescription = null, tint = Color(0xFFC4B5FD), modifier = Modifier.size(34.dp))
            Text("Save this post as a draft?", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp))
            Text("Your caption, photos and videos stay on this phone, so you can finish it later.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
            DraftButton("Save draft", true, onClick = onSave)
            DraftButton("Discard", false, Color(0xFFF87171), onDiscard)
            DraftButton("Keep editing", false, onClick = onKeep)
        }
    }
}

@Composable
fun DraftsDialog(list: List<Draft>, onPick: (Draft) -> Unit, onDelete: (Draft) -> Unit, onNew: () -> Unit) {
    Dialog(onDismissRequest = onNew) {
        DraftCard {
            Text("Drafts (${list.size})", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Text("Pick up where you left off.", color = Muted, fontSize = 13.sp)
            Column(Modifier.heightIn(max = 380.dp).verticalScroll(rememberScrollState()).padding(top = 10.dp)) {
                list.forEach { d ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 5.dp).clip(RoundedCornerShape(16.dp)).background(Color(0x0FFFFFFF)).clickable { onPick(d) }.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(56.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF151827)), contentAlignment = Alignment.Center) {
                            MIcon(Icons.Outlined.EditNote, contentDescription = null, tint = Muted)
                            if (d.uris.isNotEmpty()) AsyncImage(model = Uri.parse(d.uris[0]), contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        }
                        Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
                            Text(d.text.ifBlank { if (d.story) "Story draft" else "Post draft" }, color = Color.White, fontSize = 14.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text((if (d.uris.size > 1) "${d.uris.size} items · " else "") + draftAgo(d.at), color = Muted, fontSize = 12.sp)
                        }
                        IconButton(onClick = { onDelete(d) }) { MIcon(Icons.Outlined.Delete, contentDescription = "Delete draft", tint = Color(0xFFF87171)) }
                    }
                }
            }
            DraftButton("New post", true, onClick = onNew)
        }
    }
}
