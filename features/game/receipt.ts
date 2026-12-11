import { GameState, result } from '@/game/engine'
import { Token, usd } from '@/game/market'

/** The plain-text delivery receipt the player signs with their wallet after opening a link. */
export function receiptText({
  address,
  fetchedAt,
  game,
  live,
  token,
}: {
  address: string
  fetchedAt: string | null
  game: GameState
  live: boolean
  token: Token
}) {
  const r = result(game)
  return [
    'Ferryman delivery receipt',
    `Cargo: ${token.symbol.toUpperCase()} at ${usd(token.price)}`,
    `Price source: ${live ? `CoinGecko${fetchedAt ? `, ${fetchedAt}` : ''}` : 'sample data (offline)'}`,
    `Rings filled: ${game.rings.length}/${game.rings.length}`,
    `Misses: ${game.misses}`,
    `Time: ${game.elapsed.toFixed(1)}s`,
    `Score: ${r.score}`,
    `Ferryman: ${address}`,
  ].join('\n')
}

/** A short memo for the optional on-chain record. Memos are public, so it carries no more than the receipt does. */
export function receiptMemo({ game, token }: { game: GameState; token: Token }) {
  const r = result(game)
  return `ferryman:v1 cargo=${token.symbol.toUpperCase()} price=${token.price} score=${r.score} misses=${game.misses} time=${game.elapsed.toFixed(1)}`
}
