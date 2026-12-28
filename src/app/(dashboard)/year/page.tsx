'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Download, Sparkles } from 'lucide-react'
import { Button, EmptyState, Page, Section, ViewTabs, useStoredView } from '@/components/ds'
import { tasksByDay } from '@/components/day/dayTasks'
import { HabitBoard } from '@/components/habits/HabitBoard'
import { PeriodReflection } from '@/components/hierarchy/PeriodReflection'
import { downloadCategoryReport } from '@/components/hierarchy/exportReport'
import { useItemTree } from '@/components/hierarchy/useItemTree'
import { YearCategories } from '@/components/hierarchy/year/YearCategories'
import { YearDates } from '@/components/hierarchy/year/YearDates'
import { YearHero } from '@/components/hierarchy/year/YearHero'
import { YearNumbers } from '@/components/hierarchy/year/YearNumbers'
import { YearPace } from '@/components/hierarchy/year/YearPace'
import { YearQuarters } from '@/components/hierarchy/year/YearQuarters'
import { CarryOver } from '@/components/planner/CarryOver'
import { KeyDates, keyDatesOf } from '@/components/planner/KeyDates'
import { LoadFailed } from '@/components/planner/LoadFailed'
import { useEvents } from '@/components/planner/useEvents'
import { Loader } from '@/components/ui/Loader'
import { useToast } from '@/components/ui/ToastProvider'
import { YearFilm } from '@/components/ui/YearFilm'
import { useYearOptions } from '@/components/ui/YearPicker'
import { todayKey } from '@/lib/deeds'
import { useActiveYear } from '@/lib/useActiveYear'
import { useHierarchyStore } from '@/stores/hierarchyStore'

const VIEWS = ['overview', 'dates', 'goals', 'habits', 'review'] as const

