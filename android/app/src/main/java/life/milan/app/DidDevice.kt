package life.milan.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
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
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("milan_did", Context.MODE_PRIVATE)
    fun savedDid(ctx: Context): String = prefs(ctx).getString("did", "") ?: ""
    fun savedName(ctx: Context): String = if (isReady(ctx)) prefs(ctx).getString("name", "") ?: "" else ""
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

    suspend fun ensureEnrolled(ctx: Context) {
        val me = Api.me()
        val did = me.did
        if (!Regex("^did:milan:[0-9a-f]{32}$").matches(did)) return
        if (isReady(ctx) && savedDid(ctx) == did) return
        val pub = withContext(Dispatchers.Default) {
            if (savedDid(ctx).isNotEmpty() && savedDid(ctx) != did) { try { ks().deleteEntry(ALIAS) } catch (e: Exception) { } }
            newKey()
        }
        val kid = Api.registerDevice(b64u(fixed32(pub.w.affineX)), b64u(fixed32(pub.w.affineY)))
        if (kid.isEmpty()) return
        prefs(ctx).edit().putString("did", did).putString("keyId", kid).putString("name", me.name).apply()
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
