/**
 * Ferryman game engine.
 *
 * Pure functions only: no React, no timers, no randomness. The UI calls `tick` once per frame with
 * the current time and renders whatever state comes back, which is also what makes the whole game
 * testable in Node.
 *
 * Everything is measured in field units. The field is 180 wide by 240 tall; the UI scales it.
 */

export const FIELD = { h: 240, w: 180 } as const
export const EARTH = { r: 28, x: 30, y: 210 } as const
export const MOON = { r: 12, x: 152, y: 30 } as const
export const LAUNCH = { x: 54, y: 184 } as const
/** Longest pull that still adds power, in field units. */
export const MAX_PULL = 60
/** Field units travelled per unit of pull. */
export const TRAVEL = 2.5
/** How long a satellite takes to coast to a stop. */
export const FLIGHT_MS = 800
/** One field unit is about 1,800 km at Earth-Moon scale. */
export const KM_PER_UNIT = 1800

export interface Point {
  x: number
  y: number
}

/** Something that sits at (x, y) and optionally swings by (mx, my) over `p` seconds. */
export interface Mover extends Point {
  mx: number
  my: number
  p: number
}

export interface Rock extends Mover {
  r: number
}

export interface Level {
  /** Fraction of the flight path shown as an aim guide. 0 hides it. */
  guide: number
  /** Seconds allowed for the par bonus. */
  par: number
  /** Radius of every ring. */
  r: number
  rings: Mover[]
  rocks: Rock[]
}

export interface RingState {
  filled: boolean
  /** Where the ring was when it was filled. */
  x: number
  y: number
}

export interface Shot {
  ex: number
  ey: number
  /** Last position checked for collisions. */
  px: number
  py: number
  startedAt: number
  sx: number
  sy: number
  ux: number
  uy: number
}

export interface Drag {
  x0: number
  x1: number
  y0: number
  y1: number
}

export type MissKind = 'short' | 'long' | 'wide left' | 'wide right' | 'lost'
export type CrashKind = 'debris' | 'the Moon' | 'Earth'

export type Outcome =
  | { kind: 'parked'; ring: number; x: number; y: number }
  | { kind: 'missed'; how: MissKind; km: number | null; x: number; y: number }
  | { kind: 'destroyed'; by: CrashKind; x: number; y: number }

export interface GameState {
  /** Points earned from chains so far. */
  bonus: number
  /** Points carried in from a correct market call made before launch. */
  callBonus: number
  drag: Drag | null
  elapsed: number
  last: (Outcome & { at: number }) | null
  /** Satellites launched so far. Free play: there is no limit. */
  launched: number
  level: Level
  message: string
  misses: number
  /** A launch released while the last satellite was still flying; it fires as soon as that one settles. */
  queued: { len: number; ux: number; uy: number } | null
  rings: RingState[]
  /** Position of the satellite in flight, for drawing. */
  sat: Point | null
  shot: Shot | null
  startedAt: number | null
  status: 'playing' | 'won'
  /** Satellites parked in a row without a miss. The second in a row starts a chain. */
  streak: number
}

export function posOf(o: Mover, tSeconds: number): Point {
  if (!o.p) return { x: o.x, y: o.y }
  const k = Math.sin((tSeconds * Math.PI * 2) / o.p)
  return { x: o.x + o.mx * k, y: o.y + o.my * k }
}

/** True when the segment a-b passes within `radius` of c. */
export function segHit(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, radius: number) {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l2)) : 0
  return Math.hypot(cx - (ax + dx * t), cy - (ay + dy * t)) <= radius
}

export function init(level: Level, message = '', callBonus = 0): GameState {
  return {
    bonus: 0,
    callBonus,
    drag: null,
    elapsed: 0,
    last: null,
    launched: 0,
    level,
    message,
    misses: 0,
    queued: null,
    rings: level.rings.map((r) => ({ filled: false, x: r.x, y: r.y })),
    sat: null,
    shot: null,
    startedAt: null,
    status: 'playing',
    streak: 0,
  }
}

