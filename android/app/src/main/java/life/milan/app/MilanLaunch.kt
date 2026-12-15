package life.milan.app

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* MILAN-LAUNCH: round logo, grey glow waves spread out, then the app opens (once per app start) */
object LaunchNav { var shown = false }

@Composable
fun MilanLaunchOverlay() {
    if (LaunchNav.shown) return
    var done by remember { mutableStateOf(false) }
    val wave = remember { Animatable(0f) }
    val fade = remember { Animatable(1f) }
    val logo = remember { Animatable(1f) }
    LaunchedEffect(Unit) {
        launch { wave.animateTo(1f, tween(1000, easing = FastOutSlowInEasing)) }
        delay(850)
        launch { logo.animateTo(0.86f, tween(320)) }
        fade.animateTo(0f, tween(320))
        LaunchNav.shown = true; done = true
    }
    if (done) return
    Box(
        Modifier.fillMaxSize().graphicsLayer { alpha = fade.value }.background(Color(0xFF090B14)).pointerInput(Unit) {},
        contentAlignment = Alignment.Center
    ) {
        for (i in 0..1) {
            val p = ((wave.value - i * 0.25f) / 0.75f).coerceIn(0f, 1f)
            Box(
                Modifier.size(150.dp).graphicsLayer { val s = 1f + p * 1.6f; scaleX = s; scaleY = s; alpha = (1f - p) * 0.6f }
                    .background(Brush.radialGradient(listOf(Color(0x66B0B4C0), Color(0x00B0B4C0))), CircleShape)
            )
        }
        Image(
            painterResource(R.drawable.milan_logo), contentDescription = "MILAN",
            modifier = Modifier.size(150.dp).graphicsLayer { scaleX = logo.value; scaleY = logo.value }
                .shadow(18.dp, CircleShape, ambientColor = Color(0x80A0A4B0), spotColor = Color(0x80A0A4B0)).clip(CircleShape)
        )
    }
}
