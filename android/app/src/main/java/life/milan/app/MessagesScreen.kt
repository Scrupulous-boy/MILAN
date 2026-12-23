package life.milan.app

import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.animateFloat
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import kotlin.math.sin
import kotlin.math.cos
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
data class ChatMsg(val id: String, val text: String, val sender: String, val sentAt: String, val readAt: String, val deleted: Boolean, val pending: Boolean = false, val replyTo: String = "")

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
                c.isEmpty() -> Column { NotesRow(); Text("No messages yet. Tap the pencil to start a chat.", color = Muted, modifier = Modifier.padding(24.dp)) }
                else -> LazyColumn {
                    item { NotesRow() }
                    items(c, key = { it.did }) { cv ->
                        Row(
                            Modifier.fillMaxWidth().clickable { onOpen(cv.did, cv.name) }.padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Avatar(cv.did, cv.name, 54.dp)
                            Column(Modifier.padding(start = 12.dp).weight(1f)) {
                                Text(cv.name.ifEmpty { "MILAN member" }, color = Color.White, fontWeight = FontWeight.SemiBold, maxLines = 1)
                                Text((callOf(cv.last)?.let { callLabel(it, cv.lastSender != cv.did) } ?: ((if (cv.lastSender != cv.did) "You: " else "") + cv.last)), color = Muted, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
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
    var extras by remember(did) { mutableStateOf(ChatExtras()) }
    var actFor by remember(did) { mutableStateOf<ChatMsg?>(null) }
    var replyFor by remember(did) { mutableStateOf<ChatMsg?>(null) }
    var editFor by remember(did) { mutableStateOf<ChatMsg?>(null) }
    val listState = rememberLazyListState()
    fun merge(add: List<ChatMsg>) {
        if (add.isEmpty()) return
        val m = LinkedHashMap<String, ChatMsg>()
        msgs.forEach { m[it.id] = it }
        add.forEach { m[it.id] = it }
        msgs = m.values.sortedWith(compareBy<ChatMsg>({ chatEpoch(it.sentAt) }, { it.id }))
    }
    LaunchedEffect(did) {
        var tick = 0
        while (true) { AppFg.awaitOn();
            try {
                val last = if (tick % 5 == 0) null else msgs.lastOrNull { !it.pending }?.sentAt
                Api.chatMessagesX(did, last).let { (l, x) -> if (last == null) msgs = msgs.filter { it.pending || l.any { n -> n.id == it.id } }; merge(l); extras = x }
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
        editFor?.let { e -> val eid = e.id; editFor = null; input = ""; scope.launch { try { extras = Api.chatEdit(did, eid, t) } catch (ex: AuthException) { onAuthFail() } catch (ex: Exception) { err = niceErr(ex, "Could not edit.") } }; return }
        val rt = replyFor?.id ?: ""; replyFor = null
        val cid = "a" + System.currentTimeMillis().toString(36) + (1000..9999).random()
        input = ""
        merge(listOf(ChatMsg(cid, t, "me", nowIso(), "", false, pending = true, replyTo = rt)))
        scope.launch {
            try {
                val m = Api.sendChat(did, t, cid, rt)
                msgs = msgs.filter { it.id != cid }
                merge(listOf(if (m.id.isEmpty()) m.copy(id = cid) else m))
                err = ""
            } catch (e: AuthException) { onAuthFail() }
            catch (e: Exception) { msgs = msgs.filter { it.id != cid }; input = t; err = niceErr(e, "Message could not be sent.") }
        }
    }
    LaunchedEffect(Unit) { if (ChatMe.did.value.isEmpty()) try { val me0 = Api.me(); ChatMe.name.value = me0.name; ChatMe.did.value = me0.did } catch (e: Exception) { } }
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
    Box(Modifier.fillMaxSize().milanBg()) {
    ChatAura()
    if (extras.vanishOn) Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color(0x332E1065), Color(0xCC05030F)))))
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().background(Color(0x400D1020)).padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Box(Modifier.size(42.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(2.dp)) { RealDp(did, name, 38.dp) }
            Column(Modifier.padding(start = 10.dp).weight(1f)) {
                Text(name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    MIcon(if (extras.vanishOn) Icons.Rounded.VisibilityOff else Icons.Rounded.Lock, contentDescription = null, tint = if (extras.vanishOn) Color(0xFFC4B5FD) else Color(0xFF86EFAC), modifier = Modifier.size(11.dp))
                    Text(if (extras.vanishOn) " Vanish mode: seen messages disappear" else " Private chat", color = if (extras.vanishOn) Color(0xFFC4B5FD) else Color(0xFF86EFAC), fontSize = 11.sp)
                }
            }
            ChatCallButtons(did, name)
            VanishToggle(extras.vanishOn) { on -> scope.launch { try { extras = Api.chatVanish(did, on) } catch (ex: AuthException) { onAuthFail() } catch (ex: Exception) { err = niceErr(ex, "Could not change vanish mode.") } } }
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when {
                !loaded -> Loader()
                msgs.isEmpty() -> Text(if (err.isNotEmpty()) err else "Say hi to $name.", color = Muted, modifier = Modifier.align(Alignment.Center).padding(24.dp))
                else -> LazyColumn(state = listState, contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxSize()) {
                    items(msgs, key = { it.id }) { m0 ->
                        val m = applyExtras(m0, extras)
                        val rp = (extras.replies[m.id] ?: m.replyTo.ifEmpty { null })?.let { pid -> msgs.firstOrNull { it.id == pid } }
                        Bubble(m, m.sender != did, name, did,
                            replyText = rp?.let { r -> (if (r.sender == did) name else "You") + ": " + quoteText(applyExtras(r, extras)) } ?: "",
                            reacts = extras.reacts[m.id] ?: emptyMap(), edited = extras.edits.containsKey(m.id),
                            onLong = { if (!m.pending && !m.deleted) actFor = m })
                    }
                }
            }
        }
        if (err.isNotEmpty() && msgs.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 12.sp, modifier = Modifier.padding(horizontal = 16.dp))
        replyFor?.let { r -> ChatReplyBar("Replying to " + (if (r.sender == did) name else "yourself"), quoteText(applyExtras(r, extras))) { replyFor = null } }
        editFor?.let { e -> ChatReplyBar("Editing message", quoteText(applyExtras(e, extras))) { editFor = null; input = "" } }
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
    actFor?.let { a ->
        val mineA = a.sender != did
        val clip = LocalClipboardManager.current
        ChatActionsDialog(a, myReact = extras.reacts[a.id]?.get(ChatMe.did.value) ?: "", onDismiss = { actFor = null },
            onReact = { e -> actFor = null; scope.launch { try { extras = Api.chatReact(did, a.id, e) } catch (ex: AuthException) { onAuthFail() } catch (ex: Exception) { err = niceErr(ex, "Could not react.") } } },
            onReply = { replyFor = a; editFor = null; actFor = null },
            onCopy = { clip.setText(androidx.compose.ui.text.AnnotatedString(applyExtras(a, extras).text)); actFor = null },
            onEdit = if (mineA && voiceOf(a.text) == null && callOf(a.text) == null && chatWithin(a.sentAt, 15)) ({ editFor = a; replyFor = null; input = applyExtras(a, extras).text; actFor = null }) else null,
            onUnsend = if (mineA) ({
                actFor = null
                scope.launch {
                    try {
                        Api.unsend(did, a.id)
                        voiceOf(a.text)?.let { v -> try { Api.deleteVoice(v.first) } catch (ex: Exception) { } }
                        msgs = msgs.map { if (it.id == a.id) it.copy(deleted = true) else it }
                    } catch (ex: AuthException) { onAuthFail() } catch (ex: Exception) { err = niceErr(ex, "Could not unsend.") }
                }
            }) else null)
    }
    }
}

@Composable
fun Bubble(m: ChatMsg, mine: Boolean, peerName: String = "", peerDid: String = "", replyText: String = "", reacts: Map<String, String> = emptyMap(), edited: Boolean = false, onLong: () -> Unit = {}) {
    /* MILAN-CHAT-PREMIUM: gradient and glass bubbles, new messages spring in, voice notes show who sent them */
    val enter = remember(m.id) { Animatable(if (m.pending || chatFresh(m.sentAt)) 0f else 1f) }
    LaunchedEffect(m.id) { if (enter.value < 1f) enter.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 340f)) }
    val vo = if (m.deleted) null else voiceOf(m.text)
    val shape = if (mine) RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 20.dp, bottomEnd = 6.dp) else RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomStart = 6.dp, bottomEnd = 20.dp)
    Row(Modifier.fillMaxWidth().padding(start = if (mine) 48.dp else 0.dp, end = if (mine) 0.dp else 48.dp)
        .graphicsLayer { alpha = enter.value.coerceIn(0f, 1f); translationY = (1f - enter.value) * 14.dp.toPx() },
        horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start, verticalAlignment = Alignment.Bottom) {
        if (!mine) Box(Modifier.width(36.dp)) { if (peerDid.isNotEmpty()) RealDp(peerDid, peerName, 28.dp) }
        Column(
            Modifier.widthIn(max = 290.dp)
                .shadow(if (mine) 10.dp else 4.dp, shape, ambientColor = if (mine) Purple else Color.Black, spotColor = if (mine) Purple else Color.Black)
                .clip(shape)
                .background(if (mine) Brush.linearGradient(listOf(Color(0xFF8B5CF6), Color(0xFF6D28D9), Color(0xFF4338CA))) else Brush.linearGradient(listOf(Color(0x26FFFFFF), Color(0x12FFFFFF))))
                .border(1.dp, if (mine) Color(0x33FFFFFF) else Color(0x22FFFFFF), shape)
                .pointerInput(m.id) { detectTapGestures(onLongPress = { onLong() }) }
                .padding(horizontal = if (vo != null) 10.dp else 14.dp, vertical = if (vo != null) 8.dp else 9.dp)
        ) {
            if (replyText.isNotEmpty() && !m.deleted) ChatQuote(replyText)
            if (m.deleted) Text("This message was deleted", color = Muted, fontStyle = FontStyle.Italic, fontSize = 14.sp)
            else if (callOf(m.text) != null) CallLogRow(callOf(m.text)!!, mine)
            else if (vo != null) VoicePlayer(vo.first, vo.second, vo.first.substringBefore("/"), if (mine) ChatMe.name.value else peerName)
            else ChatLinkText(m.text, mine)
            Row(Modifier.align(Alignment.End).padding(top = 3.dp), verticalAlignment = Alignment.CenterVertically) {
                if (edited && !m.deleted) Text("Edited  ", color = Color(0xB3FFFFFF), fontSize = 10.sp, fontStyle = FontStyle.Italic)
                Text(hhmm(m.sentAt), color = Color(0xB3FFFFFF), fontSize = 10.sp)
                if (mine) {
                    Spacer(Modifier.width(4.dp))
                    if (m.pending) MIcon(Icons.Rounded.Schedule, contentDescription = "Sending", tint = Color(0xB3FFFFFF), modifier = Modifier.size(12.dp))
                    else if (m.readAt.isNotEmpty()) MIcon(Icons.Rounded.DoneAll, contentDescription = "Read", tint = Color(0xFF67E8F9), modifier = Modifier.size(14.dp))
                    else MIcon(Icons.Rounded.Done, contentDescription = "Sent", tint = Color(0xB3FFFFFF), modifier = Modifier.size(14.dp))
                }
            }
            if (reacts.isNotEmpty() && !m.deleted) ReactChips(reacts)
        }
    }
}

