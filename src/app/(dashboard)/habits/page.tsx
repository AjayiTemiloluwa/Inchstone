'use client'

import { Plus } from 'lucide-react'
import { Button, Page, PageHeader } from '@/components/ds'
import { HabitBoard } from '@/components/habits/HabitBoard'
import { CarryOver } from '@/components/planner/CarryOver'
import { LoadFailed } from '@/components/planner/LoadFailed'
import { useItemTree } from '@/components/hierarchy/useItemTree'
import { Loader } from '@/components/ui/Loader'
import { openAdd } from '@/lib/uiEvents'

export default function HabitsPage() {
  const { loading, failed, fetchItems } = useItemTree()
  if (loading) return <Loader routeKey="day" />
  if (failed) return <LoadFailed onRetry={fetchItems} />
  return (
    <Page>
      <PageHeader wideActions title="Habits" description="Tick off the day, or step back and see how it is going." actions={<Button variant="primary" icon={Plus} className="hidden sm:inline-flex" onClick={() => openAdd({ kind: 'habit' })}>New habit</Button>} />
      <CarryOver />
      <HabitBoard />
      <Button icon={Plus} className="w-full sm:hidden" onClick={() => openAdd({ kind: 'habit' })}>New habit</Button>
    </Page>
  )
}
