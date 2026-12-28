// The one definition of when a repeating deed or habit falls. Every route that lays out
// a series (create, reshape, carry into next year) must use it, so they can never disagree.
// Days are UTC midnights, the way Task.date is stored.

const DAY = 86_400_000

export function occursOn(pattern: string | null | undefined, anchor: Date, day: Date): boolean {
  const wd = day.getUTCDay()
  switch (pattern) {
    case 'daily': return true
    case 'weekdays': return wd >= 1 && wd <= 5
    case 'weekly': return wd === anchor.getUTCDay()
    case 'biweekly': return wd === anchor.getUTCDay() && Math.round((day.getTime() - anchor.getTime()) / (7 * DAY)) % 2 === 0
    case 'monthly': {
      // the 31st falls on the last day of a shorter month instead of being skipped
      const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate()
      return day.getUTCDate() === Math.min(anchor.getUTCDate(), last)
    }
    case 'yearly': return day.getUTCMonth() === anchor.getUTCMonth() && day.getUTCDate() === anchor.getUTCDate()
    default: return false
  }
}

/** Every occurrence after `anchor`, from `from` up to and including `to`. */
export function occurrences(pattern: string | null | undefined, anchor: Date, from: Date, to: Date): Date[] {
  const out: Date[] = []
  for (let t = Math.max(from.getTime(), anchor.getTime() + DAY); t <= to.getTime(); t += DAY) {
    const d = new Date(t)
    if (occursOn(pattern, anchor, d)) out.push(d)
  }
  return out
}

/** Last moment of a calendar year, in the UTC-midnight convention. */
export const endOfYearUtc = (year: number) => new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999))

/**
 * Where a series with no end date stops: the end of the year it starts in. One started in the
 * last two months runs on through the next year, so a habit begun in December is not over in days.
 */
export const defaultSeriesEnd = (start: Date) => endOfYearUtc(start.getUTCFullYear() + (start.getUTCMonth() >= 10 ? 1 : 0))
