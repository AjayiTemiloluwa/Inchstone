'use client'

// Deed actions shared by every screen that lists tasks: tick, move, add. The screen changes at
// once; if the server refuses, the change is taken back and the person is told.
import { addDays, format, parseISO } from 'date-fns'
import { useCallback, useMemo } from 'react'
import { useToast } from '@/components/ui/ToastProvider'
import { buildItemTree, type RawItem } from '@/components/hierarchy/itemTree'
import { useHierarchyStore, type Item, type Task } from '@/stores/hierarchyStore'

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd')
export const todayKey = () => dayKey(new Date())
export const DEFAULT_POINTS = 10

// Writes in flight, and how many have started: a reply asked for before a write is older than the screen.
let writes = 0
let writeCount = 0

/** Fetch the plan into the store. A reply overtaken by a tick is thrown away and asked for again. */
export async function loadPlan(): Promise<RawItem[] | undefined> {
  for (let tries = 0; tries < 4; tries++) {
    const asked = writeCount
    const res = await fetch('/api/items', { cache: 'no-store' })
    if (!res.ok) throw new Error('Could not load your plan')
    const data = (await res.json()) as { items?: RawItem[] }
    if (writes > 0 || writeCount !== asked) { await new Promise((r) => setTimeout(r, 600)); continue }
    if (data.items) useHierarchyStore.getState().setItems(buildItemTree(data.items))
    return data.items
  }
  return undefined
}

/** Fired after a deed, habit or event is added or changed outside the page showing it. */
export const PLAN_CHANGED = 'inchstone:plan-changed'
export const planChanged = () => window.dispatchEvent(new Event(PLAN_CHANGED))

async function send(url: string, method: string, body?: unknown): Promise<Record<string, unknown>> {
  writes++
  writeCount++
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not save that')
    return data
  } finally {
    writes--
  }
}

/** Change one task in the local plan only. */
export function patchLocalTask(id: string, patch: Partial<Task>) {
  const walk = (nodes: Item[]): Item[] => nodes.map((n) => ({
    ...n,
    tasks: n.tasks?.some((t) => t.id === id) ? n.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) : n.tasks,
    children: n.children ? walk(n.children) : n.children,
  }))
  const s = useHierarchyStore.getState()
  s.setItems(walk(s.items))
}

/** The goal that holds a day's deeds: found, or made under that week's goal. */
async function dayGoalId(day: string): Promise<string> {
  const flat = useHierarchyStore.getState().getFlatItems()
  const hit = flat.find((i) => i.layer === 6 && i.startDate?.slice(0, 10) === day)
  if (hit) return hit.id
  const at = parseISO(day).getTime()
  const weeks = flat.filter((i) => i.layer === 5 && i.startDate && i.endDate && at >= new Date(i.startDate).getTime() && at <= new Date(i.endDate).getTime())
  const week = weeks.find((i) => i.parentId) ?? weeks[0]
  const data = await send('/api/items', 'POST', { layer: 6, parentId: week?.id ?? null, title: format(parseISO(day), 'EEEE'), weight: 14.3, startDate: day, endDate: day })
  const id = (data.item as { id?: string } | undefined)?.id
  if (!id) throw new Error('Could not open that day')
  return id
}

export interface NewDeed {
  title: string
  day: string
  /** "HH:mm" */
  start?: string | null
  end?: string | null
  repeat?: string | null
  until?: string | null
  frog?: boolean
  important?: boolean
  habit?: boolean
}

const at = (day: string, time?: string | null) => (time ? new Date(`${day}T${time}:00`).toISOString() : null)

/** Move a deed `date` to another day, keeping its time of day. */
export function movedTimes(t: Pick<Task, 'startTime' | 'endTime' | 'date'>, day: string) {
  const from = parseISO(new Date(t.date).toISOString().slice(0, 10))
  const by = Math.round((parseISO(day).getTime() - from.getTime()) / 86_400_000)
  const shift = (iso: string | null) => (iso ? addDays(new Date(iso), by).toISOString() : null)
  return { date: day, startTime: shift(t.startTime), endTime: shift(t.endTime) }
}

export function useDeeds() {
  const { showToast } = useToast()

  const toggle = useCallback(async (t: Pick<Task, 'id' | 'completed'>) => {
    const completed = !t.completed
    patchLocalTask(t.id, { completed })
    try {
      await send(`/api/tasks/${t.id}`, 'PUT', { completed })
      return true
    } catch {
      patchLocalTask(t.id, { completed: !completed })
      showToast('That tick did not save. Check your connection and try again.', 'error')
      return false
    }
  }, [showToast])

  const move = useCallback(async (tasks: Task[], day: string) => {
    let ok = 0
    for (const t of tasks) {
      const next = movedTimes(t, day)
      const before = { date: t.date, startTime: t.startTime, endTime: t.endTime }
      patchLocalTask(t.id, { ...next, date: `${day}T00:00:00.000Z` })
      try { await send(`/api/tasks/${t.id}`, 'PUT', { ...next, scope: 'single' }); ok++ } catch { patchLocalTask(t.id, before) }
    }
    const name = day === todayKey() ? 'today' : format(parseISO(day), 'EEEE d MMMM')
    if (ok) showToast(ok === 1 ? `Moved to ${name}` : `${ok} deeds moved to ${name}`, 'success')
    if (ok < tasks.length) showToast(`${tasks.length - ok} could not be moved`, 'error')
    return ok === tasks.length
  }, [showToast])

  const add = useCallback(async (d: NewDeed) => {
    try {
      const goalId = await dayGoalId(d.day)
      await send('/api/tasks', 'POST', {
        goalId, title: d.title.trim(), date: d.day, startTime: at(d.day, d.start), endTime: at(d.day, d.end), weight: DEFAULT_POINTS,
        categoryId: null, isRecurring: !!d.repeat, recurrencePattern: d.repeat ?? null, recurrenceEnd: d.repeat && d.until ? new Date(d.until).toISOString() : null,
        color: null, isFrog: !!d.frog, isHabit: !!d.habit, isImportant: !!d.important, reminderMinutes: d.important ? 10 : null,
        notifyDeed: !!d.start, endWarnMinutes: d.start ? 10 : null,
      })
      await loadPlan()
      planChanged()
      return true
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not add that', 'error')
      return false
    }
  }, [showToast])

  const addEvent = useCallback(async (e: { title: string; day: string; start: string; end: string; type?: string; comment?: string | null }) => {
    try {
      await send('/api/events', 'POST', { title: e.title.trim(), startTime: at(e.day, e.start), endTime: at(e.day, e.end), type: e.type ?? 'event', comment: e.comment ?? null })
      planChanged()
      return true
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add that', 'error')
      return false
    }
  }, [showToast])

  return useMemo(() => ({ toggle, move, add, addEvent }), [toggle, move, add, addEvent])
}
