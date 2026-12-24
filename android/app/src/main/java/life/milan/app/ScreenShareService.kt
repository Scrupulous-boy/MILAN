package life.milan.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/* MILAN-SCREEN-SHARE: Android 14 needs a mediaProjection foreground service before the screen can be captured;
   the microphone type keeps the call audio running while the user is in other apps */
class ScreenShareService : Service() {
    override fun onBind(i: Intent?): IBinder? = null
    override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
        val ch = "milan_share_v1"
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = getSystemService(NotificationManager::class.java)
            if (nm != null && nm.getNotificationChannel(ch) == null) nm.createNotificationChannel(NotificationChannel(ch, "Screen sharing", NotificationManager.IMPORTANCE_LOW))
        }
        val open = PendingIntent.getActivity(this, 9, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(this, ch).setSmallIcon(R.drawable.ic_milan_call).setContentTitle("Sharing your screen on MILAN")
            .setContentText("Tap to return to the call").setOngoing(true).setContentIntent(open).build()
        try {
            if (Build.VERSION.SDK_INT >= 30) startForeground(7501, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            else if (Build.VERSION.SDK_INT >= 29) startForeground(7501, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
            else startForeground(7501, n)
        } catch (e: Exception) { stopSelf(); CallEngine.onShareFailed(); return START_NOT_STICKY }
        CallEngine.onShareReady()
        return START_NOT_STICKY
    }
}
