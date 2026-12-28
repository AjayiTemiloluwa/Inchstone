'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { addDays, format, getDayOfYear, getDaysInYear, parseISO } from 'date-fns'
import { ArrowRight, Clock, Flag, MessageSquare, Plus, Sun, X } from 'lucide-react'
import { useUser } from '@clerk/nextjs'
import { Button, EmptyState, IconButton, Page, Panel, Section, cx } from '@/components/ds'
import { useItemTree } from '@/components/hierarchy/useItemTree'
import { dayScoreOf, tasksOnDay } from '@/components/day/dayTasks'
import { TickBox } from '@/components/habits/HabitBoard'
import { CarryOver } from '@/components/planner/CarryOver'
import { DeedRow, MoveSheet } from '@/components/planner/DayAgenda'
import { countdown, keyDatesOf } from '@/components/planner/KeyDates'
import { LeftOver } from '@/components/planner/LeftOver'
import { LoadFailed } from '@/components/planner/LoadFailed'
import { isAllDay, KEY_DATE, useEvents } from '@/components/planner/useEvents'
import { Loader } from '@/components/ui/Loader'
import { WorkClock } from '@/components/ui/WorkClock'
import { dayKey, todayKey, useDeeds } from '@/lib/deeds'
import { openAdd } from '@/lib/uiEvents'
import { compactCountdownLabel, formatCountdown, useCountdown } from '@/lib/useCountdown'
import { markNudgesSeen } from '@/lib/useUnread'
import { useHierarchyStore, type Task } from '@/stores/hierarchyStore'

interface Nudge { id: string; message: string; partner: { name: string } }

/* The greeting reads the local clock: empty on the server, filled in after hydration. */
const noopSubscribe = () => () => {}
const greetingNow = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }

const DEEDS_SHOWN = 8

