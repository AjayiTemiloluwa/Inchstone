import { fromKobo, parseAmount, toKobo, type PaidFrom } from '@/lib/finance/ledger'

/** One line of the "Paid from" picker: the amount is kept as typed until it is sent. */
export interface PaidRow { purse: string; amount: string }

const kobo = (raw: string) => { const a = parseAmount(raw); return a.ok ? toKobo(a.value) : 0 }

/** How much of the expense still has no purse, in naira. Negative when the purses add up to too much. */
export const leftToPlace = (rows: PaidRow[], total: string) => fromKobo(kobo(total) - rows.reduce((s, r) => s + kobo(r.amount), 0))

/** What the server expects. A single purse pays for everything, so its amount is simply the total. */
export const toSources = (rows: PaidRow[], total: string) =>
  rows.length === 1 ? [{ purse: rows[0].purse, amount: total }] : rows.map((r) => ({ purse: r.purse, amount: r.amount }))

/** What one line takes from its purse, in naira. */
export const rowAmount = (rows: PaidRow[], i: number, total: string) => fromKobo(kobo(rows.length === 1 ? total : rows[i].amount))

interface Splittable { id: string; type: string; amount: number; purse: string; groupId?: string | null; sources?: PaidFrom[] }

/** The purses an expense was paid from, whether it was one or several. */
export const sourcesOf = (e: Splittable): PaidFrom[] => (e.sources?.length ? e.sources : [{ purse: e.purse, amount: e.amount }])

/** A split expense is stored as one row per purse. Show it once, with its full amount. */
export function collapseSplits<T extends Splittable>(entries: T[]): T[] {
  const seen = new Set<string>()
  return entries.flatMap((e) => {
    if (e.type !== 'expense' || !e.groupId) return [e]
    if (seen.has(e.groupId)) return []
    seen.add(e.groupId)
    return [{ ...e, amount: fromKobo(sourcesOf(e).reduce((s, p) => s + toKobo(p.amount), 0)) }]
  })
}
