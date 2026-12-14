# Bunny Sip: Monetization Research and Plus Concept

*Subscription (Bunny Sip Plus), coin packs and mystery boxes for the public iOS and Android launch.*

Research date: 2026-12-14. The design lives in Doop on the page "Plus" of the Bunny Sip canvas.

---

## 0. Method and caveats

- Main source: RevenueCat. This includes the State of Subscription Apps 2026 report (SOSA 2026, more than 115k apps), the RevenueCat blog, its docs and the Sub Club podcast. Apple and Google policy pages fill in the store rules. Other sources are marked [non-RC].
- Most benchmarks compare different apps and show correlations, not controlled tests. Treat them as starting points for A/B tests (RevenueCat Experiments), not as promises.
- Health & Fitness figures cover the whole category. None are specific to hydration apps.
- Prices below are in USD as reported. The EUR prices in section 7 are our proposal.

---

## 1. Placement: when the paywall shows

- **Day 0 decides.** 82.1% of Health & Fitness trial starts happen on install day. About half of all paid conversions also happen on day 0 (SOSA 2026). The paywall after onboarding is the single most important placement.
- **Context first.** "If a paywall appears before context is established, it feels jarring" (SOSA 2026). A test by Daphne Tideman (RevenueCat blog) compared what comes before the paywall:

  | Flow before the paywall | Trial opt-in |
  |---|---|
  | Welcome, onboarding, home, then paywall | 2% |
  | Welcome, then paywall right away | 8% |
  | Welcome, a 3-screen value carousel, then paywall | 15% |

- **Aha moment before the paywall.** Personal results such as a projected goal, a pre-filled plan or a "building your plan" loader lifted onboarding paywall conversion by about 10% ("Apps with heart", Oct 2026). Showing everyone the same paywall after asking personal questions damages trust.
- **Five paywall moments** (RevenueCat freemium guide):
  - onboarding;
  - happy moments, right after a success;
  - friction points;
  - indirect intent, read from engagement patterns;
  - direct intent, when the user taps a locked feature.
- **Fewer, better-timed prompts beat volume.** Wizz cut its prompt volume by about 50%. It saw an 81% lift on the main offer flow and LTV up about 20%. The rule: suppress prompts when intent is low and move them to good moments.
- **Things users hate:** constant upgrade prompts, prompts during critical moments, banner blindness and fake urgency.

## 2. Freemium: what stays free

- Freemium converts fewer downloads to paid than a hard paywall (D35: 2.1% vs 10.7%). Year 1 retention and refund rates are about equal between the two models (SOSA 2026).
- For a habit app, the free core loop is the growth engine. Duolingo treats free users as its main distribution channel. It moved features back from paid to free and warns that over-gating only boosts metrics for six months to a year.
- Free users should get roughly 70 to 80% of the value. Premium completes the job, preferably with cosmetic and fun extras instead of blocking progress.
- Lose It! learned that Android users did not accept a paywalled core tool that iOS users accepted.

**For Bunny Sip:** logging, reminders, goals, streaks, the base weekly path, coins, the normal shop, achievements and friends stay free. PLAN.md promised this ("Everything users complained about being paywalled elsewhere is free"), and it is the brand promise. Plus adds the extras on top.

## 3. Trials

- **Honest timeline.** Blinkist showed "today / reminder before the end / billing day" on its paywall. Trial starts went up 23%, complaints went down 55% and push opt-in rose from 6% to 74%. Mimo doubled trial opt-in with an honest trial screen and cut cancellations in the first 24 hours by 25%.
- **Length.** In Health & Fitness, 54% of trials last 5 to 9 days, and the category's median trial-to-paid is 37.7%. Short trials get cancelled on day 0 more often:

  | Trial length | Cancelled on day 0 |
  |---|---|
  | 3 days | 55.4% |
  | 7 days | 39.8% |
  | 14 days | 35.7% |

  Decision: 7 days on the yearly plan. Then test 7 against 14 days, judged on revenue after refunds.
- **No trial toggles on iOS.** Since January 2026, Apple rejects "enable free trial" switches under guideline 3.1.2. Offer trial and no trial as separate plans instead.
- **Reminders.** Send an activation nudge on day 0, a reminder 2 days before the trial ends and a final notice 8 hours before. Schedule them as local notifications when the trial starts.

## 4. Paywall design

- **Plans.** 60% of Health & Fitness paywalls show 2 plans. 68% of the plans sold in the category are yearly. Pre-select yearly with a "Most popular" and a "Save X%" badge.
- **Prices.** The billed amount must be the most prominent price. Apple requires this, and Google forbids leading with the monthly equivalent of a yearly plan. Show "2,50 € / Monat" only as secondary text.
- **Multi-step paywalls.** Median view-to-purchase is 5.2% for multi-step paywalls vs 2.7% for single pages. One recommended pattern is "lead with value": a value screen, then the timeline, then the plans.
- **Copy.** Write benefits in plain words. Put the trial in the headline. "Cancel anytime" helps.
- **Close button.** Keep a visible X from the start (Google requires a clear dismiss). At BoldVoice, removing the X raised trial starts, but refunds rose by more than the gain.
- **Required near the CTA:**
  - plan name, length and full price;
  - trial length and the price after the trial;
  - automatic renewal and how to cancel;
  - Restore purchases;
  - Terms and Privacy links.

