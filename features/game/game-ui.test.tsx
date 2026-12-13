import { act, fireEvent, render } from '@testing-library/react-native'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '@/features/game/field'
import { MissionDebrief } from '@/features/game/mission-debrief'
import { MissionPlay } from '@/features/game/mission-play'
import { receiptText } from '@/features/game/receipt'
import { MarketList } from '@/features/market/market-list'
import { WalletCard } from '@/features/wallet/wallet-card'
import { dragMove, dragStart, FLIGHT_MS, GameState, init, LAUNCH, release, tick, TRAVEL } from '@/game/engine'
import { levelFromToken, Token } from '@/game/market'
import { createSeekerWalletMock, renderWithProviders, TEST_ADDRESS } from '@/test/test-utils'

// expo-haptics is a native module; the tests only need it to be callable.
vi.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Heavy: 'heavy' },
  impactAsync: vi.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  notificationAsync: vi.fn(() => Promise.resolve()),
}))

const wallet = vi.hoisted(() => ({ current: null as ReturnType<typeof createSeekerWalletMock> | null }))
vi.mock('@/components/seeker-wallet-provider', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/seeker-wallet-provider')>()),
  useSeekerWallet: () => wallet.current,
}))

const sol: Token = {
  change24h: 3.2,
  high24h: 153,
  id: 'solana',
  low24h: 146,
  marketCap: 80e9,
  name: 'Solana',
  price: 150,
  symbol: 'sol',
  volume: 4e9,
}
const usdc: Token = {
  change24h: 0.01,
  high24h: 1.001,
  id: 'usd-coin',
  low24h: 0.999,
  marketCap: 60e9,
  name: 'USDC',
  price: 1,
  symbol: 'usdc',
  volume: 9e9,
}

/** Fly a full winning game through the engine so the UI tests start from a real finished state. */
function wonGame(token: Token): GameState {
  const level = levelFromToken(token)
  let s = init(level)
  let now = 1000
  for (const ring of level.rings) {
    const dx = ring.x - LAUNCH.x
    const dy = ring.y - LAUNCH.y
    const d = Math.hypot(dx, dy)
    s = dragMove(dragStart(s, 90, 60), 90 - (dx / d) * (d / TRAVEL), 60 - (dy / d) * (d / TRAVEL))
    s = release(s, now)
    for (let t = now + 16; t <= now + FLIGHT_MS + 32; t += 16) s = tick(s, t)
    now += 2000
  }
  return s
}

describe('game UI', () => {
  beforeEach(() => {
    wallet.current = createSeekerWalletMock()
  })

  it('lists cargo with live numbers and hands the picked token back', async () => {
    const onPick = vi.fn()
    const screen = await render(<MarketList onPick={onPick} tokens={[sol, usdc]} />)
    expect(screen.getByText('SOL')).toBeTruthy()
    expect(screen.getByText('$150.00')).toBeTruthy()
    expect(screen.getByText(/▲ 3\.2%/)).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByTestId('token-usd-coin')))
    expect(onPick).toHaveBeenCalledWith(usdc)
  })

  it('draws the field for a fresh and a finished game without crashing', async () => {
    const level = levelFromToken(sol)
    const fresh = await render(<Field game={init(level)} height={480} now={5000} width={360} />)
    expect(fresh.toJSON()).toBeTruthy()
    const done = await render(<Field game={wonGame(usdc)} height={480} now={9000} width={360} />)
    expect(done.toJSON()).toBeTruthy()
  })

  it('shows the mission HUD', async () => {
    const level = levelFromToken(usdc)
    const screen = await render(<MissionPlay level={level} onFinish={vi.fn()} tip="Drag back, let go to launch." />)
    expect(screen.getByText('0/3')).toBeTruthy()
    expect(screen.getByText('MISSES')).toBeTruthy()
    expect(screen.getByText('CHAIN')).toBeTruthy()
    expect(screen.queryByText('SUPPLY')).toBeNull()
    expect(screen.getByText('Drag back, let go to launch.')).toBeTruthy()
  })

  it('explains the market and signs the delivery receipt with the wallet', async () => {
    const game = wonGame(usdc)
    expect(game.status).toBe('won')
    const screen = await renderWithProviders(
      <MissionDebrief fetchedAt="2026-12-10T12:00:00.000Z" game={game} live token={usdc} />,
    )
    expect(screen.getByText('PEG')).toBeTruthy()
    expect(screen.getByText('SETTLEMENT DELAY')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByText('SIGN DELIVERY RECEIPT')))
    expect(wallet.current!.signMessages).toHaveBeenCalledTimes(1)
    const signed = new TextDecoder().decode(wallet.current!.signMessages.mock.calls[0][0] as Uint8Array)
    expect(signed).toBe(
      receiptText({ address: TEST_ADDRESS, fetchedAt: '2026-12-10T12:00:00.000Z', game, live: true, token: usdc }),
    )
    expect(signed).toContain('Price source: CoinGecko')
    expect(await screen.findByText(/Receipt signed/)).toBeTruthy()
  })

  it('reports a declined signature instead of failing silently', async () => {
    wallet.current = createSeekerWalletMock()
    wallet.current.signMessages.mockRejectedValueOnce(new Error('The user declined the request'))
    const screen = await renderWithProviders(
      <MissionDebrief fetchedAt={null} game={wonGame(usdc)} live={false} token={usdc} />,
    )
    await act(async () => fireEvent.press(screen.getByText('SIGN DELIVERY RECEIPT')))
    expect(await screen.findByText('The user declined the request')).toBeTruthy()
  })

  it('offers to connect when no wallet is connected', async () => {
    wallet.current = createSeekerWalletMock({ account: null })
    const screen = await renderWithProviders(<WalletCard />)
    expect(screen.getByText('Sign on as a ferryman')).toBeTruthy()
    expect(screen.getByTestId('connect-with-seeker')).toBeTruthy()
  })
})
