import { Pressable, StyleSheet, Text, View } from 'react-native'
import { theme } from '@/constants/theme'
import { levelFromToken, mood, pct, read, Token, usd } from '@/game/market'

const MOOD_COLOR = { Calm: theme.green, Choppy: theme.cyan, Wild: theme.warn } as const

/** Today's cargo: one row per token, with the live numbers that will shape its mission. */
export function MarketList({ onPick, tokens }: { onPick: (token: Token) => void; tokens: Token[] }) {
  return (
    <View style={styles.list}>
      {tokens.map((token) => {
        const reading = read(token)
        const level = levelFromToken(token)
        const feel = mood(reading)
        const up = token.change24h >= 0
        const drifting = level.rings.filter((r) => r.p > 0).length
        return (
          <Pressable
            accessibilityLabel={`Fly a ${token.name} payment. Price ${usd(token.price)}, ${up ? 'up' : 'down'} ${pct(Math.abs(token.change24h))} today. ${feel} market.`}
            accessibilityRole="button"
            key={token.id}
            onPress={() => onPick(token)}
            style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
            testID={`token-${token.id}`}
          >
            <View style={styles.top}>
              <Text style={styles.symbol}>{token.symbol.toUpperCase()}</Text>
              <Text numberOfLines={1} style={styles.name}>
                {token.name}
              </Text>
              <Text style={styles.price}>{usd(token.price)}</Text>
            </View>
            <View style={styles.bottom}>
              <Text style={[styles.change, { color: up ? theme.green : theme.danger }]}>
                {up ? '▲' : '▼'} {pct(Math.abs(token.change24h))}
              </Text>
              <Text style={[styles.chip, { borderColor: MOOD_COLOR[feel], color: MOOD_COLOR[feel] }]}>
                {feel.toUpperCase()}
              </Text>
              <Text numberOfLines={1} style={styles.effect}>
                {drifting ? `${drifting} drifting` : 'still rings'} ·{' '}
                {level.rocks.length ? `${level.rocks.length} debris` : 'clear lanes'}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bottom: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  change: { fontSize: 13, fontVariant: ['tabular-nums'], fontWeight: '600', minWidth: 62 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  effect: { color: theme.dim, flex: 1, fontSize: 12, textAlign: 'right' },
  list: { gap: 10 },
  name: { color: theme.dim, flex: 1, fontSize: 14 },
  pressed: { opacity: 0.7 },
  price: { color: theme.ink, fontSize: 16, fontVariant: ['tabular-nums'], fontWeight: '600' },
  row: {
    backgroundColor: theme.panel,
    borderColor: theme.lineSoft,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
    minHeight: 64,
    padding: 12,
  },
  symbol: { color: theme.ink, fontSize: 16, fontWeight: '800', letterSpacing: 0.6 },
  top: { alignItems: 'baseline', flexDirection: 'row', gap: 8 },
})
