import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { theme } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

/**
 * A button for wallet actions: runs an async action, disables itself while it is in flight, and
 * shows the outcome or the error underneath so a declined request never fails silently.
 */
export function ActionButton({
  onPress,
  primary,
  title,
}: {
  onPress: () => Promise<string | void>
  primary?: boolean
  title: string
}) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  async function run() {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      const text = await onPress()
      if (text) setNote({ ok: true, text })
    } catch (error) {
      setNote({ ok: false, text: formatError(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={() => void run()}
        style={[styles.button, primary ? styles.primary : styles.secondary, busy ? styles.busy : null]}
      >
        <Text style={primary ? styles.primaryText : styles.secondaryText}>{busy ? 'WORKING...' : title}</Text>
      </Pressable>
      {note ? (
        <Text selectable style={[styles.note, { color: note.ok ? theme.green : theme.warn }]}>
          {note.text}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  busy: { opacity: 0.6 },
  button: { alignItems: 'center', borderRadius: 12, justifyContent: 'center', minHeight: 50, paddingHorizontal: 16 },
  note: { fontSize: 13, lineHeight: 18 },
  primary: { backgroundColor: theme.green },
  primaryText: { color: '#0A0714', fontSize: 14, fontWeight: '800', letterSpacing: 1.4 },
  secondary: { backgroundColor: theme.panel, borderColor: theme.line, borderWidth: 1 },
  secondaryText: { color: theme.ink, fontSize: 14, fontWeight: '700', letterSpacing: 1.4 },
  wrap: { gap: 8 },
})
