import { act, fireEvent } from '@testing-library/react-native'
import { describe, expect, it, vi } from 'vitest'
import { DailyCard } from '@/features/daily/daily-card'
import { dailyToken, dayKey, hoursToNextDay, loadDaily, recordDaily } from '@/features/daily/daily'
import { SAMPLE_TOKENS } from '@/features/market/sample'
import { read } from '@/game/market'
import { renderWithProviders } from '@/test/test-utils'

describe('Daily Link', () => {
  it('picks the same non-stable token for everyone on a day, whatever order the list arrives in', () => {
    const a = dailyToken(SAMPLE_TOKENS, '2026-12-13')!
    const b = dailyToken(SAMPLE_TOKENS.slice().reverse(), '2026-12-13')!
    expect(a.id).toBe(b.id)
    expect(read(a).stable).toBe(false)
    const month = new Set(
      Array.from({ length: 30 }, (_, i) => dailyToken(SAMPLE_TOKENS, `2026-12-${String(i + 1).padStart(2, '0')}`)!.id),
    )
    // over a month the pick rotates through every lively token in the list
    expect(month.size).toBe(SAMPLE_TOKENS.filter((t) => !read(t).stable).length)
  })

  it('uses the UTC day and counts down to UTC midnight', () => {
    expect(dayKey(new Date('2026-12-13T23:30:00Z'))).toBe('2026-12-13')
    expect(hoursToNextDay(new Date('2026-12-13T23:30:00Z'))).toBe(1)
    expect(hoursToNextDay(new Date('2026-12-13T00:00:00Z'))).toBe(24)
  })

  it('keeps the best score for the day and forgets it the next day', async () => {
    expect(await loadDaily('2026-12-13')).toBeNull()
    await recordDaily(2100, '2026-12-13')
    const second = await recordDaily(1800, '2026-12-13')
    expect(second).toEqual({ best: 2100, day: '2026-12-13', runs: 2 })
    expect(await loadDaily('2026-12-14')).toBeNull()
  })

  it('shows the card and hands back the token when tapped', async () => {
    const onPick = vi.fn()
    const screen = await renderWithProviders(<DailyCard onPick={onPick} tokens={SAMPLE_TOKENS} />)
    expect(screen.getByText('DAILY LINK')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByTestId('daily-link')))
    expect(onPick).toHaveBeenCalledWith(dailyToken(SAMPLE_TOKENS))
  })
})
