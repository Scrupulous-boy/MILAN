package life.milan.app

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AddCircleOutline
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/* MILAN-STORY-OWNER: Instagram-style bar on your own story - Activity (viewers), Share, WhatsApp, Save, More */
@Composable
private fun BarItem(icon: ImageVector, label: String, onClick: () -> Unit) {
    Column(Modifier.width(66.dp).clip(RoundedCornerShape(12.dp)).clickable { onClick() }.padding(vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        MIcon(icon, contentDescription = label, tint = Color.White, modifier = Modifier.size(24.dp))
        Text(label, color = Color.White, fontSize = 11.sp, maxLines = 1, modifier = Modifier.padding(top = 4.dp))
    }
}

@Composable
private fun SheetLine(icon: ImageVector, label: String, red: Boolean = false, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable { onClick() }.padding(horizontal = 22.dp, vertical = 15.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(icon, contentDescription = null, tint = if (red) Color(0xFFFF6B6B) else Color.White, modifier = Modifier.size(22.dp))
        Text(label, color = if (red) Color(0xFFFF6B6B) else Color.White, fontSize = 16.sp, fontWeight = if (red) FontWeight.SemiBold else FontWeight.Normal, modifier = Modifier.padding(start = 16.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoryOwnerBar(item: Post, modifier: Modifier, onDeleted: () -> Unit) {
    val ctx = LocalContext.current
    val clip = LocalClipboardManager.current
    val scope = rememberCoroutineScope()
    var viewers by remember(item.id) { mutableStateOf<List<Pair<String, String>>?>(null) }
    var showViewers by remember { mutableStateOf(false) }
    var showMore by remember { mutableStateOf(false) }
    var askDelete by remember { mutableStateOf(false) }
    var showHl by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    LaunchedEffect(item.id) { viewers = try { Api.viewers(item.id) } catch (e: Exception) { emptyList() } }
    LaunchedEffect(showViewers, showMore, askDelete, showHl) { StoryHold.on.value = showViewers || showMore || askDelete || showHl }
    val link = "https://milanlife.in/r/" + item.id
    fun share(pkg: String?) {
        val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "See my story on MILAN: $link")
        if (pkg != null) { try { ctx.startActivity(Intent(i).setPackage(pkg)); return } catch (e: Exception) { } }
        ctx.startActivity(Intent.createChooser(i, "Share"))
    }
    fun save() {
        try {
            val dm = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            val ext = if (item.isVideo) "mp4" else "jpg"
            dm.enqueue(
                DownloadManager.Request(Uri.parse(Api.mediaUrl(item))).setTitle("MILAN story")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "MILAN/story-" + item.id.takeLast(12) + "." + ext)
            )
            Toast.makeText(ctx, "Saving to Downloads/MILAN", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) { Toast.makeText(ctx, "Could not save. Try again.", Toast.LENGTH_SHORT).show() }
    }
    Row(
        modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(Color.Transparent, Color(0xCC000000)))).navigationBarsPadding().padding(horizontal = 8.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        BarItem(Icons.Outlined.Visibility, "Activity" + (viewers?.let { " \u00b7 ${it.size}" } ?: "")) { showViewers = true }
        Spacer(Modifier.weight(1f))
        BarItem(Icons.Outlined.Share, "Share to") { share(null) }
        BarItem(Icons.Outlined.Link, "WhatsApp") { share("com.whatsapp") }
        BarItem(Icons.Outlined.Download, if (item.isVideo) "Save video" else "Save photo") { save() }
        BarItem(Icons.Rounded.MoreVert, "More") { showMore = true }
    }
    if (showViewers) ModalBottomSheet(onDismissRequest = { showViewers = false }, containerColor = Color(0xFF16181F), dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x66FFFFFF)) }) {
        val v = viewers ?: emptyList()
        Text("Viewers \u00b7 ${v.size}", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, bottom = 8.dp))
        if (v.isEmpty()) Text("No views yet. Views appear here as people watch your story.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(20.dp))
        else LazyColumn(Modifier.fillMaxWidth().heightIn(max = 460.dp)) {
            items(v, key = { it.first }) { (d, n) ->
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Avatar(d, n, 42.dp)
                    Text(n, color = Color.White, fontSize = 15.sp, modifier = Modifier.padding(start = 12.dp))
                }
            }
        }
        Box(Modifier.navigationBarsPadding().padding(bottom = 12.dp))
    }
    if (showMore) ModalBottomSheet(onDismissRequest = { showMore = false }, containerColor = Color(0xFF16181F), dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x66FFFFFF)) }) {
        SheetLine(Icons.Outlined.AddCircleOutline, "Add to Highlight") { showMore = false; showHl = true }
        SheetLine(Icons.Outlined.DeleteOutline, "Delete", red = true) { showMore = false; askDelete = true }
        SheetLine(Icons.Outlined.Download, if (item.isVideo) "Save video" else "Save photo") { showMore = false; save() }
        SheetLine(Icons.Outlined.Share, "Share") { showMore = false; share(null) }
        SheetLine(Icons.Outlined.Link, "Copy link") { showMore = false; clip.setText(AnnotatedString(link)); Toast.makeText(ctx, "Link copied", Toast.LENGTH_SHORT).show() }
        Box(Modifier.navigationBarsPadding().padding(bottom = 12.dp))
    }
    if (showHl) AddToHighlightSheet(item) { showHl = false }
    if (askDelete) AlertDialog(
        onDismissRequest = { if (!deleting) askDelete = false },
        title = { Text("Delete this story?") },
        text = { Text("It will be removed for everyone right away.") },
        confirmButton = {
            TextButton(enabled = !deleting, onClick = {
                deleting = true
                scope.launch {
                    val ok = runCatching { withContext(Dispatchers.IO) { Api.deletePost(item.id) } }.isSuccess
                    deleting = false; askDelete = false
                    if (ok) { FeedNav.refresh.intValue++; Toast.makeText(ctx, "Story deleted", Toast.LENGTH_SHORT).show(); onDeleted() }
                    else Toast.makeText(ctx, "Could not delete the story. Please try again.", Toast.LENGTH_SHORT).show()
                }
            }) { Text(if (deleting) "Deleting..." else "Delete", color = Color(0xFFF87171)) }
        },
        dismissButton = { TextButton(enabled = !deleting, onClick = { askDelete = false }) { Text("Cancel") } }
    )
}
