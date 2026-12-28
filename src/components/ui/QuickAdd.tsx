'use client'

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { addDays, format, parseISO } from 'date-fns'
import { Activity, CalendarPlus, Check, FileText, Star, Wallet } from 'lucide-react'
import { Button, Field, Sheet, cx, inputClass } from '@/components/ds'
import { TransactionForm } from '@/components/finance/TransactionForm'
import { useToast } from '@/components/ui/ToastProvider'
import { dayKey, planChanged, loadPlan, todayKey, useDeeds } from '@/lib/deeds'
import { parseQuickAdd } from '@/lib/schedule/quickAdd'
import { OPEN_ADD, type AddKind } from '@/lib/uiEvents'

const KINDS: { id: AddKind; label: string; icon: typeof Check }[] = [
  { id: 'deed', label: 'Deed', icon: Check },
  { id: 'habit', label: 'Habit', icon: Activity },
  { id: 'event', label: 'Event', icon: CalendarPlus },
  { id: 'note', label: 'Note', icon: FileText },
  { id: 'money', label: 'Money', icon: Wallet },
]
const TITLE: Record<AddKind, string> = { deed: 'New deed', habit: 'New habit', event: 'New event', note: 'New note', money: 'Money in or out' }
const REPEATS = [['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['biweekly', 'Every two weeks'], ['monthly', 'Every month'], ['yearly', 'Every year']] as const

export const HABIT_RHYTHMS = [['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Weekly'], ['monthly', 'Monthly']] as const

export function Chip({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cx('inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 pointer-fine:min-h-9',
        on ? 'border-gold bg-gold/[0.12] font-semibold text-parchment' : 'border-parchment/15 text-parchment/75 hover:border-parchment/30', className)}>
      {children}
    </button>
  )
}

/** Add anything from anywhere: the dock's centre button, the top bar, or an empty day. */
export function QuickAdd() {
  const pathname = usePathname()
  const [open, setOpen] = useState<{ kind: AddKind; day: string; n: number } | null>(null)

  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ kind?: AddKind; day?: string }>).detail ?? {}
      const shown = /^\/day\/(\d{4}-\d{2}-\d{2})/.exec(window.location.pathname)?.[1]
      const kind = d.kind ?? (window.location.pathname.startsWith('/habits') ? 'habit' : /^\/(finance|transactions)/.test(window.location.pathname) ? 'money' : window.location.pathname.startsWith('/notes') ? 'note' : 'deed')
      setOpen((o) => ({ kind, day: d.day ?? shown ?? todayKey(), n: (o?.n ?? 0) + 1 }))
    }
    window.addEventListener(OPEN_ADD, onOpen)
    return () => window.removeEventListener(OPEN_ADD, onOpen)
  }, [])

  // leaving the page closes it (state adjusted while rendering, so no extra pass)
  const [at, setAt] = useState(pathname)
  if (at !== pathname) { setAt(pathname); setOpen(null) }

  if (!open) return null
  const close = () => setOpen(null)
  return (
    <Sheet open onClose={close} title={TITLE[open.kind]}>
      <div role="tablist" aria-label="What to add" className="mb-4 grid grid-cols-5 gap-1.5">
        {KINDS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={open.kind === id} onClick={() => setOpen({ ...open, kind: id })}
            className={cx('flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50',
              open.kind === id ? 'bg-gold/[0.14] font-semibold text-parchment' : 'text-parchment/65 hover:bg-parchment/[0.05]')}>
            <Icon className={cx('h-[18px] w-[18px]', open.kind === id && 'text-gold')} strokeWidth={1.8} aria-hidden />
            <span className="text-[13px]">{label}</span>
          </button>
        ))}
      </div>
      {(open.kind === 'deed' || open.kind === 'event') && <PlanForm key={`${open.n}`} event={open.kind === 'event'} startDay={open.day} onDone={close} />}
      {open.kind === 'habit' && <HabitForm key={open.n} onDone={close} />}
      {open.kind === 'note' && <NoteForm key={open.n} day={open.day} onDone={close} />}
      {open.kind === 'money' && <TransactionForm onSuccess={() => { planChanged(); close() }} />}
    </Sheet>
  )
}

