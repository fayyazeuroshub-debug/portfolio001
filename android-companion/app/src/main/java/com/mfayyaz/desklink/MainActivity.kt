package com.mfayyaz.desklink

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.content.ContextCompat
import com.google.zxing.BarcodeFormat
import com.journeyapps.barcodescanner.BarcodeEncoder
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions

/** Desk link's one screen: access, apps, privacy, pairing and disconnect. */
class MainActivity : AppCompatActivity() {
    private lateinit var prefs: Prefs
    private val update: () -> Unit = { render() }

    private val scan = registerForActivityResult(ScanContract()) { r ->
        val code = r.contents ?: return@registerForActivityResult
        DeskLinkService.pair(this, code)
    }
    private val askNotify = registerForActivityResult(ActivityResultContracts.RequestPermission()) { startScan() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        prefs = Prefs(this)
        findViewById<Button>(R.id.access).setOnClickListener {
            // Only you can switch this on, in Android Settings.
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        findViewById<Button>(R.id.apps).setOnClickListener { chooseApps() }
        findViewById<SwitchCompat>(R.id.privacy).apply {
            isChecked = prefs.privacy
            setOnCheckedChangeListener { _, on ->
                prefs.privacy = on
                Link.changed()
            }
        }
        findViewById<Button>(R.id.scan).setOnClickListener {
            // Android 13+: the link's own "connected" notification needs this permission to show.
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                askNotify.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else startScan()
        }
        findViewById<Button>(R.id.copy).setOnClickListener {
            val code = Link.answer ?: return@setOnClickListener
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Desk link code", code))
            Toast.makeText(this, "Code copied. Paste it on the desk.", Toast.LENGTH_SHORT).show()
        }
        findViewById<Button>(R.id.stop).setOnClickListener { DeskLinkService.stop(this) }
    }

    private fun startScan() {
        scan.launch(ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt("Scan the code on the desk").setBeepEnabled(false).setOrientationLocked(false))
    }

    override fun onResume() {
        super.onResume()
        Link.watch(update)
        // Notification access may have just been switched on or off in Settings.
        Link.changed()
        render()
    }

    override fun onPause() {
        Link.unwatch(update)
        super.onPause()
    }

    /** Launchable apps, none ticked at first; only ticked ones may send to the desk. */
    private fun chooseApps() {
        val pm = packageManager
        val apps = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            .map { it.activityInfo.packageName }
            .distinct()
            .filter { it != packageName }
            .map { it to Notes.label(pm, it) }
            .sortedBy { it.second.lowercase() }
        val chosen = prefs.allowed.toMutableSet()
        AlertDialog.Builder(this)
            .setTitle("Apps that may send to the desk")
            .setMultiChoiceItems(apps.map { it.second }.toTypedArray(), apps.map { it.first in chosen }.toBooleanArray()) { _, i, on ->
                if (on) chosen.add(apps[i].first) else chosen.remove(apps[i].first)
            }
            .setPositiveButton("Save") { _, _ ->
                prefs.allowed = chosen
                Link.changed()
            }
            .setNeutralButton("None") { _, _ ->
                prefs.allowed = emptySet()
                Link.changed()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun render() {
        val access = Link.hasAccess(this)
        val state = when {
            Link.state == Link.State.Connected && !access -> Link.State.PermissionNeeded
            else -> Link.state
        }
        findViewById<TextView>(R.id.state).text = when (state) {
            Link.State.Disconnected -> "Disconnected"
            Link.State.Pairing -> "Pairing"
            Link.State.Connected -> "Connected"
            Link.State.PermissionNeeded -> "Permission needed"
            Link.State.Error -> "Error"
        }
        findViewById<TextView>(R.id.detail).text = when {
            !access -> "Notification access is off. Desk link cannot see any notifications until you switch it on."
            prefs.allowed.isEmpty() -> "No apps chosen: nothing is sent to the desk."
            Link.detail.isNotEmpty() -> Link.detail
            else -> "Open the phone on your desk in the browser and choose Connect phone, then scan its code."
        }
        findViewById<Button>(R.id.access).text = if (access) "Notification access is on (change)" else "Allow notification access"
        findViewById<Button>(R.id.apps).text = if (prefs.allowed.isEmpty()) "Choose apps (none chosen)" else "Choose apps (${prefs.allowed.size} chosen)"
        val linked = state == Link.State.Connected || state == Link.State.PermissionNeeded || state == Link.State.Pairing
        findViewById<Button>(R.id.scan).visibility = if (linked) View.GONE else View.VISIBLE
        findViewById<Button>(R.id.stop).visibility = if (linked) View.VISIBLE else View.GONE
        val code = Link.answer
        val qr = findViewById<ImageView>(R.id.qr)
        if (code != null && state == Link.State.Pairing) {
            qr.setImageBitmap(BarcodeEncoder().encodeBitmap(code, BarcodeFormat.QR_CODE, 900, 900))
            qr.visibility = View.VISIBLE
            findViewById<Button>(R.id.copy).visibility = View.VISIBLE
        } else {
            qr.setImageDrawable(null)
            qr.visibility = View.GONE
            findViewById<Button>(R.id.copy).visibility = View.GONE
        }
        findViewById<TextView>(R.id.check).text = Link.check?.let { "Check code $it" } ?: ""
    }
}