private fun chatFresh(iso: String): Boolean = try {
    val f = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US); f.timeZone = TimeZone.getTimeZone("UTC")
    System.currentTimeMillis() - (f.parse(iso)?.time ?: 0L) < 8000
} catch (e: Exception) { false }

/* slow glowing colours and drifting sparkles behind the chat */
@Composable
fun ChatAura() {
    val tr = rememberInfiniteTransition(label = "aura")
    val a by tr.animateFloat(0f, 1f, infiniteRepeatable(tween(9000, easing = LinearEasing), RepeatMode.Reverse), label = "a")
    val b by tr.animateFloat(0f, 1f, infiniteRepeatable(tween(13000, easing = LinearEasing), RepeatMode.Reverse), label = "b")
    val c by tr.animateFloat(0f, 6.2832f, infiniteRepeatable(tween(20000, easing = LinearEasing), RepeatMode.Restart), label = "c")
    val t by tr.animateFloat(0f, 1f, infiniteRepeatable(tween(24000, easing = LinearEasing), RepeatMode.Restart), label = "t")
    Canvas(Modifier.fillMaxSize()) {
        val w = size.width; val h = size.height
        fun orb(x: Float, y: Float, r: Float, col: Color) { drawCircle(Brush.radialGradient(listOf(col, Color.Transparent), center = Offset(x, y), radius = r), radius = r, center = Offset(x, y)) }
        orb(w * (0.15f + 0.5f * a), h * (0.22f + 0.12f * sin(c)), w * 0.75f, Color(0x557C3AED))
        orb(w * (0.85f - 0.5f * b), h * (0.62f + 0.1f * cos(c)), w * 0.8f, Color(0x4406B6D4))
        orb(w * (0.5f + 0.3f * cos(c)), h * (0.95f - 0.2f * a), w * 0.65f, Color(0x33EC4899))
        for (i in 0 until 22) {
            val px = ((i * 37) % 100) / 100f; val py = ((i * 61) % 100) / 100f; val k = 1 + i % 2
            val y = ((py - t * k) % 1f + 1f) % 1f
            drawCircle(Color.White.copy(alpha = 0.06f + (i % 3) * 0.05f), radius = 1.5f + (i % 3), center = Offset(px * w, y * h))
        }
    }
}
