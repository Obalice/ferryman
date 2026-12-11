import { Linking, Pressable, StyleSheet, Text } from 'react-native'
import { AppConfig } from '@/constants/app-config'
import { theme } from '@/constants/theme'

/** Shown on every screen that displays market data. `live` is false when the app fell back to sample numbers. */
export function CoinGeckoAttribution({ fetchedAt, live }: { fetchedAt?: string | null; live: boolean }) {
  if (!live) return <Text style={styles.text}>Sample data. These are not live prices.</Text>
  const time = fetchedAt ? new Date(fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(AppConfig.coingeckoUrl).catch(() => {})}
      hitSlop={10}
    >
      <Text style={styles.text}>
        Data provided by <Text style={styles.link}>CoinGecko</Text>
        {time ? ` · updated ${time}` : ''}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  link: { color: theme.green, textDecorationLine: 'underline' },
  text: { color: theme.dim, fontSize: 12, textAlign: 'center' },
})
