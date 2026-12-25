package life.milan.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.ShoppingBag
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/* MILAN-SHOP: MILAN Shopping. Every listing is a record in its seller's own DWN; the shop is an index across DWNs.
   Buying starts as a chat with the seller; MILAN does not take payments for listings yet. */
object ShopNav { val open = mutableStateOf(false) }

class ShopItem(val id: String, val seller: String, val sellerName: String, val title: String, val price: Long, val mrp: Long,
               val category: String, val description: String, val stock: Int, val city: String, val photos: Int, val status: String)

private val SHOP_CATS = listOf("Fashion", "Electronics", "Home", "Beauty", "Books", "Food", "Handmade", "Sports", "Kids", "Other")
private fun shopItem(o: JSONObject) = ShopItem(o.optString("id"), o.optString("seller"), o.optString("sellerName"), o.optString("title"), o.optLong("price"),
    o.optLong("mrp"), o.optString("category"), o.optString("description"), o.optInt("stock"), o.optString("city"), o.optInt("photos"), o.optString("status"))
private val ONDC_IMG = java.util.concurrent.ConcurrentHashMap<String, List<String>>()
private fun shopPhotoUrl(id: String, n: Int) = ONDC_IMG[id]?.getOrNull(n) ?: ("https://milanlife.in/api/shop/photo/" + id + "/" + n)
/* MILAN-ONDC: products from sellers on ONDC, the open commerce network of India, shown next to MILAN sellers. */
private suspend fun ondcItems(q: String, cat: String): List<ShopItem> = try {
    val a = Api.shopOndc(q, cat)
    (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { o ->
        val im = o.optJSONArray("images")
        if (im != null) { ONDC_IMG[o.optString("id")] = (0 until im.length()).map { im.optString(it) } }
        shopItem(o)
    }
} catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: Exception) { emptyList() }
private fun rupees(v: Long): String = "\u20B9" + java.text.NumberFormat.getIntegerInstance(java.util.Locale("en", "IN")).format(v)
private fun offOf(p: ShopItem): Int = if (p.mrp > p.price && p.mrp > 0) ((p.mrp - p.price) * 100 / p.mrp).toInt() else 0

private fun shopJpeg(ctx: Context, uri: Uri): ByteArray? {
    return try {
        val cr = ctx.contentResolver
        val b = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, b) }
        var s = 1
        while (maxOf(b.outWidth, b.outHeight) / (s * 2) >= 1280) s *= 2
        val bmp = cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = s }) } ?: return null
        val rot = try { cr.openInputStream(uri)?.use { when (ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) { 6 -> 90f; 3 -> 180f; 8 -> 270f; else -> 0f } } ?: 0f } catch (e: Exception) { 0f }
        val k = minOf(1f, 1280f / maxOf(bmp.width, bmp.height))
        val out = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, Matrix().apply { postScale(k, k); postRotate(rot) }, true)
        val bo = ByteArrayOutputStream(); out.compress(Bitmap.CompressFormat.JPEG, 82, bo); bo.toByteArray()
    } catch (e: Exception) { null }
}

@Composable
private fun shopFieldColors() = OutlinedTextFieldDefaults.colors(focusedTextColor = MT.fg, unfocusedTextColor = MT.fg, focusedBorderColor = Purple,
    unfocusedBorderColor = MT.c(0x33FFFFFF), cursorColor = Purple, focusedLabelColor = Purple, unfocusedLabelColor = Muted)