function PlanForm({ event, startDay, onDone }: { event: boolean; startDay: string; onDone: () => void }) {
  const { add, addEvent } = useDeeds()
  const { showToast } = useToast()
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  // what the person picked by hand; anything left alone follows the words they typed
  const [pickDay, setPickDay] = useState<string | null>(null)
  const [pickStart, setPickStart] = useState<string | null>(null)
  const [pickEnd, setPickEnd] = useState<string | null>(null)
  const [pickRepeat, setPickRepeat] = useState<string | null>(null)
  const [frog, setFrog] = useState(false)
  const [important, setImportant] = useState(false)

  const read = useMemo(() => parseQuickAdd(text), [text])
  const today = todayKey(), tomorrow = dayKey(addDays(new Date(), 1))
  const spoken = (() => {
    if (/\btoday\b/i.test(text)) return today
    if (read.dayOffset) return dayKey(addDays(new Date(), read.dayOffset))
    if (read.weekday !== null) { const from = parseISO(startDay); return dayKey(addDays(from, (read.weekday - from.getDay() + 7) % 7)) }
    return null
  })()
  const day = pickDay ?? spoken ?? startDay
  const start = pickStart ?? read.start ?? ''
  const plusHour = (t: string) => { const [h, m] = t.split(':').map(Number); return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
  const end = pickEnd ?? (pickStart ? plusHour(pickStart) : read.end) ?? ''
  const repeat = pickRepeat ?? read.repeat ?? ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!read.title || saving) return
    if (event && !start) { showToast('Give the event a start time.', 'error'); return }
    if (start && end && end <= start) { showToast('The end has to be after the start.', 'error'); return }
    setSaving(true)
    const ok = event
      ? await addEvent({ title: read.title, day, start, end: end || plusHour(start) })
      : await add({ title: read.title, day, start: start || null, end: start ? end || plusHour(start) : null, repeat: repeat || null, until: read.until, frog: frog || read.frog, important: important || read.important, habit: read.habit })
    setSaving(false)
    if (!ok) return
    showToast(`Added to ${day === today ? 'today' : day === tomorrow ? 'tomorrow' : format(parseISO(day), 'EEEE d MMMM')}`, 'success')
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label={event ? 'Event' : 'Deed'} enterKeyHint="done"
          placeholder={event ? 'Lunch with Ada 1pm' : 'Gym tomorrow 6pm'} className={cx(inputClass, 'min-h-12')} />
        <p className="mt-1.5 text-[13px] text-parchment/60">Type it the way you’d say it. Days, times and “every Monday” are picked up.</p>
      </div>

      <div className="strip -mx-5 gap-2 px-5" role="group" aria-label="Day">
        <Chip on={day === today} onClick={() => setPickDay(today)}>Today</Chip>
        <Chip on={day === tomorrow} onClick={() => setPickDay(tomorrow)}>Tomorrow</Chip>
        <label className={cx('relative inline-flex min-h-11 shrink-0 items-center rounded-xl border px-3.5 text-sm pointer-fine:min-h-9', day !== today && day !== tomorrow ? 'border-gold bg-gold/[0.12] font-semibold' : 'border-parchment/15 text-parchment/75')}>
          {day !== today && day !== tomorrow ? format(parseISO(day), 'EEE d MMM') : 'Pick a day'}
          <input type="date" value={day} onChange={(e) => e.target.value && setPickDay(e.target.value)} aria-label="Pick a day" onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* older browsers open it themselves */ } }} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={event ? 'Starts' : 'Starts (optional)'}><input type="time" value={start} onChange={(e) => setPickStart(e.target.value)} className={inputClass} /></Field>
        <Field label="Ends"><input type="time" value={end} disabled={!start} onChange={(e) => setPickEnd(e.target.value)} className={cx(inputClass, 'disabled:opacity-50')} /></Field>
      </div>

      {!event && (
        <>
          <Field label="Repeat">
            <select value={repeat} onChange={(e) => setPickRepeat(e.target.value)} className={inputClass}>
              {REPEATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Chip on={frog || read.frog} onClick={() => setFrog((v) => !v)}><span aria-hidden>🐸</span> Do it first</Chip>
            <Chip on={important || read.important} onClick={() => setImportant((v) => !v)}><Star className="h-4 w-4" aria-hidden /> Ring before it starts</Chip>
          </div>
        </>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={!read.title || saving}>{saving ? 'Adding…' : event ? 'Add event' : 'Add deed'}</Button>
    </form>
  )
}

/** Name and rhythm. Also used on the Habits page. */
export function HabitForm({ onDone }: { onDone: () => void }) {
  const { showToast } = useToast()
  const [title, setTitle] = useState('')
  const [pattern, setPattern] = useState<string>('daily')
  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || saving) return
    setSaving(true)
    try {
      const res = await fetch('/api/habits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title.trim(), recurrencePattern: pattern }) })
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error)
      await loadPlan()
      planChanged()
      showToast('Habit added', 'success')
      onDone()
    } catch (err) {
      showToast((err instanceof Error && err.message) || 'Could not add the habit', 'error')
    } finally { setSaving(false) }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Habit" placeholder="Read 20 pages" enterKeyHint="done" className={cx(inputClass, 'min-h-12')} />
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="How often">
        {HABIT_RHYTHMS.map(([v, l]) => <Chip key={v} on={pattern === v} onClick={() => setPattern(v)} className="justify-center">{l}</Chip>)}
      </div>
      <p className="text-[13px] text-parchment/60">{pattern === 'weekly' || pattern === 'monthly' ? `Falls on the same ${pattern === 'weekly' ? 'weekday' : 'date'} as today.` : 'Starts today. You tick it once a day.'}</p>
      <Button type="submit" variant="primary" className="w-full" disabled={!title.trim() || saving}>{saving ? 'Adding…' : 'Add habit'}</Button>
    </form>
  )
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function NoteForm({ day, onDone }: { day: string; onDone: () => void }) {
  const { showToast } = useToast()
  const [text, setText] = useState('')
  const [pin, setPin] = useState(false)
  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const lines = text.trim().split('\n')
    if (!lines[0] || saving) return
    setSaving(true)
    try {
      const content = lines.slice(1).map((l) => `<p>${esc(l)}</p>`).join('')
      const res = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: lines[0].slice(0, 120), content: content || `<p>${esc(lines[0])}</p>`, itemId: null, date: pin ? day : null }) })
      if (!res.ok) throw new Error()
      planChanged()
      showToast('Note saved', 'success')
      onDone()
    } catch { showToast('Could not save the note', 'error') } finally { setSaving(false) }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <textarea autoFocus rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label="Note" placeholder="The first line becomes the title" className={cx(inputClass, 'py-3 leading-relaxed')} />
      <Chip on={pin} onClick={() => setPin((v) => !v)}>Keep with {day === todayKey() ? 'today' : format(parseISO(day), 'd MMMM')}</Chip>
      <Button type="submit" variant="primary" className="w-full" disabled={!text.trim() || saving}>{saving ? 'Saving…' : 'Save note'}</Button>
    </form>
  )
}
