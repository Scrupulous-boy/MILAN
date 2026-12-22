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
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import kotlinx.coroutines.delay
import kotlin.math.sqrt
import kotlin.random.Random
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawBehind
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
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
    val src = remember { MutableInteractionSource() }
    val focused by src.collectIsFocusedAsState()
    val fs by animateFloatAsState(if (focused) 1.025f else 1f, spring(dampingRatio = 0.5f, stiffness = 400f), label = "fs")
    val glow by animateFloatAsState(if (focused) 1f else 0f, tween(300), label = "glow")
    val order = when (placeholder) { "Full name" -> 3; "Email address" -> 4; else -> 5 }
    OutlinedTextField(
        value = value, onValueChange = onChange, singleLine = true, interactionSource = src,
        placeholder = { Text(placeholder, color = Muted, fontFamily = Sans) },
        leadingIcon = {
            Box(Modifier.padding(start = 6.dp).size(28.dp).clip(RoundedCornerShape(8.dp)).background(Color(0x1F7C3AED)), contentAlignment = Alignment.Center) {
                MIcon(icon, contentDescription = null, tint = Color(0xFFC4B5FD), modifier = Modifier.size(16.dp))
            }
        },
        trailingIcon = {
            if (password) IconButton(onClick = onToggle) {
                MIcon(if (shown) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility, contentDescription = if (shown) "Hide password" else "Show password", tint = Muted, modifier = Modifier.size(18.dp))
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
        modifier = Modifier.fillMaxWidth().reveal(order).graphicsLayer { scaleX = fs; scaleY = fs }.drawBehind { if (glow > 0f) drawRoundRect(Color(0xFF7C3AED).copy(alpha = 0.22f * glow), topLeft = Offset(-4.dp.toPx(), -2.dp.toPx()), size = Size(size.width + 8.dp.toPx(), size.height + 4.dp.toPx()), cornerRadius = CornerRadius(18.dp.toPx())) }
    )
}

@Composable
private fun GradientButton(text: String, busy: Boolean, onClick: () -> Unit) {
    val shine by rememberInfiniteTransition(label = "shine").animateFloat(0f, 1f, infiniteRepeatable(tween(2600, easing = LinearEasing)), label = "sh")
    val bsrc = remember { MutableInteractionSource() }
    val pressed by bsrc.collectIsPressedAsState()
    val bs by animateFloatAsState(if (pressed) 0.94f else 1f, spring(dampingRatio = 0.42f, stiffness = 520f), label = "bs")
    val wf by animateFloatAsState(if (busy) 0.2f else 1f, spring(dampingRatio = 0.7f, stiffness = 260f), label = "wf")
    val cr by animateDpAsState(if (busy) 26.dp else 14.dp, spring(dampingRatio = 0.7f, stiffness = 260f), label = "cr")
    Box(Modifier.fillMaxWidth().reveal(6), contentAlignment = Alignment.Center) {
    Box(
        Modifier.fillMaxWidth(wf).height(52.dp).graphicsLayer { scaleX = bs; scaleY = bs }.clip(RoundedCornerShape(cr))
            .background(Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan)))
            .drawWithContent { drawContent(); val x = shine * size.width * 2.2f - size.width * 0.6f; drawRect(Brush.linearGradient(listOf(Color.Transparent, Color(0x55FFFFFF), Color.Transparent), start = Offset(x - 90f, 0f), end = Offset(x + 90f, size.height))) }
            .clickable(interactionSource = bsrc, indication = LocalIndication.current, enabled = !busy) { onClick() },
        contentAlignment = Alignment.Center
    ) {
        if (busy) CircularProgressIndicator(color = Color.White, strokeWidth = 2.5.dp, modifier = Modifier.size(24.dp))
        else Text(text, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFamily = Sans)
    }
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
    LaunchedEffect(Unit) { delay(1250); appear.animateTo(1f, spring(dampingRatio = 0.7f, stiffness = 160f)) }
    val inf = rememberInfiniteTransition(label = "login")
    val spin by inf.animateFloat(0f, 6.2832f, infiniteRepeatable(tween(5000, easing = LinearEasing)), label = "spin")
    val bob by inf.animateFloat(-1f, 1f, infiniteRepeatable(tween(3500, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "bob")
    val shimmer by inf.animateFloat(0f, 900f, infiniteRepeatable(tween(4000, easing = LinearEasing)), label = "shim")
    val scan by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1800, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "scan")
    val pulse by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "pulse")
    val tabX by animateFloatAsState(tab.toFloat(), spring(dampingRatio = 0.68f, stiffness = 320f), label = "tab")
    val didSrc = remember { MutableInteractionSource() }
    val didPressed by didSrc.collectIsPressedAsState()
    val didSc by animateFloatAsState(if (didPressed) 0.95f else 1f, spring(dampingRatio = 0.42f, stiffness = 520f), label = "didsc")
    val shake = remember { Animatable(0f) }
    LaunchedEffect(err) { if (err.isNotEmpty()) shake.animateTo(0f, keyframes { durationMillis = 420; -16f at 60; 14f at 120; -10f at 180; 7f at 240; -3f at 300 }) }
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
    val taps = remember { mutableStateListOf<Pair<Offset, Long>>() }
    Box(Modifier.fillMaxSize().background(Navy).pointerInput(Unit) {
        awaitPointerEventScope {
            while (true) {
                val ev = awaitPointerEvent(PointerEventPass.Initial)
                ev.changes.forEach { ch ->
                    if (ch.pressed && !ch.previousPressed) { val now = System.currentTimeMillis(); taps.removeAll { now - it.second > 1500 }; taps.add(ch.position to now) }
                }
            }
        }
    }) {
        LoginFx(taps)
        Box(Modifier.size(340.dp).offset(x = (-110).dp, y = (-80).dp).background(Brush.radialGradient(listOf(Color(0x557C3AED), Color.Transparent)), CircleShape))
        Box(Modifier.size(320.dp).align(Alignment.BottomEnd).offset(x = 100.dp, y = 80.dp).background(Brush.radialGradient(listOf(Color(0x4406B6D4), Color.Transparent)), CircleShape))
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.height(4.dp))
            val logoIn = remember { Animatable(0f) }
            val titleIn = remember { Animatable(0f) }
            val tagIn = remember { Animatable(0f) }
            val tapSpin = remember { Animatable(0f) }
            val pulseL by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "pl")
            LaunchedEffect(Unit) {
                delay(1150)
                launch { logoIn.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 180f)) }
                delay(180); launch { titleIn.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 160f)) }
                delay(160); tagIn.animateTo(1f, tween(600))
            }
            Box(Modifier.size(150.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize().graphicsLayer { alpha = logoIn.value.coerceIn(0f, 1f) }) {
                val c = center; val r0 = size.minDimension / 2f
                drawCircle(Brush.radialGradient(listOf(Purple.copy(alpha = 0.30f + 0.25f * pulseL), Color.Transparent), center = c, radius = r0), radius = r0, center = c)
                for (k in 0..1) {
                    val ang = spin * (if (k == 0) 1f else -1.35f) + k * 3.1416f; val rr = r0 * 0.74f
                    drawCircle(if (k == 0) Cyan else Color(0xFFC4B5FD), 3.5.dp.toPx(), Offset(c.x + kotlin.math.cos(ang) * rr, c.y + kotlin.math.sin(ang) * rr))
                }
            }
            Box(Modifier.size(92.dp).graphicsLayer { val v = logoIn.value; val k = 0.4f + 0.6f * v; scaleX = k; scaleY = k; alpha = v.coerceIn(0f, 1f); rotationZ = (1f - v) * -25f + tapSpin.value }
                .clickable(interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }, indication = null) { scope.launch { tapSpin.snapTo(0f); tapSpin.animateTo(360f, spring(dampingRatio = 0.6f, stiffness = 120f)) } }) {
            Box(Modifier.matchParentSize().graphicsLayer { rotationZ = spin * 57.2958f }.clip(CircleShape).background(Brush.sweepGradient(listOf(Purple, Cyan, Color(0xFF6366F1), Purple))))
            Box(Modifier.fillMaxSize().padding(3.dp)) {
                Box(Modifier.fillMaxSize().clip(CircleShape).background(Color.Black), contentAlignment = Alignment.Center) {
                    Image(
                        painterResource(R.drawable.milan_logo_login), contentDescription = "MILAN logo",
                        contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().scale(1.55f)
                    )
                }
            }
            }
            }
            Text(
                "MILAN", modifier = Modifier.padding(top = 4.dp).graphicsLayer { alpha = titleIn.value.coerceIn(0f, 1f); translationY = (1f - titleIn.value) * 20.dp.toPx() },
                style = TextStyle(brush = Brush.linearGradient(listOf(Color(0xFFC4B5FD), Color(0xFF67E8F9), Color(0xFFC4B5FD)), start = Offset(shimmer, 0f), end = Offset(shimmer + 450f, 120f), tileMode = androidx.compose.ui.graphics.TileMode.Mirror), fontSize = 34.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (5f + 9f * (1f - titleIn.value.coerceIn(0f, 1f))).sp, fontFamily = Sans)
            )
            Text("Your Space. Your People.", color = Color(0xFF94A3B8), fontSize = 14.sp, fontFamily = Sans, modifier = Modifier.padding(top = 4.dp).graphicsLayer { alpha = tagIn.value })
            Column(
                Modifier.graphicsLayer { alpha = appear.value.coerceIn(0f, 1f); translationY = (1f - appear.value) * 60f + bob * 5.dp.toPx(); translationX = shake.value.dp.toPx() }.fillMaxWidth().padding(top = 26.dp).clip(RoundedCornerShape(24.dp)).background(Color(0x14FFFFFF))
                    .border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(24.dp)).drawWithContent { drawContent(); val c = Offset(size.width / 2f, size.height / 2f); val d = Offset(kotlin.math.cos(spin) * size.width, kotlin.math.sin(spin) * size.height); drawRoundRect(Brush.linearGradient(listOf(Purple, Cyan, Color.Transparent, Color.Transparent, Purple), start = c + d, end = c - d), cornerRadius = CornerRadius(24.dp.toPx()), style = Stroke(1.6.dp.toPx())) }.padding(20.dp)
            ) {
                Text(if (tab == 0) "Login to your account" else "Create your account", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold, fontFamily = Sans)
                Text(if (tab == 0) "Enter your credentials to continue" else "Join MILAN in a minute", color = Muted, fontSize = 14.sp, fontFamily = Sans, modifier = Modifier.padding(top = 4.dp))
                Row(Modifier.fillMaxWidth().padding(vertical = 18.dp).reveal(2).clip(RoundedCornerShape(14.dp)).background(Color(0x33000000)).drawBehind { val w = (size.width - 8.dp.toPx()) / 2f; drawRoundRect(Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1))), topLeft = Offset(4.dp.toPx() + tabX * w, 4.dp.toPx()), size = Size(w, size.height - 8.dp.toPx()), cornerRadius = CornerRadius(11.dp.toPx())) }.padding(4.dp)) {
                    listOf("Login", "Register").forEachIndexed { i, label ->
                        Box(
                            Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(11.dp))
                                
                                .clickable { tab = i; err = "" },
                            contentAlignment = Alignment.Center
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                MIcon(if (i == 0) Icons.Outlined.Login else Icons.Outlined.PersonAdd, contentDescription = null, tint = if (tab == i) Color.White else Muted, modifier = Modifier.size(15.dp))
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
                        modifier = Modifier.align(Alignment.End).reveal(5).padding(top = 10.dp, bottom = 14.dp).clickable { open("https://milanlife.in/reset-password") }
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
                Row(Modifier.fillMaxWidth().padding(vertical = 18.dp).reveal(7), verticalAlignment = Alignment.CenterVertically) {
                    HorizontalDivider(Modifier.weight(1f), color = Color(0x26FFFFFF))
                    Text("OR", color = Muted, fontSize = 12.sp, fontFamily = Sans, modifier = Modifier.padding(horizontal = 12.dp))
                    HorizontalDivider(Modifier.weight(1f), color = Color(0x26FFFFFF))
                }
                Row(
                    Modifier.reveal(8).graphicsLayer { scaleX = didSc; scaleY = didSc }.fillMaxWidth().height(50.dp).clip(RoundedCornerShape(14.dp)).border(1.dp, Color(0x557C3AED), RoundedCornerShape(14.dp)).drawWithContent { drawContent(); val y = scan * size.height; drawLine(Brush.horizontalGradient(listOf(Color.Transparent, Color(0x9967E8F9), Color.Transparent)), Offset(0f, y), Offset(size.width, y), strokeWidth = 2.dp.toPx()) }
                        .background(Color(0x0D7C3AED)).clickable(interactionSource = didSrc, indication = LocalIndication.current, enabled = !didBusy && !busy) { doDid() },
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center
                ) {
                    if (didBusy) CircularProgressIndicator(color = Color(0xFFC4B5FD), strokeWidth = 2.dp, modifier = Modifier.size(18.dp)) else MIcon(Icons.Outlined.Fingerprint, contentDescription = null, tint = Color(0xFFC4B5FD), modifier = Modifier.size(18.dp).graphicsLayer { val k = 1f + 0.14f * pulse; scaleX = k; scaleY = k })
                    Text("Sign in with DID", color = Color.White, fontWeight = FontWeight.SemiBold, fontFamily = Sans, modifier = Modifier.padding(start = 10.dp))
                }
                if (didName.isNotEmpty()) Text("This phone is linked to " + didName, color = Muted, fontSize = 12.sp, fontFamily = Sans, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
                if (didName.isEmpty() && didErr.isNotEmpty()) Text("DID setup: " + didErr, color = Color(0xFFF87171), fontSize = 12.sp, fontFamily = Sans, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
            }
            Row(Modifier.padding(top = 22.dp).reveal(9)) {
                Text(if (tab == 0) "Don't have an account? " else "Already have an account? ", color = Muted, fontFamily = Sans)
                Text(if (tab == 0) "Register" else "Login", color = Color(0xFFC4B5FD), fontWeight = FontWeight.Bold, fontFamily = Sans,
                    modifier = Modifier.clickable { tab = if (tab == 0) 1 else 0; err = "" })
            }
        }
        LoginIntro()
    }
    if (didInfo) AlertDialog(
        onDismissRequest = { didInfo = false },
        title = { Text("Sign in with DID") },
        text = { Text("DID sign-in is coming to the app in the next update. Use your email and password for now.") },
        confirmButton = { TextButton(onClick = { didInfo = false }) { Text("OK") } }
    )
}


