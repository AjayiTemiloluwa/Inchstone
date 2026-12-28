'use client'

import { motion } from 'motion/react'
import { format } from 'date-fns'
import { Activity, BookOpen, Bell, CheckCircle2, Circle, Clock, Repeat, Star, Target, Trash2, X } from 'lucide-react'
import type { Item } from '@/stores/hierarchyStore'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { BottleMentionTextarea } from '@/components/ui/BottleMentionTextarea'
import { useDialog } from '@/components/ui/useDialog'
import { compactCountdownLabel, formatCountdown } from '@/lib/useCountdown'
import { BACKDROP_CLASS, SHEET_SAFE_AREA, type DeedModalData } from './types'
import { DeedColorPicker } from './DeedColorPicker'
import { DEED_HUES, deedCss } from '@/lib/deedColors'

const CATEGORY_HUES = DEED_HUES.map((h) => h.id)

/**
 * Deed detail / edit modal. A bottom sheet on phones, a centred card from sm up.
 * Mount it inside <AnimatePresence> only while a deed is selected.
 */
export function DeedDetailModal({
  selectedDeed,
  totalPoints,
  currentDate,
  categories,
  completionMap,
  countdownNow,
  reflection,
  onReflectionChange,
  onChange,
  onToggleComplete,
  onSave,
  onClose,
  onDelete,
  onMove,
}: {
  selectedDeed: DeedModalData
  /** Day total points, to show this deed's share. */
  totalPoints: number
  currentDate: Date
  categories: Item[]
  completionMap: Record<string, number>
  countdownNow: Date
  reflection: string
  onReflectionChange: (text: string) => void
  onChange: (next: DeedModalData) => void
  onToggleComplete: () => void
  /** Persist and close (the X button and Save). */
  onSave: () => void
  /** Close without saving (Escape, backdrop, Cancel). */
  onClose: () => void
  onDelete: (e: React.MouseEvent, taskId: string) => Promise<void>
  /** Open the list of days it can move to. */
  onMove: () => void
}) {
  const setSelectedDeed = onChange
  const task = selectedDeed.task
  /** Set the start or end to "HH:mm" on this deed's own day; moving the start keeps the length. */
  const setTime = (which: 'startTime' | 'endTime', value: string) => {
    if (!value) { onChange({ ...selectedDeed, task: { ...task, [which]: null, ...(which === 'startTime' ? { endTime: null } : {}) } }); return }
    const [h, m] = value.split(':').map(Number)
    const at = new Date(currentDate)
    at.setHours(h, m, 0, 0)
    const lastMinute = new Date(currentDate)
    lastMinute.setHours(23, 59, 0, 0)
    const next = { ...task, [which]: at.toISOString() }
    if (which === 'startTime') {
      const length = task.startTime && task.endTime ? new Date(task.endTime).getTime() - new Date(task.startTime).getTime() : 0
      next.endTime = new Date(Math.min(lastMinute.getTime(), at.getTime() + (length > 0 ? length : 3_600_000))).toISOString()
    } else if (!task.startTime) next.startTime = new Date(at.getTime() - 3_600_000).toISOString()
    onChange({ ...selectedDeed, task: next })
  }
  const endsEarly = !!task.startTime && !!task.endTime && new Date(task.endTime) <= new Date(task.startTime)
  const panelRef = useDialog<HTMLDivElement>(true, onClose)
  return (
    <motion.div
      className={BACKDROP_CLASS}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Deed details"
        tabIndex={-1}
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-gold-dim/25 bg-surface-solid outline-none sm:max-w-lg sm:rounded-[8px] ${SHEET_SAFE_AREA}`}
        onClick={e => e.stopPropagation()}
      >
            {/* Header */}
            <div className="px-4 pt-5 pb-4 sm:px-7 sm:pt-7 shrink-0">
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <div className="flex-1 min-w-0 space-y-3">
                  <input
                    type="text"
                    value={selectedDeed.task.title}
                    onChange={e => {
                      const updated = { ...selectedDeed, task: { ...selectedDeed.task, title: e.target.value } }
                      setSelectedDeed(updated)
                    }}
                    placeholder="Deed title"
                    className="w-full text-xl sm:text-2xl font-display font-bold text-ink bg-transparent border-b-2 border-transparent hover:border-white/20 focus:border-gold/50 focus:outline-none px-1 py-1 transition-all placeholder:text-parchment/50"
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs text-parchment/60">
                    <button
                      onClick={onToggleComplete}
                      className={`flex min-h-11 items-center space-x-1.5 rounded-full px-4 text-sm font-semibold transition-all pointer-fine:min-h-9 ${selectedDeed.task.completed
                        ? 'bg-sage/20 text-sage border border-sage/30'
                        : 'border border-gold/40 text-parchment hover:border-gold hover:bg-mist'
                        }`}
                    >
                      {selectedDeed.task.completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                      <span>{selectedDeed.task.completed ? 'Completed' : 'Mark done'}</span>
                    </button>
                    {selectedDeed.task.isFrog && (
                      <span className="flex items-center space-x-1 px-2 py-1 bg-gold/10 text-gold border border-gold/30 rounded-full">
                        <Target className="w-3 h-3" />
                        <span>Frog</span>
                      </span>
                    )}
                    {selectedDeed.task.isImportant && (
                      <span className="flex items-center space-x-1 px-2 py-1 bg-gold/10 text-gold border border-gold/30 rounded-full">
                        <Star className="w-3 h-3 fill-gold" />
                        <span>Important</span>
                      </span>
                    )}
                    {selectedDeed.task.isHabit && (
                      <span className="flex items-center space-x-1 px-2 py-1 bg-moss/10 text-good border border-moss/30 rounded-full">
                        <Repeat className="w-3 h-3" />
                        <span>Habit</span>
                      </span>
                    )}
                  </div>
                </div>
                <button onClick={endsEarly ? onClose : onSave} aria-label="Save and close" className="flex h-11 w-11 shrink-0 items-center justify-center hover:bg-white/10 rounded-xl transition text-parchment/60 hover:text-ink">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="px-4 sm:px-7 pb-6 space-y-5 flex-1 min-h-0 overflow-y-auto" data-lenis-prevent>
              {/* Time section - Google Calendar style */}
              <div className="space-y-3">
                <p className="text-[13px] font-semibold text-parchment/70 flex items-center space-x-2">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Date & Time</span>
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-[12px] text-parchment/60 font-bold ">Date</label>
                    <div className="mt-1 flex min-h-11 items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 pl-3 text-[15px]">
                      {format(currentDate, 'EEE d MMM yyyy')}
                      {!task.completed && <button type="button" onClick={onMove} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-gold hover:bg-gold/10">Move</button>}
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] text-parchment/60 font-bold ">Start Time</label>
                    <input
                      type="time"
                      value={selectedDeed.task.startTime ? format(new Date(selectedDeed.task.startTime as string), 'HH:mm') : ''}
                      onChange={e => setTime('startTime', e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-sm font-mono bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/30 text-parchment/80"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] text-parchment/60 font-bold ">End Time</label>
                    <input
                      type="time"
                      value={selectedDeed.task.endTime ? format(new Date(selectedDeed.task.endTime as string), 'HH:mm') : ''}
                      aria-invalid={endsEarly}
                      onChange={e => setTime('endTime', e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 text-sm font-mono bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold/30 text-parchment/80"
                    />
                  </div>
                  <div className="col-span-2 flex items-center space-x-2 pt-1">
                    <button
                      onClick={() => {
                        const n = new Date(), start = new Date(currentDate)
                        start.setHours(n.getHours(), n.getMinutes() < 30 ? 0 : 30, 0, 0)
                        const end = new Date(currentDate)
                        end.setHours(start.getHours() + 1, start.getMinutes(), 0, 0)
                        if (end.getDate() !== start.getDate()) { end.setTime(currentDate.getTime()); end.setHours(23, 59, 0, 0) }
                        setSelectedDeed({ ...selectedDeed, task: { ...task, startTime: start.toISOString(), endTime: end.toISOString() } })
                      }}
                      className="min-h-11 px-3.5 text-[13px] font-semibold pointer-fine:min-h-9 text-parchment/60 border border-dashed border-white/20 rounded-lg hover:border-gold/50 hover:text-gold transition"
                    >
                      Set to now
                    </button>
                    <button
                      onClick={() => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, startTime: null, endTime: null } })}
                      className="min-h-11 px-3.5 text-[13px] font-semibold pointer-fine:min-h-9 text-parchment/60 border border-dashed border-white/20 rounded-lg hover:border-ember/60 hover:text-danger transition"
                    >
                      Clear time
                    </button>
                  </div>
                </div>

                {endsEarly && <p role="alert" className="text-sm text-danger">The end time must be after the start time.</p>}
                {/* Live countdown for this scheduled deed */}
                {(() => {
                  const st = selectedDeed.task.startTime
                  if (!st) return null
                  const pt = formatCountdown(countdownNow, new Date(st), selectedDeed.task.endTime ? new Date(selectedDeed.task.endTime) : null)
                  if (!pt) return null
                  const label = compactCountdownLabel(pt)
                  const isLive = pt.state === 'live'
                  const isSoon = pt.state === 'future' && pt.soon
                  return (
                    <div
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 animate-fadeIn ${
                        isLive ? 'border-moss/40 bg-moss/10' : isSoon ? 'border-ember/40 bg-ember/10' : 'border-gold/30 bg-gold/10'
                      }`}
                    >
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${isLive ? 'bg-moss/20 text-sage' : isSoon ? 'bg-ember/20 text-danger' : 'bg-gold/20 text-gold'}`}>
                        {isLive ? <Activity className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-[12px] font-bold ${isLive ? 'text-sage' : isSoon ? 'text-danger' : 'text-gold'}`}>
                          {isLive ? '● In progress' : isSoon ? 'Starting soon' : 'Countdown'}
                        </p>
                        <p className="font-mono text-lg font-bold text-ink tabular-nums leading-tight">{label}</p>
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Details section */}
              <div className="space-y-3">
                <p className="text-[13px] font-semibold text-parchment/70 flex items-center space-x-2">
                  <Target className="w-3.5 h-3.5" />
                  <span>Details</span>
                </p>
                {/* Frog: the one hard thing to do first */}
                <button
                  type="button"
                  aria-pressed={!!selectedDeed.task.isFrog}
                  onClick={() => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, isFrog: !selectedDeed.task.isFrog } })}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition ${selectedDeed.task.isFrog ? 'border-gold/40 bg-gold/10' : 'border-white/10 bg-black/10 hover:border-white/20'}`}
                >
                  <span className="flex items-center space-x-2">
                    <Target className={`w-4 h-4 shrink-0 ${selectedDeed.task.isFrog ? 'text-gold' : 'text-parchment/60'}`} />
                    <span>
                      <span className="block text-[15px] font-semibold text-ink">Frog</span>
                      <span className="block text-[13px] text-parchment/65">The hard thing to do first</span>
                    </span>
                  </span>
                  <span className={`shrink-0 text-[12px] font-bold ${selectedDeed.task.isFrog ? 'text-gold' : 'text-parchment/60'}`}>{selectedDeed.task.isFrog ? 'On' : 'Off'}</span>
                </button>

                {/* Habit: tracked on the habit graph; turning it on makes it repeat daily if it did not repeat yet */}
                <button
                  type="button"
                  aria-pressed={!!selectedDeed.task.isHabit}
                  onClick={() => {
                    const isHabit = !selectedDeed.task.isHabit
                    const startRepeat = isHabit && !selectedDeed.task.isRecurring
                    setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, isHabit, ...(startRepeat ? { isRecurring: true, recurrencePattern: 'daily' } : {}) } })
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition ${selectedDeed.task.isHabit ? 'border-moss/40 bg-moss/10' : 'border-white/10 bg-black/10 hover:border-white/20'}`}
                >
                  <span className="flex items-center space-x-2">
                    <Repeat className={`w-4 h-4 shrink-0 ${selectedDeed.task.isHabit ? 'text-good' : 'text-parchment/60'}`} />
                    <span>
                      <span className="block text-[15px] font-semibold text-ink">Habit</span>
                      <span className="block text-[13px] text-parchment/65">Tracked on the habit graph; repeats daily unless you pick another repeat</span>
                    </span>
                  </span>
                  <span className={`shrink-0 text-[12px] font-bold ${selectedDeed.task.isHabit ? 'text-good' : 'text-parchment/60'}`}>{selectedDeed.task.isHabit ? 'On' : 'Off'}</span>
                </button>

                {/* Very-important toggle + its alarm lead */}
                <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${selectedDeed.task.isImportant ? 'border-gold/40 bg-gold/10' : 'border-white/10 bg-black/10'}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, isImportant: !selectedDeed.task.isImportant } })}
                    className="flex items-center space-x-2 text-left"
                  >
                    <Star className={`w-4 h-4 shrink-0 ${selectedDeed.task.isImportant ? 'fill-gold text-gold' : 'text-parchment/60'}`} />
                    <span>
                      <span className="block text-[15px] font-semibold text-ink">Very important</span>
                      <span className="block text-[13px] text-parchment/65">Rings an alarm before it starts</span>
                    </span>
                  </button>
                  {selectedDeed.task.isImportant && (
                    <select
                      value={String(selectedDeed.task.reminderMinutes ?? 10)}
                      onChange={e => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, reminderMinutes: parseInt(e.target.value, 10) } })}
                      className="shrink-0 px-2.5 py-1.5 text-xs bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold/30 text-parchment/80"
                    >
                      <option value="0">At start time</option>
                      <option value="5">5 min before</option>
                      <option value="10">10 min before</option>
                      <option value="15">15 min before</option>
                      <option value="30">30 min before</option>
                      <option value="60">1 hour before</option>
                    </select>
                  )}
                </div>

                {/* Notify-me toggle — pins a live countdown + finish alert */}
                <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${selectedDeed.task.notifyDeed ? 'border-gold/40 bg-gold/10' : 'border-white/10 bg-black/10'}`}>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !selectedDeed.task.notifyDeed
                      setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, notifyDeed: next } })
                      // Ask for permission the moment they opt in.
                      if (next) {
                        try {
                          if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
                            Notification.requestPermission().catch(() => {})
                          }
                        } catch {
                          /* notifications unavailable — skip */
                        }
                      }
                    }}
                    className="flex items-center space-x-2 text-left"
                  >
                    <Bell className={`w-4 h-4 shrink-0 ${selectedDeed.task.notifyDeed ? 'text-gold' : 'text-parchment/60'}`} />
                    <span>
                      <span className="block text-[15px] font-semibold text-ink">Notify me</span>
                      <span className="block text-[13px] text-parchment/65">Pins a live countdown + light finish alert</span>
                    </span>
                  </button>
                  {selectedDeed.task.notifyDeed && selectedDeed.task.startTime && (
                    <select
                      value={String(selectedDeed.task.endWarnMinutes ?? 10)}
                      onChange={e => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, endWarnMinutes: parseInt(e.target.value, 10) } })}
                      className="shrink-0 px-2.5 py-1.5 text-xs bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold/30 text-parchment/80"
                    >
                      <option value="5">5 min before end</option>
                      <option value="10">10 min before end</option>
                      <option value="15">15 min before end</option>
                    </select>
                  )}
                  {!selectedDeed.task.startTime && (
                    <span className="shrink-0 text-[12px] text-parchment/60">Add a start time to enable</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] text-parchment/60 font-bold ">Points &middot; {totalPoints > 0 ? Math.round((selectedDeed.task.weight / totalPoints) * 100) : 0}% of day</label>
                    <div className="flex items-center space-x-2 mt-1">
                      <input
                        type="range" min="1" max={Math.max(100, Math.ceil(selectedDeed.task.weight))}
                        value={selectedDeed.task.weight}
                        onChange={e => {
                          const w = parseFloat(e.target.value)
                          setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, weight: w } })
                        }}
                        className="flex-1 h-1.5 bg-mist rounded-full appearance-none cursor-pointer accent-gold"
                      />
                      <input
                        type="number" min="1" step="any"
                        value={selectedDeed.task.weight}
                        onChange={e => {
                          const w = parseFloat(e.target.value) || 1
                          setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, weight: w } })
                        }}
                        className="w-14 px-1.5 py-1.5 text-xs font-mono bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold/30 text-parchment/80 text-center"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[12px] text-parchment/60 font-bold ">Progress</label>
                    <div className="flex items-center space-x-2 mt-1">
                      <input
                        type="range" min="0" max="100"
                        value={Math.round(selectedDeed.task.progress)}
                        onChange={e => {
                          const p = parseFloat(e.target.value)
                          setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, progress: p } })
                        }}
                        className="flex-1 h-1.5 bg-mist rounded-full appearance-none cursor-pointer accent-sage"
                      />
                      <span className="w-10 text-center text-xs font-mono text-sage font-bold">{Math.round(selectedDeed.task.progress)}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Category / Color tag */}
              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-parchment/70 flex items-center space-x-2">
                                    <span>Category</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, categoryId: null } })}
                    className={`min-h-11 px-3.5 text-[13px] font-semibold rounded-lg border pointer-fine:min-h-9 transition ${!selectedDeed.task.categoryId
                      ? 'bg-white/10 border-white/30 text-ink'
                      : 'border-white/10 text-parchment/60 hover:border-white/30'
                      }`}
                  >
                    No tag
                  </button>
                  {categories.map((cat, idx) => {
                    // Categories take the deed palette in turn, so they follow the mood too.
                    const hue = CATEGORY_HUES[idx % CATEGORY_HUES.length]
                    const color = deedCss(hue)
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, categoryId: cat.id } })}
                        className={`min-h-11 px-3.5 text-[13px] font-semibold rounded-lg border pointer-fine:min-h-9 transition flex items-center space-x-1.5 ${selectedDeed.task.categoryId === cat.id
                          ? 'border-current text-ink'
                          : 'border-white/10 text-parchment/60 hover:border-white/30'
                          }`}
                        style={selectedDeed.task.categoryId === cat.id ? { borderColor: color, backgroundColor: deedCss(hue, { alpha: 0.1 }), color } : {}}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                        <span>{cat.title}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Colour on the schedule */}
              <DeedColorPicker
                value={selectedDeed.task.color}
                onChange={(color) => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, color } })}
                label="Colour on the schedule"
              />

              {/* Recurrence */}
              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-parchment/70 flex items-center space-x-2">
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Repeat</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {['', 'daily', 'weekly', 'weekdays', 'monthly', 'yearly'].map(pattern => (
                    <button
                      key={pattern}
                      onClick={() => {
                        const isRecurring = pattern !== ''
                        setSelectedDeed({
                          ...selectedDeed,
                          task: {
                            ...selectedDeed.task,
                            isRecurring,
                            recurrencePattern: pattern || null,
                          }
                        })
                      }}
                      className={`min-h-11 px-3.5 text-[13px] font-semibold rounded-lg border pointer-fine:min-h-9 transition ${(pattern === '' && !selectedDeed.task.isRecurring) || selectedDeed.task.recurrencePattern === pattern
                        ? 'bg-white/10 border-white/30 text-ink'
                        : 'border-white/10 text-parchment/60 hover:border-white/30'
                        }`}
                    >
                      {pattern === '' ? 'Does not repeat' :
                        pattern === 'daily' ? 'Daily' :
                          pattern === 'weekly' ? 'Weekly' :
                            pattern === 'weekdays' ? 'Weekdays' :
                              pattern === 'monthly' ? 'Monthly' : 'Yearly'}
                    </button>
                  ))}
                </div>
                {selectedDeed.task.isRecurring && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label htmlFor="deed-repeat-until" className="text-[12px] text-parchment/60 font-bold ">Repeat until</label>
                    <input
                      id="deed-repeat-until"
                      type="date"
                      min={format(currentDate, 'yyyy-MM-dd')}
                      value={selectedDeed.task.recurrenceEnd ? selectedDeed.task.recurrenceEnd.slice(0, 10) : ''}
                      onChange={e => setSelectedDeed({ ...selectedDeed, task: { ...selectedDeed.task, recurrenceEnd: e.target.value ? `${e.target.value}T00:00:00.000Z` : null } })}
                      className="px-2.5 py-1.5 text-xs bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold/30 text-parchment/80"
                    />
                    {!selectedDeed.task.recurrenceEnd && <span className="text-[12px] text-parchment/60">Empty means to the end of the year</span>}
                  </div>
                )}
              </div>

              {/* Reflection */}
              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-parchment/70 flex items-center space-x-2">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Reflection</span>
                </p>
                <BottleMentionTextarea
                  value={reflection}
                  onChange={onReflectionChange}
                  placeholder="What did you learn? How did it go?  e.g. @Workout 400 press-ups"
                  sourceRef={`deed-${selectedDeed.task.id}`}
                  className="w-full h-28 bg-black/20 border border-white/10 rounded-xl p-4 text-sm text-ink resize-none focus:outline-none focus:ring-2 focus:ring-gold/30 placeholder:text-parchment/50 transition-all"
                />
              </div>

              {/* Goal contribution */}
              {selectedDeed.parentGoal && (
                <div className="bg-gradient-to-r from-black/30 to-black/10 border border-white/10 rounded-xl p-4 space-y-2">
                  <p className="text-[12px] font-bold text-parchment/60 ">Contributes To</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-gold shrink-0" />
                      <span className="text-sm font-bold text-ink truncate">{selectedDeed.parentGoal.title}</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-gold">{Math.round(completionMap[selectedDeed.parentGoal.id] || 0)}%</span>
                  </div>
                  <ProgressBar progress={completionMap[selectedDeed.parentGoal.id] || 0} colorClass="bg-gold" />
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-7 py-3 sm:py-4 border-t border-white/10 bg-black/20 flex items-center justify-between gap-2 shrink-0">
              <button
                onClick={async (e) => {
                  await onDelete(e, selectedDeed.task.id)
                }}
                className="flex items-center space-x-1.5 px-3 py-2 min-h-11 text-sm text-danger hover:bg-ember/10 rounded-xl transition"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
              <div className="flex items-center gap-2 sm:gap-3">
                <button onClick={onClose} className="px-4 sm:px-5 py-2.5 text-sm font-bold text-parchment/60 hover:text-ink hover:bg-white/5 rounded-xl transition">Cancel</button>
                <button onClick={onSave} disabled={endsEarly} className="disabled:opacity-40 min-h-11 px-6 py-2.5 bg-gold text-ink text-sm font-bold rounded-xl hover:bg-gold-glow transition-all active:opacity-70   flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save</span>
                </button>
              </div>
            </div>
      </motion.div>
    </motion.div>
  )
}
