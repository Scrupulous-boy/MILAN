package life.milan.app

import android.content.Context
import android.net.Uri
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.CacheWriter
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.isActive
import kotlinx.coroutines.job
import kotlinx.coroutines.launch
import java.io.File

/* MILAN-REEL-CACHE: 400 MB on-phone video cache, next 2 reels preloaded, fast-start buffering */
@androidx.annotation.OptIn(markerClass = [UnstableApi::class])
object ReelCache {
    @Volatile private var cache: SimpleCache? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var job: Job? = null

    @Synchronized
    private fun get(ctx: Context): SimpleCache {
        cache?.let { return it }
        val app = ctx.applicationContext
        val c = SimpleCache(File(app.cacheDir, "reel-cache"), LeastRecentlyUsedCacheEvictor(400L * 1024 * 1024), StandaloneDatabaseProvider(app))
        cache = c
        return c
    }

    private fun http(): DefaultHttpDataSource.Factory =
        DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(10000).setReadTimeoutMs(15000)

    private fun dataFactory(ctx: Context): CacheDataSource.Factory =
        CacheDataSource.Factory().setCache(get(ctx))
            .setUpstreamDataSourceFactory(DefaultDataSource.Factory(ctx.applicationContext, http()))
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)

    fun sourceFactory(ctx: Context): DefaultMediaSourceFactory = DefaultMediaSourceFactory(dataFactory(ctx))

    fun loadControl(): DefaultLoadControl =
        DefaultLoadControl.Builder().setBufferDurationsMs(8000, 40000, 700, 1500).setPrioritizeTimeOverSizeThresholds(true).build()

    fun preload(ctx: Context, reels: List<Post>, page: Int) {
        job?.cancel()
        val next = (page + 1..page + 2).mapNotNull { reels.getOrNull(it) }
            .filter { it.ytId.isEmpty() && !it.mime.startsWith("image/") }.map { Api.mediaUrl(it) }.filter { it.startsWith("http") }
        if (next.isEmpty()) return
        val app = ctx.applicationContext
        job = scope.launch {
            for (u in next) {
                if (!isActive) break
                try {
                    val w = CacheWriter(dataFactory(app).createDataSource(), DataSpec(Uri.parse(u)), null, null)
                    val h = coroutineContext.job.invokeOnCompletion { if (it != null) w.cancel() }
                    try { w.cache() } finally { h.dispose() }
                } catch (e: Exception) { }
            }
        }
    }
}
