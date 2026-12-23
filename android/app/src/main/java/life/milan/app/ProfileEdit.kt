package life.milan.app

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clipToBounds
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/* MILAN-PROFILE-EXT: Instagram-style Edit profile and the details shown on a profile */

data class ProfileLink(val title: String, val url: String)

data class ProfileExt(
    val username: String = "", val pronouns: String = "", val bio: String = "", val links: List<ProfileLink> = emptyList(),
    val songId: String = "", val songTitle: String = "", val songChannel: String = "", val gender: String = "", val ai: Boolean = false,
    val proType: String = "", val proCategory: String = "", val birthday: String = "", val gridOrder: List<String> = emptyList()
) {
    fun toJson(): JSONObject = JSONObject().put("username", username).put("pronouns", pronouns).put("bio", bio)
        .put("links", JSONArray().apply { links.forEach { put(JSONObject().put("title", it.title).put("url", it.url)) } })
        .put("song", if (songId.isEmpty()) JSONObject.NULL else JSONObject().put("id", songId).put("title", songTitle).put("channel", songChannel))
        .put("gender", gender).put("ai", ai).put("proType", proType).put("proCategory", proCategory).put("birthday", birthday)
        .put("gridOrder", JSONArray(gridOrder))
    companion object {
        fun from(o: JSONObject): ProfileExt {
            val la = o.optJSONArray("links") ?: JSONArray(); val s = o.optJSONObject("song"); val g = o.optJSONArray("gridOrder") ?: JSONArray()
            return ProfileExt(o.optString("username"), o.optString("pronouns"), o.optString("bio"),
                (0 until la.length()).mapNotNull { la.optJSONObject(it)?.let { x -> ProfileLink(x.optString("title"), x.optString("url")) } }.filter { it.url.isNotEmpty() },
                s?.optString("id") ?: "", s?.optString("title") ?: "", s?.optString("channel") ?: "", o.optString("gender"), o.optBoolean("ai"),
                o.optString("proType"), o.optString("proCategory"), o.optString("birthday"), (0 until g.length()).map { g.optString(it) }.filter { it.isNotEmpty() })
        }
        suspend fun load(did: String?): ProfileExt = from(JSONObject(Api.profileExt(did)))
    }
}

fun gridOrdered(posts: List<Post>, order: List<String>): List<Post> {
    if (order.isEmpty()) return posts
    val idx = order.withIndex().associate { it.value to it.index }
    val (inOrder, fresh) = posts.partition { idx.containsKey(it.id) }
    return fresh + inOrder.sortedBy { idx[it.id] ?: 0 }
}

fun pfHost(u: String): String = runCatching { Uri.parse(u).host?.removePrefix("www.") }.getOrNull() ?: u

private val USERNAME_RE = Regex("^(?!.*\\.\\.)(?!\\.)(?!.*\\.$)[a-z0-9._]{3,30}$")
private val PF_BLUE = Color(0xFF60A5FA)
private val PF_MUTED = Color(0x99FFFFFF)
private val PF_RED = Color(0xFFF87171)

@Composable
private fun pfColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = Color(0xFFA78BFA), unfocusedBorderColor = Color(0x33FFFFFF),
    focusedLabelColor = Color(0xFFC4B5FD), unfocusedLabelColor = PF_MUTED, cursorColor = Color.White,
    focusedPlaceholderColor = Color(0x66FFFFFF), unfocusedPlaceholderColor = Color(0x66FFFFFF))

@Composable
private fun PfField(label: String, value: String, onChange: (String) -> Unit, singleLine: Boolean = true, supporting: String = "", supportColor: Color = PF_MUTED,
                    cap: KeyboardCapitalization = KeyboardCapitalization.Sentences, placeholder: String = "") {
    val sup: (@Composable () -> Unit)? = if (supporting.isEmpty()) null else { { Text(supporting, color = supportColor, fontSize = 12.sp) } }
    val ph: (@Composable () -> Unit)? = if (placeholder.isEmpty()) null else { { Text(placeholder) } }
    OutlinedTextField(value = value, onValueChange = onChange, label = { Text(label) }, placeholder = ph, supportingText = sup, singleLine = singleLine,
        minLines = if (singleLine) 1 else 3, maxLines = if (singleLine) 1 else 6, keyboardOptions = KeyboardOptions(capitalization = cap),
        colors = pfColors(), shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp))
}

