'use client'

import { useEffect, useRef, useState } from 'react'
import { gsap, Draggable, prefersReducedMotion } from '@/lib/gsap'
import { applyTheme } from './ThemeToggle'

type Theme = 'light' | 'dark'

/**
 * LightSwitch — a small brass pendant lamp hangs from the top of the screen
 * on its flex, with a ball-chain pull at its side. The lamp is lit in light
 * mode: a warm bulb under the shade and a soft cone of light. Pull the chain
 * (drag it down and let go, click it, or press Enter on it) and the lamp goes
 * out; the dark theme spreads from the pull in a widening circle and the
 * lamp swings on its flex. Pull again and the bulb flickers back on before
 * the room fills with light. With the lights off the brass pull keeps a faint
 * glow, so it can be found in the dark.
 *
 * The choice is remembered by applyTheme (localStorage "theme", the browser-bar colour and
 * the accent), the same as the old toggle; the boot script in the layout applies it before
 * the first paint. Ported from the MOmentum Pro site.
 */
export function LightSwitch() {
  const [theme, setTheme] = useState<Theme>('light')
  const root = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLButtonElement>(null)
  const chain = useRef<HTMLSpanElement>(null)
  const bulb = useRef<SVGGElement>(null)

  useEffect(() => {
    const sync = () => setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    sync()
    const mo = new MutationObserver(sync)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])

  /** change the room's lights, opening the new theme from (x, y) */
  const flip = (x: number, y: number) => {
    const html = document.documentElement
    const next: Theme = html.classList.contains('dark') ? 'light' : 'dark'
    const apply = () => {
      applyTheme(next === 'dark')
      setTheme(next)
    }
    // the bulb: out at once, or a filament flicker on the way back
    if (bulb.current && !prefersReducedMotion()) {
      if (next === 'light') gsap.fromTo(bulb.current, { opacity: 0 }, { keyframes: { opacity: [0, 1, 0.15, 0.9, 0.35, 1] }, duration: 0.5, ease: 'none', delay: 0.05 })
      else gsap.fromTo(bulb.current, { opacity: 1 }, { opacity: 0, duration: 0.12 })
    }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
    if (prefersReducedMotion() || !doc.startViewTransition) return apply()
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const vt = doc.startViewTransition(apply)
    vt.ready.then(() => {
      const clip = { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }
      html.animate(clip, { duration: next === 'dark' ? 950 : 1100, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)', delay: next === 'light' ? 220 : 0, fill: 'both' })
    }).catch(() => {})
  }

  useEffect(() => {
    const k = knob.current!
    const c = chain.current!
    const reduce = prefersReducedMotion()
    const REST = 20 // chain length at rest, px
    const stretch = () => void gsap.set(c, { scaleY: 1 + Number(gsap.getProperty(k, 'y')) / REST })
    const swing = (amp = 9) => {
      if (reduce) return
      gsap.fromTo(root.current, { rotation: gsap.utils.random([-amp, amp]) }, { rotation: 0, duration: 2.2, ease: 'elastic.out(1, 0.18)', transformOrigin: '50% 0%', overwrite: 'auto' })
    }
    const springBack = () => {
      gsap.to(k, { y: 0, duration: reduce ? 0.01 : 0.9, ease: 'elastic.out(1, 0.3)', onUpdate: stretch })
      swing()
    }
    const pullFrom = () => {
      const r = k.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2] as const
    }
    const [drag] = Draggable.create(k, {
      type: 'y',
      bounds: { minY: 0, maxY: 40 },
      minimumMovement: 3,
      cursor: 'grab',
      activeCursor: 'grabbing',
      onDrag: stretch,
      onRelease() {
        if (this.y > 16) flip(...pullFrom())
        springBack()
      },
      onClick() {
        // a quick tug on the chain
        gsap.timeline()
          .to(k, { y: 24, duration: 0.14, ease: 'power2.in', onUpdate: stretch })
          .add(() => {
            flip(...pullFrom())
            springBack()
          })
      },
    })
    const nudge = () => swing(4)
    k.addEventListener('pointerenter', nudge)
    return () => {
      drag.kill()
      k.removeEventListener('pointerenter', nudge)
    }
  }, [])

  const dark = theme === 'dark'
  return (
    <div ref={root} className="relative w-10 self-stretch" style={{ transformOrigin: '50% 0%' }}>
      {/* the lamp: flex, socket, brass dome, bulb and its light */}
      <svg aria-hidden="true" viewBox="0 0 40 70" className="pointer-events-none absolute left-0 top-0 h-[70px] w-10 overflow-visible">
        <defs>
          <linearGradient id="inch-lamp-brass" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#6b5124" />
            <stop offset="0.35" stopColor="#e9cf8f" />
            <stop offset="0.55" stopColor="#f7e7bd" />
            <stop offset="1" stopColor="#8a6a2e" />
          </linearGradient>
          <radialGradient id="inch-lamp-glow" cx="0.5" cy="0.35" r="0.6">
            <stop offset="0" stopColor="#fff1c9" stopOpacity="0.95" />
            <stop offset="0.45" stopColor="#ffd98a" stopOpacity="0.35" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="inch-lamp-cone" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.42" />
            <stop offset="1" stopColor="#ffe3a3" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M20 0 C20.6 4 19.4 8 20 11" stroke="#6b5124" strokeWidth="1.1" fill="none" />
        <rect x="17.5" y="10" width="5" height="5" rx="1.2" fill="url(#inch-lamp-brass)" />
        <g ref={bulb} style={{ opacity: dark ? 0 : 1 }}>
          <path d="M9 28 L31 28 L44 70 L-4 70 Z" fill="url(#inch-lamp-cone)" />
          <ellipse cx="20" cy="30" rx="15" ry="9" fill="url(#inch-lamp-glow)" />
        </g>
        <ellipse cx="20" cy="29" rx="4.6" ry="3.4" fill={dark ? '#3b302a' : '#fff6dc'} style={{ transition: 'fill .3s' }} />
        <path d="M7 28 C7 19 12 14.5 20 14.5 C28 14.5 33 19 33 28 Z" fill="url(#inch-lamp-brass)" />
        <path d="M6.2 28 H33.8" stroke="#4d3a1a" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M12 21 C13.5 18 16 16.5 18.5 16" stroke="#fff7de" strokeOpacity="0.7" strokeWidth="1" fill="none" strokeLinecap="round" />
      </svg>
      {/* the ball chain from the rim of the shade */}
      <span ref={chain} aria-hidden="true" className="absolute left-[29px] top-[28px] h-[20px] w-[3px] origin-top bg-[radial-gradient(circle,#e3c07a_42%,transparent_48%)] bg-[length:3px_3.6px]" />
      {/* the pull */}
      <button
        ref={knob}
        type="button"
        onClick={(e) => {
          // keyboard presses arrive here (detail 0); mouse and touch clicks are Draggable's onClick
          if (e.detail === 0) {
            const r = e.currentTarget.getBoundingClientRect()
            flip(r.left + r.width / 2, r.top + r.height / 2)
          }
        }}
        aria-label={dark ? 'Turn the lights on (light mode)' : 'Turn the lights off (dark mode)'}
        aria-pressed={dark}
        title={dark ? 'Pull: lights on' : 'Pull: lights off'}
        className="absolute left-[24.5px] top-[46px] block h-[18px] w-[14px] touch-none outline-none before:absolute before:-inset-x-[15px] before:-bottom-[10px] before:-top-[34px] before:content-[''] focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-gold"
      >
        <span
          aria-hidden="true"
          className="absolute left-[3px] top-[2px] block h-[13px] w-[8px] rounded-[50%_50%_45%_45%/35%_35%_65%_65%] bg-[linear-gradient(90deg,#6b5124,#f3dfa6_45%,#c8a15a_60%,#6b5124)] shadow-[0_2px_4px_rgba(0,0,0,0.35)] transition-shadow duration-700"
          style={{ boxShadow: dark ? '0 0 10px 2px rgba(240,214,150,0.55), 0 2px 4px rgba(0,0,0,0.35)' : undefined }}
        />
      </button>
    </div>
  )
}
