# Purchases

Bunny Sip sells Bunny Sip Plus, coin packs and mystery boxes through Google Play and the App Store (RevenueCat). The
build flag `EXPO_PUBLIC_PURCHASES` (`app/src/lib/flags.ts`) switches selling on; CI sets it from the repository variable
`PURCHASES`. Without it (the default, and the APK from GitHub as long as the variable is unset) there is no shop, no
Plus offer, no paywall, no RevenueCat and no Play Billing permission; coins are earned by drinking, quick add in the
Android widget is free, and who already has Plus keeps it. `app/src/features/__tests__/purchases-off.test.tsx` covers
that build, every other test runs with purchases on.

The repository (website, store texts, screenshots, review notes) is ready for the launch with purchases. What is still
open is outside git or needs the owner's details.

## Products

Same ids and prices in App Store Connect, Google Play and RevenueCat (`store/app-store.md`):

| Product | Price |
| --- | --- |
| `plus_yearly` | 29.99 EUR a year, 7 days free |
| `plus_monthly` | 4.99 EUR a month |
| `coins_250`, `coins_700`, `coins_1600` | 1.99, 4.99, 9.99 EUR |
| `box_1`, `box_2`, `box_5` | 1.99, 3.49, 7.99 EUR |

## What the app shows before a purchase

- Paywall step 2 and the Plus sheet: price and period, the 7 day trial, "renews automatically until you cancel", and
  restore, terms, privacy and imprint under the buy button.
- Shop: store prices, the odds of each rarity right under the boxes (the table the server rolls with, `ODDS` in
  `shared/shop.ts`), restore, terms, privacy and imprint. Paid boxes are hidden in Belgium.
- Settings → About links privacy, terms and imprint, also without purchases.

## Before merging the launch pull request

Merging deploys the website (`pages.yml`), so merge only when the store accounts are ready.

1. Fill every `TODO-IMPRINT` in `site/imprint.html`, `site/privacy.html`, `site/terms.html` and
   `site/delete-account.html` (`grep -rn TODO-IMPRINT site`), and add what the owner's country requires: Austria or
   Germany decide the legal wording of the imprint, the liability and governing law clauses in `terms.html` and the
   consent law cited in `privacy.html` (§ 25 TDDDG is German).
2. Set the "Stand" / "Last updated" dates of privacy and terms to the day they go live.

## Turning selling on

1. Business, tax and bank details in both stores, and `REVENUECAT_WEBHOOK_SECRET` on the server (Dokploy).
2. Run the "Store listing" workflow (`store.yml`) with products `on`, set the repository variable `PURCHASES` to `on`
   and build again.
3. Upload the store listing (`store/README.md`). Screenshots come from `e2e/screens.mjs` and `e2e/store-shots.mjs` with
   `EXPO_PUBLIC_PURCHASES=on` (both use 11 February 2027, outside the Christmas season); the App Review screenshots
   for the products, `store/screenshots/ios/review-paywall.png` and `review-shop.png`, are the same web build at
   440×956, scale 3, English, with "App Store" in the fine print like the iPhone app.
4. Store forms: Play content rating (digital purchases, random items), Data safety and App Store age rating (in-app
   purchases, loot boxes), answers in `store/listing.md` and `store/app-store.md`. In App Store Connect add all eight
   products to the version before sending it to review.

To stop selling again, unset `PURCHASES`, run `store.yml` with products `off` and put back the "sells nothing"
texts (commit 58182de shows them).
