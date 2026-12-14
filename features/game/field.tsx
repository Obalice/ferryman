import { memo, useMemo } from 'react'
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Polygon,
  Polyline,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg'
import { theme } from '@/constants/theme'
import { chainBonus, EARTH, FIELD, GameState, LAUNCH, MAX_PULL, MOON, posOf, pull, TRAVEL } from '@/game/engine'

const STARS = (() => {
  let seed = 7
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  return Array.from({ length: 70 }, () => ({
    o: 0.35 + rnd() * 0.65,
    r: 0.2 + rnd() * rnd() * 0.7,
    x: rnd() * FIELD.w,
    y: rnd() * FIELD.h,
  }))
})()

function Satellite({ angle = 0, x, y }: { angle?: number; x: number; y: number }) {
  return (
    <G rotation={angle} origin={`${x}, ${y}`}>
      <Rect x={x - 6.4} y={y - 1.4} width={3.8} height={2.8} rx={0.4} fill="#8A4DFF" />
      <Rect x={x + 2.6} y={y - 1.4} width={3.8} height={2.8} rx={0.4} fill="#8A4DFF" />
      <Line x1={x - 6.4} y1={y} x2={x + 6.4} y2={y} stroke="rgba(226,208,255,0.85)" strokeWidth={0.25} />
      <Rect x={x - 2.2} y={y - 2.2} width={4.4} height={4.4} rx={0.9} fill="#E9ECF8" />
      <Rect x={x - 2.2} y={y - 0.5} width={4.4} height={1} fill={theme.green} />
      <Line x1={x} y1={y - 2.2} x2={x} y2={y - 3.4} stroke="#EEF1FA" strokeWidth={0.35} />
      <Circle cx={x} cy={y - 3.6} r={0.45} fill="#B9FFE3" />
    </G>
  )
}

function rockPoints(x: number, y: number, r: number, spin: number) {
  const shape = [1, 0.82, 1.06, 0.8, 0.98, 0.86, 1.08, 0.84]
  return shape
    .map((k, i) => {
      const a = (i / shape.length) * Math.PI * 2 + spin
      return `${(x + Math.cos(a) * r * k).toFixed(2)},${(y + Math.sin(a) * r * k).toFixed(2)}`
    })
    .join(' ')
}

const GOLD = '#FFD27A'

/**
 * The part of the field that never changes: space, stars, the Moon and Earth. It is drawn once and
 * memoised, so the 60-times-a-second redraw only touches the few things that move.
 */
