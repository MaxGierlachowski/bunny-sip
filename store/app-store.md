# App Store listing

Texts for App Store Connect (App Information, the version page, In App Purchases, App Privacy). iPhone screenshots
for the 6.9 inch slot (1290×2796) are in `screenshots/ios/`, rendered from the web build with
`SIZE=430x932 SCALE=3 OUT=../store/screenshots/ios node e2e/screens.mjs` (from `app/`, after `npx expo export -p web`).
App Store Connect scales them down for smaller iPhones. iPad is supported (`supportsTablet`), so the iPad 13 inch slot
needs screenshots too, or turn `supportsTablet` off before the first upload.

The iPhone app has no home screen widget, no watch app and no friend notifications yet, so this listing promises none.

- Bundle ID: `io.mxgi.bunnysip`, SKU: `bunnysip` (both stay as they are, exceptions to the `bunny-sip` naming: Apple never
  changes them after the record exists)
- Privacy policy: https://maxgierlachowski.github.io/bunny-sip/privacy.html
- Terms of use (EULA field: "custom" with this URL, or keep Apple's standard EULA): https://maxgierlachowski.github.io/bunny-sip/terms.html
- Imprint: https://maxgierlachowski.github.io/bunny-sip/imprint.html
- Support URL and marketing URL: https://maxgierlachowski.github.io/bunny-sip/
- Primary category: Health & Fitness, secondary: Lifestyle
- Price: free with in-app purchases (below). Content rights: no third party content.

## Deutsch (de-DE)

Name (max. 30):

```text
Bunny Sip: Trink-Tracker
```

Untertitel (max. 30):

```text
Wasser trinken mit einem Hasen
```

Werbetext (max. 170):

```text
Ein Tipp pro Glas, ein Hase, der mitfiebert. Mit Plus kommen legendäre Outfits, Trinkbuddys wie Katze, Lama und Shiba und jeden Monat neue Challenges dazu.
```

Schlüsselwörter (max. 100, mit Komma, ohne Leerzeichen):

```text
wasser,trinken,erinnerung,hydration,tracker,trinkwecker,gesundheit,hase,süß,ziel,glas,flasche,tee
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
• Münzen verdienst du durchs Trinken und gibst sie im Hasenbau aus
• 4 Farbthemen, hell und dunkel

FREUNDE
• Mit Konto: Freunde per E-Mail finden, Fortschritt vergleichen, Münzen schenken und anstupsen

BUNNY SIP PLUS (OPTIONAL)
• Legendäre Outfits, Trinkbuddys (Katze, Lama, Shiba) und Emotes
• Bonuspfad, Monats-Challenges und jeden Monat 150 Münzen
• Jahresabo mit 7 Tagen gratis oder monatlich. Das Abo verlängert sich automatisch und lässt sich jederzeit in den Abo Einstellungen kündigen, spätestens 24 Stunden vor Ablauf. Trinken bleibt immer gratis.

DEINE DATEN
• Zuerst lokal: Alles liegt auf deinem iPhone und funktioniert ohne Internet
• Kein Konto nötig, keine Werbung, Nutzungsdaten nur mit deinem Ja
• Optional: Konto für Sync und Freunde über den Bunny Sip Server. Der Server ist Open Source.

Bunny Sip ist kostenlos und ohne Werbung. Plus, Münzpakete und Mystery Boxen sind optional, die Chancen der Boxen stehen in der App. Die Ziel-Vorschläge sind für gesunde Erwachsene gedacht und ersetzen keinen ärztlichen Rat.

Nutzungsbedingungen: https://maxgierlachowski.github.io/bunny-sip/terms.html
Datenschutz: https://maxgierlachowski.github.io/bunny-sip/privacy.html
```

Neu in dieser Version (max. 4000):

```text
Die erste Version für das iPhone: ein Tipp pro Glas, der Hasenbau mit 19 Outfits, Freunde, vier Farbthemen und Bunny Sip Plus mit legendären Outfits, Trinkbuddys, Emotes, Bonuspfad und Challenges. Trinken bleibt immer gratis.
```

## English (en-US)

Name (max 30):

```text
Bunny Sip: Water Tracker
```

Subtitle (max 30):

```text
Drink water with a cute bunny
```

Promotional text (max 170):

```text
One tap per glass and a bunny that cheers you on. Plus adds legendary outfits, drink buddies like a cat, llama or Shiba, and new challenges every month.
```

Keywords (max 100, comma separated, no spaces):

```text
water,drink,reminder,hydration,tracker,intake,health,habit,bunny,cute,goal,bottle,tea
```

Description (max 4000):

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
• Earn coins by drinking and spend them on anything in the Burrow
• 4 colour themes, light and dark

FRIENDS
• With an account: find friends by e-mail, compare progress, gift coins and send a nudge

BUNNY SIP PLUS (OPTIONAL)
• Legendary outfits, drink buddies (cat, llama, Shiba) and emotes
• Bonus trail, monthly challenges and 150 coins every month
• Yearly with a 7 day free trial or monthly. The subscription renews automatically and can be cancelled any time in your subscription settings, at least 24 hours before the period ends. Drinking stays free forever.

YOUR DATA
• Local first: everything lives on your iPhone and works offline
• No account needed, no ads, usage data only if you say yes
• Optional: an account for sync and friends through the Bunny Sip server. The server is open source.

Bunny Sip is free and without ads. Plus, coin packs and mystery boxes are optional, the odds of the boxes are shown in the app. Goal suggestions are meant for healthy adults and are not medical advice.

Terms of use: https://maxgierlachowski.github.io/bunny-sip/terms.html
Privacy: https://maxgierlachowski.github.io/bunny-sip/privacy.html
```

What's new (max 4000):

```text
The first version for iPhone: one tap per glass, the Burrow with 19 outfits, friends, four colour themes and Bunny Sip Plus with legendary outfits, drink buddies, emotes, a bonus trail and challenges. Drinking stays free forever.
```

## In App Purchases

Created in App Store Connect and attached to no version yet: add all eight to the version before sending it to review
(`docs/purchases.md`). Prices, the same in Google Play: `plus_yearly` 29.99 EUR with 7 days free, `plus_monthly` 4.99,
`coins_250` 1.99, `coins_700` 4.99, `coins_1600` 9.99, `box_1` 1.99, `box_2` 3.49, `box_5` 7.99.

Subscription group `Bunny Sip Plus` (level 1 for both, so switching is a crossgrade):

| Product ID | Type | Name (de / en) | Description (de / en, max 55) |
| --- | --- | --- | --- |
| `plus_yearly` | Auto-renewable, 1 year, introductory offer: free 1 week | Plus jährlich / Plus yearly | Legendäre Outfits, Buddys und Challenges / Legendary outfits, buddies and challenges |
| `plus_monthly` | Auto-renewable, 1 month | Plus monatlich / Plus monthly | Legendäre Outfits, Buddys und Challenges / Legendary outfits, buddies and challenges |
| `coins_250` | Consumable | 250 Münzen / 250 coins | Münzen für den Hasenbau / Coins for the Burrow |
| `coins_700` | Consumable | 700 Münzen / 700 coins | Münzen für den Hasenbau / Coins for the Burrow |
| `coins_1600` | Consumable | 1.600 Münzen / 1,600 coins | Münzen für den Hasenbau / Coins for the Burrow |
| `box_1` | Consumable | 1 Mystery Box / 1 mystery box | Ein zufälliges Outfit, Chancen in der App / A random outfit, odds shown in the app |
| `box_2` | Consumable | 2 Mystery Boxen / 2 mystery boxes | Zwei zufällige Outfits, Chancen in der App / Two random outfits, odds shown in the app |
| `box_5` | Consumable | 5 Mystery Boxen / 5 mystery boxes | Fünf zufällige Outfits, Chancen in der App / Five random outfits, odds shown in the app |

Every product needs a review screenshot: `screenshots/ios/review-paywall.png` for the subscriptions and
`screenshots/ios/review-shop.png` (odds under the boxes) for coins and boxes.

## App Privacy

Tracking: no. Data linked to the user, used only for App Functionality, collected only with the optional account
(purchases also without an account, then under a random RevenueCat id):

- Contact Info: Email Address, Name
- Health & Fitness: Health (weight, activity, drinks)
- Purchases: Purchase History (through RevenueCat)
- Identifiers: User ID (account id, RevenueCat app user id)
- User Content: Customer Support (support chat and feedback, with the e-mail address if someone enters it; no account needed)

Also linked to the user (RevenueCat keeps the analytics id next to its user id), used only for Analytics, collected only
after the user agrees in the app (own OpenPanel server at analytics.hosting.home.mxgi.io, `docs/analytics.md`; no App Tracking Transparency prompt, nothing is shared or combined with
other companies' data):

- Usage Data: Product Interaction
- Purchases: Purchase History
- Identifiers: Device ID (random analytics id)

The privacy manifest in the app says the same (`privacy` in `app/app.config.js`): change both together.

Not collected: location, contacts, diagnostics, advertising data. No push token on iPhone yet.

## Age rating

Answer "none" for violence, sexual content, profanity, horror, drugs, medical or treatment information and real
gambling. Yes for: unrestricted web access no; user generated content no (no free text, friends only see progress);
messaging or chat no; in app purchases yes; loot boxes (paid random items) yes: mystery boxes, odds shown before buying. Aim for 13+, like
Google Play's target audience in `listing.md`.

## App Review notes

```text
No login is needed; every feature except friends, sync and purchases works offline. The optional account (sync, friends, coin packs, mystery boxes) uses our server https://bunny-sip.hosting.home.mxgi.io; you can create an account in the app under Settings > Account. Bunny Sip Plus (yearly with a 7 day free trial, or monthly), coin packs and mystery boxes are sold through StoreKit (RevenueCat). Plus works without an account; coin packs and boxes need one because the server keeps them. To see the paywall: Settings > See Plus, or tap any item with a Plus badge in the Burrow. Price, period, trial and automatic renewal are shown above the buy button; restore, terms, privacy and imprint are linked under every buy button and in Settings. The shop is in Settings > Shop > Coins and mystery boxes; the odds of each rarity are shown right under the boxes, before buying, and every box gives an item the user does not own yet. Paid boxes are hidden in Belgium. Account deletion: Settings > Account > Delete account.
```
