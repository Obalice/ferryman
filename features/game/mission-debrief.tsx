import { getAddMemoInstruction } from '@solana-program/memo'
import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { getBase58Decoder } from '@solana/kit'
import { StyleSheet, Text, View } from 'react-native'
import { ActionButton } from '@/components/action-button'
import { CountUp } from '@/components/count-up'
import { Sparkline } from '@/components/sparkline'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { theme } from '@/constants/theme'
import { receiptMemo, receiptText } from '@/features/game/receipt'
import { postScore } from '@/features/leaderboard/api'
import { short } from '@/features/wallet/wallet-card'
import { GameState, result } from '@/game/engine'
import { Call, lessons, Token } from '@/game/market'

/** After the link opens: what today's numbers meant, then the wallet-signed delivery receipt. */
export function MissionDebrief({
  call = null,
  fetchedAt,
  game,
  live,
  token,
}: {
  /** The player's market call before launch, if they made one. */
  call?: Call | null
  fetchedAt: string | null
  game: GameState
  live: boolean
  token: Token
}) {
  const { account, connect, sendTransactions, signMessages } = useSeekerWallet()
  const r = result(game)

  return (
    <View style={styles.wrap}>
      <View style={styles.score}>
        <Text style={styles.stars} accessibilityLabel={`${r.stars} of 3 stars`}>
          {'★'.repeat(r.stars)}
          <Text style={styles.starsOff}>{'★'.repeat(3 - r.stars)}</Text>
        </Text>
        <CountUp style={styles.points} value={r.score} />
        <Text style={styles.detail}>
          {game.elapsed.toFixed(1)}s · {game.misses} {game.misses === 1 ? 'miss' : 'misses'}
          {r.underPar ? ' · par bonus' : ''}
          {r.bonus ? ` · chain +${r.bonus}` : ''}
          {r.call ? ` · market call +${r.call}` : ''}
        </Text>
      </View>

      <Text style={styles.heading}>WHAT THE MARKET DID TO YOUR MISSION</Text>
      {lessons(token, call).map((lesson) => (
        <View key={lesson.term} style={styles.card}>
          <Text style={styles.term}>{lesson.term.toUpperCase()}</Text>
          <Text style={styles.title}>{lesson.title}</Text>
          {lesson.spark ? <Sparkline prices={lesson.spark} /> : null}
          <Text style={styles.body}>{lesson.body}</Text>
        </View>
      ))}

      <Text style={styles.heading}>DELIVERY RECEIPT</Text>
      <View style={styles.card}>
        {account ? (
          <>
            <Text style={styles.body}>
              Sign the receipt for this delivery as {short(account.address)}. Signing is free and moves no funds. A
              signed receipt for a run on live prices also posts your score to the leaderboard.
            </Text>
            <ActionButton
              primary
              title="SIGN DELIVERY RECEIPT"
              onPress={async () => {
                const text = receiptText({ address: account.address, fetchedAt, game, live, token })
                const signed = await signMessages(new TextEncoder().encode(text))
                // A wallet may return the bare signature or the message with the signature appended.
                const signature = getBase58Decoder().decode(
                  signed.length > 64 ? signed.slice(signed.length - 64) : signed,
                )
                const posted = live ? await postScore({ address: account.address, message: text, signature }) : null
                return `Receipt signed. ${posted ?? 'Sample-data runs stay off the leaderboard.'}`
              }}
            />
            <ActionButton
              title="RECORD IT ON SOLANA"
              onPress={async () => {
                const signature = await sendTransactions([
                  getAddMemoInstruction({ memo: receiptMemo({ game, token }) }),
                ])
                return `Recorded. Transaction ${signature.slice(0, 20)}...`
              }}
            />
            <Text style={styles.small}>
              Recording sends a real Solana transaction that carries a short public memo. It costs the usual network
              fee, a fraction of a cent, and moves nothing else.
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.body}>Connect your wallet to sign the receipt for this delivery.</Text>
            <View testID="debrief-connect">
              <SeekerConnectButton
                enabled
                onPress={() => connect().catch(console.warn)}
                style={styles.connect}
                theme="dark"
              />
            </View>
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { color: theme.ink, fontSize: 15, lineHeight: 22 },
  card: {
    backgroundColor: theme.panel,
    borderColor: theme.lineSoft,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  connect: { height: 56 },
  detail: { color: theme.dim, fontSize: 13 },
  heading: { color: theme.purpleHi, fontSize: 12, fontWeight: '700', letterSpacing: 1.6, marginTop: 6 },
  points: { color: theme.ink, fontSize: 34, fontVariant: ['tabular-nums'], fontWeight: '700' },
  score: { alignItems: 'center', gap: 4 },
  small: { color: theme.dim, fontSize: 12, lineHeight: 17 },
  stars: { color: theme.green, fontSize: 28, letterSpacing: 4 },
  starsOff: { color: 'rgba(167,176,207,0.3)' },
  term: { color: theme.green, fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  title: { color: theme.ink, fontSize: 18, fontWeight: '700' },
  wrap: { gap: 12 },
})
