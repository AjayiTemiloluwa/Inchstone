'use client'

import { Plus, X } from 'lucide-react'
import { Button, IconButton, cx, inputClass } from '@/components/ds'
import { labelClass } from './ui'
import { naira } from './money'
import { leftToPlace, rowAmount, type PaidRow } from './splits'
import type { PurseBalance } from './usePurses'

interface Props {
  purses: PurseBalance[]
  /** The expense's full amount, as typed. */
  total: string
  rows: PaidRow[]
  onChange: (rows: PaidRow[]) => void
  /** What this same expense already took from each purse: it is free again while the expense is being edited. */
  held?: Record<string, number>
}

/** Which purse, or purses, an expense was paid from, and how much came out of each. */
export function PaidFrom({ purses, total, rows, onChange, held = {} }: Props) {
  const split = rows.length > 1
  const left = leftToPlace(rows, total)
  const available = (name: string) => (purses.find((p) => p.name === name)?.balance ?? 0) + (held[name] ?? 0)
  const unused = purses.filter((p) => !rows.some((r) => r.purse === p.name))
  const set = (i: number, patch: Partial<PaidRow>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const plain = (n: number) => String(Math.round(n * 100) / 100)

  const add = () => {
    // Leaving single-purse mode: the first purse keeps the whole amount until you say otherwise.
    const first = split ? rows : [{ ...rows[0], amount: rows[0].amount || total }]
    onChange([...first, { purse: unused[0].name, amount: left > 0 && split ? plain(left) : '' }])
  }
  const remove = (i: number) => {
    const next = rows.filter((_, k) => k !== i)
    onChange(next.length === 1 ? [{ ...next[0], amount: '' }] : next)
  }

  return (
    <fieldset className="space-y-3">
      <legend className={labelClass}>Paid from</legend>
      <ul className="space-y-3">
        {rows.map((r, i) => {
          const short = rowAmount(rows, i, total) - available(r.purse)
          const choices = purses.filter((p) => p.name === r.purse || unused.includes(p)).map((p) => p.name)
          if (r.purse && !choices.includes(r.purse)) choices.unshift(r.purse) // a purse removed since
          return (
            <li key={i} className="space-y-1">
              <div className="flex items-center gap-2">
                <select value={r.purse} onChange={(e) => set(i, { purse: e.target.value })} aria-label={split ? `Purse ${i + 1}` : 'Purse'} className={cx(inputClass, 'min-w-0 flex-1')}>
                  {choices.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                {split && (
                  <>
                    <input value={r.amount} onChange={(e) => set(i, { amount: e.target.value })} inputMode="decimal" placeholder="0.00" aria-label={`Amount from ${r.purse}`} className={cx(inputClass, '!w-28 shrink-0 text-right font-mono tabular-nums sm:!w-36')} />
                    <IconButton icon={X} label={`Remove ${r.purse}`} onClick={() => remove(i)} />
                  </>
                )}
              </div>
              <p className={cx('flex flex-wrap items-center justify-between gap-x-3 text-caption', short > 0 ? 'text-ember' : 'text-parchment/65')}>
                <span>{short > 0 ? `${r.purse} has ${naira(available(r.purse))}, which is ${naira(short)} short` : `${naira(available(r.purse))} available`}</span>
                {split && left !== 0 && rowAmount(rows, i, total) + left > 0 && (
                  <button type="button" onClick={() => set(i, { amount: plain(rowAmount(rows, i, total) + left) })} className="min-h-6 text-gold underline-offset-2 hover:underline">
                    {left > 0 ? `Add the ${naira(left)} left` : `Take off ${naira(-left)}`}
                  </button>
                )}
              </p>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {unused.length > 0 && rows.length < 10
          ? <Button type="button" variant="ghost" size="sm" icon={Plus} onClick={add}>{split ? 'Add another purse' : 'Split across purses'}</Button>
          : <span />}
        {split && (
          <p role="status" className={cx('text-caption', left === 0 ? 'text-moss' : 'text-ember')}>
            {left === 0 ? 'Every naira is covered' : left > 0 ? `${naira(left)} still to place` : `${naira(-left)} too much`}
          </p>
        )}
      </div>
    </fieldset>
  )
}
