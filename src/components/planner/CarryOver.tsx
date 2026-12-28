'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Check, CalendarClock } from 'lucide-react'
import { Button, Sheet, cx } from '@/components/ds'
import { useToast } from '@/components/ui/ToastProvider'
import { loadPlan, planChanged } from '@/lib/deeds'
import { RHYTHM } from '@/components/habits/HabitSheet'

interface Series { key: string; title: string; isHabit: boolean; pattern: string; startTime: string | null }

/**
 * Habits and repeating deeds are laid out to 31 December. From November (and through January, for
 * anyone who missed it) this offers to run them through the next year. It is silent when nothing ends.
 */
export function CarryOver() {
  const { showToast } = useToast()
  const [from] = useState(() => { const d = new Date(); return d.getMonth() >= 10 ? d.getFullYear() : d.getMonth() === 0 ? d.getFullYear() - 1 : null })
  const [series, setSeries] = useState<Series[]>([])
  const [open, setOpen] = useState(false)
  const [off, setOff] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!from) return
    let live = true
    fetch(`/api/years/carry?from=${from}`).then((r) => (r.ok ? r.json() : null)).then((d: { series?: Series[] } | null) => { if (live && d?.series) setSeries(d.series) }).catch(() => {})
    return () => { live = false }
  }, [from])

  if (!from || series.length === 0) return null
  const habits = series.filter((s) => s.isHabit).length, deeds = series.length - habits
  const what = [habits && `${habits} habit${habits === 1 ? '' : 's'}`, deeds && `${deeds} repeating deed${deeds === 1 ? '' : 's'}`].filter(Boolean).join(' and ')
  const n = series.length - off.size
  const past = new Date().getFullYear() > from

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/years/carry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from, keys: series.filter((s) => !off.has(s.key)).map((s) => s.key) }) })
      if (!res.ok) throw new Error()
      setSeries((l) => l.filter((s) => off.has(s.key)))
      setOpen(false)
      await loadPlan().catch(() => {})
      planChanged()
      showToast(`${n} carried into ${from + 1}`, 'success')
    } catch { showToast('Could not carry them over. Nothing was changed.', 'error') } finally { setSaving(false) }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-xl border border-gold/40 bg-gold/[0.08] p-3.5 text-left transition-colors hover:bg-gold/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
        <CalendarClock className="h-5 w-5 shrink-0 text-gold" aria-hidden />
        <span className="min-w-0 flex-1 text-sm leading-snug">
          <b className="block font-semibold text-parchment">{what} {series.length === 1 ? (past ? 'stopped' : 'stops') : past ? 'stopped' : 'stop'} on 31 December</b>
          <span className="text-parchment/70">Carry them into {from + 1}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-gold" aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Carry into ${from + 1}`} footer={<Button variant="primary" className="w-full" disabled={n === 0 || saving} onClick={() => { void save() }}>{saving ? 'Carrying over…' : `Carry ${n} into ${from + 1}`}</Button>}>
        <p className="text-sm text-parchment/70">Same days, same times, through 31 December {from + 1}. Untick anything you want to leave behind.</p>
        <ul className="mt-3 divide-y divide-parchment/[0.06]">
          {series.map((s) => {
            const on = !off.has(s.key)
            return (
              <li key={s.key}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => setOff((o) => { const x = new Set(o); if (on) x.add(s.key); else x.delete(s.key); return x })} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                  <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-gold bg-gold text-ink' : 'border-parchment/30')}>{on && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}</span>
                  <span className="min-w-0 flex-1"><span className="line-clamp-2 text-[15px] leading-snug">{s.title}</span><span className="text-[13px] text-parchment/65">{s.isHabit ? 'Habit' : 'Deed'} · {RHYTHM[s.pattern] ?? s.pattern}{s.startTime && ` · ${new Date(s.startTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`}</span></span>
                </button>
              </li>
            )
          })}
        </ul>
      </Sheet>
    </>
  )
}
