/**
 * Ferryman backend: a small Cloudflare Worker.
 *
 * 1. It holds the CoinGecko API key and serves the app a trimmed market snapshot for a fixed list of
 *    Solana-ecosystem tokens. The key never ships in the APK. Set it with:
 *      npx wrangler secret put COINGECKO_API_KEY
 *    COINGECKO_PLAN is "pro" (paid plans, including the hackathon's Analyst access) or "demo".
 * 2. It keeps the leaderboard. A score is accepted only with a delivery receipt signed by the wallet
 *    it names, so nobody can post a score under someone else's address.
 *
 * GET  /v1/markets     -> { source, fetchedAt, tokens: [{ id, symbol, name, price, change24h, change7d, volume, marketCap, high24h, low24h, spark }] }
 *                         spark is the 7-day hourly price line thinned to 28 points
 * GET  /v1/leaderboard -> { entries: [{ address, score, cargo, at }] }   best score per wallet, highest first
 * POST /v1/scores      <- { address, message, signature }                 -> { rank, best, entries }
 */

const IDS = [
  'solana',
  'usd-coin',
  'tether',
  'paypal-usd',
  'jupiter-exchange-solana',
  'jito-governance-token',
  'raydium',
  'pyth-network',
  'helium',
  'render-token',
  'bonk',
  'dogwifcoin',
]

const CACHE_SECONDS = 60
const BOARD_KEY = 'board:v1'
const BOARD_KEEP = 100
const BOARD_SHOW = 25
/** A perfect run, the par bonus, a full chain and a correct market call (see MAX_SCORE in game/engine.ts). */
const SPARK_POINTS = 28
const MAX_SCORE = 3700

const CORS = {
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-origin': '*',
}

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', ...extra },
    status,
  })

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

/** Decode base58 (Solana addresses and signatures) to bytes. Returns null on a bad character. */
export function base58Decode(text) {
  const bytes = [0]
  for (const ch of text) {
    let carry = B58.indexOf(ch)
    if (carry < 0) return null
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58
      bytes[i] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) {
      bytes.push(carry & 0xff)
      carry >>= 8
    }
  }
  for (const ch of text) {
    if (ch !== '1') break
    bytes.push(0)
  }
  return new Uint8Array(bytes.reverse())
}

/** Pull the fields the leaderboard needs out of a signed receipt. Returns a reason string when it is not acceptable. */
export function readReceipt(message, address) {
  if (typeof message !== 'string' || message.length > 600) return 'That is not a Ferryman receipt'
  const lines = message.split('\n')
  if (lines[0] !== 'Ferryman delivery receipt') return 'That is not a Ferryman receipt'
  const field = (name) => {
    const line = lines.find((l) => l.startsWith(`${name}: `))
    return line ? line.slice(name.length + 2) : null
  }
  if (field('Ferryman') !== address) return 'The receipt names a different wallet'
  const source = field('Price source') ?? ''
  if (!source.startsWith('CoinGecko')) return 'Only missions flown on live CoinGecko prices count'
  const score = Number(field('Score'))
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return 'That score is out of range'
  const cargo = (field('Cargo') ?? '').split(' ')[0]
  if (!/^[A-Z0-9$]{1,12}$/.test(cargo)) return 'The receipt has no cargo'
  return { cargo, score }
}

async function verify(address, message, signature) {
  const key = base58Decode(address)
  const sig = base58Decode(signature)
  if (!key || key.length !== 32 || !sig || sig.length !== 64) return false
  try {
    const publicKey = await crypto.subtle.importKey('raw', key, { name: 'Ed25519' }, false, ['verify'])
    return await crypto.subtle.verify({ name: 'Ed25519' }, publicKey, sig, new TextEncoder().encode(message))
  } catch {
    return false
  }
}

/** Thin CoinGecko's 7-day hourly price line (about 168 points) to a few dozen, always keeping the newest. */
export function thin(prices) {
  if (!Array.isArray(prices)) return []
  const clean = prices.filter((p) => typeof p === 'number' && Number.isFinite(p))
  if (clean.length <= SPARK_POINTS) return clean.map((p) => Number(p.toPrecision(6)))
  const out = []
  for (let i = 0; i < SPARK_POINTS; i++) {
    out.push(Number(clean[Math.round((i * (clean.length - 1)) / (SPARK_POINTS - 1))].toPrecision(6)))
  }
  return out
}

