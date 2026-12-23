package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

/* MILAN-REPOST: share someone's public post onto your own profile, with their credit */

@Composable
fun RepostButton(p: Post, small: Boolean = false) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var on by remember(p.id) { mutableStateOf(p.reposted) }
    var n by remember(p.id) { mutableIntStateOf(p.reposts) }
    var busy by remember(p.id) { mutableStateOf(false) }
    val tap: () -> Unit = {
        if (!busy) {
            busy = true
            scope.launch {
                try {
                    val r = Api.repost(p.id); on = r.first; n = r.second
                    Toast.makeText(ctx, if (r.first) "Reposted to your profile" else "Repost removed", Toast.LENGTH_SHORT).show()
                } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not repost."), Toast.LENGTH_SHORT).show() }
                busy = false
            }
        }
    }
    val tint = if (on) Color(0xFF22C55E) else Color.White
    if (small) IconButton(onClick = tap) { MIcon(Icons.Rounded.Repeat, contentDescription = "Repost", tint = tint) }
    else Column(Modifier.padding(top = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        IconButton(onClick = tap) { MIcon(Icons.Rounded.Repeat, contentDescription = "Repost", tint = tint, modifier = Modifier.size(28.dp)) }
        if (n > 0) Text("$n", color = Color.White, fontSize = 13.sp)
    }
}
