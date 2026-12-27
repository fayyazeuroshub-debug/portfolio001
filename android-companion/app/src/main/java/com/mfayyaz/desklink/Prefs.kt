package com.mfayyaz.desklink

import android.content.Context

/**
 * The only things Desk link keeps on the phone: which apps may send to the desk (none at first) and whether privacy
 * mode is on (on at first). No notifications, no history, no desk details.
 */
class Prefs(ctx: Context) {
    private val p = ctx.getSharedPreferences("desklink", Context.MODE_PRIVATE)

    var allowed: Set<String>
        get() = p.getStringSet("allowed", emptySet())!!.toSet()
        set(v) = p.edit().putStringSet("allowed", v).apply()

    var privacy: Boolean
        get() = p.getBoolean("privacy", true)
        set(v) = p.edit().putBoolean("privacy", v).apply()
}
