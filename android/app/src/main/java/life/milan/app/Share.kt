package life.milan.app

import android.content.Intent
import android.widget.Toast
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/* MILAN-SHARE: MILAN in the Android share list; post a shared link or send it to a friend */

private const val SHARE_COMPOSE = true

object ShareNav {
    val text = mutableStateOf("")
    val compose = mutableStateOf(false)
    private var composerText = ""
    fun from(i: Intent?) {
        if (i == null || i.action != Intent.ACTION_SEND) return
        val t = (i.getStringExtra(Intent.EXTRA_TEXT) ?: "").trim()
        val sub = (i.getStringExtra(Intent.EXTRA_SUBJECT) ?: "").trim()
        i.action = Intent.ACTION_MAIN
        if (t.isEmpty()) return
        text.value = (if (sub.isNotEmpty() && !t.contains(sub)) "$sub\n$t" else t).take(4000)
    }
    fun toComposer() { composerText = text.value; text.value = ""; compose.value = true }
    fun takeText(): String { val t = composerText; composerText = ""; return t }
}

/* time of a chat message in milliseconds, for a stable order */
fun chatEpoch(iso: String): Long {
    for (p in listOf("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'", "yyyy-MM-dd'T'HH:mm:ss.SSSXXX", "yyyy-MM-dd'T'HH:mm:ssXXX")) {
        try { val f = SimpleDateFormat(p, Locale.US); f.timeZone = TimeZone.getTimeZone("UTC"); f.parse(iso)?.let { return it.time } } catch (e: Exception) { }
    }
    return Long.MAX_VALUE
}

@Composable
private fun SharePill(label: String, main: Boolean, onClick: () -> Unit) {
    Box(Modifier.fillMaxWidth().padding(top = 10.dp).clip(RoundedCornerShape(16.dp))
        .background(if (main) Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4))) else Brush.linearGradient(listOf(Color(0x14FFFFFF), Color(0x14FFFFFF))))
        .clickable { onClick() }.padding(vertical = 13.dp), contentAlignment = Alignment.Center) {
        Text(label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun ShareHost() {
    val t = ShareNav.text.value
    if (t.isEmpty()) return
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var pick by remember { mutableStateOf(false) }
    var friends by remember { mutableStateOf<List<Pair<String, String>>?>(null) }
    val pop = remember { Animatable(0f) }
    LaunchedEffect(Unit) { pop.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 320f)) }
    LaunchedEffect(pick) { if (pick && friends == null) friends = try { Api.chatFriends().map { it.did to it.name } } catch (e: Exception) { emptyList() } }
    Dialog(onDismissRequest = { ShareNav.text.value = "" }) {
        Column(Modifier.fillMaxWidth().graphicsLayer { scaleX = 0.9f + 0.1f * pop.value; scaleY = 0.9f + 0.1f * pop.value; alpha = pop.value.coerceIn(0f, 1f) }
            .clip(RoundedCornerShape(26.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020))))
            .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(26.dp)).padding(20.dp)) {
            Text("Share to MILAN", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
            Text(t, color = Color(0xFFC4B5FD), fontSize = 13.sp, maxLines = 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 8.dp).clip(RoundedCornerShape(12.dp)).background(Color(0x14FFFFFF)).padding(10.dp))
            if (!pick) {
                if (SHARE_COMPOSE) SharePill("Post on MILAN", true) { ShareNav.toComposer() }
                SharePill("Send to a friend", !SHARE_COMPOSE) { pick = true }
                SharePill("Cancel", false) { ShareNav.text.value = "" }
            } else {
                val f = friends
                if (f == null) Box(Modifier.fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
                else if (f.isEmpty()) Text("Add friends first to send them links.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
                else Column(Modifier.heightIn(max = 360.dp).verticalScroll(rememberScrollState()).padding(top = 8.dp)) {
                    f.forEach { (d, n) ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            RealDp(d, n, 40.dp)
                            Text(n, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 10.dp).weight(1f))
                            Text("Send", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(12.dp))
                                .background(Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4)))).clickable {
                                    scope.launch {
                                        try {
                                            Api.sendChat(d, t, "s" + System.currentTimeMillis().toString(36) + (1000..9999).random())
                                            Toast.makeText(ctx, "Sent to $n", Toast.LENGTH_SHORT).show(); ShareNav.text.value = ""
                                        } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not send."), Toast.LENGTH_SHORT).show() }
                                    }
                                }.padding(horizontal = 14.dp, vertical = 8.dp))
                        }
                    }
                }
                SharePill("Back", false) { pick = false }
            }
        }
    }
}
