package com.mfayyaz.desklink

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Android's notification listener. It runs only after you switch on notification access for Desk link in
 * Android Settings, and it does nothing unless the desk link is connected: then it tells the link that what is
 * showing has changed. It keeps no copy of anything.
 */
class NoteListener : NotificationListenerService() {
    override fun onListenerConnected() {
        Link.listener = this
        Link.changed()
    }

    override fun onListenerDisconnected() {
        if (Link.listener === this) Link.listener = null
        Link.changed()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) = Link.changed()

    override fun onNotificationRemoved(sbn: StatusBarNotification?) = Link.changed()
}
