import { describe, expect, it } from 'vitest'
import { EARTH, LAUNCH, MOON, posOf, segHit } from '@/game/engine'
import { lessons, levelFromToken, mood, read, Token, transitRiskPct } from '@/game/market'

const token = (over: Partial<Token>): Token => ({
  change24h: 0.01,
  high24h: 1.001,
  id: 'usd-coin',
  low24h: 0.999,
  marketCap: 60e9,
  name: 'USDC',
  price: 0.9998,
  symbol: 'usdc',
  volume: 9e9,
  ...over,
})
const calm = token({})
const wild = token({
  change24h: -11.4,
  high24h: 0.000031,
  id: 'bonk',
  low24h: 0.000026,
  marketCap: 2e9,
  name: 'Bonk',
  price: 0.000027,
  symbol: 'bonk',
  volume: 3e8,
})

describe('market readings', () => {
  it('reads a stablecoin as stable with a peg distance', () => {
    const r = read(calm)
    expect(r.stable).toBe(true)
    expect(r.pegBps).toBe(2)
    expect(mood(r)).toBe('Calm')
  })

  it('reads a big mover as wild', () => {
    const r = read(wild)
    expect(r.stable).toBe(false)
    expect(r.volatilityPct).toBeCloseTo(11.4)
    expect(mood(r)).toBe('Wild')
  })

  it('scales transit risk with the square root of time', () => {
    expect(transitRiskPct(12, 1440)).toBeCloseTo(12)
    expect(transitRiskPct(12, 360)).toBeCloseTo(6)
  })
})

describe('missions from market data', () => {
  it('gives a calm token still rings and clear lanes', () => {
    const level = levelFromToken(calm)
    expect(level.rings).toHaveLength(3)
    expect(level.rings.every((r) => r.p === 0)).toBe(true)
    expect(level.rocks).toHaveLength(0)
  })

  it('gives a wild token drifting rings, debris and tighter rings', () => {
    const level = levelFromToken(wild)
    expect(level.rings.filter((r) => r.p > 0)).toHaveLength(2)
    expect(level.rocks.length).toBeGreaterThan(0)
    expect(level.r).toBeLessThan(levelFromToken(token({ volume: 30e9 })).r)
  })

  it('is the same layout every time for the same token and numbers', () => {
    expect(levelFromToken(wild)).toEqual(levelFromToken(wild))
  })

  it('always builds a mission that can be completed', () => {
    const ids = [
      'solana',
      'usd-coin',
      'tether',
      'bonk',
      'jupiter-exchange-solana',
      'dogwifcoin',
      'raydium',
      'pyth-network',
      'helium',
      'render-token',
      'jito-governance-token',
      'orca',
    ]
    for (const id of ids) {
      for (const change of [0, 1.5, 4, 9, 25]) {
        const level = levelFromToken(
          token({ change24h: change, high24h: 1 + change / 60, id, low24h: 1 - change / 60, price: 1, symbol: 'x' }),
        )
        expect(level.rings.length, `${id} @ ${change}`).toBe(3)
        for (const ring of level.rings) {
          for (const k of [0, 1, 3]) {
            const p = posOf(ring, k)
            expect(Math.hypot(p.x - LAUNCH.x, p.y - LAUNCH.y)).toBeLessThanOrEqual(150)
            expect(segHit(LAUNCH.x, LAUNCH.y, p.x, p.y, MOON.x, MOON.y, MOON.r + 1)).toBe(false)
            expect(segHit(LAUNCH.x, LAUNCH.y, p.x, p.y, EARTH.x, EARTH.y, EARTH.r)).toBe(false)
            // every rock leaves the lane clear for a good part of its swing
            for (const rock of level.rocks) {
              let clear = 0
              for (let q = 0; q < 40; q++) {
                const rp = posOf(rock, (q / 40) * rock.p)
                if (!segHit(LAUNCH.x, LAUNCH.y, p.x, p.y, rp.x, rp.y, rock.r + 1)) clear++
              }
              expect(clear, `${id} @ ${change}`).toBeGreaterThan(10)
            }
          }
        }
      }
    }
  })

  it('explains the numbers behind the mission', () => {
    const text = lessons(wild)
    expect(text.map((l) => l.term)).toEqual(['Volatility', 'Liquidity', 'Range', 'Settlement delay'])
    expect(text[0].body).toContain('11.4%')
    expect(lessons(calm)[0].term).toBe('Peg')
  })
})
