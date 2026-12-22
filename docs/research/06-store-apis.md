# Bunny Sip: Native store purchases implementation reference (App Store + Google Play)

Research date: 2026-12-14. Scope: direct StoreKit 2 / Play Billing integration (no RevenueCat) for an Expo SDK 58 (RN 0.88) app with a Hono server on Node 24 (`node:sqlite`) and our own accounts (Better Auth).
Products: auto-renewable "Plus" (yearly with 7 day free trial, monthly; one group), consumable coin packs, consumable mystery box packs (rolled server side, published odds).

Sources are official docs fetched on the research date unless marked [3rd party]. Facts marked "verified" were read in the package source or the docs JSON. Legal parts are not legal advice.

---

## 0. TL;DR decisions

1. **Client library: `expo-iap` 6.7.3** (Expo Module, config plugin, validated on SDK 58 / RN 0.88, StoreKit 2 + Play Billing 9.1.0). Same API as `react-native-iap` 17.6.2, which needs Nitro Modules and is meant for bare RN.
2. **Server: `@apple/app-store-server-library` 3.1.0** for JWS verification and App Store Server API calls. **`@googleapis/androidpublisher` 42.5.0** (or plain `fetch` + `google-auth-library` 11.4.0) for the Play Developer API.
3. **The server is the source of truth.** The app sends the Apple JWS (`purchase.purchaseToken` on iOS) or the Play `purchaseToken` to `POST /purchases/verify`. The server verifies it, grants once (idempotent on `transactionId` / `purchaseToken`), then finishes it: Apple `Finish Transaction` or client `finish()`; Google `acknowledge` or `consume` from the server.
4. **Link purchases to users** with a per-user random UUID (`users.store_uuid`), sent as Apple `appAccountToken` and Google `obfuscatedAccountId`. It is not PII and is valid for both (UUID, 36 chars, under 64).
5. **Webhooks:** App Store Server Notifications V2 at `POST /webhooks/apple`. Google RTDN through a Cloud Pub/Sub push subscription with OIDC auth at `POST /webhooks/google`. Both only trigger a re-fetch of the authoritative state.
6. **Android GitHub APK:** Play Billing does not work for normal users in an APK that was not installed from Play. A Play-distributed build must not self-update. You need two Android variants (see 3.6).
7. **Server URL is user-configurable in the app.** Purchases must always go to the official purchase API, because only it holds the store keys. Hide the shop when a custom server is set, or send purchase calls to a fixed URL.

---

## 1. Apple (StoreKit 2 + App Store Server API)

### 1.1 Purchase flow (StoreKit 2)

- `let result = try await product.purchase(options: [.appAccountToken(uuid)])` returns a `Product.PurchaseResult`:
  - `.success(VerificationResult<Transaction>)`, which is `.verified(tx)` or `.unverified(tx, error)`.
  - `.pending` (Ask to Buy or SCA). The transaction arrives later through `Transaction.updates`.
  - `.userCancelled`.

  Source: https://developer.apple.com/documentation/storekit/product/purchaseresult
- **`Transaction.updates`**: start listening at app launch. "If your app has unfinished transactions, the updates listener receives them once, immediately after the app launches." It also emits Ask to Buy approvals, offer code redemptions, App Store purchases, purchases on other devices, refunds and revocations (`revocationDate` set). https://developer.apple.com/documentation/storekit/transaction/updates
- **`transaction.finish()`**: "Call finish() to complete a transaction after you deliver the purchased content". https://developer.apple.com/documentation/storekit/transaction/finish()
- **`Transaction.unfinished`** lists the transactions still to process. **`Transaction.all`** includes unfinished consumables, finished consumables only if refunded or revoked, non-consumables, all subscription renewals and Family Sharing items. Finished consumables are excluded unless `SKIncludeConsumableInAppPurchaseHistory = true` in Info.plist. Keep the default and reconcile consumables on the server. https://developer.apple.com/documentation/storekit/transaction/all

### 1.2 appAccountToken (link to our user)

- Set it with `Product.PurchaseOption.appAccountToken(_ token: UUID)`. It is returned unchanged in `Transaction.appAccountToken` and in the server JWS `appAccountToken` field. https://developer.apple.com/documentation/storekit/product/purchaseoption/appaccounttoken(_:)
- It **must be a UUID**. A non-UUID string comes back as `null` silently ([3rd party] openiap docs, consistent with the `UUID` type).
- It is also present in `JWSRenewalInfoDecodedPayload.appAccountToken`, so renewals keep it.
- **Set App Account Token** (App Store Server API 1.16): `PUT https://api.storekit.apple.com/inApps/v1/transactions/{originalTransactionId}/appAccountToken` with body `{ "appAccountToken": "<uuid>" }`.
  - Use it for purchases made outside the app (offer codes) or to **move a subscription to another of our accounts**.
  - For subscriptions it applies to the current and future renewals, not past ones. It survives upgrades and crossgrades.
  - It is **not supported for `FAMILY_SHARED`** transactions.
  - Library: `client.setAppAccountToken(originalTransactionId, { appAccountToken })`.

  https://developer.apple.com/documentation/appstoreserverapi/set-app-account-token

### 1.3 Entitlements, restore, automatic restore

- **`Transaction.currentEntitlements`** emits the latest transaction for each non-consumable, and for each auto-renewable subscription whose `RenewalState` is `subscribed` or `inGracePeriod`. It excludes refunded or revoked products and all consumables. https://developer.apple.com/documentation/storekit/transaction/currententitlements
- **Restore happens automatically:** "When users reinstall your app or download it on a new device, the app automatically has all transactions available to it upon initial launch. There's no need for users to ask your app to restore transactions." https://developer.apple.com/documentation/storekit/appstore/sync()
- **`AppStore.sync()`** "displays a system prompt that asks users to authenticate … Call this function only in response to an explicit user action". Use it only behind the Restore button. Never call it on app start.
  - expo-iap: `restorePurchases()` calls `AppStore.sync()` on iOS, so call it only from the button.
  - On start, use `getAvailablePurchases()` / `getActiveSubscriptions()`, which read `currentEntitlements` without a prompt.
- **`Product.SubscriptionInfo.RenewalState`** values are `subscribed`, `expired`, `inBillingRetryPeriod`, `inGracePeriod` and `revoked`. Only `subscribed` and `inGracePeriod` give access. https://developer.apple.com/documentation/storekit/product/subscriptioninfo/renewalstate

### 1.4 Intro offer (7 day free trial) eligibility

- "Customers can redeem one introductory offer per subscription group." https://developer.apple.com/app-store/subscriptions/
- `await product.subscription?.isEligibleForIntroOffer` covers the product and any subscription in the same group. It can be `true` even without a configured offer. https://developer.apple.com/documentation/storekit/product/subscriptioninfo/iseligibleforintrooffer
  - expo-iap: `isEligibleForIntroOfferIOS(groupId)`.
- Paywall rule: show "7 Tage gratis" only when eligible. Otherwise show the plain yearly price.
- Optional server override: `Product.PurchaseOption.introductoryOfferEligibility(compactJWS:)`, back-deployed to iOS 15. expo-iap exposes it as `compactJWS` on `RequestSubscriptionIosProps`.
- Because yearly and monthly are in **one group**, a former monthly subscriber is not eligible for the yearly trial. This matches the plan.

### 1.5 Family Sharing

- It applies only to auto-renewable subscriptions and non-consumables, never to consumables. Turning it on in App Store Connect **can't be undone**. https://developer.apple.com/app-store/subscriptions/
- Each family member gets their own transactions with `inAppOwnershipType = "FAMILY_SHARED"`. The notifications are `SUBSCRIBED` (`INITIAL_BUY` or `RESUBSCRIBE`) when access starts and `REVOKE` when it ends. https://developer.apple.com/documentation/storekit/supporting-family-sharing-in-your-app
- Family transactions don't carry the family member's `appAccountToken`, and `setAppAccountToken` doesn't work on them. Link them to the Bunny Sip account that posts the JWS from its device.
- Recommendation: **leave Family Sharing off at launch** (it is irreversible). Revisit later as a growth lever.

### 1.6 Refunds, revocation, billing retry, grace period

- **Refunds:** `REFUND` notification (consumable, non-consumable, auto-renewable). The transaction gets `revocationDate`, `revocationReason`, `revocationType` and `revocationPercentage`. `REFUND_REVERSED` re-grants. `REFUND_DECLINED` is informational.
- **`CONSUMPTION_REQUEST`:** Apple asks for consumption data on a consumable refund request. Answer with **Send Consumption Information**: `PUT /inApps/v2/transactions/consumption/{transactionId}` (API 1.19). Library: `client.sendConsumptionInformation(transactionId, { customerConsented, deliveryStatus, sampleContentProvided, consumptionPercentage?, refundPreference? })`. `deliveryStatus` is `DELIVERED` or `UNDELIVERED_*`; `refundPreference` is `DECLINE`, `GRANT_FULL` or `GRANT_PRORATED`. Only send it if the customer consented.
- **Revocation:** `REVOKE` (family member lost access). The client sees it in `Transaction.updates` as a transaction with `revocationDate`.
- **Billing retry:** "When a subscription renewal fails, Apple attempts to recover it for 60 days." https://developer.apple.com/app-store/subscriptions/
  - Notifications: `DID_FAIL_TO_RENEW`, with subtype `GRACE_PERIOD` if grace is on.
  - `DID_RENEW` with subtype `BILLING_RECOVERY` when recovered.
  - `GRACE_PERIOD_EXPIRED`.
  - `EXPIRED` with subtype `BILLING_RETRY`.
