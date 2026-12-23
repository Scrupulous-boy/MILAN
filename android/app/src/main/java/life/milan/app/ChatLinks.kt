package life.milan.app

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.LinkInteractionListener
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.sp

/* MILAN-CHAT-LINKS: links in chat are blue, underlined and open in Chameleon inside MILAN */

private val CHAT_URL = Regex("""(?i)\b(?:https?://|www\.)[^\s<>"]+""")

fun chatLinkUrl(raw: String): String = if (raw.startsWith("http", ignoreCase = true)) raw else "https://$raw"

@Composable
fun ChatLinkText(text: String, mine: Boolean) {
    val linkColor = if (mine) Color(0xFFBFE9FF) else Color(0xFF7DD3FC)
    val s = remember(text, mine) {
        buildAnnotatedString {
            var last = 0
            for (m in CHAT_URL.findAll(text)) {
                var end = m.range.last + 1
                while (end > m.range.first && text[end - 1] in ".,!?;:)]}'\"") end--
                if (end <= m.range.first + 4) continue
                append(text.substring(last, m.range.first))
                val shown = text.substring(m.range.first, end)
                val url = chatLinkUrl(shown)
                withLink(LinkAnnotation.Url(url, styles = TextLinkStyles(SpanStyle(color = linkColor, textDecoration = TextDecoration.Underline)),
                    linkInteractionListener = LinkInteractionListener { ChameleonNav.openUrl(url) })) { append(shown) }
                last = end
            }
            append(text.substring(last))
        }
    }
    Text(s, color = Color.White, fontSize = 15.5.sp, lineHeight = 21.sp, fontWeight = FontWeight.Medium)
}
