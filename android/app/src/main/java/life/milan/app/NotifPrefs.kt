package life.milan.app

import android.Manifest
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.NotificationsOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.app.NotificationManagerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import kotlinx.coroutines.delay

object NotifPrefs { val open = mutableStateOf(false) }
object DrawerNav { val close = mutableIntStateOf(0) }

private fun openAppNotifSettings(ctx: Context) {
    val i = if (Build.VERSION.SDK_INT >= 26) Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
            else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName))
    try { ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
}

@Composable
fun NotifPrefsScreen(onOpenList: () -> Unit, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val owner = remember(ctx) { var c: Context? = ctx; while (c is ContextWrapper && c !is LifecycleOwner) c = c.baseContext; c as? LifecycleOwner }
    var on by remember { mutableStateOf(NotificationManagerCompat.from(ctx).areNotificationsEnabled()) }
    DisposableEffect(owner) {
        if (owner == null) return@DisposableEffect onDispose { }
        val obs = LifecycleEventObserver { _, ev -> if (ev == Lifecycle.Event.ON_RESUME) on = NotificationManagerCompat.from(ctx).areNotificationsEnabled() }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs) }
    }
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        on = NotificationManagerCompat.from(ctx).areNotificationsEnabled()
        if (!granted) openAppNotifSettings(ctx)
    }
    fun toggle() { if (!on && Build.VERSION.SDK_INT >= 33) perm.launch(Manifest.permission.POST_NOTIFICATIONS) else openAppNotifSettings(ctx) }
    BackHandler { onBack() }
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { a.animateTo(1f, spring(dampingRatio = 0.8f, stiffness = 320f)) }
    val c1 = remember { Animatable(0f) }; val c2 = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(120); c1.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 240f)) }
    LaunchedEffect(Unit) { delay(220); c2.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 240f)) }
    val iconBg by animateColorAsState(if (on) Purple else Color(0xFF3A3F55), spring(stiffness = 300f), label = "ib")
    val bell by animateFloatAsState(if (on) 1f else 0.85f, spring(dampingRatio = 0.35f, stiffness = 400f), label = "bell")
    Box(Modifier.fillMaxSize().graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationX = (1f - a.value) * 120.dp.toPx() }.milanBg().pointerInput(Unit) {}) {
        Column(Modifier.fillMaxSize().padding(horizontal = 18.dp)) {
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { MIcon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
                Text("Notifications", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Row(
                Modifier.padding(top = 10.dp).fillMaxWidth().graphicsLayer { alpha = c1.value.coerceIn(0f, 1f); translationY = (1f - c1.value) * 40.dp.toPx() }
                    .clip(RoundedCornerShape(20.dp)).background(Brush.linearGradient(listOf(Color(0x267C3AED), Color(0x1A06B6D4))))
                    .border(1.dp, Color(0x2EFFFFFF), RoundedCornerShape(20.dp)).clickable { toggle() }.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(Modifier.size(48.dp).graphicsLayer { scaleX = bell; scaleY = bell }.clip(CircleShape).background(iconBg), contentAlignment = Alignment.Center) {
                    MIcon(if (on) Icons.Outlined.Notifications else Icons.Outlined.NotificationsOff, contentDescription = null, tint = Color.White)
                }
                Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                    Text("Allow notifications", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    Text(if (on) "On. MILAN can notify you on this phone." else "Off. You won't get MILAN notifications on this phone.", color = Muted, fontSize = 13.sp)
                }
                Switch(checked = on, onCheckedChange = { toggle() }, colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = Purple, uncheckedThumbColor = Color(0xFFCBD5E1), uncheckedTrackColor = Color(0xFF2A2E45)))
            }
            Row(
                Modifier.padding(top = 12.dp).fillMaxWidth().graphicsLayer { alpha = c2.value.coerceIn(0f, 1f); translationY = (1f - c2.value) * 40.dp.toPx() }
                    .clip(RoundedCornerShape(20.dp)).background(Color(0x0DFFFFFF)).border(1.dp, Color(0x1FFFFFFF), RoundedCornerShape(20.dp)).clickable { onOpenList() }.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("See all notifications", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                MIcon(Icons.Outlined.ChevronRight, contentDescription = null, tint = Muted)
            }
            Text("Android keeps the final on or off switch for every app, so changing it may open your phone's settings.", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 14.dp, start = 4.dp, end = 4.dp))
        }
    }
}
