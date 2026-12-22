package life.milan.app

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.random.Random

/* MILAN-GAMES: MILAN Games in the drawer. Chess for now: full rules, play against MILAN (Easy, Medium, Hard)
   or two players on one phone. Everything runs on the phone: no server, no internet, no outside AI. */
object GamesNav { val open = mutableStateOf(false) }

private class ChessPos(val b: IntArray, val side: Int, val castle: Int, val ep: Int, val quiet: Int)
private data class ChessMove(val from: Int, val to: Int, val promo: Int = 0)

private val KN = arrayOf(intArrayOf(1, 2), intArrayOf(2, 1), intArrayOf(2, -1), intArrayOf(1, -2), intArrayOf(-1, -2), intArrayOf(-2, -1), intArrayOf(-2, 1), intArrayOf(-1, 2))
private val ORTHO = arrayOf(intArrayOf(1, 0), intArrayOf(-1, 0), intArrayOf(0, 1), intArrayOf(0, -1))
private val DIAG = arrayOf(intArrayOf(1, 1), intArrayOf(1, -1), intArrayOf(-1, 1), intArrayOf(-1, -1))
private val VAL = intArrayOf(0, 100, 320, 330, 500, 900, 0)
private val GLYPH = arrayOf("", "\u265F\uFE0E", "\u265E\uFE0E", "\u265D\uFE0E", "\u265C\uFE0E", "\u265B\uFE0E", "\u265A\uFE0E")
private const val MATE = 100000

private fun sgn(x: Int) = if (x > 0) 1 else if (x < 0) -1 else 0

private fun chStart(): ChessPos {
    val b = IntArray(64)
    val back = intArrayOf(4, 2, 3, 5, 6, 3, 2, 4)
    for (f in 0..7) { b[f] = back[f]; b[8 + f] = 1; b[48 + f] = -1; b[56 + f] = -back[f] }
    return ChessPos(b, 1, 15, -1, 0)
}

private fun chAttacked(b: IntArray, sq: Int, by: Int): Boolean {
    val r = sq / 8; val f = sq % 8
    val pr = r - by
    if (pr in 0..7) { if (f > 0 && b[pr * 8 + f - 1] == by) return true; if (f < 7 && b[pr * 8 + f + 1] == by) return true }
    for (d in KN) { val rr = r + d[0]; val ff = f + d[1]; if (rr in 0..7 && ff in 0..7 && b[rr * 8 + ff] == 2 * by) return true }
    for (dr in -1..1) for (df in -1..1) { if (dr == 0 && df == 0) continue; val rr = r + dr; val ff = f + df; if (rr in 0..7 && ff in 0..7 && b[rr * 8 + ff] == 6 * by) return true }
    for (d in ORTHO) { var rr = r + d[0]; var ff = f + d[1]; while (rr in 0..7 && ff in 0..7) { val p = b[rr * 8 + ff]; if (p != 0) { if (p == 4 * by || p == 5 * by) return true; break }; rr += d[0]; ff += d[1] } }
    for (d in DIAG) { var rr = r + d[0]; var ff = f + d[1]; while (rr in 0..7 && ff in 0..7) { val p = b[rr * 8 + ff]; if (p != 0) { if (p == 3 * by || p == 5 * by) return true; break }; rr += d[0]; ff += d[1] } }
    return false
}

private fun chKing(b: IntArray, s: Int): Int { for (i in 0 until 64) if (b[i] == 6 * s) return i; return -1 }
private fun chInCheck(p: ChessPos): Boolean { val k = chKing(p.b, p.side); return k >= 0 && chAttacked(p.b, k, -p.side) }

private fun chPawn(out: MutableList<ChessMove>, from: Int, to: Int, promo: Boolean) {
    if (promo) for (x in intArrayOf(5, 4, 3, 2)) out.add(ChessMove(from, to, x)) else out.add(ChessMove(from, to))
}

