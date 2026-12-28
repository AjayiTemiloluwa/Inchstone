'use client'

import { useCallback, useEffect, useState } from 'react'
import { format, getISOWeek } from 'date-fns'
import { Plus } from 'lucide-react'
import { Button, EmptyState, Page, PageHeader, Panel } from '@/components/ds'
import { Loader } from '@/components/ui/Loader'
import { ReviewModal } from '@/components/ui/ReviewModal'

interface Review {
  id: string
  periodType: string
  periodStart: string
  mood: number | null
  energy: number | null
  reflection: string | null
  wins?: string | null
  misses?: string | null
}

const MOOD = ['', 'Low', 'Okay', 'Good', 'Great']

/** What the review covers, in words: "Week 52", "December 2026", "Q4 2026"… */
function periodName(r: Review) {
  const d = new Date(r.periodStart)
  switch (r.periodType) {
    case 'weekly': return `Week ${getISOWeek(d)}, ${format(d, 'yyyy')}`
    case 'monthly': return format(d, 'MMMM yyyy')
    case 'quarterly': return format(d, 'QQQ yyyy')
    case 'yearly': return format(d, 'yyyy')
    default: return format(d, 'EEEE d MMMM')
  }
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [writing, setWriting] = useState(false)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  const load = useCallback(() => fetch('/api/reviews')
    .then((r) => { if (!r.ok) throw new Error(); return r.json() })
    .then((data: { reviews?: Review[] }) => { setReviews(data.reviews || []); setState('ready') })
    .catch(() => setState('failed')), [])
  useEffect(() => { void load() }, [load])

  if (state === 'loading') return <Loader routeKey="reviews" />
  const write = <Button variant="primary" icon={Plus} onClick={() => setWriting(true)}>New review</Button>

  return (
    <Page width="narrow">
      <PageHeader title="Reviews" description="A few honest lines on how a day, week or month went." actions={reviews.length > 0 ? write : undefined} />
      {state === 'failed' ? <EmptyState title="Your reviews did not load" action={<Button onClick={() => { setState('loading'); void load() }}>Try again</Button>} />
        : reviews.length === 0 ? <EmptyState title="No reviews yet" body="Two minutes: what went well, what did not, and what comes next." action={write} /> : (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id}>
                <Panel as="article" className="space-y-3">
                  <div>
                    <h2 className="text-base font-semibold">{periodName(r)}</h2>
                    <p className="text-[13px] text-parchment/65">{[r.mood ? `Mood: ${MOOD[r.mood] ?? r.mood}` : null, r.energy != null ? `Energy: ${r.energy} of 10` : null].filter(Boolean).join(' · ')}</p>
                  </div>
                  {r.reflection && <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-parchment/90">{r.reflection}</p>}
                  {r.wins && <div><h3 className="text-[13px] font-semibold text-good">Went well</h3><p className="whitespace-pre-line text-[15px] text-parchment/85">{r.wins}</p></div>}
                  {r.misses && <div><h3 className="text-[13px] font-semibold text-parchment/70">Could be better</h3><p className="whitespace-pre-line text-[15px] text-parchment/85">{r.misses}</p></div>}
                </Panel>
              </li>
            ))}
          </ul>
        )}
      {writing && <ReviewModal onClose={() => setWriting(false)} onSaved={() => { void load() }} />}
    </Page>
  )
}
