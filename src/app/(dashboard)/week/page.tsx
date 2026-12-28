'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { format, parseISO } from 'date-fns'
import { ArrowRight, Flag, Plus } from 'lucide-react'
import { Button, Page, PageHeader, Panel, cx } from '@/components/ds'
import { Loader } from '@/components/ui/Loader'
import { useItemTree } from '@/components/hierarchy/useItemTree'
import { dayScoreOf, tasksByDay } from '@/components/day/dayTasks'
import { Ring, Stepper, WEEKDAYS } from '@/components/planner/calendar'
import { DayAgenda, dayName } from '@/components/planner/DayAgenda'
import { LeftOver } from '@/components/planner/LeftOver'
import { LoadFailed } from '@/components/planner/LoadFailed'
import { WeekGoals } from '@/components/planner/WeekGoals'
import { KEY_DATE, isAllDay, useEvents, type PlannerEvent } from '@/components/planner/useEvents'
import { todayKey } from '@/lib/deeds'
import { deedCss } from '@/lib/deedColors'
import { mondayOf } from '@/lib/habits/stats'
import { shiftDay } from '@/lib/streaks'
import { openAdd } from '@/lib/uiEvents'
import { useHierarchyStore, type Task } from '@/stores/hierarchyStore'

const span = (a: string | null, b: string | null) => { const n = a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 60000 : 0; return n > 0 && n < 1440 ? n : 0 }
/** Planned minutes: timed deeds and events. Habits are left out unless they have a time. */
const planned = (tasks: Task[], events: PlannerEvent[]) => tasks.reduce((s, t) => s + (t.isHabit ? 0 : span(t.startTime, t.endTime) || t.estimatedDuration || 0), 0) + events.reduce((s, e) => s + (isAllDay(e) ? 0 : span(e.startTime, e.endTime)), 0)
const hours = (min: number) => (min >= 60 ? `${+(min / 60).toFixed(1)}h` : min ? `${Math.round(min)}m` : '')
const FULL_DAY = 10 * 60 // the bar is full at ten planned hours

