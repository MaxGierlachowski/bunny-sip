plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// Release number from CI (001, 002, ...), the same tag as the phone APK. The watch adds 1,000,000 to its
// versionCode so phone and watch builds of io.mxgi.bunnysip never collide.
val releaseNumber = providers.environmentVariable("BUNNY_RELEASE").orNull?.toIntOrNull() ?: 1
val apiUrl = providers.gradleProperty("bunnyApiUrl").orNull.orEmpty().trimEnd('/')
val uploadStore = providers.environmentVariable("ANDROID_UPLOAD_STORE_FILE").orNull

android {
    namespace = "app.bunnysip.wear"
    // Current AndroidX (Compose 1.13) needs compileSdk 37.1+. targetSdk stays 36.
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        applicationId = "io.mxgi.bunnysip"
        minSdk = 30
        targetSdk = 36
        versionCode = 1_000_000 + releaseNumber
        versionName = "%03d".format(releaseNumber)
        buildConfigField("String", "API_URL", "\"$apiUrl\"")
    }

    signingConfigs {
        // The well known React Native debug key, the same the phone app uses, so updates install over each other.
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
        if (uploadStore != null) create("upload") {
            storeFile = file(uploadStore)
            storePassword = System.getenv("ANDROID_UPLOAD_STORE_PASSWORD")
            keyAlias = System.getenv("ANDROID_UPLOAD_KEY_ALIAS") ?: "upload"
            keyPassword = System.getenv("ANDROID_UPLOAD_KEY_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("upload") ?: signingConfigs.getByName("debug")
        }
    }

    androidResources {
        localeFilters += listOf("en", "de")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.activity.compose)
    implementation(libs.wear.compose.material3)
    implementation(libs.wear.compose.foundation)
    implementation(libs.tiles)
    implementation(libs.protolayout)
    implementation(libs.protolayout.expression)
    implementation(libs.protolayout.material3)
    implementation(libs.complications.data.source)
    implementation(libs.work.runtime)
    implementation(libs.datastore)
    implementation(libs.concurrent.futures)
    implementation(libs.coroutines.android)
    implementation(libs.serialization.json)
    implementation(libs.okhttp)
    debugImplementation(libs.compose.ui.tooling)
    debugImplementation(libs.wear.compose.ui.tooling)

    testImplementation(libs.junit)
    testImplementation(libs.coroutines.test)
    testImplementation(libs.mockwebserver)
}
