package life.milan.app

import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.rounded.ArrowDropDown

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Translate
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

object ToolNav {
    val sheet = mutableStateOf("")
    fun launch(label: String): Boolean = if (label == "Smart Caption" || label == "Translate" || label == "Style Filter" || label == "Best Time" || label == "Audience") { sheet.value = label; true } else if (label == "YouTube") { SongPick.sheet.value = "attach"; true } else false
}

private val AI_LANGS = listOf("English", "Hindi", "Bengali", "Marathi", "Telugu", "Tamil", "Gujarati", "Urdu", "Kannada", "Odia", "Malayalam", "Punjabi", "Assamese", "Maithili", "Sanskrit", "Nepali", "Sindhi", "Konkani", "Dogri", "Kashmiri", "Manipuri", "Bodo", "Santali", "Bhojpuri", "Sinhala", "Spanish", "French", "German", "Italian", "Portuguese", "Russian", "Arabic", "Chinese Simplified", "Chinese Traditional", "Japanese", "Korean", "Turkish", "Persian", "Indonesian", "Malay", "Thai", "Vietnamese", "Filipino", "Dutch", "Polish", "Ukrainian", "Romanian", "Greek", "Czech", "Swedish", "Hungarian", "Hebrew", "Danish", "Finnish", "Norwegian", "Slovak", "Bulgarian", "Croatian", "Serbian", "Lithuanian", "Latvian", "Estonian", "Slovenian", "Irish", "Welsh", "Icelandic", "Albanian", "Macedonian", "Bosnian", "Catalan", "Basque", "Galician", "Afrikaans", "Swahili", "Amharic", "Somali", "Yoruba", "Igbo", "Hausa", "Zulu", "Xhosa", "Burmese", "Khmer", "Lao", "Mongolian", "Kazakh", "Uzbek", "Azerbaijani", "Georgian", "Armenian", "Pashto", "Kurdish", "Tajik", "Kyrgyz", "Turkmen", "Tibetan", "Maori", "Samoan", "Hawaiian", "Haitian Creole", "Malagasy", "Esperanto", "Latin", "Luxembourgish", "Maltese", "Javanese", "Sundanese", "Cebuano", "Belarusian", "Tatar", "Uyghur", "Yiddish", "Scots Gaelic", "Frisian", "Corsican", "Shona", "Sesotho", "Chichewa", "Kinyarwanda", "Oromo", "Tigrinya", "Wolof", "Fula", "Lingala", "Quechua", "Guarani", "Aymara")

@Composable
private fun AiChip(label: String, icon: ImageVector, busy: Boolean, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.92f else 1f, spring(dampingRatio = 0.45f, stiffness = 500f), label = "c")
    val inf = rememberInfiniteTransition(label = "ai")
    val sh by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "s")
    Row(
        Modifier.graphicsLayer { scaleX = sc; scaleY = sc }.clip(RoundedCornerShape(50))
            .background(Brush.horizontalGradient(listOf(Color(0x337C3AED), Color(0x2606B6D4)))).border(1.dp, Color(0x55A78BFA), RoundedCornerShape(50))
            .drawWithContent { drawContent(); if (busy) { val x = sh * size.width * 2f - size.width * 0.5f; drawRect(Brush.linearGradient(listOf(Color.Transparent, Color(0x55FFFFFF), Color.Transparent), start = Offset(x - 60f, 0f), end = Offset(x + 60f, size.height))) } }
            .clickable(interactionSource = src, indication = null) { if (!busy) onClick() }.padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        MIcon(icon, contentDescription = null, tint = Color(0xFFE9D5FF), modifier = Modifier.size(16.dp))
        Text(if (busy) "Thinking..." else label, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 6.dp))
    }
}

@Composable
private fun IdeaCard(text: String, i: Int, action: String, onClick: () -> Unit) {
    val a = remember(text) { Animatable(0f) }
    LaunchedEffect(text) { delay(i * 90L); a.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 260f)) }
    Row(
        Modifier.padding(top = 8.dp).fillMaxWidth().graphicsLayer { alpha = a.value.coerceIn(0f, 1f); translationY = (1f - a.value) * 24.dp.toPx() }
            .clip(RoundedCornerShape(14.dp)).background(Color(0x14FFFFFF)).border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(14.dp)).clickable { onClick() }.padding(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text, color = Color.White, fontSize = 14.sp, modifier = Modifier.weight(1f))
        Text(action, color = Cyan, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 10.dp))
    }
}

@Composable
private fun LangRow(selected: String, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(selected.isEmpty()) }
    var q by remember { mutableStateOf("") }
    Row(
        Modifier.padding(top = 8.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color(0x14FFFFFF)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(12.dp))
            .clickable { open = true }.padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(if (selected.isEmpty()) "Choose a language" else selected, color = Color.White, fontSize = 14.sp, modifier = Modifier.weight(1f))
        MIcon(Icons.Rounded.ArrowDropDown, contentDescription = null, tint = Color.White)
    }
    if (open) Dialog(onDismissRequest = { open = false }) {
        Column(Modifier.fillMaxWidth().fillMaxHeight(0.75f).clip(RoundedCornerShape(20.dp)).background(Color(0xFF161B3D)).padding(14.dp)) {
            Text("Translate to", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
            OutlinedTextField(q, { q = it.take(30) }, placeholder = { Text("Search 127 languages") }, singleLine = true, modifier = Modifier.fillMaxWidth().padding(top = 10.dp),
                colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = Purple, unfocusedBorderColor = Color(0x33FFFFFF), cursorColor = Cyan))
            val list = AI_LANGS.filter { it.contains(q.trim(), ignoreCase = true) }
            LazyColumn(Modifier.weight(1f).padding(top = 8.dp)) {
                items(list) { l ->
                    Text(l, color = if (l == selected) Cyan else Color.White, fontSize = 15.sp, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable { open = false; q = ""; onPick(l) }.padding(horizontal = 12.dp, vertical = 11.dp))
                }
            }
        }
    }
}

