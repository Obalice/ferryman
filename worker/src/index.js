/**
 * Ferryman backend: a small Cloudflare Worker that holds the CoinGecko API key and serves the app
 * the one thing it needs, a trimmed market snapshot for a fixed list of Solana-ecosystem tokens.
 *
 * The key never ships in the APK. Set it with:  npx wrangler secret put COINGECKO_API_KEY
 * COINGECKO_PLAN is "pro" (paid plans, including the hackathon's Analyst access) or "demo".
 *
 * GET /v1/markets -> { source, fetchedAt, tokens: [{ id, symbol, name, price, change24h, volume, marketCap, high24h, low24h }] }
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

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8', ...extra },
    status,
  })

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
    if (url.pathname === '/') return json({ name: 'ferryman-api', ok: true })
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
      price_change_percentage: '24h',
      sparkline: 'false',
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
        high24h: r.high_24h ?? r.current_price,
        id: r.id,
        low24h: r.low_24h ?? r.current_price,
        marketCap: r.market_cap ?? 0,
        name: r.name,
        price: r.current_price,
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
