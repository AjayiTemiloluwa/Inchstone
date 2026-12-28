'use client'

/**
 * Inchstone v3 page system: the one set of building blocks every screen is
 * laid out with, so the app reads as one instrument rather than eleven pages.
 *
 *   <Page>            width cap + vertical rhythm (48px between sections, 24px on phones)
 *   <PageHeader>      mono eyebrow, Playfair title, one-line subline, actions on the right
 *   <Section>         labeled hairline header + body; the only way a page is divided
 *   <Panel>           the one surface: 12px radius, solid surface, hairline when `bordered`
 *   <StatGrid/Stat>   ledger figures: mono eyebrow, tabular display numeral, quiet caption
 *   <EmptyState>      work-clock glyph at 40px (style guide section 6), one line + optional action
 *   <Skeleton>        hairline block in gold-dim at 8% (spec E), never a shimmer bar
 *   <Field>           label + control pair for forms and settings rows
 *
 * Tokens only (ink / parchment / gold / gold-dim / ember / moss and the --text-* scale),
 * no hardcoded colors, so both themes keep working.
 */
import type { ElementType, ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { WorkClock } from '@/components/ui/WorkClock'
import { RevealLines } from '@/components/ui/motion'
import { routeMeta } from './nav'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export type PageWidth = 'narrow' | 'default' | 'wide' | 'full'
const WIDTH: Record<PageWidth, string> = {
  narrow: 'max-w-[720px]',
  default: 'max-w-[1040px]',
  wide: 'max-w-[1280px]',
  full: 'max-w-none',
}

export function Page({ children, width = 'default', className }: { children: ReactNode; width?: PageWidth; className?: string }) {
  return <div className={cx('mx-auto w-full min-w-0 space-y-6 sm:space-y-8 lg:space-y-10', WIDTH[width], className)}>{children}</div>
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
  wideActions,
  className,
}: {
  /** Mono kicker above the title, e.g. "Week 44 · Oct 27 – Nov 2". */
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** Primary/secondary buttons; they wrap under the title on phones. */
  actions?: ReactNode
  /** The actions are hidden on phones, where the page offers them elsewhere. */
  wideActions?: boolean
  /** A small trailing read (count, date range) beside the title. */
  meta?: ReactNode
  className?: string
}) {
  // Wide screens: a small label strip over a hairline, a clear title, one line on what the page is
  // for. Phones: no box, no explanation, and no title when the bar above already says it, so the
  // page's real content starts at the top of the first screen.
  const bar = routeMeta(usePathname()).title
  const repeated = typeof title === 'string' && title === bar
  const bare = repeated && (!actions || wideActions)
  return (
    <header data-noreveal data-sig="head" className={cx(bare && 'page-bare sr-only sm:not-sr-only', 'page-head relative sm:overflow-hidden sm:rounded-xl sm:border sm:border-gold/15 sm:bg-surface-solid sm:p-6', className)}>
      {(eyebrow || meta) && (
        <div className={cx('relative', repeated ? 'hidden sm:flex' : 'flex', 'flex-wrap items-center justify-between gap-x-6 gap-y-1 sm:border-b sm:border-parchment/[0.07] sm:pb-3')}>
          {eyebrow ? <div className="min-w-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-parchment/60 sm:tracking-[0.2em]">{eyebrow}</div> : <span />}
          {meta && <div className="shrink-0 font-mono text-[11px] tabular-nums text-parchment/60">{meta}</div>}
        </div>
      )}
      <div className={cx('relative flex flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:gap-y-4 lg:items-end', !!(eyebrow || meta) && (repeated ? 'sm:mt-5' : 'mt-1.5 sm:mt-5'))}>
        <div className={cx('min-w-0 sm:flex-1', repeated ? 'contents sm:block' : 'flex-[1_1_12rem]')}>
          <h1 className={cx(repeated && 'sr-only sm:not-sr-only', "font-display text-[clamp(1.6rem,3.4vw,2.6rem)] font-bold leading-[1.1] tracking-[-0.01em] text-parchment")}>
            {typeof title === 'string' ? <RevealLines key={title} delay={60} lines={[title]} /> : title}
          </h1>
          {description && (
            <div className="mt-2 hidden max-w-[60ch] text-body text-parchment/60 sm:block">{description}</div>
          )}
        </div>
        {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

export function Section({
  title,
  action,
  children,
  id,
  as: Tag = 'section',
  className,
  description,
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  id?: string
  as?: ElementType
  className?: string
  description?: ReactNode
}) {
  const headingId = id ? `${id}-title` : undefined
  return (
    <Tag id={id} aria-labelledby={title && headingId ? headingId : undefined} className={cx('min-w-0', className)}>
      {title && (
        // Above the panels below it: a panel leaning toward the pointer (MotionFx tilt) must never cover its heading.
        <div className="relative z-[2] mb-3 flex items-center gap-2 sm:gap-3">
          <h2 id={headingId} className="min-w-0 text-[15px] font-semibold text-parchment sm:text-base">{title}</h2>
          <span aria-hidden="true" className="h-px min-w-2 flex-1 sm:bg-parchment/[0.07]" />
          {action && <div className="flex min-w-0 shrink-0 flex-wrap justify-end items-center gap-2">{action}</div>}
        </div>
      )}
      {description && <p className="-mt-2 mb-3 text-caption text-parchment/60">{description}</p>}
      {children}
    </Tag>
  )
}

type PanelProps = {
  children: ReactNode
  className?: string
  /** Hairline border: on by default for cards that sit against other cards (spec A). */
  bordered?: boolean
  padded?: boolean
  interactive?: boolean
  as?: ElementType
  onClick?: () => void
  id?: string
  role?: string
  'aria-label'?: string
}

export function Panel({ children, className, bordered = true, padded = true, interactive = false, as: Tag = 'div', onClick, ...rest }: PanelProps) {
  const clickable = interactive || !!onClick
  return (
    <Tag
      data-fx=""
      onClick={onClick}
      tabIndex={onClick && Tag === 'div' ? 0 : undefined}
      // Only the panel's own focus activates it, so Space/Enter inside a nested input or button keeps working.
      onKeyDown={onClick && Tag === 'div' ? (e: React.KeyboardEvent) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}
      className={cx(
        'min-w-0 rounded-xl bg-surface-solid',
        bordered && 'border border-gold/15',
        padded && 'p-4 sm:p-6',
        clickable && 'cursor-pointer transition-colors duration-200 hover:border-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function StatGrid({ children, cols = 4, className }: { children: ReactNode; cols?: 2 | 3 | 4; className?: string }) {
  const grid = cols === 2 ? 'sm:grid-cols-2' : cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'
  // 2x2 on phones (spec D6): figures stay paired instead of a long vertical list.
  return <div className={cx('grid grid-cols-2 gap-3 sm:gap-4', grid, className)}>{children}</div>
}

export type Tone = 'neutral' | 'gold' | 'moss' | 'ember'
export const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-parchment',
  gold: 'text-gold',
  moss: 'text-moss',
  ember: 'text-ember',
}

export function Stat({
  label,
  value,
  caption,
  tone = 'neutral',
  icon: Icon,
  className,
}: {
  label: ReactNode
  value: ReactNode
  caption?: ReactNode
  tone?: Tone
  icon?: ElementType
  className?: string
}) {
  return (
    <Panel className={cx('flex flex-col gap-2 !p-4 sm:gap-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] font-medium text-parchment/65">{label}</p>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-gold-dim" strokeWidth={1.5} aria-hidden="true" />}
      </div>
      <p className={cx('text-[1.6rem] font-bold leading-none tracking-[-0.02em] tabular-nums sm:text-[2rem]', TONE_TEXT[tone])}>{value}</p>
      {caption && <div className="text-caption text-parchment/60">{caption}</div>}
    </Panel>
  )
}

export function EmptyState({ title, body, action, className }: { title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center gap-3 rounded-xl border border-dashed border-gold/20 px-5 py-8 text-center sm:py-10', className)}>
      <WorkClock size={40} progress={0} className="opacity-40" />
      <p className="text-heading text-parchment/80">{title}</p>
      {body && <p className="max-w-[44ch] text-body text-parchment/60">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx('soft-pulse rounded-xl bg-parchment/[0.06]', className)} />
}

/** Thin progress bar in token colours (replaces the legacy glow ProgressBar). */
export function Meter({ value, tone = 'gold', label, className }: { value: number; tone?: Tone; label?: string; className?: string }) {
  const pct = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0))
  const fill = tone === 'moss' ? 'bg-moss' : tone === 'ember' ? 'bg-ember' : tone === 'neutral' ? 'bg-parchment/60' : 'bg-gold'
  return (
    <div
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuenow={label ? Math.round(pct) : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      className={cx('h-[3px] w-full overflow-hidden rounded-full bg-gold/10', className)}
    >
      <div className={cx('h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none', fill)} style={{ width: pct + '%' }} />
    </div>
  )
}

/** Label + control pair for forms and settings rows. */
export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-parchment/70">{label}</span>
      {children}
      {hint && <span className="text-caption text-parchment/60">{hint}</span>}
    </label>
  )
}