## 5. Hybrid monetization: coin packs and mystery boxes

- **Keep the subscription at the centre.** Consumables are the biggest potential uplift, but aggressive consumables can hurt renewals. Hybrid buyers are only 7% of buyers but bring 25% of revenue.
- **Measure blended ARPU** per user, not revenue per product. Hybrid tests produce convincing false positives.
- **Subscriber perks on consumables work.** Lensa gave subscribers 50% off credits. RevenueCat Virtual Currency can sell coin packs and grant coins through a subscription.
- **Honest anchoring.** Order packs from small to large and only mark a pack "Best value" when it really is the best value. Never add a fake decoy pack.

## 6. Store rules that shape the design

- **Apple 3.1.1:**
  - Randomized items bought for money must show the odds for each type of item before the purchase. This applies to mystery boxes, and the odds table sits on the offer.
  - Coins bought with money must never expire.
  - A restore mechanism is required.
- **Apple 3.1.2(a):**
  - A subscription must provide ongoing value.
  - It must work on all of the user's devices.
  - Users must not have to do extra tasks, such as checking in a number of times, to get what they paid for.

  For Bunny Sip this means legendary access, buddies, emotes and the quick-add widget unlock at once. The bonus path and challenges are extras on top. Monthly legendary drops and new challenges are the ongoing value.
- **Apple 5.6:** no manipulative practices.
- **Google Play, randomized items:** show the odds in advance and close to the purchase.
- **Google Play, subscriptions:**
  - Before purchase, show the price, billing period and trial terms without extra taps.
  - Do not name a plan "Free trial".
  - Provide an easy way to cancel, such as a link to the Play subscription center in Settings.
- **Grace period and lapses:** turn on Apple's billing grace period and Google's grace period and account hold. When a subscription lapses, keep the user's progress, coins and items.

## 7. Bunny Sip Plus: the concept

**Plus includes**

1. **Legendary items.** A new rarity above epic, in amber gold. The first four are Sternenkrone, Drachenkostüm, Regenbogenflügel and Mondumhang. Subscribers buy them with coins (600 to 900) or win them in challenges. One new legendary drop comes every month.
2. **Emotes.** Tap the bunny and pick a reaction: wink, blow a kiss or wave. After a logged drink the bunny sometimes reacts on its own. Free users only get the hop.
3. **Quick-add widget.** The small home screen widget (progress only) is free for everyone. The medium widget adds three quick-add cups that log without opening the app and needs Plus. The system widget pickers cannot hide a widget, so free users who place the medium one see a locked preview that opens the Plus sheet.
4. **Bonus path.** The 7th daily goal of the week becomes a bonus section of the weekly path. It has five more stations (coins 15, 20, 25, a fun fact and a free mystery box at the end). Free users see the section locked.
5. **Drink buddies.** Cat, llama and Shiba Inu as alternatives to the bunny. Outfits and fur colours only fit the bunny.
6. **Plus challenges.** Three new challenges every month, for example a tea week, an early bird or a rainbow of 7 drinks. They reward legendary items, mystery boxes and coins.
7. **Coin perks.** 150 Plus coins every month and +20% coins on coin packs.

**Free for everyone (added after design review)**

- **Colour themes.** Erdbeere (default pink), Lavendel, Salbei and Pfirsich, each with a light and a dark variant. A theme changes background, surfaces, text, borders, primary and secondary only. Semantic colours (water, carrot, mint, coins, drinks, epic, legendary, Plus) stay the same.
- **Small widget.** Today's progress on the home screen.

**One-time purchases**

| Product | Price | Notes |
|---|---|---|
| 250 coins | 1,99 € | |
| 700 coins | 4,99 € | |
| 1.600 coins | 9,99 € | best value |
| 1 mystery box | 1,99 € | |
| 2 mystery boxes | 3,49 € | |
| 5 mystery boxes | 7,99 € | best value |

Mystery box rules:
- A box unlocks one item the user does not own yet, so there are no duplicates.
- If every item of a rarity is owned, the user gets coins instead.
- Free odds: normal 75%, epic 25%.
- Plus odds: normal 65%, epic 28%, legendary 7%.
- The odds sit right next to the buy button.

**Plans**

| Plan | Price | Notes |
|---|---|---|
| Yearly | 29,99 € | Pre-selected. 7 days free, then 29,99 € per year. Shown with "2,50 € / Monat" and "Spare 50%". |
| Monthly | 4,99 € | No trial. |

