'use client'

import { useState } from 'react'
import Link from 'next/link'
import { addDays, format, nextMonday, parseISO } from 'date-fns'
import { ArrowRight, CalendarDays, CalendarClock, Flag, Star } from 'lucide-react'
import { IconButton, Sheet, cx, inputClass } from '@/components/ds'
import { TickBox } from '@/components/habits/HabitBoard'
import { deedCss } from '@/lib/deedColors'
import { dayKey, todayKey, useDeeds } from '@/lib/deeds'
import type { Task } from '@/stores/hierarchyStore'
import { KEY_DATE, isAllDay, type PlannerEvent } from './useEvents'

const clock = (iso: string) => format(new Date(iso), 'h:mm a')

/** One deed: tick it, open it on its day, or move it to another day. */
export function DeedRow({ task, day, onMove, note }: { task: Task; day: string; onMove?: (t: Task) => void; note?: string }) {
  const { toggle } = useDeeds()
  return (
    <li className="flex items-center pl-1 pr-1">
      <TickBox done={task.completed} label={`${task.title}, ${task.completed ? 'done' : 'not done'}`} onClick={() => { void toggle(task) }} />
      <Link href={`/day/${day}?focus=${encodeURIComponent(task.id)}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 rounded-lg py-2 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
        {task.color && <span aria-hidden className="h-8 w-1 shrink-0 rounded-full" style={{ background: deedCss(task.color, { completed: task.completed }) }} />}
        <span className="min-w-0 flex-1">
          <span className={cx('line-clamp-2 break-words text-[15px] leading-snug', task.completed ? 'text-parchment/60 line-through' : 'text-parchment')}>
            {task.isImportant && <Star aria-label="Important" className="mr-1.5 inline h-3.5 w-3.5 -translate-y-px fill-gold text-gold" />}{task.title}
          </span>
          {(task.startTime || note) && <span className="block text-[13px] tabular-nums text-parchment/65">{[note, task.startTime && clock(task.startTime)].filter(Boolean).join(' · ')}</span>}
        </span>
      </Link>
      {onMove && !task.completed && <IconButton icon={CalendarClock} label={`Move ${task.title}`} onClick={() => onMove(task)} />}
    </li>
  )
}

/** Where to put something instead: the usual answers first, any date after. */
export function MoveSheet({ tasks, onClose }: { tasks: Task[]; onClose: () => void }) {
  const { move } = useDeeds()
  const now = new Date()
  const go = (day: string) => { onClose(); void move(tasks, day) }
  const row = 'flex min-h-14 w-full items-center justify-between gap-3 text-left text-[15px] font-medium hover:text-gold'
  return (
    <Sheet open onClose={onClose} title={tasks.length === 1 ? 'Move to' : `Move ${tasks.length} deeds to`}>
      {tasks.length === 1 && <p className="line-clamp-2 text-sm text-parchment/70">{tasks[0].title}</p>}
      <ul className="divide-y divide-parchment/[0.07]">
        {([['Today', now], ['Tomorrow', addDays(now, 1)], ['Next Monday', nextMonday(now)]] as const).map(([name, d]) => (
          <li key={name}><button type="button" className={row} onClick={() => go(dayKey(d))}>{name}<span className="text-sm font-normal text-parchment/65">{format(d, 'EEE d MMM')}</span></button></li>
        ))}
      </ul>
      <label className="mt-2 block text-[13px] font-medium text-parchment/70">Another day
        <input type="date" className={cx(inputClass, 'mt-1.5')} onChange={(e) => { if (/^20\d\d-/.test(e.target.value)) go(e.target.value) }} />
      </label>
    </Sheet>
  )
}

/**
 * Everything on one day, in the order it matters: key dates, events, deeds, then one line for habits
 * (they have their own page, and a day can hold dozens). Shared by Calendar and Week.
 */
export function DayAgenda({ day, tasks, events = [], limit, empty = 'Nothing planned.' }: { day: string; tasks: Task[]; events?: PlannerEvent[]; limit?: number; empty?: string }) {
  const [moving, setMoving] = useState<Task | null>(null)
  const deeds = tasks.filter((t) => !t.isHabit), habits = tasks.filter((t) => t.isHabit)
  const keys = events.filter((e) => e.type === KEY_DATE), rest = events.filter((e) => e.type !== KEY_DATE)
  const shown = limit ? deeds.slice(0, limit) : deeds
  if (!tasks.length && !events.length) return <p className="px-4 py-5 text-sm text-parchment/65">{empty}</p>
  return (
    <>
      <ul className="divide-y divide-parchment/[0.06]">
        {keys.map((e) => <li key={e.id} className="flex min-h-12 items-center gap-3 px-4 py-2 text-[15px] font-semibold text-gold"><Flag className="h-4 w-4 shrink-0" aria-label="Key date" />{e.title}</li>)}
        {rest.map((e) => (
          <li key={e.id} className="flex min-h-12 items-center gap-3 px-4 py-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-parchment/60" aria-label={e.type === 'google' ? 'Google event' : 'Event'} />
            <span className="min-w-0 flex-1"><span className="line-clamp-2 text-[15px] leading-snug">{e.title}</span><span className="block text-[13px] tabular-nums text-parchment/65">{isAllDay(e) ? 'All day' : `${clock(e.startTime)} – ${clock(e.endTime)}`}</span></span>
          </li>
        ))}
        {shown.map((t) => <DeedRow key={t.id} task={t} day={day} onMove={setMoving} />)}
        {deeds.length > shown.length && <li><Link href={`/day/${day}`} className="flex min-h-12 items-center gap-2 px-4 text-sm font-medium text-gold">{deeds.length - shown.length} more <ArrowRight className="h-4 w-4" aria-hidden /></Link></li>}
        {habits.length > 0 && (
          <li><Link href="/habits" className="flex min-h-12 items-center gap-3 px-4 text-sm text-parchment/75 hover:text-parchment">
            <span className="flex-1">Habits</span><span className="tabular-nums">{habits.filter((h) => h.completed).length} of {habits.length} done</span><ArrowRight className="h-4 w-4 text-parchment/65" aria-hidden />
          </Link></li>
        )}
      </ul>
      {moving && <MoveSheet tasks={[moving]} onClose={() => setMoving(null)} />}
    </>
  )
}

/** "Today", "Tomorrow" or "Fri 1 Jan". */
export const dayName = (day: string) => {
  const t = todayKey()
  return day === t ? 'Today' : day === dayKey(addDays(parseISO(t), 1)) ? 'Tomorrow' : day === dayKey(addDays(parseISO(t), -1)) ? 'Yesterday' : format(parseISO(day), 'EEE d MMM')
}
