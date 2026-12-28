'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useDialog } from '@/components/ui/useDialog'
import { IconButton } from './controls'
import { cx } from './layout'

/**
 * The one dialog shape: a bottom sheet on phones (drag its handle down to close), a centred
 * card from `sm` up. Escape and the backdrop close it, focus stays inside, and the page behind
 * does not scroll. `footer` stays in view while the body scrolls.
 */
export function Sheet({ open, onClose, title, children, footer, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useDialog<HTMLDivElement>(open, onClose)
  const from = useRef<number | null>(null)
  const [drag, setDrag] = useState(0)

  // the keyboard covers the bottom of the screen: keep the sheet above it
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!open || !vv) return
    const fit = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    fit()
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit) }
  }, [open])

  if (!open) return null

  const start = (e: ReactPointerEvent) => { from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }
  const move = (e: ReactPointerEvent) => { if (from.current !== null) setDrag(Math.max(0, e.clientY - from.current)) }
  const end = () => { if (from.current === null) return; from.current = null; if (drag > 90) onClose(); setDrag(0) }

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/60 animate-fadeIn sm:items-center sm:p-4" style={{ paddingBottom: inset || undefined }} onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={(e) => e.stopPropagation()} data-lenis-prevent
        style={drag ? { transform: `translateY(${drag}px)` } : undefined}
        className={cx('sheet-in flex max-h-[min(92dvh,100%)] w-full flex-col overflow-hidden rounded-t-3xl border border-parchment/10 bg-dialog text-parchment shadow-2xl outline-none sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div aria-hidden className="flex h-6 shrink-0 touch-none cursor-grab items-center justify-center sm:hidden" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          <span className="h-1 w-10 rounded-full bg-parchment/20" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 sm:border-b sm:border-parchment/[0.07] sm:py-3">
          <h2 className="min-w-0 truncate text-lg font-bold">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2" />
        </div>
        <div className={cx('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 sm:pt-4', footer ? 'pb-4' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]')}>{children}</div>
        {footer && <div className="shrink-0 border-t border-parchment/[0.07] px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
