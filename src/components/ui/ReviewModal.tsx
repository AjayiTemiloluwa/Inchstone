'use client'

import { useState } from 'react'
import { Button, Field, Segmented, Sheet, cx, inputClass } from '@/components/ds'

const PERIODS = [['daily', 'Day'], ['weekly', 'Week'], ['monthly', 'Month'], ['quarterly', 'Quarter'], ['yearly', 'Year']].map(([value, label]) => ({ value, label }))
const MOODS = [['1', 'Low'], ['2', 'Okay'], ['3', 'Good'], ['4', 'Great']]
const blank = { reflection: '', wins: '', misses: '', next: '' }

/** Write a review. Mood and energy stay empty until picked, so nothing is saved that was not chosen. */
export function ReviewModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [periodType, setPeriodType] = useState('daily')
  const [mood, setMood] = useState<string | null>(null)
  const [energy, setEnergy] = useState<number | null>(null)
  const [text, setText] = useState(blank)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const empty = !mood && energy === null && !Object.values(text).some((v) => v.trim())

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodType, periodStart: new Date().toISOString(), mood: mood ? Number(mood) : null, energy,
          reflection: text.reflection.trim() || null, wins: text.wins.trim() || null, misses: text.misses.trim() || null,
          tomorrowTop3: text.next.trim() ? text.next.split('\n').map((l) => l.trim()).filter(Boolean) : null,
        }),
      })
      if (!res.ok) throw new Error()
      onSaved()
      onClose()
    } catch { setError('Your review did not save. Try again.'); setSaving(false) }
  }

  const area = (key: keyof typeof blank, label: string, placeholder?: string) => (
    <Field label={label}><textarea rows={key === 'reflection' ? 4 : 2} value={text[key]} onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))} placeholder={placeholder} className={cx(inputClass, 'h-auto resize-y py-2.5')} /></Field>
  )
  return (
    <Sheet open onClose={onClose} title="New review" footer={<><Button variant="primary" className="w-full" disabled={saving || empty} onClick={() => { void save() }}>{saving ? 'Saving…' : 'Save review'}</Button>{error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}</>}>
      <div className="space-y-5">
        <div className="strip"><Segmented ariaLabel="Period" options={PERIODS} value={periodType} onChange={setPeriodType} /></div>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-parchment/70">Mood</legend>
          <div className="grid grid-cols-4 gap-2">{MOODS.map(([v, l]) => <button key={v} type="button" aria-pressed={mood === v} onClick={() => setMood(mood === v ? null : v)} className={cx('min-h-11 rounded-xl border text-sm font-medium', mood === v ? 'border-gold bg-gold text-ink' : 'border-parchment/15 text-parchment/80')}>{l}</button>)}</div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-parchment/70">Energy{energy !== null && `: ${energy} of 10`}</legend>
          <div className="grid grid-cols-5 gap-2">{[2, 4, 6, 8, 10].map((v) => <button key={v} type="button" aria-pressed={energy === v} onClick={() => setEnergy(energy === v ? null : v)} className={cx('min-h-11 rounded-xl border text-sm font-medium tabular-nums', energy === v ? 'border-gold bg-gold text-ink' : 'border-parchment/15 text-parchment/80')}>{v}</button>)}</div>
        </fieldset>
        {area('reflection', 'How did it go?')}
        {area('wins', 'What went well?')}
        {area('misses', 'What could have been better?')}
        {area('next', 'Top three next', 'One per line')}
      </div>
    </Sheet>
  )
}
