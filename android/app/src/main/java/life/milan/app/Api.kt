package life.milan.app

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.MediaType.Companion.toMediaTypeOrNull

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

const val BASE = "https://milanlife.in"

class AuthException : Exception("Please sign in again.")

/* MILAN-CAROUSEL: one slide of a post */
data class Slide(val id: String, val mime: String, val url: String)

data class Post(
    val id: String, val did: String, val name: String, val text: String, val accessMode: String,
    val mime: String, val mediaUrl: String, val likes: Int, val liked: Boolean, val comments: Int, val story: Boolean,
    val songId: String = "", val songTitle: String = "", val songArtist: String = "", val mine: Boolean = false, val ytId: String = "", val ytTitle: String = "", val tags: List<String> = emptyList(), val carousel: List<Slide> = emptyList(), val hlId: String = "", val mentions: List<Pair<String, String>> = emptyList(), val reposts: Int = 0, val reposted: Boolean = false, val createdAt: String = "", val archived: Boolean = false, val sticker: String = "", val collabDid: String = "", val collabName: String = ""
) {
    val isVideo get() = mime.startsWith("video/")
    val isImage get() = mime.startsWith("image/")
}

data class Person(val did: String, val name: String, val status: String)
data class Me(val name: String, val did: String, val email: String)
data class FollowStats(val followers: Int, val following: Int, val iFollow: Boolean, val self: Boolean)
data class StoryUser(val did: String, val name: String, val items: List<Post>)
/* MILAN-HIGHLIGHTS: a named group of stories kept on the profile */
data class Highlight(val id: String, val title: String, val at: Long, val items: List<Post>)
/* MILAN-COLLECTIONS: a named folder of saved posts */
data class SavedCol(val id: String, val name: String, val count: Int, val ids: List<String>)
data class Notif(val id: String, val type: String, val text: String, val fromDid: String, val fromName: String, val read: Boolean, val createdAt: String)
data class Comment(val id: String, val did: String, val name: String, val text: String, val createdAt: String = "", val likes: Int = 0, val liked: Boolean = false, val mine: Boolean = false, val canDelete: Boolean = false, val re: String = "")

object Api {
    private val http = OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(90, TimeUnit.SECONDS).build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    var token: String = ""

    fun load(ctx: Context) { token = ctx.getSharedPreferences("milan", Context.MODE_PRIVATE).getString("token", "") ?: "" }
    fun save(ctx: Context, t: String) { token = t; ctx.getSharedPreferences("milan", Context.MODE_PRIVATE).edit().putString("token", t).apply() }
    private fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")

    private suspend fun call(path: String, method: String = "GET", body: JSONObject? = null, auth: Boolean = true): String =
        withContext(Dispatchers.IO) {
            val b = Request.Builder().url(BASE + path)
            if (auth && token.isNotEmpty()) b.header("Authorization", "Bearer $token")
            if (method == "GET") b.get() else b.method(method, (body ?: JSONObject()).toString().toRequestBody(jsonType))
            http.newCall(b.build()).execute().use { r ->
                val s = r.body?.string() ?: ""
                if (r.code == 401) throw AuthException()
                if (!r.isSuccessful) throw Exception(errorText(s) ?: "Server error ${r.code}")
                s
            }
        }

    private fun errorText(s: String): String? = try { JSONObject(s).optString("error").ifEmpty { null } } catch (e: Exception) { null }

    suspend fun login(email: String, password: String): String {
        val o = JSONObject(call("/api/auth/login", "POST", JSONObject().put("email", email).put("password", password), auth = false))
        return listOf("token", "accessToken", "jwt").map { o.optString(it) }.firstOrNull { it.isNotEmpty() }
            ?: throw Exception("Login failed")
    }

    suspend fun me(): Me {
        val o = JSONObject(call("/api/auth/me"))
        return Me(o.optString("name"), o.optString("did"), o.optString("email"))
    }

