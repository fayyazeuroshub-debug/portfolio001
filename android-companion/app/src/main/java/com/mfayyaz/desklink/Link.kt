package com.mfayyaz.desklink

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationManagerCompat

/** What the app screen shows, shared by the link service, the listener and the screen (main thread only). */
object Link {
    enum class State { Disconnected, Pairing, Connected, PermissionNeeded, Error }

    var state = State.Disconnected
    var detail = ""
    /** The phone's code for the desk to read (while pairing). */
    var answer: String? = null
    var check: String? = null

    var listener: NoteListener? = null
    var service: DeskLinkService? = null

    private val main = Handler(Looper.getMainLooper())
    private val watchers = mutableSetOf<() -> Unit>()

    fun watch(f: () -> Unit) = watchers.add(f)
    fun unwatch(f: () -> Unit) = watchers.remove(f)

    fun set(s: State, d: String = detail) = main.post {
        state = s
        detail = d
        watchers.forEach { it() }
    }

    fun refresh() = main.post { watchers.forEach { it() } }

    /** Notifications or settings changed: the link sends the desk a fresh view (if it is connected). */
    fun changed() = main.post {
        service?.sendStatusAndNotes()
        watchers.forEach { it() }
    }

    /** Notification access is switched on for Desk link in Android Settings. */
    fun hasAccess(ctx: Context) = NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName)
}
