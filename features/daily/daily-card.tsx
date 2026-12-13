import { Pressable, StyleSheet, Text, View } from 'react-native'
import { theme } from '@/constants/theme'
import { dailyToken, hoursToNextDay, useDaily } from '@/features/daily/daily'
import { mood, pct, read, Token, usd } from '@/game/market'

/** The Daily Link: one cargo a day, the same for every player, with your best score for today. */
export function DailyCard({ onPick, tokens }: { onPick: (token: Token) => void; tokens: Token[] }) {
  const token = dailyToken(tokens)
  const { data: record } = useDaily()
  if (!token) return null
  const hours = hoursToNextDay()
  const up = token.change24h >= 0

  return (
    <Pressable
      accessibilityLabel={`Daily Link. Fly today's ${token.name} payment.`}
      accessibilityRole="button"
      onPress={() => onPick(token)}
      style={({ pressed }) => [styles.card, pressed ? { opacity: 0.75 } : null]}
      testID="daily-link"
    >
      <View style={styles.top}>
        <Text style={styles.kicker}>DAILY LINK</Text>
        <Text style={styles.timer}>
          new in {hours}
          {hours === 1 ? ' hr' : ' hrs'}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.symbol}>{token.symbol.toUpperCase()}</Text>
        <Text style={styles.price}>{usd(token.price)}</Text>
        <Text style={[styles.change, { color: up ? theme.green : theme.danger }]}>
          {up ? '▲' : '▼'} {pct(Math.abs(token.change24h))}
        </Text>
      </View>
      <Text style={styles.body}>
        The same cargo for every ferryman today, on a {mood(read(token)).toLowerCase()} market.{' '}
        {record ? `Your best today: ${record.best.toLocaleString('en-US')}.` : 'You have not flown it yet.'}
      </Text>
      <Text style={styles.go}>{record ? 'FLY IT AGAIN ›' : 'FLY IT ›'}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  body: { color: theme.ink, fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: theme.panel,
    borderColor: theme.green,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    padding: 16,
  },
  change: { fontSize: 14, fontVariant: ['tabular-nums'], fontWeight: '600' },
  go: { color: theme.green, fontSize: 13, fontWeight: '800', letterSpacing: 1.8 },
  kicker: { color: theme.green, fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  price: { color: theme.ink, fontSize: 18, fontVariant: ['tabular-nums'], fontWeight: '600' },
  row: { alignItems: 'baseline', flexDirection: 'row', gap: 12 },
  symbol: { color: theme.ink, fontSize: 28, fontWeight: '800', letterSpacing: 1 },
  timer: { color: theme.dim, fontSize: 12 },
  top: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
})
