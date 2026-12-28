'use client'

import { useMemo, useState } from 'react'
import { addDays, addMonths, format, parseISO } from 'date-fns'
import { Check, ChevronDown, Flame, Plus } from 'lucide-react'
import { Button, EmptyState, Panel, Segmented, ViewTabs, cx, inputClass, useStoredView } from '@/components/ds'
import { EChart } from '@/components/charts/EChart'
import { HeatLegend, MiniMonth, Ring, Stepper, WEEKDAYS, keyOf, monthCells } from '@/components/planner/calendar'
import { byWeekday, dayTally, mondayOf, pctOf, streakOf, strengthOf, talliesByDay, tally, type Habit, type Tally } from '@/lib/habits/stats'
import { shiftDay } from '@/lib/streaks'
import { openAdd } from '@/lib/uiEvents'
import { HabitSheet, RHYTHM } from './HabitSheet'
import { useHabits } from './useHabits'

const VIEWS = ['day', 'week', 'month', 'year', 'trends'] as const
type View = (typeof VIEWS)[number]
const LABEL: Record<View, string> = { day: 'Day', week: 'Week', month: 'Month', year: 'Year', trends: 'Trends' }

const shareOf = (t: Tally | undefined) => (t && t.total ? t.done / t.total : null)

/**
 * The habit tracker: one set of habits, five ways to look at it. The last view is remembered.
 *   Day     tick off, with the week above to step back and fix a day
 *   Week    every habit against seven days
 *   Month   a calendar of rings, one habit or all of them
 *   Year    twelve small heat calendars
 *   Trends  completion over time, best weekday, and how strong each habit is
 */
export function HabitBoard({ day }: { day?: string }) {
  const { habits, today, tick, rename, stop, remove } = useHabits()
  const [view, setView] = useStoredView<View>('inchstone-habit-view', VIEWS, 'day')
  const [picked, setPicked] = useState<{ from: string; day: string } | null>(null)
  const [only, setOnly] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const base = day ?? today
  // a day picked here lasts until the page moves to another day
  const shown = picked && picked.from === base ? picked.day : base
  const setShown = (d: string) => setPicked({ from: base, day: d })

  const one = habits.find((h) => h.title === only)
  const scope = useMemo(() => (one ? [one] : habits), [one, habits])
  const opened = habits.find((h) => h.title === open)

  if (habits.length === 0) {
    return <EmptyState title="No habits yet" body="Pick one small thing to do every day. You tick it here, and the graphs build themselves." action={<Button variant="primary" icon={Plus} onClick={() => openAdd({ kind: 'habit' })}>Add a habit</Button>} />
  }

  const filter = (
    <select value={one ? only : ''} onChange={(e) => setOnly(e.target.value)} aria-label="Which habit" className={cx(inputClass, 'truncate sm:max-w-xs')}>
      <option value="">All habits</option>
      {habits.map((h) => <option key={h.title} value={h.title}>{h.title}{h.ended ? ' (stopped)' : ''}</option>)}
    </select>
  )

  return (
    <div className="space-y-4">
      <ViewTabs label="Habit view" value={view} onChange={setView} tabs={VIEWS.map((id) => ({ id, label: LABEL[id] }))} />
      {view === 'day' && <DayView habits={habits} today={today} day={shown} onDay={setShown} onTick={tick} onOpen={setOpen} />}
      {view === 'week' && <WeekView habits={habits} today={today} day={shown} onDay={setShown} onTick={tick} onOpen={setOpen} />}
      {view === 'month' && <MonthView habits={scope} single={!!one} filter={filter} today={today} day={shown} onDay={setShown} onTick={tick} />}
      {view === 'year' && <YearView habits={scope} filter={filter} today={today} day={shown} onMonth={(d) => { setShown(d); setView('month') }} />}
      {view === 'trends' && <TrendsView habits={scope} filter={filter} today={today} onOpen={setOpen} />}
      {opened && <HabitSheet habit={opened} today={today} onTick={tick} onRename={rename} onStop={stop} onRemove={remove} onClose={() => setOpen(null)} />}
    </div>
  )
}

