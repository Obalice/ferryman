import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import {
  createSolanaDevnet,
  createSolanaLocalnet,
  createSolanaMainnet,
  createSolanaTestnet,
  SolanaCluster,
} from '@wallet-ui/react-native-kit'

export class AppConfig {
  static identity: DappIdentity = { name: 'Ferryman', uri: 'https://obalice.com' }
  // The first network is the one the app uses. The Seeker's wallet works on mainnet, so a devnet
  // default makes "Record it on Solana" fail with a network mismatch.
  static networks: SolanaCluster[] = [
    createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }),
    createSolanaDevnet({ url: 'https://api.devnet.solana.com' }),
    createSolanaLocalnet({ url: 'http://localhost:8899' }),
    createSolanaTestnet({ url: 'https://api.testnet.solana.com' }),
  ]
  /** Base URL of the Ferryman backend that proxies CoinGecko. Set EXPO_PUBLIC_FERRYMAN_API in .env. */
  static apiUrl: string = (process.env.EXPO_PUBLIC_FERRYMAN_API ?? '').replace(/\/+$/, '')
  static coingeckoUrl = 'https://www.coingecko.com/?utm_source=ferryman&utm_medium=referral'
}