@Composable
private fun ShopChip(label: String, on: Boolean, onClick: () -> Unit) {
    Box(Modifier.clip(RoundedCornerShape(20.dp)).background(if (on) Purple else MT.c(0x14FFFFFF)).border(1.dp, if (on) Purple else MT.c(0x22FFFFFF), RoundedCornerShape(20.dp))
        .clickable { onClick() }.padding(horizontal = 14.dp, vertical = 8.dp)) {
        Text(label, color = if (on) Color.White else MT.fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun ShopField(label: String, value: String, number: Boolean = false, lines: Int = 1, onChange: (String) -> Unit) {
    OutlinedTextField(value = value, onValueChange = onChange, label = { Text(label) }, singleLine = lines == 1, minLines = lines,
        keyboardOptions = KeyboardOptions(keyboardType = if (number) KeyboardType.Number else KeyboardType.Text), shape = RoundedCornerShape(14.dp),
        colors = shopFieldColors(), modifier = Modifier.fillMaxWidth().padding(top = 10.dp))
}

@Composable
private fun ShopCard(p: ShopItem, mine: Boolean, onClick: () -> Unit) {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val sc by animateFloatAsState(if (pressed) 0.96f else 1f, spring(dampingRatio = 0.55f, stiffness = 500f), label = "card")
    val off = offOf(p)
    Column(Modifier.fillMaxWidth().graphicsLayer { scaleX = sc; scaleY = sc }.clip(RoundedCornerShape(18.dp)).background(MT.c(0x12FFFFFF))
        .border(1.dp, MT.c(0x1AFFFFFF), RoundedCornerShape(18.dp)).clickable(interactionSource = src, indication = null) { onClick() }) {
        Box(Modifier.fillMaxWidth().aspectRatio(1f).background(MT.c(0x10FFFFFF))) {
            if (p.photos > 0) AsyncImage(model = shopPhotoUrl(p.id, 0), contentDescription = p.title, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
            else Icon(Icons.Rounded.ShoppingBag, contentDescription = null, tint = Muted, modifier = Modifier.align(Alignment.Center).size(40.dp))
            if (off > 0) Text("$off% off", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(8.dp).clip(RoundedCornerShape(8.dp)).background(MT.c(0xFFFF5C9A)).padding(horizontal = 7.dp, vertical = 3.dp))
            if (p.stock <= 0 || (mine && p.status != "live")) Text(if (p.stock <= 0) "Out of stock" else "Paused", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier.align(Alignment.BottomStart).padding(8.dp).clip(RoundedCornerShape(8.dp)).background(Color.Black.copy(alpha = 0.6f)).padding(horizontal = 7.dp, vertical = 3.dp))
        }
        Column(Modifier.padding(10.dp)) {
            Text(p.title, color = MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Row(verticalAlignment = Alignment.Bottom, modifier = Modifier.padding(top = 4.dp)) {
                Text(rupees(p.price), color = MT.fg, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold)
                if (off > 0) Text(rupees(p.mrp), color = Muted, fontSize = 12.sp, textDecoration = TextDecoration.LineThrough, modifier = Modifier.padding(start = 6.dp))
            }
            Text(listOf(p.sellerName, p.city).filter { it.isNotEmpty() }.joinToString(" \u00b7 "), color = Muted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun ShopEmpty(mine: Boolean, onSell: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(Icons.Rounded.ShoppingBag, contentDescription = null, tint = Purple, modifier = Modifier.size(48.dp))
        Text(if (mine) "Your shop is empty" else "No products here yet", color = MT.fg, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 12.dp))
        Text(if (mine) "Add your first product. It is saved in your own DWN." else "Be the first to sell on MILAN Shopping.", color = Muted, fontSize = 13.sp,
            textAlign = TextAlign.Center, modifier = Modifier.padding(top = 4.dp, bottom = 16.dp))
        ProfileButton("Sell a product", Modifier.width(200.dp), primary = true) { onSell() }
    }
}

@Composable
private fun ShopProduct(p: ShopItem, isMine: Boolean, onClose: () -> Unit, onEdit: () -> Unit, onDelete: () -> Unit) {
    val ctx = LocalContext.current
    var confirm by remember { mutableStateOf(false) }
    val off = offOf(p)
    Box(Modifier.fillMaxSize().milanBg().clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { }) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
            val n = maxOf(1, p.photos)
            val ps = rememberPagerState(pageCount = { n })
            Box(Modifier.fillMaxWidth().aspectRatio(1f).background(MT.c(0x10FFFFFF))) {
                if (p.photos > 0) HorizontalPager(state = ps, modifier = Modifier.fillMaxSize()) { i ->
                    AsyncImage(model = shopPhotoUrl(p.id, i), contentDescription = p.title, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                }
                if (n > 1) Row(Modifier.align(Alignment.BottomCenter).padding(12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    repeat(n) { i -> Box(Modifier.size(if (ps.currentPage == i) 18.dp else 7.dp, 7.dp).clip(CircleShape).background(if (ps.currentPage == i) Color.White else Color.White.copy(alpha = 0.5f))) }
                }
                IconButton(onClick = onClose, modifier = Modifier.statusBarsPadding().padding(8.dp).clip(CircleShape).background(Color.Black.copy(alpha = 0.35f))) {
                    Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White)
                }
            }
            Column(Modifier.padding(18.dp)) {
                Text(p.category, color = Purple, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(p.title, color = MT.fg, fontSize = 22.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 4.dp))
                Row(verticalAlignment = Alignment.Bottom, modifier = Modifier.padding(top = 8.dp)) {
                    Text(rupees(p.price), color = MT.fg, fontSize = 26.sp, fontWeight = FontWeight.ExtraBold)
                    if (off > 0) {
                        Text(rupees(p.mrp), color = Muted, fontSize = 14.sp, textDecoration = TextDecoration.LineThrough, modifier = Modifier.padding(start = 8.dp, bottom = 3.dp))
                        Text("$off% off", color = MT.c(0xFFFF5C9A), fontSize = 14.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 8.dp, bottom = 3.dp))
                    }
                }
                Text(if (p.stock > 0) "${p.stock} in stock" else "Out of stock", color = if (p.stock > 0) MT.c(0xFF39E58C) else MT.c(0xFFFF7C8A), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 4.dp))
                Row(Modifier.padding(top = 16.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MT.c(0x10FFFFFF)).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Avatar(p.seller, p.sellerName, 40.dp)
                    Column(Modifier.padding(start = 12.dp).weight(1f)) {
                        Text(p.sellerName.ifEmpty { "MILAN seller" }, color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        Text(listOf("Seller on MILAN", p.city).filter { it.isNotEmpty() }.joinToString(" \u00b7 "), color = Muted, fontSize = 12.sp)
                    }
                }
                if (p.description.isNotEmpty()) Text(p.description, color = MT.fg.copy(alpha = 0.85f), fontSize = 14.sp, lineHeight = 21.sp, modifier = Modifier.padding(top = 16.dp))
                Text(if (p.seller == "ondc") "This listing comes from ONDC, the open commerce network of India (its test network for now). Buying it inside MILAN is arriving in a future MILAN update." else "MILAN does not take payment for this listing yet. Agree on payment and delivery with the seller in chat, and pay only when you are sure.",
                    color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 16.dp))
                Spacer(Modifier.height(110.dp))
            }
        }
        Row(Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            if (isMine) {
                ProfileButton("Edit", Modifier.weight(1f)) { onEdit() }
                ProfileButton("Delete", Modifier.weight(1f)) { confirm = true }
            } else if (p.seller == "ondc") ProfileButton("ONDC checkout coming soon", Modifier.weight(1f), primary = true) {
                Toast.makeText(ctx, "Buying ONDC products inside MILAN is arriving in a future MILAN update", Toast.LENGTH_LONG).show()
            } else ProfileButton(if (p.stock > 0) "Buy \u00b7 chat with seller" else "Ask the seller", Modifier.weight(1f), primary = true) {
                ChatNav.open(p.seller, p.sellerName)
                Toast.makeText(ctx, "Tell the seller you want: " + p.title, Toast.LENGTH_LONG).show()
                ShopNav.open.value = false
            }
        }
        if (confirm) AlertDialog(onDismissRequest = { confirm = false }, title = { Text("Delete this product?") },
            text = { Text("It will be removed from your DWN and from MILAN Shopping.") },
            confirmButton = { TextButton(onClick = { confirm = false; onDelete() }) { Text("Delete") } },
            dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } })
    }
}

@Composable
private fun ShopEditor(p: ShopItem?, onClose: () -> Unit, onSaved: () -> Unit, onAuthFail: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var title by remember { mutableStateOf(p?.title ?: "") }
    var price by remember { mutableStateOf(p?.price?.takeIf { it > 0 }?.toString() ?: "") }
    var mrp by remember { mutableStateOf(p?.mrp?.takeIf { it > 0 }?.toString() ?: "") }
    var cat by remember { mutableStateOf(p?.category ?: "") }
    var stock by remember { mutableStateOf((p?.stock ?: 1).toString()) }
    var city by remember { mutableStateOf(p?.city ?: "") }
    var desc by remember { mutableStateOf(p?.description ?: "") }
    var live by remember { mutableStateOf(p?.status != "paused") }
    val picks = remember { mutableStateListOf<Uri>() }
    var busy by remember { mutableStateOf("") }
    var err by remember { mutableStateOf("") }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(6)) { l -> picks.clear(); picks.addAll(l.take(6)) }
    fun save() {
        val pr = price.trim().toLongOrNull() ?: -1L
        val mr = mrp.trim().toLongOrNull() ?: 0L
        val st = stock.trim().toIntOrNull() ?: -1
        err = when {
            title.trim().length < 3 -> "Give your product a name."
            pr < 1 -> "Enter a price in rupees."
            cat.isEmpty() -> "Choose a category."
            st < 0 -> "Enter how many you have."
            p == null && picks.isEmpty() -> "Add at least one photo."
            else -> ""
        }
        if (err.isNotEmpty()) return
        scope.launch {
            try {
                busy = "Saving to your DWN..."
                val o = JSONObject().put("title", title.trim()).put("price", pr).put("mrp", mr).put("category", cat).put("stock", st)
                    .put("city", city.trim()).put("description", desc.trim()).put("status", if (live) "live" else "paused")
                if (p != null) o.put("id", p.id)
                val r = Api.shopSave(o)
                val id = r.optString("id")
                if (id.isEmpty()) { err = r.optString("error").ifEmpty { "Could not save. Try again." }; busy = ""; return@launch }
                val list = picks.toList()
                list.forEachIndexed { i, u ->
                    busy = "Uploading photo ${i + 1} of ${list.size}..."
                    val j = withContext(Dispatchers.IO) { shopJpeg(ctx, u) } ?: return@forEachIndexed
                    val pr2 = Api.shopPhoto(id, j)
                    if (pr2.has("error")) err = pr2.optString("error")
                }
                busy = ""
                Toast.makeText(ctx, "Saved to your DWN", Toast.LENGTH_SHORT).show()
                onSaved()
            } catch (e: AuthException) { onAuthFail() } catch (e: Exception) { busy = ""; err = niceErr(e, "Could not save. Try again.") }
        }
    }
    Box(Modifier.fillMaxSize().milanBg().clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { }) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp).navigationBarsPadding().imePadding()) {
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.Rounded.Close, contentDescription = "Close", tint = MT.fg) }
                Text(if (p == null) "Sell a product" else "Edit product", color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            Text(if (p == null) "Photos (up to 6)" else "Add more photos (up to 6 in total)", color = Muted, fontSize = 12.sp)
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.size(92.dp).clip(RoundedCornerShape(16.dp)).border(1.dp, Purple, RoundedCornerShape(16.dp)).background(Purple.copy(alpha = 0.10f))
                    .clickable { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Rounded.Add, contentDescription = null, tint = Purple)
                        Text("Photos", color = Purple, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
                picks.forEach { u -> AsyncImage(model = u, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(92.dp).clip(RoundedCornerShape(16.dp))) }
            }
            ShopField("Product name", title) { title = it.take(120) }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.weight(1f)) { ShopField("Price (\u20B9)", price, number = true) { price = it.filter { c -> c.isDigit() }.take(8) } }
                Box(Modifier.weight(1f)) { ShopField("MRP (\u20B9, optional)", mrp, number = true) { mrp = it.filter { c -> c.isDigit() }.take(8) } }
            }
            Text("Category", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 14.dp, bottom = 6.dp))
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SHOP_CATS.forEach { c -> ShopChip(c, cat == c) { cat = c } }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.weight(1f)) { ShopField("In stock", stock, number = true) { stock = it.filter { c -> c.isDigit() }.take(6) } }
                Box(Modifier.weight(1f)) { ShopField("City", city) { city = it.take(60) } }
            }
            ShopField("Description", desc, lines = 4) { desc = it.take(2000) }
            Row(Modifier.fillMaxWidth().padding(top = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Show in MILAN Shopping", color = MT.fg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Text(if (live) "Buyers can see this product" else "Paused: only you can see it", color = Muted, fontSize = 12.sp)
                }
                Switch(checked = live, onCheckedChange = { live = it })
            }
            if (err.isNotEmpty()) Text(err, color = MT.c(0xFFFF7C8A), fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
            Spacer(Modifier.height(14.dp))
            ProfileButton(busy.ifEmpty { if (p == null) "Publish to my shop" else "Save changes" }, Modifier.fillMaxWidth(), primary = true) { if (busy.isEmpty()) save() }
            Text("Your product and its photos are saved in your own DWN. Buyers see only the details on this screen.", color = Muted, fontSize = 12.sp,
                modifier = Modifier.padding(top = 10.dp, bottom = 30.dp))
        }
    }
}

