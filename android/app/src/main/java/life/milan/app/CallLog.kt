package life.milan.app

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/* MILAN-CALL-LOG: call entries inside the chat - missed, declined, or ended with how long it lasted */

data class CallInfo(val outcome: String, val video: Boolean, val secs: Int)

private val CALL_RE = Regex("^\\[milan-call:(missed|declined|ended):(voice|video):(\\d{1,6})\\]$")

fun callOf(t: String): CallInfo? = CALL_RE.find(t.trim())?.let { CallInfo(it.groupValues[1], it.groupValues[2] == "video", it.groupValues[3].toIntOrNull() ?: 0) }

private fun callDur(s: Int): String = if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s % 3600 / 60, s % 60) else "%d:%02d".format(s / 60, s % 60)

fun callLabel(c: CallInfo, mine: Boolean): String {
    val k = if (c.video) "video call" else "voice call"
    val big = if (c.video) "Video call" else "Voice call"
    return when (c.outcome) {
        "ended" -> "$big \u00b7 " + callDur(c.secs)
        "declined" -> if (mine) "$big declined" else "You declined a $k"
        else -> if (mine) "$big \u00b7 No answer" else "Missed $k"
    }
}

@Composable
fun CallLogRow(c: CallInfo, mine: Boolean) {
    val missed = c.outcome != "ended" && !mine
    val tint = if (missed) Color(0xFFFCA5A5) else Color.White
    Row(Modifier.padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(34.dp).clip(CircleShape).background(if (missed) Color(0x33F87171) else Color(0x26FFFFFF)), contentAlignment = Alignment.Center) {
            MIcon(if (c.video) Icons.Rounded.Videocam else Icons.Rounded.Call, contentDescription = "Call", tint = tint, modifier = Modifier.size(18.dp))
        }
        Spacer(Modifier.width(10.dp))
        Column {
            Text(callLabel(c, mine), color = tint, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text(if (mine) "Outgoing" else "Incoming", color = Color(0xB3FFFFFF), fontSize = 11.sp)
        }
    }
}
