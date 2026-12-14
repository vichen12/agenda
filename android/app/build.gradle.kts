// App de Android de la agenda: abre la agenda web a pantalla completa (Trusted Web Activity,
// con Chrome: micrófono, avisos y sesión como en el navegador) y suma un widget nativo.
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val corrida = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "com.vichen.agenda"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.vichen.agenda"
        minSdk = 24
        targetSdk = 35
        versionCode = corrida
        versionName = "1.0.$corrida"
    }

    // La clave de firma NUNCA va en el repositorio: la arma el workflow (ver .github/workflows/android.yml).
    signingConfigs {
        create("release") {
            storeFile = file(System.getenv("AGENDA_KEYSTORE") ?: "no-existe.jks")
            storePassword = System.getenv("AGENDA_KEYSTORE_PASS")
            keyAlias = System.getenv("AGENDA_KEY_ALIAS") ?: "agenda"
            keyPassword = System.getenv("AGENDA_KEYSTORE_PASS")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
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
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