private fun chSlide(b: IntArray, s: Int, sq: Int, dirs: Array<IntArray>, out: MutableList<ChessMove>) {
    val r = sq / 8; val f = sq % 8
    for (d in dirs) {
        var rr = r + d[0]; var ff = f + d[1]
        while (rr in 0..7 && ff in 0..7) {
            val t = b[rr * 8 + ff]
            if (t == 0) out.add(ChessMove(sq, rr * 8 + ff)) else { if (sgn(t) == -s) out.add(ChessMove(sq, rr * 8 + ff)); break }
            rr += d[0]; ff += d[1]
        }
    }
}

private fun chPseudo(p: ChessPos, out: MutableList<ChessMove>) {
    val b = p.b; val s = p.side
    for (sq in 0 until 64) {
        val pc = b[sq]
        if (pc == 0 || sgn(pc) != s) continue
        val r = sq / 8; val f = sq % 8
        when (abs(pc)) {
            1 -> {
                val r1 = r + s
                if (r1 in 0..7) {
                    val last = r1 == (if (s == 1) 7 else 0)
                    val one = r1 * 8 + f
                    if (b[one] == 0) {
                        chPawn(out, sq, one, last)
                        if (r == (if (s == 1) 1 else 6)) { val two = (r + 2 * s) * 8 + f; if (b[two] == 0) out.add(ChessMove(sq, two)) }
                    }
                    for (df in intArrayOf(-1, 1)) {
                        val ff = f + df
                        if (ff !in 0..7) continue
                        val to = r1 * 8 + ff
                        if (b[to] != 0 && sgn(b[to]) == -s) chPawn(out, sq, to, last)
                        else if (to == p.ep && b[to] == 0) out.add(ChessMove(sq, to))
                    }
                }
            }
            2 -> for (d in KN) { val rr = r + d[0]; val ff = f + d[1]; if (rr in 0..7 && ff in 0..7) { val t = b[rr * 8 + ff]; if (t == 0 || sgn(t) == -s) out.add(ChessMove(sq, rr * 8 + ff)) } }
            3 -> chSlide(b, s, sq, DIAG, out)
            4 -> chSlide(b, s, sq, ORTHO, out)
            5 -> { chSlide(b, s, sq, DIAG, out); chSlide(b, s, sq, ORTHO, out) }
            6 -> {
                for (dr in -1..1) for (df in -1..1) {
                    if (dr == 0 && df == 0) continue
                    val rr = r + dr; val ff = f + df
                    if (rr in 0..7 && ff in 0..7) { val t = b[rr * 8 + ff]; if (t == 0 || sgn(t) == -s) out.add(ChessMove(sq, rr * 8 + ff)) }
                }
                val home = if (s == 1) 4 else 60
                if (sq == home && !chAttacked(b, home, -s)) {
                    val kBit = if (s == 1) 1 else 4
                    val qBit = if (s == 1) 2 else 8
                    if ((p.castle and kBit) != 0 && b[home + 1] == 0 && b[home + 2] == 0 && b[home + 3] == 4 * s && !chAttacked(b, home + 1, -s) && !chAttacked(b, home + 2, -s)) out.add(ChessMove(home, home + 2))
                    if ((p.castle and qBit) != 0 && b[home - 1] == 0 && b[home - 2] == 0 && b[home - 3] == 0 && b[home - 4] == 4 * s && !chAttacked(b, home - 1, -s) && !chAttacked(b, home - 2, -s)) out.add(ChessMove(home, home - 2))
                }
            }
        }
    }
}

private fun chMake(p: ChessPos, m: ChessMove): ChessPos {
    val b = p.b.copyOf()
    val s = p.side
    val pc = b[m.from]
    val t = abs(pc)
    var cap = b[m.to] != 0
    if (t == 1 && m.to == p.ep && b[m.to] == 0) { b[m.to - 8 * s] = 0; cap = true }
    b[m.to] = if (m.promo != 0) m.promo * s else pc
    b[m.from] = 0
    if (t == 6 && abs(m.to - m.from) == 2) {
        if (m.to > m.from) { b[m.from + 1] = b[m.from + 3]; b[m.from + 3] = 0 } else { b[m.from - 1] = b[m.from - 4]; b[m.from - 4] = 0 }
    }
    var cr = p.castle
    if (t == 6) cr = cr and (if (s == 1) 3 else 12).inv()
    for (x in intArrayOf(m.from, m.to)) when (x) { 0 -> cr = cr and 2.inv(); 7 -> cr = cr and 1.inv(); 56 -> cr = cr and 8.inv(); 63 -> cr = cr and 4.inv() }
    val ep = if (t == 1 && abs(m.to - m.from) == 16) (m.from + m.to) / 2 else -1
    return ChessPos(b, -s, cr, ep, if (t == 1 || cap) 0 else p.quiet + 1)
}

