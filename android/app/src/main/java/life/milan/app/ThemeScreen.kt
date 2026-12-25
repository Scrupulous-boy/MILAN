package life.milan.app

import androidx.compose.ui.graphics.toArgb
import android.content.Context
import android.content.Intent
import android.view.Window
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.view.WindowCompat

/* MILAN-THEMES: one theme engine for the whole app. Every hard-coded colour goes through MT.c(), which keeps it exactly as
   designed in MILAN Night and maps it by role in other themes: dark surfaces to the theme's background and cards, white text
   and white overlays to the theme's text colour, MILAN purple to the theme's accent, and signal colours stay as they are.
   The choice is stored on the phone, and the app restarts once so every screen picks up the new look together. */
class MilanThemeDef(val id: Int, val name: String, val light: Boolean, val bg: Color, val card: Color, val fg: Color, val accent: Color)

object ThemeNav { val open = mutableStateOf(false) }

object MT {
    val all = listOf(
        MilanThemeDef(0, "MILAN Night", false, Color(0xFF090B14), Color(0xFF1A1D2E), Color.White, Color(0xFF7C3AED)),
        MilanThemeDef(1, "AMOLED Black", false, Color(0xFF000000), Color(0xFF121214), Color.White, Color(0xFF8B5CF6)),
        MilanThemeDef(2, "Midnight Blue", false, Color(0xFF070D1F), Color(0xFF15203D), Color.White, Color(0xFF3B82F6)),
        MilanThemeDef(3, "Ocean", false, Color(0xFF04141A), Color(0xFF0F2A33), Color.White, Color(0xFF06B6D4)),
        MilanThemeDef(4, "Emerald", false, Color(0xFF05130D), Color(0xFF10291D), Color.White, Color(0xFF10B981)),
        MilanThemeDef(5, "Royal Gold", false, Color(0xFF0E0C07), Color(0xFF221D10), Color(0xFFFFF8E7), Color(0xFFD4A017)),
        MilanThemeDef(6, "Crimson Rose", false, Color(0xFF14070C), Color(0xFF2B111B), Color.White, Color(0xFFF43F5E)),
        MilanThemeDef(7, "Graphite", false, Color(0xFF161719), Color(0xFF26282C), Color.White, Color(0xFF60A5FA)),
        MilanThemeDef(8, "Slate Grey", false, Color(0xFF1E293B), Color(0xFF2D3A50), Color.White, Color(0xFF38BDF8)),
        MilanThemeDef(9, "Pure White", true, Color(0xFFFFFFFF), Color(0xFFF1F3F6), Color(0xFF0F172A), Color(0xFF7C3AED)),
        MilanThemeDef(10, "Pearl", true, Color(0xFFF8FAFC), Color(0xFFE6EBF2), Color(0xFF0F172A), Color(0xFF2563EB)),
        MilanThemeDef(11, "Light Grey", true, Color(0xFFECEEF1), Color(0xFFD9DCE1), Color(0xFF111827), Color(0xFF4F46E5)),
        MilanThemeDef(12, "Ivory", true, Color(0xFFFBF7EF), Color(0xFFEFE6D3), Color(0xFF1F1A12), Color(0xFFB45309)),
        MilanThemeDef(13, "Mint", true, Color(0xFFF1FBF6), Color(0xFFD8F0E4), Color(0xFF0B2B1F), Color(0xFF059669)),
        MilanThemeDef(14, "Lavender", true, Color(0xFFF7F4FF), Color(0xFFE7DFFF), Color(0xFF1E1537), Color(0xFF7C3AED))
    )
    @Volatile private var t: MilanThemeDef? = null
    private val cache = java.util.concurrent.ConcurrentHashMap<Long, Color>()
    private fun app(): Context? = try { Class.forName("android.app.ActivityThread").getMethod("currentApplication").invoke(null) as? Context } catch (e: Throwable) { null }
    val cur: MilanThemeDef get() {
        t?.let { return it }
        val c = app() ?: return all[0]
        val id = c.getSharedPreferences("milan_theme", Context.MODE_PRIVATE).getInt("id", 0)
        return (all.firstOrNull { it.id == id } ?: all[0]).also { t = it }
    }
    val fg: Color get() = cur.fg
    fun c(v: Long): Color { val th = cur; if (th.id == 0) return Color(v); return cache.getOrPut(v) { map(v, th) } }
    private fun hsl(r: Float, g: Float, b: Float): FloatArray {
        val mx = maxOf(r, g, b); val mn = minOf(r, g, b); val l = (mx + mn) / 2f; val d = mx - mn
        val s = if (d == 0f) 0f else (d / (1f - kotlin.math.abs(2f * l - 1f))).coerceIn(0f, 1f)
        var h = when { d == 0f -> 0f; mx == r -> 60f * (((g - b) / d) % 6f); mx == g -> 60f * ((b - r) / d + 2f); else -> 60f * ((r - g) / d + 4f) }
        if (h < 0f) h += 360f
        return floatArrayOf(h.coerceIn(0f, 359.9f), s, l.coerceIn(0f, 1f))
    }
    private fun map(v: Long, th: MilanThemeDef): Color {
        val a = ((v shr 24) and 0xFF).toInt() / 255f
        val r = ((v shr 16) and 0xFF).toInt() / 255f; val g = ((v shr 8) and 0xFF).toInt() / 255f; val b = (v and 0xFF).toInt() / 255f
        if (r == 0f && g == 0f && b == 0f) return Color(v)
        val x = hsl(r, g, b); val h = x[0]; val s = x[1]; val l = x[2]
        val out = when {
            s < 0.18f || l < 0.16f -> if (l <= 0.12f) lerp(th.bg, th.card, l / 0.12f) else lerp(th.card, th.fg, ((l - 0.12f) / 0.88f).coerceIn(0f, 1f))
            h in 225f..295f -> { val ac = hsl(th.accent.red, th.accent.green, th.accent.blue); Color.hsl(ac[0], ac[1], if (th.light) (0.62f - 0.35f * (l - 0.4f)).coerceIn(0.28f, 0.6f) else l) }
            th.light && l > 0.68f -> Color.hsl(h, s, 0.40f)
            else -> Color(r, g, b)
        }
        return out.copy(alpha = a)
    }
    fun bars(w: Window) { try { val c = cur.bg.toArgb(); w.statusBarColor = c; w.navigationBarColor = c; WindowCompat.getInsetsController(w, w.decorView).apply { isAppearanceLightStatusBars = cur.light; isAppearanceLightNavigationBars = cur.light } } catch (e: Throwable) { } }
    fun use(ctx: Context, id: Int) {
        ctx.getSharedPreferences("milan_theme", Context.MODE_PRIVATE).edit().putInt("id", id).commit()
        val comp = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.component ?: return
        ctx.startActivity(Intent.makeRestartActivityTask(comp)); Runtime.getRuntime().exit(0)
    }
}