private class LxP(var x: Float, var y: Float, var vx: Float, var vy: Float, val r: Float)

@Composable
private fun LoginFx(taps: List<Pair<Offset, Long>>) {
    val inf = rememberInfiniteTransition(label = "fx")
    val drift by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(14000, easing = LinearEasing), RepeatMode.Reverse), label = "drift")
    var frame by remember { mutableLongStateOf(0L) }
    val ps = remember { mutableListOf<LxP>() }
    LaunchedEffect(Unit) { while (true) { AppFg.awaitOn(); withFrameNanos { frame = it } } }
    Box(Modifier.fillMaxSize()) {
        Canvas(Modifier.fillMaxSize()) {
            val f = frame
            val w = size.width; val h = size.height
            if (ps.isEmpty() && w > 0f) repeat(42) {
                ps.add(LxP(Random.nextFloat() * w, Random.nextFloat() * h, (Random.nextFloat() - .5f) * 1.3f, (Random.nextFloat() - .5f) * 1.3f, Random.nextFloat() * 2.2f + 1.2f))
            }
            val c1 = Offset(w * (0.1f + 0.5f * drift), h * 0.18f)
            val c2 = Offset(w * (0.9f - 0.4f * drift), h * (0.85f - 0.2f * drift))
            drawCircle(Brush.radialGradient(listOf(Color(0x667C3AED), Color.Transparent), center = c1, radius = w * 0.9f), radius = w * 0.9f, center = c1)
            drawCircle(Brush.radialGradient(listOf(Color(0x5506B6D4), Color.Transparent), center = c2, radius = w * 0.85f), radius = w * 0.85f, center = c2)
            val lim = 150.dp.toPx()
            for (p in ps) { p.x += p.vx; p.y += p.vy; if (p.x < 0f || p.x > w) p.vx = -p.vx; if (p.y < 0f || p.y > h) p.vy = -p.vy }
            for (i in ps.indices) {
                val a = ps[i]
                for (j in i + 1 until ps.size) {
                    val b = ps[j]; val dx = a.x - b.x; val dy = a.y - b.y; val d = sqrt(dx * dx + dy * dy)
                    if (d < lim) drawLine(Color(0xFFA78BFA).copy(alpha = (1f - d / lim) * 0.25f), Offset(a.x, a.y), Offset(b.x, b.y), strokeWidth = 1.dp.toPx())
                }
                drawCircle(Color(0xBFC4B5FD), a.r, Offset(a.x, a.y))
            }
            val now = System.currentTimeMillis()
            for ((pos, t0) in taps) {
                val age = (now - t0) / 1000f
                if (age in 0f..1.2f) {
                    drawCircle(Color(0xFF67E8F9).copy(alpha = (1f - age / 1.2f) * 0.6f), radius = age * 260.dp.toPx(), center = pos, style = Stroke(2.dp.toPx()))
                    drawCircle(Color(0xFFA78BFA).copy(alpha = (1f - age / 1.2f) * 0.35f), radius = age * 170.dp.toPx(), center = pos, style = Stroke(1.5.dp.toPx()))
                }
            }
            if (f < 0L) return@Canvas
        }
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val chips = listOf(Triple("did:milan:7f3a\u2026", 0.05f, 0.05f), Triple("DWN \u00b7 records", 0.56f, 0.025f), Triple("P-256 key", 0.06f, 0.94f), Triple("single-use nonce", 0.5f, 0.955f))
            chips.forEachIndexed { i, (t, fx, fy) ->
                Text(
                    t, color = Color(0xFFA5B4FC), fontSize = 11.sp, fontFamily = FontFamily.Monospace,
                    modifier = Modifier.offset(x = maxWidth * fx, y = maxHeight * fy)
                        .graphicsLayer { translationY = kotlin.math.sin(drift * 6.2832f + i) * 8.dp.toPx(); alpha = 0.6f }
                        .border(1.dp, Color(0x33A5B4FC), RoundedCornerShape(50)).background(Color(0x147C3AED), RoundedCornerShape(50))
                        .padding(horizontal = 10.dp, vertical = 5.dp)
                )
            }
        }
    }
}

