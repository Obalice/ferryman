import AsyncStorage from '@react-native-async-storage/async-storage'
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio'
import { useSyncExternalStore } from 'react'

/**
 * Game sound effects. Every call here is best effort: if audio is unavailable or a player fails, the
 * game carries on silently. The effects are short synthesized tones made for this game.
 */
const SOURCES = {
  blip: require('../../assets/sounds/blip.wav'),
  chain: require('../../assets/sounds/chain.wav'),
  crash: require('../../assets/sounds/crash.wav'),
  launch: require('../../assets/sounds/launch.wav'),
  miss: require('../../assets/sounds/miss.wav'),
  park: require('../../assets/sounds/park.wav'),
  win: require('../../assets/sounds/win.wav'),
} as const

export type SoundName = keyof typeof SOURCES

const MUTE_KEY = 'ferryman:muted:v1'
const players: Partial<Record<SoundName, AudioPlayer>> = {}
const listeners = new Set<() => void>()
let muted = false
let ready = false

function setup() {
  if (ready) return
  ready = true
  // Load every effect up front, so the first launch or park is not silent while its file loads.
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    try {
      playerFor(name)
    } catch {
      // that effect stays silent
    }
  }
  // Play alongside whatever the player already has on, instead of stopping their music.
  setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).catch(() => {})
  AsyncStorage.getItem(MUTE_KEY)
    .then((value) => {
      if (value === '1') {
        muted = true
        listeners.forEach((l) => l())
      }
    })
    .catch(() => {})
}

/** A player per effect, made once. */
function playerFor(name: SoundName) {
  return (players[name] ??= createAudioPlayer(SOURCES[name]))
}

export function play(name: SoundName) {
  try {
    setup()
    if (muted) return
    const player = playerFor(name)
    // A finished player sits at its end, so rewind and play in one go. Waiting for the rewind to
    // finish before playing dropped the sound whenever the file was still loading.
    player.seekTo(0).catch(() => {})
    player.play()
  } catch {
    // no sound is better than a crash
  }
}

export function setMuted(next: boolean) {
  muted = next
  listeners.forEach((l) => l())
  AsyncStorage.setItem(MUTE_KEY, next ? '1' : '0').catch(() => {})
}

/** Whether sound is muted, kept in step across screens and remembered between launches. */
export function useMuted() {
  return useSyncExternalStore(
    (listener) => {
      setup()
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => muted,
  )
}
