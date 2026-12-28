'use client'

import { format } from 'date-fns'
import { Calendar, Trash2 } from 'lucide-react'
import { EmptyState, IconButton, Panel, cx } from '@/components/ds'
import { TickBox } from '@/components/habits/HabitBoard'
import type { Task } from '@/stores/hierarchyStore'
import { CountdownChip } from './CountdownChip'
import type { GoogleEventView } from './types'

const clock = (iso: string) => format(new Date(iso), 'h:mm a')
const range = (start: string | null | undefined, end: string | null | undefined) => (start ? `${clock(start)}${end ? ` – ${clock(end)}` : ''}` : 'Any time')

/** The day as a list, in time order. Tap a row for everything about it; with a mouse, points and delete are on the row. */
export function DeedTable({
  allTasks,
  googleEvents,
  showGoogle,
  countdownNow,
  onOpen,
  onToggle,
  onDelete,
  onWeightChange,
  totalPoints,
}: {
  allTasks: Task[]
  googleEvents: GoogleEventView[]
  showGoogle: boolean
  countdownNow: Date
  onOpen: (task: Task) => void
  onToggle: (task: Task) => void
  onDelete: (e: React.MouseEvent, taskId: string) => void
  onWeightChange: (task: Task, weight: number) => void
  totalPoints: number
}) {
  const at = (s?: string | null) => (s ? new Date(s).getTime() : Infinity)
  const rows = [
    ...allTasks.map((t) => ({ start: at(t.startTime), t, g: null })),
    ...(showGoogle ? googleEvents : []).map((g) => ({ start: at(g.startTime), t: null, g })),
  ].sort((a, b) => (a.start === b.start ? 0 : a.start - b.start))
  if (rows.length === 0) return <EmptyState title="Nothing planned for this day" />

  return (
    <Panel padded={false}>
      <ul className="divide-y divide-parchment/[0.06]">
        {rows.map(({ t, g }) => t ? (
          <li key={t.id} className="flex items-center pl-1 pr-3">
            <TickBox done={t.completed} label={t.title} onClick={() => onToggle(t)} />
            <button type="button" onClick={() => onOpen(t)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
              <span className="min-w-0 flex-1">
                <span className={cx('line-clamp-2 break-words text-[15px] leading-snug', t.completed ? 'text-parchment/60 line-through' : 'text-parchment')}>{t.title}</span>
                <span className="block text-[13px] tabular-nums text-parchment/65">{range(t.startTime, t.endTime)}<span className="pointer-fine:hidden"> · {t.weight} {t.weight === 1 ? 'pt' : 'pts'}</span></span>
              </span>
              {!t.completed && <span className="hidden shrink-0 sm:block"><CountdownChip task={t} now={countdownNow} /></span>}
            </button>
            <span className="hidden shrink-0 items-center gap-1 pl-3 pointer-fine:flex">
              <input type="number" min="1" step="any" value={t.weight} aria-label={`Points for ${t.title}`} onChange={(e) => onWeightChange(t, parseFloat(e.target.value) || 1)}
                className="h-9 w-16 rounded-lg border border-parchment/15 bg-transparent px-2 text-right text-sm tabular-nums outline-none focus:border-gold" />
              <span className="w-20 text-[13px] tabular-nums text-parchment/65">pts · {totalPoints > 0 ? Math.round((t.weight / totalPoints) * 100) : 0}%</span>
              <IconButton icon={Trash2} label={`Delete ${t.title}`} onClick={(e) => onDelete(e, t.id)} />
            </span>
          </li>
        ) : (
          <li key={g!.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <Calendar className="h-4 w-4 shrink-0 text-parchment/65" aria-hidden />
            <span className="min-w-0"><span className="line-clamp-2 text-[15px] leading-snug">{g!.title}</span><span className="block text-[13px] tabular-nums text-parchment/65">{range(g!.startTime, g!.endTime)} · Google</span></span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
