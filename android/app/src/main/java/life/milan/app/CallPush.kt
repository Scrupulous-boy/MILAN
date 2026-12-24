package life.milan.app

import android.Manifest
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONObject

/* MILAN-CALL-PUSH: full-screen call ringing through Firebase when the app is closed or the phone is locked */

object CallPush {
    private const val CH = "milan_calls_v1"
    private const val NID = 7311
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    @Volatile var visible = false

    fun register(ctx: Context) {
        try { FirebaseMessaging.getInstance().token.addOnSuccessListener { t -> saveToken(ctx.applicationContext, t) } } catch (e: Exception) { }
    }

    fun saveToken(ctx: Context, t: String) {
        ctx.getSharedPreferences("milan_push", Context.MODE_PRIVATE).edit().putString("fcm", t).apply()
        if (Api.token.isEmpty()) return
        io.launch { try { Api.fcmToken(t, pushKey(ctx)) } catch (e: Exception) { } }
    }

    private fun channel(ctx: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        if (nm.getNotificationChannel(CH) != null) return
        val ch = NotificationChannel(CH, "Calls", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Incoming voice and video calls"
            setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            enableVibration(true); vibrationPattern = longArrayOf(0, 800, 600, 800)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(ch)
    }

    /* MILAN-PUSH-SEAL: this phone's own AES-256 key; pushes arrive encrypted and are opened here */
    private fun pushKey(ctx: Context): String {
        val p = ctx.getSharedPreferences("milan_push", Context.MODE_PRIVATE)
        val old = p.getString("ek", null)
        if (old != null && old.length == 64) return old
        val b = ByteArray(32).also { java.security.SecureRandom().nextBytes(it) }
        val k = b.joinToString("") { "%02x".format(it.toInt() and 0xff) }
        p.edit().putString("ek", k).apply()
        return k
    }

    fun open(ctx: Context, data: Map<String, String>): Map<String, String> {
        val e = data["e"] ?: return data
        return try {
            val k = pushKey(ctx)
            val key = ByteArray(32) { i -> k.substring(i * 2, i * 2 + 2).toInt(16).toByte() }
            val raw = android.util.Base64.decode(e, android.util.Base64.DEFAULT)
            val c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
            c.init(javax.crypto.Cipher.DECRYPT_MODE, javax.crypto.spec.SecretKeySpec(key, "AES"), javax.crypto.spec.GCMParameterSpec(128, raw, 0, 12))
            val o = JSONObject(String(c.doFinal(raw, 12, raw.size - 12), Charsets.UTF_8))
            o.keys().asSequence().associateWith { o.optString(it) }
        } catch (x: Exception) { emptyMap() }
    }

    fun showIncoming(ctx: Context, id: String, from: String, name: String, video: Boolean) {
        if (visible || CallNav.state.value != "idle") return
        channel(ctx)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        fun open(action: String, code: Int) = PendingIntent.getActivity(ctx, code, Intent(ctx, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("milan_call", id); putExtra("milan_call_from", from); putExtra("milan_call_name", name)
            putExtra("milan_call_video", video); putExtra("milan_call_action", action)
        }, flags)
        val decline = PendingIntent.getBroadcast(ctx, 3, Intent(ctx, CallActionReceiver::class.java).putExtra("milan_call", id), flags)
        val n = NotificationCompat.Builder(ctx, CH)
            .setSmallIcon(R.drawable.ic_milan_call)
            .setContentTitle(name)
            .setContentText(if (video) "Incoming video call on MILAN" else "Incoming voice call on MILAN")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true).setAutoCancel(true).setTimeoutAfter(45000)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
            .setVibrate(longArrayOf(0, 800, 600, 800))
            .setContentIntent(open("open", 1))
            .setFullScreenIntent(open("open", 2), true)
            .addAction(0, "Decline", decline)
            .addAction(0, "Answer", open("answer", 4))
            .build()
        n.flags = n.flags or Notification.FLAG_INSISTENT
        try { NotificationManagerCompat.from(ctx).notify(NID, n) } catch (e: SecurityException) { }
    }

    fun showMissed(ctx: Context, name: String, video: Boolean) {
        cancel(ctx)
        if (visible) return
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            if (nm != null && nm.getNotificationChannel("milan_missed_v1") == null) nm.createNotificationChannel(NotificationChannel("milan_missed_v1", "Missed calls", NotificationManager.IMPORTANCE_HIGH))
        }
        val open = PendingIntent.getActivity(ctx, 5, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, "milan_missed_v1")
            .setSmallIcon(R.drawable.ic_milan_call)
            .setContentTitle(if (video) "Missed video call" else "Missed voice call")
            .setContentText("You missed a call from $name")
            .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true).setContentIntent(open).build()
        try { NotificationManagerCompat.from(ctx).notify(7400 + (name.hashCode() and 0xff), n) } catch (e: SecurityException) { }
    }

    fun cancel(ctx: Context) { try { NotificationManagerCompat.from(ctx).cancel(NID) } catch (e: Exception) { } }

    fun fromIntent(act: Activity, i: Intent?) {
        val id = i?.getStringExtra("milan_call") ?: return
        val video = i.getBooleanExtra("milan_call_video", false)
        val answer = i.getStringExtra("milan_call_action") == "answer"
        i.removeExtra("milan_call")
        cancel(act)
        if (Build.VERSION.SDK_INT >= 27) { act.setShowWhenLocked(true); act.setTurnScreenOn(true) }
        CallEngine.onEvent(act, JSONObject().put("kind", "ring").put("callId", id).put("from", i.getStringExtra("milan_call_from") ?: "")
            .put("name", i.getStringExtra("milan_call_name") ?: "MILAN").put("video", video))
        val perms = listOf(Manifest.permission.RECORD_AUDIO) + if (video) listOf(Manifest.permission.CAMERA) else emptyList()
        if (answer && perms.all { ContextCompat.checkSelfPermission(act, it) == PackageManager.PERMISSION_GRANTED }) CallEngine.accept()
    }
}

class MilanFcmService : FirebaseMessagingService() {
    override fun onNewToken(token: String) { CallPush.saveToken(applicationContext, token) }
    override fun onMessageReceived(m: RemoteMessage) {
        val d = CallPush.open(applicationContext, m.data)
        when (d["type"]) {
            "call" -> { val id = d["callId"] ?: return; CallPush.showIncoming(applicationContext, id, d["caller"] ?: "", d["name"] ?: "MILAN", d["video"] == "true"); if (Api.token.isNotEmpty()) CoroutineScope(Dispatchers.IO).launch { try { Api.callSignal(id, "ringing") } catch (e: Exception) { } } }
            "call_end" -> CallPush.cancel(applicationContext)
            "missed_call" -> CallPush.showMissed(applicationContext, d["name"] ?: "MILAN", d["video"] == "true")
        }
    }
}

class CallActionReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        CallPush.cancel(ctx)
        val id = i.getStringExtra("milan_call") ?: return
        if (Api.token.isNotEmpty()) CoroutineScope(Dispatchers.IO).launch { try { Api.callSignal(id, "reject") } catch (e: Exception) { } }
    }
}
