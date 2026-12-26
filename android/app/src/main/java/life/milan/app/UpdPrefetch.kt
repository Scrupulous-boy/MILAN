package life.milan.app

/* MILAN-UPDATE-PREFETCH: as soon as the app sees a new version, it downloads the APK in the background on Wi-Fi (never on
   mobile data), so tapping Update installs at once. A download still running is followed, not restarted. Old APKs are removed. */

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Environment

object UpdPrefetch {
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("milan_update_prefetch", Context.MODE_PRIVATE)
    private fun status(dm: DownloadManager, id: Long): Int = try {
        dm.query(DownloadManager.Query().setFilterById(id)).use { c -> if (c != null && c.moveToFirst()) c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) else -1 }
    } catch (e: Exception) { -1 }

    fun start(ctx: Context, code: Int, url: String, name: String) {
        try {
            val dir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: return
            val file = "milanlife-$code.apk"
            dir.listFiles()?.filter { it.name.startsWith("milanlife-") && it.name.endsWith(".apk") && it.name != file }?.forEach { try { it.delete() } catch (e: Exception) { } }
            val dm = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            val p = prefs(ctx)
            val old = p.getLong("id_$code", -1L)
            if (old >= 0L && status(dm, old) in listOf(DownloadManager.STATUS_RUNNING, DownloadManager.STATUS_PENDING, DownloadManager.STATUS_PAUSED, DownloadManager.STATUS_SUCCESSFUL)) return
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as android.net.ConnectivityManager
            if (cm.isActiveNetworkMetered) return
            val f = java.io.File(dir, file); if (f.exists()) f.delete()
            val id = dm.enqueue(DownloadManager.Request(Uri.parse(url)).setTitle("MILAN $name")
                .setMimeType("application/vnd.android.package-archive")
                .setDestinationInExternalFilesDir(ctx, Environment.DIRECTORY_DOWNLOADS, file)
                .setAllowedOverMetered(false)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE))
            p.edit().putLong("id_$code", id).apply()
        } catch (e: Exception) { }
    }

    /** -2: already downloaded, install now. 0 or more: a download in progress to follow. -1: start a new download. */
    fun reuse(ctx: Context, dm: DownloadManager, code: Int, f: java.io.File): Long {
        val id = prefs(ctx).getLong("id_$code", -1L)
        if (id < 0L) return -1L
        return when (status(dm, id)) {
            DownloadManager.STATUS_SUCCESSFUL -> if (f.exists() && f.length() > 1_000_000L) -2L else -1L
            DownloadManager.STATUS_RUNNING, DownloadManager.STATUS_PENDING -> id
            DownloadManager.STATUS_PAUSED -> { try { dm.remove(id) } catch (e: Exception) { }; -1L }
            else -> -1L
        }
    }
}
