'use client'

import { useState } from 'react'
import { parseISO } from 'date-fns'
import { Plus, X } from 'lucide-react'
import { IconButton, Panel, cx, inputClass } from '@/components/ds'
import { TickBox } from '@/components/habits/HabitBoard'
import { useToast } from '@/components/ui/ToastProvider'
import { loadPlan } from '@/lib/deeds'
import { shiftDay } from '@/lib/streaks'
import { useHierarchyStore, type Item } from '@/stores/hierarchyStore'

/** "Week 3" and the like are containers the month page makes, not something a person set out to do. */
const isAuto = (i: Item) => /^week\s*\d+$/i.test(i.title.trim())
const covers = (i: Item, from: string, to: string) => !!i.startDate && !!i.endDate && i.startDate.slice(0, 10) <= to && i.endDate.slice(0, 10) >= from

/** Three or so things this week is for. Tick them here; the days carry the steps. */
export function WeekGoals({ monday }: { monday: string }) {
  const { getFlatItems, completionMap, updateItem } = useHierarchyStore()
  const { showToast } = useToast()
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const sunday = shiftDay(monday, 6)
  const flat = getFlatItems()
  const goals = flat.filter((i) => i.layer === 5 && !isAuto(i) && covers(i, monday, sunday))

  const call = async (url: string, init: RequestInit) => {
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init })
    if (!res.ok) throw new Error()
    await loadPlan()
  }
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.trim() || saving) return
    setSaving(true)
    const mid = shiftDay(monday, 3)
    const month = flat.find((i) => i.layer === 4 && covers(i, mid, mid))
    // weight 0 while it hangs under a month: a new goal must not shift scores already set there
    try { await call('/api/items', { method: 'POST', body: JSON.stringify({ layer: 5, parentId: month?.id ?? null, title: draft.trim(), weight: 0, startDate: monday, endDate: sunday }) }); setDraft('') }
    catch { showToast('Could not add that goal', 'error') } finally { setSaving(false) }
  }
  const remove = async (g: Item) => { try { await call(`/api/items/${g.id}`, { method: 'DELETE' }) } catch { showToast('Could not remove that goal', 'error') } }

  return (
    <Panel padded={false}>
      <h2 className="border-b border-parchment/[0.07] px-4 py-3 text-[15px] font-semibold">What this week is for</h2>
      <ul className="divide-y divide-parchment/[0.06]">
        {goals.map((g) => {
          const pct = Math.round(completionMap[g.id] || 0), done = pct >= 100
          const steps = !!(g.children?.length || g.tasks?.length)
          return (
            <li key={g.id} className="flex min-h-14 items-center pl-1 pr-1">
              <TickBox done={done} disabled={steps} label={steps ? `${g.title}, ${pct}% from its steps` : g.title} onClick={() => updateItem(g.id, { completed: !done, progress: done ? 0 : 100 })} />
              <span className={cx('my-2 line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug', done && 'text-parchment/60 line-through')}>{g.title}</span>
              {steps ? <span className="px-3 text-sm tabular-nums text-parchment/65">{pct}%</span> : <IconButton icon={X} label={`Remove ${g.title}`} onClick={() => { void remove(g) }} />}
            </li>
          )
        })}
      </ul>
      <form onSubmit={add} className={cx('flex gap-2 p-3', goals.length > 0 && 'border-t border-parchment/[0.07]')}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={goals.length ? 'Add another goal' : 'One thing that must happen'} aria-label={`Goal for the week of ${parseISO(monday).toDateString()}`} maxLength={160} className={cx(inputClass, 'min-w-0 flex-1')} />
        <button type="submit" disabled={!draft.trim() || saving} aria-label="Add goal" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gold text-ink disabled:opacity-40"><Plus className="h-5 w-5" aria-hidden /></button>
      </form>
    </Panel>
  )
}
