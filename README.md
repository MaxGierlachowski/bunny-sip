# Bunny Sip 🐰💧

Ein süßer Trink Tracker mit Hase. Handy App (Android, iOS), Wear OS Companion und ein kleines Backend für Login und Sync.

| Ordner | Inhalt |
| --- | --- |
| `app/` | Expo App (SDK 58, Expo Router) |
| `shared/` | Gemeinsame Logik für App und Server |
| `server/` | API (Hono, Node 24, SQLite), Deployment über Dokploy |
| `docs/` | Recherche und Plan |

## Entwickeln

```bash
cd app && npm install && npm start       # App
cd server && npm install && npm run dev  # API auf :8787
```

## Releases

Ein Tag wie `001` baut die APK und veröffentlicht sie als GitHub Release. Installierte Apps finden neue Versionen selbst.

## Deployment (Dokploy)

In Dokploy einen Compose Service aus diesem Repository anlegen (`docker-compose.yml`), Domain auf Port 8787 zeigen lassen und `PUBLIC_URL` setzen. Die Daten liegen im Volume `bunny-data`.

### Signierschlüssel für Releases

Releases werden mit einem eigenen Upload Key signiert, damit nur ihr Updates ausliefern könnt. Einmalig anlegen und als GitHub Secrets hinterlegen:

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 upload.jks   # Inhalt als Secret ANDROID_KEYSTORE_BASE64
                        # Passwort als Secret ANDROID_KEY_PASSWORD
```

`upload.jks` und das Passwort sicher aufbewahren (Passwortmanager). Ohne diesen Schlüssel lassen sich installierte Apps nicht mehr aktualisieren. Testbuilds ohne Release Nummer nutzen weiterhin den Debug Key.