@Composable
fun ThemesHost() {
    if (!ThemeNav.open.value) return
    val ctx = LocalContext.current
    val th = MT.cur
    Dialog(onDismissRequest = { ThemeNav.open.value = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().background(th.bg).systemBarsPadding().padding(horizontal = 16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                IconButton(onClick = { ThemeNav.open.value = false }) { Icon(Icons.Filled.Close, "Close", tint = th.fg) }
                Text("Themes", color = th.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Text("Pick a look for the whole app. MILAN restarts for a second to apply it.", color = th.fg.copy(alpha = 0.6f), fontSize = 13.sp, modifier = Modifier.padding(bottom = 12.dp))
            LazyVerticalGrid(columns = GridCells.Fixed(3), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
                items(MT.all, key = { it.id }) { t ->
                    val sel = t.id == th.id
                    Column(Modifier.clip(RoundedCornerShape(16.dp)).background(t.bg).border(if (sel) 2.dp else 1.dp, if (sel) t.accent else th.fg.copy(alpha = 0.15f), RoundedCornerShape(16.dp)).clickable(enabled = !sel) { MT.use(ctx, t.id) }.padding(10.dp)) {
                        Box(Modifier.fillMaxWidth().height(14.dp).clip(RoundedCornerShape(5.dp)).background(t.card))
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(18.dp).clip(CircleShape).background(t.accent)); Spacer(Modifier.width(6.dp))
                            Box(Modifier.weight(1f).height(8.dp).clip(RoundedCornerShape(4.dp)).background(t.fg.copy(alpha = 0.7f)))
                        }
                        Spacer(Modifier.height(6.dp))
                        Box(Modifier.fillMaxWidth(0.7f).height(8.dp).clip(RoundedCornerShape(4.dp)).background(t.fg.copy(alpha = 0.3f)))
                        Spacer(Modifier.height(10.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(t.name, color = t.fg, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.weight(1f))
                            if (sel) Icon(Icons.Filled.Check, null, tint = t.accent, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }
    }
}
