package life.milan.app

import androidx.compose.material.icons.rounded.Search
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

data class Conv(val did: String, val name: String, val last: String, val at: String, val lastSender: String)
data class ChatFriend(val did: String, val name: String)
data class ChatMsg(val id: String, val text: String, val sender: String, val sentAt: String, val readAt: String, val deleted: Boolean, val pending: Boolean = false)

object ChatNav {
    val target = mutableStateOf<Pair<String, String>?>(null)
    fun open(did: String, name: String) { target.value = did to name }
}

fun nowIso(): String = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date())

fun hhmm(iso: String): String {
    return try {
        val f = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
        val d = f.parse(iso.take(19)) ?: return ""
        SimpleDateFormat("HH:mm", Locale.getDefault()).format(d)
    } catch (e: Exception) { "" }
}

fun niceErr(e: Exception, fb: String): String {
    val m = e.message ?: return fb
    return try { JSONObject(m.substring(m.indexOf('{'))).optString("error").ifEmpty { fb } } catch (x: Exception) { if (m.length < 120) m else fb }
}

@Composable
private fun Loader() { Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) } }

@Composable
fun MessagesScreen(onAuthFail: () -> Unit) {
    var open by remember { mutableStateOf<Pair<String, String>?>(null) }
    val target = ChatNav.target.value
    LaunchedEffect(target) { if (target != null) { open = target; ChatNav.target.value = null } }
    BackHandler(enabled = open != null) { open = null }
    val o = open
    if (o == null) ConversationList(onAuthFail) { d, n -> open = d to n }
    else ChatThread(o.first, o.second.ifEmpty { "MILAN member" }, onAuthFail) { open = null }
}

