'use client'

import { cx, inputClass } from '@/components/ds'
import { labelClass } from './ui'
import { naira } from './money'
import { amounts, badAmount, leftToPlace, type PaidRow } from './splits'
import type { PurseBalance } from './usePurses'

interface Props {
  purses: PurseBalance[]
  /** The expense's full amount, as typed. */
  total: string
  rows: PaidRow[]
  onChange: (rows: PaidRow[]) => void
  /** What this same expense already took from each purse: it is free again while the expense is being edited. */
  held?: Record<string, number>
  /** Opened from this purse: show it first, ready to type in. */
  first?: string
}

const plain = (n: number) => String(Math.round(n * 100) / 100)

/** Every place your money sits with what is in it, and how much of this expense comes out of each. */
export function PaidFrom({ purses, total, rows, onChange, held = {}, first }: Props) {
  const left = leftToPlace(rows, total)
  const given = amounts(rows, total)
  const bad = badAmount(rows)
  // A purse removed since still shows on the expense it paid for.
  const gone = rows.filter((r) => !purses.some((p) => p.name === r.purse)).map((r) => ({ name: r.purse, balance: 0 }))
  const list = [...purses, ...gone].sort((a, b) => Number(b.name === first) - Number(a.name === first))

  const type = (purse: string, amount: string) => {
    if (amount.trim() === '') return onChange(rows.filter((r) => r.purse !== purse))
    onChange(rows.some((r) => r.purse === purse) ? rows.map((r) => (r.purse === purse ? { purse, amount } : r)) : [...rows, { purse, amount }])
  }

  return (
    <fieldset>
      <legend className={cx(labelClass, 'mb-1.5')}>Paid from</legend>
      <ul className="divide-y divide-gold/10 rounded-xl border border-gold/15">
        {list.map((p) => {
          const row = rows.find((r) => r.purse === p.name)
          const gives = given.find((g) => g.purse === p.name)?.amount ?? 0
          const has = p.balance + (held[p.name] ?? 0)
          const short = gives - has
          const only = gives > 0 && given.every((g) => g.purse === p.name || g.amount === 0)
          return (
            <li key={p.name} className={cx('flex items-center gap-2 px-3 py-2', gives > 0 && 'bg-gold/[0.06]')}>
              <span className="min-w-0 flex-1">
                <span className={cx('block truncate text-sm', has > 0 || row ? 'text-parchment' : 'text-parchment/60')}>{p.name}</span>
                <span className={cx('block text-caption tabular-nums', short > 0 ? 'text-ember' : 'text-parchment/65')}>
                  {short > 0 ? `has ${naira(has)}, ${naira(short)} short` : gives > 0 ? `${naira(has - gives)} left after this` : `${naira(has)} in it`}
                </span>
              </span>
              {has > 0 && !only && (
                <button
                  type="button"
                  onClick={() => onChange(left > 0 ? [...rows.filter((r) => r.purse !== p.name), { purse: p.name, amount: plain(gives + left) }] : [{ purse: p.name, amount: '' }])}
                  aria-label={left > 0 ? `Take the rest from ${p.name}` : `Take all of it from ${p.name}`}
                  className="min-h-11 shrink-0 px-2 text-caption text-gold underline-offset-2 hover:underline"
                >
                  {left > 0 ? 'Rest' : 'All'}
                </button>
              )}
              <input
                value={row ? (row.amount === '' ? (gives > 0 ? plain(gives) : '') : row.amount) : ''}
                onChange={(e) => type(p.name, e.target.value)}
                autoFocus={p.name === first}
                disabled={has <= 0 && !row}
                inputMode="decimal"
                placeholder="0.00"
                aria-label={`Amount from ${p.name}`}
                className={cx(inputClass, '!w-28 shrink-0 text-right font-mono tabular-nums disabled:opacity-40 sm:!w-36')}
              />
            </li>
          )
        })}
      </ul>
      <p role="status" className={cx('mt-1.5 text-caption', bad || left !== 0 ? 'text-ember' : 'text-parchment/65')}>
        {bad ? `Check the amount from ${bad.purse}: use numbers, with at most 2 decimals.`
          : left > 0 ? `${naira(left)} still has no purse`
          : left < 0 ? `${naira(-left)} more than the expense`
          : 'Type an amount beside any purse to share the cost.'}
      </p>
    </fieldset>
  )
}
