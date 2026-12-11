import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { theme } from '@/constants/theme'
import { useLeaderboard } from '@/features/leaderboard/api'
import { short } from '@/features/wallet/wallet-card'
import { formatError } from '@/utils/format-error'

export default function LeaderboardScreen() {
  const router = useRouter()
  const { account } = useSeekerWallet()
  const { data, error, isLoading, refetch } = useLeaderboard()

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
        <Text style={styles.title}>LEADERBOARD</Text>
        <View style={styles.back} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.body}>
          Best score per wallet. A score is posted when a ferryman signs the delivery receipt for a run on live prices.
        </Text>

        {isLoading ? <Text style={styles.body}>Loading scores...</Text> : null}
        {error ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>The leaderboard could not be loaded. {formatError(error)}</Text>
            <Pressable accessibilityRole="button" onPress={() => void refetch()} style={styles.retry}>
              <Text style={styles.retryText}>TRY AGAIN</Text>
            </Pressable>
          </View>
        ) : null}
        {data && data.length === 0 ? (
          <Text style={styles.body}>No scores yet. Open a link and sign the receipt to take first place.</Text>
        ) : null}

        {data?.map((entry, i) => {
          const mine = entry.address === account?.address
          return (
            <View key={entry.address} style={[styles.row, mine ? styles.mine : null]} testID={`rank-${i + 1}`}>
              <Text style={[styles.rank, i < 3 ? { color: theme.green } : null]}>{i + 1}</Text>
              <View style={styles.who}>
                <Text style={styles.address}>
                  {short(entry.address)}
                  {mine ? ' · you' : ''}
                </Text>
                <Text style={styles.cargo}>{entry.cargo} run</Text>
              </View>
              <Text style={styles.score}>{entry.score.toLocaleString('en-US')}</Text>
            </View>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  address: { color: theme.ink, fontSize: 15, fontVariant: ['tabular-nums'], fontWeight: '600' },
  back: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  backText: { color: theme.green, fontSize: 32, lineHeight: 34 },
  bar: { alignItems: 'center', flexDirection: 'row', paddingHorizontal: 8 },
  body: { color: theme.dim, fontSize: 15, lineHeight: 22 },
  cargo: { color: theme.dim, fontSize: 12 },
  content: { gap: 10, padding: 16, paddingBottom: 32 },
  mine: { borderColor: theme.green },
  notice: {
    backgroundColor: theme.panel,
    borderColor: theme.warn,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  noticeText: { color: theme.ink, fontSize: 14, lineHeight: 20 },
  rank: { color: theme.dim, fontSize: 18, fontVariant: ['tabular-nums'], fontWeight: '800', width: 34 },
  retry: {
    alignItems: 'center',
    borderColor: theme.line,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 46,
  },
  retryText: { color: theme.ink, fontSize: 13, fontWeight: '700', letterSpacing: 1.6 },
  row: {
    alignItems: 'center',
    backgroundColor: theme.panel,
    borderColor: theme.lineSoft,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  score: { color: theme.ink, fontSize: 18, fontVariant: ['tabular-nums'], fontWeight: '700' },
  screen: { backgroundColor: theme.bg, flex: 1 },
  title: { color: theme.purpleHi, flex: 1, fontSize: 16, fontWeight: '800', letterSpacing: 3, textAlign: 'center' },
  who: { flex: 1, gap: 2 },
})
