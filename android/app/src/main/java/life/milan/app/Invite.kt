package life.milan.app

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun InviteCard() {
    val ctx = LocalContext.current
    var link by remember { mutableStateOf("") }
    var invited by remember { mutableStateOf(0) }
    LaunchedEffect(Unit) { try { val o = Api.inviteMe(); link = o.optString("link"); invited = o.optInt("invited") } catch (e: Exception) { } }
    if (link.isEmpty()) return
    val share = {
        val text = "Join me on MILAN Life, a social network with no ads where your posts stay yours: " + link
        try { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Invite friends")) } catch (e: Exception) { }
    }
    Row(
        Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 10.dp).clip(RoundedCornerShape(16.dp))
            .background(Brush.linearGradient(listOf(Color(0x337C3AED), Color(0x2206B6D4)))).border(1.dp, Color(0x33A78BFA), RoundedCornerShape(16.dp))
            .clickable { share() }.padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f)) {
            Text("Invite friends to MILAN Life", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text(if (invited > 0) invited.toString() + (if (invited == 1) " friend joined with your link" else " friends joined with your link") else "Share your link. Friends who join are counted here.", color = Color(0xFFA5B4FC), fontSize = 12.sp)
        }
        Box(Modifier.padding(start = 10.dp).clip(RoundedCornerShape(12.dp)).background(Brush.horizontalGradient(listOf(Color(0xFF7C3AED), Color(0xFF06B6D4)))).clickable { share() }.padding(horizontal = 14.dp, vertical = 8.dp)) {
            Text("Invite", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        }
    }
}
