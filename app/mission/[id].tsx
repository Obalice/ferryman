import { useLocalSearchParams, useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { TypedText } from '@/components/typed-text'
import { theme } from '@/constants/theme'
import { MissionDebrief } from '@/features/game/mission-debrief'
import { MissionPlay } from '@/features/game/mission-play'
import { Market, useMarket } from '@/features/market/use-market'
import { dailyQueryKey, recordDaily } from '@/features/daily/daily'
import { MarketCall } from '@/features/game/market-call'
import { CALL_BONUS, GameState, result } from '@/game/engine'
import { briefing, Call, levelFromToken, pct, Token, usd, weekTrend } from '@/game/market'

export default function MissionScreen() {
  const router = useRouter()
  const { daily, id } = useLocalSearchParams<{ daily?: string; id: string }>()
  const queryClient = useQueryClient()
  const { market: latest } = useMarket()
  // Once a mission begins it keeps the snapshot it was briefed with. Price refreshes are ignored until
  // the player is back on the cargo list, so nothing on this screen can change or blank mid-flight.
  const [begun, setBegun] = useState<{ market: Market; token: Token } | null>(null)
  const market = begun?.market ?? latest
  const locked = begun?.token ?? null
  const [finished, setFinished] = useState<GameState | null>(null)
  const [call, setCall] = useState<Call | null>(null)
  const token = locked ?? market?.tokens.find((t) => t.id === id) ?? null

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.bar}>
        <Pressable
          accessibilityLabel="Back to cargo list"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => router.back()}
          style={styles.back}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.titleBox}>
          <Text style={styles.kicker}>
            {token
              ? `${token.symbol.toUpperCase()} · ${usd(token.price)} · ${token.change24h >= 0 ? '▲' : '▼'} ${pct(Math.abs(token.change24h))}`
              : 'MISSION'}
          </Text>
          <Text style={styles.title}>
            {token ? (daily ? `Daily Link · ${token.name}` : `${token.name} run`) : 'Loading'}
          </Text>
        </View>
        <View style={styles.back} />
      </View>

      {!token || !market ? (
        <Text style={styles.body}>{market ? 'That cargo is not on today’s list.' : 'Loading prices...'}</Text>
      ) : finished ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <MissionDebrief call={call} fetchedAt={market.fetchedAt} game={finished} live={market.live} token={token} />
          <CoinGeckoAttribution fetchedAt={market.fetchedAt} live={market.live} />
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.secondary}>
            <Text style={styles.secondaryText}>BACK TO CARGO</Text>
          </Pressable>
        </ScrollView>
      ) : locked ? (
        <View style={styles.play}>
          <MissionPlay
            callBonus={call && call === weekTrend(locked)?.direction ? CALL_BONUS : 0}
            level={levelFromToken(locked)}
            onFinish={(game) => {
              setFinished(game)
              // The Daily Link keeps today's best score on this phone.
              if (daily) {
                void recordDaily(result(game).score).then(() =>
                  queryClient.invalidateQueries({ queryKey: dailyQueryKey() }),
                )
              }
            }}
            tip="Free play. Drag back, let go to launch. A longer pull flies farther."
          />
          <CoinGeckoAttribution fetchedAt={market.fetchedAt} live={market.live} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            <Text style={styles.report}>MISSION REPORT</Text>
            <TypedText key={token.id} style={styles.body} text={briefing(token)} />
          </View>
          <MarketCall call={call} onCall={setCall} token={token} />
          <CoinGeckoAttribution fetchedAt={market.fetchedAt} live={market.live} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setBegun({ market, token })}
            style={styles.primary}
            testID="begin-mission"
          >
            <Text style={styles.primaryText}>BEGIN</Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  back: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  backText: { color: theme.green, fontSize: 32, lineHeight: 34 },
  bar: { alignItems: 'center', flexDirection: 'row', paddingHorizontal: 8 },
  body: { color: theme.ink, fontSize: 16, lineHeight: 24, paddingHorizontal: 2 },
  card: {
    backgroundColor: theme.panel,
    borderColor: theme.line,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  kicker: { color: theme.dim, fontSize: 12, fontVariant: ['tabular-nums'], letterSpacing: 0.6 },
  play: { flex: 1, gap: 8, padding: 16, paddingTop: 8 },
  primary: {
    alignItems: 'center',
    backgroundColor: theme.green,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 52,
  },
  primaryText: { color: '#0A0714', fontSize: 15, fontWeight: '800', letterSpacing: 2 },
  report: { color: theme.green, fontSize: 12, fontWeight: '700', letterSpacing: 1.8 },
  screen: { backgroundColor: theme.bg, flex: 1 },
  scroll: { gap: 14, padding: 16, paddingBottom: 32 },
  secondary: {
    alignItems: 'center',
    backgroundColor: theme.panel,
    borderColor: theme.line,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 50,
  },
  secondaryText: { color: theme.ink, fontSize: 14, fontWeight: '700', letterSpacing: 1.6 },
  title: { color: theme.purpleHi, fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  titleBox: { alignItems: 'center', flex: 1 },
})