@Composable
private fun PfTop(title: String, onBack: () -> Unit, action: String = "", busy: Boolean = false, onAction: () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(48.dp).clip(CircleShape).clickable(onClick = onBack), contentAlignment = Alignment.Center) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
        Text(title, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f).padding(start = 8.dp))
        if (busy) CircularProgressIndicator(Modifier.padding(end = 12.dp).size(22.dp), color = Color.White, strokeWidth = 2.dp)
        else if (action.isNotEmpty()) TextButton(onClick = onAction) { Text(action, color = PF_BLUE, fontSize = 16.sp, fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun PfRow(title: String, sub: String = "", value: String = "", onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(title, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Medium)
            if (sub.isNotEmpty()) Text(sub, color = PF_MUTED, fontSize = 13.sp, maxLines = 1)
        }
        if (value.isNotEmpty()) Text(value, color = PF_MUTED, fontSize = 14.sp, maxLines = 1, modifier = Modifier.padding(start = 8.dp))
        MIcon(Icons.Rounded.KeyboardArrowRight, contentDescription = null, tint = Color(0x66FFFFFF))
    }
}

@Composable
private fun PfArrow(ic: ImageVector, on: Boolean, onClick: () -> Unit) {
    Box(Modifier.size(40.dp).clip(CircleShape).clickable(enabled = on, onClick = onClick), contentAlignment = Alignment.Center) {
        MIcon(ic, contentDescription = null, tint = if (on) Color.White else Color(0x33FFFFFF))
    }
}

private fun pfShrink(ctx: Context, uri: Uri): ByteArray? {
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o) }
    if (o.outWidth <= 0 || o.outHeight <= 0) return null
    var s = 1; while (o.outWidth / s > 1080 || o.outHeight / s > 1080) s *= 2
    val b = ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = s }) } ?: return null
    val out = ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, 88, out); b.recycle(); return out.toByteArray()
}

private fun pfValidDate(s: String): Boolean {
    if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(s)) return false
    return try {
        val f = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).apply { isLenient = false }
        val d = f.parse(s) ?: return false
        d.before(java.util.Date()) && s.substring(0, 4).toInt() >= 1900
    } catch (e: Exception) { false }
}

private val GENDERS = listOf("Male", "Female", "Custom", "Prefer not to say")

@Composable
private fun GenderField(value: String, onChange: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    val custom = value.isNotEmpty() && value !in GENDERS
    Box(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(14.dp)).clickable { open = true }.padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Gender", color = PF_MUTED, fontSize = 12.sp)
                Text(if (value.isEmpty()) "Prefer not to say" else if (custom) "Custom" else value, color = Color.White, fontSize = 16.sp)
            }
            MIcon(Icons.Rounded.KeyboardArrowDown, contentDescription = null, tint = PF_MUTED)
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            GENDERS.forEach { g ->
                DropdownMenuItem(text = { Text(g) }, onClick = { open = false; onChange(if (g == "Custom") (if (custom) value else "Custom") else if (g == "Prefer not to say") "" else g) })
            }
        }
    }
    if (value == "Custom" || custom) PfField("Custom gender", if (value == "Custom") "" else value, { onChange(it.take(40).ifEmpty { "Custom" }) }, cap = KeyboardCapitalization.Words)
}