/** Direction and strength of the current pull, or null when the finger has barely moved. */
export function pull(drag: Drag | null) {
  if (!drag) return null
  const dx = drag.x0 - drag.x1
  const dy = drag.y0 - drag.y1
  const len = Math.hypot(dx, dy)
  if (len < 1) return null
  return { len: Math.min(len, MAX_PULL), ux: dx / len, uy: dy / len }
}

export function dragStart(s: GameState, x: number, y: number): GameState {
  // Aiming is allowed while a satellite is still in flight, so the next pull is never ignored.
  if (s.status !== 'playing') return s
  return { ...s, drag: { x0: x, x1: x, y0: y, y1: y } }
}

export function dragMove(s: GameState, x: number, y: number): GameState {
  if (!s.drag) return s
  return { ...s, drag: { ...s.drag, x1: x, y1: y } }
}

export function dragCancel(s: GameState): GameState {
  return s.drag ? { ...s, drag: null } : s
}

function launch(s: GameState, p: { len: number; ux: number; uy: number }, now: number): GameState {
  const d = p.len * TRAVEL
  return {
    ...s,
    drag: null,
    launched: s.launched + 1,
    queued: null,
    sat: { ...LAUNCH },
    shot: {
      ex: LAUNCH.x + p.ux * d,
      ey: LAUNCH.y + p.uy * d,
      px: LAUNCH.x,
      py: LAUNCH.y,
      startedAt: now,
      sx: LAUNCH.x,
      sy: LAUNCH.y,
      ux: p.ux,
      uy: p.uy,
    },
    startedAt: s.startedAt ?? now,
  }
}

/** Let go: launches a satellite if the pull was long enough. A release during a flight is held and fired next. */
export function release(s: GameState, now: number): GameState {
  const p = pull(s.drag)
  if (!p || p.len < 4 || s.status !== 'playing') return { ...s, drag: null }
  if (s.shot) return { ...s, drag: null, queued: p }
  return launch(s, p, now)
}

function describeMiss(s: GameState, x: number, y: number, t: number): Outcome {
  if (x < 0 || x > FIELD.w || y < 0 || y > FIELD.h) return { how: 'lost', kind: 'missed', km: null, x, y }
  const shot = s.shot!
  let best: Point | null = null
  let bd = Infinity
  s.level.rings.forEach((ring, i) => {
    if (s.rings[i].filled) return
    const p = posOf(ring, t)
    const d = Math.hypot(p.x - x, p.y - y)
    if (d < bd) {
      bd = d
      best = p
    }
  })
  if (!best) return { how: 'lost', kind: 'missed', km: null, x, y }
  const target: Point = best
  const vx = target.x - x
  const vy = target.y - y
  const along = vx * shot.ux + vy * shot.uy
  const side = shot.ux * vy - shot.uy * vx
  const how: MissKind =
    Math.abs(along) >= Math.abs(side) ? (along > 0 ? 'short' : 'long') : side > 0 ? 'wide left' : 'wide right'
  const km = Math.max(100, Math.round(((bd - s.level.r) * KM_PER_UNIT) / 100) * 100)
  return { how, kind: 'missed', km, x, y }
}

function messageFor(o: Outcome, done: boolean, streak: number): string {
  if (o.kind === 'parked') {
    if (done) return 'Link open. The obol crosses.'
    return streak >= 2 ? `Chain x${streak}. Keep it going.` : 'Parked. Next ring.'
  }
  if (o.kind === 'destroyed') {
    if (o.by === 'debris') return 'Destroyed by debris. Time the gap.'
    if (o.by === 'the Moon') return 'Crashed into the Moon. Too much power.'
    return 'Burned up over Earth. Aim outward.'
  }
  if (o.how === 'lost' || o.km === null) return 'Lost in the void. Ease off the pull.'
  const label = o.how.charAt(0).toUpperCase() + o.how.slice(1)
  return `${label} by ${o.km.toLocaleString('en-US')} km.`
}

