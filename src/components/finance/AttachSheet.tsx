'use client'

import { useEffect, useState } from 'react'
import { inputClass } from '@/components/ds'
import { EditEntrySheet, type EditableEntry } from './EditEntrySheet'
import { FinanceSheet } from './FinanceSheet'
import { api, naira } from './money'
import { collapseSplits, sourcesOf } from './splits'
import { Notice } from './ui'

/** Pick an expense you already recorded and pay for it, or part of it, from this purse. */
export function AttachSheet({ purse, onClose, onSaved }: { purse: string; onClose: () => void; onSaved: () => void }) {
  const [entries, setEntries] = useState<EditableEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [find, setFind] = useState('')
  const [picked, setPicked] = useState<EditableEntry | null>(null)

  useEffect(() => {
    let live = true
    void api('GET', '/api/financial?type=expense&limit=300').then((r) => {
      if (!live) return
      if (r.ok) setEntries(collapseSplits((r.data?.entries as EditableEntry[]) ?? [])); else setError(r.error ?? 'Could not load your expenses.')
    })
    return () => { live = false }
  }, [])

  if (picked) return <EditEntrySheet key={picked.id} entry={picked} attachTo={purse} onClose={() => setPicked(null)} onSaved={onSaved} />

  const q = find.trim().toLowerCase()
  const rows = (entries ?? [])
    .filter((e) => { const s = sourcesOf(e); return !(s.length === 1 && s[0].purse === purse) }) // already paid wholly from here
    .filter((e) => !q || `${e.category} ${e.description ?? ''} ${e.amount}`.toLowerCase().includes(q))

  return (
    <FinanceSheet open onClose={onClose} title={`Attach a transaction to ${purse}`}>
      <div className="space-y-3">
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find by category, note or amount" aria-label="Find an expense" className={inputClass} />
        {error && <Notice tone="error">{error}</Notice>}
        {!entries && !error && <p className="text-caption text-parchment/65">Loading your expenses…</p>}
        {entries && rows.length === 0 && <p className="text-caption text-parchment/65">{q ? 'No expense matches that.' : `There are no expenses to attach. Anything already paid wholly from ${purse} is left out.`}</p>}
        <ul className="divide-y divide-gold/10">
          {rows.slice(0, 60).map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setPicked(e)} className="flex min-h-11 w-full items-center gap-3 py-3 text-left transition-colors hover:bg-gold/[0.05]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-parchment">{e.category}{e.description ? ` · ${e.description}` : ''}</span>
                  <span className="block truncate text-caption text-parchment/65">{new Date(e.entryDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · from {sourcesOf(e).map((s) => s.purse).join(' + ')}</span>
                </span>
                <span className="shrink-0 font-mono text-sm tabular-nums text-parchment">{naira(e.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
        {rows.length > 60 && <p className="text-caption text-parchment/65">Showing the latest 60. Search to find an older one.</p>}
      </div>
    </FinanceSheet>
  )
}
