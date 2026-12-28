'use client'

import { useState } from 'react'
import Link from 'next/link'
import { EmptyState, Panel, cx } from '@/components/ds'
import type { Item } from '@/stores/hierarchyStore'

const FIRST = 8
const SLACK = 10 // within ten points of the calendar counts as on pace

/** Each yearly goal against the calendar: the line marks where today falls. Furthest behind first. */
export function YearPace({ goals, completionMap, gone, nameOf }: { goals: Item[]; completionMap: Record<string, number>; gone: number; nameOf: (id: string | null) => string }) {
  const [all, setAll] = useState(false)
  const started = gone > 0 && gone < 100
  const rows = goals.map((g) => ({ g, pct: Math.min(100, Math.round(completionMap[g.id] || 0)) })).sort((a, b) => a.pct - b.pct || a.g.title.localeCompare(b.g.title))
  if (!rows.length) return <EmptyState title="No goals for this year yet" body="Open a category below and add the first one." />
  const behind = rows.filter((r) => r.pct < gone - SLACK && r.pct < 100).length
  return (
    <Panel padded={false}>
      <p className="border-b border-parchment/[0.07] px-4 py-3 text-sm text-parchment/70">{started ? behind ? <><b className="font-semibold text-parchment">{behind} of {rows.length}</b> behind the calendar. The line is today.</> : 'Every goal is on pace. The line is today.' : `${rows.filter((r) => r.pct >= 100).length} of ${rows.length} finished`}</p>
      <ul className="divide-y divide-parchment/[0.06]">
        {(all ? rows : rows.slice(0, FIRST)).map(({ g, pct }) => {
          const word = pct >= 100 ? 'Done' : !started ? '' : pct < gone - SLACK ? 'Behind' : pct > gone + SLACK ? 'Ahead' : 'On pace'
          return (
            <li key={g.id}><Link href={`/goal/${g.id}`} className="block px-4 py-3 hover:bg-parchment/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/50">
              <span className="flex items-baseline justify-between gap-3"><span className="min-w-0"><span className="line-clamp-2 text-[15px] leading-snug">{g.title}</span><span className="block truncate text-[13px] text-parchment/65">{nameOf(g.parentId)}</span></span><span className="shrink-0 text-right"><b className="block text-[15px] font-semibold tabular-nums">{pct}%</b>{word && <span className={cx('text-[13px]', word === 'Behind' ? 'text-parchment/80 font-medium' : word === 'On pace' ? 'text-parchment/65' : 'text-good')}>{word}</span>}</span></span>
              <span className="relative mt-2 block h-2 rounded-full bg-parchment/10" aria-hidden>
                <span className="block h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                {started && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-parchment/80" style={{ left: `${gone}%` }} />}
              </span>
            </Link></li>
          )
        })}
      </ul>
      {rows.length > FIRST && <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="min-h-12 w-full border-t border-parchment/[0.07] text-sm font-semibold text-gold hover:bg-parchment/[0.03]">{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </Panel>
  )
}
