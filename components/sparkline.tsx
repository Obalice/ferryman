import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Polyline } from 'react-native-svg'
import { theme } from '@/constants/theme'

/** A small price line, oldest on the left. Green when the period ended higher than it began, red when lower. */
export function Sparkline({ height = 48, prices }: { height?: number; prices: number[] }) {
  if (prices.length < 2) return null
  const low = Math.min(...prices)
  const span = Math.max(...prices) - low || 1
  const w = 200
  const h = 48
  const at = (p: number, i: number) => ({
    x: 3 + (i / (prices.length - 1)) * (w - 6),
    y: 4 + (1 - (p - low) / span) * (h - 8),
  })
  const points = prices.map(at)
  const end = points[points.length - 1]
  const color = prices[prices.length - 1] >= prices[0] ? theme.green : theme.danger

  return (
    <View
      accessibilityLabel={`Seven day price chart, ending ${prices[prices.length - 1] >= prices[0] ? 'higher' : 'lower'} than it began`}
      style={[styles.box, { height }]}
    >
      <Svg height="100%" preserveAspectRatio="none" viewBox={`0 0 ${w} ${h}`} width="100%">
        <Polyline
          fill="none"
          points={points.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')}
          stroke={color}
          strokeLinejoin="round"
          strokeWidth={1.6}
        />
        <Circle cx={end.x} cy={end.y} fill={color} r={2.4} />
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { backgroundColor: 'rgba(167, 176, 207, 0.06)', borderRadius: 8, overflow: 'hidden' },
})
