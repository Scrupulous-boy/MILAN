package life.milan.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.PhotoCamera
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

/* Bumping ver changes every avatar URL, so a new DP shows everywhere at once. */
object DpNav { val ver = mutableIntStateOf((System.currentTimeMillis() / 86_400_000L).toInt()) }

fun dpJpeg(ctx: Context, uri: Uri): ByteArray {
    val src: Bitmap = if (Build.VERSION.SDK_INT >= 28) {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(ctx.contentResolver, uri)) { d, info, _ ->
            val m = maxOf(info.size.width, info.size.height); if (m > 1600) d.setTargetSampleSize(m / 1080)
            d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
    } else {
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o) }
        var s = 1; while (maxOf(o.outWidth, o.outHeight) / (s * 2) >= 1080) s *= 2
        ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = s }) } ?: error("Could not read the photo")
    }
    val side = minOf(src.width, src.height)
    val sq = Bitmap.createBitmap(src, (src.width - side) / 2, (src.height - side) / 2, side, side)
    val out = Bitmap.createScaledBitmap(sq, 640, 640, true)
    var q = 90; var bytes: ByteArray
    do { val bo = ByteArrayOutputStream(); out.compress(Bitmap.CompressFormat.JPEG, q, bo); bytes = bo.toByteArray(); q -= 10 } while (bytes.size > 850_000 && q > 30)
    return bytes
}

@Composable
fun DpAvatar(did: String?, name: String, size: Dp) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null && !busy) scope.launch {
            busy = true
            val ok = withContext(Dispatchers.IO) { runCatching { Api.uploadAvatar(dpJpeg(ctx, uri)) }.getOrDefault(false) }
            busy = false
            if (ok) DpNav.ver.intValue++
            Toast.makeText(ctx, if (ok) "Profile photo updated" else "Could not upload the photo. Please try again.", Toast.LENGTH_SHORT).show()
        }
    }
    val inf = rememberInfiniteTransition(label = "dp")
    val pulse by inf.animateFloat(1f, 1.1f, infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "p")
    val b = (size * 0.36f).coerceAtLeast(22.dp)
    Box(Modifier.size(size)) {
        Avatar(did, name, size)
        Box(
            Modifier.align(Alignment.BottomEnd).offset(x = 4.dp, y = 4.dp).size(b).graphicsLayer { val s = if (busy) 1f else pulse; scaleX = s; scaleY = s }
                .clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan)))
                .border(2.dp, Color(0xFF0B0E1E), CircleShape)
                .clickable(enabled = !busy) { pick.launch("image/*") },
            contentAlignment = Alignment.Center
        ) {
            if (busy) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(b * 0.55f))
            else MIcon(Icons.Rounded.PhotoCamera, "Change profile photo", Modifier.size(b * 0.56f), Color.White)
        }
    }
}
