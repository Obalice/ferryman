import { Token } from '@/game/market'

/**
 * Illustrative numbers shown only when the backend cannot be reached. The app labels them
 * "Sample data" wherever they appear; they are not live prices.
 */
export const SAMPLE_TOKENS: Token[] = [
  {
    change24h: 3.2,
    change7d: -4.5,
    high24h: 153,
    id: 'solana',
    low24h: 146,
    marketCap: 80e9,
    name: 'Solana',
    price: 150,
    spark: [157, 158, 156, 153, 151, 152, 149, 147, 148, 146, 147, 150],
    symbol: 'sol',
    volume: 4e9,
  },
  {
    change24h: 0.01,
    change7d: 0.0,
    high24h: 1.001,
    id: 'usd-coin',
    low24h: 0.999,
    marketCap: 60e9,
    name: 'USDC',
    price: 1.0,
    spark: [1.0, 1.0, 0.9999, 1.0, 1.0001, 1.0, 1.0, 0.9999, 1.0, 1.0],
    symbol: 'usdc',
    volume: 9e9,
  },
  {
    change24h: -5.4,
    change7d: 6.2,
    high24h: 0.92,
    id: 'jupiter-exchange-solana',
    low24h: 0.84,
    marketCap: 2.5e9,
    name: 'Jupiter',
    price: 0.86,
    spark: [0.81, 0.82, 0.84, 0.83, 0.86, 0.89, 0.91, 0.9, 0.92, 0.91, 0.88, 0.86],
    symbol: 'jup',
    volume: 1.2e8,
  },
  {
    change24h: -11.0,
    change7d: -18.2,
    high24h: 0.000031,
    id: 'bonk',
    low24h: 0.000026,
    marketCap: 2e9,
    name: 'Bonk',
    price: 0.000027,
    spark: [0.000033, 0.000034, 0.000032, 0.000031, 0.000031, 0.00003, 0.000029, 0.00003, 0.000029, 0.000028, 0.000027],
    symbol: 'bonk',
    volume: 3e8,
  },
]