async function readBoard(env) {
  const rows = await env.BOARD.get(BOARD_KEY, 'json')
  return Array.isArray(rows) ? rows : []
}

async function leaderboard(env) {
  if (!env.BOARD) return json({ error: 'The leaderboard is not set up on this backend' }, 503)
  return json({ entries: (await readBoard(env)).slice(0, BOARD_SHOW) })
}

async function submitScore(request, env) {
  if (!env.BOARD) return json({ error: 'The leaderboard is not set up on this backend' }, 503)
  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Send JSON' }, 400)
  }
  const { address, message, signature } = body ?? {}
  if (typeof address !== 'string' || typeof signature !== 'string') return json({ error: 'Missing fields' }, 400)
  const receipt = readReceipt(message, address)
  if (typeof receipt === 'string') return json({ error: receipt }, 400)
  if (!(await verify(address, message, signature))) return json({ error: 'The signature does not match' }, 401)

  // Two scores landing in the same instant can overwrite one another; fine at this size.
  const rows = await readBoard(env)
  const mine = rows.find((r) => r.address === address)
  if (!mine || receipt.score > mine.score) {
    const next = rows.filter((r) => r.address !== address)
    next.push({ address, at: new Date().toISOString(), cargo: receipt.cargo, score: receipt.score })
    next.sort((a, b) => b.score - a.score || a.at.localeCompare(b.at))
    rows.length = 0
    rows.push(...next.slice(0, BOARD_KEEP))
    await env.BOARD.put(BOARD_KEY, JSON.stringify(rows))
  }
  const rank = rows.findIndex((r) => r.address === address) + 1
  const best = rows.find((r) => r.address === address)?.score ?? receipt.score
  return json({ best, entries: rows.slice(0, BOARD_SHOW), rank: rank || null })
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS, status: 204 })
    if (url.pathname === '/v1/scores') {
      return request.method === 'POST' ? submitScore(request, env) : json({ error: 'Method not allowed' }, 405)
    }
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
    if (url.pathname === '/') return json({ name: 'ferryman-api', ok: true })
    if (url.pathname === '/v1/leaderboard') return leaderboard(env)
    if (url.pathname !== '/v1/markets') return json({ error: 'Not found' }, 404)
    if (!env.COINGECKO_API_KEY) return json({ error: 'The backend has no CoinGecko key configured' }, 500)

    const cache = caches.default
    const cacheKey = new Request(`${url.origin}/v1/markets`)
    const hit = await cache.match(cacheKey)
    if (hit) return hit

    const pro = (env.COINGECKO_PLAN || 'pro') !== 'demo'
    const base = pro ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
    const query = new URLSearchParams({
      ids: IDS.join(','),
      order: 'market_cap_desc',
      per_page: String(IDS.length),
      price_change_percentage: '24h,7d',
      sparkline: 'true',
      vs_currency: 'usd',
    })

    let upstream
    try {
      upstream = await fetch(`${base}/coins/markets?${query}`, {
        headers: {
          accept: 'application/json',
          [pro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: env.COINGECKO_API_KEY,
        },
      })
    } catch {
      return json({ error: 'Could not reach CoinGecko' }, 502)
    }
    if (!upstream.ok) return json({ error: `CoinGecko answered ${upstream.status}` }, 502)

    const rows = await upstream.json()
    const tokens = (Array.isArray(rows) ? rows : [])
      .filter((r) => r && typeof r.current_price === 'number')
      .map((r) => ({
        change24h: r.price_change_percentage_24h ?? 0,
        change7d:
          typeof r.price_change_percentage_7d_in_currency === 'number'
            ? r.price_change_percentage_7d_in_currency
            : null,
        high24h: r.high_24h ?? r.current_price,
        id: r.id,
        low24h: r.low_24h ?? r.current_price,
        marketCap: r.market_cap ?? 0,
        name: r.name,
        price: r.current_price,
        spark: thin(r.sparkline_in_7d?.price),
        symbol: r.symbol,
        volume: r.total_volume ?? 0,
      }))

    const response = json({ fetchedAt: new Date().toISOString(), source: 'CoinGecko', tokens }, 200, {
      'cache-control': `public, max-age=${CACHE_SECONDS}`,
    })
    ctx.waitUntil(cache.put(cacheKey, response.clone()))
    return response
  },
}
