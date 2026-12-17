'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeftRight, BookOpenCheck, ChevronRight, ClipboardList, FlaskConical, GraduationCap, LayoutGrid, Radar, Search, Sparkles, Sun, X,
  type LucideIcon,
} from 'lucide-react'
import { ALL_LINKS, MOBILE_TABS, NAV_GROUPS, SETTINGS_LINK, isNavActive, type NavLink } from '@/components/ds/nav'
import { useDialog } from '@/components/ui/useDialog'
import { openAssistant, openCommand } from '@/lib/uiEvents'
import { useUnread } from '@/lib/useUnread'

/**
 * Phone navigation (v5).
 *
 * The dock: five equal slots in one flat bar, Home · Calendar · Assistant ·
 * Finance · More. The assistant sits inside the bar (it no longer rises over
 * it), and every tab is a real link.
 *
 * Getting stuck can't happen: if a tap hasn't changed the page within
 * 2.5 s (a stalled client-side navigation), the app loads the page directly.
 *
 * More: every page in the app, as a grouped list (icon · name · what it is),
 * including the pages that only had a way in from elsewhere: Today, the four
 * Challenge rooms, Transactions and Reviews.
 */
type Row = { name: string; href: string; icon: LucideIcon; hint: string }

const todayHref = () => {
  const d = new Date()
  return `/day/${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const row = (l: NavLink): Row => ({ name: l.name, href: l.href, icon: l.icon, hint: l.desc })

function sheetGroups(): { label: string; rows: Row[] }[] {
  const g = (label: string) => NAV_GROUPS.find((x) => x.label === label)?.links ?? []
  return [
    { label: 'Daily', rows: [{ name: 'Today', href: todayHref(), icon: Sun, hint: 'Your deeds for today' }, ...g('Daily').map(row)] },
    { label: 'Goals', rows: g('Goals').filter((l) => l.href !== '/challenge').map(row) },
    {
      label: 'Challenges',
      rows: [
        { name: 'Bottles', href: '/challenge', icon: FlaskConical, hint: 'Your challenge bottles' },
        { name: 'Application Tracker', href: '/challenge/applications', icon: ClipboardList, hint: 'Applications and deadlines' },
        { name: 'Opportunity Scout', href: '/challenge/opportunities', icon: Radar, hint: 'Scholarships, jobs and grants found for you' },
        { name: 'Learning Lab', href: '/challenge/learning', icon: GraduationCap, hint: 'What you are learning' },
      ],
    },
    {
      label: 'Life',
      rows: [
        ...g('Life').filter((l) => l.href === '/finance').map(row),
        { name: 'Transactions', href: '/transactions', icon: ArrowLeftRight, hint: 'Every payment in and out' },
        ...g('Life').filter((l) => l.href !== '/finance').map(row),
        { name: 'Reviews', href: '/reviews', icon: BookOpenCheck, hint: 'Look back on weeks and months' },
      ],
    },
    { label: 'App', rows: [row(SETTINGS_LINK)] },
  ]
}

/** the Challenges rooms count as Challenges, and /day counts as Today */
const rowActive = (pathname: string, href: string) =>
  href === '/challenge' ? pathname === '/challenge' : href.startsWith('/day/') ? pathname.startsWith('/day/') : isNavActive(pathname, href)

export function BottomNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [showMore, setShowMore] = useState(false)
  const unread = useUnread()
  const sheetRef = useDialog<HTMLDivElement>(showMore, () => setShowMore(false))
  const pending = useRef<{ href: string; timer: number } | null>(null)

  // the page changed: the navigation worked, so drop the safety net
  useEffect(() => {
    if (pending.current) { window.clearTimeout(pending.current.timer); pending.current = null }
    setShowMore(false)
  }, [pathname])

  /** client-side navigation, with a hard load if it stalls */
  const go = useCallback((href: string, e?: React.MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)) return
    e?.preventDefault()
    setShowMore(false)
    const target = new URL(href, window.location.href)
    if (target.pathname === window.location.pathname) return
    if (pending.current) window.clearTimeout(pending.current.timer)
    const timer = window.setTimeout(() => {
      if (window.location.pathname !== target.pathname) window.location.assign(target.pathname + target.search)
    }, 2500)
    pending.current = { href, timer }
    router.push(href)
  }, [router])

  const tabs = MOBILE_TABS.map((href) => ALL_LINKS.find((x) => x.href === href)!).map((l) => ({ name: l.short ?? l.name, href: l.href, icon: l.icon }))
  const groups = sheetGroups()
  const onTab = tabs.some((t) => isNavActive(pathname, t.href))

  const tab = ({ name, href, icon: Icon, active }: { name: string; href: string; icon: LucideIcon; active: boolean }) => (
    <Link
      key={href}
      href={href}
      prefetch
      onClick={(e) => go(href, e)}
      data-no-curtain
      aria-current={active ? 'page' : undefined}
      className="relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
    >
      {active && <motion.span layoutId="dock-active" aria-hidden className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-gold/[0.12]" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
      <Icon className={`relative h-5 w-5 ${active ? 'text-gold' : 'text-parchment/55'}`} strokeWidth={active ? 2 : 1.7} aria-hidden />
      <span className={`relative text-[10.5px] leading-none ${active ? 'font-semibold text-gold' : 'font-medium text-parchment/55'}`}>{name}</span>
    </Link>
  )

  return (
    <>
      <div className="lg:hidden pointer-events-none fixed inset-x-0 bottom-0 z-50 bg-gradient-to-t from-ink from-40% to-transparent px-3 pt-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.5rem)' }}>
        <nav aria-label="Primary" className="nav-panel pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center gap-1 rounded-[22px] p-1.5">
          {tab({ ...tabs[0], active: isNavActive(pathname, tabs[0].href) })}
          {tab({ ...tabs[1], active: isNavActive(pathname, tabs[1].href) })}

          {/* centre: the assistant, inside the bar */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={openAssistant}
              aria-label="Ask the assistant"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-ink shadow-[0_6px_18px_rgb(var(--gold-rgb)/0.35)] transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              <Sparkles className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden />
            </button>
          </div>

          {tab({ ...tabs[2], active: isNavActive(pathname, tabs[2].href) })}

          <button
            type="button"
            onClick={() => setShowMore(true)}
            aria-haspopup="dialog"
            aria-expanded={showMore}
            aria-label={unread > 0 ? `All pages, ${unread} unread messages` : 'All pages'}
            className="relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
          >
            {(!onTab || showMore) && <motion.span layoutId="dock-active" aria-hidden className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-gold/[0.12]" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
            <span className="relative">
              <LayoutGrid className={`h-5 w-5 ${!onTab || showMore ? 'text-gold' : 'text-parchment/55'}`} strokeWidth={1.7} aria-hidden />
              {unread > 0 && <span aria-hidden className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 font-mono text-[9px] font-bold text-ink">{unread}</span>}
            </span>
            <span className={`relative text-[10.5px] leading-none ${!onTab || showMore ? 'font-semibold text-gold' : 'font-medium text-parchment/55'}`}>More</span>
          </button>
        </nav>
      </div>

      {/* More: every page, grouped */}
      <AnimatePresence>
        {showMore && (
          <motion.div className="lg:hidden fixed inset-0 z-[60]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowMore(false)}>
            <div className="absolute inset-0 bg-ink/75" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="All pages"
              ref={sheetRef}
              tabIndex={-1}
              data-lenis-prevent
              className="nav-panel absolute inset-x-2 bottom-2 flex max-h-[88dvh] flex-col overflow-hidden rounded-3xl"
              initial={{ y: '105%' }}
              animate={{ y: 0 }}
              exit={{ y: '105%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 40, mass: 0.9 }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* header stays put while the list scrolls */}
              <div className="shrink-0 px-4 pt-2.5">
                <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-parchment/15" />
                <div className="flex items-center justify-between pb-3 pt-2">
                  <h2 className="font-display text-xl font-bold text-parchment">All pages</h2>
                  <button type="button" onClick={() => setShowMore(false)} aria-label="Close" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-parchment/55 hover:text-parchment">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 pb-3">
                  <button type="button" onClick={() => { setShowMore(false); openCommand() }} className="flex h-11 items-center gap-2.5 rounded-xl border border-parchment/10 bg-parchment/[0.03] px-3.5 text-sm text-parchment/70">
                    <Search className="h-4 w-4" aria-hidden /> Search
                  </button>
                  <button type="button" onClick={() => { setShowMore(false); openAssistant() }} className="flex h-11 items-center gap-2.5 rounded-xl bg-gold px-3.5 text-sm font-semibold text-ink">
                    <Sparkles className="h-4 w-4" aria-hidden /> Ask assistant
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}>
                <div className="space-y-4">
                  {groups.map((group) => (
                    <section key={group.label} aria-label={group.label}>
                      <p className="mb-1.5 px-1 font-mono text-[10px] uppercase tracking-[0.22em] text-parchment/40">{group.label}</p>
                      <ul className="divide-y divide-parchment/[0.06] overflow-hidden rounded-2xl border border-parchment/[0.08] bg-parchment/[0.02]">
                        {group.rows.map((r) => {
                          const Icon = r.icon
                          const active = rowActive(pathname, r.href)
                          return (
                            <li key={r.href}>
                              <Link
                                href={r.href}
                                onClick={(e) => go(r.href, e)}
                                data-no-curtain
                                aria-current={active ? 'page' : undefined}
                                className={`flex min-h-[56px] items-center gap-3 px-3 py-2 transition-colors active:bg-parchment/[0.06] ${active ? 'bg-gold/[0.08]' : ''}`}
                              >
                                <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-gold text-ink' : 'bg-gold/[0.08] text-gold'}`}>
                                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
                                  {r.href === '/partners' && unread > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 font-mono text-[9px] font-bold text-ink">{unread}</span>}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className={`block text-[14.5px] leading-tight ${active ? 'font-semibold text-gold' : 'font-medium text-parchment'}`}>{r.name}</span>
                                  <span className="block truncate text-[12px] leading-snug text-parchment/45">{r.hint}</span>
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-parchment/25" aria-hidden />
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
