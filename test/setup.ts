import { vi } from 'vitest'

// Sound needs a native audio module and real audio files. Tests only need the calls to be harmless.
vi.mock('@/features/sound/sound', () => ({
  play: vi.fn(),
  setMuted: vi.fn(),
  useMuted: () => false,
}))