@Composable
fun EditProfileScreen(did: String, name: String, onClose: () -> Unit, onSaved: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var page by remember { mutableStateOf("main") }
    var loaded by remember { mutableStateOf(false) }
    var loadOk by remember { mutableStateOf(false) }
    var orig by remember { mutableStateOf(ProfileExt()) }
    var p by remember { mutableStateOf(ProfileExt()) }
    var nm by remember { mutableStateOf(name) }
    var email by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    var uState by remember { mutableStateOf("") }
    var uMsg by remember { mutableStateOf("") }
    var avVer by remember { mutableIntStateOf(0) }
    var avBusy by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        try { val x = ProfileExt.load(null); orig = x; p = x; loadOk = true } catch (e: Exception) { err = "Could not load your profile. Check your internet and open Edit profile again." }
        try { email = Api.me().email } catch (e: Exception) { }
        loaded = true
    }
    LaunchedEffect(p.username) {
        val u = p.username.trim().lowercase()
        if (u.isEmpty() || u == orig.username) { uState = ""; uMsg = ""; return@LaunchedEffect }
        if (!USERNAME_RE.matches(u)) { uState = "bad"; uMsg = "3-30 letters, numbers, dots or underscores"; return@LaunchedEffect }
        uState = "checking"; uMsg = "Checking\u2026"
        delay(450)
        try {
            val o = JSONObject(Api.usernameCheck(u))
            if (o.optBoolean("ok")) { uState = "ok"; uMsg = "Available" } else { uState = "taken"; uMsg = o.optString("reason", "This username is taken.") }
        } catch (e: Exception) { uState = ""; uMsg = "" }
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) scope.launch {
            avBusy = true
            try {
                val bytes = withContext(Dispatchers.IO) { pfShrink(ctx, uri) }
                if (bytes != null && Api.uploadAvatar(bytes)) avVer++ else err = "Could not change the picture."
            } catch (e: Exception) { err = e.message ?: "Could not change the picture." }
            avBusy = false
        }
    }
    fun save() {
        val u = p.username.trim().lowercase()
        if (nm.trim().isEmpty()) { err = "Name cannot be empty."; return }
        if (u.isNotEmpty() && !USERNAME_RE.matches(u)) { err = "Username: 3-30 letters, numbers, dots or underscores."; return }
        if (uState == "taken") { err = uMsg; return }
        if (p.bio.length > 150) { err = "Bio can be up to 150 characters."; return }
        busy = true; err = ""
        scope.launch {
            try {
                if (nm.trim() != name) Api.updateName(nm.trim())
                Api.saveProfileExt(p.copy(username = u).toJson())
                onSaved(nm.trim())
            } catch (e: Exception) { err = e.message ?: "Could not save." }
            busy = false
        }
    }
    Dialog(onDismissRequest = { if (page != "main") page = "main" else onClose() }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().milanBg()) {
            when (page) {
                "links" -> LinksPage(p.links, onBack = { page = "main" }) { p = p.copy(links = it) }
                "music" -> MusicPage(p, onBack = { page = "main" }) { id, t, c -> p = p.copy(songId = id, songTitle = t, songChannel = c); page = "main" }
                "grid" -> GridPage(p.gridOrder, onBack = { page = "main" }) { p = p.copy(gridOrder = it); page = "main" }
                "pro" -> ProPage(p, onBack = { page = "main" }) { t, c -> p = p.copy(proType = t, proCategory = c); page = "main" }
                "personal" -> PersonalPage(email, did, p.birthday, onBack = { page = "main" }) { p = p.copy(birthday = it) }
                else -> Column(Modifier.fillMaxSize()) {
                    PfTop("Edit profile", onBack = onClose, action = if (loadOk) "Save" else "", busy = busy) { save() }
                    if (!loaded) Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Color.White) }
                    else Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(Modifier.size(96.dp).clip(CircleShape).clickable { pick.launch("image/*") }, contentAlignment = Alignment.Center) {
                                key(avVer) { Avatar(did, nm, 96.dp) }
                                if (avBusy) CircularProgressIndicator(Modifier.size(32.dp), color = Color.White, strokeWidth = 2.dp)
                            }
                            Text("Edit picture or avatar", color = PF_BLUE, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 10.dp).clickable { pick.launch("image/*") })
                        }
                        if (err.isNotEmpty()) Text(err, color = PF_RED, fontSize = 13.sp, modifier = Modifier.padding(vertical = 4.dp))
                        if (loadOk) {
                            PfField("Name", nm, { nm = it.take(100) }, cap = KeyboardCapitalization.Words)
                            PfField("Username", p.username, { p = p.copy(username = it.lowercase().filter { c -> c.isLetterOrDigit() || c == '.' || c == '_' }.take(30)) }, supporting = uMsg,
                                supportColor = when (uState) { "ok" -> Color(0xFF4ADE80); "taken", "bad" -> PF_RED; else -> PF_MUTED }, cap = KeyboardCapitalization.None)
                            PfField("Pronouns", p.pronouns, { p = p.copy(pronouns = it.take(40)) }, placeholder = "he/him, she/her, they/them", cap = KeyboardCapitalization.None)
                            PfField("Bio", p.bio, { p = p.copy(bio = it.take(150)) }, singleLine = false, supporting = "${p.bio.length}/150")
                            PfRow("Links", value = if (p.links.isEmpty()) "Add" else p.links.size.toString()) { page = "links" }
                            PfRow("Banners", sub = if (p.songId.isEmpty()) "Add music to your profile." else "\u266A " + p.songTitle, value = if (p.songId.isEmpty()) "" else "1") { page = "music" }
                            GenderField(p.gender) { p = p.copy(gender = it) }
                            PfRow("Reorder grid") { page = "grid" }
                            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f).padding(end = 12.dp)) {
                                    Text("AI-generated profile", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Medium)
                                    Text("Add this label if your profile features an AI-generated person.", color = PF_MUTED, fontSize = 13.sp)
                                }
                                Switch(checked = p.ai, onCheckedChange = { p = p.copy(ai = it) })
                            }
                            HorizontalDivider(color = Color(0x22FFFFFF), modifier = Modifier.padding(top = 8.dp))
                            Text(if (p.proType.isEmpty()) "Switch to professional account" else "Professional account: " + p.proType.replaceFirstChar { it.uppercase() } + (if (p.proCategory.isNotEmpty()) " \u00b7 " + p.proCategory else ""),
                                color = PF_BLUE, fontSize = 16.sp, modifier = Modifier.fillMaxWidth().clickable { page = "pro" }.padding(vertical = 16.dp))
                            HorizontalDivider(color = Color(0x22FFFFFF))
                            Text("Personal information settings", color = PF_BLUE, fontSize = 16.sp, modifier = Modifier.fillMaxWidth().clickable { page = "personal" }.padding(vertical = 16.dp))
                        }
                        Spacer(Modifier.height(40.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun LinksPage(links: List<ProfileLink>, onBack: () -> Unit, onChange: (List<ProfileLink>) -> Unit) {
    var title by remember { mutableStateOf("") }
    var url by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize()) {
        PfTop("Links", onBack = onBack)
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 18.dp)) {
            Text("Add up to 5 links. They open in Chameleon, inside MILAN.", color = PF_MUTED, fontSize = 13.sp, modifier = Modifier.padding(bottom = 8.dp))
            links.forEachIndexed { i, l ->
                Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    MIcon(Icons.Rounded.Link, contentDescription = null, tint = Color(0xFF7DD3FC))
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text(l.title.ifEmpty { pfHost(l.url) }, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1)
                        Text(l.url, color = PF_MUTED, fontSize = 12.sp, maxLines = 1)
                    }
                    Box(Modifier.size(40.dp).clip(CircleShape).clickable { onChange(links.filterIndexed { j, _ -> j != i }) }, contentAlignment = Alignment.Center) {
                        MIcon(Icons.Rounded.Close, contentDescription = "Remove", tint = PF_MUTED)
                    }
                }
            }
            if (links.size < 5) {
                PfField("URL", url, { url = it.trim().take(300) }, cap = KeyboardCapitalization.None, placeholder = "https://")
                PfField("Title (optional)", title, { title = it.take(40) })
                if (err.isNotEmpty()) Text(err, color = PF_RED, fontSize = 13.sp)
                TextButton(onClick = {
                    val u = chatLinkUrl(url.trim())
                    if (!Regex("^https?://[^\\s]+\\.[^\\s]+$", RegexOption.IGNORE_CASE).matches(u)) err = "Enter a valid link."
                    else { err = ""; onChange(links + ProfileLink(title.trim(), u)); url = ""; title = "" }
                }) { Text("Add link", color = PF_BLUE, fontWeight = FontWeight.Bold) }
            }
        }
    }
}

