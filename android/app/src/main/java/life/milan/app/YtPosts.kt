package life.milan.app

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

@Composable
fun YtBadge() {
    Row(Modifier.padding(top = 8.dp).clip(RoundedCornerShape(6.dp)).background(Color(0xE6FF0033)).padding(horizontal = 8.dp, vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(Icons.Rounded.PlayArrow, contentDescription = null, tint = Color.White, modifier = Modifier.size(14.dp))
        Text("YouTube", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 3.dp))
    }
}

@Composable
fun ReelDelete(postId: String, onDeleted: () -> Unit) {
    val scope = rememberCoroutineScope()
    var ask by remember(postId) { mutableStateOf(false) }
    var busy by remember(postId) { mutableStateOf(false) }
    IconButton(onClick = { ask = true }) { MIcon(Icons.Outlined.Delete, contentDescription = "Delete post", tint = Color.White, modifier = Modifier.size(26.dp)) }
    if (ask) AlertDialog(
        onDismissRequest = { if (!busy) ask = false },
        title = { Text("Delete this post?") }, text = { Text("It will be removed from MILAN and from your DWN.") },
        confirmButton = { TextButton(enabled = !busy, onClick = { busy = true; scope.launch { try { Api.deletePost(postId); ask = false; onDeleted() } catch (e: Exception) { }; busy = false } }) { Text(if (busy) "Deleting..." else "Delete") } },
        dismissButton = { TextButton(enabled = !busy, onClick = { ask = false }) { Text("Cancel") } }
    )
}