- **Billing Grace Period:** 3, 16 or 28 days. It applies either to "all renewals (existing paid renewals and free offers transitioning to paid renewals)" or only to paid renewals. Access continues during grace (`gracePeriodExpiresDate` in renewal info). Turn it on, for all renewals, so a trial that fails to convert keeps access during grace.
  - Schedule 2, 3.8(c) obliges you to "fulfill the offer during the entire subscription period … including any Billing Grace Period You authorize".

### 1.7 App Store Server Notifications V2

- **Setup:** App Store Connect > App > App Information > App Store Server Notifications. Set a production URL and an optional sandbox URL (they can be the same) and choose **Version 2**.
  - TLS 1.2+. The port must be 443 or 1024 or higher.
  - Optional IP allow list: `17.0.0.0/8`.

  https://developer.apple.com/documentation/appstoreservernotifications/enabling-app-store-server-notifications
- **Body:** `{ "signedPayload": "<JWS>" }`. Decoded with `verifier.verifyAndDecodeNotification(signedPayload)`, it gives `ResponseBodyV2DecodedPayload { notificationType, subtype, notificationUUID, data: { environment, appAppleId, bundleId, bundleVersion, signedTransactionInfo, signedRenewalInfo, status, consumptionRequestReason }, version, signedDate, summary }`. Decode the inner JWS with `verifyAndDecodeTransaction` and `verifyAndDecodeRenewalInfo`.
- **Response:** HTTP 200 to 206 means success. Any 4xx or 5xx triggers a retry: "For version 2 notifications, it retries five times, at 1, 12, 24, 48, and 72 hours after the previous attempt." **The sandbox doesn't retry.**
  - Recovery: **Get Notification History**, `POST /inApps/v1/notifications/history` (180 days of history, 30 in sandbox). Library: `getNotificationHistory(paginationToken, { startDate, endDate, notificationType?, transactionId?, onlyFailures? })`.

  https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications
