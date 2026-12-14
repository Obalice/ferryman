import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Sparkline } from '@/components/sparkline'
import { theme } from '@/constants/theme'
import { CALL_BONUS } from '@/game/engine'
import { Call, pct, Token, weekTrend } from '@/game/market'

/**
 * The market call: before launch, guess which way the token went over the last 7 days. The answer and
 * the week's price line are revealed once the player commits, and a right call adds to the score.
 * Renders nothing when the backend sent no weekly data.
 */
export function MarketCall({ call, onCall, token }: { call: Call | null; onCall: (call: Call) => void; token: Token }) {
  const week = weekTrend(token)
  if (!week) return null
  const sym = token.symbol.toUpperCase()
  const right = call === week.direction

  return (
    <View style={styles.card} testID="market-call">
      <Text style={styles.kicker}>MARKET CALL · +{CALL_BONUS}</Text>
      {call === null ? (
        <>
          <Text style={styles.body}>
            Before you launch: over the last 7 days, has {sym} gone up or down? A right call adds {CALL_BONUS} to your
            score. You can skip it.
          </Text>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onCall('up')}
              style={[styles.choice, { borderColor: theme.green }]}
              testID="call-up"
            >
              <Text style={[styles.choiceText, { color: theme.green }]}>▲ UP</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onCall('down')}
              style={[styles.choice, { borderColor: theme.danger }]}
              testID="call-down"
            >
              <Text style={[styles.choiceText, { color: theme.danger }]}>▼ DOWN</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text style={[styles.verdict, { color: right ? theme.green : theme.warn }]}>
            {right ? `Good call. +${CALL_BONUS}` : 'Not this time.'}
          </Text>
          <Text style={styles.body}>
            {sym} is {week.direction} {pct(Math.abs(week.changePct))} over the last 7 days.
          </Text>
          {token.spark ? <Sparkline prices={token.spark} /> : null}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { color: theme.ink, fontSize: 15, lineHeight: 22 },
  card: {
    backgroundColor: theme.panel,
    borderColor: theme.line,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  choice: { alignItems: 'center', borderRadius: 12, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 50 },
  choiceText: { fontSize: 15, fontWeight: '800', letterSpacing: 1.6 },
  kicker: { color: theme.cyan, fontSize: 12, fontWeight: '700', letterSpacing: 1.8 },
  row: { flexDirection: 'row', gap: 10 },
  verdict: { fontSize: 18, fontWeight: '800' },
})
