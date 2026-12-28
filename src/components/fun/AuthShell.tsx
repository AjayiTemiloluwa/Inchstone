import type { ReactNode } from 'react'
import Link from 'next/link'
import { WorkClock } from '@/components/ui/WorkClock'
import { PaintDrops } from '@/components/fun/PaintDrops'

/**
 * AuthShell — the frame around Clerk's sign-in / sign-up box.
 *
 * Carries the paint wheel so a visitor can spin and pick Inchstone's colour before they
 * log in. The choice lives on the device (lib/accent.ts → localStorage), so it is already
 * applied when they land in the app. `.auth-shell` in globals.css tints Clerk's own
 * buttons and links with the chosen accent.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const btn =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border hairline text-parchment/70 transition-colors hover:bg-parchment/[0.06] hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40'
  return (
    <div className="auth-shell min-h-dvh bg-paper overflow-x-hidden">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2" aria-label="Inchstone home">
          <WorkClock progress={100} size={24} />
          <span className="font-display text-base font-bold tracking-tight text-parchment">Inchstone</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-parchment/60 sm:inline">Pick your colour</span>
          <PaintDrops className={btn} />
        </div>
      </header>
      <main className="flex items-center justify-center px-3 pb-8 pt-2 sm:p-6">{children}</main>
    </div>
  )
}
