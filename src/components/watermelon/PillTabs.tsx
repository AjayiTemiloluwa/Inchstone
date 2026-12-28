'use client'

import { useId, type ReactNode } from 'react'
import { motion, LayoutGroup } from 'motion/react'

/**
 * Adapted from Watermelon UI's "continuous-tabs" (ui.watermelon.sh):
 * the active pill slides between options on a spring. Made controlled,
 * coloured with Inchstone's tokens, given icons, and sized for the toolbar.
 */
export function PillTabs<T extends string>({
    tabs,
    value,
    onChange,
    label,
}: {
    tabs: { id: T; label: string; icon?: ReactNode }[]
    value: T
    onChange: (id: T) => void
    label: string
}) {
    const group = useId()
    return (
        <LayoutGroup id={group}>
            <div role="tablist" aria-label={label} className="relative inline-flex items-center gap-0.5 rounded-xl border border-gold/15 bg-surface-solid p-1">
                {tabs.map((tab) => {
                    const active = value === tab.id
                    return (
                        <button
                            key={tab.id}
                            role="tab"
                            aria-selected={active}
                            onClick={() => onChange(tab.id)}
                            className="relative min-h-10 rounded-lg px-3.5 py-2 text-xs pointer-fine:min-h-0 font-bold outline-none focus-visible:ring-2 focus-visible:ring-gold/50 sm:py-1.5"
                        >
                            {active && (
                                <motion.span
                                    layoutId="pill"
                                    transition={{ type: 'spring', stiffness: 380, damping: 30, mass: 0.9 }}
                                    className="absolute inset-0 rounded-lg bg-gold"
                                />
                            )}
                            <span className={`relative z-10 inline-flex items-center gap-1 transition-colors duration-200 ${active ? 'text-ink' : 'text-parchment/60 hover:text-parchment'}`}>
                                {tab.icon}
                                {tab.label}
                            </span>
                        </button>
                    )
                })}
            </div>
        </LayoutGroup>
    )
}
