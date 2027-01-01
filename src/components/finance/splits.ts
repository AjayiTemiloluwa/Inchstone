import { fromKobo, parseAmount, toKobo, type PaidFrom } from '@/lib/finance/ledger'

/**
 * What one purse gives towards an expense, as typed. An empty amount means "the rest": that purse covers
 * whatever the others do not, so the parts stay equal to the total while you type. At most one row is empty.
 */
export interface PaidRow { purse: string; amount: string }

const kobo = (raw: string) => { const a = parseAmount(raw); return a.ok ? toKobo(a.value) : 0 }
const typedKobo = (rows: PaidRow[]) => rows.reduce((s, r) => s + kobo(r.amount), 0)

/** What each purse gives, in naira, with "the rest" worked out. */
export const amounts = (rows: PaidRow[], total: string): PaidFrom[] => {
  const rest = Math.max(0, kobo(total) - typedKobo(rows))
  return rows.map((r) => ({ purse: r.purse, amount: fromKobo(r.amount.trim() === '' ? rest : kobo(r.amount)) }))
}

/** How much of the expense still has no purse, in naira. Negative when the purses add up to too much. */
export const leftToPlace = (rows: PaidRow[], total: string) =>
  fromKobo(kobo(total) - amounts(rows, total).reduce((s, r) => s + toKobo(r.amount), 0))

/** A purse amount that is not a real sum of money, such as 12.345. Zero just means "nothing from here". */
export const badAmount = (rows: PaidRow[]) =>
  rows.find((r) => r.amount.trim() !== '' && Number(r.amount.replace(/,/g, '')) !== 0 && !parseAmount(r.amount).ok)

/** True when the purses cover the expense exactly and every amount is valid. */
export const isCovered = (rows: PaidRow[], total: string) => !badAmount(rows) && leftToPlace(rows, total) === 0

/** What the server expects: only the purses that gave something. */
export const toSources = (rows: PaidRow[], total: string) => amounts(rows, total).filter((r) => r.amount > 0)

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
