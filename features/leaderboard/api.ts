import { useQuery } from '@tanstack/react-query'
import { AppConfig } from '@/constants/app-config'
import { formatError } from '@/utils/format-error'

export interface Entry {
  address: string
  at: string
  cargo: string
  score: number
}

const isEntry = (e: unknown): e is Entry => {
  const o = e as Record<string, unknown> | null
  return !!o && typeof o.address === 'string' && typeof o.score === 'number' && typeof o.cargo === 'string'
}

async function answer(response: Response) {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (!response.ok)
    throw new Error(typeof body?.error === 'string' ? body.error : `The server answered ${response.status}`)
  return body ?? {}
}

export async function fetchLeaderboard(apiUrl = AppConfig.apiUrl): Promise<Entry[]> {
  if (!apiUrl) throw new Error('This build is not connected to the leaderboard yet.')
  const body = await answer(await fetch(`${apiUrl}/v1/leaderboard`))
  return (Array.isArray(body.entries) ? body.entries : []).filter(isEntry)
}

/**
 * Send a wallet-signed receipt to the leaderboard. The backend checks the signature against the
 * address in the receipt, so a score can only be posted by the wallet it belongs to.
 *
 * Never throws: the receipt is already signed by the time this runs, so a leaderboard problem is
 * reported as a sentence next to the success message instead of looking like a failed signature.
 */
export async function postScore(
  input: { address: string; message: string; signature: string },
  apiUrl = AppConfig.apiUrl,
): Promise<string> {
  if (!apiUrl) return 'The leaderboard is not connected in this build.'
  try {
    const body = await answer(
      await fetch(`${apiUrl}/v1/scores`, {
        body: JSON.stringify(input),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      }),
    )
    const rank = typeof body.rank === 'number' ? body.rank : null
    const best = typeof body.best === 'number' ? body.best : null
    if (!rank) return 'Score sent, but it did not make the top 100.'
    return `You are #${rank} on the leaderboard${best !== null ? ` with a best of ${best.toLocaleString('en-US')}` : ''}.`
  } catch (error) {
    return `The leaderboard did not take the score: ${formatError(error)}`
  }
}

export function useLeaderboard() {
  return useQuery({ queryFn: () => fetchLeaderboard(), queryKey: ['leaderboard'], retry: 1 })
}