@Composable
private fun MusicPage(p: ProfileExt, onBack: () -> Unit, onPick: (String, String, String) -> Unit) {
    val scope = rememberCoroutineScope()
    var q by remember { mutableStateOf("") }
    var res by remember { mutableStateOf<List<YtSong>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    fun search() {
        val s = q.trim(); if (s.isEmpty()) return
        busy = true; err = ""
        scope.launch { try { res = Api.ytSearch(s); if (res.isEmpty()) err = "No songs found." } catch (e: Exception) { err = "Search failed. Try again." }; busy = false }
    }
    Column(Modifier.fillMaxSize()) {
        PfTop("Profile music", onBack = onBack)
        Column(Modifier.padding(horizontal = 18.dp)) {
            if (p.songId.isNotEmpty()) Row(Modifier.fillMaxWidth().padding(bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("\u266A " + p.songTitle, color = Color.White, fontSize = 14.sp, maxLines = 1, modifier = Modifier.weight(1f))
                TextButton(onClick = { onPick("", "", "") }) { Text("Remove", color = PF_RED) }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { PfField("Search songs", q, { q = it.take(80) }) }
                TextButton(onClick = { search() }) { Text("Search", color = PF_BLUE, fontWeight = FontWeight.Bold) }
            }
            if (busy) CircularProgressIndicator(Modifier.padding(8.dp).size(24.dp), color = Color.White, strokeWidth = 2.dp)
            if (err.isNotEmpty()) Text(err, color = PF_RED, fontSize = 13.sp)
        }
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 18.dp)) {
            itemsIndexed(res) { _, s ->
                Row(Modifier.fillMaxWidth().clickable { onPick(s.id, s.title, s.channel) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(40.dp).clip(RoundedCornerShape(10.dp)).background(Color(0x26FFFFFF)), contentAlignment = Alignment.Center) {
                        MIcon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White)
                    }
                    Column(Modifier.weight(1f).padding(start = 12.dp)) {
                        Text(s.title, color = Color.White, fontSize = 15.sp, maxLines = 2)
                        Text(s.channel, color = PF_MUTED, fontSize = 12.sp, maxLines = 1)
                    }
                }
            }
        }
    }
}

