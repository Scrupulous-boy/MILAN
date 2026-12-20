package life.milan.app

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

/* MILAN-PROFILE-MINI-TOOLS: small premium round icons for the profile creator tools */
private val MINI_ACCENTS = listOf(Color(0xFFA78BFA), Color(0xFFF472B6), Color(0xFFFBBF24), Color(0xFF22D3EE), Color(0xFF34D399), Color(0xFFFF4D6D))
private val MINI_SHORT = mapOf("Smart Caption" to "Caption", "Style Filter" to "Filter", "Best Time" to "Best time")

@Composable
fun ProMiniTool(label: String, icon: ImageVector, index: Int, modifier: Modifier, onClick: () -> Unit) {
    val accent = MINI_ACCENTS[index % MINI_ACCENTS.size]
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.88f else 1f, spring(dampingRatio = 0.5f, stiffness = 600f), label = "mt")
    val a = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(60L * index); a.animateTo(1f, spring(dampingRatio = 0.7f, stiffness = 260f)) }
    Column(modifier.graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationY = (1f - a.value) * 24f }, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.size(46.dp).graphicsLayer { scaleX = sc; scaleY = sc }.clip(CircleShape)
                .background(Brush.linearGradient(listOf(accent.copy(alpha = 0.22f), Color(0x14FFFFFF))))
                .border(1.dp, Brush.linearGradient(listOf(accent.copy(alpha = 0.85f), accent.copy(alpha = 0.15f))), CircleShape)
                .clickable(interactionSource = src, indication = null) { onClick() },
            contentAlignment = Alignment.Center
        ) { MIcon(icon, contentDescription = label, tint = accent, modifier = Modifier.size(20.dp)) }
        Text(MINI_SHORT[label] ?: label, color = Color(0xB3FFFFFF), fontSize = 10.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
    }
}
