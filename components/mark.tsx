import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop } from 'react-native-svg'
import { theme } from '@/constants/theme'

/** The Ferryman mark: a relay satellite parked in its ring. The app icon is the same drawing. */
export function Mark({ size = 96 }: { size?: number }) {
  return (
    <Svg accessibilityLabel="Ferryman" height={size} viewBox="0 0 100 100" width={size}>
      <Defs>
        <LinearGradient id="markRing" x1="14" x2="86" y1="86" y2="14" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={theme.purple} />
          <Stop offset="1" stopColor={theme.green} />
        </LinearGradient>
      </Defs>
      <Circle cx="50" cy="50" r="38" fill="none" stroke="url(#markRing)" strokeWidth="6" />
      <Circle cx="50" cy="50" r="28.5" fill="none" stroke={theme.purple} strokeOpacity="0.35" strokeWidth="1" />
      <G rotation="-28" origin="50, 50">
        <Line x1="31" x2="69" y1="50" y2="50" stroke={theme.ink} strokeWidth="1.6" />
        <Rect x="27" y="43.5" width="14" height="13" rx="1.5" fill={theme.purple} />
        <Rect x="59" y="43.5" width="14" height="13" rx="1.5" fill={theme.purple} />
        <Line x1="34" x2="34" y1="43.5" y2="56.5" stroke={theme.bg} strokeWidth="1" />
        <Line x1="66" x2="66" y1="43.5" y2="56.5" stroke={theme.bg} strokeWidth="1" />
        <Rect x="43.5" y="42" width="13" height="16" rx="2.5" fill={theme.ink} />
        <Circle cx="50" cy="50" r="3" fill={theme.green} />
      </G>
    </Svg>
  )
}
