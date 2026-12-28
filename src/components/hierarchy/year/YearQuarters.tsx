'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Pencil } from 'lucide-react'
import { IconButton, Section, Sheet, cx } from '@/components/ds'
import { Ring } from '@/components/planner/calendar'
import type { Item } from '@/stores/hierarchyStore'
import { ItemEditDialog } from '../ItemEditDialog'

const QUARTERS = [
  { label: 'Q1', range: 'Jan – Mar' },
  { label: 'Q2', range: 'Apr – Jun' },
  { label: 'Q3', range: 'Jul – Sep' },
  { label: 'Q4', range: 'Oct – Dec' },
]

/** The year in four parts, each averaging its objectives. The current one is outlined. */
export function YearQuarters({ quarters, completionMap, year, onSaved }: { quarters: Item[]; completionMap: Record<string, number>; year: number; onSaved?: () => unknown }) {
  const [choosing, setChoosing] = useState<string | null>(null)
  const [editing, setEditing] = useState<Item | null>(null)
  const now = new Date(), current = now.getFullYear() === year ? `Q${Math.floor(now.getMonth() / 3) + 1}` : ''
  const of = (label: string) => quarters.filter((q) => q.title.includes(label))
  return (
    <Section title="Quarters" id="year-quarters">
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
        {QUARTERS.map(({ label, range }) => {
          const list = of(label), score = list.length ? list.reduce((s, q) => s + (completionMap[q.id] || 0), 0) / list.length : 0
          return (
            <li key={label} className={cx('relative rounded-xl border bg-surface-solid transition-colors', label === current ? 'border-gold/60' : 'border-gold/15', list.length > 0 && 'hover:border-gold/50')}>
              <Link href={`/year/${label}`} aria-disabled={!list.length} tabIndex={list.length ? undefined : -1} className={cx('flex flex-col gap-3 rounded-xl p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 sm:p-4', !list.length && 'pointer-events-none opacity-50')}>
                <span><span className={cx('block text-base font-bold', label === current && 'text-gold')}>{label}</span><span className="block text-[13px] text-parchment/65">{range}</span></span>
                <span className="flex items-center gap-2.5"><Ring share={score / 100} size={46} stroke={4}><span className="text-[13px] font-semibold tabular-nums">{Math.round(score)}%</span></Ring><span className="text-[13px] text-parchment/65">{list.length} goal{list.length === 1 ? '' : 's'}</span></span>
              </Link>
              {list.length > 0 && <IconButton icon={Pencil} label={`Edit ${label}`} onClick={() => (list.length === 1 ? setEditing(list[0]) : setChoosing(label))} className="absolute right-1 top-1" />}
            </li>
          )
        })}
      </ul>
      <Sheet open={!!choosing} onClose={() => setChoosing(null)} title={`Which ${choosing} goal?`}>
        <ul className="divide-y divide-parchment/[0.07]">
          {choosing && of(choosing).map((q) => <li key={q.id}><button type="button" onClick={() => { setEditing(q); setChoosing(null) }} className="flex min-h-14 w-full items-center justify-between gap-3 text-left text-[15px] hover:text-gold"><span className="min-w-0 break-words">{q.title}</span><Pencil className="h-4 w-4 shrink-0 text-parchment/60" aria-hidden /></button></li>)}
        </ul>
      </Sheet>
      {editing && <ItemEditDialog item={editing} heading={editing.title} fields={['title', 'description', 'theme', 'focusQuestion', 'anchorScripture', 'dates']} onClose={() => setEditing(null)} onSaved={onSaved} />}
    </Section>
  )
}
