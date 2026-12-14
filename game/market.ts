/**
 * Turns one token's live market numbers into a Ferryman mission, and explains the mapping back to
 * the player afterwards. This file is where CoinGecko data becomes gameplay:
 *
 *   24h price change     -> how far the rings drift        (volatility)
 *   volume / market cap  -> how big the rings are          (liquidity)
 *   24h high-low range   -> debris sweeping the lanes      (a choppy day)
 *   24h range, scaled    -> value at risk during a slow crossing (settlement delay)
 */
import { EARTH, FIELD, LAUNCH, Level, MOON, Mover, Rock, segHit } from '@/game/engine'

/** The fields the app uses from CoinGecko's /coins/markets response, as served by the backend. */
export interface Token {
  change24h: number
  /** 7-day price change in percent, when the backend has it. */
  change7d?: number | null
  high24h: number
  id: string
  low24h: number
  marketCap: number
  name: string
  price: number
  /** The last 7 days of prices, oldest first, thinned to a few dozen points. */
  spark?: number[]
  symbol: string
  volume: number
}

export interface Reading {
  /** Distance from $1.00 in basis points, for stablecoins only. */
  pegBps: number | null
  /** 24h high-low range as a percentage of price. */
  rangePct: number
  stable: boolean
  /** 24h volume divided by market cap. */
  turnover: number
  /** Absolute 24h price change, in percent. */
  volatilityPct: number
}

const STABLES = new Set(['usdc', 'usdt', 'pyusd', 'usds', 'dai', 'fdusd', 'usde', 'usdg', 'eurc'])

export function read(token: Token): Reading {
  const stable = STABLES.has(token.symbol.toLowerCase())
  const rangePct = token.price > 0 ? ((token.high24h - token.low24h) / token.price) * 100 : 0
  return {
    pegBps: stable ? Math.round(Math.abs(token.price - 1) * 10000) : null,
    rangePct: Math.max(0, rangePct),
    stable,
    turnover: token.marketCap > 0 ? token.volume / token.marketCap : 0,
    volatilityPct: Math.abs(token.change24h),
  }
}

/**
 * Rough size of an ordinary price move over `minutes`, from the 24h range. Volatility grows with
 * the square root of time, so a 20-minute crossing sees about sqrt(20/1440) of a day's range.
 */
export function transitRiskPct(rangePct: number, minutes: number) {
  return rangePct * Math.sqrt(minutes / 1440)
}

export type Mood = 'Calm' | 'Choppy' | 'Wild'

export function mood(r: Reading): Mood {
  if (r.volatilityPct >= 8 || r.rangePct >= 12) return 'Wild'
  if (r.volatilityPct >= 2.5 || r.rangePct >= 5) return 'Choppy'
  return 'Calm'
}

function seeded(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let a = h | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v))
}

function okSpot(x: number, y: number) {
  if (x < 16 || x > FIELD.w - 16 || y < 16 || y > FIELD.h - 24) return false
  const d = Math.hypot(x - LAUNCH.x, y - LAUNCH.y)
  if (d < 42 || d > 142) return false
  if (Math.hypot(x - EARTH.x, y - EARTH.y) < EARTH.r + 16) return false
  if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 16) return false
  return !segHit(LAUNCH.x, LAUNCH.y, x, y, MOON.x, MOON.y, MOON.r + 3)
}

const amp = (o: Mover) => Math.abs(o.mx) + Math.abs(o.my)

