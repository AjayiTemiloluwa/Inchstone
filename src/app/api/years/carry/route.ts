import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import prisma from '@/lib/prisma'
import { endOfYearUtc, occurrences } from '@/lib/recurrence'

/*
 * Habits and repeating deeds are laid out day by day up to 31 December, so without this they
 * all stop on 1 January.
 *
 * GET  /api/years/carry?from=2026          → the series that run to the end of `from` and have
 *                                            nothing in the year after
 * POST /api/years/carry {from, keys?}      → lay them out for the year after (all, or the chosen
 *                                            keys). Safe to repeat: a series already there is skipped.
 */
export const maxDuration = 60

const slot = (t: { date: Date | null; startTime: Date | null }) => (t.startTime && t.date ? t.startTime.getTime() - t.date.getTime() : -1)

async function endingSeries(userId: string, from: number) {
  const nextStart = new Date(Date.UTC(from + 1, 0, 1))
  // The last fortnight and a half is enough to see every weekly-or-faster series; slower ones are matched by their end date.
  const rows = await prisma.task.findMany({
    where: {
      userId,
      isRecurring: true,
      recurrencePattern: { not: null },
      date: { gte: new Date(Date.UTC(from, 0, 1)), lt: nextStart },
      // stopped series had their end pulled back, so they are left alone
      recurrenceEnd: { gte: new Date(Date.UTC(from, 11, 31)), lte: endOfYearUtc(from) },
    },
    orderBy: { date: 'asc' },
  })
  const by = new Map<string, (typeof rows)[number]>()
  for (const r of rows) by.set([r.isHabit ? 'habit' : 'deed', r.title, r.recurrencePattern, slot(r)].join('|'), r) // the latest one wins
  if (by.size === 0) return []
  const there = await prisma.task.findMany({
    where: { userId, isRecurring: true, date: { gte: nextStart, lte: endOfYearUtc(from + 1) }, title: { in: [...by.values()].map((r) => r.title) } },
    select: { title: true, isHabit: true, date: true, startTime: true },
  })
  const has = new Set(there.map((t) => [t.isHabit, t.title, t.isHabit ? '' : slot(t)].join('|')))
  return [...by].filter(([, r]) => !has.has([r.isHabit, r.title, r.isHabit ? '' : slot(r)].join('|'))).map(([key, last]) => ({ key, last }))
}

const yearIn = (v: unknown) => { const y = Number(v); return Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : null }

export async function GET(req: Request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const from = yearIn(new URL(req.url).searchParams.get('from'))
    if (!from) return NextResponse.json({ error: 'from must be a year' }, { status: 400 })
    const list = await endingSeries(userId, from)
    return NextResponse.json({
      from,
      series: list.map(({ key, last }) => ({ key, title: last.title, isHabit: last.isHabit, pattern: last.recurrencePattern, startTime: last.startTime })),
    })
  } catch (error) {
    console.error('Failed to list series to carry over', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const body = await req.json().catch(() => ({}))
    const from = yearIn(body.from)
    if (!from) return NextResponse.json({ error: 'from must be a year' }, { status: 400 })
    const keys = Array.isArray(body.keys) ? new Set(body.keys.map(String)) : null
    const chosen = (await endingSeries(userId, from)).filter((s) => !keys || keys.has(s.key))
    if (chosen.length === 0) return NextResponse.json({ success: true, series: 0, created: 0 })

    const start = new Date(Date.UTC(from + 1, 0, 1))
    const end = endOfYearUtc(from + 1)
    const data = chosen.flatMap(({ last }) => {
      const s = last.startTime ? last.startTime.getTime() - last.date!.getTime() : null
      const e = last.endTime ? last.endTime.getTime() - last.date!.getTime() : null
      return occurrences(last.recurrencePattern, last.date!, start, end).map((day) => ({
        userId,
        goalId: last.goalId,
        categoryId: last.categoryId,
        title: last.title,
        weight: last.weight,
        progress: 0,
        completed: false,
        date: day,
        startTime: s === null ? null : new Date(day.getTime() + s),
        endTime: e === null ? null : new Date(day.getTime() + e),
        estimatedDuration: last.estimatedDuration,
        priority: last.priority,
        color: last.color,
        isRecurring: true,
        recurrencePattern: last.recurrencePattern,
        recurrenceEnd: end,
        isFrog: last.isFrog,
        isHabit: last.isHabit,
        isImportant: last.isImportant,
        reminderMinutes: last.reminderMinutes,
        notifyDeed: last.notifyDeed,
        endWarnMinutes: last.endWarnMinutes,
      }))
    })
    // all or nothing: a half-carried series would look finished and never be offered again
    const size = 1000
    const created = (await prisma.$transaction(Array.from({ length: Math.ceil(data.length / size) }, (_, i) => prisma.task.createMany({ data: data.slice(i * size, (i + 1) * size) })))).reduce((n, r) => n + r.count, 0)
    return NextResponse.json({ success: true, series: chosen.length, created })
  } catch (error) {
    console.error('Failed to carry the year over', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
