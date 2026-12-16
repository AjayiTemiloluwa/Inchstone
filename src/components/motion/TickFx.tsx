'use client'

import { useEffect } from 'react'
import { animate } from 'animejs'

/**
 * One listener for every task checkbox (marked `data-tick`, with `data-done`
 * holding its state before the click). anime.js gives the box a small press
 * and, when a task is being completed, sends a thin mint ring outwards.
 * It only decorates: the click itself is handled by each checkbox as before.
 */
export function TickFx() {
    useEffect(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
        const onClick = (e: MouseEvent) => {
            if (reduced.matches) return
            const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tick]')
            if (!btn) return
            const completing = btn.dataset.done === '0'
            const box = btn.querySelector<HTMLElement>('span, svg') ?? btn
            animate(box, {
                scale: completing ? [1, 0.78, 1.14, 1] : [1, 0.86, 1],
                duration: completing ? 520 : 320,
                ease: 'outElastic(1, .6)',
            })
            if (!completing) return
            const r = box.getBoundingClientRect()
            const ring = document.createElement('span')
            ring.setAttribute('aria-hidden', 'true')
            Object.assign(ring.style, {
                position: 'fixed',
                left: `${r.left + r.width / 2}px`,
                top: `${r.top + r.height / 2}px`,
                width: `${Math.max(r.width, 16)}px`,
                height: `${Math.max(r.height, 16)}px`,
                margin: `${-Math.max(r.height, 16) / 2}px 0 0 ${-Math.max(r.width, 16) / 2}px`,
                borderRadius: '9999px',
                border: '2px solid rgb(var(--moss-rgb))',
                pointerEvents: 'none',
                zIndex: '80',
            })
            document.body.appendChild(ring)
            animate(ring, {
                scale: [0.6, 2.4],
                opacity: [0.9, 0],
                duration: 560,
                ease: 'outQuart',
                onComplete: () => ring.remove(),
            })
        }
        document.addEventListener('click', onClick, true)
        return () => document.removeEventListener('click', onClick, true)
    }, [])
    return null
}
