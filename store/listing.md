# Google Play listing

Texts for the Play Console (Grow users → Store presence → Main store listing). Graphics in `graphics/`, phone
screenshots (1080×1920, rendered from the web build with `app/e2e/screens.mjs` at 405×720 and scale 1080/405) in
`screenshots/`.

- Privacy policy: https://maxgierlachowski.github.io/bunny-sip/privacy.html
- Account deletion: https://maxgierlachowski.github.io/bunny-sip/delete-account.html
- Terms of use: https://maxgierlachowski.github.io/bunny-sip/terms.html
- App Store texts: `app-store.md`
- Website: https://maxgierlachowski.github.io/bunny-sip/
- Contact e-mail: play-store@alias.mxgi.io
- Category: Health & Fitness. Tags: Health & Fitness, Lifestyle
- Price: free, no ads; in-app purchases: Bunny Sip Plus (subscription), coin packs and mystery boxes (`docs/plan-plus-christmas.md`)

The Play build (`.github/workflows/play.yml`, `EXPO_PUBLIC_STORE=play`) has no self-updater, so the listing does not
mention updates. The Wear OS app is not part of the Play release yet, so the listing does not promise a watch app.

## Deutsch (de-DE)

Titel (max. 30):

```text
Bunny Sip: Trink-Tracker
```

Kurzbeschreibung (max. 80):

```text
Trink genug Wasser mit einem süßen Hasen: ein Tipp pro Glas, ohne Werbung.
```

Beschreibung (max. 4000):

```text
Bunny Sip ist ein gemütlicher Trink-Tracker: ein Tipp pro Glas, ein Hase, der mitfiebert, und kleine Belohnungen, die jeden Tag motivieren.

SO FUNKTIONIERT'S
• Tipp auf dein Glas: Deine Lieblingsgetränke liegen direkt auf dem Startbildschirm. Wasser, Tee, Kaffee, Saft und mehr.
• Dein Hase reagiert: Morgens durstig, mittags fröhlich, Konfetti, wenn du dein Ziel erreichst.
• Bleib dran: Jeder Zieltag bringt eine Karotte und Münzen. Ein Karotten-Joker rettet einen verpassten Tag.

EIN ZIEL, DAS ZU DIR PASST
• Vorschlag aus Gewicht und Aktivität, in ml oder oz, jederzeit änderbar
• Sanfte Erinnerungen nur, solange du wach bist, und still, wenn du im Plan bist

VERLAUF, DER MOTIVIERT
• Wochenbalken, Karottenkalender, Serien und lustige Statistiken
• Meilensteine wie der erste Schluck oder sieben Tage am Stück schalten Outfits frei

DER HASENBAU
• 19 gemalte Outfits vom Schal bis zum Raumhelm, dazu eine Weihnachtskollektion im Dezember
• 4 Fellfarben, 4 kleine Begleiter und 5 Welten von der Wiese bis zur Sternennacht
• Münzen verdienst du durchs Trinken, alles im Hasenbau ist ohne Geld erreichbar
• 4 Farbthemen, hell und dunkel, und ein Widget für den Startbildschirm

BUNNY SIP PLUS (OPTIONAL)
• Legendäre Outfits, Trinkbuddys (Katze, Lama, Shiba) und Emotes
• Bonuspfad, Monats-Challenges und jeden Monat 150 Münzen
• Schnell-Eintragen direkt im Widget
• Jahresabo mit 7 Tagen gratis oder monatlich, jederzeit kündbar. Trinken bleibt immer gratis.

DEINE DATEN
• Zuerst lokal: Alles liegt auf deinem Handy und funktioniert ohne Internet
• Kein Konto nötig, keine Werbung, Nutzungsdaten nur mit deinem Ja
• Optional: Konto für Sync und Freunde über den Bunny Sip Server. Der Server ist Open Source.

Bunny Sip ist kostenlos. Plus, Münzpakete und Mystery Boxen sind optional, die Chancen stehen in der App. Die Ziel-Vorschläge sind für gesunde Erwachsene gedacht und ersetzen keinen ärztlichen Rat.
```

Versionshinweise (max. 500):

```text
Neu: Bunny Sip Plus mit legendären Outfits, Trinkbuddys, Emotes, Bonuspfad und Challenges. Vier Farbthemen für alle, ein Weihnachtslook bis zum 6. Januar mit Karotten-Lichterkette und Weihnachtskollektion, und Widgets für den Startbildschirm. Trinken bleibt immer gratis.
```

