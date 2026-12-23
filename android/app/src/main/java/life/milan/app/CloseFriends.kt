package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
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

/* MILAN-CLOSE-FRIENDS: pick which friends see your Close Friends stories */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CloseFriendsSheet(onDone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Triple<String, String, Boolean>>?>(null) }
    var busy by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { list = try { Api.closeFriends() } catch (e: Exception) { emptyList() } }
    ModalBottomSheet(onDismissRequest = onDone, containerColor = Color(0xFF16181F), dragHandle = { BottomSheetDefaults.DragHandle(color = Color(0x66FFFFFF)) }) {
        val l = list
        Text("Close Friends" + (l?.count { it.third }?.let { " \u00b7 $it" } ?: ""), color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 20.dp, bottom = 4.dp))
        Text("Only these friends see stories you share to Close Friends. Nobody is told when you add or remove them.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(start = 20.dp, end = 20.dp, bottom = 10.dp))
        when {
            l == null -> CircularProgressIndicator(color = Purple, modifier = Modifier.padding(20.dp).size(24.dp))
            l.isEmpty() -> Text("Close Friends are picked from your friends. Connect with people first, then add them here.", color = Muted, fontSize = 14.sp, modifier = Modifier.padding(20.dp))
            else -> LazyColumn(Modifier.fillMaxWidth().heightIn(max = 460.dp)) {
                items(l, key = { it.first }) { f ->
                    Row(Modifier.fillMaxWidth().clickable(enabled = busy.isEmpty()) {
                        busy = f.first
                        scope.launch {
                            try { Api.setClose(f.first, !f.third); list = list?.map { if (it.first == f.first) Triple(it.first, it.second, !it.third) else it } }
                            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not update."), Toast.LENGTH_SHORT).show() }
                            busy = ""
                        }
                    }.padding(horizontal = 20.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Avatar(f.first, f.second, 42.dp)
                        Text(f.second, color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f).padding(start = 12.dp))
                        Box(Modifier.size(26.dp).clip(CircleShape).background(if (f.third) Color(0xFF22C55E) else Color(0x22FFFFFF)), contentAlignment = Alignment.Center) {
                            if (busy == f.first) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(14.dp))
                            else if (f.third) MIcon(Icons.Rounded.Check, contentDescription = "On Close Friends", tint = Color.White, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }
        Box(Modifier.navigationBarsPadding().padding(bottom = 12.dp))
    }
}
