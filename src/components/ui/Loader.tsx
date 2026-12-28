'use client'

import { GamifiedLoader } from '@/components/effects/GamifiedLoader'
import type { LoaderRouteKey } from '@/components/effects/GamifiedLoader'
import { useGameMode } from '@/lib/gameMode'

const Block = ({ className }: { className: string }) => <div className={`rounded-xl bg-parchment/[0.06] ${className}`} />

/**
 * The first load of a page: quiet blocks where the content will be, so nothing
 * jumps when it arrives. With Game mode on (Settings) the pixel hero runs instead.
 */
export function Loader({ label = '', compact = false, routeKey }: { label?: string; compact?: boolean; routeKey?: LoaderRouteKey }) {
  const game = useGameMode()
  if (game) return <GamifiedLoader label={label} compact={compact} routeKey={routeKey} />
  return (
    <div role="status" aria-live="polite" className={`soft-pulse mx-auto w-full max-w-[1040px] ${compact ? 'space-y-3 py-4' : 'space-y-5'}`}>
      <span className="sr-only">Loading…</span>
      {!compact && <Block className="h-8 w-2/5 sm:h-24 sm:w-full" />}
      {!compact && <div className="grid grid-cols-2 gap-3"><Block className="h-24" /><Block className="h-24" /></div>}
      {Array.from({ length: compact ? 3 : 5 }, (_, i) => <Block key={i} className="h-14" />)}
    </div>
  )
}