@Composable
private fun LoginIntro() {
    var show by remember { mutableStateOf(true) }
    val sp = remember { Animatable(-4f) }
    LaunchedEffect(Unit) { launch { sp.animateTo(7f, tween(1000)) }; delay(1300); show = false }
    val a by animateFloatAsState(if (show) 1f else 0f, tween(650), label = "intro")
    if (a <= 0.01f) return
    val inf = rememberInfiniteTransition(label = "ir")
    val rot by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(1100, easing = LinearEasing)), label = "r")
    Box(Modifier.fillMaxSize().graphicsLayer { alpha = a }.background(Navy).pointerInput(Unit) {}, contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(190.dp)) {
            rotate(rot) { drawArc(Brush.sweepGradient(listOf(Color.Transparent, Purple, Cyan)), 0f, 270f, false, style = Stroke(3.dp.toPx(), cap = StrokeCap.Round)) }
            rotate(-rot * 1.4f) {
                drawArc(Brush.sweepGradient(listOf(Color.Transparent, Cyan, Color(0xFFA78BFA))), 0f, 220f, false,
                    topLeft = Offset(18.dp.toPx(), 18.dp.toPx()), size = Size(size.width - 36.dp.toPx(), size.height - 36.dp.toPx()),
                    style = Stroke(2.dp.toPx(), cap = StrokeCap.Round))
            }
        }
        Text("MILAN", style = TextStyle(brush = Brush.linearGradient(listOf(Color(0xFFC4B5FD), Color(0xFF67E8F9))), fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = sp.value.sp, fontFamily = Sans))
    }
}


private fun Modifier.reveal(i: Int): Modifier = composed {
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(1450L + i * 70L); a.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = Spring.StiffnessLow)) }
    graphicsLayer {
        alpha = a.value.coerceIn(0f, 1f)
        translationY = (1f - a.value) * 38.dp.toPx()
        val sc = 0.94f + 0.06f * a.value; scaleX = sc; scaleY = sc
    }
}