private fun chOk(p: ChessPos, m: ChessMove): Boolean { val n = chMake(p, m); val k = chKing(n.b, p.side); return k >= 0 && !chAttacked(n.b, k, -p.side) }

private fun chLegal(p: ChessPos): List<ChessMove> { val ps = ArrayList<ChessMove>(48); chPseudo(p, ps); return ps.filter { chOk(p, it) } }

/* 0 playing, 1 checkmate, 2 stalemate, 3 draw */
private fun chStatus(p: ChessPos, legal: List<ChessMove>): Int {
    if (legal.isEmpty()) return if (chInCheck(p)) 1 else 2
    if (p.quiet >= 100) return 3
    val others = p.b.filter { it != 0 && abs(it) != 6 }
    if (others.isEmpty() || (others.size == 1 && abs(others[0]) in 2..3)) return 3
    return 0
}

private fun chEval(p: ChessPos): Int {
    var sc = 0
    for (sq in 0 until 64) {
        val pc = p.b[sq]
        if (pc == 0) continue
        val t = abs(pc); val s = sgn(pc); val r = sq / 8; val f = sq % 8
        val rel = if (s == 1) r else 7 - r
        val center = (7 - abs(2 * f - 7)) + (7 - abs(2 * r - 7))
        var v = VAL[t]
        v += when (t) { 1 -> rel * 6 + (if (f in 2..5) 4 else 0); 2, 3 -> center * 3; 5 -> center; 6 -> if (rel == 0 && (f <= 2 || f >= 6)) 15 else 0; else -> 0 }
        sc += s * v
    }
    return sc * p.side
}

private fun chOrder(p: ChessPos, ms: List<ChessMove>): List<ChessMove> = ms.sortedByDescending { m ->
    val v = p.b[m.to]
    (if (v != 0) 10 * VAL[abs(v)] - VAL[abs(p.b[m.from])] else 0) + (if (m.promo != 0) 800 else 0)
}

private fun chQuiet(p: ChessPos, alpha0: Int, beta: Int, qd: Int): Int {
    val stand = chEval(p)
    if (qd == 0 || stand >= beta) return stand
    var alpha = maxOf(alpha0, stand)
    val ps = ArrayList<ChessMove>(48); chPseudo(p, ps)
    val caps = ps.filter { (p.b[it.to] != 0 || it.promo != 0) && chOk(p, it) }
    for (m in chOrder(p, caps)) {
        val v = -chQuiet(chMake(p, m), -beta, -alpha, qd - 1)
        if (v > alpha) alpha = v
        if (alpha >= beta) break
    }
    return alpha
}

private fun chSearch(p: ChessPos, depth: Int, alpha0: Int, beta: Int, q: Boolean): Int {
    val ms = chLegal(p)
    if (ms.isEmpty()) return if (chInCheck(p)) -MATE - depth else 0
    if (depth == 0) return if (q) chQuiet(p, alpha0, beta, 4) else chEval(p)
    var alpha = alpha0
    for (m in chOrder(p, ms)) {
        val v = -chSearch(chMake(p, m), depth - 1, -beta, -alpha, q)
        if (v > alpha) alpha = v
        if (alpha >= beta) break
    }
    return alpha
}

