import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import {
  createSolanaDevnet,
  createSolanaLocalnet,
  createSolanaTestnet,
  SolanaCluster,
} from '@wallet-ui/react-native-kit'

export class AppConfig {
  static identity: DappIdentity = { name: 'Ferryman', uri: 'https://obalice.com' }
  static networks: SolanaCluster[] = [
    createSolanaDevnet({ url: 'https://api.devnet.solana.com' }),
    createSolanaLocalnet({ url: 'http://localhost:8899' }),
    createSolanaTestnet({ url: 'https://api.testnet.solana.com' }),
  ]
  /** Base URL of the Ferryman backend that proxies CoinGecko. Set EXPO_PUBLIC_FERRYMAN_API in .env. */
  static apiUrl: string = (process.env.EXPO_PUBLIC_FERRYMAN_API ?? '').replace(/\/+$/, '')
  static coingeckoUrl = 'https://www.coingecko.com/?utm_source=ferryman&utm_medium=referral'
}
