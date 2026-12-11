import { Token } from '@/game/market'

/**
 * Illustrative numbers shown only when the backend cannot be reached. The app labels them
 * "Sample data" wherever they appear; they are not live prices.
 */
export const SAMPLE_TOKENS: Token[] = [
  {
    change24h: 3.2,
    high24h: 153,
    id: 'solana',
    low24h: 146,
    marketCap: 80e9,
    name: 'Solana',
    price: 150,
    symbol: 'sol',
    volume: 4e9,
  },
  {
    change24h: 0.01,
    high24h: 1.001,
    id: 'usd-coin',
    low24h: 0.999,
    marketCap: 60e9,
    name: 'USDC',
    price: 1.0,
    symbol: 'usdc',
    volume: 9e9,
  },
  {
    change24h: -5.4,
    high24h: 0.92,
    id: 'jupiter-exchange-solana',
    low24h: 0.84,
    marketCap: 2.5e9,
    name: 'Jupiter',
    price: 0.86,
    symbol: 'jup',
    volume: 1.2e8,
  },
  {
    change24h: -11.0,
    high24h: 0.000031,
    id: 'bonk',
    low24h: 0.000026,
    marketCap: 2e9,
    name: 'Bonk',
    price: 0.000027,
    symbol: 'bonk',
    volume: 3e8,
  },
]
