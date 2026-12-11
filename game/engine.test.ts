import { describe, expect, it } from 'vitest'
import { dragMove, dragStart, FLIGHT_MS, init, LAUNCH, Level, release, result, tick, TRAVEL } from '@/game/engine'

const ring = (x: number, y: number) => ({ mx: 0, my: 0, p: 0, x, y })
const level: Level = { guide: 0.5, par: 30, r: 8, rings: [ring(78, 140), ring(112, 150)], rocks: [], supply: 5 }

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
  it('parks a well-aimed satellite and uses one from the supply', () => {
    const s = fire(init(level), 78, 140, 1000)
    expect(s.last?.kind).toBe('parked')
    expect(s.rings[0].filled).toBe(true)
    expect(s.left).toBe(4)
    expect(s.status).toBe('playing')
  })

  it('wins when every ring is filled and scores spare satellites', () => {
    let s = fire(init(level), 78, 140, 1000)
    s = fire(s, 112, 150, 3000)
    expect(s.status).toBe('won')
    const r = result(s)
    expect(r.spare).toBe(3)
    expect(r.stars).toBe(3)
    expect(r.score).toBeGreaterThan(3000)
  })

  it('says how a shot missed', () => {
    const s = fire(init(level), 70, 155, 1000)
    expect(s.last?.kind).toBe('missed')
    expect(s.message).toMatch(/^Short by [\d,]+ km\./)
    expect(s.misses).toBe(1)
  })

  it('scrubs the launch when the supply runs out', () => {
    let s = init(level)
    for (let i = 0; i < 5; i++) s = fire(s, 150, 200, 1000 + i * 2000)
    expect(s.status).toBe('scrubbed')
    expect(s.left).toBe(0)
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
    expect(s.left).toBe(4)
    for (let t = 1316; t <= 1000 + FLIGHT_MS + 32; t += 16) s = tick(s, t)
    expect(s.rings[0].filled).toBe(true)
    expect(s.shot).not.toBeNull()
    expect(s.left).toBe(3)
    for (let t = 1000 + FLIGHT_MS + 48; t <= 1000 + FLIGHT_MS * 2 + 80; t += 16) s = tick(s, t)
    expect(s.status).toBe('won')
  })

  it('ignores input once the game is over', () => {
    let s = fire(init(level), 78, 140, 1000)
    s = fire(s, 112, 150, 3000)
    expect(dragStart(s, 10, 10)).toBe(s)
  })
})