    suspend fun tagged(did: String): List<Post> {
        val a = JSONObject(call("/api/posts?scope=tagged&limit=60&did=" + enc(did))).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).map { parsePost(a.getJSONObject(it)) }
    }

    suspend fun posts(scope: String, limit: Int = 30): List<Post> {
        val a = JSONObject(call("/api/posts?scope=$scope&limit=$limit")).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).map { parsePost(a.getJSONObject(it)) }
    }

    private fun parsePost(p: JSONObject): Post {
        p.optJSONObject("song")?.let { sg -> SongSrc.put(p.optString("id"), sg.optString("src")) }
        p.optJSONObject("song")?.let { sg -> SongClip.put(p.optString("id"), sg.optInt("start"), sg.optInt("end").takeIf { it > sg.optInt("start") } ?: (if (sg.optInt("dur") > 0) sg.optInt("start") + sg.optInt("dur") else 0)) }
        val m = p.optJSONObject("media")
        val tg = p.optJSONArray("tags"); val tl = if (tg == null) emptyList() else (0 until tg.length()).map { tg.optString(it) }
        return Post(
            p.optString("id"), p.optString("did"), p.optString("name"), p.optString("text"), p.optString("accessMode"),
            m?.optString("mime") ?: "", m?.optString("url") ?: "", p.optInt("likes"), p.optBoolean("liked"),
            p.optInt("comments"), p.optBoolean("story"),
            p.optJSONObject("song")?.optString("id") ?: "", p.optJSONObject("song")?.optString("title") ?: "", p.optJSONObject("song")?.optString("channel") ?: "", p.optBoolean("mine"), p.optJSONObject("youtube")?.optString("id") ?: "", p.optJSONObject("youtube")?.optString("title") ?: ""
        ).copy(tags = tl, createdAt = p.optString("createdAt"), archived = p.optBoolean("archived"), sticker = p.optJSONObject("sticker")?.toString() ?: "", collabDid = p.optJSONObject("collab")?.optString("did") ?: "", collabName = p.optJSONObject("collab")?.optString("name") ?: "", reposts = p.optInt("reposts"), reposted = p.optBoolean("reposted"), mentions = p.optJSONArray("mentions")?.let { ma -> (0 until ma.length()).mapNotNull { k -> ma.optJSONObject(k)?.let { it.optString("did") to it.optString("name") } }.filter { it.first.isNotEmpty() && it.second.isNotEmpty() } } ?: emptyList(), hlId = p.optJSONObject("highlight")?.optString("id") ?: "", carousel = p.optJSONArray("carousel")?.let { ca -> (0 until ca.length()).mapNotNull { k -> ca.optJSONObject(k)?.let { s -> Slide(s.optString("id"), s.optString("mime"), s.optString("url")) } }.filter { it.id.isNotEmpty() && it.url.isNotEmpty() } } ?: emptyList())
    }

    fun mediaUrl(p: Post): String {
        if (p.accessMode == "public" && p.isVideo) return "$BASE/api/m/${p.id}.mp4"
        if (p.mediaUrl.isEmpty()) return ""
        val u = if (p.mediaUrl.startsWith("http")) p.mediaUrl else BASE + p.mediaUrl
        return u + (if (u.contains("?")) "&" else "?") + "t=" + enc(token)
    }

    fun avatarUrl(did: String) = "$BASE/api/social/avatar/" + enc(did) + "?v=" + DpNav.key()

    /* MILAN-CAROUSEL: every slide of a post, the cover first */
    fun slides(p: Post): List<Slide> = listOf(Slide(p.id, p.mime, mediaUrl(p))) + p.carousel.map { s -> Slide(s.id, s.mime, BASE + s.url + "?t=" + enc(token)) }

    suspend fun like(id: String): Pair<Boolean, Int> {
        val o = JSONObject(call("/api/posts/$id/like", "POST"))
        return o.optBoolean("liked") to o.optInt("likes")
    }

    suspend fun people(): List<Person> {
        val a = JSONArray(call("/api/social/people"))
        return (0 until a.length()).map { i ->
            val o = a.getJSONObject(i)
            Person(o.optString("did"), o.optString("name"), o.optString("connectionStatus"))
        }
    }

    suspend fun stories(): List<StoryUser> {
        val a = JSONObject(call("/api/stories")).optJSONArray("users") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i ->
            val u = a.optJSONObject(i) ?: return@mapNotNull null
            val arr = u.optJSONArray("items") ?: u.optJSONArray("stories") ?: u.optJSONArray("posts") ?: JSONArray()
            val items = (0 until arr.length()).mapNotNull { j -> arr.optJSONObject(j)?.let { parsePost(it) } }
            StoryUser(u.optString("did"), u.optString("name"), items)
        }
    }

    /* MILAN-HIGHLIGHTS */
    suspend fun highlights(did: String): List<Highlight> {
        val a = JSONObject(call("/api/highlights?did=" + enc(did))).optJSONArray("highlights") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { h ->
            val arr = h.optJSONArray("items") ?: JSONArray()
            Highlight(h.optString("id"), h.optString("title"), h.optLong("at"), (0 until arr.length()).mapNotNull { j -> arr.optJSONObject(j)?.let { parsePost(it) } })
        } }.filter { it.items.isNotEmpty() }
    }
    suspend fun addToHighlight(postId: String, id: String, title: String, at: Long) { call("/api/highlights/add", "POST", JSONObject().put("postId", postId).put("id", id).put("title", title).put("at", at)) }
    suspend fun removeFromHighlight(postId: String) { call("/api/highlights/remove", "POST", JSONObject().put("postId", postId)) }
    suspend fun editHighlight(id: String, title: String, delete: Boolean) { call("/api/highlights/edit", "POST", JSONObject().put("id", id).put("title", title).put("delete", delete)) }

    suspend fun unreadCount(): Int = JSONObject(call("/api/notifications/unread-count")).optInt("unread")

    suspend fun notifications(): List<Notif> {
        val a = JSONObject(call("/api/notifications?limit=50")).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).map { i ->
            val o = a.getJSONObject(i)
            val f = o.optJSONObject("from")
            val r = o.opt("read_at")
            Notif(
                o.optString("id"), o.optString("type"), o.optString("text"),
                f?.optString("did") ?: o.optString("from_did"), f?.optString("name") ?: "",
                o.optBoolean("read") || (r != null && r != JSONObject.NULL && r.toString().isNotBlank() && r.toString() != "null"),
                o.optString("createdAt").ifEmpty { o.optString("created_at") }
            )
        }
    }

    suspend fun readAll() { call("/api/notifications/read-all", "POST") }

    suspend fun comments(id: String): List<Comment> {
        val o = JSONObject(call("/api/posts/$id/comments"))
        val a = o.optJSONArray("items") ?: o.optJSONArray("comments") ?: JSONArray()
        val names = o.optJSONObject("names")
        return (0 until a.length()).map { i ->
            val c = a.getJSONObject(i)
            val d = c.optString("did")
            Comment(c.optString("id"), d, (names?.optString(d) ?: "").ifEmpty { c.optString("name") }, c.optString("text"), c.optString("createdAt"), c.optInt("likes"), c.optBoolean("liked"), c.optBoolean("mine"), c.optBoolean("canDelete"), if (c.isNull("re")) "" else c.optString("re"))
        }
    }

    suspend fun addComment(id: String, text: String, replyTo: String = "") { call("/api/posts/$id/comments", "POST", JSONObject().put("text", text).apply { if (replyTo.isNotEmpty()) put("replyTo", replyTo) }) }
    suspend fun likeComment(id: String, cid: String): Pair<Boolean, Int> { val o = JSONObject(call("/api/posts/$id/comments/$cid/like", "POST")); return o.optBoolean("liked") to o.optInt("likes") }
    suspend fun deleteComment(id: String, cid: String) { call("/api/posts/$id/comments/$cid", "DELETE") }
    suspend fun verifiedStatus(): JSONObject = JSONObject(call("/api/verified/status"))
    suspend fun verifiedDids(): List<String> { val a = JSONObject(call("/api/verified/dids", "GET", null, false)).optJSONArray("dids") ?: JSONArray(); return (0 until a.length()).map { a.optString(it) } }
    suspend fun verifyCheckout(phone: String): String = call("/api/billing/checkout", "POST", JSONObject().put("plan", "verified").put("phone", phone))
    suspend fun viewers(id: String): List<Pair<String, String>> { val a = JSONObject(call("/api/posts/" + enc(id) + "/viewers")).optJSONArray("viewers") ?: JSONArray(); return (0 until a.length()).map { val o = a.getJSONObject(it); o.optString("did") to o.optString("name") } }
    suspend fun insightBestTime(): JSONObject = JSONObject(call("/api/insights/best-time"))
    suspend fun insightAudience(): JSONObject = JSONObject(call("/api/insights/audience"))
    suspend fun view(id: String) { try { call("/api/posts/$id/view", "POST") } catch (e: Exception) { } }
    suspend fun follow(did: String) {
        call("/api/follow", "POST", JSONObject().put("did", did))
        try { call("/api/connections", "POST", JSONObject().put("toDid", did)) } catch (e: AuthException) { throw e } catch (e: Exception) { }
    }
    suspend fun unfollow(did: String) { call("/api/follow/" + enc(did), "DELETE") }

    suspend fun followStats(did: String): FollowStats {
        val o = JSONObject(call("/api/follow/stats?did=" + enc(did)))
        return FollowStats(o.optInt("followers"), o.optInt("following"), o.optBoolean("iFollow"), o.optBoolean("self"))
    }

    suspend fun friendsCount(did: String): Int = JSONObject(call("/api/social/friends-count?did=" + enc(did))).optInt("friends")

    suspend fun followingSet(): Set<String> {
        val s = call("/api/follow/following").trim()
        val a = if (s.startsWith("[")) JSONArray(s) else JSONObject(s).let { it.optJSONArray("items") ?: it.optJSONArray("following") ?: JSONArray() }
        return (0 until a.length()).mapNotNull { a.optJSONObject(it)?.optString("did")?.ifEmpty { null } }.toSet()
    }

    suspend fun viewCounts(ids: List<String>): Map<String, Int> {
        if (ids.isEmpty()) return emptyMap()
        val v = JSONObject(call("/api/posts/views?ids=" + enc(ids.take(100).joinToString(",")))).optJSONObject("views") ?: return emptyMap()
        return v.keys().asSequence().associateWith { v.optInt(it) }
    }

    suspend fun deletePost(id: String) { call("/api/posts/$id", "DELETE") }
    suspend fun uploadAvatar(bytes: ByteArray): Boolean = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
        val rq = okhttp3.Request.Builder().url("$BASE/api/profile/avatar").post(bytes.toRequestBody("image/jpeg".toMediaType())).header("Authorization", "Bearer $token").build()
        http.newCall(rq).execute().use { it.isSuccessful }
    }
    suspend fun updateName(name: String) { call("/api/profile", "PUT", JSONObject().put("name", name)) }

    private fun jstr(o: JSONObject, k: String): String = if (o.isNull(k)) "" else o.optString(k)
    private fun chatMsg(o: JSONObject) = ChatMsg(jstr(o, "messageId").ifEmpty { jstr(o, "id") }, jstr(o, "text"), jstr(o, "senderDid"), jstr(o, "sentAt"), jstr(o, "readAt"), o.optBoolean("deletedForEveryone"))

    /* MILAN-FOLLOW-ACCEPT */
    suspend fun connectionMap(): Map<String, String> {
        val a = JSONObject(call("/api/connections/mine")).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.associate { it.optString("did") to it.optString("status") }
    }
    suspend fun acceptFollow(did: String): String = JSONObject(call("/api/connections/accept", "POST", JSONObject().put("did", did))).optString("status")
    suspend fun msgRequest(did: String): String = JSONObject(call("/api/connections", "POST", JSONObject().put("toDid", did))).optString("status")

    suspend fun chatConversations(): List<Conv> {
        val a = JSONObject(call("/api/chat/conversations")).optJSONArray("conversations") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i ->
            val o = a.optJSONObject(i) ?: return@mapNotNull null
            val p = o.optJSONObject("person") ?: return@mapNotNull null
            val d = jstr(p, "did")
            if (d.isEmpty()) null else Conv(d, jstr(p, "name"), jstr(o, "lastMessage"), jstr(o, "lastMessageAt"), jstr(o, "lastSenderDid"))
        }.distinctBy { it.did }
    }

    suspend fun chatFriends(): List<ChatFriend> {
        val s = call("/api/chat/people").trim()
        val a = if (s.startsWith("[")) JSONArray(s) else JSONObject(s).let { it.optJSONArray("people") ?: it.optJSONArray("friends") ?: it.optJSONArray("items") ?: JSONArray() }
        return (0 until a.length()).mapNotNull { i ->
            val o = a.optJSONObject(i) ?: return@mapNotNull null
            val p = o.optJSONObject("person") ?: o
            val d = jstr(p, "did")
            if (d.isEmpty()) null else ChatFriend(d, jstr(p, "name"))
        }.distinctBy { it.did }
    }

    suspend fun chatMessages(did: String, after: String?): List<ChatMsg> {
        val q = if (after.isNullOrEmpty()) "" else "?after=" + enc(after)
        val a = JSONObject(call("/api/chat/with/" + enc(did) + q)).optJSONArray("messages") ?: JSONArray()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it)?.let { o -> chatMsg(o) } }.filter { it.id.isNotEmpty() }
    }

    suspend fun sendChat(did: String, text: String, cid: String, replyTo: String = ""): ChatMsg {
        val o = JSONObject(call("/api/chat/with/" + enc(did) + "/messages", "POST", JSONObject().put("text", text).put("clientMessageId", cid).apply { if (replyTo.isNotEmpty()) put("replyTo", replyTo) }))
        return chatMsg(o.optJSONObject("message") ?: JSONObject())
    }

    /* MILAN-VOICE */
    suspend fun uploadVoice(f: java.io.File, to: String, secs: Int): String = withContext(Dispatchers.IO) {
        val rq = Request.Builder().url(BASE + "/api/voice?to=" + enc(to) + "&secs=" + secs).post(f.readBytes().toRequestBody("audio/mp4".toMediaType())).header("Authorization", "Bearer $token").build()
        http.newCall(rq).execute().use { r ->
            val s = r.body?.string() ?: ""
            if (r.code == 401) throw AuthException()
            if (!r.isSuccessful) throw Exception(errorText(s) ?: "Voice message could not be sent.")
            JSONObject(s).optString("ref").ifEmpty { throw Exception("Voice message could not be sent.") }
        }
    }

    /* MILAN-NOTES */
    private fun notesOf(o: JSONObject): Pair<NoteItem, List<NoteItem>> {
        fun ni(x: JSONObject) = NoteItem(x.optString("did"), x.optString("name"), x.optString("text"), x.optLong("at"))
        val a = o.optJSONArray("notes") ?: JSONArray()
        return ni(o.optJSONObject("me") ?: JSONObject()) to (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { ni(it) }
    }
    suspend fun notes(): Pair<NoteItem, List<NoteItem>> = notesOf(JSONObject(call("/api/notes")))
    suspend fun setNote(text: String): Pair<NoteItem, List<NoteItem>> = notesOf(JSONObject(call("/api/notes", "POST", JSONObject().put("text", text))))
    /* MILAN-COLLAB */
    private fun collabList(s: String): List<Post> { val a = JSONObject(s).optJSONArray("items") ?: JSONArray(); return (0 until a.length()).map { parsePost(a.getJSONObject(it)) } }
    suspend fun collabInvite(id: String, did: String) { call("/api/posts/" + enc(id) + "/collab", "POST", JSONObject().put("did", did)) }
    suspend fun collabInvites(): List<Post> = collabList(call("/api/collab/invites"))
    suspend fun collabRespond(id: String, accept: Boolean) { call("/api/collab/respond", "POST", JSONObject().put("postId", id).put("accept", accept)) }
    suspend fun collabPosts(did: String): List<Post> = collabList(call("/api/collab/posts?did=" + enc(did)))
    /* MILAN-VANISH */
    suspend fun chatVanish(did: String, on: Boolean): ChatExtras = chatX(JSONObject(call("/api/chat/with/" + enc(did) + "/vanish", "POST", JSONObject().put("on", on))).optJSONObject("extras"))
    /* MILAN-MARKETS */
    suspend fun marketsStocks(extra: String): String = call("/api/markets/stocks?extra=" + enc(extra))
    suspend fun marketsStock(sym: String, ex: String, range: String): String = call("/api/markets/stock?sym=" + enc(sym) + "&ex=" + enc(ex) + "&range=" + enc(range))
    suspend fun marketsSearch(q: String): String = call("/api/markets/search?q=" + enc(q))
    suspend fun marketsCrypto(): String = call("/api/markets/crypto")
    suspend fun marketsPortfolio(): String = call("/api/markets/portfolio")
    suspend fun saveMarketsPortfolio(o: JSONObject): String = call("/api/markets/portfolio", "POST", o)
    /* MILAN-PROFILE-EXT */
    suspend fun profileExt(did: String?): String = call(if (did == null) "/api/profile/ext" else "/api/profile/ext/" + enc(did))
    suspend fun saveProfileExt(o: JSONObject): String = call("/api/profile/ext", "POST", o)
    suspend fun usernameCheck(u: String): String = call("/api/username/check?u=" + enc(u))
    /* MILAN-CALL-PUSH */
    suspend fun fcmToken(t: String, k: String) { call("/api/fcm/token", "POST", JSONObject().put("token", t).put("key", k)) }
    /* MILAN-CALLS */
    suspend fun callStart(to: String, video: Boolean): JSONObject = JSONObject(call("/api/calls/start", "POST", JSONObject().put("to", to).put("video", video)))
    suspend fun callSignal(id: String, kind: String, data: JSONObject? = null): JSONObject = JSONObject(call("/api/calls/" + enc(id) + "/signal", "POST", JSONObject().put("kind", kind).apply { if (data != null) put("data", data) }))
    suspend fun callPoll(): JSONArray = JSONObject(call("/api/calls/poll")).optJSONArray("events") ?: JSONArray()
    /* MILAN-ROOMS: group calls */
    suspend fun roomCreate(video: Boolean, with: String, fromCall: String): JSONObject = JSONObject(call("/api/rooms/create", "POST", JSONObject().put("video", video).put("with", with).put("fromCall", fromCall)))
    suspend fun roomInvite(id: String, to: String): JSONObject = JSONObject(call("/api/rooms/" + enc(id) + "/invite", "POST", JSONObject().put("to", to)))
    suspend fun roomJoin(id: String): JSONObject = JSONObject(call("/api/rooms/" + enc(id) + "/join", "POST", JSONObject()))
    suspend fun roomLeave(id: String): JSONObject = JSONObject(call("/api/rooms/" + enc(id) + "/leave", "POST", JSONObject()))
    suspend fun roomDecline(id: String): JSONObject = JSONObject(call("/api/rooms/" + enc(id) + "/decline", "POST", JSONObject()))
    suspend fun roomSignal(id: String, to: String, kind: String, data: JSONObject): JSONObject = JSONObject(call("/api/rooms/" + enc(id) + "/signal", "POST", JSONObject().put("to", to).put("kind", kind).put("data", data)))
    suspend fun roomFriends(): JSONArray = JSONObject(call("/api/rooms/friends")).optJSONArray("items") ?: JSONArray()
    /* MILAN-SHOP */
    suspend fun shopList(q: String, cat: String): JSONArray = JSONObject(call("/api/shop/products?q=" + enc(q) + "&cat=" + enc(cat))).optJSONArray("items") ?: JSONArray()
    suspend fun shopMine(): JSONArray = JSONObject(call("/api/shop/mine")).optJSONArray("items") ?: JSONArray()
    suspend fun shopSave(o: JSONObject): JSONObject = JSONObject(call("/api/shop/products", "POST", o))
    suspend fun shopPhoto(id: String, jpeg: ByteArray): JSONObject = JSONObject(call("/api/shop/products/" + enc(id) + "/photo", "POST", JSONObject().put("jpeg", android.util.Base64.encodeToString(jpeg, android.util.Base64.NO_WRAP))))
    suspend fun shopDelete(id: String): String = call("/api/shop/products/" + enc(id), "DELETE")
    suspend fun shopOndc(q: String, cat: String): JSONArray = JSONObject(call("/api/shop/ondc?q=" + enc(q) + "&cat=" + enc(cat))).optJSONArray("items") ?: JSONArray()
    suspend fun ondcCheckout(): JSONObject = JSONObject(call("/api/shop/ondc/checkout"))
    suspend fun ondcQuote(o: JSONObject): JSONObject = JSONObject(call("/api/shop/ondc/quote", "POST", o))
    suspend fun ondcAddress(o: JSONObject): JSONObject = JSONObject(call("/api/shop/ondc/address", "POST", o))
    suspend fun ondcPlace(o: JSONObject): JSONObject = JSONObject(call("/api/shop/ondc/place", "POST", o))
    suspend fun ondcOrder(txn: String): JSONObject = JSONObject(call("/api/shop/ondc/orders/" + enc(txn)))
    suspend fun ondcOrders(): JSONArray = JSONObject(call("/api/shop/ondc/orders")).optJSONArray("items") ?: JSONArray()
    suspend fun ondcOrderAction(txn: String, action: String, o: JSONObject): JSONObject = JSONObject(call("/api/shop/ondc/orders/" + enc(txn) + "/" + action, "POST", o))
    /* MILAN-PRIVACY-CONTROLS */
    private fun privCtl(o: JSONObject): PrivCtl {
        fun ppl(k: String) = (o.optJSONArray(k) ?: JSONArray()).let { a -> (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { it.optString("did") to it.optString("name") } }
        val w = o.optJSONArray("words") ?: JSONArray()
        return PrivCtl(ppl("muted"), ppl("restricted"), (0 until w.length()).map { w.optString(it) })
    }
    suspend fun privacyControls(): PrivCtl = privCtl(JSONObject(call("/api/privacy-controls")))
    suspend fun privacyAction(action: String, did: String): PrivCtl = privCtl(JSONObject(call("/api/privacy-controls", "POST", JSONObject().put("action", action).put("did", did))))
    suspend fun hiddenWords(words: List<String>): PrivCtl = privCtl(JSONObject(call("/api/privacy-controls", "POST", JSONObject().put("words", JSONArray(words)))))
    /* MILAN-STICKERS */
    suspend fun setSticker(id: String, s: JSONObject) { call("/api/posts/" + enc(id) + "/sticker-set", "POST", s) }
    suspend fun stickerVote(id: String, choice: Int, text: String = ""): String = JSONObject(call("/api/posts/" + enc(id) + "/sticker", "POST", JSONObject().put("choice", choice).put("text", text))).optJSONObject("sticker")?.toString() ?: ""
    /* MILAN-ARCHIVE */
    suspend fun archive(id: String, on: Boolean): Boolean = JSONObject(call("/api/posts/" + enc(id) + "/archive", "POST", JSONObject().put("archived", on))).optBoolean("archived")
    /* MILAN-CHAT-EXTRAS */
    private fun chatX(o: JSONObject?): ChatExtras {
        if (o == null) return ChatExtras()
        val r = o.optJSONObject("reacts") ?: JSONObject(); val e = o.optJSONObject("edits") ?: JSONObject(); val p = o.optJSONObject("replies") ?: JSONObject()
        return ChatExtras(
            r.keys().asSequence().toList().associateWith { k -> val m = r.optJSONObject(k) ?: JSONObject(); m.keys().asSequence().toList().associateWith { m.optString(it) } },
            e.keys().asSequence().toList().associateWith { k -> e.optJSONObject(k)?.optString("text") ?: "" }.filterValues { it.isNotEmpty() },
            p.keys().asSequence().toList().associateWith { k -> p.optString(k) }, o.optBoolean("vanishOn"))
    }
    suspend fun chatMessagesX(did: String, after: String?): Pair<List<ChatMsg>, ChatExtras> {
        val q = if (after.isNullOrEmpty()) "" else "?after=" + enc(after)
        val o = JSONObject(call("/api/chat/with/" + enc(did) + q))
        val a = o.optJSONArray("messages") ?: JSONArray()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it)?.let { x -> chatMsg(x) } }.filter { it.id.isNotEmpty() } to chatX(o.optJSONObject("extras"))
    }
    suspend fun chatReact(did: String, mid: String, emoji: String): ChatExtras = chatX(JSONObject(call("/api/chat/with/" + enc(did) + "/react", "POST", JSONObject().put("messageId", mid).put("emoji", emoji))).optJSONObject("extras"))
    suspend fun chatEdit(did: String, mid: String, text: String): ChatExtras = chatX(JSONObject(call("/api/chat/with/" + enc(did) + "/edit", "POST", JSONObject().put("messageId", mid).put("text", text))).optJSONObject("extras"))
    suspend fun unsend(did: String, mid: String) { call("/api/chat/with/" + enc(did) + "/messages/" + enc(mid), "DELETE", JSONObject().put("mode", "everyone")) }
    suspend fun deleteVoice(ref: String) { call("/api/voice/" + ref, "DELETE") }

    suspend fun markChatRead(did: String, ids: List<String>) {
        call("/api/chat/with/" + enc(did) + "/read", "POST", JSONObject().put("messageIds", JSONArray(ids)))
    }

    suspend fun settingsRaw(): JSONObject = JSONObject(call("/api/settings")).optJSONObject("settings") ?: JSONObject()
    suspend fun saveAccount(o: JSONObject) { call("/api/settings/account", "PUT", o) }
    suspend fun changePassword(cur: String, nw: String) { call("/api/settings/security/password", "POST", JSONObject().put("currentPassword", cur).put("newPassword", nw)) }
    suspend fun blocked(): JSONArray = JSONObject(call("/api/settings/blocking")).optJSONArray("blocked") ?: JSONArray()
    suspend fun block(v: String) { val t = v.trim(); call("/api/settings/blocking", "POST", JSONObject().put(if (t.startsWith("did:")) "did" else "email", t)) }
    suspend fun unblock(id: String) { call("/api/settings/blocking/" + enc(id), "DELETE") }

    suspend fun savePrivacy(o: JSONObject) { call("/api/settings/privacy", "PUT", o) }
    suspend fun saveNotifs(o: JSONObject) { call("/api/settings/notifications", "PUT", o) }

    suspend fun createPost(text: String, mode: String, mime: String?, size: Long, name: String, story: Boolean, parent: String = ""): Pair<String, String?> {
        val b = JSONObject().put("text", text).put("accessMode", mode)
        if (parent.isNotEmpty()) b.put("parent", parent)
        SongPick.pending.value?.let { b.put("song", it.json()) }
        if (!story) TagPick.pending.value.takeIf { it.isNotEmpty() }?.let { t -> b.put("tags", JSONArray(t.map { x -> x.first })) }
        MentionPick.pending.value.filter { text.contains("@" + it.second) }.takeIf { it.isNotEmpty() }?.let { ms -> b.put("mentions", JSONArray(ms.map { JSONObject().put("did", it.first).put("name", it.second) })) }
        if (mime != null) b.put("media", JSONObject().put("mime", mime).put("size", size).put("name", name)).put("story", story)
        val o = JSONObject(call("/api/posts", "POST", b))
        return o.optString("id") to (if (o.isNull("upload")) null else o.optString("upload").ifEmpty { null })
    }

    private val upClient = okhttp3.OkHttpClient.Builder()
        .writeTimeout(15, java.util.concurrent.TimeUnit.MINUTES).readTimeout(3, java.util.concurrent.TimeUnit.MINUTES).build()

    suspend fun uploadMedia(ctx: android.content.Context, path: String, uri: android.net.Uri, mime: String, size: Long, progress: (Float) -> Unit) {
        kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            val body = object : okhttp3.RequestBody() {
                override fun contentType(): okhttp3.MediaType? = mime.toMediaTypeOrNull()
                override fun contentLength(): Long = size
                override fun writeTo(sink: okio.BufferedSink) {
                    val inp = ctx.contentResolver.openInputStream(uri) ?: throw java.io.IOException("Could not read the file.")
                    inp.use {
                        val buf = ByteArray(64 * 1024); var done = 0L
                        while (true) {
                            val n = it.read(buf); if (n < 0) break
                            sink.write(buf, 0, n); done += n
                            progress((done.toFloat() / size.toFloat()).coerceIn(0f, 1f))
                        }
                    }
                }
            }
            val req = okhttp3.Request.Builder().url("https://milanlife.in" + path).put(body).header("Authorization", "Bearer " + (token)).build()
            upClient.newCall(req).execute().use { r ->
                if (r.code == 401) throw Exception("Please sign in again.")
                if (!r.isSuccessful) throw Exception(r.body?.string() ?: ("Upload failed (" + r.code + ")."))
            }
        }
    }

    suspend fun inviteMe(): JSONObject = JSONObject(call("/api/invite/me"))
    suspend fun register(body: JSONObject): String = call("/api/auth/register", "POST", body)

    suspend fun registerDevice(x: String, y: String): String {
        val jwk = JSONObject().put("kty", "EC").put("crv", "P-256").put("x", x).put("y", y)
        return JSONObject(call("/api/did/device/register", "POST", JSONObject().put("publicJwk", jwk))).optString("keyId")
    }
    suspend fun didChallenge(did: String): String = call("/api/did/device/challenge", "POST", JSONObject().put("did", did))
    suspend fun didLogin(body: JSONObject): String = call("/api/did/device/login", "POST", body)

    suspend fun billingPlans(): String = call("/api/billing/plans")
    suspend fun billingCheckout(plan: String): String = call("/api/billing/checkout", "POST", JSONObject().put("plan", plan))
    suspend fun payHandoff(body: JSONObject): String = call("/api/payu/handoff", "POST", body)
    suspend fun travelGet(): String = call("/api/travel/location")
    suspend fun travelPost(lat: Double, lng: Double, acc: Float): String = call("/api/travel/location", "POST", JSONObject().put("lat", lat).put("lng", lng).put("accuracy", acc.toDouble()))
    suspend fun travelDelete(): String = call("/api/travel/location", "DELETE")
    suspend fun savePost(id: String): Boolean = JSONObject(call("/api/posts/" + enc(id) + "/save", "POST")).optBoolean("saved")
    /* MILAN-COLLECTIONS */
    suspend fun savedPosts(col: String): List<Post> {
        val a = JSONObject(call("/api/posts?scope=saved&limit=60" + (if (col.isNotEmpty()) "&col=" + enc(col) else ""))).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).map { parsePost(a.getJSONObject(it)) }
    }
    suspend fun collections(): List<SavedCol> {
        val a = JSONObject(call("/api/saved/collections")).optJSONArray("collections") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { c -> val ids = c.optJSONArray("ids") ?: JSONArray(); SavedCol(c.optString("id"), c.optString("name"), c.optInt("count"), (0 until ids.length()).map { ids.optString(it) }) } }
    }
    suspend fun newCollection(name: String): String = JSONObject(call("/api/saved/collections", "POST", JSONObject().put("name", name))).optString("id")
    suspend fun editCollection(id: String, body: JSONObject) { call("/api/saved/collections/" + enc(id), "POST", body) }
    suspend fun tagPosts(tag: String): List<Post> {
        val a = JSONObject(call("/api/posts?scope=tag&limit=60&tag=" + enc(tag))).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).map { parsePost(a.getJSONObject(it)) }
    }
    /* MILAN-REPOST */
    suspend fun repost(id: String): Pair<Boolean, Int> { val o = JSONObject(call("/api/posts/" + enc(id) + "/repost", "POST")); return o.optBoolean("reposted") to o.optInt("count") }
    suspend fun reposts(did: String): List<Post> {
        val a = JSONObject(call("/api/reposts?did=" + enc(did))).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).map { parsePost(a.getJSONObject(it)) }
    }
    /* MILAN-CLOSE-FRIENDS */
    suspend fun closeFriends(): List<Triple<String, String, Boolean>> {
        val a = JSONObject(call("/api/close-friends")).optJSONArray("friends") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { Triple(it.optString("did"), it.optString("name"), it.optBoolean("close")) } }
    }
    suspend fun setClose(did: String, on: Boolean) { call("/api/close-friends", "POST", JSONObject().put("did", did).put("on", on)) }
    suspend fun reportPost(id: String, reason: String): String = call("/api/posts/" + enc(id) + "/report", "POST", JSONObject().put("reason", reason))

    suspend fun aiChat(msg: String, history: List<Pair<String, String>>): String {
        val h = JSONArray(); history.forEach { h.put(JSONObject().put("role", it.first).put("content", it.second)) }
        val all = JSONArray(h.toString()).put(JSONObject().put("role", "user").put("content", msg))
        val o = JSONObject(call("/api/ai/chat", "POST", JSONObject().put("message", msg).put("question", msg).put("q", msg).put("prompt", msg).put("text", msg).put("history", h).put("messages", all)))
        for (k in listOf("answer", "reply", "text", "content", "output", "response", "message")) { val v = o.opt(k); if (v is String && v.isNotBlank()) return v }
        return o.optJSONArray("choices")?.optJSONObject(0)?.optJSONObject("message")?.optString("content") ?: ""
    }

    suspend fun aiCaptions(about: String): List<String> { val a = JSONObject(call("/api/milan-ai/caption", "POST", JSONObject().put("about", about))).optJSONArray("captions") ?: JSONArray(); return (0 until a.length()).map { a.getString(it) } }
    suspend fun aiTranslate(text: String, to: String): String = JSONObject(call("/api/milan-ai/translate", "POST", JSONObject().put("text", text).put("to", to))).optString("text")

    suspend fun musicTrending(genre: String = ""): List<MTrack> = musicParse(call("/api/music/trending" + (if (genre.isEmpty()) "" else "?genre=" + enc(genre))))
    suspend fun musicSearch(q: String): List<MTrack> = musicParse(call("/api/music/search?q=" + enc(q)))
    private fun musicParse(s: String): List<MTrack> {
        val a = JSONObject(s).optJSONArray("tracks") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { MTrack(it.optString("id"), it.optString("title"), it.optString("artist"), it.optString("art"), it.optInt("duration"), it.optString("genre")) } }.filter { it.id.isNotEmpty() }
    }
    fun musicStreamUrl(id: String) = "$BASE/api/music/stream/" + enc(id)
    fun musicAudioUrl(id: String) = "$BASE/api/music/audio/" + enc(id)
    suspend fun chamSave(url: String, title: String) { call("/api/chameleon/history", "POST", JSONObject().put("url", url).put("title", title)) }
    suspend fun chamSaveEnc(enc: String): String = JSONObject(call("/api/chameleon/history", "POST", JSONObject().put("enc", enc))).optString("id")
    suspend fun chamHistoryRaw(): org.json.JSONArray = JSONObject(call("/api/chameleon/history")).optJSONArray("items") ?: org.json.JSONArray()
    suspend fun chamHistory(): List<ChamVisit> {
        val a = JSONObject(call("/api/chameleon/history?limit=100")).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { ChamVisit(it.optString("id"), it.optString("url"), it.optString("title"), it.optLong("ms")) } }.filter { it.id.isNotEmpty() && it.url.isNotEmpty() }
    }
    suspend fun chamDelete(id: String) { call("/api/chameleon/history/" + enc(id), "DELETE") }
    suspend fun chamClear() { call("/api/chameleon/history", "DELETE") }
    suspend fun chamNews(): List<ChamNews> {
        val a = JSONObject(call("/api/news")).optJSONArray("items") ?: JSONArray()
        return (0 until a.length()).mapNotNull { i -> a.optJSONObject(i)?.let { ChamNews(it.optString("id"), it.optString("title"), it.optString("source"), it.optString("link"), it.optBoolean("img")) } }.filter { it.id.isNotEmpty() && it.title.isNotEmpty() }
    }
    fun chamNewsImg(id: String) = "$BASE/api/news/img/" + enc(id)
    fun musicYtEmbed(id: String) = "$BASE/api/yt/embed/" + id
    fun musicYtPlayer() = "$BASE/api/yt/player?v=2"
    fun musicYtThumb(id: String) = "$BASE/api/yt/thumb/" + enc(id)
    suspend fun musicYt(q: String): List<MTrack> = ytSearch(q).map { MTrack(it.id, it.title, it.channel, musicYtThumb(it.id), 0, "", "youtube") }
    suspend fun ytSearch(q: String): List<YtSong> { val a = JSONObject(call("/api/yt/search?q=" + enc(q))).optJSONArray("items") ?: JSONArray(); return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { YtSong(it.optString("id"), it.optString("title"), it.optString("channel")) }.filter { it.id.isNotEmpty() } }
    suspend fun auSearch(q: String): List<YtSong> { val arr = JSONObject(call("/api/au/search?q=" + enc(q))).optJSONArray("items") ?: JSONArray(); return (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }.map { YtSong(it.optString("id"), it.optString("title"), it.optString("channel"), src = "au", len = it.optInt("duration")) } }
    suspend fun ytLen(id: String): Int = try { JSONObject(call("/api/yt/len/" + enc(id))).optInt("seconds") } catch (e: Exception) { 0 }
    suspend fun setSong(postId: String, s: YtSong?) { call("/api/posts/" + enc(postId) + "/song", "PUT", JSONObject().put("song", s?.json() ?: JSONObject.NULL)) }

    suspend fun createYtPost(s: YtSong): String = JSONObject(call("/api/posts", "POST", JSONObject().put("text", s.title).put("accessMode", "public").put("youtube", s.json()))).optString("id")

    suspend fun postCount(did: String): Int = JSONObject(call("/api/posts/count?did=" + enc(did))).optInt("posts")
}
