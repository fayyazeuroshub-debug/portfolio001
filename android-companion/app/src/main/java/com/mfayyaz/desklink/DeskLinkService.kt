package com.mfayyaz.desklink

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import org.json.JSONArray
import org.json.JSONObject
import org.webrtc.DataChannel
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import java.nio.ByteBuffer
import java.util.TimeZone

/**
 * The link to the desk, while it is open. A foreground service with its own visible notification, the way Android
 * lets an app stay connected in the background (it is not hidden, and you can stop it from the notification).
 * It answers the desk's pairing code with a WebRTC data channel (encrypted, direct to the browser tab) and sends the
 * filtered notifications (see Notes). Nothing is written to storage; everything is dropped when it stops.
 */
class DeskLinkService : Service() {
    companion object {
        const val OFFER = "offer"
        const val STOP = "com.mfayyaz.desklink.STOP"
        private const val CHANNEL = "link"
        private const val PROMPTS = "open"
        private const val ONGOING = 1

        fun pair(ctx: Context, offerCode: String) {
            val i = Intent(ctx, DeskLinkService::class.java).putExtra(OFFER, offerCode)
            ctx.startForegroundService(i)
        }

        fun stop(ctx: Context) = ctx.startService(Intent(ctx, DeskLinkService::class.java).setAction(STOP))
    }

