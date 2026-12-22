# Bunny Sip 🐰💧

Ein süßer Trink Tracker mit Hase. Handy App (Android, iOS), Wear OS Companion und ein kleines Backend für Login und Sync.

| Ordner | Inhalt |
| --- | --- |
| `app/` | Expo App (SDK 58, Expo Router) |
| `shared/` | Gemeinsame Logik für App und Server |
| `server/` | API (Hono, Node 24, SQLite), Deployment über Dokploy |
| `site/` | Landing Page auf GitHub Pages (`docs/landing.md`) |
| `docs/` | Recherche und Plan |

## Entwickeln

```bash
cd app && npm install && npm start       # App
cd server && npm install && npm run dev  # API auf :8787
```

## Releases

Ein Tag wie `001` baut die APK und veröffentlicht sie als GitHub Release. Installierte Apps finden neue Versionen selbst.

## Deployment (Dokploy)

Läuft in Dokploy im Projekt **Bunny Sip** als Application **API**:

* Quelle: GitHub (`MaxGierlachowski/bunny-sip`), Build per `Dockerfile`, Auto Deploy bei jedem Push.
  Neu gebaut wird nur bei Änderungen in `server/`, `shared/` oder am `Dockerfile` (Watch Paths).
* Daten: Volume `bunny-sip-data` auf `/data` (SQLite).
* Umgebung: `BETTER_AUTH_SECRET`, `PUBLIC_URL`, `TRUST_PROXY=true`, `CHATWOOT_*` für das gemeinsame Chatwoot
  (https://support.hosting.home.mxgi.io) und `ANALYTICS_URL`/`ANALYTICS_SECRET` für das gemeinsame OpenPanel
  (https://analytics.hosting.home.mxgi.io/api), siehe `server/README.md`.
* Domain mit Let's Encrypt auf Port 8787, Health Check unter `/api/health`.

Nach dem Merge nach `main` in Dokploy unter Provider den Branch auf `main` umstellen.
Die App bekommt die Server Adresse beim Build über `EXPO_PUBLIC_API_URL` (in CI aus der Repository Variable `API_URL`),
die Uhr über `-PbunnyApiUrl`. In der App lässt sie sich unter Konto, Erweitert ändern.

### Signierschlüssel für Releases

Releases werden mit einem eigenen Upload Key signiert, damit nur ihr Updates ausliefern könnt. Einmalig anlegen und als GitHub Secrets hinterlegen:

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 upload.jks   # Inhalt als Secret ANDROID_KEYSTORE_BASE64
                        # Passwort als Secret ANDROID_KEY_PASSWORD
```

`upload.jks` und das Passwort sicher aufbewahren (Passwortmanager). Ohne diesen Schlüssel lassen sich installierte Apps nicht mehr aktualisieren. Testbuilds ohne Release Nummer nutzen weiterhin den Debug Key.