- **Types relevant to us** (https://developer.apple.com/documentation/appstoreservernotifications/notificationtype):

| Event | notificationType / subtype | Action |
|---|---|---|
| Consumable bought (also offer-code redemption) | `ONE_TIME_CHARGE` | Grant coins or boxes if not yet granted (key `transactionId`), then call Finish Transaction |
| First subscribe (trial start too) | `SUBSCRIBED` / `INITIAL_BUY` | Upsert the subscription, set Plus |
| Resubscribe after expiry | `SUBSCRIBED` / `RESUBSCRIBE` | Same |
| Renewal | `DID_RENEW` (subtype `BILLING_RECOVERY` after retry) | Extend `expires_at` |
| Auto-renew off or on | `DID_CHANGE_RENEWAL_STATUS` / `AUTO_RENEW_DISABLED` or `_ENABLED` | Set `auto_renew` (used for win-back) |
| Plan change | `DID_CHANGE_RENEWAL_PREF` / `UPGRADE`, `DOWNGRADE` | Update the product (yearly and monthly at the same level is a crossgrade at the next renewal) |
| Payment failed | `DID_FAIL_TO_RENEW` (subtype `GRACE_PERIOD`) | Set `grace` or `billing_retry` |
| Grace ended | `GRACE_PERIOD_EXPIRED` | Remove access (still in retry) |
| Expired | `EXPIRED` / `VOLUNTARY`, `BILLING_RETRY`, `PRICE_INCREASE`, `PRODUCT_NOT_FOR_SALE` | Remove access |
| Refund | `REFUND` / `REFUND_REVERSED` | Revoke or re-grant, claw back coins |
| Refund data request | `CONSUMPTION_REQUEST` | `sendConsumptionInformation` |
| Family lost access | `REVOKE` | Revoke |
| Offer redeemed | `OFFER_REDEEMED` | Refresh state |
| Test | `TEST` | Log |

- Idempotency key: `notificationUUID`. To order events, use `signedDate`, or better, **re-fetch** the current state with `getAllSubscriptionStatuses(originalTransactionId)` instead of trusting arrival order.

### 1.8 App Store Server API essentials

- Base URLs: `https://api.storekit.apple.com` and `https://api.storekit-sandbox.apple.com`. These have been the recommended domains since 2026-05-05; the old `*.itunes.apple.com` domains still work. `/inApps` is case-sensitive. https://developer.apple.com/documentation/appstoreserverapi
- Auth: an ES256 JWT signed with the In-App Purchase key. The library creates it.
- Endpoints (verified paths):

| Purpose | Endpoint | Library method |
|---|---|---|
| Transaction info | `GET /inApps/v1/transactions/{transactionId}` | `getTransactionInfo(transactionId)` returns `{ signedTransactionInfo }` |
| All subscription statuses | `GET /inApps/v1/subscriptions/{anyTransactionId}?status=1&status=4` | `getAllSubscriptionStatuses(id, [Status.ACTIVE, Status.BILLING_GRACE_PERIOD])` returns `data[].lastTransactions[] { originalTransactionId, status, signedTransactionInfo, signedRenewalInfo }` |
| History | `GET /inApps/v2/history/{anyTransactionId}` | `getTransactionHistory(id, revision, request, GetTransactionHistoryVersion.V2)` |
| **Finish Transaction** (new in API 1.20, 2026-04-13) | `POST /inApps/v1/transactions/{transactionId}/finish` | `finishTransaction(transactionId)` |
| Set app account token | `PUT /inApps/v1/transactions/{originalTransactionId}/appAccountToken` | `setAppAccountToken(otid, { appAccountToken })` |
| Consumption info | `PUT /inApps/v2/transactions/consumption/{transactionId}` | `sendConsumptionInformation(...)` |
| Notification history | `POST /inApps/v1/notifications/history` | `getNotificationHistory(...)` |
| Test notification | `POST /inApps/v1/notifications/test` | `requestTestNotification()` |

  `Status` enum: `ACTIVE = 1`, `EXPIRED = 2`, `BILLING_RETRY = 3`, `BILLING_GRACE_PERIOD = 4`, `REVOKED = 5`.
- **Finish Transaction** doc: "If you manage entitlement logic on your server, your server can call Finish Transaction after it finishes providing the customer with the new content. If you call finish() in your app, there's no need to call the Finish Transaction endpoint". https://developer.apple.com/documentation/appstoreserverapi/finish-transaction
- **Environment rule:** call the endpoint in the environment that created the transaction (`environment` in the JWS). If you don't know it, try production first and fall back to sandbox on error `4040010`.
- **JWSTransactionDecodedPayload fields we use:**
  - `transactionId`, `originalTransactionId`, `webOrderLineItemId`
  - `bundleId`, `productId`, `subscriptionGroupIdentifier`
  - `purchaseDate`, `originalPurchaseDate`, `expiresDate`
  - `quantity`
  - `type`: "Auto-Renewable Subscription", "Consumable", "Non-Consumable" or "Non-Renewing Subscription"
  - `inAppOwnershipType`: `PURCHASED`, `FAMILY_SHARED` or `ASSIGNED`
  - `appAccountToken`
  - `offerType`, `offerDiscountType` (`FREE_TRIAL`, ...), `offerPeriod`
  - `revocationDate`, `revocationReason`, `revocationType`
  - `environment` (`Sandbox` or `Production`)
  - `transactionReason` (`PURCHASE` or `RENEWAL`)
  - `storefront`, `signedDate`, `appTransactionId`

  Don't use `price` or `currency` for accounting. https://developer.apple.com/documentation/appstoreserverapi/jwstransactiondecodedpayload
- **JWSRenewalInfoDecodedPayload fields:** `autoRenewStatus`, `autoRenewProductId`, `expirationIntent`, `isInBillingRetryPeriod`, `gracePeriodExpiresDate`, `renewalDate`, `appAccountToken`, `eligibleWinBackOfferIds`.

### 1.9 Official Node library: `@apple/app-store-server-library`

- npm `@apple/app-store-server-library`, **latest 3.1.0** (published 2026-05-06). Repo: https://github.com/apple/app-store-server-library-node. Docs: https://apple.github.io/app-store-server-library-node/
  - 3.1.0 adds API v1.20 (Finish Transaction) and v1.21.
  - 3.0.0 renamed `ConsumptionRequest` to V2, which was a breaking change.
  - Only the latest major version gets updates.
  - Dependencies: `jsonwebtoken`, `jsrsasign`, `node-fetch@2`. CommonJS with type definitions. It works from Node 24 ESM: `import { SignedDataVerifier, AppStoreServerAPIClient, Environment } from '@apple/app-store-server-library'`.
- **Required secrets and config:**
  - **In-App Purchase key** (`SubscriptionKey_<KEYID>.p8`): App Store Connect > Users and Access > Integrations > In-App Purchase. Needs the Admin role. The same page shows the **Issuer ID**. You need the **Key ID** too.
  - **Bundle ID**, for example `io.mxgi.bunnysip`.
  - **App Apple ID** (numeric, App Store Connect > App Information > Apple ID). **Required for `Environment.PRODUCTION`** in `SignedDataVerifier`; the constructor throws without it.
  - **Apple root CAs** (`AppleRootCA-G3.cer`, `AppleRootCA-G2.cer`, ...) from https://www.apple.com/certificateauthority/, passed as `Buffer[]`.
- **API (verified from `dist/*.d.ts`):**

```ts
import { readFileSync } from 'node:fs'
import { AppStoreServerAPIClient, SignedDataVerifier, Environment, Status } from '@apple/app-store-server-library'

const roots = ['AppleRootCA-G3.cer', 'AppleRootCA-G2.cer'].map(f => readFileSync(`certs/${f}`))
const key = process.env.APPLE_IAP_KEY_P8!            // PEM text of the .p8
const keyId = process.env.APPLE_IAP_KEY_ID!
const issuerId = process.env.APPLE_ISSUER_ID!
const bundleId = process.env.APPLE_BUNDLE_ID!
const appAppleId = Number(process.env.APPLE_APP_APPLE_ID)

// One verifier and client per environment. App Review buys with sandbox accounts against the production server.
const verifiers = {
  Production: new SignedDataVerifier(roots, true, Environment.PRODUCTION, bundleId, appAppleId),
  Sandbox: new SignedDataVerifier(roots, true, Environment.SANDBOX, bundleId),
}
const clients = {
  Production: new AppStoreServerAPIClient(key, keyId, issuerId, bundleId, Environment.PRODUCTION),
  Sandbox: new AppStoreServerAPIClient(key, keyId, issuerId, bundleId, Environment.SANDBOX),
}

// constructor(appleRootCertificates: Buffer[], enableOnlineChecks: boolean, environment, bundleId, appAppleId?)
// verifyAndDecodeTransaction(jws) / verifyAndDecodeRenewalInfo(jws) / verifyAndDecodeNotification(signedPayload)
// verifyAndDecodeAppTransaction(jws). Throws VerificationException { status: VerificationStatus } on failure.
async function verifyAppleTx(jws: string) {
  const env = JSON.parse(Buffer.from(jws.split('.')[1], 'base64url').toString()).environment // hint only
  const verifier = env === 'Sandbox' ? verifiers.Sandbox : verifiers.Production
  return verifier.verifyAndDecodeTransaction(jws) // checks the chain to the Apple root, bundleId and environment
}
```

- `enableOnlineChecks: true` turns on OCSP revocation checks. The library caches verified chains (since 1.5.0). There is a retryable OCSP status for network failures (2.0.0).
- **Never construct a verifier with `Environment.XCODE` or `LOCAL_TESTING` in production.** For those environments the library decodes **without** signature checks: "Data is not signed by the App Store, and verification should be skipped" (`jws_verification.js`).
- Sandbox: accept sandbox transactions on the production server, because App Review uses them. Store `environment` on every row and exclude sandbox rows from revenue and analytics.

### 1.10 Consumables: finish only after the server grant

1. The app buys with `appAccountToken = users.store_uuid`.
2. On `.success(.verified(tx))`, send the JWS (expo-iap `purchase.purchaseToken` is the JWS on iOS; also `getTransactionJwsIOS(sku)`) to `POST /purchases/verify`.
3. The server verifies the JWS and checks `bundleId`, `type == Consumable`, `inAppOwnershipType == PURCHASED` and `appAccountToken == user.store_uuid`.
4. Inside one SQLite transaction, the server inserts `store_purchase (store='apple', store_tx_id=transactionId)` with a UNIQUE constraint, adds the ledger credit (coins or N boxes), returns the new balance, then calls `finishTransaction(transactionId)` best effort.
5. The app calls `finishTransaction({ purchase, isConsumable: true })` **only after a 2xx**. If the server is down, leave the transaction unfinished. StoreKit delivers it again through `Transaction.updates` on the next launch, and the server dedups.
6. The `ONE_TIME_CHARGE` notification runs the same grant path. This covers app crashes or kills between payment and grant: the server grants from the notification and calls Finish Transaction.

### 1.11 Testing

- **StoreKit configuration file (Xcode, local, no App Store Connect needed):** transactions are signed by Xcode (`environment = Xcode`), and the server cannot verify them with Apple roots. Use it for UI work only.
  - With Expo, `ios/` is generated, so attaching a `.storekit` file to the scheme needs a config plugin or a manual step after each prebuild. CLAUDE.md forbids editing `app/ios` by hand, so prefer sandbox testing.
- **Sandbox** (development builds from Xcode or EAS dev client, and TestFlight):
  - Create sandbox testers in App Store Connect > Users and Access > Sandbox.
  - On the device, sign in under Settings > Developer > Sandbox Apple Account.
  - You need the Paid Applications Agreement and products with at least name, ID and price. Metadata changes take up to 1 hour.
  - The renewal rate is configurable. The default is "1 month = 5 minutes", with up to 12 renewals; auto-renew turns off on the 13th attempt. With the default rate, **1 year = 1 hour**, billing retry lasts 10 minutes and grace lasts 5 minutes (3 minutes for 1 week). Other rates: 3 minutes (1 year = 36 minutes), 30 minutes (1 year = 6 hours), 1 hour (1 year = 12 hours).
  - Clear Purchase History lets you re-test the intro offer. Interrupted purchases can be simulated. Ask to Buy can be turned on in iOS settings.
  - https://developer.apple.com/help/app-store-connect/test-in-app-purchases/manage-sandbox-apple-account-settings/
- **TestFlight:** always uses sandbox. "Each subscription is renewed daily, up to 6 times within a 1-week period, regardless of the subscription's duration." https://developer.apple.com/help/app-store-connect/test-a-beta-version/subscription-renewal-rate-in-testflight
  - To use the sandbox controls with TestFlight, sign out of Media & Purchases and sign in as the sandbox account under Developer. https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox
- **Server notifications in sandbox:** configure the sandbox URL. Trigger a `TEST` with `requestTestNotification()` and check delivery with `getTestNotificationStatus(token)`.

---

## 2. Google Play (Play Billing Library + Play Developer API)

### 2.1 Library version and deadlines

- Latest is **PBL 9.2.1 (2026-12-08)**, after 9.1.0 (2026-06-18) and 9.0.0 (2026-05-19). 9.0.0 sets `targetSdkVersion` 35 and changes the error code when the Play Store is blocked from `ERROR` to `BILLING_UNAVAILABLE`. https://developer.android.com/google/play/billing/release-notes
- Deadlines for new apps and updates: **PBL 7 since 2026-08-31** (extension to 2026-11-01, now passed), so **8+ is required today**. PBL 8 until 2027-08-31 and PBL 9 until 2028-08-31. https://developer.android.com/google/play/billing/deprecation-faq
- expo-iap 6.7.3 ships openiap-google 4.4.1 with **Play Billing 9.1.0**, which is supported until 2028-08-31.
- PBL 8 removed `queryPurchaseHistory()`, `querySkuDetailsAsync()`, the parameterless `enablePendingPurchases()` and the skuType `queryPurchasesAsync()` overload. It added `enableAutoServiceReconnection()`.

### 2.2 Client flow (what expo-iap does underneath)

- `BillingClient.newBuilder(ctx).setListener(...).enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).enableAutoServiceReconnection().build()`
- `queryProductDetailsAsync`. For subscriptions, `ProductDetails.getSubscriptionOfferDetails()` returns base plans and **only offers the user is eligible for** (at most 50). Pick the offer with `offerToken`.
- `launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList([...setOfferToken(token)]).setObfuscatedAccountId(id).build())`
- **`setObfuscatedAccountId(String)` and `setObfuscatedProfileId(String)`:** "limited to 64 characters". "Do not use this field to store any Personally Identifiable Information (PII) such as emails in cleartext. Storing PII in this field results in purchases being blocked." Google recommends encryption or a one-way hash. Read it back on the server as `obfuscatedExternalAccountId` (productsv2) or `externalAccountIdentifiers.obfuscatedExternalAccountId` (subscriptionsv2). https://developer.android.com/reference/com/android/billingclient/api/BillingFlowParams.Builder
- **Acknowledge within 3 days:** "must be done within three days so that the purchase isn't automatically refunded and entitlement revoked." The window starts only when the state goes from PENDING to PURCHASED. Subscription renewals don't need an acknowledge.
  - If you reject a purchase, don't let the window run out. Refund and revoke it: `orders.refund` with `revoke=true` for one-time products, `purchases.subscriptionsv2.revoke` with `revocationContext.fullRefund {}` for subscriptions.

  https://developer.android.com/google/play/billing/integrate
- **Consumables:** "if your app has a secure backend, we recommend that you use `Purchases.products:consume` … Make sure the purchase wasn't already consumed by checking the `consumptionState`". Consume also counts as the acknowledge and makes the product buyable again.
- **Pending:** grant "only when the state is PURCHASED". Call `queryPurchasesAsync()` in `onResume()` to catch purchases that completed while the app wasn't running. A pending one-time purchase has no order ID. RTDN sends `ONE_TIME_PRODUCT_PURCHASED` on completion and `ONE_TIME_PRODUCT_CANCELED` if it lapses.
- **Restore = `queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(SUBS|INAPP)...)`.** It shows no UI and works from Play's cache.
  - It returns active subscriptions, including grace period. It doesn't return on-hold or paused subscriptions; suspended ones appear only with `includeSuspendedSubscriptions` (expo-iap `includeSuspendedAndroid`, `isSuspendedAndroid`).
  - It also returns unconsumed consumables.
  - Call it on every app start and resume.

### 2.3 Subscriptions: base plans and offers (Play Console setup)

- One subscription product `plus` with two auto-renewing base plans: `yearly` (P1Y) and `monthly` (P1M).
- On `yearly`, add an offer `trial-7d` with a free trial phase of 7 days. Trials can last "from 3 days to 3 years". Set eligibility to **New customer acquisition**, "never had this subscription" or "never had any subscription in the app". Since both plans are in one subscription, a former monthly subscriber gets no trial. https://support.google.com/googleplay/android-developer/answer/12154973
- Play blocks trial abuse itself: a detected abuser can still buy the base plan, without the trial.
- Grace period is on by default for all auto-renewing base plans. Account hold is also on by default and since 2025-12-01 lasts "60 days minus any grace period duration". Users in grace keep access, users on hold lose it. Before account hold, Play retries for up to 48 hours with access. https://developer.android.com/google/play/billing/lifecycle/subscriptions, https://support.google.com/googleplay/android-developer/answer/16631229
- Purchase token rules:
  - The token stays the same across renewals, grace, recovery from hold, and restore before expiry (`SUBSCRIPTION_RESTARTED`).
  - Upgrade, downgrade, or resubscribe in the app before expiry gives a **new token** with `linkedPurchaseToken` pointing to the old one, which becomes invalid. Move the owner over.
  - A resubscribe from the Play Store after expiry gives a new token **without** `linkedPurchaseToken`, but `outOfAppPurchaseContext { expiredExternalAccountIdentifiers, expiredPurchaseToken }`. Use it to find the user, then acknowledge from the server, optionally with `externalAccountIds`.
  - A token is valid until 60 days after expiry.

### 2.4 Server side: Play Developer API (`androidpublisher` v3)

Scope `https://www.googleapis.com/auth/androidpublisher`. Base `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{packageName}`.

| Purpose | HTTP | Node (`@googleapis/androidpublisher`) |
|---|---|---|
| Subscription state (source of truth) | `GET …/purchases/subscriptionsv2/tokens/{token}` | `play.purchases.subscriptionsv2.get({ packageName, token })` |
| Acknowledge a subscription | `POST …/purchases/subscriptions/{subscriptionId}/tokens/{token}:acknowledge`, body `{ externalAccountIds?: { obfuscatedAccountId, obfuscatedProfileId } }` (`subscriptionId` is optional since 2025-05-21) | `play.purchases.subscriptions.acknowledge({ packageName, subscriptionId, token, requestBody: {} })` |
| One-time purchase state | `GET …/purchases/productsv2/tokens/{token}` | `play.purchases.productsv2.getproductpurchasev2({ packageName, token })` |
| Consume | `POST …/purchases/products/{productId}/tokens/{token}:consume` (empty body) | `play.purchases.products.consume({ packageName, productId, token })` |
| Acknowledge a one-time (non-consumable) | `POST …/purchases/products/{productId}/tokens/{token}:acknowledge` | `play.purchases.products.acknowledge(...)` |
| Voided purchases | `GET …/purchases/voidedpurchases?startTime&endTime&maxResults&token&type=1` | `play.purchases.voidedpurchases.list(...)` |
| Revoke and refund a subscription | `purchases.subscriptionsv2.revoke` with `revocationContext.fullRefund` | |
| Refund a one-time purchase | `orders.refund` with `revoke=true` | |

- **SubscriptionPurchaseV2 fields used:**
  - `subscriptionState`: `SUBSCRIPTION_STATE_PENDING`, `_ACTIVE`, `_PAUSED`, `_IN_GRACE_PERIOD`, `_ON_HOLD`, `_CANCELED`, `_EXPIRED` or `_PENDING_PURCHASE_CANCELED`.
  - `acknowledgementState`: `ACKNOWLEDGEMENT_STATE_PENDING` or `_ACKNOWLEDGED`.
  - `lineItems[].{ productId, expiryTime, autoRenewingPlan.autoRenewEnabled, offerDetails.{ basePlanId, offerId }, offerPhase.{ freeTrial | introductoryPrice | basePrice }, latestSuccessfulOrderId }`
  - `linkedPurchaseToken`, `externalAccountIdentifiers.obfuscatedExternalAccountId`, `testPurchase` (present for license testers), `startTime`, `canceledStateContext`, `outOfAppPurchaseContext`, `regionCode`.
  - Entitlement rule: `ACTIVE` or `IN_GRACE_PERIOD`, or `CANCELED` while `expiryTime` is still in the future.

  https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2
- **ProductPurchaseV2 fields:**
  - `purchaseStateContext.purchaseState`: `PURCHASED`, `CANCELLED` or `PENDING`.
  - `productLineItem[].productOfferDetails.{ quantity, refundableQuantity, consumptionState: CONSUMPTION_STATE_YET_TO_BE_CONSUMED | CONSUMPTION_STATE_CONSUMED }`
  - `acknowledgementState`, `orderId`, `obfuscatedExternalAccountId`, `testPurchaseContext.fopType = TEST`, `purchaseCompletionTime`.
  - Google's one-time lifecycle docs now point to `productsv2.getproductpurchasev2` rather than `products.get`. https://developer.android.com/google/play/billing/lifecycle/one-time
- **Deprecated:**
  - `purchases.subscriptions.get` (v1), `subscriptions.refund` and `subscriptions.revoke` shut down 2027-08-31, and client libraries released after 2026-07-01 drop them. Use the v2 methods.
  - `subscriptions.cancel` and `subscriptions.defer` shut down 2028-08-31.
  - `purchases.subscriptions.acknowledge` is **not** deprecated.

  https://developer.android.com/google/play/billing/play-developer-apis-deprecations
- **Voided purchases:** they cover the last 30 days only. Quota is 6,000 queries per day and 30 per 30 seconds. `type=1` includes subscriptions; key on `orderId` because renewals share the token. RTDN `voidedPurchaseNotification` usually makes polling unnecessary. A daily reconciliation poll is cheap insurance. https://developers.google.com/android-publisher/voided-purchases

### 2.5 Service account setup

1. Use a Google Cloud project; linking the Play account is no longer needed. Enable the **Google Play Android Developer API**.
2. Create a service account and a JSON key. Store it as a secret env var, for example `GOOGLE_PLAY_SERVICE_ACCOUNT`, like the existing `FIREBASE_SERVICE_ACCOUNT`.
3. Play Console > Users and permissions > Invite new users > service account email. Grant **"View financial data, orders, and cancellation survey responses"** and **"Manage orders and subscriptions"**. https://developers.google.com/android-publisher/getting_started

```ts
import { androidpublisher } from '@googleapis/androidpublisher'   // 42.5.0, Node >= 22
import { GoogleAuth } from 'google-auth-library'                    // 11.4.0
const auth = new GoogleAuth({
  credentials: JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT!),
  scopes: ['https://www.googleapis.com/auth/androidpublisher'],
})
const play = androidpublisher({ version: 'v3', auth })
const { data: sub } = await play.purchases.subscriptionsv2.get({ packageName: PKG, token })
```

(Plain `fetch` with `await auth.getAccessToken()` works too and avoids the big generated client.)

### 2.6 Real-time developer notifications (Cloud Pub/Sub)

- **Setup** (https://developer.android.com/google/play/billing/getting-ready):
  1. Create a Pub/Sub topic.
  2. Grant `google-play-developer-notifications@system.gserviceaccount.com` the role **Pub/Sub Publisher** on the topic.
  3. In Play Console > Monetize > Monetization setup > Real-time developer notifications, enter the topic `projects/{project}/topics/{topic}` and click **Send Test Message**.
  4. Choose **"Get all notifications for subscriptions and one-time products"**. The default sends only subscriptions and voided purchases, and we need `ONE_TIME_PRODUCT_*` for coins and boxes.
- **Push subscription with auth** (https://docs.cloud.google.com/pubsub/docs/authenticate-push-subscriptions):
  - Create the push subscription with endpoint `https://bunny-sip.hosting.home.mxgi.io/webhooks/google`, `--push-auth-service-account=<sa>` and `--push-auth-token-audience=<our endpoint URL>`.
  - The Pub/Sub service agent `service-{PROJECT_NUMBER}@gcp-sa-pubsub.iam.gserviceaccount.com` needs `roles/iam.serviceAccountTokenCreator` (or `iam.serviceAccounts.getOpenIdToken`) on that service account.
  - The creator needs `iam.serviceAccounts.actAs` (for example `roles/iam.serviceAccountUser`).
  - Each push carries `Authorization: Bearer <Google-signed OIDC JWT>`. Tokens may be up to 1 hour old.
  - Verify with `new OAuth2Client().verifyIdToken({ idToken, audience })`. Then check `iss` is `accounts.google.com` or `https://accounts.google.com`, `email` is the push service account, and `email_verified === true`.
  - Reply 2xx to ack. Any other status makes Pub/Sub redeliver.
- **Envelope:** `{ message: { data: base64(DeveloperNotification), messageId, attributes }, subscription }`. Dedup on `messageId`.
- **DeveloperNotification:** `{ version, packageName, eventTimeMillis, subscriptionNotification | oneTimeProductNotification | voidedPurchaseNotification | pendingRefundReviewNotification | testNotification }`. https://developer.android.com/google/play/billing/rtdn-reference
  - `subscriptionNotification { notificationType, purchaseToken }`. Types:
    - 1 RECOVERED, 2 RENEWED, 3 CANCELED, 4 PURCHASED, 5 ON_HOLD, 6 IN_GRACE_PERIOD, 7 RESTARTED
    - 9 DEFERRED, 10 PAUSED, 11 PAUSE_SCHEDULE_CHANGED, 12 REVOKED, 13 EXPIRED
    - 17 ITEMS_CHANGED, 18 CANCELLATION_SCHEDULED, 19 PRICE_CHANGE_UPDATED
    - 20 PENDING_PURCHASE_CANCELED, 21 PLAN_TRANSITION_UPDATED, 22 PRICE_STEP_UP_CONSENT_UPDATED
  - `oneTimeProductNotification { notificationType: 1 PURCHASED | 2 CANCELED | 3 REWARDED, purchaseToken, sku }`.
  - `voidedPurchaseNotification { purchaseToken, orderId, productType: 1 SUBSCRIPTION | 2 ONE_TIME, refundType: 1 FULL | 2 QUANTITY_BASED_PARTIAL }`.
  - `pendingRefundReviewNotification`: a chargeback under developer review. Answer with `orders.reviewrefund` within 24 hours (optional for us).
- An RTDN only says that something changed. **Always call `subscriptionsv2.get` or `productsv2.getproductpurchasev2`** and update from the response.

### 2.7 Testing

- **License testers:** set them in Play Console > Settings > License testing. https://support.google.com/googleplay/android-developer/answer/6062777
  - "Ordinarily, the Google Play Billing Library is blocked for apps that aren't signed and uploaded to Google Play. License testers can bypass this check, meaning you can sideload apps for testing, even for apps using debug builds with debug signatures". The package name must match an app in the Play Console.
  - **Billing features in the console unlock only after you publish a build that includes PBL** to some track (internal is enough).
  - https://developer.android.com/google/play/billing/test/setup
- **Test instruments:** "Test card, always approves", "Test card, always declines", "Slow test card, approves after a few minutes" and "Slow test card, declines after a few minutes" (pending). An unacknowledged tester purchase is refunded after **3 minutes**; the acknowledgement window for testers is 5 minutes.
- **Accelerated renewals for testers:** 1 week or 1 month = 5 minutes, 3 months = 10, 6 months = 15, **1 year = 30 minutes**. At most 6 renewals. Free trial = **3 minutes**, grace = 5 minutes, account hold = 10 minutes. https://developer.android.com/google/play/billing/test/subscriptions
- **Play Billing Lab** (companion app):
  - Redeem trials repeatedly with one tester account.
  - Force grace period, account hold or renewal.
  - Change the Play Country.
  - Simulate `BillingResult` codes.
  - Overrides expire after 2 hours.
- Internal track and draft apps have spend limits. Resubscribe and pause are always on for license testers, so test once with a non-tester account too.

### 2.8 Sideloaded APK from GitHub: what works and what is needed

- **Normal users can't buy in a sideloaded APK.** Play Billing "is blocked for apps that aren't signed and uploaded to Google Play". Only license testers bypass this. In practice the install source matters, so an APK signed with the upload key but installed from GitHub still fails for normal users ([3rd party] RevenueCat troubleshooting and community threads). Don't rely on signature tricks.
- **Self-update conflicts with Play policy:** "An app distributed via Google Play may not modify, replace, or update itself using any method other than Google Play's update mechanism." https://support.google.com/googleplay/android-developer/answer/9888379 Today the app installs new APKs from GitHub releases (`app/src/lib/appUpdate.ts`).
- **What you need:**
  - A **`play` variant**: an AAB uploaded to Play, Play App Signing, `appUpdate.ts` turned off, no `REQUEST_INSTALL_PACKAGES` permission, purchases on.
  - A **`github` variant**: the current self-updating APK. Purchases hidden, or a "Plus is available in the Play Store version" message. It must not try Play Billing for normal users.
  - Pick the variant at build time through an env flag in `app.config` read by both `appUpdate.ts` and the shop, for example `EXPO_PUBLIC_DISTRIBUTION=play|github`, and keep the CI tag workflow for the GitHub variant.
  - Both variants share a package name, so a user can't have both installed. Signing keys differ (GitHub key vs Play app signing key), so switching between them needs an uninstall.
- **Side note:** Android developer verification for apps installed outside the Play Store went live on 2026-09-30 in Brazil, Indonesia, Singapore and Thailand. It starts rolling out globally in 2027. The GitHub APK will need a verified developer identity (Play Console or Android Developer Console) for normal sideloading on certified devices. https://developer.android.com/developer-verification/guides/distributor-resources

---

## 3. Cross-cutting design

### 3.1 Data model (SQLite via `node:sqlite`)

```sql
-- Per-user opaque id sent to the stores. Random UUID v4, not derived from email.
ALTER TABLE user ADD COLUMN store_uuid TEXT UNIQUE;            -- = appAccountToken = obfuscatedAccountId

-- Every store purchase or transaction we have seen, idempotent per store key.
CREATE TABLE store_purchase (
  id            INTEGER PRIMARY KEY,
  store         TEXT NOT NULL CHECK (store IN ('apple','google')),
  store_key     TEXT NOT NULL,          -- apple: transactionId; google: purchaseToken (one-time) or orderId (sub renewals)
  user_id       TEXT REFERENCES user(id),
  product_id    TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('subscription','consumable')),
  quantity      INTEGER NOT NULL DEFAULT 1,
  environment   TEXT NOT NULL,          -- 'production' | 'sandbox' (apple) | 'test' (google testPurchase)
  state         TEXT NOT NULL,          -- 'pending' | 'granted' | 'revoked'
  purchased_at  INTEGER NOT NULL,
  granted_at    INTEGER,
  finished_at   INTEGER,                -- apple finish / google ack or consume done
  revoked_at    INTEGER,
  raw           TEXT NOT NULL,          -- last decoded payload (JSON)
  UNIQUE (store, store_key)
);

-- One row per subscription chain.
CREATE TABLE store_subscription (
  id                 INTEGER PRIMARY KEY,
  store              TEXT NOT NULL,
  sub_key            TEXT NOT NULL,     -- apple: originalTransactionId; google: current purchaseToken
  prev_key           TEXT,              -- google: linkedPurchaseToken (old token, now invalid)
  user_id            TEXT REFERENCES user(id),
  product_id         TEXT NOT NULL,     -- plus_yearly / plus_monthly (apple), plus:yearly (google basePlanId)
  status             TEXT NOT NULL,     -- active | grace | billing_retry | on_hold | paused | expired | revoked | pending
  auto_renew         INTEGER NOT NULL,
  in_trial           INTEGER NOT NULL DEFAULT 0,
  expires_at         INTEGER,           -- apple expiresDate; google lineItems[0].expiryTime
  grace_until        INTEGER,           -- apple gracePeriodExpiresDate; google = expiryTime while IN_GRACE_PERIOD
  environment        TEXT NOT NULL,
  ownership          TEXT NOT NULL DEFAULT 'PURCHASED',  -- apple inAppOwnershipType
  updated_at         INTEGER NOT NULL,
  source_event_at    INTEGER NOT NULL,  -- signedDate / eventTimeMillis of the state we stored (ignore older)
  UNIQUE (store, sub_key)
);

-- Webhook dedup and audit.
CREATE TABLE store_event (
  store TEXT NOT NULL, event_id TEXT NOT NULL,   -- apple notificationUUID; google Pub/Sub messageId
  received_at INTEGER NOT NULL, type TEXT, payload TEXT NOT NULL, processed_at INTEGER,
  PRIMARY KEY (store, event_id)
);

-- Coins and unopened boxes as an append-only ledger. One credit per purchase.
CREATE TABLE wallet_ledger (
  id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, coins INTEGER NOT NULL DEFAULT 0, boxes INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,                  -- 'iap_grant' | 'iap_refund' | 'plus_monthly_coins' | 'box_open' | ...
  ref TEXT,                              -- store_purchase.id or box roll id
  created_at INTEGER NOT NULL,
  UNIQUE (reason, ref)
);

-- Mystery box rolls (audit trail for published odds).
CREATE TABLE box_roll (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, purchase_id INTEGER, odds_version TEXT NOT NULL,
  plus INTEGER NOT NULL, rarity TEXT NOT NULL, item_id TEXT, coins INTEGER, rolled_at INTEGER NOT NULL);
```

- **Entitlement query:** a user has Plus if any `store_subscription` row has `user_id = ?`, `environment` is allowed, and either `status IN ('active','grace')`, or `status = 'expired'` with `expires_at > now` for canceled-not-yet-expired.
  - Store a derived `user.plus_until` (max of `expires_at` and `grace_until`) and recompute it on every change.
  - The client gets `{ plus: boolean, until, store, willRenew, inTrial, manageUrl }`.
- **Idempotency:** the UNIQUE `(store, store_key)` and the `wallet_ledger (reason, ref)` constraints, inside `BEGIN IMMEDIATE … COMMIT`, make double grants impossible even with parallel calls from the client, the webhook and the restore.
- **Ordering:** don't apply a state older than `source_event_at`. Always re-fetch from Apple (`getAllSubscriptionStatuses`) or Google (`subscriptionsv2.get`) on any event.

### 3.2 Endpoints (Hono)

| Route | Who | What |
|---|---|---|
| `GET /purchases/me` | app | Entitlement, balances, store_uuid (created lazily) |
| `POST /purchases/apple` `{ jws }` | app | Verify, link, grant, Finish Transaction |
| `POST /purchases/google` `{ purchaseToken, productId, type }` | app | productsv2 or subscriptionsv2 get, link, grant, consume or ack |
| `POST /purchases/sync` `{ apple: jws[], google: tokens[] }` | app on start and resume | Batch version for restore |
| `POST /purchases/transfer` `{ store, key }` | app, explicit user action | See 3.4 |
| `POST /webhooks/apple` | Apple | ASSN V2 |
| `POST /webhooks/google` | Pub/Sub | RTDN (OIDC verified) |
| cron daily | server | Voided purchases (30 days), Apple notification history `onlyFailures: true`, expire sweep |

### 3.3 Cross-platform entitlement for one account

- Plus is tied to the Bunny Sip account, not the device. A subscription bought on iOS gives Plus on Android and web, and the reverse.
  - Apple allows this: 3.1.3(b) "Apps that operate across multiple platforms may allow users to access content, subscriptions, or features they have acquired in your app on other platforms … provided those items are also available as in-app purchases within the app." 3.1.2(a) requires subscriptions to "work on all of the user's devices where the app is available."
- **Double-subscription guard:** if the account already has Plus from the other store, show "Plus aktiv über App Store / Google Play" plus a manage link instead of the paywall.
- **Manage links:**
  - iOS: `showManageSubscriptionsIOS()` or `https://apps.apple.com/account/subscriptions`.
  - Android: `deepLinkToSubscriptions({ skuAndroid, packageNameAndroid })`, which opens `https://play.google.com/store/account/subscriptions?sku=…&package=…`.
  - When the subscription belongs to the other store, show text instead ("Verwalten im App Store auf deinem iPhone").

### 3.4 Same store account used by two of our accounts (transfer rules)

The scenario: account A buys Plus on an iPhone. Account B signs in on the same phone. `currentEntitlements` still shows the transaction, with A's `appAccountToken`.

- **Owner is fixed at purchase:** Apple `appAccountToken`, Google `obfuscatedAccountId`. Sync calls from B for a transaction owned by A **do not grant B**.
- Return `409 owned_by_other_account` with a masked hint. The app shows "Dieses Abo gehört zu einem anderen Bunny Sip Konto" with two actions: "Mit dem anderen Konto anmelden" and "Auf dieses Konto übertragen".
- **Transfer** (`POST /purchases/transfer`, explicit tap):
  - Allowed only for subscriptions (consumables already granted are never moved).
  - Rate-limit it to 1 per subscription per 30 days.
  - Move `store_subscription.user_id` and recompute both users.
  - Apple: also call `setAppAccountToken(originalTransactionId, { appAccountToken: B.store_uuid })` so future renewals carry B's token. This doesn't work for `FAMILY_SHARED`.
  - Google: there is no API to change the obfuscated id after purchase. Keep the owner mapping in the DB by token chain, and follow `linkedPurchaseToken` / `outOfAppPurchaseContext.expiredPurchaseToken` for new tokens.
- **No `appAccountToken` or obfuscated id** (offer code redeemed in the App Store, resubscribe in the Play Store, family member): assign the transaction to the first signed-in account that syncs it. For Apple, also call `setAppAccountToken` (not possible for family).
- **Account deletion** (required by Apple 5.1.1(v) when accounts exist): keep store rows with `user_id = NULL` for accounting. If the store account later syncs from a new account, assign it there.

### 3.5 Automatic restore on app start and offline behaviour

- **On launch and on every foreground:**
  1. `initConnection()`, then wait for `connected`.
  2. Read store state silently: iOS `getAvailablePurchases()` (currentEntitlements plus unfinished); Android `getAvailablePurchases()` (queryPurchasesAsync SUBS and INAPP).
  3. `POST /purchases/sync` with the JWS strings and tokens. The server verifies, links, grants, finishes, and returns the entitlement.
  4. Keep `purchaseUpdatedListener` mounted app-wide. expo-iap wraps `Transaction.updates` and `PurchasesUpdatedListener` there.
- **Restore button** (Settings and paywall): iOS `restorePurchases()`, which triggers `AppStore.sync()` and the login prompt. Android `restorePurchases()`, which is queryPurchasesAsync without UI. Then run the same sync call.
- **Offline cache:** store the last server entitlement `{ plus, until, checkedAt }` in `expo-secure-store` or the SQLite settings table.
  - Grant Plus offline while `now < until + 3 days` (an offline grace that covers renewal lag).
  - On iOS you can also trust a locally `.verified` entitlement from StoreKit (the device verifies the JWS) as an offline fallback for the subscription only.
  - On Android, `queryPurchasesAsync` reads Play's local cache. Its result is unverified on device, so use it only as a hint until the server confirms.
- **Coins and boxes are server-authoritative.**
  - An offline purchase can't happen; the stores need the network.
  - If our server is unreachable right after payment, keep the transaction unfinished on iOS and unconsumed on Android, and show "Wird gutgeschrieben …". Retry on the next sync. The webhook usually grants it first.
  - On Android the 3 day acknowledge window is the hard limit, so alert when unacknowledged rows are older than 24 hours.
- **No account:** the app is local-first with an optional account. The PLAN says no account is needed, and Apple 5.1.1(v) says "If your app doesn't include significant account-based features, let people use it without a login."
  - Recommendation: on the first paywall or shop open, create a **silent anonymous server account** (Better Auth `better-auth/plugins/anonymous`, available in 1.7.30) that holds `store_uuid`. Upgrade it in place on sign-up (link). Users never type data to buy.
  - Forcing an email sign-up before an IAP is a common App Review rejection pattern. That is reviewer practice; the guideline text doesn't spell it out.

### 3.6 Mystery box server logic (store-relevant parts)

- Buying a box pack credits N **unopened boxes** in the ledger. Opening one rolls on the server with the **published odds** (free: normal 75%, epic 25%; Plus: normal 65%, epic 28%, legendary 7%). Save `odds_version` with every roll.
- **Refund handling:** an Apple `REFUND` (consumable) or a Google `voidedPurchaseNotification` / `ONE_TIME_PRODUCT_CANCELED` triggers this, in order:
  1. Remove the still unopened boxes of that purchase.
  2. Then deduct coins up to the balance.
  3. Optionally revoke items rolled from that purchase and flag the account if refunds repeat.

  Show an in-app notice, as Apple recommends in "Handling refund notifications". Coins bought for money must never expire (Apple 3.1.1).

---

## 4. Store policy requirements

### 4.1 Apple paywall (3.1.1, 3.1.2, Schedule 2 §3.8)

- **Schedule 2 §3.8(b)** (Apple Developer Program License Agreement, fetched today): "You clearly and conspicuously disclose to users the following information regarding Your auto-renewing subscription:
  - Title of auto-renewing subscription, which may be the same as the in-app product name
  - Length of subscription
  - Price of subscription, and price per unit if appropriate
  - Links to Your Privacy Policy and Terms of Use must be accessible within Your Licensed Application."

  https://developer.apple.com/support/terms/apple-developer-program-license-agreement/
- **3.1.2(c):** "Before asking a customer to subscribe, you should clearly describe what the user will get for the price … Ensure you clearly communicate the requirements described in Schedule 2". (Guidelines last updated 2026-10-16.)
- **3.1.2(a):** ongoing value. Period of at least 7 days. Available across all of the user's devices. Free trials are allowed "by providing the relevant information set forth in App Store Connect". No bait-and-switch.
- **3.1.1:**
  - "you should make sure you have a restore mechanism for any restorable in-app purchases" (subscriptions; consumables aren't restorable).
  - "Any credits or in-game currencies purchased via in-app purchase may not expire".
  - Loot boxes, see 4.3.
- **developer.apple.com/app-store/subscriptions:**
  - The sign-up screen must include the "subscription name and duration, and the content or services provided", the "full renewal price, shown clearly and prominently", and "a way for current subscribers to sign in or restore purchases".
  - "the amount that will be billed must be the most prominent pricing element".
  - For trials, "clearly indicate how long the free trial lasts and the price billed once the free trial is over".
  - App Store metadata also needs links to the Terms of Use (EULA) and Privacy Policy.
- **Checklist for our paywall:**
  - Plan name and length.
  - "29,99 € / Jahr" as the biggest price, with "2,50 € / Monat" smaller.
  - "7 Tage gratis, danach 29,99 € pro Jahr", shown only if eligible.
  - Auto-renew text: "Verlängert sich automatisch, jederzeit kündbar in den App Store Einstellungen, mindestens 24 Stunden vor Ablauf". This wording is customary, not mandated verbatim.
  - "Käufe wiederherstellen" button.
  - Links to Nutzungsbedingungen and Datenschutz.
  - Visible close button.
  - No "enable trial" toggle. The guideline text has no such rule, but per doc 04 / RevenueCat, reviewers reject toggles since January 2026.

### 4.2 Google Play subscription policy

From https://support.google.com/googleplay/android-developer/answer/9900533:

- "clearly and explicitly disclosing your offer terms, the cost of your subscription, the frequency of your billing cycle", and whether a subscription is required. "Users should not have to perform any additional action to review the information."
- Violations include:
  - a monthly subscription that doesn't say it will be "automatically renewed and charged every month";
  - an annual subscription that "most prominently display[s] their pricing in terms of monthly cost";
  - incomplete localization;
  - a missing or barely visible dismiss button.
- Trials must state the duration, the price, the content, "how and when a free trial will convert", and "how a user can cancel".
- Cancellation: provide "an easy-to-use, online method to cancel the subscription" in the app. A link to the Play Subscription Center in settings is acceptable. Missing "a link to manage and cancel subscriptions" in account settings is a violation.
- Price shown in the app must match the Play billing UI (Payments policy section 6). Use `displayPrice` / `formattedPrice` from ProductDetails and never hardcode prices.

### 4.3 Loot boxes and mystery boxes

- **Apple 3.1.1:** "Apps offering 'loot boxes' or other mechanisms that provide randomized virtual items for purchase must disclose the odds of receiving each type of item to customers prior to purchase."
- **Google Payments policy:** "Apps and games offering mechanisms to receive randomized virtual items from a purchase including, but not limited to, 'loot boxes' must clearly disclose the odds of receiving those items in advance of, and in close and timely proximity to, that purchase." https://support.google.com/googleplay/android-developer/answer/9858738
  - Show the odds table next to each box pack buy button, not just behind an info link. Show both the free and Plus odds.
  - Mystery boxes bought with coins that were bought with money count too, because they are randomized items obtainable through purchase. Show odds there as well.
- **EU:**
  - The Commission published the **Digital Fairness Act proposal COM(2026) 1100 on 2026-11-11**. It covers paid "variable reward systems" (loot boxes): mandatory odds display, an opt-out for all consumers, **no paid loot boxes or paid virtual currencies for minors** (disabled by default and enabled only by a parent), and showing the real-money value of virtual currency items.
  - **It is a proposal.** It is not law until Parliament and Council adopt it, which will take years.
  - Sources: https://commission.europa.eu/document/download/0575d59f-554f-4a9e-b54b-e6b717175809_en?filename=Proposal+for+a+Digital+Fairness+Act_0.pdf, Q&A https://ec.europa.eu/commission/presscorner/api/files/document/print/en/qanda_26_2408/QANDA_26_2408_EN.pdf
  - Design now so boxes can be turned off per region or age: a server flag plus coin-only boxes. Also show the € value of coin prices.
- **Germany:**
  - There is no ban. Paid loot boxes that always give an item are generally not treated as gambling.
  - Under JuSchG 2021 the USK shows descriptors such as "In-Game-Käufe (zufällige Objekte)". In the IARC questionnaire used by both stores, answer the randomized-items and in-app-purchase questions truthfully.
  - The Bundesrat asked for stricter rules in 2025, but no law has been passed ([3rd party] press and compliance blogs; no primary USK text was found).
- **Belgium:**
  - Since 2018 the Gaming Commission treats paid loot boxes as illegal gambling under the gaming law, and many publishers removed them for BE. Enforcement is reported as weak.
  - Recommendation: **disable paid mystery boxes for storefront or region BE.** Use Apple `storefront` / StoreKit `Storefront.current` and Play `regionCode` / `getStorefront()`. Coin packs stay.
- **Netherlands:**
  - The Raad van State overturned the Ksa's FIFA penalty in 2022, so loot boxes are not gambling per se. Items with tradeable real-world value remain a risk. Our items are not tradeable, which is fine.
  - Political motions for a ban exist. Watch the DFA.

---

## 5. Expo library choice

| | **expo-iap** | **react-native-iap** |
|---|---|---|
| npm latest | **6.7.3** (2026-12-10); `next` 6.0.0-rc.0 | **17.6.2** (2026-12-01) |
| Implementation | Expo Module (`expo-module.config.json`, `app.plugin.js` config plugin) | Nitro Modules, peer `react-native-nitro-modules >= 0.36.5` (latest 0.37.2) |
| Expo SDK 58 | "SDK 58 / React Native 0.88 is the validated baseline"; built against `expo ^58.1.0`, `react-native 0.88.1` | Works in Expo through prebuild, but the maintainers recommend expo-iap for Expo |
| Native | openiap-apple 4.4.1 (StoreKit 2), openiap-google 4.4.1 (**Play Billing 9.1.0**) | Same native packages |
| Min | iOS follows the Expo baseline (SDK 58: iOS 16.4+), Android API 24+, Kotlin 2.2 default on SDK 58 | RN 0.79+ |
| Same maintainer | hyodotdev/openiap monorepo (sponsors include Meta and Amazon) | Same |

**Choose `expo-iap`.** Install it with `npx expo install expo-iap` and add `"plugins": ["expo-iap"]` to the app config. It needs a dev client and doesn't work in Expo Go. Test on physical devices.

API we use (from `build/index.d.ts` and `build/types.d.ts`):

```ts
import { useIAP, getAvailablePurchases, restorePurchases, finishTransaction,
  deepLinkToSubscriptions, showManageSubscriptionsIOS, isEligibleForIntroOfferIOS, getStorefront } from 'expo-iap'

const { connected, fetchProducts, requestPurchase } = useIAP({
  onPurchaseSuccess: async (p) => {
    // iOS: p.purchaseToken is the JWS; p.transactionId, p.appAccountToken, p.environmentIOS
    // Android: p.purchaseToken, p.obfuscatedAccountIdAndroid, p.purchaseState ('pending' | 'purchased')
    if (p.purchaseState === 'pending') return showPendingNotice()
    const res = await api.post(p.platform === 'ios' ? '/purchases/apple' : '/purchases/google', toBody(p))
    if (!res.ok) return                       // leave unfinished: retried on next sync
    if (p.platform === 'ios') await finishTransaction({ purchase: p, isConsumable: isConsumable(p.productId) })
    // Android: the server already acknowledged or consumed through the Play Developer API
  },
})

await fetchProducts({ skus: ['plus_yearly', 'plus_monthly'], type: 'subs' })
await fetchProducts({ skus: ['coins_250', 'coins_700', 'coins_1600', 'box_1', 'box_2', 'box_5'], type: 'in-app' })

// Subscription purchase
await requestPurchase({ type: 'subs', request: {
  apple: { sku: 'plus_yearly', appAccountToken: storeUuid },
  google: { skus: ['plus'], obfuscatedAccountId: storeUuid,
            subscriptionOffers: [{ sku: 'plus', offerToken }] },  // offerTokenAndroid from product.subscriptionOffers[]
}})

// Consumable purchase
await requestPurchase({ type: 'in-app', request: {
  apple: { sku: 'coins_700', appAccountToken: storeUuid },
  google: { skus: ['coins_700'], obfuscatedAccountId: storeUuid },
}})
```

- `RequestPurchaseIosProps.appAccountToken`, `RequestPurchaseAndroidProps.obfuscatedAccountId` / `obfuscatedProfileId`, and the same fields on the subscription props (verified in types).
- `finishTransaction({ purchase, isConsumable })`: on Android, `true` means consume and `false` means acknowledge. On iOS it calls `transaction.finish()`. Never use `andDangerouslyFinishTransactionAutomatically`.
- If the server consumes or acknowledges on Android, don't call `finishTransaction` there. If you call it anyway, ignore the "already consumed or acknowledged" error. expo-iap also exports `acknowledgePurchaseAndroid` and `consumePurchaseAndroid`.
- `getAvailablePurchases({ includeSuspendedAndroid?, onlyIncludeActiveItemsIOS? })` reads silently. `restorePurchases()` shows the iOS auth prompt (`AppStore.sync`). `subscriptionBillingIssueListener` is available for billing-issue UI.
- Product ID naming:
  - Apple product IDs are globally unique per app and can't be reused after deletion, for example `io.mxgi.bunnysip.plus.yearly`.
  - Google subscription `plus` with base plans `yearly` and `monthly`; one-time products `coins_250` and so on.
  - Map both in `shared/` as one catalog (pure TS) used by app and server.

---

## 6. Gotchas checklist

1. **Never call `AppStore.sync()` / `restorePurchases()` on launch on iOS.** It shows a password prompt.
2. **Android acknowledge in 3 days, or the purchase is refunded automatically** (3 minutes for testers). The server acknowledges or consumes. Alert on old unacknowledged rows.
3. **Grant only `PURCHASED`.** Pending purchases (Android slow cards, iOS Ask to Buy) arrive later through the listener, `onResume` queries and RTDN.
4. **The Apple production verifier needs `appAppleId`.** Accept sandbox JWS on the production server (App Review) and tag it. Never use the `XCODE` / `LOCAL_TESTING` verifier in production; it skips signatures.
5. **The App Store sandbox doesn't retry notifications.** In production it retries at 1, 12, 24, 48 and 72 hours. Use notification history for recovery.
6. **RTDN for one-time products is off by default.** Choose "Get all notifications for subscriptions and one-time products".
7. **Pub/Sub push needs OIDC verification** of `aud`, `iss`, `email` and `email_verified`, and the service agent needs Token Creator.
8. **Google `linkedPurchaseToken`:** on upgrade, downgrade or in-app resubscribe, invalidate the old token and move the owner. After expiry, a Play Store resubscribe uses `outOfAppPurchaseContext`.
9. **One subscription group / one subscription** for yearly and monthly, so trial eligibility and plan switches behave.
10. **Family Sharing can't be turned off** once on. Leave it off at launch.
11. **The GitHub APK can't sell to normal users,** and a Play build must not self-update. You need two distribution variants.
12. **The configurable server URL:** keys live only on the official server. The shop is off for custom servers.
13. **Use `obfuscatedAccountId` / `appAccountToken` = random UUID**, never email (purchases get blocked) and never a non-UUID on Apple (it comes back as null).
14. **Odds next to the buy button on both stores.** Disable paid boxes in BE. Keep a kill switch for the DFA.
15. **PBL 7 deadline passed** (2026-08-31 / 2026-11-01). expo-iap ships 9.1.0, which is fine until 2028-08-31.
16. **Play Developer API v1 `subscriptions.get` is deprecated** (shutdown 2027-08-31). Use `subscriptionsv2.get` and `productsv2.getproductpurchasev2`.

---

## Sources

Apple
- StoreKit `currentEntitlements`: https://developer.apple.com/documentation/storekit/transaction/currententitlements
- `AppStore.sync()`: https://developer.apple.com/documentation/storekit/appstore/sync()
- `Transaction.updates`: https://developer.apple.com/documentation/storekit/transaction/updates
- `Transaction.all` / `unfinished`, `SKIncludeConsumableInAppPurchaseHistory`: https://developer.apple.com/documentation/storekit/transaction/all
- `finish()`: https://developer.apple.com/documentation/storekit/transaction/finish()
- `appAccountToken` (purchase option, transaction): https://developer.apple.com/documentation/storekit/product/purchaseoption/appaccounttoken(_:)
- `isEligibleForIntroOffer`: https://developer.apple.com/documentation/storekit/product/subscriptioninfo/iseligibleforintrooffer
- `introductoryOfferEligibility(compactJWS:)`: https://developer.apple.com/documentation/storekit/product/purchaseoption/introductoryoffereligibility(compactjws:)
- `RenewalState`: https://developer.apple.com/documentation/storekit/product/subscriptioninfo/renewalstate
- Family Sharing: https://developer.apple.com/documentation/storekit/supporting-family-sharing-in-your-app
- Refund notifications: https://developer.apple.com/documentation/storekit/handling-refund-notifications
- App Store Server API overview: https://developer.apple.com/documentation/appstoreserverapi
- API changelog (Finish Transaction 1.20, domains 2026-05-05): https://developer.apple.com/documentation/appstoreserverapi/app-store-server-api-changelog
- Finish Transaction: https://developer.apple.com/documentation/appstoreserverapi/finish-transaction
- Set App Account Token: https://developer.apple.com/documentation/appstoreserverapi/set-app-account-token
- Get All Subscription Statuses: https://developer.apple.com/documentation/appstoreserverapi/get-all-subscription-statuses
- Get Transaction Info: https://developer.apple.com/documentation/appstoreserverapi/get-transaction-info
- JWSTransactionDecodedPayload: https://developer.apple.com/documentation/appstoreserverapi/jwstransactiondecodedpayload
- notificationType: https://developer.apple.com/documentation/appstoreservernotifications/notificationtype
- Enabling notifications: https://developer.apple.com/documentation/appstoreservernotifications/enabling-app-store-server-notifications
- Responding and retries: https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications
- Node library: https://github.com/apple/app-store-server-library-node, npm https://www.npmjs.com/package/@apple/app-store-server-library
- Apple PKI roots: https://www.apple.com/certificateauthority/
- Sandbox testing: https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox
- Sandbox renewal rates: https://developer.apple.com/help/app-store-connect/test-in-app-purchases/manage-sandbox-apple-account-settings/
- TestFlight renewal rate: https://developer.apple.com/help/app-store-connect/test-a-beta-version/subscription-renewal-rate-in-testflight
- Subscriptions overview (grace, retry, intro, disclosure): https://developer.apple.com/app-store/subscriptions/
- App Review Guidelines (updated 2026-10-16): https://developer.apple.com/app-store/review/guidelines/
- Developer Program License Agreement, Schedule 2 §3.8: https://developer.apple.com/support/terms/apple-developer-program-license-agreement/

Google
- PBL release notes (9.2.1): https://developer.android.com/google/play/billing/release-notes
- PBL deprecation timeline: https://developer.android.com/google/play/billing/deprecation-faq
- Integrate (acknowledge, consume, pending, obfuscated ids): https://developer.android.com/google/play/billing/integrate
- BillingFlowParams.Builder: https://developer.android.com/reference/com/android/billingclient/api/BillingFlowParams.Builder
- One-time lifecycle: https://developer.android.com/google/play/billing/lifecycle/one-time
- Subscription lifecycle: https://developer.android.com/google/play/billing/lifecycle/subscriptions
- RTDN reference: https://developer.android.com/google/play/billing/rtdn-reference
- Getting ready (RTDN, Pub/Sub): https://developer.android.com/google/play/billing/getting-ready
- Play Developer API setup: https://developers.google.com/android-publisher/getting_started
- subscriptionsv2: https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2
- productsv2.getproductpurchasev2: https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.productsv2/getproductpurchasev2
- products.consume: https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.products/consume
- subscriptions.acknowledge: https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptions/acknowledge
- Voided purchases: https://developers.google.com/android-publisher/voided-purchases and https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.voidedpurchases/list
- API deprecations: https://developer.android.com/google/play/billing/play-developer-apis-deprecations
- Pub/Sub push auth: https://docs.cloud.google.com/pubsub/docs/authenticate-push-subscriptions
- Testing overview, setup, subscriptions: https://developer.android.com/google/play/billing/test, https://developer.android.com/google/play/billing/test/setup, https://developer.android.com/google/play/billing/test/subscriptions
- Base plans and offers: https://support.google.com/googleplay/android-developer/answer/12154973
- Account hold default: https://support.google.com/googleplay/android-developer/answer/16631229
- Subscriptions policy: https://support.google.com/googleplay/android-developer/answer/9900533
- Payments policy (loot boxes): https://support.google.com/googleplay/android-developer/answer/9858738
- Device and Network Abuse (self-update): https://support.google.com/googleplay/android-developer/answer/9888379
- Developer verification: https://developer.android.com/developer-verification/guides/distributor-resources

EU and national
- DFA proposal COM(2026) 1100: https://commission.europa.eu/document/download/0575d59f-554f-4a9e-b54b-e6b717175809_en?filename=Proposal+for+a+Digital+Fairness+Act_0.pdf
- DFA Q&A: https://ec.europa.eu/commission/presscorner/api/files/document/print/en/qanda_26_2408/QANDA_26_2408_EN.pdf
- [3rd party] country overviews (BE, NL, DE): https://www.futura.inc/media-center/articles/loot-boxes-regulation-2026, https://blog.promise.legal/lootbox-laws-jurisdiction-indie-game-studios/
- [3rd party] USK descriptors: https://www.evz.de/themen/einkaufen-digitales/gaming/jugendschutz/

Libraries
- expo-iap: https://www.npmjs.com/package/expo-iap, docs https://openiap.dev/docs/setup/expo, https://openiap.dev/llms-full.txt
- react-native-iap: https://www.npmjs.com/package/react-native-iap
- @googleapis/androidpublisher: https://www.npmjs.com/package/@googleapis/androidpublisher
- google-auth-library: https://www.npmjs.com/package/google-auth-library
- Better Auth anonymous plugin: https://www.better-auth.com/docs/plugins/anonymous
- [3rd party] sideload billing troubleshooting: https://revenuecat.github.io/codelabs/troubleshooting/google-play/index.html
