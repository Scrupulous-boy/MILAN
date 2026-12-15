package life.milan.app

import android.content.Context
import coil.ImageLoader
import coil.disk.DiskCache
import coil.memory.MemoryCache

/* MILAN-DP-INSTANT: avatars kept on the phone so they show at once; own name and DID remembered for the first frame */
object AvatarImages {
    @Volatile private var l: ImageLoader? = null
    fun loader(ctx: Context): ImageLoader = l ?: synchronized(this) {
        l ?: ImageLoader.Builder(ctx.applicationContext)
            .respectCacheHeaders(false)
            .memoryCache { MemoryCache.Builder(ctx.applicationContext).maxSizePercent(0.05).build() }
            .diskCache { DiskCache.Builder().directory(ctx.applicationContext.cacheDir.resolve("milan_avatars")).maxSizeBytes(60L * 1024 * 1024).build() }
            .build().also { l = it }
    }
}

object MeCache {
    private fun sp(ctx: Context) = ctx.getSharedPreferences("milan_me", Context.MODE_PRIVATE)
    fun read(ctx: Context): Pair<String, String> {
        val p = sp(ctx)
        if (p.getInt("tok", 0) != Api.token.hashCode() || Api.token.isEmpty()) return "" to ""
        return (p.getString("did", "") ?: "") to (p.getString("name", "") ?: "")
    }
    fun save(ctx: Context, did: String?, name: String?) {
        if (did.isNullOrEmpty()) return
        sp(ctx).edit().putString("did", did).putString("name", name ?: "").putInt("tok", Api.token.hashCode()).apply()
    }
}
