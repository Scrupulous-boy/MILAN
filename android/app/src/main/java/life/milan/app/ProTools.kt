package life.milan.app

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun ProTool(label: String, icon: ImageVector, index: Int, modifier: Modifier, onClick: () -> Unit) {
    val appear = remember { Animatable(0f) }
    LaunchedEffect(Unit) { delay(80L + index * 70L); appear.animateTo(1f, spring(dampingRatio = 0.55f, stiffness = 260f)) }
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.92f else 1f, spring(dampingRatio = 0.45f, stiffness = 500f), label = "ps")
    val inf = rememberInfiniteTransition(label = "pt")
    val rot by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(5000 + index * 400, easing = LinearEasing)), label = "r")
    val glow by inf.animateFloat(0.2f, 0.6f, infiniteRepeatable(tween(1800 + index * 150, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "g")
    Column(
        modifier.graphicsLayer { val a = appear.value; alpha = a.coerceIn(0f, 1f); translationY = (1f - a) * 30.dp.toPx(); val s = (0.8f + 0.2f * a) * sc; scaleX = s; scaleY = s }
            .clip(RoundedCornerShape(18.dp)).background(Brush.verticalGradient(listOf(Color(0x1F7C3AED), Color(0x0F06B6D4))))
            .border(1.dp, Color(0x2EFFFFFF), RoundedCornerShape(18.dp)).clickable(interactionSource = src, indication = null) { onClick() }.padding(vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(Modifier.size(50.dp).drawBehind {
            val r = size.minDimension / 2f
            drawCircle(Brush.radialGradient(listOf(Purple.copy(alpha = glow), Color.Transparent), center = Offset(r, r), radius = r * 1.3f), radius = r * 1.3f)
            rotate(rot) { drawCircle(Brush.sweepGradient(listOf(Purple, Cyan, Color(0x0006B6D4), Purple)), radius = r - 1.dp.toPx(), style = Stroke(2.dp.toPx())) }
        }, contentAlignment = Alignment.Center) {
            Box(Modifier.size(40.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))), contentAlignment = Alignment.Center) {
                MIcon(icon, contentDescription = label, tint = Color.White, modifier = Modifier.size(20.dp))
            }
        }
        Text(label, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.padding(top = 8.dp))
    }
}
