# Desk link (Android companion)

Shows notifications from apps you choose on your Android phone in the desk phone panel of your portfolio, in your
own browser tab only. Separate from the website: nothing here is built or deployed with it.

## What it does and does not do

- Sends only notifications from the apps you tick (none at first).
- Privacy mode is on at first: the desk gets the app name, time and count, never the text.
- Never sends: anything that looks like a one-time code or password, banking or payment alerts, calls and missed calls,
  alarms, ongoing/system notifications, or content an app hides on the lock screen. Pick only apps you are happy to
  show; these filters are a safety net, not a guarantee.
- Never reads contacts, call history, SMS, files, location or other device data.
- Stores no notifications and no history. Only two settings are kept on the phone: the chosen apps and privacy mode.
  Disconnecting drops everything in memory on both sides.
- Does not mirror the screen. "Open on phone" puts a tap-to-open prompt on the phone, because Android does not let a
  background app open other apps by itself.

## Where the data goes

Phone → your browser tab, directly, over an encrypted WebRTC data channel (DTLS). There is no relay server and no
storage. To find each other across networks, both sides ask a public STUN server (`stun.l.google.com`) for their own
network address; it sees IP addresses only, never content. On the same Wi-Fi the connection is local. Some mobile or
office networks block direct connections: then pairing fails (no relay is used).

## Build and install

Needs: Android Studio (or the Android SDK command-line tools), JDK 17, the phone with USB debugging on.

1. Open this folder (`android-companion`) in Android Studio. Let it download Gradle and the libraries on the first
   sync (AndroidX, `io.getstream:stream-webrtc-android` 1.3.8, `com.journeyapps:zxing-android-embedded` 4.3.0, all
   Apache-2.0).
2. Connect the phone by USB, allow debugging, and press Run. (Command line: `gradlew installDebug`, after Android
   Studio has created the Gradle wrapper.)

## Use

1. In Desk link: tap **Allow notification access** and switch it on for Desk link in Android Settings.
2. Tap **Choose apps** and tick the apps that may send to the desk. Leave privacy mode on unless you want message text.
3. On the computer: open the portfolio once with `#desk-phone-owner` at the end of the address (this shows the
   Connect phone panel in that browser only; `#desk-phone-visitor` hides it again). Select the desk phone and choose
   **Connect phone**.
4. In Desk link tap **Scan desk code** and scan the code on the screen. The phone then shows its own code: let the
   computer's camera read it (**Scan phone code**), or tap **Copy code as text** and paste it on the desk.
5. Both screens show a check code; they must match.
6. **Disconnect** on either side ends the link. **Revoke** on the desk also stops the phone's link service. Closing the
   desk panel disconnects too.

## Android limits

- The link runs as a foreground service with a visible "Desk link" notification; that is how Android allows an app
  to stay connected in the background. Some phones (including ColorOS) may still stop it to save battery. If that
  happens, pair again; you can allow Desk link to run in the background in the phone's battery settings if you wish.
- Each connection needs a new pairing (two codes). There is no permanent pairing to steal.
