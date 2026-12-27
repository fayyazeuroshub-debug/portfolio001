plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mfayyaz.desklink"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.mfayyaz.desklink"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    // WebRTC (Apache-2.0): the encrypted, direct data channel to the desk.
    implementation("io.getstream:stream-webrtc-android:1.3.8")
    // ZXing (Apache-2.0): scans the desk's pairing code and shows the phone's.
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
}
