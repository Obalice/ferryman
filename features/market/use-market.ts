import { useQuery } from '@tanstack/react-query'
import { AppConfig } from '@/constants/app-config'
import { Token } from '@/game/market'
import { SAMPLE_TOKENS } from '@/features/market/sample'

export interface Market {
  fetchedAt: string | null
  /** False when the app is showing built-in sample numbers instead of CoinGecko data. */
  live: boolean
  tokens: Token[]
}

const isToken = (t: unknown): t is Token => {
  const o = t as Record<string, unknown> | null
  return (
    !!o &&
    typeof o.id === 'string' &&
    typeof o.symbol === 'string' &&
    typeof o.name === 'string' &&
    ['price', 'change24h', 'volume', 'marketCap', 'high24h', 'low24h'].every((k) => typeof o[k] === 'number')
  )
}

export async function fetchMarket(apiUrl = AppConfig.apiUrl): Promise<Market> {
  if (!apiUrl) throw new Error('No backend URL is set. Add EXPO_PUBLIC_FERRYMAN_API to .env.')
  const response = await fetch(`${apiUrl}/v1/markets`)
  if (!response.ok) throw new Error(`The price service answered ${response.status}`)
  const body = (await response.json()) as { fetchedAt?: string; tokens?: unknown[] }
  const tokens = (body.tokens ?? []).filter(isToken)
  if (tokens.length === 0) throw new Error('The price service returned no tokens')
  return { fetchedAt: body.fetchedAt ?? null, live: true, tokens }
}

export const SAMPLE_MARKET: Market = { fetchedAt: null, live: false, tokens: SAMPLE_TOKENS }

/** Live market data, refreshed every minute. Falls back to labeled sample numbers when the backend is unreachable. */
export function useMarket() {
  const query = useQuery({ queryFn: () => fetchMarket(), queryKey: ['market'], refetchInterval: 60_000, retry: 1 })
  const market = query.data ?? (query.isError ? SAMPLE_MARKET : null)
  return { error: query.error, loading: query.isLoading, market, refetch: query.refetch }
}
