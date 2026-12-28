'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { addMonths, format, parseISO } from 'date-fns'
import { ArrowRight, Flag, Plus } from 'lucide-react'
import { Button, EmptyState, Page, PageHeader, Panel, Sheet, ViewTabs, cx, useStoredView } from '@/components/ds'
import { Loader } from '@/components/ui/Loader'
import { useItemTree } from '@/components/hierarchy/useItemTree'
import { dayScoreOf, tasksByDay } from '@/components/day/dayTasks'
import { Ring, Stepper, WEEKDAYS, keyOf, monthCells } from '@/components/planner/calendar'
import { DayAgenda, dayName } from '@/components/planner/DayAgenda'
import { LoadFailed } from '@/components/planner/LoadFailed'
import { clearJump, jumpTarget } from '@/components/planner/jump'
import { KEY_DATE, useEvents, type PlannerEvent } from '@/components/planner/useEvents'
import { todayKey } from '@/lib/deeds'
import { openAdd } from '@/lib/uiEvents'
import { deedCss } from '@/lib/deedColors'
import { useHierarchyStore, type Task } from '@/stores/hierarchyStore'

const NO_TASKS: Task[] = [], NO_EVENTS: PlannerEvent[] = []

/** The month as a picture (a ring per day) or as a list of what is coming. Tap a day to see and change it. */
export default function CalendarPage() {
  const { loading, failed, fetchItems } = useItemTree()
  const items = useHierarchyStore((s) => s.items)
  const getFlatItems = useHierarchyStore((s) => s.getFlatItems)
  const today = todayKey()
  const [day, setDay] = useState(() => jumpTarget() ?? today)
  useEffect(clearJump, [])
  const [sheet, setSheet] = useState(false)
  const [view, setView] = useStoredView('inchstone-calendar-view', ['month', 'list'] as const, 'month')
  const swipe = useRef<{ x: number; y: number } | null>(null)

  const at = parseISO(day), y = at.getFullYear(), m = at.getMonth()
  const cells = monthCells(y, m)
  const { byDay: events } = useEvents(keyOf(cells[0]), keyOf(cells[cells.length - 1]))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getFlatItems reads the same tree
  const plan = useMemo(() => tasksByDay(getFlatItems()), [items])

  if (loading) return <Loader routeKey="calendar" />
  if (failed) return <LoadFailed onRetry={fetchItems} />

  const tasksOf = (k: string) => plan.get(k) ?? NO_TASKS, eventsOf = (k: string) => events.get(k) ?? NO_EVENTS
  const step = (n: number) => { const k = keyOf(addMonths(new Date(y, m, 1), n)); setDay(k.slice(0, 7) === today.slice(0, 7) ? today : k) }
  const open = (k: string) => { setDay(k); if (window.matchMedia('(max-width: 1023px)').matches) setSheet(true) }
  const inMonth = cells.filter((d) => d.getMonth() === m).map(keyOf)
  const soFar = inMonth.filter((k) => k <= today).flatMap(tasksOf)
  const done = soFar.filter((t) => t.completed).length
  const ahead = inMonth.filter((k) => k > today).flatMap(tasksOf).filter((t) => !t.isHabit).length
  const listed = inMonth.filter((k) => (k >= today || inMonth[inMonth.length - 1] < today) && (eventsOf(k).length > 0 || tasksOf(k).some((t) => !t.isHabit)))
  const actions = (
    <div className="flex gap-2">
      <Button className="flex-1" icon={Plus} onClick={() => { setSheet(false); openAdd({ kind: 'deed', day }) }}>Add</Button>
      <Button className="flex-1" variant="primary" href={`/day/${day}`}>Open day<ArrowRight className="h-4 w-4" aria-hidden /></Button>
    </div>
  )

  return (
    <Page width="wide" className="!space-y-4">
      <PageHeader title="Calendar" description="Each ring fills as that day gets done. Pick a day to see it, add to it or move things." />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 sm:order-2 sm:min-w-[320px]"><Stepper what="month" label={format(at, 'MMMM yyyy')} onPrev={() => step(-1)} onNext={() => step(1)} onNow={() => setDay(today)} atNow={day.slice(0, 7) === today.slice(0, 7)} /></div>
        <ViewTabs label="Calendar view" value={view} onChange={setView} tabs={[{ id: 'month', label: 'Month' }, { id: 'list', label: 'List' }]} />
      </div>

      {view === 'month' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="min-w-0 space-y-3">
            <Panel padded={false} className="overflow-hidden p-1.5 sm:p-0">
              <div className="grid grid-cols-7 text-center text-[12px] text-parchment/65 sm:border-b sm:border-parchment/[0.07]" aria-hidden>
                {WEEKDAYS.map((d) => <span key={d} className="py-1.5 sm:py-2.5">{d}</span>)}
              </div>
              <div key={`${y}-${m}`} className="grid grid-cols-7"
                onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
                onTouchEnd={(e) => {
                  const s = swipe.current; swipe.current = null
                  if (!s) return
                  const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y
                  if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) step(dx < 0 ? 1 : -1)
                }}>
                {cells.map((d) => {
                  const k = keyOf(d), tasks = tasksOf(k), evs = eventsOf(k), out = d.getMonth() !== m
                  const deeds = tasks.filter((t) => !t.isHabit), key = evs.find((e) => e.type === KEY_DATE), other = evs.filter((e) => e.type !== KEY_DATE)
                  const share = k > today || !tasks.length ? null : dayScoreOf(tasks) / 100
                  const lines = [...other.map((e) => ({ id: e.id, title: e.title, color: 'rgb(var(--parchment-rgb) / 0.4)', done: false })), ...deeds.map((t) => ({ id: t.id, title: t.title, color: deedCss(t.color, { completed: t.completed }), done: t.completed }))]
                  return (
                    <button key={k} type="button" onClick={() => open(k)} aria-current={k === today ? 'date' : undefined} aria-pressed={k === day}
                      aria-label={[format(d, 'EEEE d MMMM'), key?.title, tasks.length ? `${tasks.filter((t) => t.completed).length} of ${tasks.length} done` : 'nothing planned', other.length && `${other.length} event${other.length === 1 ? '' : 's'}`].filter(Boolean).join(', ')}
                      className={cx('flex min-w-0 flex-col items-center gap-1 rounded-xl py-1.5 text-left transition-colors hover:bg-parchment/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/50 sm:min-h-[104px] sm:items-stretch sm:rounded-none sm:border-b sm:border-r sm:border-parchment/[0.06] sm:p-1.5', out && 'opacity-40', k === day && 'bg-parchment/[0.09]')}>
                      <span className="flex items-center justify-center gap-1 sm:justify-between">
                        <Ring share={share} size={38} className="sm:scale-[0.82] sm:origin-top-left"><span className={cx('text-sm tabular-nums', k === today ? 'font-bold text-gold' : 'text-parchment/85')}>{d.getDate()}</span></Ring>
                        {key && <Flag className="hidden h-3.5 w-3.5 text-gold sm:block" aria-hidden />}
                      </span>
                      <span className="flex h-1.5 items-center gap-1 sm:hidden" aria-hidden>
                        {key && <span className="h-1.5 w-1.5 rounded-full bg-gold" />}
                        {lines.slice(0, 3 - (key ? 1 : 0)).map((l) => <span key={l.id} className="h-1 w-1 rounded-full bg-parchment/50" />)}
                      </span>
                      <span className="hidden space-y-0.5 sm:block" aria-hidden>
                        {key && <span className="block truncate text-[12px] font-semibold text-gold">{key.title}</span>}
                        {lines.slice(0, key ? 2 : 3).map((l) => <span key={l.id} className={cx('block truncate border-l-2 pl-1.5 text-[12px] leading-[1.45]', l.done ? 'text-parchment/65 line-through' : 'text-parchment/80')} style={{ borderLeftColor: l.color }}>{l.title}</span>)}
                        {lines.length > (key ? 2 : 3) && <span className="block pl-2 text-[12px] text-parchment/60">{lines.length - (key ? 2 : 3)} more</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </Panel>
            <p className="px-1 text-sm text-parchment/70">
              {soFar.length > 0 && <><b className="font-semibold text-parchment">{Math.round((done / soFar.length) * 100)}%</b> done so far ({done} of {soFar.length})</>}
              {soFar.length > 0 && ahead > 0 && ' · '}
              {ahead > 0 && <>{ahead} deed{ahead === 1 ? '' : 's'} ahead</>}
            </p>
          </div>

          <Panel padded={false} className="hidden lg:sticky lg:top-24 lg:block">
            <h2 className="border-b border-parchment/[0.07] px-4 py-3 text-[15px] font-semibold">{format(at, 'EEEE d MMMM')}</h2>
            <div className="max-h-[52vh] overflow-y-auto" data-lenis-prevent><DayAgenda day={day} tasks={tasksOf(day)} events={eventsOf(day)} /></div>
            <div className="border-t border-parchment/[0.07] p-3">{actions}</div>
          </Panel>
        </div>
      ) : listed.length === 0 ? (
        <EmptyState title={`Nothing listed for ${format(at, 'MMMM')}`} body="Deeds, events and key dates show here. Habits keep their own page." action={<Button variant="primary" icon={Plus} onClick={() => openAdd({ kind: 'deed', day })}>Add something</Button>} />
      ) : (
        <div className="space-y-4">
          {listed.map((k) => (
            <section key={k} aria-label={format(parseISO(k), 'EEEE d MMMM')}>
              <Link href={`/day/${k}`} className={cx('mb-1.5 flex min-h-11 items-center gap-2 px-1 text-[15px] font-semibold hover:text-gold', k === today && 'text-gold')}>{dayName(k)}<ArrowRight className="h-4 w-4 opacity-50" aria-hidden /></Link>
              <Panel padded={false}><DayAgenda day={k} tasks={tasksOf(k).filter((t) => !t.isHabit)} events={eventsOf(k)} limit={5} /></Panel>
            </section>
          ))}
        </div>
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title={dayName(day) === format(at, 'EEE d MMM') ? format(at, 'EEEE d MMMM') : `${dayName(day)}, ${format(at, 'd MMMM')}`} footer={actions}>
        <div className="-mx-5"><DayAgenda day={day} tasks={tasksOf(day)} events={eventsOf(day)} /></div>
      </Sheet>
    </Page>
  )
}
