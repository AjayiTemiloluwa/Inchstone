'use client'

import { useCallback, useId, useSyncExternalStore, type ElementType, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { cx } from './layout'

/**
 * The view switch: equal, thumb-sized segments that fill the width on phones, and a small pill
 * group on wide screens. Used wherever the same data has more than one view.
 */
export function ViewTabs<T extends string>({ tabs, value, onChange, label, className }: {
  tabs: { id: T; label: ReactNode; icon?: ElementType }[]
  value: T
  onChange: (id: T) => void
  label: string
  className?: string
}) {
  const id = useId()
  return (
    <div role="tablist" aria-label={label} className={cx('flex w-full items-stretch gap-0.5 rounded-xl bg-parchment/[0.06] p-1 sm:inline-flex sm:w-auto', className)}>
      {tabs.map(({ id: t, label: name, icon: Icon }) => {
        const on = t === value
        return (
          <button key={t} type="button" role="tab" aria-selected={on} onClick={() => onChange(t)}
            className={cx('relative flex min-h-11 min-w-0 flex-auto items-center justify-center gap-1.5 rounded-lg px-1 text-[13px] min-[370px]:px-1.5 min-[370px]:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 sm:min-h-9 sm:flex-none sm:px-4',
              on ? 'font-semibold text-parchment' : 'font-medium text-parchment/60 hover:text-parchment')}>
            {on && <motion.span layoutId={`tab-${id}`} aria-hidden className="absolute inset-0 rounded-lg border border-parchment/10 bg-surface-solid shadow-sm" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
            {Icon && <Icon className={cx('relative hidden h-4 w-4 sm:block', on && 'text-gold')} strokeWidth={1.8} aria-hidden />}
            <span className="relative truncate">{name}</span>
          </button>
        )
      })}
    </div>
  )
}

/** A choice kept on this device: the last view opens again next time. */
export function useStoredView<T extends string>(key: string, allowed: readonly T[], fallback: T): [T, (v: T) => void] {
  const subscribe = useCallback((cb: () => void) => {
    const on = (e: Event) => { if (!(e instanceof CustomEvent) || e.detail === key) cb() }
    window.addEventListener('storage', cb)
    window.addEventListener('inchstone:view', on)
    return () => { window.removeEventListener('storage', cb); window.removeEventListener('inchstone:view', on) }
  }, [key])
  const value = useSyncExternalStore(subscribe, () => {
    let v: string | null = null
    try { v = localStorage.getItem(key) } catch { /* private mode */ }
    return allowed.includes(v as T) ? (v as T) : fallback
  }, () => fallback)
  const set = useCallback((v: T) => {
    try { localStorage.setItem(key, v) } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent('inchstone:view', { detail: key }))
  }, [key])
  return [value, set]
}
