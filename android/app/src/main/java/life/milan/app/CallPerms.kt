package life.milan.app

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat

/* MILAN-CALL-PERMS: a call rings while MILAN is closed only if the phone lets MILAN show notifications and full-screen calls */

@Composable
fun CallPermissions() {
    val ctx = LocalContext.current
    val prefs = remember { ctx.getSharedPreferences("milan_push", Context.MODE_PRIVATE) }
    var askFull by remember { mutableStateOf(false) }
    fun checkFull() {
        if (Build.VERSION.SDK_INT >= 34 && !prefs.getBoolean("fsi_asked", false)) {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            if (nm != null && !nm.canUseFullScreenIntent()) askFull = true
        }
    }
    val notif = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { checkFull() }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) notif.launch(Manifest.permission.POST_NOTIFICATIONS)
        else checkFull()
    }
    fun done() { askFull = false; prefs.edit().putBoolean("fsi_asked", true).apply() }
    if (askFull) AlertDialog(
        onDismissRequest = { done() },
        title = { Text("Show calls on the lock screen") },
        text = { Text("Allow MILAN to show incoming voice and video calls over the lock screen, so a call rings even when MILAN is closed.") },
        confirmButton = { TextButton(onClick = {
            done()
            try { ctx.startActivity(Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT", Uri.parse("package:" + ctx.packageName))) }
            catch (e: Exception) { try { ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName))) } catch (x: Exception) { } }
        }) { Text("Allow") } },
        dismissButton = { TextButton(onClick = { done() }) { Text("Not now") } }
    )
}
