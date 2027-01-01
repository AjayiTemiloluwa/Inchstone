'use client'

import { useId } from 'react'
import { cx } from '@/components/ds'
import { labelClass } from './ui'
import { naira } from './money'
import type { PurseBalance } from './usePurses'

/** Choose ONE place for money to go, with what each already holds. */
export function PursePicker({ label, purses, value, onChange }: { label: string; purses: PurseBalance[]; value: string; onChange: (name: string) => void }) {
  const name = useId()
  const list = purses.some((p) => p.name === value) ? purses : [{ name: value, balance: 0 }, ...purses]
  return (
    <fieldset>
      <legend className={cx(labelClass, 'mb-1.5')}>{label}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((p) => (
          <label key={p.name} className={cx('cursor-pointer rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-gold/60', p.name === value ? 'border-gold bg-gold/[0.08]' : 'border-gold/15 hover:border-gold/40')}>
            <input type="radio" name={name} value={p.name} checked={p.name === value} onChange={() => onChange(p.name)} className="sr-only" />
            <span className="block truncate text-sm text-parchment">{p.name}</span>
            <span className="block truncate text-caption tabular-nums text-parchment/65">{naira(p.balance)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
