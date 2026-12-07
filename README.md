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
