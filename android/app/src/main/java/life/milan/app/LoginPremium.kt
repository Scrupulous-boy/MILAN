package life.milan.app

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.ui.graphics.graphicsLayer

private val Navy = Color(0xFF050E2B)
private val Sans = FontFamily.SansSerif

@Composable
private fun LoginField(
    value: String, onChange: (String) -> Unit, placeholder: String, icon: ImageVector,
    password: Boolean = false, shown: Boolean = false, onToggle: () -> Unit = {},
    keyboard: KeyboardOptions, actions: KeyboardActions = KeyboardActions.Default
) {
    OutlinedTextField(
        value = value, onValueChange = onChange, singleLine = true,
        placeholder = { Text(placeholder, color = Muted, fontFamily = Sans) },
        leadingIcon = {
            Box(Modifier.padding(start = 6.dp).size(28.dp).clip(RoundedCornerShape(8.dp)).background(Color(0x1F7C3AED)), contentAlignment = Alignment.Center) {
                Icon(icon, contentDescription = null, tint = Color(0xFFC4B5FD), modifier = Modifier.size(16.dp))
            }
        },
        trailingIcon = {
            if (password) IconButton(onClick = onToggle) {
                Icon(if (shown) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility, contentDescription = if (shown) "Hide password" else "Show password", tint = Muted, modifier = Modifier.size(18.dp))
            }
        },
        visualTransformation = if (password && !shown) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = keyboard, keyboardActions = actions, shape = RoundedCornerShape(14.dp),
        textStyle = TextStyle(fontFamily = Sans, fontSize = 15.sp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = Purple, unfocusedBorderColor = Color(0x33FFFFFF),
            focusedContainerColor = Color(0x0DFFFFFF), unfocusedContainerColor = Color(0x0DFFFFFF),
            cursorColor = Purple, focusedTextColor = Color.White, unfocusedTextColor = Color.White
        ),
        modifier = Modifier.fillMaxWidth()
    )
}

@Composable
private fun GradientButton(text: String, busy: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.fillMaxWidth().height(52.dp).clip(RoundedCornerShape(14.dp))
            .background(Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan)))
            .clickable(enabled = !busy) { onClick() },
        contentAlignment = Alignment.Center
    ) {
        if (busy) CircularProgressIndicator(color = Color.White, strokeWidth = 2.5.dp, modifier = Modifier.size(24.dp))
        else Text(text, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = Sans)
    }
}

