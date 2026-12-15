package life.milan.app

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/* MILAN-ICONS: MILAN's own premium line icons - reels clapper, paper-plane messages, round comment bubble */
object MilanIcons {
    private fun reels(w: Float): ImageVector = ImageVector.Builder("MilanReels", 24.dp, 24.dp, 24f, 24f).apply {
        path(fill = null, stroke = SolidColor(Color.Black), strokeLineWidth = w, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) {
            moveTo(8f, 3f); lineTo(16f, 3f); arcTo(5f, 5f, 0f, false, true, 21f, 8f); lineTo(21f, 16f); arcTo(5f, 5f, 0f, false, true, 16f, 21f)
            lineTo(8f, 21f); arcTo(5f, 5f, 0f, false, true, 3f, 16f); lineTo(3f, 8f); arcTo(5f, 5f, 0f, false, true, 8f, 3f); close()
            moveTo(3.4f, 8.5f); lineTo(20.6f, 8.5f)
            moveTo(9.4f, 3.3f); lineTo(11.9f, 8.3f)
            moveTo(15f, 3.3f); lineTo(17.5f, 8.3f)
        }
        path(fill = SolidColor(Color.Black), stroke = SolidColor(Color.Black), strokeLineWidth = 1.2f, strokeLineJoin = StrokeJoin.Round) {
            moveTo(10.3f, 11.7f); lineTo(15.3f, 14.75f); lineTo(10.3f, 17.8f); close()
        }
    }.build()

    private fun plane(w: Float): ImageVector = ImageVector.Builder("MilanPlane", 24.dp, 24.dp, 24f, 24f).apply {
        path(fill = null, stroke = SolidColor(Color.Black), strokeLineWidth = w, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) {
            moveTo(21.5f, 2.5f); lineTo(2.8f, 9.3f); lineTo(10.5f, 13.5f); lineTo(14.7f, 21.2f); close()
            moveTo(21.5f, 2.5f); lineTo(10.5f, 13.5f)
        }
    }.build()

    val Reels: ImageVector by lazy { reels(1.8f) }
    val ReelsBold: ImageVector by lazy { reels(2.4f) }
    val Chat: ImageVector by lazy { plane(1.8f) }
    val ChatBold: ImageVector by lazy { plane(2.4f) }
    val Comment: ImageVector by lazy {
        ImageVector.Builder("MilanComment", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = null, stroke = SolidColor(Color.Black), strokeLineWidth = 1.8f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) {
                moveTo(19.93f, 15.44f); arcTo(8.9f, 8.9f, 0f, true, false, 16.04f, 19.33f); lineTo(21.3f, 20.7f); close()
            }
        }.build()
    }
}