## English (en-US)

Title (max 30):

```text
Bunny Sip: Water Tracker
```

Short description (max 80):

```text
Drink enough water with a cute bunny: one tap per glass and no ads.
```

Full description (max 4000):

```text
Bunny Sip is a cosy water tracker: one tap per glass, a bunny that cheers you on, and tiny rewards that keep you going every day.

HOW IT WORKS
• Tap your cup: your favourite drinks sit right on the home screen. Water, tea, coffee, juice and more.
• Watch your bunny perk up: thirsty in the morning, hopping at noon, throwing confetti when you hit your goal.
• Grow your streak: every goal day earns a carrot and coins. A carrot joker saves a missed day.

A GOAL THAT FITS YOU
• Suggested from your weight and activity, in ml or oz, change it any time
• Gentle reminders only while you are awake, and quiet when you are on track

HISTORY THAT MOTIVATES
• Week bars, a carrot calendar, streaks and fun stats
• Milestones like your first sip or a seven day streak unlock outfits

THE BURROW
• 19 painted outfits, from a scarf to a space helmet, plus a Christmas collection in December
• 4 fur colours, 4 little companions and 5 worlds, from meadow to starry night
• Coins are earned by drinking, everything in the Burrow can be reached without money
• 4 colour themes, light and dark, and a home screen widget

BUNNY SIP PLUS (OPTIONAL)
• Legendary outfits, drink buddies (cat, llama, Shiba) and emotes
• Bonus trail, monthly challenges and 150 coins every month
• Quick add right from the widget
• Yearly with a 7 day free trial or monthly, cancel any time. Drinking stays free forever.

YOUR DATA
• Local first: everything lives on your phone and works offline
• No account needed, no ads, usage data only if you say yes
• Optional: an account for sync and friends through the Bunny Sip server. The server is open source.

Bunny Sip is free. Plus, coin packs and mystery boxes are optional, the odds are shown in the app. Goal suggestions are meant for healthy adults and are not medical advice.
```

Release notes (max 500):

```text
New: Bunny Sip Plus with legendary outfits, drink buddies, emotes, a bonus trail and challenges. Four colour themes for everyone, a Christmas look until 6 January with carrot fairy lights and a Christmas collection, and home screen widgets. Drinking stays free forever.
```

## App content answers (Policy → App content)

- **Privacy policy:** URL above.
- **Ads:** no ads.
- **App access:** all functionality is available without special access. Note for reviewers: no login is needed; the
  optional account (sync, friends) uses the official server `https://bunny-sip.hosting.home.mxgi.io`,
  where reviewers can create an account in the app.
- **Content rating (IARC):** category "Reference, News, or Educational"/utility; no violence, sexuality, language,
  controlled substances, gambling. User interaction: users can interact (friends exchange progress and coins, no free
  text chat), no sharing of location. Digital purchases: yes, including random items (mystery boxes with published
  odds), so the rating shows "In-App Purchases (Includes Random Items)".
- **Target audience:** 13–15, 16–17, 18+ (not designed for children; the bunny is cute, but weight is asked and there
  are social features). "Appeals to children": no.
- **Data safety:** data collected (only with the optional account, user can choose):
  - Personal info → Email address, Name: collected, not shared, optional, account management / app functionality.
  - Health and fitness → Health info (weight, activity, drinks): collected, not shared, optional, app functionality.
  - Device or other IDs → FCM token: collected, not shared, optional, app functionality (friend notifications).
  - Financial info → Purchase history: collected (Plus, coins, boxes; through RevenueCat as a service provider, which
    counts as not shared), required for buyers only, app functionality. Payment details stay with Google Play.
  - Device or other IDs → RevenueCat app user id: collected, not shared, app functionality (purchases).
  - App activity → App interactions: collected only after the user agrees in the app, not shared, optional, analytics
    (own OpenPanel server at analytics.hosting.home.mxgi.io, `docs/analytics.md`).
  - Device or other IDs → random analytics id: collected only after the user agrees, not shared, optional, analytics.
  - Financial info → Purchase history: additionally "analytics".
  - Encrypted in transit: yes. Users can request deletion: yes (in app and the deletion URL above).
  - Account creation: "username/email and password"; deletion URL above.
- **Health apps declaration:** "Nutrition and weight management" / hydration tracking, no medical features.
- **Government, financial, news:** no.