@Composable
fun PremiumLogin(onToken: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    var tab by remember { mutableIntStateOf(0) }
    var email by remember { mutableStateOf("") }
    var pass by remember { mutableStateOf("") }
    var shown by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    var didInfo by remember { mutableStateOf(false) }
    var didBusy by remember { mutableStateOf(false) }
    val didName = remember { DidDevice.savedName(ctx) }
    val didErr = remember { DidDevice.lastError(ctx) }
    var rname by remember { mutableStateOf("") }
    var remail by remember { mutableStateOf("") }
    var rpass by remember { mutableStateOf("") }
    var rshown by remember { mutableStateOf(false) }
    var info by remember { mutableStateOf("") }
    val appear = remember { Animatable(0f) }
    LaunchedEffect(Unit) { appear.animateTo(1f, tween(650)) }
    fun open(url: String) { try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: Exception) { } }
    fun doLogin() {
        val e = email.trim()
        if (e.isEmpty() || pass.isEmpty()) { err = "Enter your email and password."; return }
        focus.clearFocus(); busy = true; err = ""
        scope.launch {
            try { val tok: String = Api.login(e, pass); try { DidDevice.enrollWith(ctx, tok) } catch (z: Exception) { }; onToken(tok) }
            catch (x: Exception) { err = niceErr(x, "Email or password is incorrect."); busy = false }
        }
    }
    fun doDid() {
        focus.clearFocus(); didBusy = true; err = ""; info = ""
        scope.launch {
            try { val tok = DidDevice.login(ctx); onToken(tok) }
            catch (x: Exception) {
                val m = x.message ?: ""
                err = if (m.startsWith("This phone") || m.startsWith("Could not start") || m.startsWith("DID sign-in failed")) m else niceErr(x, "DID sign-in failed. Try again.")
                didBusy = false; tab = 0
            }
        }
    }
    fun doRegister() {
        val n = rname.trim(); val e = remail.trim()
        if (n.isEmpty() || e.isEmpty() || rpass.isEmpty()) { err = "Fill in your name, email and password."; return }
        if (!android.util.Patterns.EMAIL_ADDRESS.matcher(e).matches()) { err = "Enter a valid email address."; return }
        focus.clearFocus(); busy = true; err = ""; info = ""
        scope.launch {
            try {
                val r = org.json.JSONObject(Api.register(org.json.JSONObject().put("name", n).put("email", e).put("password", rpass)))
                val t = r.optString("token")
                if (t.isNotEmpty()) { try { DidDevice.enrollWith(ctx, t) } catch (z: Exception) { }; onToken(t); return@launch }
                val tok: String = try { Api.login(e, rpass) } catch (x: Exception) { "" }
                if (tok.isNotEmpty()) { try { DidDevice.enrollWith(ctx, tok) } catch (z: Exception) { }; onToken(tok) }
                else { info = r.optString("message").ifEmpty { "Your MILAN space is ready. Verify your email if asked, then log in." }; email = e; tab = 0; busy = false }
            } catch (x: Exception) { err = niceErr(x, "Could not create your account."); busy = false }
        }
    }
    Box(Modifier.fillMaxSize().background(Navy)) {
        Box(Modifier.size(340.dp).offset(x = (-110).dp, y = (-80).dp).background(Brush.radialGradient(listOf(Color(0x557C3AED), Color.Transparent)), CircleShape))
        Box(Modifier.size(320.dp).align(Alignment.BottomEnd).offset(x = 100.dp, y = 80.dp).background(Brush.radialGradient(listOf(Color(0x4406B6D4), Color.Transparent)), CircleShape))
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.height(28.dp))
            Box(Modifier.size(92.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))).padding(3.dp)) {
                Box(Modifier.fillMaxSize().clip(CircleShape).background(Color.Black), contentAlignment = Alignment.Center) {
                    Image(
                        painterResource(R.mipmap.ic_launcher_foreground), contentDescription = "MILAN logo",
                        contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().scale(1.55f)
                    )
                }
            }
            Text(
                "MILAN", modifier = Modifier.padding(top = 14.dp),
                style = TextStyle(brush = Brush.linearGradient(listOf(Color(0xFFC4B5FD), Color(0xFF67E8F9))), fontSize = 34.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 5.sp, fontFamily = Sans)
            )
            Text("Your Space. Your People.", color = Color(0xFF94A3B8), fontSize = 14.sp, fontFamily = Sans, modifier = Modifier.padding(top = 4.dp))
            Column(
                Modifier.graphicsLayer { alpha = appear.value; translationY = (1f - appear.value) * 60f }.fillMaxWidth().padding(top = 26.dp).clip(RoundedCornerShape(24.dp)).background(Color(0x14FFFFFF))
                    .border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(24.dp)).padding(20.dp)
            ) {
                Text(if (tab == 0) "Login to your account" else "Create your account", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold, fontFamily = Sans)
                Text(if (tab == 0) "Enter your credentials to continue" else "Join MILAN in a minute", color = Muted, fontSize = 14.sp, fontFamily = Sans, modifier = Modifier.padding(top = 4.dp))
                Row(Modifier.fillMaxWidth().padding(vertical = 18.dp).clip(RoundedCornerShape(14.dp)).background(Color(0x33000000)).padding(4.dp)) {
                    listOf("Login", "Register").forEachIndexed { i, label ->
                        Box(
                            Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(11.dp))
                                .background(if (tab == i) Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1))) else Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent)))
                                .clickable { tab = i; err = "" },
                            contentAlignment = Alignment.Center
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(if (i == 0) Icons.Outlined.Login else Icons.Outlined.PersonAdd, contentDescription = null, tint = if (tab == i) Color.White else Muted, modifier = Modifier.size(15.dp))
                                Text(label, color = if (tab == i) Color.White else Muted, fontWeight = FontWeight.Medium, fontSize = 14.sp, fontFamily = Sans, modifier = Modifier.padding(start = 6.dp))
                            }
                        }
                    }
                }
                Crossfade(targetState = tab, animationSpec = tween(250), label = "auth") { t -> Column(Modifier.fillMaxWidth()) { if (t == 0) {
                    LoginField(email, { email = it; err = "" }, "Email address", Icons.Outlined.Email,
                        keyboard = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
                    Spacer(Modifier.height(12.dp))
                    LoginField(pass, { pass = it; err = "" }, "Password", Icons.Outlined.Lock, password = true, shown = shown, onToggle = { shown = !shown },
                        keyboard = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                        actions = KeyboardActions(onDone = { doLogin() }))
                    Text(
                        "Forgot password?", color = Color(0xFFC4B5FD), fontSize = 14.sp, fontFamily = Sans,
                        modifier = Modifier.align(Alignment.End).padding(top = 10.dp, bottom = 14.dp).clickable { open("https://milanlife.in/reset-password") }
                    )
                    if (info.isNotEmpty()) Text(info, color = Color(0xFF34D399), fontSize = 13.sp, fontFamily = Sans, modifier = Modifier.padding(bottom = 10.dp))
                    if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 13.sp, fontFamily = Sans, modifier = Modifier.padding(bottom = 10.dp))
                    GradientButton("Login  \u2192", busy) { doLogin() }
                } else {
                    LoginField(rname, { rname = it.take(80); err = "" }, "Full name", Icons.Outlined.Person,
                        keyboard = KeyboardOptions(imeAction = ImeAction.Next))
                    Spacer(Modifier.height(12.dp))
                    LoginField(remail, { remail = it; err = "" }, "Email address", Icons.Outlined.Email,
                        keyboard = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
                    Spacer(Modifier.height(12.dp))
                    LoginField(rpass, { rpass = it; err = "" }, "Password", Icons.Outlined.Lock, password = true, shown = rshown, onToggle = { rshown = !rshown },
                        keyboard = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                        actions = KeyboardActions(onDone = { doRegister() }))
                    Spacer(Modifier.height(16.dp))
                    if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 13.sp, fontFamily = Sans, modifier = Modifier.padding(bottom = 10.dp))
                    GradientButton("Create my MILAN space", busy) { doRegister() }
                }
                } }
                Row(Modifier.fillMaxWidth().padding(vertical = 18.dp), verticalAlignment = Alignment.CenterVertically) {
                    HorizontalDivider(Modifier.weight(1f), color = Color(0x26FFFFFF))
                    Text("OR", color = Muted, fontSize = 12.sp, fontFamily = Sans, modifier = Modifier.padding(horizontal = 12.dp))
                    HorizontalDivider(Modifier.weight(1f), color = Color(0x26FFFFFF))
                }
                Row(
                    Modifier.fillMaxWidth().height(50.dp).clip(RoundedCornerShape(14.dp)).border(1.dp, Color(0x557C3AED), RoundedCornerShape(14.dp))
                        .background(Color(0x0D7C3AED)).clickable(enabled = !didBusy && !busy) { doDid() },
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center
                ) {
                    if (didBusy) CircularProgressIndicator(color = Color(0xFFC4B5FD), strokeWidth = 2.dp, modifier = Modifier.size(18.dp)) else Icon(Icons.Outlined.Fingerprint, contentDescription = null, tint = Color(0xFFC4B5FD), modifier = Modifier.size(18.dp))
                    Text("Sign in with DID", color = Color.White, fontWeight = FontWeight.SemiBold, fontFamily = Sans, modifier = Modifier.padding(start = 10.dp))
                }
                if (didName.isNotEmpty()) Text("This phone is linked to " + didName, color = Muted, fontSize = 12.sp, fontFamily = Sans, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
                if (didName.isEmpty() && didErr.isNotEmpty()) Text("DID setup: " + didErr, color = Color(0xFFF87171), fontSize = 12.sp, fontFamily = Sans, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
            }
            Row(Modifier.padding(top = 22.dp)) {
                Text(if (tab == 0) "Don't have an account? " else "Already have an account? ", color = Muted, fontFamily = Sans)
                Text(if (tab == 0) "Register" else "Login", color = Color(0xFFC4B5FD), fontWeight = FontWeight.Bold, fontFamily = Sans,
                    modifier = Modifier.clickable { tab = if (tab == 0) 1 else 0; err = "" })
            }
        }
    }
    if (didInfo) AlertDialog(
        onDismissRequest = { didInfo = false },
        title = { Text("Sign in with DID") },
        text = { Text("DID sign-in is coming to the app in the next update. Use your email and password for now.") },
        confirmButton = { TextButton(onClick = { didInfo = false }) { Text("OK") } }
    )
}
