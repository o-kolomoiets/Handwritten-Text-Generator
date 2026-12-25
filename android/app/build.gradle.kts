plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// номер версии один на весь проект: он живёт в package.json
val v = Regex("\"version\"\\s*:\\s*\"([0-9.]+)\"").find(rootDir.resolve("../package.json").readText())!!.groupValues[1]
val (a, b, c) = v.split(".").map(String::toInt)

android {
    namespace = "io.github.okolomoiets.konspekt"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.github.okolomoiets.konspekt"
        minSdk = 29
        targetSdk = 35
        versionCode = a * 10000 + b * 100 + c
        versionName = v
    }
    // Отладочный ключ лежит в репозитории нарочно: с ним новая сборка ставится поверх старой и конспекты не теряются.
    // Для Google Play подпишите своим ключом.
    signingConfigs {
        create("shared") {
            storeFile = rootDir.resolve("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("shared")
        }
        debug { signingConfig = signingConfigs.getByName("shared") }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("page"))
}

// программа целиком — тот же index.html, что на сайте
val copyPage by tasks.registering(Copy::class) {
    from(rootDir.resolve("../index.html"))
    into(layout.buildDirectory.dir("page"))
}
tasks.named("preBuild") { dependsOn(copyPage) }