@Composable
fun AiCaptionBar(text: String, onText: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf("") }
    var ideas by remember { mutableStateOf<List<String>>(emptyList()) }
    var langs by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    Column(Modifier.fillMaxWidth().padding(top = 10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AiChip("Smart Caption", Icons.Outlined.AutoAwesome, busy == "cap") {
                if (text.isBlank()) err = "Type a few words about your post first."
                else { busy = "cap"; err = ""; langs = false; scope.launch { try { ideas = Api.aiCaptions(text) } catch (e: Exception) { err = niceErr(e, "MILAN AI is busy. Try again.") }; busy = "" } }
            }
            AiChip("Translate", Icons.Outlined.Translate, busy == "tr") { if (text.isBlank()) err = "Write a caption to translate first." else { err = ""; ideas = emptyList(); langs = !langs } }
        }
        AnimatedVisibility(visible = langs, enter = expandVertically() + fadeIn(), exit = shrinkVertically() + fadeOut()) {
            LangRow("") { l -> busy = "tr"; langs = false; scope.launch { try { val t = Api.aiTranslate(text, l); if (t.isNotBlank()) onText(t) } catch (e: Exception) { err = niceErr(e, "MILAN AI is busy. Try again.") }; busy = "" } }
        }
        if (err.isNotEmpty()) Text(err, color = Color(0xFFF87171), fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
        ideas.forEachIndexed { i, c -> IdeaCard(c, i, "Use") { onText(c); ideas = emptyList() } }
    }
}

@Composable
fun AiToolSheet() {
    val label = ToolNav.sheet.value
    if (label.isEmpty()) return
    if (label == "Style Filter") { FilterSheet { ToolNav.sheet.value = "" }; return }
    if (label == "Best Time" || label == "Audience") { InsightSheet(label) { ToolNav.sheet.value = "" }; return }
    val tr = label == "Translate"
    val scope = rememberCoroutineScope()
    val clip = LocalClipboardManager.current
    var input by remember(label) { mutableStateOf("") }
    var lang by remember(label) { mutableStateOf("English") }
    var out by remember(label) { mutableStateOf<List<String>>(emptyList()) }
    var busy by remember(label) { mutableStateOf(false) }
    var note by remember(label) { mutableStateOf("") }
    var copied by remember(label) { mutableStateOf(false) }
    val a = remember(label) { Animatable(0f) }
    LaunchedEffect(label) { a.animateTo(1f, spring(dampingRatio = 0.78f, stiffness = 260f)) }
    fun go() {
        if (input.isBlank() || busy) return
        busy = true; note = ""; copied = false; out = emptyList()
        scope.launch {
            try { out = if (tr) listOf(Api.aiTranslate(input, lang)).filter { it.isNotBlank() } else Api.aiCaptions(input) }
            catch (e: Exception) { note = niceErr(e, "MILAN AI is busy. Try again.") }
            busy = false
        }
    }
    Dialog(onDismissRequest = { ToolNav.sheet.value = "" }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(Color(0x99000000)), contentAlignment = Alignment.BottomCenter) {
            Column(
                Modifier.fillMaxWidth().graphicsLayer { translationY = (1f - a.value) * 500.dp.toPx() }
                    .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(Brush.verticalGradient(listOf(Color(0xFF161B3D), Bg)))
                    .navigationBarsPadding().imePadding().padding(20.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(40.dp).clip(CircleShape).background(Brush.linearGradient(listOf(Purple, Cyan))), contentAlignment = Alignment.Center) {
                        MIcon(if (tr) Icons.Outlined.Translate else Icons.Outlined.AutoAwesome, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
                    }
                    Column(Modifier.padding(start = 12.dp)) {
                        Text(label, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                        Text(if (tr) "Translate any text with MILAN AI" else "Tell MILAN AI what your post is about", color = Muted, fontSize = 12.sp)
                    }
                }
                OutlinedTextField(
                    input, { input = it.take(1000) }, placeholder = { Text(if (tr) "Paste or type your caption" else "e.g. sunrise at Ganga ghat with friends") },
                    minLines = 2, maxLines = 5, modifier = Modifier.fillMaxWidth().padding(top = 14.dp),
                    colors = OutlinedTextFieldDefaults.colors(focusedTextColor = Color.White, unfocusedTextColor = Color.White, focusedBorderColor = Purple, unfocusedBorderColor = Color(0x33FFFFFF), cursorColor = Cyan)
                )
                if (tr) LangRow(lang) { lang = it }
                Box(Modifier.padding(top = 14.dp).fillMaxWidth().height(50.dp).clip(RoundedCornerShape(14.dp)).background(Brush.horizontalGradient(listOf(Purple, Color(0xFF6366F1), Cyan))).clickable { go() }, contentAlignment = Alignment.Center) {
                    if (busy) CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    else Text(if (tr) "Translate to $lang" else "Write captions", color = Color.White, fontWeight = FontWeight.Bold)
                }
                if (note.isNotEmpty()) Text(note, color = Color(0xFFF87171), fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                out.forEachIndexed { i, c -> IdeaCard(c, i, "Copy") { clip.setText(AnnotatedString(c)); copied = true } }
                if (copied) Text("Copied. Paste it in your post.", color = Cyan, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
                Text("Powered by Fortloom, MILAN's own AI. Your text stays on MILAN.", color = Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 12.dp))
            }
        }
    }
}
