'use client'

import { useCallback, useMemo } from 'react'
import { useToast } from '@/components/ui/ToastProvider'
import { groupHabits, type Habit } from '@/lib/habits/stats'
import { loadPlan, planChanged, todayKey, useDeeds } from '@/lib/deeds'
import { useHierarchyStore, type Item, type Task } from '@/stores/hierarchyStore'

/** Every habit with its whole history, read from the plan already in the store: a tick anywhere shows everywhere at once. */
export function useHabits() {
  const items = useHierarchyStore((s) => s.items)
  const { showToast, confirm } = useToast()
  const { toggle } = useDeeds()
  const today = todayKey()

  const habits = useMemo(() => {
    const tasks: Task[] = []
    const walk = (nodes: Item[]) => nodes.forEach((n) => { for (const t of n.tasks ?? []) if (t.isHabit) tasks.push(t); if (n.children) walk(n.children) })
    walk(items)
    return groupHabits(tasks, today)
  }, [items, today])

  const tick = useCallback((h: Habit, day: string) => {
    const m = h.marks.get(day)
    if (m && day <= todayKey()) void toggle({ id: m.id, completed: m.done })
  }, [toggle])

  const call = useCallback(async (url: string, init: RequestInit, done: string) => {
    try {
      const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init })
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error)
      await loadPlan()
      planChanged()
      showToast(done, 'success')
      return true
    } catch (e) {
      showToast((e instanceof Error && e.message) || 'Could not save that', 'error')
      return false
    }
  }, [showToast])

  const rename = useCallback((from: string, to: string) => {
    if (habits.some((h) => h.title === to && h.title !== from)) { showToast('You already have a habit with that name', 'error'); return Promise.resolve(false) }
    return call('/api/habits', { method: 'PATCH', body: JSON.stringify({ oldTitle: from, newTitle: to }) }, 'Habit renamed')
  }, [call, habits, showToast])

  const stop = useCallback(async (title: string) =>
    (await confirm(`Stop “${title}”? It leaves your days from today. The history stays.`)) &&
    call(`/api/habits?title=${encodeURIComponent(title)}`, { method: 'DELETE' }, 'Habit stopped. Its history is kept.'), [call, confirm])

  const remove = useCallback(async (title: string) =>
    (await confirm(`Delete “${title}” and every day you ticked? This cannot be undone.`)) &&
    call(`/api/habits?title=${encodeURIComponent(title)}&deleteAll=true`, { method: 'DELETE' }, 'Habit deleted'), [call, confirm])

  return { habits, today, tick, rename, stop, remove }
}
