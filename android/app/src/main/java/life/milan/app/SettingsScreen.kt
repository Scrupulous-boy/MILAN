package life.milan.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import org.json.JSONObject

private val Ok = Color(0xFF34D399)
private val Bad = Color(0xFFF87171)

private fun JSONObject.pick(vararg keys: String): String {
    for (k in keys) if (has(k) && !isNull(k)) { val v = optString(k); if (v.isNotEmpty()) return v }
    return ""
}

@Composable
fun SettingsScreen(onAuthFail: () -> Unit, onLogout: () -> Unit, onBack: () -> Unit) {
    var page by remember { mutableStateOf("") }
    fun goBack() { if (page.isEmpty()) onBack() else page = "" }
    BackHandler { goBack() }
    val title = when (page) {
        "account" -> "Account"; "password" -> "Password"; "blocked" -> "Blocked accounts"
        "data" -> "Your data"; "delete" -> "Delete account"; "about" -> "About MILAN"; "privacy" -> "Privacy"; "notif" -> "Notifications"; else -> "Settings"
    }
    Column(Modifier.fillMaxSize().milanBg()) {
        Row(Modifier.fillMaxWidth().padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = { goBack() }) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Text(title, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        }
        when (page) {
            "account" -> AccountSettings(onAuthFail)
            "password" -> PasswordSettings(onAuthFail)
            "blocked" -> BlockedSettings(onAuthFail)
            "privacy" -> PrivacySettings(onAuthFail)
            "notif" -> NotifSettings(onAuthFail)
            "data", "delete", "about" -> InfoSettings(page)
            else -> SettingsHome(onLogout) { page = it }
        }
    }
}

@Composable
private fun SettingRow(icon: ImageVector, label: String, danger: Boolean = false, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable { onClick() }.padding(horizontal = 18.dp, vertical = 15.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        MIcon(icon, contentDescription = null, tint = if (danger) Bad else Color(0xFFC4B5FD), modifier = Modifier.size(22.dp))
        Text(label, color = if (danger) Bad else Color.White, fontSize = 16.sp, modifier = Modifier.padding(start = 16.dp).weight(1f))
        if (!danger) MIcon(Icons.Rounded.ChevronRight, contentDescription = null, tint = Muted)
    }
}

@Composable
private fun SettingsHome(onLogout: () -> Unit, open: (String) -> Unit) {
    var confirm by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        SettingRow(Icons.Outlined.Person, "Account") { open("account") }
        SettingRow(Icons.Outlined.Lock, "Password") { open("password") }
        SettingRow(Icons.Outlined.Shield, "Privacy") { open("privacy") }
        SettingRow(Icons.Outlined.Notifications, "Notifications") { open("notif") }
        SettingRow(Icons.Outlined.Block, "Blocked accounts") { open("blocked") }
        SettingRow(Icons.Outlined.VisibilityOff, "Mute, restrict and hidden words") { PrivNav.open.value = true }
        if (PrivNav.open.value) PrivacyControlsDialog { PrivNav.open.value = false }
        SettingRow(Icons.Outlined.Download, "Your data") { open("data") }
        SettingRow(Icons.Outlined.DeleteForever, "Delete account") { open("delete") }
        SettingRow(Icons.Outlined.Info, "About MILAN") { open("about") }
        HorizontalDivider(color = Color(0x22FFFFFF), modifier = Modifier.padding(vertical = 8.dp))
        SettingRow(Icons.Outlined.Logout, "Log out", danger = true) { confirm = true }
    }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false },
        title = { Text("Log out of MILAN?") },
        confirmButton = { TextButton(onClick = { confirm = false; onLogout() }) { Text("Log out", color = Bad) } },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } }
    )
}

@Composable
private fun Busy() { Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) } }

@Composable
private fun MainButton(text: String, enabled: Boolean = true, onClick: () -> Unit) {
    Button(
        onClick = onClick, enabled = enabled, colors = ButtonDefaults.buttonColors(containerColor = Purple),
        modifier = Modifier.fillMaxWidth().height(48.dp)
    ) { Text(text, fontWeight = FontWeight.SemiBold) }
}