@Composable
private fun GridPage(order: List<String>, onBack: () -> Unit, onSave: (List<String>) -> Unit) {
    var list by remember { mutableStateOf<List<Post>?>(null) }
    LaunchedEffect(Unit) { list = try { gridOrdered(Api.posts("mine", 60).filter { !it.story && !it.archived }, order) } catch (e: Exception) { emptyList() } }
    Column(Modifier.fillMaxSize()) {
        PfTop("Reorder grid", onBack = onBack, action = "Done") { val l = list; if (l != null) onSave(l.map { it.id }) else onBack() }
        Text("Move posts up or down. The first post shows at the top left of your profile. New posts appear first.", color = PF_MUTED, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 18.dp, vertical = 6.dp))
        val l = list
        if (l == null) CircularProgressIndicator(Modifier.padding(24.dp), color = Color.White)
        else if (l.isEmpty()) Text("No posts yet.", color = PF_MUTED, modifier = Modifier.padding(24.dp))
        else LazyColumn(Modifier.fillMaxSize().padding(horizontal = 18.dp)) {
            itemsIndexed(l, key = { _, x -> x.id }) { i, x ->
                Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("${i + 1}", color = PF_MUTED, fontSize = 13.sp, modifier = Modifier.width(28.dp))
                    Box(Modifier.size(64.dp).clip(RoundedCornerShape(10.dp))) { ProfileTile(x) { } }
                    Text(x.text.ifEmpty { if (x.isVideo) "Reel" else "Post" }, color = Color.White, fontSize = 14.sp, maxLines = 2, modifier = Modifier.weight(1f).padding(start = 12.dp))
                    PfArrow(Icons.Rounded.KeyboardArrowUp, i > 0) { list = l.toMutableList().apply { add(i - 1, removeAt(i)) } }
                    PfArrow(Icons.Rounded.KeyboardArrowDown, i < l.size - 1) { list = l.toMutableList().apply { add(i + 1, removeAt(i)) } }
                }
            }
        }
    }
}