/** Build the mission for a token. The layout is fixed per token id; the difficulty follows today's numbers. */
export function levelFromToken(token: Token): Level {
  const r = read(token)
  const rand = seeded(token.id)
  const drift = clamp(r.volatilityPct * 1.6, 0, 20)
  const drifting = drift < 2 ? 0 : r.volatilityPct >= 6 ? 2 : 1
  const rockCount = r.rangePct >= 12 ? 2 : r.rangePct >= 6 ? 1 : 0
  const radius = Math.round(clamp(5.5 + r.turnover * 22, 5.5, 9.5) * 2) / 2

  const rings: Mover[] = []
  for (let tries = 0; rings.length < 3 && tries < 6000; tries++) {
    const ring: Mover = {
      mx: 0,
      my: 0,
      p: 0,
      x: Math.round(20 + rand() * (FIELD.w - 40)),
      y: Math.round(20 + rand() * (FIELD.h - 60)),
    }
    const horizontal = rand() < 0.5
    if (rings.length < drifting) {
      if (horizontal) ring.mx = Math.round(drift)
      else ring.my = Math.round(drift)
      ring.p = 4
    }
    if (
      !okSpot(ring.x, ring.y) ||
      !okSpot(ring.x - ring.mx, ring.y - ring.my) ||
      !okSpot(ring.x + ring.mx, ring.y + ring.my)
    ) {
      continue
    }
    if (rings.some((o) => Math.hypot(o.x - ring.x, o.y - ring.y) < 26 + amp(o) + amp(ring))) continue
    rings.push(ring)
  }

  // Each rock sweeps across one lane, so every lane is clear for part of its cycle.
  const rocks: Rock[] = []
  for (let k = 0; k < rockCount; k++) {
    for (let tries = 0; rings.length > 0 && tries < 1500; tries++) {
      const target = rings[Math.floor(rand() * rings.length)]
      const sweep = 16 + rand() * 10
      const f = 0.3 + rand() * 0.45
      const dx = target.x - LAUNCH.x
      const dy = target.y - LAUNCH.y
      const len = Math.hypot(dx, dy)
      const rock: Rock = {
        mx: Math.round((-dy / len) * sweep),
        my: Math.round((dx / len) * sweep),
        p: 3 + Math.round(rand() * 10) / 10,
        r: 5,
        x: Math.round(LAUNCH.x + dx * f),
        y: Math.round(LAUNCH.y + dy * f),
      }
      let ok = true
      for (let q = -1; q <= 1 && ok; q += 0.25) {
        const px = rock.x + rock.mx * q
        const py = rock.y + rock.my * q
        if (px < 8 || px > FIELD.w - 8 || py < 8 || py > FIELD.h - 8) ok = false
        if (Math.hypot(px - LAUNCH.x, py - LAUNCH.y) < 22) ok = false
        if (Math.hypot(px - EARTH.x, py - EARTH.y) < EARTH.r + 8 || Math.hypot(px - MOON.x, py - MOON.y) < MOON.r + 8)
          ok = false
        if (rings.some((o) => Math.hypot(o.x - px, o.y - py) < radius + 9 + amp(o))) ok = false
        if (rocks.some((o) => Math.hypot(o.x - px, o.y - py) < 14)) ok = false
      }
      if (ok) {
        rocks.push(rock)
        break
      }
    }
  }

  return {
    guide: r.stable ? 0.5 : 0.35,
    par: 30 + rings.length * 5 + rocks.length * 5,
    r: radius,
    rings,
    rocks,
  }
}

export function usd(n: number) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 1e10 ? 1 : 2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M`
  if (n >= 1000) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
  if (n >= 1) return `$${n.toFixed(2)}`
  if (n >= 0.01) return `$${n.toFixed(4)}`
  return `$${n.toPrecision(3)}`
}

export function pct(n: number, digits = 1) {
  return `${n.toFixed(digits)}%`
}

/** The mission report shown before launch: today's numbers and what they will do to the field. */
export function briefing(token: Token): string {
  const r = read(token)
  const sym = token.symbol.toUpperCase()
  const level = levelFromToken(token)
  const drifting = level.rings.filter((o) => o.p > 0).length
  const size = level.r >= 8 ? 'wide' : level.r >= 6.5 ? 'medium' : 'tight'
  const move = r.stable
    ? `${sym} is holding ${r.pegBps} basis points from its $1.00 peg, so the rings sit still.`
    : drifting > 0
      ? `${sym} moved ${pct(r.volatilityPct)} in the last day, so expect ${drifting === 1 ? 'one ring' : 'two rings'} to drift.`
      : `${sym} moved only ${pct(r.volatilityPct)} in the last day, so the rings sit still.`
  const lanes =
    level.rocks.length > 0
      ? `The day's range is ${pct(r.rangePct)}, which is choppy: ${level.rocks.length === 1 ? 'one rock is' : 'two rocks are'} sweeping your lanes.`
      : `The day's range is a quiet ${pct(r.rangePct)}, so your lanes are clear.`
  return `Relay Control here. Today's cargo is a payment in ${sym}. ${move} Turnover is ${pct(r.turnover * 100)}, which gives you ${size} rings. ${lanes} Park ${level.rings.length} satellites and the link opens.`
}

export interface Lesson {
  body: string
  /** A 7-day price line to draw with the lesson. */
  spark?: number[]
  term: string
  title: string
}

