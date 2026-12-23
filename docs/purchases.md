# Purchases are off

Bunny Sip sells nothing for now. The build flag `EXPO_PUBLIC_PURCHASES` (`app/src/lib/flags.ts`) is off by default: no
shop, no Plus offers, no paywall, no RevenueCat, no Play Billing permission. Coins are still earned by drinking, quick
add in the Android widget is free, and who already has Plus keeps it.

The products keep their texts and prices in App Store Connect, Google Play and RevenueCat. In Google Play they are
inactive (`store.yml`, `play-products-off`), in App Store Connect they are attached to no version.

## Turning them on

1. Business, tax and bank details in both stores, and `REVENUECAT_WEBHOOK_SECRET` on the server (Dokploy).
2. Run `store.yml` with `play-products-on`, set the repository variable `PURCHASES` to `on` and build again.
3. Bring back the Plus texts and screenshots: `git log -- store/metadata` shows the commit that removed them. For new
   screenshots run `e2e/screens.mjs` and `e2e/store-shots.mjs` with `EXPO_PUBLIC_PURCHASES=on`.
4. Remove `hidden` from the Plus parts of `site/index.html` and the "currently sells nothing" lines in
   `site/privacy.html` and `site/terms.html`.
5. Store forms: Play content rating (digital purchases, random items), Data safety and App Store age rating. In App Store
   Connect add the products to the version before sending it to review.