    private var factory: PeerConnectionFactory? = null
    private var pc: PeerConnection? = null
    private var dc: DataChannel? = null
    private val cleared = mutableSetOf<String>()
    private lateinit var prefs: Prefs

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        prefs = Prefs(this)
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Desk link connection", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(PROMPTS, "Open from the desk", NotificationManager.IMPORTANCE_HIGH))
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) {
            close(sayBye = true)
            stopSelf()
            return START_NOT_STICKY
        }
        goForeground("Pairing with your desk…")
        val offer = intent?.getStringExtra(OFFER)
        if (offer == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        Link.service = this
        try {
            answer(offer)
        } catch (e: Exception) {
            Link.set(Link.State.Error, e.message ?: "That code did not work.")
            close(sayBye = false)
            stopSelf()
        }
        // If Android stops the service, it is not restarted by itself: pairing again is your choice.
        return START_NOT_STICKY
    }

    private fun goForeground(text: String) {
        val stop = PendingIntent.getService(this, 0, Intent(this, DeskLinkService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_upload_done)
            .setContentTitle("Desk link")
            .setContentText(text)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(0, "Disconnect", stop)
            .build()
        val type = if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE else 0
        ServiceCompat.startForeground(this, ONGOING, n, type)
    }

    private fun answer(offerCode: String) {
        val offer = JSONObject(Signal.unpack(offerCode))
        require(offer.optString("r") == "desk") { "That code is not from the desk." }
        val offerSdp = Signal.expand(offer)
        PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(applicationContext).createInitializationOptions())
        val f = PeerConnectionFactory.builder().createPeerConnectionFactory()
        factory = f
        val cfg = PeerConnection.RTCConfiguration(listOf(PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer()))
        cfg.sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
        val conn = f.createPeerConnection(cfg, object : PeerConnection.Observer {
            override fun onIceGatheringChange(s: PeerConnection.IceGatheringState) {
                // All network addresses gathered: the answer code is complete (no trickle; it goes in one QR).
                if (s == PeerConnection.IceGatheringState.COMPLETE) {
                    val sdp = pc?.localDescription?.description ?: return
                    Link.answer = Signal.pack(Signal.compact(sdp, "phone").toString())
                    Link.check = Signal.checkCode(offerSdp, sdp)
                    Link.set(Link.State.Pairing, "Let the desk read this code. Check code ${Link.check} must match the desk.")
                }
            }
            override fun onConnectionChange(s: PeerConnection.PeerConnectionState) {
                when (s) {
                    PeerConnection.PeerConnectionState.FAILED -> lost("The devices could not reach each other. Pair again (same Wi-Fi works best).")
                    PeerConnection.PeerConnectionState.DISCONNECTED, PeerConnection.PeerConnectionState.CLOSED -> lost("The desk closed the link.")
                    else -> {}
                }
            }
            override fun onDataChannel(ch: DataChannel) {
                dc = ch
                ch.registerObserver(object : DataChannel.Observer {
                    override fun onBufferedAmountChange(p0: Long) {}
                    override fun onStateChange() {
                        if (ch.state() == DataChannel.State.OPEN) {
                            Link.answer = null
                            goForeground("Connected to your desk")
                            sendHello()
                        } else if (ch.state() == DataChannel.State.CLOSED) lost("The desk closed the link.")
                    }
                    override fun onMessage(b: DataChannel.Buffer) {
                        val bytes = ByteArray(b.data.remaining())
                        b.data.get(bytes)
                        val text = String(bytes, Charsets.UTF_8)
                        android.os.Handler(mainLooper).post { onDeskMessage(text) }
                    }
                })
            }
            override fun onSignalingChange(p0: PeerConnection.SignalingState?) {}
            override fun onIceConnectionChange(p0: PeerConnection.IceConnectionState?) {}
            override fun onIceConnectionReceivingChange(p0: Boolean) {}
            override fun onIceCandidate(p0: IceCandidate?) {}
            override fun onIceCandidatesRemoved(p0: Array<out IceCandidate>?) {}
            override fun onAddStream(p0: MediaStream?) {}
            override fun onRemoveStream(p0: MediaStream?) {}
            override fun onRenegotiationNeeded() {}
            override fun onAddTrack(p0: RtpReceiver?, p1: Array<out MediaStream>?) {}
        }) ?: throw IllegalStateException("Could not start the link.")
        pc = conn
        Link.set(Link.State.Pairing, "Preparing the phone's code…")
        conn.setRemoteDescription(object : Sdp() {
            override fun onSetSuccess() {
                conn.createAnswer(object : Sdp() {
                    override fun onCreateSuccess(d: SessionDescription) {
                        conn.setLocalDescription(Sdp(), d)
                    }
                }, MediaConstraints())
            }
        }, SessionDescription(SessionDescription.Type.OFFER, offerSdp))
    }

    private fun sendHello() {
        send(
            JSONObject()
                .put("t", "hello").put("v", 1)
                .put("model", "${Build.MANUFACTURER} ${Build.MODEL}")
                .put("android", Build.VERSION.RELEASE)
                .put("sdk", Build.VERSION.SDK_INT)
                .put("zone", TimeZone.getDefault().id)
                .put("access", Link.hasAccess(this))
                .put("apps", prefs.allowed.size)
                .put("privacy", prefs.privacy),
        )
        sendStatusAndNotes()
    }

    /** The desk's state after any change: access, chosen apps, privacy, and the notifications it may show. */
    fun sendStatusAndNotes() {
        if (dc?.state() != DataChannel.State.OPEN) return
        val access = Link.hasAccess(this)
        Link.set(if (access) Link.State.Connected else Link.State.PermissionNeeded, if (access) "Connected. ${prefs.allowed.size} app(s) may send to the desk." else "Notification access is off. Tap Allow notification access.")
        send(JSONObject().put("t", "status").put("access", access).put("apps", prefs.allowed.size).put("privacy", prefs.privacy))
        val active = if (access) Link.listener?.activeNotifications ?: emptyArray() else emptyArray()
        send(JSONObject().put("t", "notes").put("items", if (access) Notes.collect(this, active, prefs, cleared) else JSONArray()))
    }

    private fun onDeskMessage(text: String) {
        val m = try { JSONObject(text) } catch (e: Exception) { return }
        when (m.optString("t")) {
            "privacy" -> {
                prefs.privacy = m.optBoolean("on", true)
                Link.changed()
            }
            "clear" -> {
                Notes.keys.keys.forEach { cleared.add(it) }
                sendStatusAndNotes()
            }
            "open" -> openPrompt(m.optString("id"))
            "bye" -> {
                close(sayBye = false)
                stopSelf()
            }
        }
    }

    /** Android does not let a background app open another app, so the phone shows a prompt you tap. */
    private fun openPrompt(id: String) {
        val key = Notes.keys[id] ?: return
        val sbn = Link.listener?.activeNotifications?.firstOrNull { it.key == key } ?: return
        val n = NotificationCompat.Builder(this, PROMPTS)
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentTitle("Open ${Notes.label(packageManager, sbn.packageName)}")
            .setContentText("Tap to open the notification you picked on the desk")
            .setContentIntent(sbn.notification.contentIntent)
            .setAutoCancel(true)
            .build()
        getSystemService(NotificationManager::class.java).notify(2, n)
    }

    private fun send(o: JSONObject) {
        val ch = dc ?: return
        if (ch.state() != DataChannel.State.OPEN) return
        ch.send(DataChannel.Buffer(ByteBuffer.wrap(o.toString().toByteArray(Charsets.UTF_8)), false))
    }

    private fun lost(why: String) = android.os.Handler(mainLooper).post {
        if (pc == null) return@post
        close(sayBye = false)
        Link.set(Link.State.Error, why)
        stopSelf()
    }

    private fun close(sayBye: Boolean) {
        if (sayBye) send(JSONObject().put("t", "bye"))
        dc?.unregisterObserver()
        dc?.close()
        dc = null
        pc?.close()
        pc = null
        factory?.dispose()
        factory = null
        cleared.clear()
        Notes.keys.clear()
        Link.answer = null
        Link.check = null
        if (Link.service === this) Link.service = null
        if (Link.state != Link.State.Error) Link.set(Link.State.Disconnected, "")
    }

    override fun onDestroy() {
        close(sayBye = true)
        super.onDestroy()
    }

    /** An SdpObserver with nothing to do by default. */
    private open class Sdp : SdpObserver {
        override fun onCreateSuccess(p0: SessionDescription) {}
        override fun onSetSuccess() {}
        override fun onCreateFailure(p0: String?) {}
        override fun onSetFailure(p0: String?) {}
    }
}
