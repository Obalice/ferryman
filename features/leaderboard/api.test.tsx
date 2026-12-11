import { act, fireEvent, render } from '@testing-library/react-native'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TypedText } from '@/components/typed-text'
import { fetchLeaderboard, postScore } from '@/features/leaderboard/api'
import { fetchMarket } from '@/features/market/use-market'

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status }))

describe('leaderboard client', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('posts the signed receipt and reports the rank', async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => reply({ best: 3100, entries: [], rank: 2 }))
    vi.stubGlobal('fetch', fetchMock)
    const input = { address: 'Addr', message: 'Ferryman delivery receipt', signature: 'Sig' }
    expect(await postScore(input, 'https://api.test')).toBe('You are #2 on the leaderboard with a best of 3,100.')
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/v1/scores')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(input)
  })

  it('turns a rejected or unreachable leaderboard into a sentence instead of throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ error: 'The signature does not match' }, 401)),
    )
    const input = { address: 'Addr', message: 'x', signature: 'Sig' }
    expect(await postScore(input, 'https://api.test')).toBe(
      'The leaderboard did not take the score: The signature does not match',
    )
    expect(await postScore(input, '')).toBe('The leaderboard is not connected in this build.')
  })

  it('reads the leaderboard and drops malformed rows', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ entries: [{ address: 'A', at: 't', cargo: 'SOL', score: 3000 }, { nope: true }] })),
    )
    expect(await fetchLeaderboard('https://api.test')).toEqual([{ address: 'A', at: 't', cargo: 'SOL', score: 3000 }])
  })

  it('says in plain words when the build has no price service', async () => {
    await expect(fetchMarket('')).rejects.toThrow('This build is not connected to the price service yet.')
  })
})

describe('typed mission report', () => {
  it('carries the whole message for screen readers and shows it all on a tap', async () => {
    const text = 'Relay Control here. Park three satellites.'
    const screen = await render(<TypedText text={text} />)
    const report = screen.getByLabelText(text)
    await act(async () => fireEvent.press(report))
    expect(screen.getByText(text)).toBeTruthy()
  })
})