/** The year planner. One year, five ways in; the last one used opens again. */
export default function YearPage() {
  const router = useRouter()
  const items = useHierarchyStore((s) => s.items)
  const completionMap = useHierarchyStore((s) => s.completionMap)
  const getFlatItems = useHierarchyStore((s) => s.getFlatItems)
  const { showToast } = useToast()
  const { loading, failed, fetchItems } = useItemTree()
  const [view, setView] = useStoredView('inchstone-year-view', VIEWS, 'overview')

  const flatItems = getFlatItems()
  const { activeYear, yearItem, allYears, subtreeIds } = useActiveYear(flatItems)
  const { events, removeEvent } = useEvents(`${activeYear}-01-01`, `${activeYear}-12-31`, { google: false })
  const dates = useMemo(() => keyDatesOf(events), [events])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getFlatItems reads the same tree
  const plan = useMemo(() => tasksByDay(getFlatItems()), [items])

  // Categories of the active year: direct children of its workspace item, or, as a fallback,
  // layer-1 items with no parent that no other year owns (frameworks from before multi-year).
  const direct = flatItems.filter((i) => i.layer === 1 && i.parentId === yearItem?.id)
  const owned = new Set(allYears.flatMap((y) => flatItems.filter((i) => i.layer === 1 && i.parentId === y.id).map((i) => i.id)))
  // Ids are random, so sort by age to keep the order steady.
  const categories = [...(direct.length ? direct : flatItems.filter((i) => i.layer === 1 && !i.parentId && !owned.has(i.id)))]
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.title.localeCompare(b.title))
  const yearlyGoals = flatItems.filter((i) => i.layer === 2 && subtreeIds.has(i.id))
  const quarters = flatItems.filter((i) => i.layer === 3 && subtreeIds.has(i.id))

  const start = new Date(activeYear, 0, 1).getTime(), end = new Date(activeYear + 1, 0, 1).getTime()
  const [now] = useState(() => Date.now())
  const gone = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))

  const report = async () => {
    try {
      await downloadCategoryReport({ heading: `Year Report: ${activeYear}`, fileName: `Year_Report_${activeYear}`, categories, completionMap })
      showToast('Report downloaded', 'success')
    } catch (err) {
      console.error('PDF export failed:', err)
      showToast('Could not make the report', 'error')
    }
  }

  if (loading) return <Loader routeKey="year" />
  if (failed) return <LoadFailed onRetry={fetchItems} />
  if (!yearItem) return (
    <Page width="narrow" className="pt-8">
      <EmptyState title="No year set up yet" body="Refresh to set up this year's plan." action={<Button variant="primary" onClick={() => router.push('/dashboard')}>Go to Home</Button>} />
    </Page>
  )

  const upcoming = dates.filter((d) => d.day >= todayKey()).slice(0, 4)
  return (
    <Page width="wide" className="!space-y-4 sm:!space-y-6">
      <YearHero yearItem={yearItem} activeYear={activeYear} score={completionMap[yearItem.id] || 0} gone={gone} brief={view !== 'overview'} />
      <ViewTabs label="Year view" value={view} onChange={setView} tabs={[{ id: 'overview', label: 'Plan' }, { id: 'dates', label: 'Dates' }, { id: 'goals', label: 'Goals' }, { id: 'habits', label: 'Habits' }, { id: 'review', label: 'Review' }]} />

      {view === 'overview' && (
        <>
          <div className="space-y-3 empty:hidden"><CarryOver /><NextYear /></div>
          <YearQuarters quarters={quarters} completionMap={completionMap} year={activeYear} onSaved={fetchItems} />
          <KeyDates dates={upcoming} year={activeYear} onRemove={removeEvent} />
        </>
      )}
      {view === 'dates' && <YearDates year={activeYear} plan={plan} dates={dates} onRemove={removeEvent} />}
      {view === 'goals' && (
        <>
          <Section title="How they are going" id="year-pace"><YearPace goals={yearlyGoals} completionMap={completionMap} gone={gone} nameOf={(id) => categories.find((c) => c.id === id)?.title ?? ''} /></Section>
          {/* key: switching year resets the weight-balancer and accordion state */}
          <YearCategories key={yearItem.id} yearItem={yearItem} categories={categories} yearlyGoals={yearlyGoals} completionMap={completionMap} fetchItems={fetchItems} />
        </>
      )}
      {view === 'habits' && <HabitBoard />}
      {view === 'review' && (
        <>
          <Section title={`${activeYear} in numbers`} id="year-numbers" action={<Button size="sm" variant="ghost" icon={Download} onClick={() => { void report() }}>PDF</Button>}><YearNumbers year={activeYear} plan={plan} /></Section>
          <YearFilm key={activeYear} year={activeYear} />
          <PeriodReflection key={yearItem.id} label="Year" timePeriod="year" itemId={yearItem.id} initialText={yearItem.reflection} periodKey={String(yearItem.id || activeYear)} placeholder="What worked this year? What will you do differently?" />
        </>
      )}
    </Page>
  )
}

/** From November, and in January if it was missed: set up the year ahead with the same categories. */
function NextYear() {
  const { options, createYear, creating } = useYearOptions()
  const { showToast } = useToast()
  const [now] = useState(() => new Date())
  const target = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getMonth() === 0 ? now.getFullYear() : null
  if (!target || options.length === 0 || options.some((o) => o.year >= target)) return null
  return (
    <button type="button" disabled={creating} onClick={() => { void createYear(target).then((y) => showToast(y ? `${y} is ready` : `Could not set up ${target}`, y ? 'success' : 'error')) }}
      className="flex w-full items-center gap-3 rounded-xl border border-parchment/10 bg-surface-solid p-3.5 text-left transition-colors hover:border-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-60">
      <Sparkles className="h-5 w-5 shrink-0 text-gold" aria-hidden />
      <span className="min-w-0 flex-1 text-sm leading-snug"><b className="block font-semibold text-parchment">{creating ? `Setting up ${target}…` : `Set up ${target}`}</b><span className="text-parchment/70">Its categories, quarters and months, ready to plan</span></span>
      <ArrowRight className="h-4 w-4 shrink-0 text-parchment/60" aria-hidden />
    </button>
  )
}
