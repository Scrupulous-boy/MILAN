package life.milan.app

import android.widget.Toast
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

/* MILAN-VANISH: vanish mode button; seen messages disappear */

@Composable
fun VanishToggle(on: Boolean, onChange: (Boolean) -> Unit) {
    val ctx = LocalContext.current
    val spin by animateFloatAsState(if (on) 180f else 0f, spring(dampingRatio = 0.6f, stiffness = 300f), label = "vanish")
    val bg by animateColorAsState(if (on) Color(0xFF7C3AED) else Color(0x1FFFFFFF), tween(400), label = "vanishBg")
    Box(Modifier.padding(end = 8.dp).size(38.dp).clip(CircleShape).background(bg).clickable {
        onChange(!on)
        Toast.makeText(ctx, if (!on) "Vanish mode on. Seen messages disappear." else "Vanish mode off", Toast.LENGTH_SHORT).show()
    }, contentAlignment = Alignment.Center) {
        MIcon(if (on) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, contentDescription = "Vanish mode", tint = Color.White, modifier = Modifier.size(20.dp).graphicsLayer { rotationY = spin })
    }
}
