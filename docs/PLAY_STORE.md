# Shipping to Google Play

Everything in this repo up to and including a signed `.aab` is automated. What
is *not* here, and cannot be, is anything that needs your Google accounts: the
Play Console listing, the real product IDs, the AdMob unit, and the signing key.
This document is the checklist for those.

> **Nothing here has been run against a real Play account.** The billing and ads
> code paths are written against the documented plugin APIs and exercised
> against the built-in simulations. Budget time to test them on a real device
> with a real internal-testing track before you rely on them.

---

## 1. Build the app

```bash
npm install
npm run android:sync      # builds the web app and copies it into android/
npm run android:apk       # a signed APK, for sideloading onto a test device
npm run android:bundle    # the .aab you upload to Play
```

Both build commands need a JDK and the Android SDK. The easiest way to get both
is to install Android Studio and run `npm run android:open` once — it will
prompt for anything missing.

Artefacts land in:

- `android/app/build/outputs/bundle/release/app-release.aab`
- `android/app/build/outputs/apk/release/app-release.apk`

## 2. Create the signing key

Play identifies your app by its signing key forever. Losing it means losing the
ability to update the listing, so back it up somewhere durable.

```bash
keytool -genkey -v -keystore whats-ours-upload.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Then copy `android/keystore.properties.example` to
`android/keystore.properties` and fill in the four values. That file is
gitignored; keep it out of version control and out of screenshots.

Enrol in **Play App Signing** when you first upload. Google then holds the app
signing key and your `.jks` is only the *upload* key — which can be reset if you
lose it. Do this; the alternative has no recovery path.

## 3. Set the package name and version

`capacitor.config.ts` holds `appId: 'com.yaguana.whatsours'`. **Change this to a
domain you control before the first upload** — it can never be changed
afterwards. Then re-run `npx cap sync android`.

Version numbers live in `android/app/build.gradle`:

- `versionCode` — an integer that must increase on every upload.
- `versionName` — what players see, e.g. `1.0.0`.

## 4. Create the in-app products

In the Play Console under **Monetise → Products → In-app products**, create one
**managed product** (non-consumable) for each entry in `src/store/catalog.ts`.
The IDs must match exactly:

| Product ID | Suggested price | What it grants |
|---|---|---|
| `pack.deep_jungle` | $3.99 | Five levels in the Deep Jungle |
| `pack.stone_fortress` | $3.99 | Five levels in the Stone Fortress |
| `bundle.whole_island` | $6.99 | Both packs plus the Storm-Touched outfit |
| `cosmetic.storm` | $1.99 | Storm-Touched outfit |
| `cosmetic.ancestor` | $2.99 | Ancestor's Regalia outfit |
| `tip.supporter` | $4.99 | A supporter mark, nothing else |

All six are **non-consumable**: bought once, owned forever, and restorable on a
new device. None of them is a currency or a random reward, which keeps you out
of the loot-box disclosure rules entirely.

## 5. Wire up real billing

The billing adapter in `src/store/billing.ts` detects the
`cordova-plugin-purchase` runtime and falls back to a labelled simulation when
it is absent — which is why the web build has no billing dependency at all.

To turn on real purchases:

```bash
npm install cordova-plugin-purchase
npx cap sync android
```

That is the whole client change. `PlayBilling` registers every catalogue ID,
acknowledges approved transactions (Play auto-refunds anything unacknowledged
after three days — the code already handles this), and reads prices back for the
shop.

### Validate receipts server-side before you take real money

The game caches entitlements in `localStorage` so purchases work offline. That
cache is not proof of purchase: anyone can edit it. For a paid app this is the
gap to close, in this order:

1. Stand up a small endpoint that takes a purchase token and calls the
   [Play Developer API `purchases.products.get`](https://developers.google.com/android-publisher).
2. Have the client send its token there on launch and after each purchase.
3. Treat the server's answer as authoritative; keep the local cache only as an
   offline fallback.

Until then, treat entitlements as advisory. Nothing sold affects other players,
so the blast radius of a forged unlock is one person's own copy — but the honest
framing is that this is unvalidated.

## 6. Wire up rewarded ads (optional)

Ads are opt-in and used in exactly one place: **Stand Again** on the defeat
screen. There are no interstitials and nothing plays unprompted.

```bash
npm install @capacitor-community/admob
npx cap sync android
```

Then in `src/game/game.ts`, replace `REWARDED_AD_UNIT` (currently Google's
public test unit) with your real rewarded unit, and set `testing: false` in the
`createAds` call.

You will also need:

- Your AdMob **App ID** in `android/app/src/main/AndroidManifest.xml` as a
  `com.google.android.gms.ads.APPLICATION_ID` meta-data tag.
- A consent flow (Google's User Messaging Platform) if you ship in the EEA or UK.
- The `com.google.android.gms.permission.AD_ID` permission, plus a matching
  Data Safety declaration.

If you would rather not ship ads at all, delete the `revive` branch in
`Game.watchAdAndRevive` and drop the `Stand Again` button from
`layoutResults` — nothing else depends on them.

## 7. Store listing

`npm run android:icons` generates, from the game's own art:

- every launcher density, legacy and adaptive
- `store-assets/play-icon-512.png` — the listing icon
- `store-assets/play-feature-1024x500.png` — the feature graphic

You still need at least two phone screenshots. `SHOT_DIR=shots npm run test:e2e`
writes a full set from a real playthrough at 390×844; pick from those.

## 8. Declarations you will have to fill in

Play asks the same questions of every game. The honest answers for this build:

| Section | Answer |
|---|---|
| **Ads** | Yes, if you enabled AdMob. No otherwise. |
| **In-app purchases** | Yes — $1.99–$6.99 |
| **Data collection** | The game itself collects nothing and has no analytics or accounts. If you enable AdMob, declare what it collects (device/advertising ID) and add a privacy policy URL. |
| **Data sharing** | None from the game. AdMob shares with Google if enabled. |
| **Encryption** | No, beyond standard HTTPS |
| **Target audience** | Choose deliberately. Cartoon combat with no blood usually lands at PEGI 7 / ESRB E10+. If you target under-13s you must turn off ad personalisation and complete the Families policy questionnaire. |
| **Content rating** | Fantasy violence; no blood, gore, language, gambling or randomised rewards |
| **Government app** | No |

You need a **privacy policy URL** even with no data collection if you ship ads.
`docs/PRIVACY_POLICY.md` is a starting draft — read it, correct it, and host it.

## 9. Before you press publish

- [ ] `npm run test:e2e` passes
- [ ] Package name set to a domain you own
- [ ] Upload key created and backed up; Play App Signing enrolled
- [ ] All six product IDs created and **activated** in the Console
- [ ] A real purchase and a **restore** tested on a device via an internal
      testing track, with a licence-tested account
- [ ] Back button behaves on every screen (it is wired to `Game.goBack`)
- [ ] Tested on a low-end device, not just an emulator
- [ ] Data Safety and content rating submitted
- [ ] Privacy policy hosted and linked

## Things that will bite you

- **A `versionCode` you forgot to bump** is the single most common upload
  rejection.
- **Test purchases only work** for accounts on your licence-testers list, on a
  build signed with the same key you uploaded, from a track Play knows about.
  Sideloading a locally-built APK will not do it.
- **Play requires acknowledgement** of every purchase within three days. The
  adapter does this, but if you replace it, keep that behaviour.
- **Changing a product ID** after launch orphans everyone who bought the old
  one. Get the IDs right the first time.
