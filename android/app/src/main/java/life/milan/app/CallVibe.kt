package life.milan.app

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Build
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/* MILAN-CALL-VIBE: the vibration motor rings with incoming calls (follows the phone's ringer mode: off in silent),
   stops with the ringtone, and gives one firm haptic when a call is answered or connects. SlideUpBtn answers or
   declines only when the button is pulled up past 70% of its track, so a call is never picked up by accident. */
object CallVibe {
    private var v: Vibrator? = null
    private var last = 0L
    private fun vib(c: Context): Vibrator? = try {
        if (Build.VERSION.SDK_INT >= 31) (c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        else c.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    } catch (e: Throwable) { null }
    fun start(c: Context?) {
        val ctx = c?.applicationContext ?: return
        try {
            val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            if (am.ringerMode == AudioManager.RINGER_MODE_SILENT) return
            val x = vib(ctx) ?: return
            if (!x.hasVibrator()) return
            stop(); v = x
            val p = longArrayOf(0, 700, 500, 700, 1400)
            when {
                Build.VERSION.SDK_INT >= 33 -> x.vibrate(VibrationEffect.createWaveform(p, 0), VibrationAttributes.createForUsage(VibrationAttributes.USAGE_RINGTONE))
                Build.VERSION.SDK_INT >= 26 -> x.vibrate(VibrationEffect.createWaveform(p, 0), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build())
                else -> x.vibrate(p, 0)
            }
        } catch (e: Throwable) { }
    }
    fun stop() { try { v?.cancel() } catch (e: Throwable) { }; v = null }
    fun tick(c: Context?) {
        val ctx = c?.applicationContext ?: return
        val now = SystemClock.elapsedRealtime(); if (now - last < 1500) return; last = now
        try {
            val x = vib(ctx) ?: return
            if (!x.hasVibrator()) return
            when {
                Build.VERSION.SDK_INT >= 29 -> x.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK))
                Build.VERSION.SDK_INT >= 26 -> x.vibrate(VibrationEffect.createOneShot(60, VibrationEffect.DEFAULT_AMPLITUDE))
                else -> x.vibrate(60)
            }
        } catch (e: Throwable) { }
    }
}

@Composable
fun SlideUpBtn(icon: ImageVector, color: Color, label: String, onDone: () -> Unit) {
    val maxPx = with(LocalDensity.current) { 86.dp.toPx() }
    val off = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    var done by remember { mutableStateOf(false) }
    val inf = rememberInfiniteTransition(label = "slide")
    val bob by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1200, easing = LinearEasing), RepeatMode.Restart), label = "bob")
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.height(150.dp).width(84.dp), contentAlignment = Alignment.BottomCenter) {
            Box(Modifier.fillMaxHeight().width(64.dp).clip(RoundedCornerShape(32.dp)).background(Color(0x1FFFFFFF)))
            Column(Modifier.align(Alignment.TopCenter).padding(top = 10.dp).graphicsLayer { alpha = (1f - off.value / maxPx).coerceIn(0f, 1f) }, horizontalAlignment = Alignment.CenterHorizontally) {
                for (i in 0..2) {
                    val a = 0.2f + 0.8f * (1f - ((bob + (2 - i) / 3f) % 1f))
                    Icon(Icons.Rounded.KeyboardArrowUp, null, tint = Color.White.copy(alpha = a), modifier = Modifier.size(22.dp))
                }
            }
            Box(Modifier.offset { IntOffset(0, -off.value.roundToInt()) }.size(64.dp).clip(CircleShape).background(color)
                .semantics { contentDescription = "Slide up to " + label.lowercase(); onClick(label) { if (!done) { done = true; onDone() }; true } }
                .draggable(orientation = Orientation.Vertical,
                    state = rememberDraggableState { d -> if (!done) scope.launch { off.snapTo((off.value - d).coerceIn(0f, maxPx)) } },
                    onDragStopped = {
                        if (!done) {
                            if (off.value > maxPx * 0.7f) { done = true; off.animateTo(maxPx, tween(120)); onDone() }
                            else off.animateTo(0f, spring(dampingRatio = 0.55f))
                        }
                    }), contentAlignment = Alignment.Center) {
                Icon(icon, label, tint = Color.White, modifier = Modifier.size(30.dp))
            }
        }
        Spacer(Modifier.height(8.dp))
        Text("Slide up to " + label.lowercase(), color = Color.White.copy(alpha = 0.85f), fontSize = 12.sp)
    }
}
