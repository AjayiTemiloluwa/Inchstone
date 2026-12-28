'use client'

import { UserButton } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight, PanelLeft, PanelLeftOpen, Plus, Search, Sparkles } from "lucide-react";
import { WorkClock } from "@/components/ui/WorkClock";
import { YearPickerChip } from "@/components/ui/YearPicker";
import { LightSwitch } from "@/components/ui/LightSwitch";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { MomentumChip } from "@/components/fun/MomentumChip";
import { useGameMode } from "@/lib/gameMode";
import { PaintDrops } from "@/components/fun/PaintDrops";
import { routeMeta } from "@/components/ds/nav";
import { useLayoutStore } from "@/stores/layoutStore";
import { openAdd, openAssistant, openCommand } from "@/lib/uiEvents";

/**
 * Top bar (v5): a quiet, solid 56px row pinned while the page scrolls.
 *   left   sidebar toggle · breadcrumb "Group › Page" in the UI face
 *          (the page itself carries the big display title, so the bar does not repeat it)
 *   centre search-or-jump field (Ctrl K) on desktop
 *   right  Ask AI · year · paint (throw a colour) · theme | avatar — every control the same 32px, square-rounded, ghost
 */
const iconBtn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-parchment/70 transition-colors pointer-fine:h-9 pointer-fine:w-9 hover:bg-parchment/[0.06] hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40'

export function Topbar() {
  const pathname = usePathname()
  const game = useGameMode() // XP chip only when the person opted in (Settings → Game)
  const { title, group } = routeMeta(pathname)
  const { hidden, toggleHidden, drawerOpen, setDrawer } = useLayoutStore()
  const toggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) toggleHidden()
    else setDrawer(!drawerOpen)
  }

  return (
    <header className="topbar-h sticky top-0 z-40 flex shrink-0 items-center gap-2 border-b border-parchment/[0.07] bg-ink px-3 pt-[env(safe-area-inset-top,0px)] sm:px-4 lg:px-5">
      {/* Left: toggle + breadcrumb */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button type="button" onClick={toggleSidebar} aria-label={hidden ? 'Open sidebar' : 'Toggle sidebar'} title="Toggle sidebar" className={`${iconBtn} hidden md:flex`}>
          {hidden ? <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.6} /> : <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.6} />}
        </button>
        {/* Phones have no sidebar: the mark doubles as the home link. */}
        <Link href="/dashboard" aria-label="Inchstone home" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center md:hidden">
          <WorkClock size={24} progress={100} />
        </Link>
        <span aria-hidden className="mx-1 hidden h-4 w-px bg-parchment/10 md:block" />
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px] leading-none">
          {group && (
            <>
              <span className="hidden shrink-0 text-parchment/65 sm:inline">{group}</span>
              <ChevronRight aria-hidden className="hidden h-3.5 w-3.5 shrink-0 text-parchment/65 sm:block" />
            </>
          )}
          <span aria-current="page" className="truncate py-0.5 text-[17px] font-semibold md:text-[14px] leading-[1.3] text-parchment">{title}</span>
        </nav>
      </div>

      {/* Centre: search */}
      <button
        type="button"
        onClick={openCommand}
        className="hidden h-8 w-full max-w-[340px] items-center gap-2 rounded-lg border border-parchment/10 bg-parchment/[0.03] px-2.5 text-[13px] text-parchment/65 transition-colors hover:border-parchment/20 hover:text-parchment/70 lg:flex"
      >
        <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
        <span className="flex-1 text-left">Search or jump to…</span>
        <kbd className="rounded border border-parchment/10 px-1.5 py-px font-sans text-[12px] font-medium text-parchment/65">Ctrl K</kbd>
      </button>

      {/* Right */}
      <div className="flex shrink-0 items-center justify-end gap-0.5 sm:flex-1 sm:gap-1">
        <button type="button" onClick={openCommand} aria-label="Search" className={`${iconBtn} hidden md:flex lg:hidden`}>
          <Search className="h-[18px] w-[18px]" strokeWidth={1.7} />
        </button>
        {/* phones: the assistant is one tap away here; the dock's centre button adds things */}
        <button type="button" onClick={openAssistant} aria-label="Ask the assistant" className={`${iconBtn} lg:hidden`}>
          <Sparkles className="h-[18px] w-[18px] text-gold" strokeWidth={1.8} />
        </button>
        <button type="button" onClick={() => openAdd()}
          className="hidden h-9 shrink-0 items-center gap-1.5 rounded-lg bg-gold px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-gold-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 lg:flex">
          <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden /> New
        </button>
        <button type="button" onClick={openAssistant} aria-label="Ask AI"
          className="hidden h-8 shrink-0 lg:flex items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-parchment/70 transition-colors hover:bg-parchment/[0.06] hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 sm:px-2.5">
          <Sparkles className="h-4 w-4 text-gold" strokeWidth={1.8} aria-hidden />
          <span className="hidden sm:inline">Ask AI</span>
        </button>
        {game && <MomentumChip />}
        {/* phones: the year lives on the Year page; the bar keeps only what fits */}
        <span className="hidden sm:flex"><YearPickerChip /></span>
        <NotificationBell />
        <PaintDrops className={`${iconBtn} max-sm:!hidden`} />
        {/* the brass lamp hangs from the top edge of the bar; pull its chain for dark/light */}
        <span className="relative -my-px flex self-stretch"><LightSwitch /></span>
        <span aria-hidden className="mx-1.5 hidden h-5 w-px bg-parchment/10 sm:block" />
        <span className="flex h-11 w-9 shrink-0 items-center justify-center">
          <UserButton
            appearance={{
              elements: {
                avatarBox: 'size-7 rounded-full',
                userButtonTrigger: 'rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50',
              },
            }}
          />
        </span>
      </div>
    </header>
  )
}
