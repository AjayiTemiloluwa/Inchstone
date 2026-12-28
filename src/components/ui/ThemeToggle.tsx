'use client'

import { applyStoredAccent } from '@/lib/accent'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

const SHARD_COUNT = 12

const SUN = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <circle cx={12} cy={12} r={5} />
    <path d="M12 1v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>
)

const MOON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
  </svg>
)

/** switch the theme and remember it (also used by the pull-chain lamp in the top bar) */
export function applyTheme(next: boolean) {
  document.documentElement.classList.toggle('dark', next)
  try { localStorage.setItem('theme', next ? 'dark' : 'light') } catch { /* ignore */ }
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', next ? '#0B0D10' : '#F6F7F9')
  applyStoredAccent()
}

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean>(true)
  const [pulling, setPulling] = useState<boolean>(false)
  const [shattering, setShattering] = useState<boolean>(false)
  const [reduced, setReduced] = useState<boolean>(false)
  const yankRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shardRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isDark = () => document.documentElement.classList.contains('dark')

  useEffect(() => {
    setDark(isDark())
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const pull = useCallback(() => {
    const next = !isDark()
    setDark(next)
    applyTheme(next)
    if (reduced) return
    setShattering(true)
    setPulling(true)
    shardRef.current = setTimeout(() => { setShattering(false) }, 300)
    yankRef.current = setTimeout(() => { setPulling(false); yankRef.current = null }, 150)
  }, [reduced])

  useEffect(() => {
    return () => { if (yankRef.current) clearTimeout(yankRef.current); if (shardRef.current) clearTimeout(shardRef.current) }
  }, [])

  const on = !dark
  const dur = reduced ? '0ms' : pulling ? '120ms' : '400ms'
  const ease = reduced ? 'linear' : pulling ? 'cubic-bezier(0.34, 1.56, 0.64, 1)' : 'cubic-bezier(0.4, 0, 0.2, 1)'

  useEffect(() => {
    if (on || reduced) return
    const onMove = (e: MouseEvent) => {
      document.documentElement.style.setProperty('--fx', `${(e.clientX / window.innerWidth) * 100}%`)
      document.documentElement.style.setProperty('--fy', `${(e.clientY / window.innerHeight) * 100}%`)
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [on, reduced])

  return (
    <button
      type="button"
      onClick={pull}
      role="switch"
      aria-checked={on}
      aria-label={on ? 'Switch to dark mode' : 'Switch to light mode'}
      data-cursor={on ? 'Flip the lights' : 'Dim it down'}
      className="relative inline-flex h-11 w-22 items-center justify-between gap-3 rounded-full border border-parchment/20 bg-paper px-3 py-1.5 text-parchment transition-colors hover:border-parchment/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 active:scale-95 overflow-hidden"
    >
      {!on && <div className="flashlight-beam" />}

      {on ? SUN : MOON}

      {shattering && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          {Array.from({ length: SHARD_COUNT }, (_, i) => {
            const angle = (i / SHARD_COUNT) * Math.PI * 2
            const dist = 40 + i * 14
            const dx = Math.round(Math.cos(angle) * dist)
            const dy = Math.round(Math.sin(angle) * dist)
            const rot = Math.round((Math.random() - 0.5) * 180)
            return (
              <div
                key={i}
                className="glass-shard"
                style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${rot}deg` } as React.CSSProperties}
              />
            )
          })}
        </div>
      )}

      <div className="relative flex h-6 w-11 items-center shrink-0">
        <div className="absolute -top-1 left-[46%] w-3 h-1 rounded-full bg-parchment/25" />
        <div
          className="absolute top-2 left-1/2 -translate-x-1/2 w-[1px] bg-parchment/40"
          style={{ height: pulling ? 19 : 10, transition: `height ${dur} ${ease}` }}
        />
        <div
          className="absolute left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-parchment/50 bg-paper shadow-sm"
          style={{ top: pulling ? 17 : 9, transition: `top ${dur} ${ease}` }}
        />
        <div
          className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full border border-parchment/40 bg-parchment/10 flex items-center ${on ? 'justify-start pl-1' : 'justify-end pr-1'} transition-all duration-300 ease-out ${reduced ? 'duration-0' : ''}`}
        >
          <div className="w-2 h-2 rounded-full bg-parchment shadow-sm" />
        </div>
      </div>
    </button>
  )
}

const watchTheme = (cb: () => void) => {
  const seen = new MutationObserver(cb)
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => seen.disconnect()
}

export function ThemeSwitch() {
  // Read from <html>, so it is right after the server render and when the lamp is pulled elsewhere.
  const dark = useSyncExternalStore(watchTheme, () => document.documentElement.classList.contains('dark'), () => true)
  const apply = applyTheme

  const options = [
    { label: 'Light', value: false, hint: 'Flip the lights' },
    { label: 'Dark', value: true, hint: 'Dim it down' },
  ]

  return (
    <div className="flex items-center gap-4" role="group" aria-label="Theme">
      {options.map(o => {
        const active = dark === o.value
        return (
          <button
            key={o.label}
            onClick={() => apply(o.value)}
            aria-pressed={active}
            data-cursor={o.hint}
            className={`relative min-h-11 min-w-11 px-1 text-sm font-semibold transition-colors ${active ? 'text-parchment' : 'text-parchment/65 hover:text-parchment/70'}`}
          >
            {o.label}
            <span
              aria-hidden
              className={`absolute inset-x-1 bottom-1.5 h-0.5 bg-gold transition-opacity duration-200 ${active ? 'opacity-100' : 'opacity-0'}`}
            />
          </button>
        )
      })}
    </div>
  )
}