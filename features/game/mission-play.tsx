import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native'
import { theme } from '@/constants/theme'
import { Field, FieldBackdrop } from '@/features/game/field'
import { play } from '@/features/sound/sound'
import { dragCancel, dragMove, dragStart, FIELD, GameState, init, Level, release, tick } from '@/game/engine'

function clock(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`
}

/** One mission: owns the game state, the frame loop and the touch handling. */
export function MissionPlay({
  callBonus = 0,
  level,
  onFinish,
  tip,
}: {
  /** Points already earned from the market call; they ride along into the score. */
  callBonus?: number
  level: Level
  onFinish: (game: GameState) => void
  tip: string
}) {
  const [game, setGame] = useState(() => init(level, tip, callBonus))
  const [now, setNow] = useState(() => Date.now())
  const [box, setBox] = useState({ h: 0, w: 0 })
  const scale = useRef(1)

  useEffect(() => {
    let frame = requestAnimationFrame(function loop() {
      const t = Date.now()
      setNow(t)
      setGame((g) => tick(g, t))
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const lastAt = game.last?.at
  const lastKind = game.last?.kind
  const streak = game.streak
  const won = game.status === 'won'
  useEffect(() => {
    if (!lastAt) return
    const kind =
      lastKind === 'parked' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning
    Haptics.notificationAsync(kind).catch(() => {})
    // A chain or a crash lands harder than an ordinary park or miss.
    if ((lastKind === 'parked' && streak >= 2) || lastKind === 'destroyed') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {})
    }
    play(
      won
        ? 'win'
        : lastKind === 'parked'
          ? streak >= 2
            ? 'chain'
            : 'park'
          : lastKind === 'destroyed'
            ? 'crash'
            : 'miss',
    )
  }, [lastAt, lastKind, streak, won])

  const launched = game.launched
  useEffect(() => {
    if (launched > 0) play('launch')
  }, [launched])

  const fit = Math.min(box.w / FIELD.w, box.h / FIELD.h) || 0
  const width = Math.floor(FIELD.w * fit)
  const height = Math.floor(FIELD.h * fit)
  useEffect(() => {
    scale.current = fit || 1
  }, [fit])

  // The touch layer sits exactly over the field, so locationX/Y are field pixels.
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { locationX, locationY } = e.nativeEvent
          setGame((g) => dragStart(g, locationX / scale.current, locationY / scale.current))
        },
        // Read dx/dy straight away: React Native resets the gesture object as soon as the handler returns,
        // and the state updaters below run later.
        onPanResponderMove: (_, gesture) => {
          const dx = gesture.dx / scale.current
          const dy = gesture.dy / scale.current
          setGame((g) => (g.drag ? dragMove(g, g.drag.x0 + dx, g.drag.y0 + dy) : g))
        },
        // Use the finger's final position, so a quick flick is not cut short by a missed move event.
        onPanResponderRelease: (_, gesture) => {
          const dx = gesture.dx / scale.current
          const dy = gesture.dy / scale.current
          const at = Date.now()
          setGame((g) => release(g.drag ? dragMove(g, g.drag.x0 + dx, g.drag.y0 + dy) : g, at))
        },
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderTerminate: () => setGame((g) => dragCancel(g)),
        onStartShouldSetPanResponder: () => true,
      }),
    [],
  )

  const parked = game.rings.filter((r) => r.filled).length
  // A crash shakes the field for a third of a second.
  const crashAge = game.last?.kind === 'destroyed' ? now - game.last.at : Infinity
  const shake = crashAge < 340 ? Math.sin(crashAge / 16) * 5 * (1 - crashAge / 340) : 0

  return (
    <View style={styles.wrap}>
      <View
        style={styles.stage}
        onLayout={(e: LayoutChangeEvent) => setBox({ h: e.nativeEvent.layout.height, w: e.nativeEvent.layout.width })}
      >
        {width > 0 ? (
          <View style={[styles.field, { height, width }, shake ? { transform: [{ translateX: shake }] } : null]}>
            <FieldBackdrop height={height} width={width} />
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Field game={game} height={height} now={now} width={width} />
            </View>
            <View style={StyleSheet.absoluteFill} testID="field-touch" {...responder.panHandlers} />
          </View>
        ) : null}
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={[styles.value, { color: theme.green }]}>{clock(game.elapsed)}</Text>
          <Text style={styles.label}>PAR {clock(level.par).slice(0, 5)}</Text>
        </View>
        <View style={[styles.stat, styles.divider]}>
          <Text style={styles.value}>
            {parked}/{game.rings.length}
          </Text>
          <Text style={styles.label}>RINGS</Text>
        </View>
        <View style={[styles.stat, styles.divider]}>
          <Text style={[styles.value, game.streak >= 2 ? { color: theme.cyan } : null]}>
            x{Math.max(1, game.streak)}
          </Text>
          <Text style={styles.label}>CHAIN</Text>
        </View>
        <View style={[styles.stat, styles.divider]}>
          <Text style={styles.value}>{game.misses}</Text>
          <Text style={styles.label}>MISSES</Text>
        </View>
      </View>

      <Text style={styles.hint}>{game.message}</Text>

      {game.status === 'won' ? (
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setGame(init(level, tip, callBonus))}
            style={[styles.button, styles.secondary]}
          >
            <Text style={styles.secondaryText}>REPLAY</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => onFinish(game)} style={[styles.button, styles.primary]}>
            <Text style={styles.primaryText}>DEBRIEF</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', borderRadius: 12, flex: 1, justifyContent: 'center', minHeight: 50 },
  divider: { borderLeftColor: theme.lineSoft, borderLeftWidth: 1 },
  field: { backgroundColor: '#05040D', borderColor: theme.line, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  hint: { color: theme.dim, fontSize: 14, minHeight: 38, textAlign: 'center' },
  label: { color: theme.dim, fontSize: 10, letterSpacing: 1.4 },
  primary: { backgroundColor: theme.green },
  primaryText: { color: '#0A0714', fontSize: 14, fontWeight: '800', letterSpacing: 1.6 },
  row: { flexDirection: 'row', gap: 10 },
  secondary: { backgroundColor: theme.panel, borderColor: theme.line, borderWidth: 1 },
  secondaryText: { color: theme.ink, fontSize: 14, fontWeight: '700', letterSpacing: 1.6 },
  stage: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 0 },
  stat: { alignItems: 'center', flex: 1, paddingVertical: 9 },
  stats: {
    backgroundColor: theme.panel,
    borderColor: theme.line,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
  },
  value: { color: theme.ink, fontSize: 19, fontVariant: ['tabular-nums'], fontWeight: '600' },
  wrap: { flex: 1, gap: 10 },
})