/** Home: what today holds, in the order it is acted on. */
export default function DashboardPage() {
  const router = useRouter()
  const { user, isLoaded: userLoaded } = useUser()
  const { loading, failed, fetchItems } = useItemTree()
  const items = useHierarchyStore((s) => s.items)
  const getFlatItems = useHierarchyStore((s) => s.getFlatItems)
  const { toggle } = useDeeds()
  const greeting = useSyncExternalStore(noopSubscribe, greetingNow, () => '')
  const [nudges, setNudges] = useState<Nudge[]>([])
  const [nudgeDismissed, setNudgeDismissed] = useState(false)
  const [moving, setMoving] = useState<Task | null>(null)
  const today = todayKey()
  const { events, byDay } = useEvents(today, dayKey(addDays(parseISO(today), 90)), { google: false })

  useEffect(() => {
    fetch('/api/nudges').then((r) => (r.ok ? r.json() : {})).then((data: { nudges?: Nudge[] }) => {
      if (!data.nudges) return
      setNudges(data.nudges)
      // The newest nudge is shown in full on this page, so it counts as seen.
      if (data.nudges[0]) void markNudgesSeen([data.nudges[0].id])
    }).catch(() => {})
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps -- getFlatItems reads the same tree
  const tasks = useMemo(() => tasksOnDay(getFlatItems(), today), [items, today])

  if (loading) return <Loader routeKey="dashboard" />
  if (failed) return <LoadFailed onRetry={fetchItems} />

  if (items.length === 0) {
    return (
      <Page width="narrow">
        <div className="flex min-h-[70vh] flex-col justify-center gap-5" data-noreveal>
          <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">Begin with your Why.</h1>
          <p className="max-w-md text-body text-parchment/70">One sentence for what this year is really about. Every goal, week and deed hangs from it.</p>
          <Button variant="primary" onClick={() => router.push('/year')} className="mt-2 w-full sm:w-fit sm:px-6">Build your Why<ArrowRight className="h-4 w-4" aria-hidden /></Button>
        </div>
      </Page>
    )
  }

  const now = new Date()
  const deeds = tasks.filter((t) => !t.isHabit), habits = tasks.filter((t) => t.isHabit)
  const open = deeds.filter((t) => !t.completed), finished = deeds.filter((t) => t.completed)
  const ordered = [...open, ...finished]
  const left = tasks.filter((t) => !t.completed).length
  const habitsLeft = habits.filter((h) => !h.completed)
  const score = dayScoreOf(tasks)
  const nextDate = keyDatesOf(events)[0]
  const todayEvents = (byDay.get(today) ?? []).filter((e) => e.type !== KEY_DATE)
  const dayOfYear = getDayOfYear(now), daysInYear = getDaysInYear(now)
  const nudge = nudgeDismissed ? undefined : nudges[0]
  const name = user?.firstName?.trim() || user?.fullName?.trim().split(/\s+/)[0] || user?.username?.trim() || ''

  return (
    <Page className="!space-y-5 sm:!space-y-6">
      <header data-noreveal className="flex items-center justify-between gap-4 rounded-2xl border border-gold/15 bg-surface-solid p-4 sm:p-6">
        <div className="min-w-0">
          <p className="text-sm text-parchment/65">{format(now, 'EEEE d MMMM')}</p>
          <h1 className="mt-0.5 font-display text-[clamp(1.5rem,3.4vw,2.5rem)] font-bold leading-tight tracking-[-0.01em]">{greeting || '\u00a0'}{userLoaded && name && <>, <span className="text-gold">{name}</span></>}</h1>
          <p className="mt-1.5 text-[15px] text-parchment/75">{tasks.length === 0 ? 'Nothing planned yet.' : left === 0 ? 'Everything for today is done.' : <><b className="font-semibold text-parchment">{left}</b> left of {tasks.length} today</>}</p>
          <div className="mt-3 hidden gap-2 sm:flex">
            <Button variant="primary" href={`/day/${today}`}>Plan today</Button>
            <Button variant="ghost" href="/year">Open the year</Button>
          </div>
        </div>
        <div className="shrink-0">
          <WorkClock size={104} progress={score} primary={String(score)} ringLabel="TODAY" dayLabel={String(dayOfYear).padStart(3, '0')} onClick={() => router.push(`/day/${today}`)} />
        </div>
      </header>

      <div className="space-y-3 empty:hidden">
        <CarryOver />
        <LeftOver />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        <Section id="deeds" title="Today" action={<Button variant="ghost" size="sm" href={`/day/${today}`}>Open day<ArrowRight className="h-4 w-4" aria-hidden /></Button>}>
          <NextUp tasks={deeds} day={today} />
          {ordered.length + todayEvents.length > 0 ? (
            <Panel padded={false}>
              <ul className="divide-y divide-parchment/[0.06]">
                {todayEvents.map((e) => <li key={e.id} className="flex min-h-12 items-center gap-3 px-4 py-2 text-[15px]"><Clock className="h-4 w-4 shrink-0 text-parchment/60" aria-label="Event" /><span className="min-w-0 flex-1">{e.title}</span><span className="text-[13px] tabular-nums text-parchment/65">{isAllDay(e) ? 'All day' : format(new Date(e.startTime), 'h:mm a')}</span></li>)}
                {ordered.slice(0, DEEDS_SHOWN).map((t) => <DeedRow key={t.id} task={t} day={today} onMove={setMoving} />)}
              </ul>
              <div className="flex border-t border-parchment/[0.07]">
                <button type="button" onClick={() => openAdd({ kind: 'deed', day: today })} className="flex min-h-12 flex-1 items-center gap-2 px-4 text-sm font-medium text-gold hover:bg-gold/[0.06]"><Plus className="h-4 w-4" aria-hidden />Add a deed</button>
                {ordered.length > DEEDS_SHOWN && <Link href={`/day/${today}`} className="flex min-h-12 items-center px-4 text-sm text-parchment/70 hover:text-parchment">{ordered.length - DEEDS_SHOWN} more</Link>}
              </div>
            </Panel>
          ) : (
            <EmptyState title="No deeds for today" body="Add the one thing that would make today count." action={<Button variant="primary" icon={Plus} onClick={() => openAdd({ kind: 'deed', day: today })}>Add a deed</Button>} />
          )}
        </Section>

        <div className="min-w-0 space-y-5">
          <Section id="habits" title="Habits" action={<Button variant="ghost" size="sm" href="/habits">{habits.length ? `${habits.length - habitsLeft.length} of ${habits.length}` : 'Open'}<ArrowRight className="h-4 w-4" aria-hidden /></Button>}>
            <Panel padded={false}>
              {habits.length > 0 && <div className="mx-4 mt-4 h-1.5 overflow-hidden rounded-full bg-parchment/10" aria-hidden><div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${((habits.length - habitsLeft.length) / habits.length) * 100}%` }} /></div>}
              {habits.length === 0 ? <p className="p-4 text-sm text-parchment/70">No habits due today. <button type="button" onClick={() => openAdd({ kind: 'habit' })} className="font-semibold text-gold">Add one</button></p>
                : habitsLeft.length === 0 ? <p className="p-4 text-[15px]">All ticked for today.</p> : (
                  <ul className="divide-y divide-parchment/[0.06]">
                    {habitsLeft.slice(0, 5).map((h) => (
                      <li key={h.id} className="flex min-h-14 items-center pl-1 pr-4"><TickBox done={false} label={h.title} onClick={() => { void toggle(h) }} /><span className="my-2 line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug">{h.title}</span></li>
                    ))}
                    {habitsLeft.length > 5 && <li><Link href="/habits" className="flex min-h-12 items-center px-4 text-sm text-parchment/70 hover:text-parchment">{habitsLeft.length - 5} more to tick</Link></li>}
                  </ul>
                )}
            </Panel>
          </Section>

          <Link href="/year" className="block rounded-xl border border-gold/15 bg-surface-solid p-4 transition-colors hover:border-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40">
            <span className="flex items-baseline justify-between gap-3 text-sm"><span className="font-semibold">{now.getFullYear()}</span><span className="tabular-nums text-parchment/70">{daysInYear - dayOfYear === 0 ? 'last day' : `${daysInYear - dayOfYear} day${daysInYear - dayOfYear === 1 ? '' : 's'} left`}</span></span>
            <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-parchment/10"><span className="block h-full rounded-full bg-gold" style={{ width: `${(dayOfYear / daysInYear) * 100}%` }} /></span>
            {nextDate && <span className="mt-3 flex items-center gap-2 text-sm"><Flag className="h-4 w-4 shrink-0 text-gold" aria-hidden /><span className="min-w-0 flex-1 truncate">{nextDate.title}</span><b className="shrink-0 font-semibold tabular-nums text-gold">{countdown(nextDate.day)}</b></span>}
          </Link>

          {nudge ? (
            <div className="flex items-start gap-3 rounded-xl border border-gold/40 bg-gold/[0.08] p-4">
              <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
              <div className="min-w-0 flex-1"><p className="text-[13px] text-parchment/70">From {nudge.partner.name}</p><p className="mt-0.5 text-[15px]">{nudge.message}</p></div>
              <IconButton icon={X} label="Dismiss" onClick={() => setNudgeDismissed(true)} className="-my-2 -mr-2" />
            </div>
          ) : (
            <Link href="/reviews" className="flex min-h-12 items-center gap-3 rounded-xl border border-gold/15 bg-surface-solid px-4 text-[15px] text-parchment/80 transition-colors hover:border-gold/40">
              <Sun className="h-4 w-4 shrink-0 text-gold" aria-hidden /><span className="flex-1">Reflect on today</span><ArrowRight className="h-4 w-4 text-parchment/60" aria-hidden />
            </Link>
          )}
        </div>
      </div>
      {moving && <MoveSheet tasks={[moving]} onClose={() => setMoving(null)} />}
    </Page>
  )
}

/** The next timed deed, or the one running now. Its own component so only it redraws every second. */
function NextUp({ tasks, day }: { tasks: Task[]; day: string }) {
  const now = useCountdown()
  const next = tasks.filter((t) => t.startTime && !t.completed).map((t) => ({ t, p: formatCountdown(now, new Date(t.startTime!), t.endTime ? new Date(t.endTime) : null) })).filter((x) => x.p.state !== 'past').sort((a, b) => Number(b.p.state === 'live') - Number(a.p.state === 'live') || a.p.totalSeconds - b.p.totalSeconds)[0]
  if (!next) return null
  const live = next.p.state === 'live'
  return (
    <Link href={`/day/${day}?focus=${encodeURIComponent(next.t.id)}`} className="mb-3 flex min-h-14 items-center gap-3 rounded-xl border border-gold/40 bg-gold/[0.08] px-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
      <span className="min-w-0 flex-1"><span className="block text-[13px] text-parchment/70">{live ? 'Now' : 'Next'}</span><span className="line-clamp-1 text-[15px] font-semibold">{next.t.title}</span></span>
      <span className={cx('shrink-0 text-sm font-semibold tabular-nums', next.p.soon && !live ? 'text-danger' : 'text-gold')}>{live ? (next.p.totalSeconds > 0 ? `${compactCountdownLabel(next.p)} left` : 'Under way') : compactCountdownLabel(next.p)}</span>
    </Link>
  )
}
