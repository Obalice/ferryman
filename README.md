# Ferryman: fly the market

Learn crypto markets by flying them.

Ferryman is a Seeker game about getting a payment across a gap. You launch relay satellites from Earth and park them on rings until the Earth-Moon link opens. Every mission carries a payment in a real token, and that token's live market data sets the field you fly:

| Live number (CoinGecko)   | What it does to the mission     | What it teaches                       |
| ------------------------- | ------------------------------- | ------------------------------------- |
| 24h price change          | How far the rings drift         | Volatility                            |
| Volume / market cap       | How wide the rings are          | Liquidity                             |
| 24h high-low range        | Debris sweeping your lanes      | A choppy day                          |
| 24h range, scaled by time | The "at risk in transit" figure | Why a slow link favors a stable asset |
| Distance from $1.00       | Shown for stablecoins           | What a peg is                         |
| 7-day price line          | The market call before launch   | A day versus a trend                  |

After each mission a debrief explains, in plain language and with the day's actual numbers, what the market did to the field you just flew. Then you sign a delivery receipt with your wallet.

It is built for a phone: you aim by dragging back and letting go, like a pool shot. Missions are free play: there is no limit on satellites, so a miss costs time and points, never the run.

Parking satellites back to back without a miss builds a chain that pays more each time. The **Daily Link** picks one cargo a day, the same for every player, and keeps your best score for the day.

Sound effects are short synthesized tones made for this game, and can be turned off on the home screen.

The name comes from the old stories, where a ferryman carried travelers across the river for one small coin, an obol. Here the river is the gap between worlds and the fare is a payment.

> Built for the Long Tail hackathon (Seeker Mobile Apps with CoinGecko Data), 9 to 15 December 2026.

**Demo video (2:16):** https://youtu.be/QS51EpEhVkE

## Try it

