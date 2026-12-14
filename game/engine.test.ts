import { describe, expect, it } from 'vitest'
import {
  CALL_BONUS,
  dragMove,
  dragStart,
  FLIGHT_MS,
  init,
  LAUNCH,
  Level,
  MAX_SCORE,
  release,
  result,
  tick,
  TRAVEL,
} from '@/game/engine'

const ring = (x: number, y: number) => ({ mx: 0, my: 0, p: 0, x, y })
const level: Level = { guide: 0.5, par: 30, r: 8, rings: [ring(78, 140), ring(112, 150)], rocks: [] }

/** Drag so the satellite is aimed to stop exactly on (tx, ty), then release and fly it out. */
function fire(state: ReturnType<typeof init>, tx: number, ty: number, now: number) {
  const dx = tx - LAUNCH.x
  const dy = ty - LAUNCH.y
  const d = Math.hypot(dx, dy)
  const len = d / TRAVEL
  let s = dragStart(state, 90, 60)
  s = dragMove(s, 90 - (dx / d) * len, 60 - (dy / d) * len)
  s = release(s, now)
  for (let t = now + 16; t <= now + FLIGHT_MS + 32; t += 16) s = tick(s, t)
  return s
}

describe('engine', () => {
  it('parks a well-aimed satellite', () => {
    const s = fire(init(level), 78, 140, 1000)
    expect(s.last?.kind).toBe('parked')
    expect(s.rings[0].filled).toBe(true)
    expect(s.launched).toBe(1)
    expect(s.status).toBe('playing')
  })

  it('wins when every ring is filled', () => {
    let s = fire(init(level), 78, 140, 1000)
    s = fire(s, 112, 150, 3000)
    expect(s.status).toBe('won')
    const r = result(s)
    expect(r.stars).toBe(3)
    expect(r.bonus).toBe(100)
    expect(r.score).toBeGreaterThan(3000)
    expect(r.score).toBeLessThanOrEqual(MAX_SCORE)
  })

  it('pays a growing chain bonus for parks in a row and resets it on a miss', () => {
    const three: Level = { ...level, rings: [ring(78, 140), ring(112, 150), ring(100, 110)] }
    let s = fire(init(three), 78, 140, 1000)
    expect([s.streak, s.bonus]).toEqual([1, 0])
    s = fire(s, 112, 150, 3000)
    expect([s.streak, s.bonus]).toEqual([2, 100])
    expect(s.message).toBe('Chain x2. Keep it going.')
    s = fire(s, 150, 200, 5000) // miss
    expect([s.streak, s.bonus]).toEqual([0, 100])
    s = fire(s, 100, 110, 7000)
    expect([s.streak, s.bonus]).toEqual([1, 100])

    // a flawless three-ring run earns the whole chain and still fits under the leaderboard's cap
    let perfect = init(three)
    perfect = fire(perfect, 78, 140, 1000)
    perfect = fire(perfect, 112, 150, 1900)
    perfect = fire(perfect, 100, 110, 2800)
    expect(perfect.status).toBe('won')
    expect(result(perfect).bonus).toBe(300)
    expect(result(perfect).score).toBeLessThanOrEqual(MAX_SCORE)
    expect(result({ ...perfect, elapsed: 0 }).score).toBe(MAX_SCORE - CALL_BONUS)
    expect(result({ ...perfect, callBonus: CALL_BONUS, elapsed: 0 }).score).toBe(MAX_SCORE)
    expect(result(init(three, '', CALL_BONUS)).call).toBe(CALL_BONUS)
  })

  it('says how a shot missed', () => {
    const s = fire(init(level), 70, 155, 1000)
    expect(s.last?.kind).toBe('missed')
    expect(s.message).toMatch(/^Short by [\d,]+ km\./)
    expect(s.misses).toBe(1)
  })

  it('is free play: misses never end the mission', () => {
    let s = init(level)
    for (let i = 0; i < 12; i++) s = fire(s, 150, 200, 1000 + i * 2000)
    expect(s.status).toBe('playing')
    expect(s.misses).toBe(12)
    expect(s.launched).toBe(12)
  })

  it('destroys a satellite that flies into debris', () => {
    const blocked: Level = { ...level, rocks: [{ mx: 0, my: 0, p: 0, r: 5, x: 66, y: 162 }] }
    const s = fire(init(blocked), 78, 140, 1000)
    expect(s.last).toMatchObject({ by: 'debris', kind: 'destroyed' })
  })

  it('holds a launch released during a flight and fires it when the first one settles', () => {
    const aim = (s: ReturnType<typeof init>, tx: number, ty: number) => {
      const dx = tx - LAUNCH.x
      const dy = ty - LAUNCH.y
      const d = Math.hypot(dx, dy)
      return dragMove(dragStart(s, 90, 60), 90 - (dx / d) * (d / TRAVEL), 60 - (dy / d) * (d / TRAVEL))
    }
    let s = release(aim(init(level), 78, 140), 1000)
    s = tick(s, 1200)
    expect(s.shot).not.toBeNull()
    // second pull made and released while the first satellite is still coasting
    s = release(aim(s, 112, 150), 1300)
    expect(s.queued).not.toBeNull()
    expect(s.launched).toBe(1)
    for (let t = 1316; t <= 1000 + FLIGHT_MS + 32; t += 16) s = tick(s, t)
    expect(s.rings[0].filled).toBe(true)
    expect(s.shot).not.toBeNull()
    expect(s.launched).toBe(2)
    for (let t = 1000 + FLIGHT_MS + 48; t <= 1000 + FLIGHT_MS * 2 + 80; t += 16) s = tick(s, t)
    expect(s.status).toBe('won')
  })

  it('ignores input once the game is over', () => {
    let s = fire(init(level), 78, 140, 1000)
    s = fire(s, 112, 150, 3000)
    expect(dragStart(s, 10, 10)).toBe(s)
  })
})
