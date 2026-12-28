'use client'

import { useMemo } from 'react'
import { format } from 'date-fns'
import { Stat, StatGrid } from '@/components/ds'
import { bestStreakOf } from '@/lib/habits/stats'
import { useHabits } from '@/components/habits/useHabits'
import { todayKey } from '@/lib/deeds'
import type { Task } from '@/stores/hierarchyStore'

/** The year in four figures, counted from its ticks. */
export function YearNumbers({ year, plan }: { year: number; plan: Map<string, Task[]> }) {
  const { habits } = useHabits()
  const n = useMemo(() => {
    const today = todayKey(), months = Array.from({ length: 12 }, () => 0)
    let deeds = 0, full = 0
    for (const [k, tasks] of plan) {
      if (!k.startsWith(`${year}-`) || k > today) continue
      const done = tasks.filter((t) => t.completed).length
      deeds += done
      months[Number(k.slice(5, 7)) - 1] += done
      if (done === tasks.length) full++
    }
    const best = Math.max(...months)
    return { deeds, full, best, month: best ? format(new Date(year, months.indexOf(best), 1), 'MMMM') : '–' }
  }, [plan, year])
  const streak = habits.map((h) => ({ n: bestStreakOf(h, todayKey()), title: h.title })).sort((a, b) => b.n - a.n)[0]
  return (
    <StatGrid>
      <Stat label="Things done" value={n.deeds.toLocaleString()} caption="Deeds and habits ticked" />
      <Stat label="Full days" value={n.full} caption="Everything ticked" />
      <Stat label="Best month" value={<span className="text-[1.35rem] sm:text-[1.7rem]">{n.month}</span>} caption={n.best ? `${n.best} done` : 'No ticks yet'} />
      <Stat label="Longest streak" value={streak?.n ?? 0} caption={<span className="line-clamp-1">{streak?.n ? streak.title : 'In any habit, any year'}</span>} />
    </StatGrid>
  )
}
