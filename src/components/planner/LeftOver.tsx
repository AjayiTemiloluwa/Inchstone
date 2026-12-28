'use client'

import { useMemo, useState } from 'react'
import { ArrowRight, History } from 'lucide-react'
import { Button, Sheet } from '@/components/ds'
import { shiftDay } from '@/lib/streaks'
import { todayKey, useDeeds } from '@/lib/deeds'
import { useHierarchyStore, type Task } from '@/stores/hierarchyStore'
import { tasksByDay } from '@/components/day/dayTasks'
import { DeedRow, MoveSheet, dayName } from './DayAgenda'

const DAYS_BACK = 14

/** One-off deeds from the last two weeks that never got ticked: finish, move or bring them all to today. */
export function LeftOver() {
  const items = useHierarchyStore((s) => s.items)
  const getFlatItems = useHierarchyStore((s) => s.getFlatItems)
  const { move } = useDeeds()
  const [open, setOpen] = useState(false)
  const [moving, setMoving] = useState<Task | null>(null)
  const today = todayKey()

  const list = useMemo(() => {
    void items // the flat list below is read from the same tree
    const map = tasksByDay(getFlatItems())
    return Array.from({ length: DAYS_BACK }, (_, i) => shiftDay(today, -i - 1)).flatMap((day) => (map.get(day) ?? []).filter((t) => !t.completed && !t.isHabit && !t.isRecurring).map((task) => ({ day, task })))
  }, [items, getFlatItems, today])

  if (list.length === 0) return null
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-xl border border-parchment/10 bg-surface-solid p-3.5 text-left transition-colors hover:border-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
        <History className="h-5 w-5 shrink-0 text-gold" aria-hidden />
        <span className="min-w-0 flex-1 text-sm leading-snug">
          <b className="block font-semibold text-parchment">{list.length} unfinished from earlier</b>
          <span className="line-clamp-1 text-parchment/70">{list.map((l) => l.task.title).join(', ')}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-parchment/60" aria-hidden />
      </button>
      <Sheet open={open && !moving} onClose={() => setOpen(false)} title="Unfinished from earlier"
        footer={<Button variant="primary" className="w-full" onClick={() => { setOpen(false); void move(list.map((l) => l.task), today) }}>{list.length === 1 ? 'Move it to today' : `Move all ${list.length} to today`}</Button>}>
        <p className="text-sm text-parchment/70">Tick what you did, or move what still matters.</p>
        <ul className="-mx-3 mt-1 divide-y divide-parchment/[0.06]">{list.map(({ day, task }) => <DeedRow key={task.id} task={task} day={day} note={dayName(day)} onMove={setMoving} />)}</ul>
      </Sheet>
      {moving && <MoveSheet tasks={[moving]} onClose={() => setMoving(null)} />}
    </>
  )
}