/** The week as a board: what it is for, how loaded each day is, and what is on it. */
export default function WeekPage() {
  const { loading, failed, fetchItems } = useItemTree()
  const items = useHierarchyStore((s) => s.items)
  const getFlatItems = useHierarchyStore((s) => s.getFlatItems)
  const today = todayKey()
  const [day, setDay] = useState(today)
  const monday = mondayOf(day)
  const days = WEEKDAYS.map((_, i) => shiftDay(monday, i))
  const { byDay: events } = useEvents(days[0], days[6])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getFlatItems reads the same tree
  const plan = useMemo(() => tasksByDay(getFlatItems()), [items])

  if (loading) return <Loader routeKey="week" />
  if (failed) return <LoadFailed onRetry={fetchItems} />

  const cols = days.map((k) => { const tasks = plan.get(k) ?? [], evs = events.get(k) ?? []; return { k, tasks, evs, min: planned(tasks, evs), left: tasks.filter((t) => !t.completed && !t.isHabit).length } })
  const past = cols.filter((c) => c.k <= today).flatMap((c) => c.tasks), done = past.filter((t) => t.completed).length
  const total = cols.reduce((s, c) => s + c.min, 0)
  const now = cols.find((c) => c.k === day)!
  const heavy = cols.reduce((a, c) => (c.min > a.min ? c : a))
  const load = (min: number) => <span className="block h-1 w-full overflow-hidden rounded-full bg-parchment/10" aria-hidden><span className={cx('block h-full rounded-full', min > FULL_DAY ? 'bg-ember' : 'bg-gold/70')} style={{ width: `${Math.min(100, (min / FULL_DAY) * 100)}%` }} /></span>

  return (
    <Page width="wide" className="!space-y-4">
      <PageHeader title="Week" description="Set what the week is for, then spread the work so no day carries too much." />
      <Stepper what="week" label={`${format(parseISO(days[0]), 'd MMM')} – ${format(parseISO(days[6]), 'd MMM')}`} onPrev={() => setDay(shiftDay(day, -7))} onNext={() => setDay(shiftDay(day, 7))} onNow={() => setDay(today)} atNow={monday === mondayOf(today)} nowLabel="This week" />
      {monday === mondayOf(today) && <LeftOver />}

      {/* Phones: seven days across, one open below */}
      <div className="space-y-3 lg:hidden">
        <Panel className="!p-1.5">
          <div className="grid grid-cols-7">
            {cols.map((c, i) => (
              <button key={c.k} type="button" onClick={() => setDay(c.k)} aria-pressed={c.k === day} aria-label={`${format(parseISO(c.k), 'EEEE d MMMM')}, ${c.left} left${c.min ? `, ${hours(c.min)} planned` : ''}`}
                className={cx('flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50', c.k === day && 'bg-parchment/[0.09]')}>
                <span className="text-[12px] text-parchment/65">{WEEKDAYS[i]}</span>
                <Ring share={c.k > today || !c.tasks.length ? null : dayScoreOf(c.tasks) / 100} size={36}><span className={cx('text-sm tabular-nums', c.k === today ? 'font-bold text-gold' : 'font-medium')}>{parseISO(c.k).getDate()}</span></Ring>
                {load(c.min)}
                <span className="h-4 text-[12px] tabular-nums text-parchment/65">{hours(c.min)}</span>
              </button>
            ))}
          </div>
        </Panel>
        <Panel padded={false}>
          <div className="flex items-center justify-between gap-2 border-b border-parchment/[0.07] py-1 pl-4 pr-2">
            <h2 className="text-[15px] font-semibold">{dayName(day)}</h2>
            <Button size="sm" variant="ghost" href={`/day/${day}`}>Open day<ArrowRight className="h-4 w-4" aria-hidden /></Button>
          </div>
          <DayAgenda day={day} tasks={now.tasks} events={now.evs} empty="A free day so far." />
          <div className="border-t border-parchment/[0.07] p-3"><Button className="w-full" icon={Plus} onClick={() => openAdd({ kind: 'deed', day })}>Add to {dayName(day).toLowerCase() === 'today' ? 'today' : format(parseISO(day), 'EEEE')}</Button></div>
        </Panel>
      </div>

      {/* Wide screens: the whole board */}
      <ol className="hidden grid-cols-7 gap-2 lg:grid">
        {cols.map((c, i) => {
          const deeds = c.tasks.filter((t) => !t.isHabit), habits = c.tasks.filter((t) => t.isHabit), shown = deeds.slice(0, 8)
          return (
            <li key={c.k} className="min-w-0">
              <Panel padded={false} className={cx('flex h-full min-h-[280px] flex-col', c.k === today && '!border-gold/60')}>
                <Link href={`/day/${c.k}`} className="block space-y-2 rounded-t-xl border-b border-parchment/[0.07] p-3 hover:bg-parchment/[0.03]" aria-label={`Open ${format(parseISO(c.k), 'EEEE d MMMM')}`}>
                  <span className="flex items-center justify-between">
                    <span><span className="block text-[12px] text-parchment/65">{WEEKDAYS[i]}</span><span className={cx('text-xl font-bold tabular-nums', c.k === today && 'text-gold')}>{parseISO(c.k).getDate()}</span></span>
                    {c.k <= today && c.tasks.length > 0 && <Ring share={dayScoreOf(c.tasks) / 100} size={34}><span className="text-[12px] tabular-nums">{dayScoreOf(c.tasks)}</span></Ring>}
                  </span>
                  {load(c.min)}
                  <span className="block h-4 text-[12px] tabular-nums text-parchment/65">{c.min ? `${hours(c.min)} planned` : ''}</span>
                </Link>
                <ul className="flex-1 space-y-1.5 p-2.5">
                  {c.evs.map((e) => <li key={e.id} className={cx('break-words text-[13px] leading-snug', e.type === KEY_DATE ? 'font-semibold text-gold' : 'text-parchment/70')}>{e.type === KEY_DATE && <Flag className="mr-1 inline h-3 w-3" aria-hidden />}{e.title}{!isAllDay(e) && <span className="block text-[12px] tabular-nums text-parchment/60">{format(new Date(e.startTime), 'h:mm a')}</span>}</li>)}
                  {shown.map((t) => (
                    <li key={t.id}><Link href={`/day/${c.k}?focus=${encodeURIComponent(t.id)}`} className="block rounded border-l-2 py-0.5 pl-2 text-[13px] leading-snug hover:text-gold" style={{ borderLeftColor: deedCss(t.color, { completed: t.completed }) }}>
                      <span className={cx('line-clamp-2 break-words', t.completed && 'text-parchment/65 line-through')}>{t.title}</span>
                      {t.startTime && <span className="text-[12px] tabular-nums text-parchment/60">{format(new Date(t.startTime), 'h:mm a')}</span>}
                    </Link></li>
                  ))}
                  {deeds.length > shown.length && <li><Link href={`/day/${c.k}`} className="text-[13px] font-medium text-gold">{deeds.length - shown.length} more</Link></li>}
                  {habits.length > 0 && <li className="text-[12px] text-parchment/60">Habits {habits.filter((h) => h.completed).length}/{habits.length}</li>}
                </ul>
                <button type="button" onClick={() => openAdd({ kind: 'deed', day: c.k })} aria-label={`Add to ${format(parseISO(c.k), 'EEEE')}`} className="flex min-h-11 items-center justify-center gap-1 rounded-b-xl border-t border-parchment/[0.07] text-[13px] text-parchment/65 hover:bg-parchment/[0.04] hover:text-gold"><Plus className="h-4 w-4" aria-hidden />Add</button>
              </Panel>
            </li>
          )
        })}
      </ol>

      <p className="px-1 text-sm text-parchment/70">
        {past.length > 0 && <><b className="font-semibold text-parchment">{Math.round((done / past.length) * 100)}%</b> done so far</>}
        {total > 0 && <>{past.length > 0 && ' · '}{hours(total)} planned{heavy.min > 0 && `, most on ${format(parseISO(heavy.k), 'EEEE')}`}</>}
      </p>
      <WeekGoals key={monday} monday={monday} />
    </Page>
  )
}