@Composable
fun ConversationList(onAuthFail: () -> Unit, onOpen: (String, String) -> Unit) {
    var convs by remember { mutableStateOf<List<Conv>?>(null) }
    var friends by remember { mutableStateOf<List<ChatFriend>?>(null) }
    var picking by remember { mutableStateOf(false) }
    var searching by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        while (true) { AppFg.awaitOn();
            try { convs = Api.chatConversations(); err = "" }
            catch (e: AuthException) { onAuthFail(); return@LaunchedEffect }
            catch (e: Exception) { if (convs == null) err = niceErr(e, "Could not load chats.") }
            delay(10_000)
        }
    }
    LaunchedEffect(picking) {
        if (picking && friends == null) friends = try { Api.chatFriends() } catch (e: AuthException) { onAuthFail(); emptyList() } catch (e: Exception) { emptyList() }
    }
    Column(Modifier.fillMaxSize().milanBg()) {
        Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 6.dp, top = 8.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(if (searching) "Find people" else if (picking) "New message" else "Messages", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            IconButton(onClick = { searching = !searching; if (searching) picking = false }) {
                MIcon(if (searching) Icons.Rounded.Close else Icons.Rounded.Search, contentDescription = "Search people", tint = Color.White)
            }
            IconButton(onClick = { picking = !picking; if (picking) searching = false }) {
                MIcon(if (picking) Icons.Rounded.Close else Icons.Outlined.Edit, contentDescription = "New message", tint = Color.White)
            }
        }
        if (searching) MsgSearch(onAuthFail) { d, n -> searching = false; onOpen(d, n) } else if (picking) {
            val f = friends
            when {
                f == null -> Loader()
                f.isEmpty() -> Text("You can message friends only. Your friends will appear here.", color = Muted, modifier = Modifier.padding(24.dp))
                else -> LazyColumn {
                    items(f, key = { it.did }) { p ->
                        Row(
                            Modifier.fillMaxWidth().clickable { picking = false; onOpen(p.did, p.name) }.padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Avatar(p.did, p.name, 50.dp)
                            Text(p.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 12.dp))
                        }
                    }
                }
            }
        } else {
            val c = convs
            when {
                c == null && err.isEmpty() -> Loader()
                c == null -> Text(err, color = Muted, modifier = Modifier.padding(24.dp))
                c.isEmpty() -> Text("No messages yet. Tap the pencil to start a chat.", color = Muted, modifier = Modifier.padding(24.dp))
                else -> LazyColumn {
                    items(c, key = { it.did }) { cv ->
                        Row(
                            Modifier.fillMaxWidth().clickable { onOpen(cv.did, cv.name) }.padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Avatar(cv.did, cv.name, 54.dp)
                            Column(Modifier.padding(start = 12.dp).weight(1f)) {
                                Text(cv.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold, maxLines = 1)
                                Text((if (cv.lastSender != cv.did) "You: " else "") + cv.last, color = Muted, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(hhmm(cv.at), color = Muted, fontSize = 11.sp, modifier = Modifier.padding(start = 8.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ChatThread(did: String, name: String, onAuthFail: () -> Unit, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    var msgs by remember(did) { mutableStateOf<List<ChatMsg>>(emptyList()) }
    var loaded by remember(did) { mutableStateOf(false) }
    var err by remember(did) { mutableStateOf("") }
    var input by remember(did) { mutableStateOf("") }
    val listState = rememberLazyListState()
    fun merge(add: List<ChatMsg>) {
        if (add.isEmpty()) return
        val m = LinkedHashMap<String, ChatMsg>()
        msgs.forEach { m[it.id] = it }
        add.forEach { m[it.id] = it }
        msgs = m.values.sortedBy { it.sentAt }
    }
    LaunchedEffect(did) {
        var tick = 0
        while (true) { AppFg.awaitOn();
            try {
                val last = if (tick % 5 == 0) null else msgs.lastOrNull { !it.pending }?.sentAt
                merge(Api.chatMessages(did, last))
                loaded = true; err = ""
                val unread = msgs.filter { it.sender == did && it.readAt.isEmpty() && !it.pending }.map { it.id }
                if (unread.isNotEmpty()) {
                    try { Api.markChatRead(did, unread); msgs = msgs.map { if (it.id in unread) it.copy(readAt = "read") else it } } catch (e: Exception) { }
                }
            } catch (e: AuthException) { onAuthFail(); return@LaunchedEffect }
            catch (e: Exception) { if (!loaded) err = niceErr(e, "Could not open this chat."); loaded = true }
            tick++
            delay(3000)
        }
    }
    LaunchedEffect(msgs.size) { if (msgs.isNotEmpty()) listState.animateScrollToItem(msgs.size - 1) }
    fun send() {
        val t = input.trim()
        if (t.isEmpty()) return
        val cid = "a" + System.currentTimeMillis().toString(36) + (1000..9999).random()
        input = ""
        merge(listOf(ChatMsg(cid, t, "me", nowIso(), "", false, pending = true)))
        scope.launch {
            try {
                val m = Api.sendChat(did, t, cid)
                msgs = msgs.filter { it.id != cid }
                merge(listOf(if (m.id.isEmpty()) m.copy(id = cid) else m))
                err = ""
            } catch (e: AuthException) { onAuthFail() }
            catch (e: Exception) { msgs = msgs.filter { it.id != cid }; input = t; err = niceErr(e, "Message could not be sent.") }
        }
    }
    var rec by remember(did) { mutableStateOf(false) }
    fun sendVoice(f: java.io.File, secs: Int) {
        val cid = "v" + System.currentTimeMillis().toString(36) + (1000..9999).random()
        merge(listOf(ChatMsg(cid, "Voice message (" + voiceMmss(secs) + ")", "me", nowIso(), "", false, pending = true)))
        scope.launch {
            try {
                val ref = Api.uploadVoice(f, did, secs)
                val m = Api.sendChat(did, voiceText(ref, secs), cid)
                msgs = msgs.filter { it.id != cid }
                merge(listOf(if (m.id.isEmpty()) m.copy(id = cid) else m))
                err = ""
            } catch (e: AuthException) { onAuthFail() }
            catch (e: Exception) { msgs = msgs.filter { it.id != cid }; err = niceErr(e, "Voice message could not be sent.") }
            finally { f.delete() }
        }
    }
    Column(Modifier.fillMaxSize().milanBg()) {
        Row(Modifier.fillMaxWidth().padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Avatar(did, name, 36.dp)
            Text(name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.padding(start = 10.dp))
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when {
                !loaded -> Loader()
                msgs.isEmpty() -> Text(if (err.isNotEmpty()) err else "Say hi to $name.", color = Muted, modifier = Modifier.align(Alignment.Center).padding(24.dp))
                else -> LazyColumn(state = listState, contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxSize()) {
                    items(msgs, key = { it.id }) { m -> Bubble(m, m.sender != did) }
                }
            }
        }
        if (err.isNotEmpty() && msgs.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp))
        if (rec) VoiceRecordBar(onCancel = { rec = false }, onDone = { f, s -> rec = false; sendVoice(f, s) }, onErr = { rec = false; err = it })
        else Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = input, onValueChange = { input = it.take(4000) }, placeholder = { Text("Message...") },
                maxLines = 4, shape = RoundedCornerShape(24.dp), modifier = Modifier.weight(1f)
            )
            if (input.isBlank()) MicButton(onStart = { rec = true }, onDenied = { err = "Allow microphone access to send voice messages." })
            else IconButton(onClick = { send() }) {
                MIcon(Icons.Rounded.Send, contentDescription = "Send", tint = Purple)
            }
        }
    }
}

@Composable
fun Bubble(m: ChatMsg, mine: Boolean) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start) {
        Column(
            Modifier.widthIn(max = 280.dp).clip(RoundedCornerShape(18.dp))
                .background(if (mine) Brush.linearGradient(listOf(Purple, Color(0xFF6D28D9))) else SolidColor(Card))
                .padding(horizontal = 14.dp, vertical = 8.dp)
        ) {
            if (m.deleted) Text("This message was deleted", color = Muted, fontStyle = FontStyle.Italic, fontSize = 14.sp)
            else { val vo = voiceOf(m.text); if (vo != null) VoicePlayer(vo.first, vo.second) else Text(m.text, color = Color.White, fontSize = 15.sp) }
            val tick = if (!mine) "" else if (m.pending) "  sending" else if (m.readAt.isNotEmpty()) "  \u2713\u2713" else "  \u2713"
            Text(hhmm(m.sentAt) + tick, color = Color(0xB3FFFFFF), fontSize = 10.sp, modifier = Modifier.align(Alignment.End))
        }
    }
}
