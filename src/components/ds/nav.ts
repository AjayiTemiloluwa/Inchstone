// Inchstone v3 navigation: the single list the sidebar, bottom nav and top bar
// all read, grouped by what the user is doing rather than alphabetically.
import {
  Activity,
  BarChart3,
  Calendar,
  CalendarDays,
  CalendarRange,
  DollarSign,
  FileText,
  FlaskConical,
  Home,
  Settings,
  Target,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavLink {
  name: string
  /** Short label for the mobile tab bar. */
  short?: string
  href: string
  icon: LucideIcon
  /** Cursor hint (data-cursor) and the More-sheet subline. */
  hint: string
  desc: string
}

export interface NavGroup {
  label: string
  links: NavLink[]
}

// Three sections, each a clear job (Dec 2026 tidy-up): what to do now, what you're aiming
// for, and the rest of life. Fewer headings, so every page fits without scrolling.
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Daily',
    links: [
      { name: 'Home', short: 'Home', href: '/dashboard', icon: Home, hint: 'What to do today', desc: 'Today at a glance' },
      { name: 'Week', short: 'Week', href: '/week', icon: CalendarRange, hint: 'Seven days at a glance', desc: 'Plan and review the current week' },
      { name: 'Habits', href: '/habits', icon: Activity, hint: 'Check in and see your streaks', desc: 'Check in, streaks and graphs' },
      { name: 'Calendar', href: '/calendar', icon: CalendarDays, hint: 'Every day, month by month', desc: 'Every day, month by month' },
    ],
  },
  {
    label: 'Goals',
    links: [
      { name: 'Year', short: 'Year', href: '/year', icon: Calendar, hint: 'The year at a glance', desc: 'Quarters, months and habits for the year' },
      { name: 'Long-term plans', href: '/plans', icon: Target, hint: 'Goals for years ahead', desc: 'Goals across months, years and decades' },
      { name: 'Challenges', href: '/challenge', icon: FlaskConical, hint: 'Bottles, applications, learning', desc: 'Challenge bottles, applications and learning' },
    ],
  },
  {
    label: 'Life',
    links: [
      { name: 'Finance', href: '/finance', icon: DollarSign, hint: 'Money in and out', desc: 'Purses, budgets and transactions' },
      { name: 'Notes', href: '/notes', icon: FileText, hint: 'Notes and journal', desc: 'Notes and journal entries' },
      { name: 'Partners', href: '/partners', icon: Users, hint: 'Your accountability people', desc: 'Accountability partners and messages' },
      { name: 'Reports', href: '/reports', icon: BarChart3, hint: 'How you are doing', desc: 'Progress reports and analytics' },
    ],
  },
]

export const SETTINGS_LINK: NavLink = { name: 'Settings', href: '/settings', icon: Settings, hint: 'Make it yours', desc: 'App settings and preferences' }

export const ALL_LINKS: NavLink[] = [...NAV_GROUPS.flatMap((g) => g.links), SETTINGS_LINK]

/** Tabs on the mobile bar; everything else lives in the More sheet. */
// Two either side of the add button: Home, Calendar | + | Finance, More.
export const MOBILE_TABS = ['/dashboard', '/calendar', '/finance']

/** Pages reached by drilling down, which are not in the nav. */
const DRILL_TITLES: Record<string, { title: string; group: string }> = {
  day: { title: 'Day', group: 'Daily' },
  week: { title: 'Week', group: 'Daily' },
  month: { title: 'Month', group: 'Goals' },
  quarter: { title: 'Quarter', group: 'Goals' },
  goal: { title: 'Goal', group: 'Goals' },
  transactions: { title: 'Transactions', group: 'Life' },
  reviews: { title: 'Reviews', group: 'Life' },
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(href + '/')
}

/** Title and group for the current route, for the top bar. */
const CHALLENGE_ROOMS: Record<string, string> = {
  '/challenge/applications': 'Application Tracker',
  '/challenge/opportunities': 'Opportunity Scout',
  '/challenge/learning': 'Learning Lab',
}

export function routeMeta(pathname: string): { title: string; group?: string } {
  // a Challenge room shows its own name, not just "Challenges"
  const room = Object.keys(CHALLENGE_ROOMS).find((h) => isNavActive(pathname, h))
  if (room) return { title: CHALLENGE_ROOMS[room], group: 'Challenges' }
  for (const g of NAV_GROUPS) {
    const hit = g.links.find((l) => isNavActive(pathname, l.href))
    if (hit) return { title: hit.name, group: g.label }
  }
  if (isNavActive(pathname, SETTINGS_LINK.href)) return { title: 'Settings' }
  const seg = pathname.split('/').filter(Boolean)[0] ?? 'dashboard'
  const drill = DRILL_TITLES[seg]
  if (drill) return drill
  return { title: seg.charAt(0).toUpperCase() + seg.slice(1) }
}