export const FieldBackdrop = memo(function FieldBackdrop({ height, width }: { height: number; width: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${FIELD.w} ${FIELD.h}`}>
      <Defs>
        <LinearGradient id="space" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#05040D" />
          <Stop offset="1" stopColor="#100A26" />
        </LinearGradient>
        <RadialGradient
          id="hazePurple"
          cx={FIELD.w * 0.78}
          cy={FIELD.h * 0.32}
          r={FIELD.w * 0.75}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0" stopColor="#9945FF" stopOpacity={0.3} />
          <Stop offset="1" stopColor="#9945FF" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient
          id="hazeGreen"
          cx={FIELD.w * 0.18}
          cy={FIELD.h * 0.62}
          r={FIELD.w * 0.7}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0" stopColor="#14F195" stopOpacity={0.13} />
          <Stop offset="1" stopColor="#14F195" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="earth" cx={EARTH.x - 11} cy={EARTH.y - 12} r={EARTH.r * 1.4} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#86CBFF" />
          <Stop offset="0.55" stopColor="#2E78D6" />
          <Stop offset="1" stopColor="#0C2C73" />
        </RadialGradient>
        <RadialGradient id="earthGlow" cx={EARTH.x} cy={EARTH.y} r={EARTH.r * 1.5} gradientUnits="userSpaceOnUse">
          <Stop offset="0.6" stopColor="#60AAFF" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#60AAFF" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="moon" cx={MOON.x - 5} cy={MOON.y - 5} r={MOON.r * 1.4} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FAFBFF" />
          <Stop offset="0.6" stopColor="#B4B9CB" />
          <Stop offset="1" stopColor="#5A5F78" />
        </RadialGradient>

        <ClipPath id="earthClip">
          <Circle cx={EARTH.x} cy={EARTH.y} r={EARTH.r} />
        </ClipPath>
      </Defs>

      <Rect width={FIELD.w} height={FIELD.h} fill="url(#space)" />
      <Rect width={FIELD.w} height={FIELD.h} fill="url(#hazePurple)" />
      <Rect width={FIELD.w} height={FIELD.h} fill="url(#hazeGreen)" />
      {STARS.map((s, i) => (
        <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#DDE6FF" opacity={s.o} />
      ))}

      <Circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill="url(#moon)" />
      <Circle cx={MOON.x - 5} cy={MOON.y - 4} r={2.4} fill="rgba(70,76,104,0.45)" />
      <Circle cx={MOON.x + 3} cy={MOON.y + 2} r={3.1} fill="rgba(70,76,104,0.45)" />
      <Circle cx={MOON.x - 2} cy={MOON.y + 6} r={1.8} fill="rgba(70,76,104,0.45)" />

      <Circle cx={EARTH.x} cy={EARTH.y} r={EARTH.r * 1.5} fill="url(#earthGlow)" />
      <Circle cx={EARTH.x} cy={EARTH.y} r={EARTH.r} fill="url(#earth)" />
      <G clipPath="url(#earthClip)">
        <Ellipse cx={EARTH.x - 14} cy={EARTH.y - 10} rx={9} ry={5.5} fill="#3FB36E" />
        <Ellipse cx={EARTH.x - 8} cy={EARTH.y + 2} rx={6} ry={8} fill="#3FB36E" />
        <Ellipse cx={EARTH.x + 8} cy={EARTH.y - 3} rx={8} ry={5} fill="#3FB36E" />
        <Ellipse cx={EARTH.x + 12} cy={EARTH.y + 10} rx={5.5} ry={7} fill="#3FB36E" />
        <Ellipse cx={EARTH.x - 6} cy={EARTH.y - 17} rx={11} ry={1.4} fill="rgba(255,255,255,0.5)" />
        <Ellipse cx={EARTH.x + 4} cy={EARTH.y + 8} rx={12} ry={1.4} fill="rgba(255,255,255,0.5)" />
      </G>
      <Circle cx={EARTH.x} cy={EARTH.y} r={EARTH.r} fill="none" stroke="rgba(170,215,255,0.6)" strokeWidth={0.5} />
    </Svg>
  )
})

/**
 * Draws the moving parts of one frame, on a transparent layer over FieldBackdrop. It holds no state of its own: everything comes from `game` and the
 * current time, so the same inputs always draw the same picture.
 */
export function Field({ game, height, now, width }: { game: GameState; height: number; now: number; width: number }) {
  const t = now / 1000
  const { level } = game
  const p = game.status === 'playing' ? pull(game.drag) : null
  const circumference = 2 * Math.PI * 9.5
  const flashAge = game.last ? (now - game.last.at) / 900 : 1
  const flash = game.last && flashAge < 1 ? game.last : null

  const link = useMemo(() => {
    if (game.status !== 'won') return ''
    const stops = game.rings
      .slice()
      .sort((a, b) => Math.hypot(a.x - LAUNCH.x, a.y - LAUNCH.y) - Math.hypot(b.x - LAUNCH.x, b.y - LAUNCH.y))
    return [LAUNCH, ...stops, { x: MOON.x - 8, y: MOON.y + 9 }]
      .map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`)
      .join(' ')
  }, [game.status, game.rings])

  const chained = flash?.kind === 'parked' && game.streak >= 2
  // How far through the launch flash we are (0 to 1), and how long a trail the satellite has earned so far.
  const launchAge = game.shot ? Math.min(1, (now - game.shot.startedAt) / 260) : 1
  const tail =
    game.sat && game.shot ? Math.min(30, Math.hypot(game.sat.x - game.shot.sx, game.sat.y - game.shot.sy)) : 0
  const sparks = chained || flash?.kind === 'destroyed' ? 14 : 9
  const flashLabel = flash
    ? flash.kind === 'parked'
      ? chained
        ? `CHAIN x${game.streak}  +${chainBonus(game.streak)}`
        : 'PARKED'
      : flash.kind === 'destroyed'
        ? 'DESTROYED'
        : flash.how.toUpperCase()
    : ''
  const flashColor = flash?.kind === 'parked' ? theme.green : flash?.kind === 'destroyed' ? theme.warn : '#BECDFF'

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${FIELD.w} ${FIELD.h}`} accessibilityLabel="Play field">
      <Defs>
        <LinearGradient id="link" x1={LAUNCH.x} y1={LAUNCH.y} x2={MOON.x} y2={MOON.y} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#9945FF" />
          <Stop offset="1" stopColor="#14F195" />
        </LinearGradient>
      </Defs>

      {link ? (
        <>
          <Polyline points={link} fill="none" stroke="url(#link)" strokeWidth={0.9} strokeLinecap="round" />
          <Polyline
            points={link}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeDasharray="2 46"
            strokeDashoffset={-t * 40}
          />
        </>
      ) : null}

      {level.rocks.map((rock, i) => {
        const q = posOf(rock, t)
        return (
          <Polygon
            key={i}
            points={rockPoints(q.x, q.y, rock.r, t * (i % 2 ? -0.7 : 0.6))}
            fill="#8A7B66"
            stroke="rgba(255,190,140,0.7)"
            strokeWidth={0.35}
          />
        )
      })}

      {level.rings.map((ring, i) => {
        const state = game.rings[i]
        const q = state.filled ? state : posOf(ring, t)
        return state.filled ? (
          <G key={i}>
            <Circle cx={q.x} cy={q.y} r={level.r * 1.5} fill="rgba(20,241,149,0.12)" />
            <Circle cx={q.x} cy={q.y} r={level.r} fill="none" stroke={theme.green} strokeWidth={0.7} />
            <Satellite x={q.x} y={q.y} />
          </G>
        ) : (
          <G key={i}>
            <Circle cx={q.x} cy={q.y} r={level.r * 1.5} fill="rgba(178,120,255,0.12)" />
            <Circle
              cx={q.x}
              cy={q.y}
              r={level.r}
              fill="none"
              stroke="#B278FF"
              strokeWidth={0.7}
              strokeDasharray="2.4 1.8"
              strokeDashoffset={-t * 5}
            />
            <Circle cx={q.x} cy={q.y} r={0.7} fill="#B278FF" />
          </G>
        )
      })}

      {game.status === 'playing' && !game.shot ? (
        <>
          <Circle
            cx={LAUNCH.x}
            cy={LAUNCH.y}
            r={6 + Math.sin(t * 3) * 0.5}
            fill="none"
            stroke="rgba(178,120,255,0.7)"
            strokeWidth={0.4}
          />
          <Satellite x={LAUNCH.x} y={LAUNCH.y} angle={-35} />
        </>
      ) : null}

      {p ? (
        <>
          {level.guide > 0
            ? Array.from({ length: Math.floor((p.len * TRAVEL * level.guide) / 4) }, (_, i) => (
                <Circle
                  key={i}
                  cx={LAUNCH.x + p.ux * (i + 1) * 4}
                  cy={LAUNCH.y + p.uy * (i + 1) * 4}
                  r={0.75}
                  fill="#FFFFFF"
                  opacity={0.95 - 0.06 * i}
                />
              ))
            : null}
          <Line
            x1={LAUNCH.x}
            y1={LAUNCH.y}
            x2={LAUNCH.x - p.ux * p.len * 0.5}
            y2={LAUNCH.y - p.uy * p.len * 0.5}
            stroke={theme.cyan}
            strokeWidth={1}
            strokeLinecap="round"
          />
          <Circle cx={LAUNCH.x} cy={LAUNCH.y} r={9.5} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={1.2} />
          <Circle
            cx={LAUNCH.x}
            cy={LAUNCH.y}
            r={9.5}
            fill="none"
            stroke={theme.cyan}
            strokeWidth={1.2}
            strokeDasharray={`${(circumference * p.len) / MAX_PULL} ${circumference}`}
            rotation={-90}
            origin={`${LAUNCH.x}, ${LAUNCH.y}`}
          />
        </>
      ) : null}

      {game.sat && game.shot ? (
        <>
          {/* Launch flash: a bright pop and a ring of gold sparks at the pad for the first quarter second. */}
          {launchAge < 1 ? (
            <>
              <Circle
                cx={LAUNCH.x}
                cy={LAUNCH.y}
                r={3 + launchAge * 5}
                fill="#FFE9B0"
                opacity={(1 - launchAge) * 0.85}
              />
              <Circle
                cx={LAUNCH.x}
                cy={LAUNCH.y}
                r={5 + launchAge * 11}
                fill="none"
                stroke={GOLD}
                strokeWidth={0.9 * (1 - launchAge)}
                opacity={1 - launchAge}
              />
              {Array.from({ length: 8 }, (_, i) => {
                const angle = (i / 8) * Math.PI * 2 + 0.4
                const reach = 4 + (i % 2 ? 10 : 15) * (1 - Math.pow(1 - launchAge, 2))
                return (
                  <Circle
                    key={i}
                    cx={LAUNCH.x + Math.cos(angle) * reach}
                    cy={LAUNCH.y + Math.sin(angle) * reach}
                    r={0.9 * (1 - launchAge * 0.5)}
                    fill={GOLD}
                    opacity={1 - launchAge}
                  />
                )
              })}
            </>
          ) : null}
          {/* Trail: a fading streak and a string of embers behind the satellite, never reaching back past the pad. */}
          <Line
            x1={game.sat.x - game.shot.ux * tail}
            y1={game.sat.y - game.shot.uy * tail}
            x2={game.sat.x}
            y2={game.sat.y}
            stroke="#B278FF"
            strokeWidth={1.1}
            strokeLinecap="round"
            opacity={0.35}
          />
          {Array.from({ length: 10 }, (_, i) => {
            const back = ((i + 1) / 10) * tail
            const wobble = Math.sin(i * 12.9898 + t * 22) * 0.7 * (i / 10)
            const fade = 1 - (i + 1) / 11
            return (
              <Circle
                key={i}
                cx={game.sat!.x - game.shot!.ux * back - game.shot!.uy * wobble}
                cy={game.sat!.y - game.shot!.uy * back + game.shot!.ux * wobble}
                r={0.45 + fade * 1.0}
                fill={i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#B278FF' : theme.green}
                opacity={fade * 0.9}
              />
            )
          })}
          <Circle cx={game.sat.x} cy={game.sat.y} r={5} fill="rgba(178,120,255,0.18)" />
          <Satellite
            x={game.sat.x}
            y={game.sat.y}
            angle={(Math.atan2(game.shot.uy, game.shot.ux) * 180) / Math.PI + 90}
          />
        </>
      ) : null}

      {flash ? (
        <>
          <Circle
            cx={flash.x}
            cy={flash.y}
            r={4 + flashAge * 12}
            fill="none"
            stroke={flashColor}
            strokeWidth={0.3 + (1 - flashAge) * 0.8}
            opacity={1 - flashAge}
          />
          {flash.kind !== 'missed'
            ? // A burst: sparks fly out from a park, and wider and faster from a crash or a chain.
              Array.from({ length: sparks }, (_, i) => {
                const angle = (i / sparks) * Math.PI * 2 + (i % 2 ? 0.25 : 0)
                const reach = (i % 2 ? 9 : 14) * (chained ? 1.5 : 1) * (1 - Math.pow(1 - flashAge, 3))
                return (
                  <Circle
                    key={i}
                    cx={flash.x + Math.cos(angle) * reach}
                    cy={flash.y + Math.sin(angle) * reach}
                    r={(i % 3 ? 0.7 : 1.1) * (1 - flashAge * 0.6)}
                    fill={i % 3 === 0 ? '#FFFFFF' : flashColor}
                    opacity={1 - flashAge}
                  />
                )
              })
            : null}
          {chained ? (
            <Circle
              cx={flash.x}
              cy={flash.y}
              r={2 + flashAge * 22}
              fill="none"
              stroke={theme.cyan}
              strokeWidth={0.5}
              opacity={(1 - flashAge) * 0.8}
            />
          ) : null}
          <SvgText
            x={Math.max(24, Math.min(FIELD.w - 24, flash.x))}
            y={Math.max(10, flash.y - 6 - flashAge * 8)}
            fontSize={chained ? 7.5 : 6}
            fontWeight="bold"
            fill={flashColor}
            opacity={Math.min(1, (1 - flashAge) * 2)}
            textAnchor="middle"
          >
            {flashLabel}
          </SvgText>
        </>
      ) : null}
    </Svg>
  )
}
