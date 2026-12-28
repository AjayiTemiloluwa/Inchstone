'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { format, getDaysInMonth } from 'date-fns'
import { Panel, ViewTabs, cx, useStoredView } from '@/components/ds'
import { dayScoreOf } from '@/components/day/dayTasks'
import { HeatLegend, MiniMonth, heatClass, keyOf } from '@/components/planner/calendar'
import { KeyDates, type KeyDate } from '@/components/planner/KeyDates'
import { jumpTo } from '@/components/planner/jump'
import { todayKey } from '@/lib/deeds'
import type { Task } from '@/stores/hierarchyStore'

/** The whole year on one screen: twelve little calendars, or one line per month. Tap a month to open it. */
export function YearDates({ year, plan, dates, onRemove }: { year: number; plan: Map<string, Task[]>; dates: KeyDate[]; onRemove: (id: string) => Promise<boolean> }) {
  const router = useRouter()
  const [look, setLook] = useStoredView('inchstone-year-look', ['months', 'lines'] as const, 'months')
  const today = todayKey()
  const share = useMemo(() => { const m = new Map<string, number>(); for (const [k, t] of plan) if (k <= today && t.length) m.set(k, dayScoreOf(t) / 100); return m }, [plan, today])
  const dots = useMemo(() => new Set(dates.map((d) => d.day)), [dates])
  const open = (m: number) => { const k = keyOf(new Date(year, m, 1)); jumpTo(k.slice(0, 7) === today.slice(0, 7) ? today : k); router.push('/calendar') }
  const summary = (m: number) => { const n = dates.filter((d) => d.day.startsWith(keyOf(new Date(year, m, 1)).slice(0, 7))).length; return n ? `${n} key date${n === 1 ? '' : 's'}` : 'open month' }
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="min-w-0 space-y-3">
        <ViewTabs label="Year layout" value={look} onChange={setLook} tabs={[{ id: 'months', label: 'Months' }, { id: 'lines', label: 'Lines' }]} />
        {look === 'months' ? (
          <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
            {Array.from({ length: 12 }, (_, m) => <MiniMonth key={m} year={year} month={m} today={today} cell={(k) => share.get(k) ?? null} summary={summary(m)} onOpen={() => open(m)} dots={dots} />)}
          </div>
        ) : (
          <Panel className="!p-2 sm:!p-4">
            {Array.from({ length: 12 }, (_, m) => {
              const first = new Date(year, m, 1), n = getDaysInMonth(first)
              return (
                <button key={m} type="button" onClick={() => open(m)} aria-label={`${format(first, 'MMMM yyyy')}: ${summary(m)}`} className="flex min-h-9 w-full items-center gap-2 rounded-lg px-1 hover:bg-parchment/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
                  <span className="w-8 shrink-0 text-left text-[13px] text-parchment/75">{format(first, 'MMM')}</span>
                  <span className="grid min-w-0 flex-1 gap-[2px]" style={{ gridTemplateColumns: 'repeat(31, minmax(0, 1fr))' }} aria-hidden>
                    {Array.from({ length: 31 }, (_, i) => {
                      if (i >= n) return <span key={i} />
                      const k = keyOf(new Date(year, m, i + 1)), v = share.get(k)
                      return <span key={i} className={cx('relative h-5 rounded-[2px]', v === undefined ? 'bg-parchment/[0.04]' : heatClass(v), k === today && 'ring-1 ring-parchment')}>{dots.has(k) && <span className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-parchment ring-1 ring-ink" />}</span>
                    })}
                  </span>
                </button>
              )
            })}
          </Panel>
        )}
        <HeatLegend>{dates.length > 0 && <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-parchment" aria-hidden />Key date</span>}</HeatLegend>
      </div>
      <KeyDates dates={dates} year={year} onRemove={onRemove} />
    </div>
  )
}