private fun chBest(p: ChessPos, level: Int): ChessMove? {
    val ms = chLegal(p)
    if (ms.isEmpty()) return null
    if (level == 1 && Random.nextInt(100) < 25) return ms[Random.nextInt(ms.size)]
    val depth = when (level) { 1 -> 1; 2 -> 2; else -> 3 }
    val scored = chOrder(p, ms).map { m -> m to -chSearch(chMake(p, m), depth - 1, -MATE * 2, MATE * 2, level >= 2) }
    val best = scored.maxOf { it.second }
    val slack = when (level) { 1 -> 120; 2 -> 25; else -> 0 }
    val pool = scored.filter { it.second >= best - slack }
    return pool[Random.nextInt(pool.size)].first
}

/* MILAN-CHESS-SOUND: a short wooden "tak" on every move and a deeper one on captures, made on the phone (no audio file) */
private object ChessSound {
    private var move: android.media.AudioTrack? = null
    private var cap: android.media.AudioTrack? = null
    var on = true
    private fun make(freq: Double, ms: Int, gain: Double, noise: Double): android.media.AudioTrack? = try {
        val rate = 44100
        val n = rate * ms / 1000
        val pcm = ShortArray(n)
        val rnd = java.util.Random(7)
        for (i in 0 until n) {
            val s = i.toDouble() / rate
            val body = (Math.sin(2 * Math.PI * freq * s) * 0.6 + Math.sin(2 * Math.PI * freq * 2.3 * s) * 0.25) * Math.exp(-s * 90.0)
            val click = (rnd.nextDouble() * 2 - 1) * noise * Math.exp(-s * 400.0)
            pcm[i] = ((body + click) * gain * 32767).coerceIn(-32767.0, 32767.0).toInt().toShort()
        }
        val at = android.media.AudioTrack.Builder()
            .setAudioAttributes(android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_GAME).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            .setAudioFormat(android.media.AudioFormat.Builder().setEncoding(android.media.AudioFormat.ENCODING_PCM_16BIT).setSampleRate(rate).setChannelMask(android.media.AudioFormat.CHANNEL_OUT_MONO).build())
            .setTransferMode(android.media.AudioTrack.MODE_STATIC).setBufferSizeInBytes(n * 2).build()
        at.write(pcm, 0, n)
        at
    } catch (e: Exception) { null }
    fun play(capture: Boolean) {
        if (!on) return
        try {
            val tr = if (capture) (cap ?: make(520.0, 90, 0.9, 0.5).also { cap = it }) else (move ?: make(780.0, 60, 0.7, 0.35).also { move = it })
            if (tr == null) return
            try { tr.stop() } catch (e: Exception) { }
            tr.reloadStaticData()
            tr.play()
        } catch (e: Exception) { }
    }
}

@Composable
fun MilanGamesScreen(onClose: () -> Unit) {
    var game by remember { mutableStateOf(false) }
    var vsAi by remember { mutableStateOf(true) }
    var level by remember { mutableIntStateOf(2) }
    BackHandler { if (game) game = false else onClose() }
    Box(Modifier.fillMaxSize().milanBg().pointerInput(Unit) {}) {
        if (game) ChessGame(vsAi, level) { game = false }
        else GamesHome(vsAi, level, { vsAi = it }, { level = it }, onClose) { game = true }
    }
}

@Composable
private fun GChip(label: String, on: Boolean, onClick: () -> Unit) {
    Text(label, color = Color.White, fontSize = 13.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal,
        modifier = Modifier.clip(RoundedCornerShape(20.dp)).background(if (on) Color(0xFF7C3AED) else Color(0x1AFFFFFF)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(20.dp)).clickable { onClick() }.padding(horizontal = 14.dp, vertical = 8.dp))
}