type Common = { habits: Habit[]; today: string }
type Pick = { day: string; onDay: (d: string) => void }
type Act = { onTick: (h: Habit, day: string) => void; onOpen: (title: string) => void }

export function StreakTag({ n }: { n: number }) {
  if (n < 2) return null
  return <span className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold tabular-nums text-parchment/75" title={`${n} in a row`}><Flame className="h-3.5 w-3.5 text-gold" aria-hidden />{n}<span className="sr-only"> in a row</span></span>
}

/** The tick itself: 28px drawn, a full 48px row tall to the finger. */
export function TickBox({ done, disabled, label, onClick }: { done: boolean; disabled?: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={label} disabled={disabled} onClick={onClick} data-tick data-done={done ? 1 : 0}
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-40">
      <span className={cx('flex h-7 w-7 items-center justify-center rounded-lg border-2 transition-colors', done ? 'border-gold bg-gold text-ink' : 'border-parchment/30')}>
        {done && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
      </span>
    </button>
  )
}

function DayView({ habits, today, day, onDay, onTick, onOpen }: Common & Pick & Act) {
  const [rest, setRest] = useState(false)
  const due = habits.filter((h) => h.marks.has(day))
  const off = habits.filter((h) => !h.marks.has(day) && !h.ended)
  const t = dayTally(habits, day)
  const monday = mondayOf(day)
  const left = t.total - t.done
  return (
    <div className="space-y-3">
      <Panel className="!p-3 sm:!p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <Ring share={shareOf(t)} size={52} stroke={5}><span className="text-sm font-bold tabular-nums">{pctOf(t)}<span className="text-[12px]">%</span></span></Ring>
          <div className="min-w-0">
            <p className="text-base font-semibold">{day === today ? 'Today' : format(parseISO(day), 'EEEE d MMMM')}</p>
            <p className="text-sm text-parchment/65">{t.total === 0 ? 'Nothing due' : left === 0 ? 'All done' : `${t.done} of ${t.total} done`}</p>
          </div>
          {day !== today && <button type="button" onClick={() => onDay(today)} className="ml-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-gold">Today</button>}
        </div>
        <div className="grid grid-cols-7">
          {WEEKDAYS.map((name, i) => {
            const k = shiftDay(monday, i), dt = dayTally(habits, k)
            return (
              <button key={k} type="button" onClick={() => onDay(k)} aria-current={k === day ? 'date' : undefined} aria-label={`${format(parseISO(k), 'EEEE d MMMM')}, ${dt.done} of ${dt.total} done`}
                className={cx('flex flex-col items-center gap-1 rounded-xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50', k === day && 'bg-parchment/[0.07]')}>
                <span className="text-[12px] text-parchment/65">{name[0]}</span>
                <Ring share={k > today ? null : shareOf(dt)} size={36}><span className={cx('text-sm tabular-nums', k === today ? 'font-bold text-gold' : k > today ? 'text-parchment/55' : 'font-medium')}>{parseISO(k).getDate()}</span></Ring>
              </button>
            )
          })}
        </div>
      </Panel>

      {due.length > 0 && (
        <Panel padded={false}>
          <ul className="divide-y divide-parchment/[0.06]">
            {due.map((h) => {
              const done = h.marks.get(day)!.done
              return (
                <li key={h.title} className="flex items-center pl-1 pr-3">
                  <TickBox done={done} disabled={day > today} label={h.title} onClick={() => onTick(h, day)} />
                  <button type="button" onClick={() => onOpen(h.title)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
                    <span className={cx('line-clamp-2 min-w-0 flex-1 break-words text-[15px] leading-snug', done ? 'text-parchment/60' : 'text-parchment')}>{h.title}</span>
                    <StreakTag n={streakOf(h, today)} />
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}
      {off.length > 0 && (
        <div>
          <button type="button" onClick={() => setRest((v) => !v)} aria-expanded={rest} className="flex min-h-11 w-full items-center gap-2 px-1 text-sm text-parchment/65">
            <ChevronDown className={cx('h-4 w-4 transition-transform', rest && 'rotate-180')} aria-hidden /> {off.length} not due {day === today ? 'today' : 'this day'}
          </button>
          {rest && (
            <ul className="space-y-1">
              {off.map((h) => {
                const next = h.days.find((d) => d > day)
                return (
                  <li key={h.title}><button type="button" onClick={() => onOpen(h.title)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-parchment/75 hover:bg-parchment/[0.04]">
                    <span className="min-w-0 flex-1 truncate">{h.title}</span>
                    <span className="shrink-0 text-[13px] text-parchment/60">{next ? format(parseISO(next), 'EEE d MMM') : RHYTHM[h.pattern]}</span>
                  </button></li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function WeekView({ habits, today, day, onDay, onTick, onOpen }: Common & Pick & Act) {
  const monday = mondayOf(day)
  const days = WEEKDAYS.map((_, i) => shiftDay(monday, i))
  const rows = habits.filter((h) => days.some((d) => h.marks.has(d)))
  const t = tally(habits, days[0], days[6], today)
  return (
    <div className="space-y-3">
      <Stepper what="week" label={`${format(parseISO(days[0]), 'd MMM')} – ${format(parseISO(days[6]), 'd MMM')}`} onPrev={() => onDay(shiftDay(day, -7))} onNext={() => onDay(shiftDay(day, 7))} onNow={() => onDay(today)} atNow={monday === mondayOf(today)} nowLabel="This week" />
      {t.total > 0 && <p className="px-1 text-sm text-parchment/70"><b className="font-semibold text-parchment">{pctOf(t)}%</b> so far: {t.done} of {t.total} ticks</p>}
      {rows.length === 0 ? <EmptyState title="Nothing due this week" /> : (
        <Panel padded={false}>
          <div className="sticky top-0 z-[1] grid grid-cols-7 rounded-t-xl border-b border-parchment/[0.07] bg-surface-solid px-2 text-center md:pl-[calc(38%+0.5rem)]" aria-hidden>
            {days.map((d, i) => <span key={d} className={cx('py-2 text-[12px]', d === today ? 'font-bold text-gold' : 'text-parchment/65')}>{WEEKDAYS[i][0]} {parseISO(d).getDate()}</span>)}
          </div>
          <ul className="divide-y divide-parchment/[0.06]">
            {rows.map((h) => (
              <li key={h.title} className="px-2 pb-1 pt-1.5 md:flex md:items-center md:py-0.5">
                <button type="button" onClick={() => onOpen(h.title)} className="flex min-h-8 w-full items-center gap-2 px-1.5 text-left md:min-h-11 md:w-[38%] md:shrink-0">
                  <span className="min-w-0 flex-1 truncate text-sm">{h.title}</span><StreakTag n={streakOf(h, today)} />
                </button>
                <div className="grid flex-1 grid-cols-7">
                  {days.map((d) => {
                    const m = h.marks.get(d)
                    if (!m) return <span key={d} className="flex h-11 items-center justify-center text-parchment/65" aria-hidden>·</span>
                    return (
                      <button key={d} type="button" role="checkbox" aria-checked={m.done} disabled={d > today} onClick={() => onTick(h, d)} aria-label={`${h.title}, ${format(parseISO(d), 'EEEE')}`}
                        className="flex h-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
                        <span className={cx('flex h-8 w-8 items-center justify-center rounded-lg transition-colors', m.done ? 'bg-gold text-ink' : d > today ? 'border border-dashed border-parchment/15' : d === today ? 'border-2 border-gold/60' : 'bg-parchment/[0.08]')}>
                          {m.done && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}

function MonthView({ habits, single, filter, today, day, onDay, onTick }: Common & Pick & { single: boolean; filter: React.ReactNode; onTick: Act['onTick'] }) {
  const at = parseISO(day), y = at.getFullYear(), m = at.getMonth()
  const map = useMemo(() => talliesByDay(habits), [habits])
  const first = keyOf(new Date(y, m, 1)), last = keyOf(new Date(y, m + 1, 0))
  const t = tally(habits, first, last, today)
  const full = [...map].filter(([k, v]) => k >= first && k <= last && k <= today && v.total > 0 && v.done === v.total).length
  const step = (n: number) => { const d = addMonths(new Date(y, m, 1), n); const k = keyOf(d); onDay(k.slice(0, 7) === today.slice(0, 7) ? today : k) }
  const list = habits.filter((h) => h.marks.has(day))
  return (
    <div className="space-y-3">
      {filter}
      <Stepper what="month" label={format(at, 'MMMM yyyy')} onPrev={() => step(-1)} onNext={() => step(1)} onNow={() => onDay(today)} atNow={day.slice(0, 7) === today.slice(0, 7)} />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <Panel className="!p-3 sm:!p-4">
          <div className="grid grid-cols-7 text-center text-[12px] text-parchment/65" aria-hidden>{WEEKDAYS.map((d) => <span key={d} className="pb-1">{d}</span>)}</div>
          <div className="grid grid-cols-7">
            {monthCells(y, m).map((d) => {
              const k = keyOf(d)
              if (d.getMonth() !== m) return <span key={k} />
              const v = map.get(k), share = k > today ? null : shareOf(v)
              return (
                <button key={k} type="button" onClick={() => onDay(k)} aria-current={k === day ? 'date' : undefined} aria-label={`${format(d, 'EEEE d MMMM')}${v ? `, ${v.done} of ${v.total} done` : ', nothing due'}`}
                  className={cx('flex h-[52px] items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50', k === day && 'bg-parchment/[0.09]')}>
                  <Ring share={single ? null : share} size={40} className={cx('rounded-full', single && share === 1 && 'bg-gold text-ink', single && share === 0 && 'border border-parchment/20')}>
                    <span className={cx('text-sm tabular-nums', k === today && 'font-bold', k === today && !(single && share === 1) && 'text-gold', k > today && 'text-parchment/65')}>{d.getDate()}</span>
                  </Ring>
                </button>
              )
            })}
          </div>
          <p className="mt-3 border-t border-parchment/[0.07] pt-3 text-sm text-parchment/70">
            {t.total === 0 ? 'Nothing to count yet this month.' : <><b className="font-semibold text-parchment">{pctOf(t)}%</b> done · <b className="font-semibold text-parchment">{full}</b> {full === 1 ? 'day' : 'days'} with everything ticked</>}
          </p>
        </Panel>
        <Panel padded={false}>
          <p className="border-b border-parchment/[0.07] px-4 py-3 text-sm font-semibold">{format(at, 'EEEE d MMMM')}</p>
          {list.length === 0 ? <p className="px-4 py-5 text-sm text-parchment/65">Nothing due this day.</p> : (
            <ul className="divide-y divide-parchment/[0.06]">
              {list.map((h) => (
                <li key={h.title} className="flex min-h-14 items-center pl-1 pr-4">
                  <TickBox done={h.marks.get(day)!.done} disabled={day > today} label={h.title} onClick={() => onTick(h, day)} />
                  <span className="my-2 line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug">{h.title}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

function YearView({ habits, filter, today, day, onMonth }: Common & { filter: React.ReactNode; day: string; onMonth: (d: string) => void }) {
  const [year, setYear] = useState(() => parseISO(day).getFullYear())
  const map = useMemo(() => talliesByDay(habits), [habits])
  const t = tally(habits, `${year}-01-01`, `${year}-12-31`, today)
  const thisYear = parseISO(today).getFullYear()
  return (
    <div className="space-y-3">
      {filter}
      <Stepper what="year" label={year} onPrev={() => setYear((v) => v - 1)} onNext={() => setYear((v) => v + 1)} onNow={() => setYear(thisYear)} atNow={year === thisYear} nowLabel="This year" />
      <div className="grid grid-cols-3 gap-2 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }, (_, m) => {
          const from = keyOf(new Date(year, m, 1)), mt = tally(habits, from, keyOf(new Date(year, m + 1, 0)), today)
          return <MiniMonth key={m} year={year} month={m} today={today} cell={(k) => shareOf(map.get(k))} summary={mt.total ? `${pctOf(mt)}% done` : 'nothing yet'} onOpen={() => onMonth(from.slice(0, 7) === today.slice(0, 7) ? today : from)} />
        })}
      </div>
      <HeatLegend><span>{t.total ? <><b className="font-semibold text-parchment">{pctOf(t)}%</b> of {t.total} ticks this year</> : 'Tap a month to open it'}</span></HeatLegend>
    </div>
  )
}

const RANGES = { days: '30 days', weeks: '12 weeks', months: '12 months' } as const
type Range = keyof typeof RANGES

function buckets(range: Range, today: string): { from: string; to: string; label: string; long: string }[] {
  const now = parseISO(today)
  if (range === 'days') return Array.from({ length: 30 }, (_, i) => { const k = shiftDay(today, i - 29), d = parseISO(k); return { from: k, to: k, label: format(d, 'd MMM'), long: format(d, 'EEEE d MMMM') } })
  if (range === 'weeks') return Array.from({ length: 12 }, (_, i) => { const from = shiftDay(mondayOf(today), (i - 11) * 7), d = parseISO(from); return { from, to: shiftDay(from, 6), label: format(d, 'd MMM'), long: `Week of ${format(d, 'd MMMM')}` } })
  return Array.from({ length: 12 }, (_, i) => { const d = addMonths(new Date(now.getFullYear(), now.getMonth(), 1), i - 11); return { from: keyOf(d), to: keyOf(addDays(addMonths(d, 1), -1)), label: format(d, 'MMM'), long: format(d, 'MMMM yyyy') } })
}

function TrendsView({ habits, filter, today, onOpen }: Common & { filter: React.ReactNode; onOpen: (t: string) => void }) {
  const [range, setRange] = useStoredView<Range>('inchstone-habit-range', ['days', 'weeks', 'months'], 'weeks')
  const cols = useMemo(() => buckets(range, today).map((b) => ({ ...b, t: tally(habits, b.from, b.to, today) })), [habits, range, today])
  const all = tally(habits, cols[0].from, today, today)
  const week = byWeekday(habits, cols[0].from, today)
  const best = week.reduce((b, t, i) => (t.total && (b < 0 || pctOf(t) > pctOf(week[b])) ? i : b), -1)
  const ranked = useMemo(() => habits.filter((h) => !h.ended).map((h) => ({ h, s: strengthOf(h, today) })).sort((a, b) => b.s - a.s || a.h.title.localeCompare(b.h.title)), [habits, today])
  const label = `Habits done, ${RANGES[range]}`
  return (
    <div className="space-y-3">
      {filter}
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <Panel>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
            <h3 className="text-sm font-semibold">How much gets done</h3>
            <Segmented ariaLabel="Period" value={range} onChange={setRange} options={(Object.keys(RANGES) as Range[]).map((v) => ({ value: v, label: RANGES[v] }))} />
          </div>
          {all.total === 0 ? <p className="py-8 text-center text-sm text-parchment/65">The graph starts with your first full day.</p> : (
            <>
              <p className="text-3xl font-bold tabular-nums tracking-tight">{pctOf(all)}%</p>
              <p className="text-sm text-parchment/65">{all.done} of {all.total} ticks</p>
              <EChart height={190} label={`${label}: ${pctOf(all)}% overall`} dataKey={`${range}|${cols.map((c) => `${c.t.done}/${c.t.total}`).join()}`}
                build={(c) => ({
                  grid: { left: 0, right: 0, top: 14, bottom: 22, containLabel: false },
                  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: c.faint } }, backgroundColor: c.surface.includes('128') ? undefined : c.surface, borderColor: c.line, textStyle: { color: c.text, fontSize: 13 }, confine: true,
                    formatter: (p: unknown) => { const b = cols[(p as { dataIndex: number }[])[0].dataIndex]; return `${b.long}<br/><b>${b.t.total ? `${pctOf(b.t)}%` : b.to >= today ? 'Still going' : 'Nothing due'}</b>${b.t.total ? ` · ${b.t.done} of ${b.t.total}` : ''}` } },
                  xAxis: { type: 'category', data: cols.map((b) => b.label), axisTick: { show: false }, axisLine: { lineStyle: { color: c.line } }, axisLabel: { color: c.muted, fontSize: 12, hideOverlap: true } },
                  yAxis: { type: 'value', min: 0, max: 100, interval: 50, axisLabel: { show: false }, splitLine: { lineStyle: { color: c.line } } },
                  series: [{ type: 'bar', barMaxWidth: 22, barCategoryGap: '24%', data: cols.map((b) => (b.t.total ? pctOf(b.t) : null)), itemStyle: { color: c.accent, borderRadius: [4, 4, 0, 0] } }],
                })} />
              <details className="mt-2 text-sm text-parchment/70">
                <summary className="flex min-h-11 cursor-pointer items-center">Show as a table</summary>
                <table className="w-full tabular-nums"><tbody>{cols.filter((b) => b.t.total).map((b) => <tr key={b.from} className="border-t border-parchment/[0.06]"><th scope="row" className="py-1.5 text-left font-normal">{b.long}</th><td className="text-right">{b.t.done}/{b.t.total}</td><td className="w-14 text-right font-semibold text-parchment">{pctOf(b.t)}%</td></tr>)}</tbody></table>
              </details>
            </>
          )}
        </Panel>

        <div className="space-y-3">
          {all.total > 0 && (
            <Panel>
              <h3 className="text-sm font-semibold">By weekday</h3>
              <p className="mb-3 text-sm text-parchment/65">{best >= 0 && pctOf(week[best]) > 0 ? `${['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][best]} go best.` : 'No ticks in this period yet.'}</p>
              <div className="grid grid-cols-7 gap-2">
                {week.map((t, i) => (
                  <div key={i} className="text-center" title={`${t.done} of ${t.total}`}>
                    <div className="flex h-20 items-end rounded-md bg-parchment/[0.05]"><div className={cx('w-full rounded-md', i === best ? 'bg-gold' : 'bg-gold/50')} style={{ height: `${pctOf(t)}%` }} /></div>
                    <p className="mt-1 text-[12px] text-parchment/65">{WEEKDAYS[i][0]}</p>
                    <p className="text-[12px] font-semibold tabular-nums">{t.total ? pctOf(t) : '–'}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
      <Panel padded={false}>
        <div className="border-b border-parchment/[0.07] px-4 py-3">
          <h3 className="text-sm font-semibold">Habit strength</h3>
          <p className="text-[13px] text-parchment/65">Grows with each day done. A miss is a dip, not a reset.</p>
        </div>
        <ul className="divide-y divide-parchment/[0.06] md:grid md:grid-cols-2 md:divide-y-0">
          {ranked.map(({ h, s }) => (
            <li key={h.title}><button type="button" onClick={() => onOpen(h.title)} className="block min-h-14 w-full px-4 py-2.5 text-left hover:bg-parchment/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/50">
              <span className="flex items-center gap-3"><span className="min-w-0 flex-1 truncate text-sm">{h.title}</span><StreakTag n={streakOf(h, today)} /><span className="w-10 text-right text-sm font-semibold tabular-nums">{s}%</span></span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-parchment/[0.08]"><span className="block h-full rounded-full bg-gold" style={{ width: `${s}%` }} /></span>
            </button></li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
