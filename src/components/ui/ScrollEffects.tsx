'use client'

import { useEffect, useRef } from 'react'

/**
 * ScrollEffects — wires up pond ripple, sunset scroll, and pour scroll.
 * Drop <ScrollEffects /> into a layout to activate all three:
 *
 * • Pond ripple  — clicking anywhere fires expanding rings at the cursor.
 * • Sunset scroll — past 30% scroll, the page shifts toward sunset hues.
 * • Pour scroll   — elements with class `pour` reveal with a liquid pour.
 */
export default function ScrollEffects() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // ── Pond ripple ──
    const onClick = (e: MouseEvent) => {
      const root = containerRef.current
      if (!root) return
      const ripple = document.createElement('div')
      ripple.className = 'ripple'
      ripple.style.left = `${e.clientX}px`
      ripple.style.top = `${e.clientY}px`
      ripple.style.width = '20px'
      ripple.style.height = '20px'
      ripple.style.position = 'absolute'
      ripple.style.borderRadius = '50%'
      ripple.style.background = 'rgba(255, 255, 255, 0.35)'
      ripple.style.transform = 'scale(0)'
      ripple.style.pointerEvents = 'none'
      ripple.style.animation = 'ripple 0.7s cubic-bezier(0.22,1,0.36,1) forwards'
      root.appendChild(ripple)
      setTimeout(() => ripple.remove(), 700)
    }
    document.addEventListener('click', onClick)

    // ── Sunset scroll ──
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? window.scrollY / max : 0
      if (progress > 0.3) {
        document.documentElement.classList.add('sunset-scroll')
        const g = 120 - Math.floor(progress * 60)
        const b = 60 - Math.floor(progress * 40)
        const a = 0.15 + progress * 0.3
        document.documentElement.style.setProperty('--sunset-color', `rgba(255, ${g}, ${b}, ${a})`)
      } else {
        document.documentElement.classList.remove('sunset-scroll')
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    // ── Pour scroll ──
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('pour-reveal')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.1 }
    )
    document.querySelectorAll('.pour').forEach((el) => observer.observe(el))

    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 60 }}
    />
  )
}