@Composable
private fun GButton(label: String, modifier: Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    Box(modifier.height(46.dp).clip(RoundedCornerShape(14.dp)).background(if (enabled) Color(0x2EFFFFFF) else Color(0x12FFFFFF)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(14.dp)).clickable(enabled = enabled) { onClick() }, contentAlignment = Alignment.Center) {
        Text(label, color = if (enabled) Color.White else Color(0x66FFFFFF), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun GamesHome(vsAi: Boolean, level: Int, onMode: (Boolean) -> Unit, onLevel: (Int) -> Unit, onClose: () -> Unit, onStart: () -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Text("MILAN Games", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        }
        Column(Modifier.padding(16.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brush.linearGradient(listOf(Color(0xF2271B57), Color(0xF2141033)))).border(1.dp, Color(0x55A78BFA), RoundedCornerShape(22.dp)).padding(18.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(GLYPH[2], color = Color.White, fontSize = 44.sp)
                Column(Modifier.padding(start = 12.dp)) {
                    Text("Chess", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Full rules. Plays on your phone, no internet needed.", color = Color(0xAAFFFFFF), fontSize = 12.sp)
                }
            }
            Text("Mode", color = Color(0xFFC4B5FD), fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 16.dp, bottom = 6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GChip("Play vs MILAN", vsAi) { onMode(true) }
                GChip("2 Players", !vsAi) { onMode(false) }
            }
            if (vsAi) {
                Text("Level", color = Color(0xFFC4B5FD), fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 14.dp, bottom = 6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GChip("Easy", level == 1) { onLevel(1) }
                    GChip("Medium", level == 2) { onLevel(2) }
                    GChip("Hard", level == 3) { onLevel(3) }
                }
            }
            Box(Modifier.padding(top = 18.dp).fillMaxWidth().height(50.dp).clip(RoundedCornerShape(14.dp)).background(Brush.horizontalGradient(listOf(Color(0xFF7C3AED), Color(0xFF06B6D4)))).clickable { onStart() }, contentAlignment = Alignment.Center) {
                Text("Start game", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun ChessGame(vsAi: Boolean, level: Int, onBack: () -> Unit) {
    var pos by remember { mutableStateOf(chStart()) }
    val hist = remember { mutableStateListOf<ChessPos>() }
    var sel by remember { mutableIntStateOf(-1) }
    var last by remember { mutableStateOf<ChessMove?>(null) }
    var thinking by remember { mutableStateOf(false) }
    var promo by remember { mutableStateOf<ChessMove?>(null) }
    val legal = remember(pos) { chLegal(pos) }
    val st = remember(pos, legal) { chStatus(pos, legal) }
    val check = remember(pos) { chInCheck(pos) }
    var sound by remember { mutableStateOf(ChessSound.on) }
    fun play(m: ChessMove) { ChessSound.play(pos.b[m.to] != 0 || (abs(pos.b[m.from]) == 1 && m.to == pos.ep)); hist.add(pos); last = m; sel = -1; promo = null; pos = chMake(pos, m) }
    LaunchedEffect(pos) {
        if (vsAi && pos.side == -1 && st == 0) {
            val here = pos
            thinking = true
            try {
                val m = withContext(Dispatchers.Default) { chBest(here, level) }
                delay(250)
                thinking = false
                if (m != null && pos === here) play(m)
            } finally { thinking = false }
        }
    }
    fun tap(sq: Int) {
        if (st != 0 || thinking || promo != null) return
        if (vsAi && pos.side != 1) return
        if (sel >= 0) {
            val ms = legal.filter { it.from == sel && it.to == sq }
            if (ms.isNotEmpty()) { if (ms[0].promo != 0) promo = ChessMove(sel, sq) else play(ms[0]); return }
        }
        val pc = pos.b[sq]
        sel = if (pc != 0 && sgn(pc) == pos.side && legal.any { it.from == sq }) sq else -1
    }
    fun undo() {
        if (thinking || hist.isEmpty()) return
        val back = if (vsAi && pos.side == 1 && hist.size >= 2) 2 else 1
        var p = pos
        repeat(back) { p = hist.removeAt(hist.lastIndex) }
        pos = p; last = null; sel = -1; promo = null
    }
    val msg = when (st) {
        1 -> if (vsAi) (if (pos.side == -1) "Checkmate. You win!" else "Checkmate. MILAN wins.") else "Checkmate. " + (if (pos.side == 1) "Black" else "White") + " wins."
        2 -> "Stalemate. It is a draw."
        3 -> "Draw."
        else -> if (thinking) "MILAN is thinking..." else if (vsAi) (if (check) "Check! Your move." else "Your move.") else (if (check) "Check! " else "") + (if (pos.side == 1) "White" else "Black") + " to move."
    }
    val targets = if (sel >= 0) legal.filter { it.from == sel }.map { it.to }.toSet() else emptySet()
    val kingHit = if (check) chKing(pos.b, pos.side) else -1
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White) }
            Text("Chess", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            Text(if (sound) "Sound on" else "Sound off", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(end = 8.dp).clip(RoundedCornerShape(12.dp)).background(if (sound) Color(0x337C3AED) else Color(0x1AFFFFFF)).border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(12.dp)).clickable { sound = !sound; ChessSound.on = sound }.padding(horizontal = 10.dp, vertical = 5.dp))
            Text(if (vsAi) "vs MILAN, " + (when (level) { 1 -> "Easy"; 2 -> "Medium"; else -> "Hard" }) else "2 Players", color = Color(0xFFC4B5FD), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(end = 12.dp))
        }
        Text(msg, color = if (st != 0) Color(0xFFF5D0A9) else if (check) Color(0xFFFF8FA3) else Color.White, fontSize = if (st != 0) 18.sp else 15.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 18.dp, vertical = 6.dp))
        BoxWithConstraints(Modifier.padding(horizontal = 12.dp).fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(14.dp)).border(1.dp, Color(0x66A78BFA), RoundedCornerShape(14.dp))) {
            val cell = maxWidth / 8
            Column(Modifier.fillMaxSize()) {
                for (row in 7 downTo 0) Row(Modifier.weight(1f).fillMaxWidth()) {
                    for (f in 0..7) {
                        val sq = row * 8 + f
                        val light = (row + f) % 2 == 1
                        val lm = last?.let { it.from == sq || it.to == sq } == true
                        val over = when { sq == sel -> Color(0x8822D3EE); sq == kingHit -> Color(0xAAEF4444); lm -> Color(0x5522D3EE); else -> Color.Transparent }
                        Box(Modifier.weight(1f).fillMaxHeight().background(if (light) Color(0xFFC9BDF0) else Color(0xFF6E5BB8)).background(over).clickable { tap(sq) }, contentAlignment = Alignment.Center) {
                            val pc = pos.b[sq]
                            if (pc != 0) Text(GLYPH[abs(pc)], fontSize = (cell.value * 0.74f).sp, color = if (pc > 0) Color.White else Color(0xFF14102B),
                                style = TextStyle(shadow = Shadow(if (pc > 0) Color(0xCC000000) else Color(0x88FFFFFF), Offset(0f, 2f), 4f)))
                            if (sq in targets) Box(Modifier.fillMaxSize(if (pc != 0) 0.9f else 0.28f).clip(CircleShape).then(if (pc != 0) Modifier.border(3.dp, Color(0xCC22D3EE), CircleShape) else Modifier.background(Color(0xAA22D3EE))))
                            if (f == 0) Text("" + (row + 1), color = if (light) Color(0xFF6E5BB8) else Color(0xFFC9BDF0), fontSize = 9.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.TopStart).padding(2.dp))
                            if (row == 0) Text("" + ('a' + f), color = if (light) Color(0xFF6E5BB8) else Color(0xFFC9BDF0), fontSize = 9.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.BottomEnd).padding(2.dp))
                        }
                    }
                }
            }
        }
        promo?.let { pm ->
            Row(Modifier.padding(start = 12.dp, end = 12.dp, top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0x33FFFFFF)).padding(8.dp), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
                Text("Promote to", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                for (x in intArrayOf(5, 4, 3, 2)) Text(GLYPH[x], fontSize = 32.sp, color = if (pos.side == 1) Color.White else Color(0xFF14102B),
                    modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(Color(0xFF6E5BB8)).clickable { play(ChessMove(pm.from, pm.to, x)) }.padding(horizontal = 8.dp))
            }
        }
        Row(Modifier.padding(16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            GButton("Undo", Modifier.weight(1f), enabled = hist.isNotEmpty() && !thinking) { undo() }
            GButton("New game", Modifier.weight(1f)) { pos = chStart(); hist.clear(); last = null; sel = -1; promo = null }
        }
    }
}
