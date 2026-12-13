import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import { read, Token } from '@/game/market'

const KEY = 'ferryman:daily:v1'

export interface DailyRecord {
  best: number
  day: string
  runs: number
}

/** The UTC date, e.g. "2026-12-13". The Daily Link changes at midnight UTC for everyone at once. */
export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

export function hoursToNextDay(date = new Date()) {
  const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1)
  return Math.max(1, Math.ceil((next - date.getTime()) / 3_600_000))
}

/**
 * Today's cargo: the same token for every player on a given day. Stablecoins are left out because
 * their missions barely move. The pick depends only on the date and the token ids, not on prices.
 */
export function dailyToken(tokens: Token[], day = dayKey()): Token | null {
  const lively = tokens.filter((t) => !read(t).stable)
  const pool = (lively.length ? lively : tokens).slice().sort((a, b) => a.id.localeCompare(b.id))
  if (pool.length === 0) return null
  let hash = 2166136261
  for (const ch of day) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
  return pool[(hash >>> 0) % pool.length]
}

export async function loadDaily(day = dayKey()): Promise<DailyRecord | null> {
  try {
    const record = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as DailyRecord | null
    return record && record.day === day && typeof record.best === 'number' ? record : null
  } catch {
    return null
  }
}

/** Keep the best score for today's Daily Link on this phone. */
export async function recordDaily(score: number, day = dayKey()): Promise<DailyRecord> {
  const before = await loadDaily(day)
  const record = { best: Math.max(score, before?.best ?? 0), day, runs: (before?.runs ?? 0) + 1 }
  await AsyncStorage.setItem(KEY, JSON.stringify(record)).catch(() => {})
  return record
}

export const dailyQueryKey = (day = dayKey()) => ['daily', day] as const

export function useDaily() {
  const day = dayKey()
  return useQuery({ queryFn: () => loadDaily(day), queryKey: dailyQueryKey(day) })
}
