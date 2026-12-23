package life.milan.app

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.GroupAdd
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import kotlinx.coroutines.launch

/* MILAN-COLLAB: invite a friend as collaborator; the post shows on both profiles after they accept */

@Composable
private fun CollabPill(label: String, main: Boolean = true, onClick: () -> Unit) {
    Text(label, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clip(RoundedCornerShape(12.dp))
        .background(if (main) Brush.linearGradient(listOf(Purple, Color(0xFF06B6D4))) else Brush.linearGradient(listOf(Color(0x22FFFFFF), Color(0x22FFFFFF))))
        .clickable { onClick() }.padding(horizontal = 14.dp, vertical = 8.dp))
}

@Composable
private fun CollabCard(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Brush.linearGradient(listOf(Color(0xFF1A1530), Color(0xFF0D1020))))
        .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(24.dp)).padding(18.dp), content = content)
}

@Composable
fun CollabRow(p: Post, onDone: () -> Unit) {
    var pick by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().padding(bottom = 12.dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0x26DB2777), Color(0x1A7C3AED))))
        .border(1.dp, Color(0x2EFFFFFF), RoundedCornerShape(18.dp)).clickable { pick = true }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(Icons.Outlined.GroupAdd, contentDescription = null, tint = Color.White)
        Column(Modifier.padding(start = 12.dp).weight(1f)) {
            Text(if (p.collabName.isEmpty()) "Invite collaborator" else "Collaborator: " + p.collabName, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            Text(if (p.collabName.isEmpty()) "Share this post with a friend. Once they accept, it shows on both profiles." else "Tap to change or remove", color = Muted, fontSize = 12.sp)
        }
    }
    if (pick) CollabPicker(p, onClose = { pick = false }, onDone = { pick = false; onDone() })
}

@Composable
private fun CollabPicker(p: Post, onClose: () -> Unit, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var friends by remember { mutableStateOf<List<Pair<String, String>>?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { friends = try { Api.chatFriends().map { it.did to it.name } } catch (e: Exception) { emptyList() } }
    fun invite(did: String, name: String) {
        if (busy) return
        busy = true
        scope.launch {
            try { Api.collabInvite(p.id, did); Toast.makeText(ctx, if (did.isEmpty()) "Collaborator removed" else "Invite sent to $name", Toast.LENGTH_SHORT).show(); onDone() }
            catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not send the invite."), Toast.LENGTH_SHORT).show() }
            busy = false
        }
    }
    Dialog(onDismissRequest = onClose) {
        CollabCard {
            Text("Invite a collaborator", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Text("Pick a friend. The post shows on their profile too once they accept.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp, bottom = 8.dp))
            val f = friends
            if (f == null) Box(Modifier.fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
            else if (f.isEmpty()) Text("Add friends first. Only friends can collaborate.", color = Muted, fontSize = 13.sp)
            else Column(Modifier.heightIn(max = 380.dp).verticalScroll(rememberScrollState())) {
                f.forEach { (d, n) ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        RealDp(d, n, 40.dp)
                        Text(n, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 10.dp).weight(1f))
                        CollabPill(if (d == p.collabDid) "Added" else "Invite") { if (d != p.collabDid) invite(d, n) }
                    }
                }
            }
            if (p.collabDid.isNotEmpty()) { Spacer(Modifier.height(10.dp)); CollabPill("Remove collaborator", false) { invite("", "") } }
        }
    }
}

@Composable
fun CollabInvitesBar() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var list by remember { mutableStateOf<List<Post>>(emptyList()) }
    var open by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { try { list = Api.collabInvites() } catch (e: Exception) { } }
    if (list.isEmpty()) return
    Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0x33DB2777), Color(0x267C3AED))))
        .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(18.dp)).clickable { open = true }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
        MIcon(Icons.Outlined.GroupAdd, contentDescription = null, tint = Color.White)
        Column(Modifier.padding(start = 12.dp).weight(1f)) {
            Text(if (list.size == 1) "1 collab invite" else "${list.size} collab invites", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            Text("Tap to review", color = Muted, fontSize = 12.sp)
        }
    }
    if (open) Dialog(onDismissRequest = { open = false }) {
        CollabCard {
            Text("Collab invites", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()).padding(top = 8.dp)) {
                list.forEach { inv ->
                    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp).clip(RoundedCornerShape(16.dp)).background(Color(0x0FFFFFFF)).padding(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RealDp(inv.did, inv.name, 40.dp)
                            Text("${inv.name} invited you to collaborate", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 10.dp))
                        }
                        if (inv.text.isNotEmpty()) Text(inv.text, color = Muted, fontSize = 13.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
                        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            CollabPill("Accept") {
                                scope.launch {
                                    try { Api.collabRespond(inv.id, true); list = list - inv; if (list.isEmpty()) open = false; Toast.makeText(ctx, "It now shows on your profile too", Toast.LENGTH_SHORT).show() }
                                    catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not accept."), Toast.LENGTH_SHORT).show() }
                                }
                            }
                            CollabPill("Decline", false) {
                                scope.launch {
                                    try { Api.collabRespond(inv.id, false); list = list - inv; if (list.isEmpty()) open = false }
                                    catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not decline."), Toast.LENGTH_SHORT).show() }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