@Composable
fun ShopScreen(onAuthFail: () -> Unit, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var tab by remember { mutableIntStateOf(0) }
    var q by remember { mutableStateOf("") }
    var cat by remember { mutableStateOf("") }
    var shopItems by remember { mutableStateOf<List<ShopItem>?>(null) }
    var mine by remember { mutableStateOf<List<ShopItem>?>(null) }
    var err by remember { mutableStateOf("") }
    var shown by remember { mutableStateOf<ShopItem?>(null) }
    var editing by remember { mutableStateOf<ShopItem?>(null) }
    var selling by remember { mutableStateOf(false) }
    var reload by remember { mutableIntStateOf(0) }
    BackHandler { when { selling -> { selling = false; editing = null }; shown != null -> shown = null; else -> onBack() } }
    LaunchedEffect(q, cat, reload) {
        if (q.isNotEmpty()) delay(350)
        try { val a = Api.shopList(q.trim(), cat); shopItems = (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { shopItem(it) } + ondcItems(q.trim(), cat); err = "" }
        catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not load the shop.") }
    }
    LaunchedEffect(tab, reload) {
        if (tab == 1) try { val a = Api.shopMine(); mine = (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { shopItem(it) }; err = "" }
        catch (e: AuthException) { onAuthFail() } catch (e: Exception) { err = niceErr(e, "Could not load your shop.") }
    }
    Box(Modifier.fillMaxSize().milanBg()) {
        Column(Modifier.fillMaxSize()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.Rounded.ArrowBack, contentDescription = "Back", tint = MT.fg) }
                Column(Modifier.weight(1f)) {
                    Text("MILAN Shopping", color = MT.fg, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Every shop lives in its seller's own DWN", color = Muted, fontSize = 12.sp)
                }
                ProfileButton("+ Sell", Modifier.width(92.dp), primary = true) { editing = null; selling = true }
                Spacer(Modifier.width(10.dp))
            }
            Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MT.c(0x14FFFFFF)).padding(4.dp)) {
                listOf("Shop", "My shop").forEachIndexed { i, s ->
                    val on = tab == i
                    Box(Modifier.weight(1f).clip(RoundedCornerShape(10.dp)).background(if (on) Brush.horizontalGradient(listOf(Purple, MT.c(0xFFFF5C9A))) else SolidColor(Color.Transparent))
                        .clickable { tab = i }.padding(vertical = 9.dp), contentAlignment = Alignment.Center) {
                        Text(s, color = if (on) Color.White else MT.fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            if (tab == 0) {
                OutlinedTextField(value = q, onValueChange = { q = it.take(80) }, singleLine = true, placeholder = { Text("Search products") },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = Muted) }, shape = RoundedCornerShape(16.dp), colors = shopFieldColors(),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp))
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    (listOf("") + SHOP_CATS).forEach { c -> ShopChip(if (c.isEmpty()) "All" else c, cat == c) { cat = c } }
                }
            } else Spacer(Modifier.height(10.dp))
            val list = if (tab == 0) shopItems else mine
            when {
                list == null && err.isNotEmpty() -> Text(err, color = MT.c(0xFFFF7C8A), modifier = Modifier.padding(20.dp))
                list == null -> Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = Purple) }
                list.isEmpty() -> ShopEmpty(tab == 1) { editing = null; selling = true }
                else -> LazyVerticalGrid(columns = GridCells.Fixed(2), modifier = Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(list, key = { it.id }) { p -> Box(Modifier.animateItem()) { ShopCard(p, tab == 1) { shown = p } } }
                }
            }
        }
        shown?.let { p ->
            ShopProduct(p, isMine = tab == 1, onClose = { shown = null }, onEdit = { editing = p; shown = null; selling = true }, onDelete = {
                scope.launch {
                    try { Api.shopDelete(p.id); shown = null; reload++; Toast.makeText(ctx, "Deleted", Toast.LENGTH_SHORT).show() }
                    catch (e: AuthException) { onAuthFail() } catch (e: Exception) { Toast.makeText(ctx, niceErr(e, "Could not delete."), Toast.LENGTH_SHORT).show() }
                }
            })
        }
        if (selling) ShopEditor(editing, onClose = { selling = false; editing = null }, onSaved = { selling = false; editing = null; tab = 1; reload++ }, onAuthFail = onAuthFail)
    }
}