@Composable
private fun ProPage(p: ProfileExt, onBack: () -> Unit, onDone: (String, String) -> Unit) {
    var t by remember { mutableStateOf(p.proType) }
    var c by remember { mutableStateOf(p.proCategory) }
    Column(Modifier.fillMaxSize()) {
        PfTop("Account type", onBack = onBack, action = "Done") { onDone(t, if (t.isEmpty()) "" else c.trim()) }
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 18.dp)) {
            listOf("" to ("Personal" to "For sharing with friends and family."), "creator" to ("Creator" to "For public figures, artists and influencers."),
                "business" to ("Business" to "For shops, brands and service providers.")).forEach { (k, v) ->
                Row(Modifier.fillMaxWidth().clickable { t = k }.padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(v.first, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Medium)
                        Text(v.second, color = PF_MUTED, fontSize = 13.sp)
                    }
                    RadioButton(selected = t == k, onClick = { t = k })
                }
            }
            if (t.isNotEmpty()) {
                PfField("Category", c, { c = it.take(40) }, placeholder = "Entrepreneur, Artist, Musician\u2026", cap = KeyboardCapitalization.Words)
                Text("Your category shows on your profile under your name.", color = PF_MUTED, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun PersonalPage(email: String, did: String, birthday: String, onBack: () -> Unit, onChange: (String) -> Unit) {
    val clip = LocalClipboardManager.current
    var b by remember { mutableStateOf(birthday) }
    var err by remember { mutableStateOf("") }
    var copied by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        PfTop("Personal information", onBack = onBack, action = "Done") {
            val v = b.trim()
            if (v.isNotEmpty() && !pfValidDate(v)) err = "Use the format YYYY-MM-DD." else { onChange(v); onBack() }
        }
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 18.dp)) {
            Text("This information is private and is not shown on your profile.", color = PF_MUTED, fontSize = 13.sp, modifier = Modifier.padding(bottom = 12.dp))
            Text("Email", color = PF_MUTED, fontSize = 12.sp)
            Text(email.ifEmpty { "-" }, color = Color.White, fontSize = 16.sp, modifier = Modifier.padding(bottom = 14.dp))
            Text("MILAN DID", color = PF_MUTED, fontSize = 12.sp)
            Row(Modifier.fillMaxWidth().padding(bottom = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(did, color = Color.White, fontSize = 13.sp, modifier = Modifier.weight(1f))
                Box(Modifier.size(40.dp).clip(CircleShape).clickable { clip.setText(AnnotatedString(did)); copied = true }, contentAlignment = Alignment.Center) {
                    MIcon(Icons.Rounded.ContentCopy, contentDescription = "Copy", tint = if (copied) Color(0xFF4ADE80) else Color.White)
                }
            }
            PfField("Birthday", b, { b = it.filter { c -> c.isDigit() || c == '-' }.take(10) }, placeholder = "YYYY-MM-DD", cap = KeyboardCapitalization.None)
            if (err.isNotEmpty()) Text(err, color = PF_RED, fontSize = 13.sp)
        }
    }
}

