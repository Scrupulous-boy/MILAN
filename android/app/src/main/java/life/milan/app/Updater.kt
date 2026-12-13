package life.milan.app

import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Environment
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File

data class AppUpdate(val code: Int, val name: String, val url: String)

object Updater {
    private val http = OkHttpClient()
    private const val LATEST = "https://api.github.com/repos/Scrupulous-boy/MILAN/releases/latest"

    suspend fun check(): AppUpdate? = withContext(Dispatchers.IO) {
        try {
            val req = Request.Builder().url(LATEST).header("Accept", "application/vnd.github+json").build()
            http.newCall(req).execute().use { r ->
                if (!r.isSuccessful) return@withContext null
                val o = JSONObject(r.body?.string() ?: return@withContext null)
                val assets = o.optJSONArray("assets") ?: return@withContext null
                for (i in 0 until assets.length()) {
                    val a = assets.getJSONObject(i)
                    val m = Regex("^MILAN-(\\d+)\\.apk$").find(a.optString("name")) ?: continue
                    val code = m.groupValues[1].toInt()
                    if (code > BuildConfig.VERSION_CODE) return@withContext AppUpdate(code, o.optString("name"), a.optString("browser_download_url"))
                }
                null
            }
        } catch (e: Exception) { null }
    }

    fun download(ctx: Context, u: AppUpdate, onDone: (Boolean) -> Unit) {
        val dir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: ctx.filesDir
        val f = File(dir, "MILAN-${u.code}.apk")
        if (f.exists()) f.delete()
        val dm = ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val id = dm.enqueue(
            DownloadManager.Request(Uri.parse(u.url)).setTitle("MILAN update").setDescription(u.name)
                .setDestinationUri(Uri.fromFile(f)).setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
        )
        val rec = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                if (i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L) != id) return
                try { c.unregisterReceiver(this) } catch (e: Exception) { }
                val ok = f.exists() && f.length() > 100_000
                onDone(ok)
                if (ok) install(c, f)
            }
        }
        ContextCompat.registerReceiver(ctx, rec, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED)
    }

    fun install(c: Context, f: File) {
        val uri = FileProvider.getUriForFile(c, c.packageName + ".files", f)
        val i = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        c.startActivity(i)
    }
}
