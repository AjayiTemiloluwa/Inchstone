'use client'

import { useState } from 'react'
import { Button, inputClass } from '@/components/ds'
import type { PaidFrom as Source } from '@/lib/finance/ledger'
import { FinanceSheet } from './FinanceSheet'
import { PaidFrom } from './PaidFrom'
import { Notice, labelClass } from './ui'
import { api } from './money'
import { leftToPlace, sourcesOf, toSources, type PaidRow } from './splits'
import { usePurses } from './usePurses'

export interface EditableEntry {
  id: string; type: string; amount: number; category: string; description: string | null
  purse: string; entryDate: string; groupId?: string | null; sources?: Source[]
}

interface Props {
  /** With its FULL amount: pass split expenses through collapseSplits first. */
  entry: EditableEntry
  /** Opened from a purse: add that purse to the ones this expense was paid from. */
  attachTo?: string
  onClose: () => void
  onSaved: () => void
}

/** Correct an entry, and for an expense choose the purse or purses it was paid from. Mount it with a key per entry. */
export function EditEntrySheet({ entry, attachTo, onClose, onSaved }: Props) {
  const expense = entry.type === 'expense'
  const originalDay = entry.entryDate.slice(0, 10)
  const [v, setV] = useState({ amount: String(entry.amount), date: originalDay, category: entry.category, description: entry.description ?? '' })
  const [rows, setRows] = useState<PaidRow[]>(() => {
    const now = sourcesOf(entry)
    if (attachTo && !now.some((s) => s.purse === attachTo)) return [...now.map((s) => ({ purse: s.purse, amount: String(s.amount) })), { purse: attachTo, amount: '' }]
    return now.length === 1 ? [{ purse: now[0].purse, amount: '' }] : now.map((s) => ({ purse: s.purse, amount: String(s.amount) }))
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const purses = usePurses(expense)?.purses
  const held = Object.fromEntries(sourcesOf(entry).map((s) => [s.purse, s.amount]))

  const set = (k: keyof typeof v) => (ev: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: ev.target.value }))
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true); setError(null)
    const r = await api('PATCH', '/api/financial', {
      id: entry.id, amount: v.amount, category: v.category, description: v.description,
      // An untouched day keeps the entry's exact time, so a change of words alone is not recorded as a move of money.
      entryDate: v.date === originalDay ? entry.entryDate : v.date,
      ...(expense ? { sources: toSources(rows, v.amount) } : {}),
    })
    setBusy(false)
    if (!r.ok) { setError(r.error ?? 'Could not save.'); return }
    onSaved()
  }

  return (
    <FinanceSheet open onClose={onClose} title={attachTo ? `Pay from ${attachTo}` : `Edit ${entry.type}`}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-caption text-parchment/60">Changing the amount, date or purse keeps the original in your history and records the corrected entry beside it.</p>
        <label className="block"><span className={labelClass}>Amount</span><input value={v.amount} onChange={set('amount')} inputMode="decimal" className={inputClass} required /></label>
        {expense && purses && <PaidFrom purses={purses} total={v.amount} rows={rows} onChange={setRows} held={held} />}
        {expense && attachTo && rows.length > 1 && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setRows([{ purse: attachTo, amount: '' }])}>Take all of it from {attachTo}</Button>
        )}
        <label className="block"><span className={labelClass}>Date</span><input type="date" value={v.date} onChange={set('date')} className={inputClass} required /></label>
        <label className="block"><span className={labelClass}>Category</span><input value={v.category} onChange={set('category')} maxLength={60} className={inputClass} required /></label>
        <label className="block"><span className={labelClass}>Description</span><input value={v.description} onChange={set('description')} maxLength={200} className={inputClass} /></label>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy || (expense && (!purses || (rows.length > 1 && leftToPlace(rows, v.amount) !== 0)))}>{busy ? 'Saving…' : 'Save changes'}</Button>
        </div>
      </form>
    </FinanceSheet>
  )
}
