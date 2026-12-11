import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { StyleSheet, Text, View } from 'react-native'
import { ActionButton } from '@/components/action-button'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { theme } from '@/constants/theme'

export function short(address: string) {
  return address.length > 12 ? `${address.slice(0, 4)}...${address.slice(-4)}` : address
}

/** Connect with the Seeker wallet (or any Mobile Wallet Adapter wallet), or show who is connected. */
export function WalletCard() {
  const { account, chain, connect, disconnect } = useSeekerWallet()

  if (!account) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Sign on as a ferryman</Text>
        <Text style={styles.body}>Connect your wallet to sign a delivery receipt each time you open a link.</Text>
        {/* The testID lives on a wrapper: on the native button itself it overwrites the view tag the button keeps its props in, which crashes the app. */}
        <View testID="connect-with-seeker">
          <SeekerConnectButton
            enabled
            onPress={() => connect().catch(console.warn)}
            style={styles.connect}
            theme="dark"
          />
        </View>
      </View>
    )
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Ferryman {short(account.address)}</Text>
      <Text style={styles.body}>
        Connected on {chain.replace('solana:', '')}. Receipts are signed with this wallet.
      </Text>
      <ActionButton onPress={() => disconnect()} title="DISCONNECT" />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { color: theme.dim, fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: theme.panel,
    borderColor: theme.line,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  connect: { height: 56 },
  title: { color: theme.ink, fontSize: 16, fontWeight: '700' },
})