@Composable
fun ProfileBioBlock(ext: ProfileExt?) {
    val e = ext ?: return
    var showLinks by remember { mutableStateOf(false) }
    var play by remember { mutableStateOf(false) }
    var started by remember { mutableStateOf(false) }
    var pst by remember { mutableStateOf("") }
    var slow by remember { mutableStateOf(false) }
    LaunchedEffect(play) { slow = false; if (play) { delay(12000); slow = true } }
    if (e.pronouns.isEmpty() && e.proCategory.isEmpty() && !e.ai && e.bio.isEmpty() && e.links.isEmpty() && e.songId.isEmpty()) return
    Column(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, bottom = 12.dp)) {
        val meta = listOfNotNull(e.proCategory.ifEmpty { null }, e.pronouns.ifEmpty { null }).joinToString("  \u00b7  ")
        if (meta.isNotEmpty() || e.ai) Row(verticalAlignment = Alignment.CenterVertically) {
            if (meta.isNotEmpty()) Text(meta, color = PF_MUTED, fontSize = 13.sp)
            if (e.ai) Text("AI-generated", color = Color(0xFFC4B5FD), fontSize = 11.sp, fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(start = if (meta.isNotEmpty()) 8.dp else 0.dp).clip(RoundedCornerShape(6.dp)).background(Color(0x337C3AED)).padding(horizontal = 6.dp, vertical = 2.dp))
        }
        if (e.bio.isNotEmpty()) Box(Modifier.padding(top = 4.dp)) { ChatLinkText(e.bio, false) }
        if (e.links.isNotEmpty()) Row(Modifier.padding(top = 6.dp).clickable { if (e.links.size == 1) ChameleonNav.openUrl(e.links[0].url) else showLinks = true }, verticalAlignment = Alignment.CenterVertically) {
            MIcon(Icons.Rounded.Link, contentDescription = null, tint = Color(0xFF7DD3FC), modifier = Modifier.size(18.dp))
            Text(e.links[0].title.ifEmpty { pfHost(e.links[0].url) } + (if (e.links.size > 1) " and ${e.links.size - 1} more" else ""),
                color = Color(0xFF7DD3FC), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.padding(start = 6.dp))
        }
        if (e.songId.isNotEmpty()) {
            Row(Modifier.padding(top = 8.dp).clip(RoundedCornerShape(20.dp)).background(Color(0x1FFFFFFF)).clickable { play = !play; if (play) { started = true; SongPlayer.now.value = null } }.padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically) {
                MIcon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                Text((if (play && !pst.startsWith("playing")) (if (slow) "Couldn\u0027t start (" + pst.ifEmpty { "no player" } + ") \u00b7 " else "Loading\u2026 \u00b7 ") else "") + e.songTitle + (if (e.songChannel.isNotEmpty()) " \u00b7 " + e.songChannel else ""), color = Color.White, fontSize = 13.sp, maxLines = 1,
                    modifier = Modifier.padding(start = 6.dp).widthIn(max = 260.dp))
                MIcon(if (play) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, contentDescription = if (play) "Pause" else "Play", tint = Color.White, modifier = Modifier.padding(start = 6.dp).size(18.dp))
            }
            if (started) key(e.songId) { ProfileSongAudio(e.songId, play) { pst = it } }
        }
    }
    if (showLinks) AlertDialog(onDismissRequest = { showLinks = false }, confirmButton = { TextButton(onClick = { showLinks = false }) { Text("Close") } }, title = { Text("Links") },
        text = {
            Column {
                e.links.forEach { l ->
                    Text(l.title.ifEmpty { pfHost(l.url) }, color = PF_BLUE, fontSize = 16.sp,
                        modifier = Modifier.fillMaxWidth().clickable { showLinks = false; ChameleonNav.openUrl(l.url) }.padding(vertical = 10.dp))
                }
            }
        })
}

