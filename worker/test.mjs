// Runs the Worker in plain Node with a fake CoinGecko, cache and KV:  node --test worker/test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import worker, { base58Decode, readReceipt, thin } from './src/index.js'

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function base58Encode(bytes) {
  let n = 0n
  for (const b of bytes) n = n * 256n + BigInt(b)
  let out = ''
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out
    n /= 58n
  }
  for (const b of bytes) {
    if (b !== 0) break
    out = '1' + out
  }
  return out
}

const store = new Map()
const BOARD = {
  get: async (k, type) => (store.has(k) ? (type === 'json' ? JSON.parse(store.get(k)) : store.get(k)) : null),
  put: async (k, v) => void store.set(k, v),
}
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } }
const ctx = { waitUntil: () => {} }
const call = (path, init, env = { BOARD, COINGECKO_API_KEY: 'test-key', COINGECKO_PLAN: 'pro' }) =>
  worker.fetch(new Request(`https://api.test${path}`, init), env, ctx)

async function player() {
  const keys = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])
  const address = base58Encode(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)))
  return { address, keys }
}
const receipt = (address, score, source = 'CoinGecko, 2026-12-11T13:00:00.000Z') =>
  [
    'Ferryman delivery receipt',
    'Cargo: SOL at $150.00',
    `Price source: ${source}`,
    'Rings filled: 3/3',
    'Misses: 1',
    'Time: 12.4s',
    `Score: ${score}`,
    `Ferryman: ${address}`,
  ].join('\n')
async function post(p, message, signer = p) {
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: 'Ed25519' }, signer.keys.privateKey, new TextEncoder().encode(message)),
  )
  return call('/v1/scores', {
    body: JSON.stringify({ address: p.address, message, signature: base58Encode(sig) }),
    method: 'POST',
  })
}

test('base58 round-trips, including leading zeros', () => {
  const bytes = new Uint8Array([0, 0, 1, 2, 250, 255, 7])
  assert.deepEqual(base58Decode(base58Encode(bytes)), bytes)
  assert.equal(base58Decode('0OIl'), null)
})

test('markets: sends the pro key header and trims the CoinGecko response', async () => {
  const realFetch = globalThis.fetch
  let seen
  const week = Array.from({ length: 168 }, (_, i) => 140 + i / 10)
  globalThis.fetch = async (url, init) => {
    seen = { headers: init.headers, url: String(url) }
    return Response.json([
      {
        current_price: 150,
        high_24h: 153,
        id: 'solana',
        low_24h: 146,
        market_cap: 8e10,
        name: 'Solana',
        price_change_percentage_24h: 3.2,
        price_change_percentage_7d_in_currency: 7.1,
        sparkline_in_7d: { price: week },
        symbol: 'sol',
        total_volume: 4e9,
      },
      { current_price: null, id: 'broken' },
    ])
  }
  try {
    const res = await call('/v1/markets')
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.match(seen.url, /^https:\/\/pro-api\.coingecko\.com\/api\/v3\/coins\/markets\?/)
    assert.match(seen.url, /vs_currency=usd/)
    assert.match(seen.url, /sparkline=true/)
    assert.equal(seen.headers['x-cg-pro-api-key'], 'test-key')
    assert.equal(body.tokens.length, 1)
    const { spark, ...rest } = body.tokens[0]
    assert.deepEqual(rest, {
      change24h: 3.2,
      change7d: 7.1,
      high24h: 153,
      id: 'solana',
      low24h: 146,
      marketCap: 8e10,
      name: 'Solana',
      price: 150,
      symbol: 'sol',
      volume: 4e9,
    })
    assert.equal(spark.length, 28)
    assert.equal(spark[0], 140)
    assert.equal(spark[27], 156.7)
    assert.ok(!JSON.stringify(body).includes('test-key'))
  } finally {
    globalThis.fetch = realFetch
  }
})

test('thin: copes with a missing or short price line', () => {
  assert.deepEqual(thin(undefined), [])
  assert.deepEqual(thin([1, 2, null, 3]), [1, 2, 3])
})

test('markets: says so when no key is configured', async () => {
  const res = await call('/v1/markets', undefined, { BOARD })
  assert.equal(res.status, 500)
})

test('leaderboard: accepts a signed receipt, keeps the best score per wallet, ranks highest first', async () => {
  store.clear()
  const a = await player()
  const b = await player()
  assert.equal((await post(a, receipt(a.address, 2100))).status, 200)
  const second = await (await post(b, receipt(b.address, 3000))).json()
  assert.equal(second.rank, 1)
  const worse = await (await post(b, receipt(b.address, 900))).json()
  assert.equal(worse.best, 3000)
  const board = await (await call('/v1/leaderboard')).json()
  assert.deepEqual(
    board.entries.map((e) => [e.address, e.score, e.cargo]),
    [
      [b.address, 3000, 'SOL'],
      [a.address, 2100, 'SOL'],
    ],
  )
})

test('leaderboard: rejects forged, sample-data and out-of-range receipts', async () => {
  store.clear()
  const a = await player()
  const b = await player()
  assert.equal((await post(a, receipt(a.address, 2000), b)).status, 401) // signed by someone else
  assert.equal((await post(a, receipt(b.address, 2000))).status, 400) // names another wallet
  assert.equal((await post(a, receipt(a.address, 2000, 'sample data (offline)'))).status, 400)
  assert.equal((await post(a, receipt(a.address, 99999))).status, 400)
  assert.equal(typeof readReceipt('hello', a.address), 'string')
  assert.deepEqual((await (await call('/v1/leaderboard')).json()).entries, [])
})

test('leaderboard: reports when storage is not set up', async () => {
  assert.equal((await call('/v1/leaderboard', undefined, {})).status, 503)
})