Lifetime comes later as a promotion, priced at 5 times the yearly price or more.

**Where Plus appears**

| Moment | Form | Cap |
|---|---|---|
| End of onboarding, after the personal goal ("Dein Plan") | 2-step paywall: value, then timeline with plans | once |
| Tap on a legendary item, buddy, emote, widget or the locked bonus path | Plus sheet that shows the tapped item | on tap only |
| Goal reached, week complete | Soft card under the celebration, never full screen | at most 1 per week |
| Settings | Plus row with status, manage, restore | always |
| Never | while logging a drink, in the first 10 seconds after opening the app, more than one full-screen paywall per session | |

**Lapse and win-back**
- When Plus ends, owned legendary items stay owned and wearable, coins stay, and the buddy switches back to the bunny.
- The bonus path, emotes, the medium widget and challenges lock again. The small widget keeps working.
- Win-back messages go out on day 7, 21 and 45 for monthly subscribers, and right away for a cancelled trial. Use RevenueCat Customer Center for the cancellation survey and offers.

## 8. Metrics to watch

- Download to trial: category median 6.9%.
- Trial to paid: median 37.7%, top quartile 51.4%.
- D35 download to paid: median 2.9%.
- Refunds.
- Blended ARPU over 60 days.
- Reminder opt-in.
- 7-day retention of free users. This guards the core loop and must not drop after a paywall test.

## Sources

- SOSA 2026: https://www.revenuecat.com/state-of-subscription-apps-2026/
- Benchmarks 2026: https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026
- Free trial length: https://www.revenuecat.com/blog/growth/free-trial-length
- Paywall placement: https://www.revenuecat.com/blog/growth/paywall-placement
- Hard vs soft paywall: https://www.revenuecat.com/blog/growth/hard-paywall-vs-soft-paywall
- How top apps approach paywalls: https://www.revenuecat.com/blog/growth/how-top-apps-approach-paywalls/
- Multi-step paywalls: https://www.revenuecat.com/blog/growth/multi-step-paywall
- Paywall redesign case studies: https://www.revenuecat.com/blog/growth/paywall-redesigns-case-studies
- RIP toggle paywall: https://www.revenuecat.com/blog/growth/rip-toggle-paywall
- Blinkist-style paywall: https://www.revenuecat.com/blog/engineering/how-to-build-a-blinkist-style-paywall-using-revenuecat-webhooks-and-zapier
- Trial notifications: https://www.revenuecat.com/blog/engineering/how-to-add-trial-notifications-to-your-subscriptions
- Apps with heart: https://www.revenuecat.com/blog/growth/apps-with-heart
- Lifetime subscriptions: https://www.revenuecat.com/blog/growth/lifetime-subscriptions
- Freemium to subscribers: https://www.revenuecat.com/blog/growth/how-to-turn-freemium-users-into-loyal-subscribers
- Contextual paywall targeting: https://www.revenuecat.com/blog/growth/contextual-paywall-targeting
- Monetization and UX: https://www.revenuecat.com/blog/growth/is-monetization-hurting-your-apps-user-experience
- App Growth Annual 2025 lessons: https://www.revenuecat.com/blog/company/lessons-from-app-growth-annual-2025
- Duolingo on Sub Club: https://www.revenuecat.com/blog/growth/cem-kansu-duolingo-sub-club-podcast-2026
- Gamification guide: https://www.revenuecat.com/blog/growth/gamification-in-apps-complete-guide
- Hybrid monetization: https://www.revenuecat.com/blog/growth/hybrid-monetization-techniques
- Virtual currency: https://www.revenuecat.com/blog/company/revenuecat-virtual-currency
- Pricing psychology: https://www.revenuecat.com/blog/growth/subscription-pricing-psychology-how-to-influence-purchasing-decisions
- Cancellation flows: https://www.revenuecat.com/blog/growth/app-cancellation-flow-best-practices
- Reactivation: https://www.revenuecat.com/blog/growth/app-reactivation-strategy-how-to
- Win-back timing: https://www.revenuecat.com/blog/growth/when-is-the-best-time-to-send-a-win-back-offer
- Win-back examples: https://www.revenuecat.com/blog/growth/win-back-campaign-examples-ideas
- Sub Club, BoldVoice: https://www.revenuecat.com/blog/growth/anada-lakra-boldvoice-sub-club-podcast-2026
- [non-RC] Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- [non-RC] Apple subscriptions: https://developer.apple.com/app-store/subscriptions/
- [non-RC] Google Play payments policy: https://support.google.com/googleplay/android-developer/answer/9858738
- [non-RC] Google Play subscriptions policy: https://support.google.com/googleplay/android-developer/answer/9900533
- [non-RC] Google Play account hold default: https://support.google.com/googleplay/android-developer/answer/16631229
- [non-RC] Android subscription lifecycle: https://developer.android.com/google/play/billing/lifecycle/subscriptions
