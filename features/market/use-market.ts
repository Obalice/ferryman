import { useQuery } from '@tanstack/react-query'
import { AppConfig } from '@/constants/app-config'
import { Token } from '@/game/market'
import { SAMPLE_TOKENS } from '@/features/market/sample'
import { formatError } from '@/utils/format-error'

export interface Market {
  fetchedAt: string | null
  /** False when the app is showing built-in sample numbers instead of CoinGecko data. */
  live: boolean
  /** Why the app fell back to sample numbers, in words a player can read. */
  problem?: string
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

/** The weekly fields are optional extras: keep them only when they are well formed. */
function tidy(token: Token): Token {
  const spark = Array.isArray(token.spark) ? token.spark.filter((p) => typeof p === 'number' && Number.isFinite(p)) : []
  return {
    ...token,
    change7d: typeof token.change7d === 'number' ? token.change7d : null,
    spark: spark.length >= 2 ? spark : undefined,
  }
}

export async function fetchMarket(apiUrl = AppConfig.apiUrl): Promise<Market> {
  if (!apiUrl) throw new Error('This build is not connected to the price service yet.')
  const response = await fetch(`${apiUrl}/v1/markets`)
  if (!response.ok) throw new Error(`The price service answered ${response.status}`)
  const body = (await response.json()) as { fetchedAt?: string; tokens?: unknown[] }
  const tokens = (body.tokens ?? []).filter(isToken).map(tidy)
  if (tokens.length === 0) throw new Error('The price service returned no tokens')
  return { fetchedAt: body.fetchedAt ?? null, live: true, tokens }
}

export const SAMPLE_MARKET: Market = { fetchedAt: null, live: false, tokens: SAMPLE_TOKENS }

/**
 * Live market data, refreshed every minute. Falls back to labeled sample numbers when the backend is
 * unreachable.
 *
 * The fallback is returned as data instead of thrown. A thrown error makes React Query drop back to
 * "loading" on every retry, which blanked whatever screen was showing, including a mission in flight.
 */
export function useMarket() {
  const query = useQuery({
    queryFn: async (): Promise<Market> => {
      try {
        return await fetchMarket()
      } catch (error) {
        return { ...SAMPLE_MARKET, problem: formatError(error) }
      }
    },
    queryKey: ['market'],
    refetchInterval: 60_000,
  })
  return { loading: query.isLoading, market: query.data ?? null, refetch: query.refetch }
}
