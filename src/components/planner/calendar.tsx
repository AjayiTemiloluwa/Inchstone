'use client'

import { addDays, format, getDaysInMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton, cx } from '@/components/ds'

/** Calendar pieces shared by Habits, Calendar, Week and the year planner. Weeks start on Monday everywhere. */

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const keyOf = (d: Date) => format(d, 'yyyy-MM-dd')

/** Whole weeks covering a month: Monday first, 4 to 6 rows. */
export function monthCells(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7
  const n = Math.ceil((lead + getDaysInMonth(first)) / 7) * 7
  return Array.from({ length: n }, (_, i) => addDays(first, i - lead))
}

/** One hue, five steps: empty → full. The same scale on every heat view. */
const STEPS = ['bg-parchment/[0.07]', 'bg-gold/25', 'bg-gold/50', 'bg-gold/75', 'bg-gold']
export const heatClass = (share: number) => STEPS[share <= 0 ? 0 : share >= 1 ? 4 : share < 0.34 ? 1 : share < 0.67 ? 2 : 3]

export function HeatLegend({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-parchment/65">
      <span className="flex items-center gap-1">None
        <span className="mx-1 flex gap-0.5" aria-hidden>{STEPS.map((s) => <span key={s} className={cx('h-3 w-3 rounded-[3px]', s)} />)}</span>
      All done</span>
      {children}
    </div>
  )
}

/** Progress ring with something inside (a day number, a percentage). */
export function Ring({ share, size = 40, stroke = 3, children, className }: { share: number | null; size?: number; stroke?: number; children?: ReactNode; className?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  const v = Math.min(1, Math.max(0, share ?? 0))
  return (
    <span className={cx('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      {share !== null && (
        <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-parchment/10" />
          {v > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} className="stroke-gold transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none" />}
        </svg>
      )}
      <span className="relative">{children}</span>
    </span>
  )
}

/** ‹ label › with a way back to now. */
export function Stepper({ label, onPrev, onNext, onNow, atNow, nowLabel = 'Today', what }: { label: ReactNode; onPrev: () => void; onNext: () => void; onNow?: () => void; atNow?: boolean; nowLabel?: string; what: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={`Choose a ${what}`}>
      <IconButton icon={ChevronLeft} label={`Previous ${what}`} onClick={onPrev} className="-ml-2" />
      <p aria-live="polite" className="min-w-0 truncate text-base font-semibold text-parchment">{label}</p>
      <IconButton icon={ChevronRight} label={`Next ${what}`} onClick={onNext} />
      {onNow && !atNow && (
        <button type="button" onClick={onNow} className="ml-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-gold hover:bg-gold/10 pointer-fine:min-h-9">{nowLabel}</button>
      )}
    </div>
  )
}

/**
 * A month small enough to sit three across on a phone. Read at a glance, tap to open: the whole
 * month is the target, because a day this size is too small for a finger.
 */
export function MiniMonth({ year, month, today, cell, onOpen, summary, dots }: {
  year: number
  month: number
  today: string
  /** Share done, or null when there is nothing to show for that day. */
  cell: (day: string) => number | null
  onOpen: () => void
  /** Read out with the month's name. */
  summary: string
  /** Days carrying a key date. */
  dots?: Set<string>
}) {
  const now = today.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)
  return (
    <button type="button" onClick={onOpen} aria-label={`${format(new Date(year, month, 1), 'MMMM yyyy')}: ${summary}`}
      className={cx('flex flex-col justify-start rounded-xl border p-2 text-left transition-colors hover:border-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 sm:p-3', now ? 'border-gold/40' : 'border-parchment/[0.08]')}>
      <span className={cx('mb-1.5 block text-[13px] font-semibold', now ? 'text-gold' : 'text-parchment/85')}>{format(new Date(year, month, 1), 'MMM')}</span>
      <span className="grid grid-cols-7 gap-[2px] sm:gap-[3px]" aria-hidden>
        {monthCells(year, month).map((d) => {
          const k = keyOf(d)
          if (d.getMonth() !== month) return <span key={k} className="aspect-square" />
          const v = k > today ? null : cell(k)
          return (
            <span key={k} className={cx('relative aspect-square rounded-[3px]', v === null ? 'bg-parchment/[0.03]' : heatClass(v), k === today && 'ring-1 ring-parchment')}>
              {dots?.has(k) && <span className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-parchment ring-1 ring-ink" />}
            </span>
          )
        })}
      </span>
    </button>
  )
}
