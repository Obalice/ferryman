import { useEffect, useState } from 'react'
import { StyleProp, Text, TextStyle } from 'react-native'

/** A number that counts up to its value over about a second. Screen readers get the final value at once. */
export function CountUp({ style, value }: { style?: StyleProp<TextStyle>; value: number }) {
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const start = Date.now()
    let frame = requestAnimationFrame(function step() {
      const u = Math.min(1, (Date.now() - start) / 900)
      setShown(Math.round(value * (1 - Math.pow(1 - u, 3))))
      if (u < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <Text accessibilityLabel={`Score ${value.toLocaleString('en-US')}`} style={style}>
      {shown.toLocaleString('en-US')}
    </Text>
  )
}
