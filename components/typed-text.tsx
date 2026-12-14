import { useEffect, useState } from 'react'
import { Pressable, StyleProp, Text, TextStyle } from 'react-native'
import { play } from '@/features/sound/sound'

/**
 * Types a transmission out a few letters at a time. Tap to show it all at once.
 *
 * The untyped remainder is laid out invisibly, so the card does not grow as the text arrives, and a
 * screen reader gets the whole message straight away. Give it a `key` to restart for new text.
 */
export function TypedText({ style, text }: { style?: StyleProp<TextStyle>; text: string }) {
  const [shown, setShown] = useState(0)
  const done = shown >= text.length

  useEffect(() => {
    if (done) return
    let ticks = 0
    const timer = setInterval(() => {
      setShown((n) => n + 2)
      // a soft blip every few letters, like an old radio teletype
      if (ticks++ % 3 === 0) play('blip')
    }, 24)
    return () => clearInterval(timer)
  }, [done])

  return (
    <Pressable accessibilityLabel={text} accessibilityRole="text" onPress={() => setShown(text.length)}>
      <Text style={style}>
        {text.slice(0, shown)}
        <Text style={{ color: 'transparent' }}>{text.slice(shown)}</Text>
      </Text>
    </Pressable>
  )
}
