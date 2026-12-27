package com.mfayyaz.desklink

import android.util.Base64
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.util.zip.Deflater
import java.util.zip.Inflater
import org.json.JSONArray
import org.json.JSONObject

/**
 * Pairing codes, the same format as the website (src/components/studio/phoneLink.ts):
 * "MFD1." + base64url(raw deflate(JSON)). The check code is six digits from SHA-256 of both encryption fingerprints.
 */
object Signal {
    private const val PREFIX = "MFD1."
    private const val FLAGS = Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING

    fun pack(json: String): String {
        val d = Deflater(Deflater.DEFAULT_COMPRESSION, true)
        d.setInput(json.toByteArray(Charsets.UTF_8))
        d.finish()
        val out = ByteArrayOutputStream()
        val buf = ByteArray(4096)
        while (!d.finished()) out.write(buf, 0, d.deflate(buf))
        d.end()
        return PREFIX + Base64.encodeToString(out.toByteArray(), FLAGS)
    }

    fun unpack(code: String): String {
        val s = code.trim()
        require(s.startsWith(PREFIX)) { "That is not a desk pairing code." }
        val bytes = Base64.decode(s.removePrefix(PREFIX), FLAGS)
        val inf = Inflater(true)
        inf.setInput(bytes)
        val out = ByteArrayOutputStream()
        val buf = ByteArray(4096)
        while (!inf.finished()) {
            val n = inf.inflate(buf)
            if (n == 0 && (inf.needsInput() || inf.needsDictionary())) break
            out.write(buf, 0, n)
        }
        inf.end()
        return out.toString(Charsets.UTF_8.name())
    }

    /**
     * What a code carries (same as the website's compactSdp): ICE login, fingerprint, DTLS role and IPv4/UDP
     * addresses; the rest of the description is the same for every data-only link and is rebuilt.
     */
    fun compact(sdp: String, role: String): JSONObject {
        val lines = sdp.split(Regex("\\r?\\n"))
        fun get(k: String) = lines.firstOrNull { it.startsWith("a=$k:") }?.substring(k.length + 3)?.trim() ?: ""
        val c = JSONArray()
        lines.filter { it.startsWith("a=candidate:") }
            .map { it.removePrefix("a=candidate:").trim() }
            .filter {
                val f = it.split(' ')
                f.getOrNull(2).equals("udp", ignoreCase = true) && f.getOrNull(4)?.contains(':') == false
            }
            .take(6)
            .forEach { c.put(it) }
        return JSONObject().put("v", 1).put("r", role).put("u", get("ice-ufrag")).put("p", get("ice-pwd"))
            .put("f", get("fingerprint").split(' ').getOrNull(1)?.replace(":", "") ?: "")
            .put("s", get("setup")).put("c", c)
    }

    fun expand(k: JSONObject): String {
        val f = k.optString("f")
        require(k.optString("u").isNotEmpty() && k.optString("p").isNotEmpty() && Regex("^[0-9A-Fa-f]{64}$").matches(f)) { "That code is incomplete." }
        val fp = f.uppercase().chunked(2).joinToString(":")
        val setup = k.optString("s").ifEmpty { if (k.optString("r") == "desk") "actpass" else "active" }
        val c = k.optJSONArray("c") ?: JSONArray()
        val out = mutableListOf(
            "v=0", "o=- ${System.currentTimeMillis()} 2 IN IP4 127.0.0.1", "s=-", "t=0 0",
            "a=group:BUNDLE 0", "a=msid-semantic: WMS",
            "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0",
        )
        for (i in 0 until c.length()) out.add("a=candidate:" + c.getString(i))
        out += listOf("a=ice-ufrag:" + k.getString("u"), "a=ice-pwd:" + k.getString("p"), "a=fingerprint:sha-256 $fp", "a=setup:$setup", "a=mid:0", "a=sctp-port:5000", "a=max-message-size:262144", "")
        return out.joinToString("\r\n")
    }

    private fun fingerprint(sdp: String) = Regex("a=fingerprint:\\S+ (\\S+)").find(sdp)?.groupValues?.get(1)?.uppercase() ?: ""

    fun checkCode(offerSdp: String, answerSdp: String): String {
        val h = MessageDigest.getInstance("SHA-256").digest("${fingerprint(offerSdp)}|${fingerprint(answerSdp)}".toByteArray(Charsets.UTF_8))
        val n = (ByteBuffer.wrap(h, 0, 4).int.toLong() and 0xffffffffL) % 1_000_000L
        val s = n.toString().padStart(6, '0')
        return "${s.substring(0, 3)} ${s.substring(3)}"
    }
}