**Download the APK:** [latest release](https://github.com/Obalice/ferryman/releases/latest) (`app-release.apk`).

1. On a Solana Seeker (or any Android phone with a Mobile Wallet Adapter wallet), open the release page and download `app-release.apk`.
2. Open the file to install it. Android will ask you to allow installs from your browser or file manager; allow it once.
3. Open **Ferryman**. Prices load on their own; there is nothing to configure and no account to create.
4. Tap **Connect**, then pick any cargo. Make the market call, tap **Begin**, and drag back and let go to launch.
5. After the link opens, tap **Debrief**, then **Sign delivery receipt**. Signing is free and puts your score on the leaderboard.
6. **Record it on Solana** is optional. It sends a real mainnet memo transaction, so the wallet needs a little SOL for the network fee (a fraction of a cent).

You can fly missions without connecting a wallet; the wallet is only needed to sign and record. The app talks to a small hosted backend for prices and the leaderboard, so a judge does not need a CoinGecko key to run it.

## Screenshots

|                                              Cargo list: live prices set each mission                                              |                                                 Market call and the 7-day price line                                                 |                                                    A satellite in flight                                                     |
| :--------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/cargo.png" width="240" alt="Cargo list with live CoinGecko prices and a difficulty tag for each token"> | <img src="docs/screenshots/market-call.png" width="240" alt="Mission report with a correct market call and a seven day price chart"> | <img src="docs/screenshots/flight.png" width="240" alt="A satellite flying toward a target ring between Earth and the Moon"> |

|                                                   Link open                                                    |                                             Debrief: what the market did                                              |                                               Leaderboard                                               |
| :------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/link-open.png" width="240" alt="Three parked satellites linking Earth to the Moon"> | <img src="docs/screenshots/debrief.png" width="240" alt="Debrief with score and lessons on peg, trend and liquidity"> | <img src="docs/screenshots/leaderboard.png" width="240" alt="Leaderboard with one wallet-signed score"> |

## How Coingecko API is used

CoinGecko data is the level designer. Nothing about a mission's difficulty is hand-tuned per token.

- The app calls one endpoint through our backend: `GET /coins/markets` (`vs_currency=usd`, a fixed list of Solana-ecosystem coin ids, `price_change_percentage=24h,7d`, `sparkline=true`). We use `current_price`, `price_change_percentage_24h`, `price_change_percentage_7d_in_currency`, `sparkline_in_7d`, `total_volume`, `market_cap`, `high_24h` and `low_24h`.
- **Market call:** before launch the player guesses whether the token is up or down over the last 7 days. The answer and the week's price line are revealed once they commit, a right call adds to the score, and the debrief explains how today's move compares with the week's.
- [`game/market.ts`](game/market.ts) turns those fields into a mission: ring drift, ring radius, debris count, and the debrief text. The mapping is deterministic and unit-tested in [`game/market.test.ts`](game/market.test.ts), including a test that every generated mission can be completed.
- The cargo list on the home screen shows each token's price and 24h change and previews what they will do to the mission ("2 drifting · 1 debris").
- Prices refresh every 60 seconds on the cargo list. Once a mission begins it keeps the snapshot it was briefed with, and no refresh touches the screen until the player is back on the list.
- **The API key never ships in the APK.** The app only talks to [`worker/`](worker), a Cloudflare Worker that holds the key as a secret, calls CoinGecko, trims the response and caches it for 60 seconds.
- Attribution ("Data provided by CoinGecko", linked) is shown on every screen that displays market data: the cargo list, the mission report, the play screen and the debrief.
- If the backend cannot be reached the app says so and shows clearly labeled sample numbers instead of pretending to be live.

## How Solana Mobile is used

- Built on the official `expo-kit-minimal` template from Solana Mobile's templates (one of the templates `npx solana-mobile@latest create` offers), a native Expo / React Native app. There is no web view.
- **Connect** uses Seeker Connect (`@solana-mobile/seeker-connect-react-native`) through the template's `SeekerWalletProvider`, with the native `SeekerConnectButton`. It works with the Seeker's Seed Vault Wallet and with other Mobile Wallet Adapter wallets.
- **Sign:** after a link opens, the player signs a plain-text delivery receipt (`signMessages`). The receipt names the cargo, the CoinGecko price and timestamp it was flown at, the result, and the signer. Signing is free and moves no funds.
- **On-chain record (optional):** "Record it on Solana" sends a Memo-program transaction with a compact version of the receipt (`signAndSendTransactions`). The app runs on mainnet, because that is the network the Seeker wallet works on, so this is a real transaction and costs the usual network fee (a fraction of a cent).
- **Leaderboard:** the signed receipt is also the leaderboard entry. The app posts the receipt text and signature to the backend, which verifies the Ed25519 signature against the wallet address in the receipt before recording the score. Only runs flown on live CoinGecko prices count. The signature proves which wallet posted a score; it does not prove the score was earned, because the receipt is written by the app. That is acceptable for a game with nothing at stake and would need server-side replay checks before it carried prizes.
- Declined or failed wallet requests are shown to the player; none fail silently (see `features/game/game-ui.test.tsx`).

## Setup

You need Node 22+, an Android development environment, and a wallet on the device (the Seeker's own wallet, or [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) on an emulator).

```bash
npx -y solana-mobile@latest doctor   # checks your Android setup
npm install
```

To run the app from source without deploying anything, skip step 1 and point the app at the hosted backend in step 2: `EXPO_PUBLIC_FERRYMAN_API=https://ferryman-api.daniel-forbes.workers.dev`. That is the same backend the release APK uses.

On Windows, a first Android build can fail with "Filename longer than 260 characters". The fix that worked for this project: enable Windows long paths (the `LongPathsEnabled` registry setting), install CMake 3.31.6 from Android Studio's SDK Tools, add `android.cmakeVersion=3.31.6` to `%USERPROFILE%\.gradle\gradle.properties`, and delete `android\app\.cxx` before rebuilding.

### 1. Backend (holds the CoinGecko key and the leaderboard)

```bash
cd worker
npx wrangler deploy
npx wrangler secret put COINGECKO_API_KEY   # paste your key when asked
```

The first deploy also creates the KV namespace the leaderboard is stored in (wrangler 4.45 or newer does this for a binding with no id). On an older wrangler, run `npx wrangler kv namespace create BOARD` and add the id it prints to `worker/wrangler.toml`.

`COINGECKO_PLAN` in `worker/wrangler.toml` is `pro` for paid plans (including the hackathon's Analyst access) or `demo` for a free demo key. Check it works: open `https://<your-worker>/v1/markets` and `https://<your-worker>/v1/leaderboard`.

### 2. App

```bash
cp .env.example .env    # then set EXPO_PUBLIC_FERRYMAN_API to your worker URL
npm run android         # builds, installs and starts the dev server
```

No key goes in `.env` or anywhere in the app. `.env` holds only the backend URL.

### 3. Release APK

```bash
npx expo run:android --variant release
```

This builds, installs and opens the standalone app. The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. The hackathon build is signed with the debug keystore; see the Solana Mobile [publishing guide](https://docs.solanamobile.com/dapp-store/intro) for store signing.

## Tests

```bash
npm run test    # engine, market mapping and screens with a mocked wallet
npm run test:worker   # the backend, run in Node against a fake CoinGecko and fake storage
npm run ci      # type check, lint, format check, tests, Android prebuild
```

The engine ([`game/engine.ts`](game/engine.ts)) is pure functions, so whole games are played out in tests without a device. The wallet flows (connect, sign, the mainnet memo transaction and the signed leaderboard post) were checked by hand on a Solana Seeker. The template's `e2e/` scripts are included but were not part of that check.

## Project layout

```
app/                 screens (expo-router): cargo list, mission, leaderboard
game/                engine and the CoinGecko-to-mission mapping (pure TypeScript, tested)
features/game/       the field (react-native-svg), mission play, debrief and receipt
features/market/     live market hook and labeled sample fallback
features/leaderboard/  leaderboard client
features/wallet/     connect card
components/          Seeker wallet provider (from the template), attribution, buttons
worker/              Cloudflare Worker: CoinGecko proxy and leaderboard
```

## Credits

Market data by [CoinGecko](https://www.coingecko.com/?utm_source=ferryman&utm_medium=referral). Built on the Solana Mobile `expo-kit-minimal` template. An Obalice game.
