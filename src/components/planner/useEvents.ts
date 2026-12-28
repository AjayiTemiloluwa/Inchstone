'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, parseISO } from 'date-fns'
import { useToast } from '@/components/ui/ToastProvider'
import { PLAN_CHANGED, dayKey, planChanged } from '@/lib/deeds'

/** A date worth counting down to, kept as an ordinary all-day event of this type. */
export const KEY_DATE = 'key-date'

export interface PlannerEvent {
  id: string
  title: string
  startTime: string
  endTime: string
  type: string
  comment?: string | null
}

const isMidnightUtc = (iso: string) => /T00:00:00(\.000)?Z$/.test(iso)
/** Google sends whole-day events from midnight to midnight UTC. */
export const isAllDay = (e: PlannerEvent) => e.type === KEY_DATE || (isMidnightUtc(e.startTime) && isMidnightUtc(e.endTime) && e.startTime !== e.endTime)

/** Every day an event touches, first to last. */
export function eventDays(e: PlannerEvent): string[] {
  const whole = isAllDay(e) && e.type !== KEY_DATE
  const first = whole ? e.startTime.slice(0, 10) : dayKey(new Date(e.startTime))
  const end = new Date(new Date(e.endTime).getTime() - 1) // ends at midnight = the day before
  const last = whole ? end.toISOString().slice(0, 10) : dayKey(end)
  const out = [first]
  while (out[out.length - 1] < last && out.length < 62) out.push(dayKey(addDays(parseISO(out[out.length - 1]), 1)))
  return out
}

const get = async (url: string): Promise<PlannerEvent[]> => {
  try {
    const res = await fetch(url)
    const data = res.ok ? ((await res.json()) as { events?: PlannerEvent[] }) : {}
    return Array.isArray(data.events) ? data.events : []
  } catch { return [] } // events sit beside the plan: never block it
}

/** Inchstone and Google events between two days (yyyy-MM-dd, both included), grouped by day. */
export function useEvents(from: string, to: string, { google = true }: { google?: boolean } = {}) {
  const { showToast } = useToast()
  const [events, setEvents] = useState<PlannerEvent[]>([])

  useEffect(() => {
    let live = true
    const load = () => {
      const a = parseISO(from).toISOString(), b = addDays(parseISO(to), 1).toISOString()
      const put = (list: PlannerEvent[], fromGoogle: boolean) => {
        if (live) setEvents((old) => [...old.filter((e) => (e.type === 'google') !== fromGoogle), ...list])
      }
      // Google can take seconds: the app's own events do not wait for it
      void get(`/api/events?startDate=${encodeURIComponent(a)}&endDate=${encodeURIComponent(b)}`).then((l) => put(l.filter((e) => e.type !== 'google'), false))
      if (google) void get(`/api/calendar/events?timeMin=${encodeURIComponent(a)}&timeMax=${encodeURIComponent(b)}`).then((l) => put(l.map((e) => ({ ...e, type: 'google' })), true))
    }
    load()
    window.addEventListener(PLAN_CHANGED, load)
    return () => { live = false; window.removeEventListener(PLAN_CHANGED, load) }
  }, [from, to, google])

  const byDay = useMemo(() => {
    const map = new Map<string, PlannerEvent[]>()
    for (const e of [...events].sort((a, b) => a.startTime.localeCompare(b.startTime))) for (const d of eventDays(e)) map.set(d, [...(map.get(d) ?? []), e])
    return map
  }, [events])

  const removeEvent = useCallback(async (id: string) => {
    try {
      const res = await fetch('/api/events', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
      if (!res.ok) throw new Error()
      planChanged()
      return true
    } catch { showToast('Could not remove that', 'error'); return false }
  }, [showToast])

  return { events, byDay, removeEvent }
}
