import type { ReactNode } from 'react'

/** The plain surface, same shape as the design system's Panel. */
export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      data-fx=""
      className={`min-w-0 rounded-xl border border-gold/15 bg-surface-solid p-4 transition-colors duration-200 sm:p-5 ${onClick ? 'cursor-pointer hover:border-gold/40' : ''} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick() } } : undefined}
    >
      {children}
    </div>
  )
}