@Composable
private fun AccountSettings(onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    var loaded by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var user by remember { mutableStateOf("") }
    var bio by remember { mutableStateOf("") }
    var web by remember { mutableStateOf("") }
    var lang by remember { mutableStateOf("en-US") }
    var found by remember { mutableStateOf(setOf<String>()) }
    var msg by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        try {
            val s = Api.settingsRaw()
            val a = s.optJSONObject("account") ?: JSONObject()
            val pr = s.optJSONObject("profile") ?: JSONObject()
            name = pr.pick("display_name", "displayName", "name").ifEmpty { try { Api.me().name } catch (e: Exception) { "" } }
            user = a.pick("username"); bio = pr.pick("bio"); web = pr.pick("website", "url")
            lang = a.pick("language").ifEmpty { "en-US" }
            found = setOf("username", "bio", "website")
        } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = niceErr(e, "Could not load your settings.") }
        loaded = true
    }
    if (!loaded) { Busy(); return }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(name, { name = it.take(80) }, label = { Text("Name") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(user, { user = it.take(30).lowercase() }, label = { Text("Username") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(bio, { bio = it.take(300) }, label = { Text("Bio") }, minLines = 2, maxLines = 4, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(web, { web = it.take(200) }, label = { Text("Website") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        if (msg.isNotEmpty()) Text(msg, color = if (msg == "Saved.") Ok else Bad)
        MainButton(if (saving) "Saving..." else "Save", enabled = !saving && name.isNotBlank()) {
            scope.launch {
                saving = true; msg = ""
                try {
                    val o = JSONObject().put("display_name", name.trim()).put("language", lang)
                    if (user.isNotBlank() || "username" in found) o.put("username", user.trim())
                    if (bio.isNotBlank() || "bio" in found) o.put("bio", bio.trim())
                    if (web.isNotBlank() || "website" in found) o.put("website", web.trim())
                    Api.saveAccount(o); msg = "Saved."
                } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = niceErr(e, "Could not save.") }
                saving = false
            }
        }
    }
}

@Composable
private fun PasswordSettings(onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    var cur by remember { mutableStateOf("") }
    var nw by remember { mutableStateOf("") }
    var again by remember { mutableStateOf("") }
    var msg by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(cur, { cur = it }, label = { Text("Current password") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
        OutlinedTextField(nw, { nw = it }, label = { Text("New password") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
        OutlinedTextField(again, { again = it }, label = { Text("Confirm new password") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
        if (msg.isNotEmpty()) Text(msg, color = if (msg == "Password changed.") Ok else Bad)
        MainButton(if (busy) "Changing..." else "Change password", enabled = !busy && cur.isNotEmpty() && nw.isNotEmpty()) {
            if (nw != again) { msg = "New passwords do not match."; return@MainButton }
            scope.launch {
                busy = true; msg = ""
                try { Api.changePassword(cur, nw); msg = "Password changed."; cur = ""; nw = ""; again = "" }
                catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = niceErr(e, "Could not change password.") }
                busy = false
            }
        }
    }
}

@Composable
private fun BlockedSettings(onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    var items by remember { mutableStateOf<List<Pair<String, String>>?>(null) }
    var input by remember { mutableStateOf("") }
    var msg by remember { mutableStateOf("") }
    var reload by remember { mutableIntStateOf(0) }
    LaunchedEffect(reload) {
        items = try {
            val a = Api.blocked()
            (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { it.pick("id") to it.pick("name", "display_name", "email", "did", "value") }
        } catch (e: AuthException) { onAuthFail(); emptyList() } catch (e: Exception) { msg = niceErr(e, "Could not load blocked accounts."); emptyList() }
    }
    val list = items
    if (list == null) { Busy(); return }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(input, { input = it }, label = { Text("Email or DID to block") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        MainButton("Block", enabled = input.isNotBlank()) {
            scope.launch {
                msg = ""
                try { Api.block(input); input = ""; reload++ }
                catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = niceErr(e, "Could not block.") }
            }
        }
        if (msg.isNotEmpty()) Text(msg, color = Bad)
        if (list.isEmpty()) Text("You have not blocked anyone.", color = Muted)
        list.forEach { (id, label) ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(label.ifEmpty { id }, color = Color.White, modifier = Modifier.weight(1f))
                TextButton(onClick = {
                    scope.launch { try { Api.unblock(id); reload++ } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { msg = niceErr(e, "Could not unblock.") } }
                }) { Text("Unblock", color = Color(0xFFC4B5FD)) }
            }
        }
    }
}

@Composable
private fun InfoSettings(page: String) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        when (page) {
            "data" -> {
                Text("You can download a copy of your MILAN data from Settings on the MILAN website.", color = Color.White, fontSize = 15.sp)
                MainButton("Open milanlife.in") { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://milanlife.in"))) }
            }
            "delete" -> {
                Text("To delete your account, email MILAN support from your registered email address. Our team will delete your account and your data.", color = Color.White, fontSize = 15.sp)
                MainButton("Email support@milanlife.in") {
                    ctx.startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:support@milanlife.in?subject=" + Uri.encode("Delete my MILAN account"))))
                }
            }
            else -> {
                Text("MILAN", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                Text("Version " + BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")", color = Muted)
                Text("milanlife.in", color = Color(0xFFC4B5FD))
            }
        }
    }
}

@Composable
private fun ToggleRow(label: String, on: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = Color.White, fontSize = 15.sp, modifier = Modifier.weight(1f))
        Switch(checked = on, onCheckedChange = onChange, colors = SwitchDefaults.colors(checkedTrackColor = Purple))
    }
}

private fun niceKey(k: String): String = k.replace(Regex("([a-z])([A-Z])"), "$1 $2").replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() }

@Composable
private fun PrivacySettings(onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    val keys = listOf("showInPeopleDiscovery" to "Show me in People", "showActivityStatus" to "Show when I am active", "searchableByEmail" to "Let people find me by email")
    var vals by remember { mutableStateOf<Map<String, Boolean>?>(null) }
    var msg by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        vals = try {
            val p = Api.settingsRaw().optJSONObject("privacy") ?: JSONObject()
            keys.associate { (k, _) -> k to p.optBoolean(k, k != "searchableByEmail") }
        } catch (e: AuthException) { onAuthFail(); emptyMap() } catch (e: Exception) { msg = niceErr(e, "Could not load privacy settings."); emptyMap() }
    }
    val v = vals
    if (v == null) { Busy(); return }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        keys.forEach { (k, label) ->
            ProtectIpRow()
            ToggleRow(label, v[k] == true) { nv ->
                val before = vals ?: emptyMap()
                vals = before + (k to nv)
                scope.launch {
                    try { Api.savePrivacy(JSONObject().put(k, nv)); msg = "Saved." }
                    catch (e: AuthException) { onAuthFail() } catch (e: Exception) { vals = before; msg = niceErr(e, "Could not save.") }
                }
            }
        }
        if (msg.isNotEmpty()) Text(msg, color = if (msg == "Saved.") Ok else Bad, modifier = Modifier.padding(top = 10.dp))
    }
}

@Composable
private fun NotifSettings(onAuthFail: () -> Unit) {
    val scope = rememberCoroutineScope()
    var vals by remember { mutableStateOf<Map<String, Boolean>?>(null) }
    var msg by remember { mutableStateOf("") }
    LaunchedEffect(Unit) {
        vals = try {
            val n = Api.settingsRaw().optJSONObject("notifications") ?: JSONObject()
            n.keys().asSequence().toList().sorted().associateWith { n.optBoolean(it) }
        } catch (e: AuthException) { onAuthFail(); emptyMap() } catch (e: Exception) { msg = niceErr(e, "Could not load notification settings."); emptyMap() }
    }
    val v = vals
    if (v == null) { Busy(); return }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        if (v.isEmpty()) Text("Notification options appear here after you set them once in Settings on milanlife.in.", color = Muted)
        v.forEach { (k, on) ->
            ToggleRow(niceKey(k), on) { nv ->
                val before = vals ?: emptyMap()
                val next = before + (k to nv)
                vals = next
                scope.launch {
                    try { val o = JSONObject(); next.forEach { (kk, vv) -> o.put(kk, vv) }; Api.saveNotifs(o); msg = "Saved." }
                    catch (e: AuthException) { onAuthFail() } catch (e: Exception) { vals = before; msg = niceErr(e, "Could not save.") }
                }
            }
        }
        if (msg.isNotEmpty()) Text(msg, color = if (msg == "Saved.") Ok else Bad, modifier = Modifier.padding(top = 10.dp))
    }
}

/* MILAN-PROTECT-IP: Settings > Privacy toggle; calls are relayed through MILAN's TURN server so the other person never sees this phone's IP */
@Composable
private fun ProtectIpRow() {
    val ctx = LocalContext.current
    val p = remember { ctx.getSharedPreferences("milan_calls", Context.MODE_PRIVATE) }
    var on by remember { mutableStateOf(p.getBoolean("protect_ip", false)) }
    ToggleRow("Protect IP address in calls", on) { on = it; p.edit().putBoolean("protect_ip", it).apply() }
    Text("Calls are relayed through MILAN's server, so the other person cannot see your IP address or location. Calls stay end-to-end encrypted. Call quality may be slightly lower.",
        color = Muted, fontSize = 12.sp, modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 10.dp))
}
