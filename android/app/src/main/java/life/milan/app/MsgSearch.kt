package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

/* Messages search: find any MILAN member by name; friends open a chat, others get Send request / Accept. */
@Composable
fun MsgSearch(onAuthFail: () -> Unit, onOpen: (String, String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var q by remember { mutableStateOf("") }
    var all by remember { mutableStateOf<List<Person>?>(null) }
    var busy by remember { mutableStateOf<String?>(null) }
    var local by remember { mutableStateOf(mapOf<String, String>()) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        all = try { Api.people() } catch (e: AuthException) { onAuthFail(); emptyList() } catch (e: Exception) { emptyList() }
        runCatching { focus.requestFocus() }
    }
    fun st(p: Person) = local[p.did] ?: p.status
    fun request(p: Person) {
        busy = p.did
        scope.launch {
            val r = runCatching { Api.msgRequest(p.did) }
            busy = null
            r.onSuccess { s ->
                if (s == "accepted") { local = local + (p.did to "friends"); onOpen(p.did, p.name) }
                else { local = local + (p.did to "sent"); Toast.makeText(ctx, "Request sent. You can chat once it is accepted.", Toast.LENGTH_SHORT).show() }
            }.onFailure { e ->
                if (e is AuthException) onAuthFail() else Toast.makeText(ctx, e.message ?: "Could not send the request.", Toast.LENGTH_SHORT).show()
            }
        }
    }
    Column(Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = q, onValueChange = { q = it }, singleLine = true,
            placeholder = { Text("Search by name", color = Muted) },
            leadingIcon = { MIcon(Icons.Rounded.Search, null, tint = Color(0xFFA78BFA)) },
            trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { MIcon(Icons.Rounded.Close, "Clear", tint = Muted) } },
            shape = RoundedCornerShape(16.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White, unfocusedTextColor = Color.White, cursorColor = Purple,
                focusedBorderColor = Purple, unfocusedBorderColor = Color(0x33FFFFFF),
                focusedContainerColor = Color(0x14FFFFFF), unfocusedContainerColor = Color(0x0FFFFFFF)
            ),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 6.dp).focusRequester(focus)
        )
        val a = all
        val list = remember(a, q, local) {
            val t = q.trim().lowercase()
            (a ?: emptyList()).filter { t.isEmpty() || it.name.lowercase().contains(t) }
                .sortedWith(compareBy<Person>({ st(it) != "friends" }, { it.name.lowercase() }))
        }
        when {
            a == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            list.isEmpty() -> Text(if (q.isBlank()) "No members yet." else "No one found for \"${q.trim()}\".", color = Muted, modifier = Modifier.padding(24.dp))
            else -> LazyColumn {
                items(list, key = { it.did }) { p ->
                    val s = st(p)
                    Row(
                        Modifier.animateItem().fillMaxWidth().clickable { if (s == "friends") onOpen(p.did, p.name) }.padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Avatar(p.did, p.name, 48.dp)
                        Column(Modifier.padding(start = 12.dp).weight(1f)) {
                            Text(p.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold, maxLines = 1)
                            Text(when (s) { "friends" -> "Tap to chat"; "sent" -> "Request sent"; "received" -> "Wants to connect with you"; else -> "Not connected yet" }, color = Muted, fontSize = 13.sp)
                        }
                        when (s) {
                            "friends" -> MIcon(Icons.Rounded.ChatBubble, "Chat", tint = Color(0xFF22D3EE))
                            "sent" -> Text("Requested", color = Muted, fontSize = 13.sp)
                            else -> Button(
                                onClick = { request(p) }, enabled = busy == null, shape = RoundedCornerShape(20.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Purple),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                            ) { Text(if (busy == p.did) "..." else if (s == "received") "Accept" else "Send request", fontSize = 13.sp) }
                        }
                    }
                }
            }
        }
    }
}
