package com.mfayyaz.desklink

import android.app.Notification
import android.content.Context
import android.content.pm.PackageManager
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest

/**
 * Turns the notifications now showing on the phone into what the desk may see. Strict by design:
 * only apps you chose; never ongoing/system ones, group summaries, calls or alarms; never anything that looks like a
 * one-time code, password or banking alert; never content an app hides on the lock screen; and with privacy mode on
 * (the default) only the app name, time and count. Nothing is kept: this is worked out again from what is showing.
 */
object Notes {
    private val CODE = Regex("(?i)(\\b(otp|one[- ]?time|verification|verify|passcode|password|pin|security code|2fa|login code|auth)\\b)")
    private val DIGITS = Regex("\\b\\d{4,8}\\b")
    private val BANK = Regex("(?i)\\b(debited|credited|a/c|acct|account no|balance|transaction|upi|iban|card ending|withdrawn|payment of|rs\\.?|pkr)\\b")
    private val SKIP_CATEGORIES = setOf(Notification.CATEGORY_CALL, Notification.CATEGORY_ALARM, Notification.CATEGORY_TRANSPORT, Notification.CATEGORY_SYSTEM, Notification.CATEGORY_SERVICE, Notification.CATEGORY_PROGRESS, "missed_call")

    /** Short ids for the desk, and the phone notification each stands for (in memory only, for "Open on phone"). */
    val keys = mutableMapOf<String, String>()

    fun idOf(key: String): String {
        val h = MessageDigest.getInstance("SHA-256").digest(key.toByteArray())
        return h.take(8).joinToString("") { "%02x".format(it) }
    }

    fun collect(ctx: Context, active: Array<StatusBarNotification>, prefs: Prefs, cleared: Set<String>): JSONArray {
        val allowed = prefs.allowed
        val privacy = prefs.privacy
        val pm = ctx.packageManager
        val kept = active.filter { sbn ->
            val n = sbn.notification
            sbn.packageName in allowed &&
                sbn.packageName != ctx.packageName &&
                (n.flags and (Notification.FLAG_ONGOING_EVENT or Notification.FLAG_FOREGROUND_SERVICE or Notification.FLAG_GROUP_SUMMARY)) == 0 &&
                n.category !in SKIP_CATEGORIES &&
                n.visibility != Notification.VISIBILITY_SECRET &&
                !sensitive(n) &&
                idOf(sbn.key) !in cleared
        }
        val perApp = kept.groupingBy { it.packageName }.eachCount()
        keys.clear()
        val out = JSONArray()
        kept.sortedByDescending { it.postTime }.take(50).forEach { sbn ->
            val n = sbn.notification
            val id = idOf(sbn.key)
            keys[id] = sbn.key
            val o = JSONObject()
                .put("id", id)
                .put("app", label(pm, sbn.packageName))
                .put("time", sbn.postTime)
                .put("count", perApp[sbn.packageName] ?: 1)
            // Content only with privacy mode off, and never what the app keeps off the lock screen.
            if (!privacy && n.visibility != Notification.VISIBILITY_PRIVATE) {
                val x = n.extras
                x.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.take(120)?.let { o.put("title", it) }
                (x.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: x.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.take(400)?.let { o.put("text", it) }
            }
            out.put(o)
        }
        return out
    }

    /** Codes, passwords and banking alerts are dropped whole, whatever app sent them. */
    private fun sensitive(n: Notification): Boolean {
        val x = n.extras
        val t = listOfNotNull(
            x.getCharSequence(Notification.EXTRA_TITLE),
            x.getCharSequence(Notification.EXTRA_TEXT),
            x.getCharSequence(Notification.EXTRA_BIG_TEXT),
        ).joinToString(" ")
        return (CODE.containsMatchIn(t) && DIGITS.containsMatchIn(t)) || t.contains("password", true) || BANK.containsMatchIn(t)
    }

    fun label(pm: PackageManager, pkg: String): String = try {
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (e: PackageManager.NameNotFoundException) {
        pkg
    }
}
