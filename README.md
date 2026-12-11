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

After each mission a debrief explains, in plain language and with the day's actual numbers, what the market did to the field you just flew. Then you sign a delivery receipt with your wallet.

It is built for a phone: you aim by dragging back and letting go, like a pool shot.

> Status: test build for the Long Tail hackathon (Seeker Mobile Apps track). Built from 9 December 2026.

## Screenshots

_To add before submission: cargo list, a mission in flight, the debrief, and the wallet signing sheet._

## How Coingecko API is used

CoinGecko data is the level designer. Nothing about a mission's difficulty is hand-tuned per token.

- The app calls one endpoint through our backend: `GET /coins/markets` (`vs_currency=usd`, a fixed list of Solana-ecosystem coin ids, `price_change_percentage=24h`). We use `current_price`, `price_change_percentage_24h`, `total_volume`, `market_cap`, `high_24h` and `low_24h`.
- [`game/market.ts`](game/market.ts) turns those fields into a mission: ring drift, ring radius, debris count, and the debrief text. The mapping is deterministic and unit-tested in [`game/market.test.ts`](game/market.test.ts), including a test that every generated mission can be completed.
- The cargo list on the home screen shows each token's price and 24h change and previews what they will do to the mission ("2 drifting · 1 debris").
- Prices refresh every 60 seconds. A mission is flown against the numbers it was briefed with, so the field does not change mid-flight.
- **The API key never ships in the APK.** The app only talks to [`worker/`](worker), a Cloudflare Worker that holds the key as a secret, calls CoinGecko, trims the response and caches it for 60 seconds.
- Attribution ("Data provided by CoinGecko", linked) is shown on every screen that displays market data: the cargo list, the mission report, the play screen and the debrief.
- If the backend cannot be reached the app says so and shows clearly labeled sample numbers instead of pretending to be live.

## How Solana Mobile is used

- Started from the official `expo-kit-minimal` template (`npx solana-mobile@latest create`), a native Expo / React Native app. There is no web view.
- **Connect** uses Seeker Connect (`@solana-mobile/seeker-connect-react-native`) through the template's `SeekerWalletProvider`, with the native `SeekerConnectButton`. It works with the Seeker's Seed Vault Wallet and with other Mobile Wallet Adapter wallets.
- **Sign:** after a link opens, the player signs a plain-text delivery receipt (`signMessages`). The receipt names the cargo, the CoinGecko price and timestamp it was flown at, the result, and the signer. Signing is free and moves no funds.
- **On-chain record (optional):** "Record it on Solana" sends a Memo-program transaction with a compact version of the receipt (`signAndSendTransactions`). The app runs on mainnet, because that is the network the Seeker wallet works on, so this is a real transaction and costs the usual network fee (a fraction of a cent).
- Declined or failed wallet requests are shown to the player; none fail silently (see `features/game/game-ui.test.tsx`).

## Setup

You need Node 22+, an Android development environment, and a wallet on the device (the Seeker's own wallet, or [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases) on an emulator).

```bash
npx -y solana-mobile@latest doctor   # checks your Android setup
npm install
```

### 1. Backend (holds the CoinGecko key)

```bash
cd worker
npx wrangler deploy
npx wrangler secret put COINGECKO_API_KEY   # paste your key when asked
```

`COINGECKO_PLAN` in `worker/wrangler.toml` is `pro` for paid plans (including the hackathon's Analyst access) or `demo` for a free demo key. Check it works: open `https://<your-worker>/v1/markets`.

### 2. App

```bash
cp .env.example .env    # then set EXPO_PUBLIC_FERRYMAN_API to your worker URL
npm run android         # builds, installs and starts the dev server
```

No key goes in `.env` or anywhere in the app. `.env` holds only the backend URL.

### 3. Release APK

```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
```

See the Solana Mobile [publishing guide](https://docs.solanamobile.com/dapp-store/intro) for signing.

## Tests

```bash
npm run test    # engine, market mapping and screens with a mocked wallet
npm run ci      # type check, lint, format check, tests, Android prebuild
```

The engine ([`game/engine.ts`](game/engine.ts)) is pure functions, so whole games are played out in tests without a device. Wallet flows on a real device are covered by the template's `e2e/` scripts and by hand.

## Project layout

```
app/                 screens (expo-router): cargo list, mission
game/                engine and the CoinGecko-to-mission mapping (pure TypeScript, tested)
features/game/       the field (react-native-svg), mission play, debrief and receipt
features/market/     live market hook and labeled sample fallback
features/wallet/     connect card
components/          Seeker wallet provider (from the template), attribution, buttons
worker/              Cloudflare Worker that proxies CoinGecko
```

## Credits

Market data by [CoinGecko](https://www.coingecko.com/?utm_source=ferryman&utm_medium=referral). Built on the Solana Mobile `expo-kit-minimal` template. An Obalice game.
