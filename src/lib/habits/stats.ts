// Habit maths. Pure functions over "yyyy-MM-dd" day keys, so every view (Today, Week, Month,
// Year, Trends, the year planner) reads the same numbers.
//
// Two rules keep the figures honest:
//   · days still to come never count, and today only counts once everything due today is ticked
//   · only days the habit was scheduled for count, so a weekday habit is not "missed" on Sunday
import { shiftDay } from '@/lib/streaks'

export interface HabitTask {
  id: string
  goalId: string
  title: string
  date: string
  completed: boolean
  isHabit: boolean
  recurrencePattern: string | null
}

export interface HabitMark { id: string; goalId: string; done: boolean }

export interface Habit {
  title: string
  pattern: string
  /** Scheduled days, by day key. */
  marks: Map<string, HabitMark>
  /** Scheduled day keys, oldest first. */
  days: string[]
  /** No days left to come: only the history remains. */
  ended: boolean
}

export function groupHabits(tasks: HabitTask[], today: string): Habit[] {
  const by = new Map<string, Habit>()
  for (const t of tasks) {
    if (!t.isHabit || !t.date) continue
    let h = by.get(t.title)
    if (!h) by.set(t.title, (h = { title: t.title, pattern: t.recurrencePattern || 'daily', marks: new Map(), days: [], ended: false }))
    const key = new Date(t.date).toISOString().slice(0, 10)
    const had = h.marks.get(key)
    // older saves could leave two rows for one day: a ticked one wins
    if (!had || (!had.done && t.completed)) h.marks.set(key, { id: t.id, goalId: t.goalId, done: t.completed })
  }
  const out = [...by.values()]
  for (const h of out) {
    h.days = [...h.marks.keys()].sort()
    h.ended = (h.days.at(-1) ?? '') < today
  }
  return out.sort((a, b) => Number(a.ended) - Number(b.ended) || a.title.localeCompare(b.title))
}

/** Days that count so far: everything before today, plus today once it is ticked. */
export function settledDays(h: Habit, today: string): string[] {
  return h.days.filter((d) => d < today || (d === today && h.marks.get(d)!.done))
}

/** Scheduled days done in a row, up to now. A day off or an unticked today does not break it. */
export function streakOf(h: Habit, today: string): number {
  const days = settledDays(h, today)
  let n = 0
  for (let i = days.length - 1; i >= 0 && h.marks.get(days[i])!.done; i--) n++
  return n
}

export function bestStreakOf(h: Habit, today: string): number {
  let best = 0, run = 0
  for (const d of settledDays(h, today)) best = Math.max(best, (run = h.marks.get(d)!.done ? run + 1 : 0))
  return best
}

const PER_DAY: Record<string, number> = { daily: 1, weekdays: 5 / 7, weekly: 1 / 7, biweekly: 1 / 14, monthly: 1 / 30, yearly: 1 / 365 }

/**
 * 0–100: how established the habit is. Every done day adds, every missed one takes some away,
 * and older days fade, so one miss after a long run is a dip and never a reset to zero.
 * A daily habit reaches about half strength after 13 days in a row and 80% after a month.
 */
export function strengthOf(h: Habit, today: string): number {
  const m = 0.5 ** (1 / (13 * Math.sqrt(PER_DAY[h.pattern] ?? 1)))
  let s = 0
  for (const d of settledDays(h, today)) s = s * m + (h.marks.get(d)!.done ? 1 - m : 0)
  return Math.round(s * 100)
}

/** Something due today is still unticked. Counting only the ticked part would read as 100%. */
const todayOpen = (habits: Habit[], today: string) => habits.some((h) => h.marks.get(today)?.done === false)

export interface Tally { done: number; total: number }
export const pctOf = (t: Tally) => (t.total ? Math.round((t.done / t.total) * 100) : 0)

/** Done and due between two days (inclusive), finished days only. */
export function tally(habits: Habit[], from: string, to: string, today: string): Tally {
  const out = { done: 0, total: 0 }, open = todayOpen(habits, today)
  for (const h of habits) for (const [d, m] of h.marks) {
    if (d < from || d > to || d > today || (open && d === today)) continue
    out.total++
    if (m.done) out.done++
  }
  return out
}

/** One calendar day, exactly as it stands (today shows 3 of 12, not 3 of 3). */
export function dayTally(habits: Habit[], day: string): Tally {
  const out = { done: 0, total: 0 }
  for (const h of habits) { const m = h.marks.get(day); if (m) { out.total++; if (m.done) out.done++ } }
  return out
}

/** All days at once, for calendars: day key → done and due. */
export function talliesByDay(habits: Habit[]): Map<string, Tally> {
  const map = new Map<string, Tally>()
  for (const h of habits) for (const [d, m] of h.marks) {
    let t = map.get(d)
    if (!t) map.set(d, (t = { done: 0, total: 0 }))
    t.total++
    if (m.done) t.done++
  }
  return map
}

/** Completion per weekday, Monday first. */
export function byWeekday(habits: Habit[], from: string, today: string): Tally[] {
  const out = Array.from({ length: 7 }, () => ({ done: 0, total: 0 })), open = todayOpen(habits, today)
  for (const h of habits) for (const [d, m] of h.marks) {
    if (d < from || d > today || (open && d === today)) continue
    const i = (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7
    out[i].total++
    if (m.done) out[i].done++
  }
  return out
}

/** Monday of the week holding `day`. */
export const mondayOf = (day: string) => shiftDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
