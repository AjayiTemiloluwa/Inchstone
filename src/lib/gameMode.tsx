'use client'

import { useSyncExternalStore } from 'react'

/**
 * Game mode — the optional XP / levels / combos layer (components/fun/MomentumChip.tsx).
 *
 * OFF unless the person turns it on in Settings → Game (or on the last Welcome step).
 * Kept per device in localStorage, like the emblem and accent. Changing it anywhere
 * re-renders every reader live (custom event + the cross-tab `storage` event).
 */

const KEY = 'inchstone-game'
const EVENT = 'inchstone-game-change'

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

export function setGameMode(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* storage blocked: still update this visit */
  }
  window.dispatchEvent(new Event(EVENT))
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** True when the person has switched the game layer on. Server render: off. */
export function useGameMode() {
  return useSyncExternalStore(subscribe, read, () => false)
}

/** An accessible on/off switch for the game layer. */
export function GameModeSwitch({ className = '' }: { className?: string }) {
  const on = useGameMode()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="XP and levels"
      onClick={() => setGameMode(!on)}
      className={`tap relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${on ? 'border-gold bg-gold' : 'border-parchment/20 bg-parchment/10'} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-5 w-5 rounded-full shadow transition-transform motion-reduce:transition-none ${on ? 'translate-x-6 bg-[rgb(var(--on-gold-rgb))]' : 'translate-x-1 bg-parchment/70'}`}
      />
    </button>
  )
}