/** The debrief: what each number was today and what it did to the mission the player just flew. */
export type Call = 'up' | 'down'

/** Which way the token went over the last 7 days, or null when the backend sent no weekly data. */
export function weekTrend(token: Token): { changePct: number; direction: Call } | null {
  const spark = token.spark ?? []
  const changePct =
    typeof token.change7d === 'number'
      ? token.change7d
      : spark.length >= 2 && spark[0] > 0
        ? (spark[spark.length - 1] / spark[0] - 1) * 100
        : null
  if (changePct === null || !Number.isFinite(changePct)) return null
  return { changePct, direction: changePct >= 0 ? 'up' : 'down' }
}

export function lessons(token: Token, call: Call | null = null): Lesson[] {
  const r = read(token)
  const sym = token.symbol.toUpperCase()
  const level = levelFromToken(token)
  const drifting = level.rings.filter((o) => o.p > 0).length
  const risk = transitRiskPct(r.rangePct, 20)
  const out: Lesson[] = []

  if (r.stable && r.pegBps !== null) {
    out.push({
      body: `${sym} is meant to stay at $1.00. Right now it is ${usd(token.price)}, which is ${r.pegBps} basis points away (one basis point is 0.01%). Your rings held still because the price did.`,
      term: 'Peg',
      title: `${r.pegBps} bps off the peg`,
    })
  } else {
    out.push({
      body:
        drifting > 0
          ? `${sym} moved ${pct(r.volatilityPct)} in the last 24 hours. That move set how far ${drifting === 1 ? 'one ring' : 'two rings'} swung. A calmer day gives you a still target.`
          : `${sym} moved only ${pct(r.volatilityPct)} in the last 24 hours, so your rings stayed put. On a bigger day they would swing.`,
      term: 'Volatility',
      title: `${pct(r.volatilityPct)} in 24 hours`,
    })
  }

  const week = weekTrend(token)
  if (week) {
    const sameWay = week.direction === (token.change24h >= 0 ? 'up' : 'down')
    const verdict = call
      ? call === week.direction
        ? `You called ${call}, and you were right. `
        : `You called ${call}. `
      : ''
    out.push({
      body: `${verdict}${sym} is ${week.direction} ${pct(Math.abs(week.changePct))} over the last 7 days and ${token.change24h >= 0 ? 'up' : 'down'} ${pct(Math.abs(token.change24h))} today. ${sameWay ? 'Today agrees with the week.' : 'Today points the other way from the week.'} One day is noise as often as it is news, which is why people read both before calling a trend.`,
      spark: token.spark && token.spark.length >= 2 ? token.spark : undefined,
      term: 'Trend',
      title: `${week.direction === 'up' ? 'Up' : 'Down'} ${pct(Math.abs(week.changePct))} on the week`,
    })
  }

  out.push({
    body: `${usd(token.volume)} of ${sym} traded today against a market cap of ${usd(token.marketCap)}. That is ${pct(r.turnover * 100)} turnover. More turnover means a deeper market that is easier to trade in, so it gave you ${level.r >= 8 ? 'wide' : level.r >= 6.5 ? 'medium' : 'tight'} rings.`,
    term: 'Liquidity',
    title: `${pct(r.turnover * 100)} turnover`,
  })

  out.push({
    body:
      level.rocks.length > 0
        ? `Today's high was ${usd(token.high24h)} and the low was ${usd(token.low24h)}, a ${pct(r.rangePct)} range. A wide range is a choppy day, which put ${level.rocks.length === 1 ? 'a rock' : 'two rocks'} in your lanes.`
        : `Today's high was ${usd(token.high24h)} and the low was ${usd(token.low24h)}, a ${pct(r.rangePct)} range. That is quiet enough to keep your lanes clear of debris.`,
    term: 'Range',
    title: `${pct(r.rangePct)} high to low`,
  })

  out.push({
    body: `A signal to Mars can take 20 minutes. At today's range, a ${sym} price move of about ${pct(risk, 2)} during that wait would be ordinary. On a $1,000 payment that is about $${(risk * 10).toFixed(2)} either way before it lands. ${r.stable ? 'This is why slow links favor stable assets.' : 'A stablecoin would move far less, which is why slow links favor stable assets.'} This is a rough estimate for learning, not advice.`,
    term: 'Settlement delay',
    title: `About ${pct(risk, 2)} at risk in transit`,
  })

  return out
}
