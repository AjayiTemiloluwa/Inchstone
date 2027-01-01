'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeftRight, Pencil, Undo2 } from 'lucide-react'
import { Badge, EmptyState, IconButton, Panel, cx } from '@/components/ds'
import { useToast } from '@/components/ui/ToastProvider'
import type { PaidFrom } from '@/lib/finance/ledger'
import { EditEntrySheet } from './EditEntrySheet'
import { api, naira } from './money'
import { collapseSplits } from './splits'

interface Entry {
  id: string; type: string; amount: number; category: string; description: string | null
  purse: string; priority: string | null; entryDate: string; allocationId: string | null; groupId: string | null; sources?: PaidFrom[]
}

/** The latest movements, with Undo (a void: kept in history, out of every balance) and Edit for income and spending. */
export function RecentActivity({ refreshKey, onChanged }: { refreshKey: number; onChanged: () => void }) {
  const { showToast, confirm } = useToast()
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [editing, setEditing] = useState<Entry | null>(null)

  const load = useCallback(async () => {
    const r = await api('GET', '/api/financial?limit=40')
    if (r.ok) setEntries((r.data?.entries as Entry[]) ?? [])
  }, [])
  useEffect(() => { void load() }, [load, refreshKey])

  // A transfer is two rows; show it once (the outgoing leg). Envelope funding is managed from the envelope, so it is read-only.
  const rows = collapseSplits(entries ?? []).filter((e) => e.type !== 'transfer_in').slice(0, 12)

  const undo = async (e: Entry) => {
    if (!(await confirm(`Undo "${e.category}" (${naira(e.amount)})? It stays in your history but no longer counts.`))) return
    const r = await api('DELETE', '/api/financial', { id: e.id, reason: 'Undone by user' })
    if (!r.ok) { showToast(r.error ?? 'Could not undo that.', 'error'); return }
    showToast('Undone', 'success'); onChanged()
  }

  if (entries === null) return <Panel className="text-caption text-parchment/65">Loading activity…</Panel>
  if (rows.length === 0) return <EmptyState title="No transactions yet" body="Add your first income so every naira can be given a job." />

  return (
    <>
      <ul className="space-y-2">
        {rows.map((e) => {
          const out = e.type === 'expense' || e.type === 'transfer_out'
          const funding = !!e.allocationId
          return (
            <li key={e.id}>
              <Panel className="relative flex items-center gap-3 !py-3">
                <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/20 text-gold-dim">
                  {e.type.startsWith('transfer') ? <ArrowLeftRight className="h-4 w-4" /> : e.type === 'income' ? '↓' : '↑'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-parchment">
                    {e.type === 'income' || e.type === 'expense'
                      ? <button type="button" onClick={() => setEditing(e)} className="block max-w-full truncate text-left underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline">{e.category}</button>
                      : e.description ?? (funding ? 'Envelope funding' : 'Transfer')}
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 text-caption text-parchment/65">
                    <span>{new Date(e.entryDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                    <span>{e.sources ? e.sources.map((s) => `${s.purse} ${naira(s.amount)}`).join(' + ') : e.purse}</span>
                    {e.priority && !funding && <Badge>{e.priority}</Badge>}
                  </p>
                </div>
                <span className={cx('shrink-0 font-mono text-sm font-semibold tabular-nums', e.type === 'income' ? 'text-moss' : e.type.startsWith('transfer') ? 'text-parchment/70' : 'text-parchment')}>
                  {e.type === 'income' ? '+' : out && !e.type.startsWith('transfer') ? '-' : ''}{naira(e.amount)}
                </span>
                {!funding && (
                  <span className="relative z-10 flex shrink-0">
                    {(e.type === 'income' || e.type === 'expense') && <IconButton icon={Pencil} label={`Edit ${e.category}`} onClick={() => setEditing(e)} />}
                    <IconButton icon={Undo2} label={`Undo ${e.category}`} onClick={() => void undo(e)} />
                  </span>
                )}
              </Panel>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-center text-caption"><Link href="/transactions" className="text-gold underline-offset-2 hover:underline">All transactions, filters and reports</Link></p>
      {editing && <EditEntrySheet key={editing.id} entry={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); showToast('Saved', 'success'); onChanged() }} />}
    </>
  )
}
