'use client'

import { useState } from 'react'
import { addMonths, format, parseISO } from 'date-fns'
import { Pencil, Square, Trash2 } from 'lucide-react'
import { Button, Sheet, cx, inputClass } from '@/components/ds'
import { bestStreakOf, pctOf, streakOf, strengthOf, tally, type Habit } from '@/lib/habits/stats'
import { shiftDay } from '@/lib/streaks'
import { Stepper, WEEKDAYS, keyOf, monthCells } from '@/components/planner/calendar'

export const RHYTHM: Record<string, string> = { daily: 'Every day', weekdays: 'Weekdays', weekly: 'Weekly', biweekly: 'Every two weeks', monthly: 'Monthly', yearly: 'Yearly' }

/** One habit up close: its figures, its month (tap a day to fix it), and rename, stop, delete. */
export function HabitSheet({ habit, today, onTick, onRename, onStop, onRemove, onClose }: {
  habit: Habit
  today: string
  onTick: (h: Habit, day: string) => void
  onRename: (from: string, to: string) => Promise<boolean>
  onStop: (title: string) => Promise<boolean>
  onRemove: (title: string) => Promise<boolean>
  onClose: () => void
}) {
  const [month, setMonth] = useState(() => { const d = parseISO(today); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [draft, setDraft] = useState<string | null>(null)
  const month30 = tally([habit], shiftDay(today, -29), today, today)
  const facts: [string, string][] = [
    ['Streak', `${streakOf(habit, today)}`],
    ['Best', `${bestStreakOf(habit, today)}`],
    ['Last 30 days', month30.total ? `${pctOf(month30)}%` : '–'],
    ['Strength', `${strengthOf(habit, today)}%`],
  ]
  return (
    <Sheet open onClose={onClose} title="Habit">
      {draft === null ? (
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="break-words text-lg font-semibold leading-snug">{habit.title}</p>
            <p className="mt-0.5 text-sm text-parchment/65">{RHYTHM[habit.pattern] ?? habit.pattern}{habit.ended && ' · stopped'}</p>
          </div>
          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setDraft(habit.title)}>Rename</Button>
        </div>
      ) : (
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const to = draft.trim(); if (!to || to === habit.title) { setDraft(null); return } if (await onRename(habit.title, to)) onClose() }}>
          <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Habit name" className={inputClass} />
          <Button type="submit" variant="primary">Save</Button>
        </form>
      )}

      <dl className="mt-4 grid grid-cols-4 gap-2">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-parchment/[0.05] px-2 py-2.5 text-center">
            <dd className="text-xl font-bold tabular-nums">{v}</dd>
            <dt className="mt-0.5 text-[12px] leading-tight text-parchment/65">{k}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <Stepper what="month" label={format(month, 'MMMM yyyy')} onPrev={() => setMonth((m) => addMonths(m, -1))} onNext={() => setMonth((m) => addMonths(m, 1))} />
        <div className="mt-1 grid grid-cols-7 text-center text-[12px] text-parchment/60" aria-hidden>{WEEKDAYS.map((d) => <span key={d} className="py-1">{d[0]}</span>)}</div>
        <div className="grid grid-cols-7">
          {monthCells(month.getFullYear(), month.getMonth()).map((d) => {
            const k = keyOf(d), m = habit.marks.get(k)
            if (d.getMonth() !== month.getMonth()) return <span key={k} />
            const can = !!m && k <= today
            return (
              <button key={k} type="button" disabled={!can} onClick={() => onTick(habit, k)} aria-pressed={!!m?.done}
                aria-label={`${format(d, 'EEEE d MMMM')}: ${!m ? 'not scheduled' : m.done ? 'done' : k > today ? 'to come' : 'not done'}`}
                className="flex h-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
                <span className={cx('flex h-8 w-8 items-center justify-center rounded-full text-sm tabular-nums',
                  m?.done ? 'bg-gold font-semibold text-ink' : can && k < today ? 'border border-parchment/20 text-parchment/75' : k === today && m ? 'border-2 border-gold font-semibold' : 'text-parchment/65')}>{d.getDate()}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[13px] text-parchment/65">Tap a day to fix it. Filled is done, outlined was missed. Strength dips after a miss and builds back; it never resets.</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-parchment/[0.07] pt-3">
        {!habit.ended && <Button size="sm" icon={Square} onClick={async () => { if (await onStop(habit.title)) onClose() }}>Stop habit</Button>}
        <Button size="sm" variant="ghost" icon={Trash2} className="!text-danger" onClick={async () => { if (await onRemove(habit.title)) onClose() }}>Delete with history</Button>
      </div>
    </Sheet>
  )
}
