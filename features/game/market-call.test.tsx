import { act, fireEvent, render } from '@testing-library/react-native'
import { describe, expect, it, vi } from 'vitest'
import { Sparkline } from '@/components/sparkline'
import { MarketCall } from '@/features/game/market-call'
import { SAMPLE_TOKENS } from '@/features/market/sample'
import { lessons, Token, weekTrend } from '@/game/market'

const sol = SAMPLE_TOKENS[0] // down 4.5% on the week, up 3.2% today
const bare: Token = { ...sol, change7d: null, spark: undefined }

describe('market call', () => {
  it('reads the week from the 7-day change, or from the price line when that is missing', () => {
    expect(weekTrend(sol)).toEqual({ changePct: -4.5, direction: 'down' })
    expect(weekTrend({ ...sol, change7d: null, spark: [100, 90, 110] })?.direction).toBe('up')
    expect(weekTrend(bare)).toBeNull()
  })

  it('asks before launch and hands the call back', async () => {
    const onCall = vi.fn()
    const screen = await render(<MarketCall call={null} onCall={onCall} token={sol} />)
    expect(screen.queryByText(/over the last 7 days\.$/)).toBeNull() // answer hidden until the player commits
    await act(async () => fireEvent.press(screen.getByTestId('call-down')))
    expect(onCall).toHaveBeenCalledWith('down')
  })

  it('reveals the answer after the call, right or wrong', async () => {
    const right = await render(<MarketCall call="down" onCall={vi.fn()} token={sol} />)
    expect(right.getByText('Good call. +200')).toBeTruthy()
    expect(right.getByText('SOL is down 4.5% over the last 7 days.')).toBeTruthy()
    const wrong = await render(<MarketCall call="up" onCall={vi.fn()} token={sol} />)
    expect(wrong.getByText('Not this time.')).toBeTruthy()
  })

  it('stays out of the way when the backend has no weekly data', async () => {
    const screen = await render(<MarketCall call={null} onCall={vi.fn()} token={bare} />)
    expect(screen.toJSON()).toBeNull()
    expect(lessons(bare).some((l) => l.term === 'Trend')).toBe(false)
  })

  it('adds a trend lesson that notes when today disagrees with the week', () => {
    const trend = lessons(sol, 'up').find((l) => l.term === 'Trend')!
    expect(trend.title).toBe('Down 4.5% on the week')
    expect(trend.body).toContain('You called up.')
    expect(trend.body).toContain('Today points the other way from the week.')
    expect(trend.spark).toEqual(sol.spark)
  })

  it('draws a sparkline and skips one with too few points', async () => {
    expect((await render(<Sparkline prices={[1, 2, 3]} />)).toJSON()).toBeTruthy()
    expect((await render(<Sparkline prices={[1]} />)).toJSON()).toBeNull()
  })
})
