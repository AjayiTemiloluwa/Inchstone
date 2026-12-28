'use client'

import { useState } from 'react'
import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { Flag, Plus, X } from 'lucide-react'
import { Button, Field, IconButton, Panel, Sheet, inputClass } from '@/components/ds'
import { dayKey, todayKey, useDeeds } from '@/lib/deeds'
import { KEY_DATE, type PlannerEvent } from './useEvents'

export const keyDatesOf = (events: PlannerEvent[]) => events.filter((e) => e.type === KEY_DATE).map((e) => ({ id: e.id, title: e.title, day: dayKey(new Date(e.startTime)) })).sort((a, b) => a.day.localeCompare(b.day))
export type KeyDate = ReturnType<typeof keyDatesOf>[number]

export const countdown = (day: string) => {
  const n = differenceInCalendarDays(parseISO(day), parseISO(todayKey()))
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 ? `${n} days` : n === -1 ? 'Yesterday' : `${-n} days ago`
}

/** Birthdays, deadlines, trips: the few dates a year is planned around, each with its countdown. */
export function KeyDates({ dates, year, onRemove }: { dates: KeyDate[]; year: number; onRemove: (id: string) => Promise<boolean> }) {
  const { addEvent } = useDeeds()
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [day, setDay] = useState('')
  const [saving, setSaving] = useState(false)
  const [gone, setGone] = useState<Set<string>>(new Set())
  const today = todayKey()
  const live = dates.filter((d) => !gone.has(d.id))
  const list = [...live.filter((d) => d.day >= today), ...live.filter((d) => d.day < today).reverse()]

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !day || saving) return
    setSaving(true)
    const ok = await addEvent({ title, day, start: '00:00', end: '23:59', type: KEY_DATE })
    setSaving(false)
    if (ok) { setTitle(''); setDay(''); setAdding(false) }
  }
  const remove = async (id: string) => {
    setGone((g) => new Set(g).add(id))
    if (!(await onRemove(id))) setGone((g) => { const n = new Set(g); n.delete(id); return n })
  }

  return (
    <Panel padded={false}>
      <div className="flex items-center justify-between gap-3 border-b border-parchment/[0.07] py-1.5 pl-4 pr-2">
        <h3 className="text-[15px] font-semibold">Key dates</h3>
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => { setDay(''); setAdding(true) }}>Add date</Button>
      </div>
      {list.length === 0 ? <p className="px-4 py-5 text-sm text-parchment/65">Exams, birthdays, trips, deadlines. Add one and count down to it.</p> : (
        <ul className="divide-y divide-parchment/[0.06]">
          {list.map((d) => (
            <li key={d.id} className="flex min-h-14 items-center gap-3 pl-4 pr-1">
              <Flag className={d.day < today ? 'h-4 w-4 shrink-0 text-parchment/65' : 'h-4 w-4 shrink-0 text-gold'} aria-hidden />
              <span className="min-w-0 flex-1 py-2"><span className="line-clamp-2 text-[15px] leading-snug">{d.title}</span><span className="block text-[13px] text-parchment/65">{format(parseISO(d.day), 'EEEE d MMMM')}</span></span>
              <span className={d.day < today ? 'shrink-0 text-[13px] text-parchment/60' : 'shrink-0 text-sm font-semibold tabular-nums text-gold'}>{countdown(d.day)}</span>
              <IconButton icon={X} label={`Remove ${d.title}`} onClick={() => { void remove(d.id) }} />
            </li>
          ))}
        </ul>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a key date">
        <form onSubmit={save} className="space-y-4">
          <Field label="What is it?"><input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mum's birthday" maxLength={120} className={inputClass} /></Field>
          <Field label="Date"><input type="date" value={day} min={`${year}-01-01`} max={`${year}-12-31`} onChange={(e) => setDay(e.target.value)} className={inputClass} /></Field>
          <Button type="submit" variant="primary" className="w-full" disabled={!title.trim() || !day || saving}>{saving ? 'Saving…' : 'Add date'}</Button>
        </form>
      </Sheet>
    </Panel>
  )
}