/* MILAN-PROFILE-SONG: the profile banner song plays as audio only, in its own hidden player, with play and pause */
private const val PS_STATE = "(function(){var v=document.querySelector('video');if(!v)return 'novideo';return (v.paused?'paused':'playing')+'-'+Math.floor(v.currentTime)+'-'+v.readyState;})()"
private const val PS_KEEP = "(function(){var v=document.querySelector('video');if(!v)return;v.muted=false;if(window.__p){if(!v.paused)v.pause();}else if(v.paused){var r=v.play();if(r&&r.catch)r.catch(function(){});}})();"

@Composable
private fun ProfileSongAudio(id: String, playing: Boolean, onState: (String) -> Unit) {
    val cb by rememberUpdatedState(onState)
    val life = androidx.compose.ui.platform.LocalLifecycleOwner.current
    var web by remember { mutableStateOf<android.webkit.WebView?>(null) }
    var fg by remember { mutableStateOf(true) }
    val want = playing && fg
    val wantRef = remember { booleanArrayOf(true) }
    wantRef[0] = want
    LaunchedEffect(want, web) { web?.evaluateJavascript("window.__p=" + (!want) + ";" + PS_KEEP, null) }
    LaunchedEffect(web) { while (true) { web?.evaluateJavascript(PS_STATE) { r -> cb((r ?: "").trim('"')) }; delay(1000) } }
    DisposableEffect(life) {
        val obs = androidx.lifecycle.LifecycleEventObserver { _, ev ->
            if (ev == androidx.lifecycle.Lifecycle.Event.ON_PAUSE) fg = false
            else if (ev == androidx.lifecycle.Lifecycle.Event.ON_RESUME) fg = true
        }
        life.lifecycle.addObserver(obs)
        onDispose { life.lifecycle.removeObserver(obs) }
    }
    /* PS-VISIBLE: drawn like the working feed player, in a small 84dp tile */
    Box(Modifier.padding(top = 8.dp).size(84.dp).clip(RoundedCornerShape(18.dp)).background(Brush.linearGradient(listOf(Color(0xFFF5D0A9), Color(0xFFA78BFA), Color(0xFF22D3EE)))).padding(2.dp).clip(RoundedCornerShape(16.dp)).background(Color(0xFF0E1230))) {
        AndroidView(
            factory = { c ->
                (object : android.webkit.WebView(c) { override fun dispatchTouchEvent(ev: android.view.MotionEvent?): Boolean = false }).apply {
                    settings.javaScriptEnabled = true; settings.domStorageEnabled = true; settings.mediaPlaybackRequiresUserGesture = false
                    settings.userAgentString = settings.userAgentString.replace("; wv", "")
                    setBackgroundColor(android.graphics.Color.TRANSPARENT); webChromeClient = android.webkit.WebChromeClient()
                    webViewClient = object : android.webkit.WebViewClient() {
                        override fun onPageFinished(v: android.webkit.WebView, u: String) {
                            v.evaluateJavascript("window.__p=" + (!wantRef[0]) + ";clearInterval(window.__t);window.__t=setInterval(function(){" + PS_KEEP + "},400);" +
                                "var s=document.createElement('style');s.textContent='html,body,#player,.html5-video-player,.html5-video-container{background:#0E1230!important}';document.head.appendChild(s);", null)
                        }
                    }
                    loadUrl("https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&playsinline=1&controls=0&rel=0&modestbranding=1&loop=1&playlist=" + id + "&origin=https://milanlife.in", mapOf("Referer" to "https://milanlife.in/"))
                }.also { web = it }
            },
            onRelease = { w -> w.stopLoading(); w.loadUrl("about:blank"); w.destroy() },
            modifier = Modifier.fillMaxSize()
        )
    }
}
