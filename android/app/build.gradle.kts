plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The signing key lives outside the repo (C:\Users\Ahmed\x2-keys) and reaches the build as GitHub secrets.
// Every APK must be signed with the same key, or phones refuse to install it over the old one.
val keystorePath: String? = System.getenv("X2_KEYSTORE")
val hasKeystore = keystorePath != null && file(keystorePath).exists()

android {
    namespace = "com.x2gym.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.x2gym.app"
        minSdk = 24
        targetSdk = 34
        // the build takes these from app-version.json (apk.latest), so the app and the version check always agree
        versionCode = (System.getenv("X2_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("X2_VERSION_NAME") ?: "1.0.0"
        buildConfigField("String", "START_URL", "\"https://a7madshiref001-ctrl.github.io/x2-app/member.html\"")
        buildConfigField("String", "APP_HOST", "\"a7madshiref001-ctrl.github.io\"")
        buildConfigField("String", "APP_PATH", "\"/x2-app/\"")
    }

    signingConfigs {
        if (hasKeystore) {
            create("x2") {
                storeFile = file(keystorePath!!)
                storePassword = System.getenv("X2_KEYSTORE_PASSWORD")
                keyAlias = "x2"
                keyPassword = System.getenv("X2_KEYSTORE_PASSWORD")
                storeType = "pkcs12"
            }
        }
    }
    buildFeatures {
        buildConfig = true
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (hasKeystore) signingConfigs.getByName("x2") else signingConfigs.getByName("debug")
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
    implementation("androidx.activity:activity-ktx:1.9.2")
}
