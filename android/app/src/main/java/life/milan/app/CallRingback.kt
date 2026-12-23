package life.milan.app

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.concurrent.atomic.AtomicBoolean

/* MILAN-RINGBACK: the caller hears the Indian double ring ("tring-tring") while the other phone rings.
   400 Hz + 450 Hz, 0.4 s on, 0.2 s off, 0.4 s on, 2 s off. Generated in code, no audio file. */
object CallRingback {
    private var cur: AtomicBoolean? = null

    fun start() {
        if (cur?.get() == true) return
        val on = AtomicBoolean(true)
        cur = on
        Thread {
            val rate = 16000
            val min = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
            val t = try {
                AudioTrack.Builder()
                    .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION_SIGNALLING).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                    .setAudioFormat(AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(maxOf(min, rate / 5)).setTransferMode(AudioTrack.MODE_STREAM).build()
            } catch (e: Exception) { null }
            if (t == null) { on.set(false); return@Thread }
            val n = rate * 4 / 10
            val ramp = rate * 0.01
            val tone = ShortArray(n) { i ->
                val s = i.toDouble() / rate
                val fade = minOf(1.0, minOf(i, n - i) / ramp)
                ((Math.sin(2 * Math.PI * 400 * s) + Math.sin(2 * Math.PI * 450 * s)) * 0.25 * fade * Short.MAX_VALUE).toInt().toShort()
            }
            val gapShort = ShortArray(rate * 2 / 10)
            val gapLong = ShortArray(rate * 2)
            val step = rate / 20
            fun feed(a: ShortArray): Boolean {
                var o = 0
                while (o < a.size) { if (!on.get()) return false; val k = minOf(step, a.size - o); t.write(a, o, k); o += k }
                return true
            }
            try {
                t.play()
                while (on.get()) { if (!feed(tone) || !feed(gapShort) || !feed(tone) || !feed(gapLong)) break }
            } catch (e: Exception) { }
            try { t.pause(); t.flush(); t.stop() } catch (e: Exception) { }
            try { t.release() } catch (e: Exception) { }
        }.apply { isDaemon = true; name = "milan-ringback" }.start()
    }

    fun stop() { cur?.set(false); cur = null }
}