function settle(s: GameState, o: Outcome, now: number): GameState {
  let rings = s.rings
  let misses = s.misses
  if (o.kind === 'parked') rings = s.rings.map((r, i) => (i === o.ring ? { filled: true, x: o.x, y: o.y } : r))
  else misses += 1
  // A chain: each satellite parked straight after another, with no miss between, pays more than the last.
  const streak = o.kind === 'parked' ? s.streak + 1 : 0
  const bonus = s.bonus + chainBonus(streak)
  const won = rings.every((r) => r.filled)
  const status: GameState['status'] = won ? 'won' : 'playing'
  const next: GameState = {
    ...s,
    bonus,
    elapsed: s.startedAt === null ? 0 : (now - s.startedAt) / 1000,
    last: { ...o, at: now },
    message: messageFor(o, won, streak),
    misses,
    rings,
    queued: null,
    sat: null,
    shot: null,
    status,
    streak,
  }
  return status === 'playing' && s.queued ? launch(next, s.queued, now) : next
}

/** Advance the game to `now` (milliseconds). Call once per frame. */
export function tick(s: GameState, now: number): GameState {
  if (s.status !== 'playing') return s
  const elapsed = s.startedAt === null ? 0 : (now - s.startedAt) / 1000
  if (!s.shot) return elapsed === s.elapsed ? s : { ...s, elapsed }

  const shot = s.shot
  const t = now / 1000
  const u = Math.min(1, (now - shot.startedAt) / FLIGHT_MS)
  const ease = 1 - Math.pow(1 - u, 3)
  const x = shot.sx + (shot.ex - shot.sx) * ease
  const y = shot.sy + (shot.ey - shot.sy) * ease

  for (const rock of s.level.rocks) {
    const p = posOf(rock, t)
    if (segHit(shot.px, shot.py, x, y, p.x, p.y, rock.r + 1))
      return settle(s, { by: 'debris', kind: 'destroyed', x, y }, now)
  }
  if (segHit(shot.px, shot.py, x, y, MOON.x, MOON.y, MOON.r + 1)) {
    return settle(s, { by: 'the Moon', kind: 'destroyed', x, y }, now)
  }
  if (segHit(shot.px, shot.py, x, y, EARTH.x, EARTH.y, EARTH.r)) {
    return settle(s, { by: 'Earth', kind: 'destroyed', x, y }, now)
  }

  if (u < 1) return { ...s, elapsed, sat: { x, y }, shot: { ...shot, px: x, py: y } }

  for (let i = 0; i < s.level.rings.length; i++) {
    if (s.rings[i].filled) continue
    const p = posOf(s.level.rings[i], t)
    if (Math.hypot(p.x - x, p.y - y) <= s.level.r) return settle(s, { kind: 'parked', ring: i, x: p.x, y: p.y }, now)
  }
  return settle(s, describeMiss(s, x, y, t), now)
}

/** Points for the satellite that makes a chain `streak` long: nothing for the first, then 100, 200... */
export function chainBonus(streak: number) {
  return streak >= 2 ? (streak - 1) * 100 : 0
}

/** Points for calling the week's direction correctly before launch. */
export const CALL_BONUS = 200

/**
 * The most a mission can score: a perfect three-ring run (2,700), the par bonus (500), a full chain
 * (300) and a correct market call (200). The leaderboard rejects anything higher, so keep
 * worker/src/index.js in step.
 */
export const MAX_SCORE = 3700

export interface Result {
  /** Chain points included in the score. */
  bonus: number
  /** Market-call points included in the score. */
  call: number
  score: number
  stars: 1 | 2 | 3
  underPar: boolean
}

export function result(s: GameState): Result {
  const underPar = s.elapsed <= s.level.par
  const score =
    Math.max(100, Math.round(2700 - s.elapsed * 50 - s.misses * 100)) + (underPar ? 500 : 0) + s.bonus + s.callBonus
  const stars = underPar && s.misses <= 1 ? 3 : underPar || s.misses <= 3 ? 2 : 1
  return { bonus: s.bonus, call: s.callBonus, score, stars, underPar }
}
