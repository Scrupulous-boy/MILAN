package life.milan.app

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.*

/* Add a story straight from the phone's gallery; stories expire on the server after 24 hours. */
object StoryAdd {
    val busy = mutableStateOf(false)
    val progress = mutableFloatStateOf(0f)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    fun start(ctx: Context, uri: Uri) {
        if (busy.value) return
        val app = ctx.applicationContext
        busy.value = true; progress.floatValue = 0f
        scope.launch {
            val r = runCatching {
                var name = "story"; var size = 0L
                withContext(Dispatchers.IO) {
                    app.contentResolver.query(uri, null, null, null, null)?.use { c ->
                        if (c.moveToFirst()) {
                            val ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); val si = c.getColumnIndex(OpenableColumns.SIZE)
                            if (ni >= 0) name = c.getString(ni) ?: name
                            if (si >= 0) size = c.getLong(si)
                        }
                    }
                }
                val mime = app.contentResolver.getType(uri) ?: "image/jpeg"
                if (!mime.startsWith("image/") && !mime.startsWith("video/")) error("Please choose a photo or a video.")
                val (_, up) = withContext(Dispatchers.IO) { Api.createPost("", "public", mime, size, name, true) }
                if (up != null) Api.uploadMedia(app, up, uri, mime, size) { progress.floatValue = it }
            }
            busy.value = false
            if (r.isSuccess) { FeedNav.refresh.intValue++; Toast.makeText(app, "Story added. It stays for 24 hours.", Toast.LENGTH_SHORT).show() }
            else Toast.makeText(app, r.exceptionOrNull()?.message ?: "Could not add the story. Please try again.", Toast.LENGTH_LONG).show()
        }
    }
}

object StoryHold { val on = mutableStateOf(false) }

@Composable
fun MyStoryCircle(did: String?, label: String, hasStory: Boolean, onOpen: () -> Unit) {
    val ctx = LocalContext.current
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? -> if (uri != null) StoryAdd.start(ctx, uri) }
    val launch: () -> Unit = { if (!StoryAdd.busy.value) pick.launch(arrayOf("image/*", "video/*")) }
    Box {
        StoryCircle(did, label, ring = hasStory, plus = true) { if (hasStory) onOpen() else launch() }
        Box(Modifier.padding(start = 38.dp, top = 38.dp).size(34.dp).clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { launch() })
        if (StoryAdd.busy.value) CircularProgressIndicator(
            progress = { StoryAdd.progress.floatValue.coerceIn(0.03f, 1f) },
            modifier = Modifier.padding(start = 2.dp).size(68.dp), color = Color(0xFF22D3EE), strokeWidth = 3.dp, trackColor = Color(0x33FFFFFF)
        )
    }
}

@Composable
fun StoryDelete(item: Post, modifier: Modifier, onDeleted: () -> Unit) {
    if (!item.mine) return
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var ask by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    IconButton(onClick = { ask = true; StoryHold.on.value = true }, modifier = modifier) { MIcon(Icons.Rounded.DeleteOutline, "Delete story", tint = Color.White) }
    if (ask) AlertDialog(
        onDismissRequest = { if (!busy) { ask = false; StoryHold.on.value = false } },
        title = { Text("Delete this story?") },
        text = { Text("It will be removed for everyone right away.") },
        confirmButton = {
            TextButton(enabled = !busy, onClick = {
                busy = true
                scope.launch {
                    val ok = runCatching { withContext(Dispatchers.IO) { Api.deletePost(item.id) } }.isSuccess
                    busy = false; ask = false; StoryHold.on.value = false
                    if (ok) { FeedNav.refresh.intValue++; Toast.makeText(ctx, "Story deleted", Toast.LENGTH_SHORT).show(); onDeleted() }
                    else Toast.makeText(ctx, "Could not delete the story. Please try again.", Toast.LENGTH_SHORT).show()
                }
            }) { Text(if (busy) "Deleting..." else "Delete", color = Color(0xFFF87171)) }
        },
        dismissButton = { TextButton(enabled = !busy, onClick = { ask = false; StoryHold.on.value = false }) { Text("Cancel") } }
    )
}
