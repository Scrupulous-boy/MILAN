package life.milan.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.math.BigInteger
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec

object DidDevice {
    private const val ALIAS = "milan_did_device"
    private val http = okhttp3.OkHttpClient()
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("milan_did", Context.MODE_PRIVATE)
    fun savedDid(ctx: Context): String = prefs(ctx).getString("did", "") ?: ""
    fun savedName(ctx: Context): String = if (isReady(ctx)) prefs(ctx).getString("name", "") ?: "" else ""
    fun lastError(ctx: Context): String = if (isReady(ctx)) "" else prefs(ctx).getString("err", "") ?: ""
    private fun keyId(ctx: Context): String = prefs(ctx).getString("keyId", "") ?: ""
    private fun ks(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    private fun keyExists(): Boolean = try { ks().containsAlias(ALIAS) } catch (e: Exception) { false }
    fun isReady(ctx: Context): Boolean = savedDid(ctx).isNotEmpty() && keyId(ctx).isNotEmpty() && keyExists()

    private fun b64u(b: ByteArray): String = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)

    private fun fixed32(v: BigInteger): ByteArray {
        val b = v.toByteArray()
        return when {
            b.size == 32 -> b
            b.size > 32 -> b.copyOfRange(b.size - 32, b.size)
            else -> ByteArray(32 - b.size) + b
        }
    }

    private fun derToP1363(der: ByteArray): ByteArray {
        var i = if (der[1].toInt() and 0x80 != 0) 2 + (der[1].toInt() and 0x7f) else 2
        fun readInt(): ByteArray {
            if (der[i].toInt() != 0x02) throw IllegalStateException("bad signature")
            val len = der[i + 1].toInt() and 0xff
            val v = der.copyOfRange(i + 2, i + 2 + len)
            i += 2 + len
            return v
        }
        val r = readInt(); val s = readInt()
        return fixed32(BigInteger(1, r)) + fixed32(BigInteger(1, s))
    }

    private fun newKey(): ECPublicKey {
        val k = ks()
        if (!k.containsAlias(ALIAS)) {
            val g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore")
            g.initialize(
                KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN)
                    .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                    .setDigests(KeyProperties.DIGEST_SHA256).build()
            )
            g.generateKeyPair()
        }
        return ks().getCertificate(ALIAS).publicKey as ECPublicKey
    }

    private fun sign(msg: String): String {
        val key = ks().getKey(ALIAS, null) as PrivateKey
        val s = Signature.getInstance("SHA256withECDSA")
        s.initSign(key); s.update(msg.toByteArray(Charsets.UTF_8))
        return b64u(derToP1363(s.sign()))
    }

    private fun send(method: String, path: String, token: String, body: JSONObject?): String {
        val rb = okhttp3.Request.Builder().url("https://milanlife.in" + path).header("Authorization", "Bearer " + token)
        if (body != null) rb.method(method, body.toString().toRequestBody("application/json".toMediaType())) else rb.get()
        http.newCall(rb.build()).execute().use { r ->
            val t = r.body?.string() ?: ""
            if (!r.isSuccessful) {
                val m = try { JSONObject(t).optString("error") } catch (e: Exception) { "" }
                throw Exception(m.ifEmpty { "Server answered " + r.code })
            }
            return t
        }
    }

    private suspend fun enrollCore(ctx: Context, did: String, name: String, register: suspend (String, String) -> String) {
        if (!Regex("^did:milan:[0-9a-f]{32}$").matches(did)) throw Exception("Your account has no MILAN DID yet.")
        if (isReady(ctx) && savedDid(ctx) == did) return
        val pub = withContext(Dispatchers.Default) {
            if (savedDid(ctx).isNotEmpty() && savedDid(ctx) != did) { try { ks().deleteEntry(ALIAS) } catch (e: Exception) { } }
            newKey()
        }
        val kid = register(b64u(fixed32(pub.w.affineX)), b64u(fixed32(pub.w.affineY)))
        if (kid.isEmpty()) throw Exception("Server did not return a device key.")
        prefs(ctx).edit().putString("did", did).putString("keyId", kid).putString("name", name).remove("err").apply()
    }

    suspend fun enrollWith(ctx: Context, token: String) {
        try {
            withContext(Dispatchers.IO) {
                val raw = JSONObject(send("GET", "/api/auth/me", token, null))
                val u = raw.optJSONObject("user") ?: raw
                enrollCore(ctx, u.optString("did"), u.optString("name")) { x, y ->
                    val jwk = JSONObject().put("kty", "EC").put("crv", "P-256").put("x", x).put("y", y)
                    JSONObject(send("POST", "/api/did/device/register", token, JSONObject().put("publicJwk", jwk))).optString("keyId")
                }
            }
        } catch (e: Exception) { prefs(ctx).edit().putString("err", e.message ?: "DID setup failed.").apply(); throw e }
    }

    suspend fun ensureEnrolled(ctx: Context) {
        try {
            val me = Api.me()
            enrollCore(ctx, me.did, me.name) { x, y -> Api.registerDevice(x, y) }
        } catch (e: Exception) { prefs(ctx).edit().putString("err", niceErr(e, "DID setup failed.")).apply(); throw e }
    }

    suspend fun login(ctx: Context): String {
        val did = savedDid(ctx); val kid = keyId(ctx)
        if (did.isEmpty() || kid.isEmpty() || !keyExists())
            throw Exception("This phone is not set up for DID sign-in yet. Log in with your email and password once, then DID sign-in will work.")
        val nonce = JSONObject(Api.didChallenge(did)).optString("nonce")
        if (nonce.isEmpty()) throw Exception("Could not start DID sign-in. Try again.")
        val sig = withContext(Dispatchers.Default) { sign("milan-did-login:$did:$nonce") }
        val r = JSONObject(Api.didLogin(JSONObject().put("did", did).put("nonce", nonce).put("keyId", kid).put("signature", sig)))
        return r.optString("token").ifEmpty { throw Exception("DID sign-in failed. Try again.") }
    }
}
