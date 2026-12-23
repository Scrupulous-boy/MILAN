package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.Unarchive
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

/* MILAN-ARCHIVE: hide your own post without deleting it */

@Composable
fun ArchiveRow(p: Post, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember(p.id) { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(bottom = 12.dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0x267C3AED), Color(0x1A06B6D4))))
        .border(1.dp, Color(0x2EFFFFFF), RoundedCornerShape(18.dp)).clickable(enabled = !busy) {
            busy = true
            scope.launch {
                try {
                    val on = Api.archive(p.id, !p.archived)
                    Toast.makeText(ctx, if (on) "Archived. Only you can see it in your Archive." else "Back on your profile", Toast.LENGTH_SHORT).show()
                    onDone()
                } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not archive."), Toast.LENGTH_SHORT).show() }
                busy = false
            }
        }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(if (p.archived) Icons.Outlined.Unarchive else Icons.Outlined.Inventory2, contentDescription = null, tint = Color.White)
        Column(Modifier.padding(start = 12.dp).weight(1f)) {
            Text(if (p.archived) "Unarchive" else "Archive", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            Text(if (p.archived) "Show it on your profile again" else "Hide it from your profile. Only you can see it.", color = Muted, fontSize = 12.sp)
        }
        if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Color.White, strokeWidth = 2.dp)
    }
}

@Composable
fun ArchiveIcon(p: Post, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember(p.id) { mutableStateOf(false) }
    IconButton(onClick = {
        if (!busy) { busy = true; scope.launch {
            try { val on = Api.archive(p.id, !p.archived); Toast.makeText(ctx, if (on) "Archived" else "Back on your profile", Toast.LENGTH_SHORT).show(); onDone() }
            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not archive."), Toast.LENGTH_SHORT).show() }
            busy = false } }
    }) { MIcon(if (p.archived) Icons.Outlined.Unarchive else Icons.Outlined.Inventory2, contentDescription = if (p.archived) "Unarchive" else "Archive", tint = Color.White) }
}
