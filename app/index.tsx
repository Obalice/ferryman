import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ActionButton } from '@/components/action-button'
import { Mark } from '@/components/mark'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { theme } from '@/constants/theme'
import { DailyCard } from '@/features/daily/daily-card'
import { MarketList } from '@/features/market/market-list'
import { useMarket } from '@/features/market/use-market'
import { setMuted, useMuted } from '@/features/sound/sound'
import { WalletCard } from '@/features/wallet/wallet-card'

export default function HomeScreen() {
  const router = useRouter()
  const { loading, market, refetch } = useMarket()
  const muted = useMuted()

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Mark size={104} />
          <Text style={styles.title}>FERRYMAN</Text>
          <Text style={styles.tag}>Fly the market.</Text>
        </View>

        <Text style={styles.body}>
          Learn crypto markets by flying them. Every mission carries a payment in a real token. Its live price data sets
          the field: a volatile day makes the rings drift, a thin market shrinks them, and a wide range fills your lanes
          with debris.
        </Text>

        <View style={styles.lore}>
          <Text style={styles.heading}>WHY FERRYMAN</Text>
          <Text style={styles.loreText}>
            In the old stories a ferryman carried travelers across the river, and the fare was one small coin: an obol.
            The river is wider now. You carry payments from Earth to the Moon, and one day to Mars. Park the relay
            satellites in their rings, open the link, and the obol crosses.
          </Text>
        </View>

        <WalletCard />

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/leaderboard')}
          style={({ pressed }) => [styles.board, pressed ? { opacity: 0.7 } : null]}
          testID="open-leaderboard"
        >
          <Text style={styles.boardText}>LEADERBOARD</Text>
          <Text style={styles.boardArrow}>›</Text>
        </Pressable>

        {loading ? <Text style={styles.body}>Loading prices...</Text> : null}
        {market && !market.live ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              Live prices are unavailable, so these are sample numbers. {market.problem ?? ''}
            </Text>
            <ActionButton onPress={async () => void (await refetch())} title="TRY AGAIN" />
          </View>
        ) : null}
        {market ? (
          <>
            <DailyCard
              onPick={(token) => router.push({ params: { daily: '1', id: token.id }, pathname: '/mission/[id]' })}
              tokens={market.tokens}
            />
            <Text style={styles.heading}>{"TODAY'S CARGO"}</Text>
            <MarketList
              onPick={(token) => router.push({ params: { id: token.id }, pathname: '/mission/[id]' })}
              tokens={market.tokens}
            />
            <CoinGeckoAttribution fetchedAt={market.fetchedAt} live={market.live} />
          </>
        ) : null}

        <Pressable
          accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => setMuted(!muted)}
          style={styles.sound}
          testID="toggle-sound"
        >
          <Text style={styles.soundText}>SOUND {muted ? 'OFF' : 'ON'}</Text>
        </Pressable>

        <Text style={styles.footer}>An Obalice game</Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  board: {
    alignItems: 'center',
    backgroundColor: theme.panel,
    borderColor: theme.line,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: 16,
  },
  boardArrow: { color: theme.green, fontSize: 24, lineHeight: 26 },
  boardText: { color: theme.ink, fontSize: 14, fontWeight: '700', letterSpacing: 2 },
  body: { color: theme.dim, fontSize: 15, lineHeight: 22 },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  footer: { color: theme.dim, fontSize: 11, letterSpacing: 1.6, textAlign: 'center', textTransform: 'uppercase' },
  header: { alignItems: 'center', gap: 6, paddingTop: 12 },
  heading: { color: theme.purpleHi, fontSize: 12, fontWeight: '700', letterSpacing: 1.6 },
  lore: { borderLeftColor: theme.purple, borderLeftWidth: 2, gap: 6, paddingLeft: 12 },
  loreText: { color: theme.ink, fontSize: 15, lineHeight: 22 },
  notice: {
    backgroundColor: theme.panel,
    borderColor: theme.warn,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  noticeText: { color: theme.ink, fontSize: 14, lineHeight: 20 },
  screen: { backgroundColor: theme.bg, flex: 1 },
  sound: { alignItems: 'center', alignSelf: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 16 },
  soundText: { color: theme.dim, fontSize: 12, fontWeight: '700', letterSpacing: 1.8 },
  tag: { color: theme.ink, fontSize: 15, textAlign: 'center' },
  title: { color: theme.green, fontSize: 38, fontWeight: '800', letterSpacing: 6 },
})
