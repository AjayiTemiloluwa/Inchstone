'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { useDialog } from '@/components/ui/useDialog'
import { OPEN_ASSISTANT, OPEN_COMMAND } from '@/lib/uiEvents'

interface Command {
  id: string
  label: string
  hint?: string
  icon: string
  action: (router: ReturnType<typeof useRouter>) => void
  keywords?: string
}

const NAV: Array<Omit<Command, 'action'>> = [
  { id: 'dashboard', label: 'Dashboard', icon: '🕰️', keywords: 'home today clock work' },
  { id: 'year', label: 'Year view', icon: '🗓️', keywords: 'annual quarters months' },
  { id: 'calendar', label: 'Calendar', icon: '📅', keywords: 'month weeks schedule' },
  { id: 'day-today', label: 'Open today', hint: format(new Date(), 'EEE, MMM d'), icon: '☀️', keywords: 'day deeds habits now' },
  { id: 'week', label: 'This week', icon: '🗒️', keywords: 'seven days plan' },
  { id: 'habits', label: 'Habits', icon: '✅', keywords: 'streak tracker graph check in heatmap' },
  { id: 'plans', label: 'Long-term plans', icon: '🎯', keywords: 'goals decades milestones' },
  { id: 'challenge', label: 'Challenge bottles', icon: '🧪', keywords: 'bottles pour challenge' },
  { id: 'challenge/applications', label: 'Application Tracker', icon: '📋', keywords: 'scholarship job school grant visa deadline excel' },
  { id: 'challenge/learning', label: 'Learning Lab', icon: '🎓', keywords: 'study learn flashcards course exam notes' },
  { id: 'transactions', label: 'Transactions', icon: '🧾', keywords: 'money income expense ledger' },
  { id: 'assistant', label: 'Ask the assistant', icon: '✨', keywords: 'ai chat help question report' },
  { id: 'finance', label: 'Finance & Budgeting', icon: '💰', keywords: 'money purses budget ledger transactions' },
  { id: 'notes', label: 'Notes', icon: '📝', keywords: 'journal writing' },
  { id: 'reviews', label: 'Periodic Reviews', icon: '🔁', keywords: 'weekly monthly reflection mood' },
  { id: 'reports', label: 'Reports', icon: '📈', keywords: 'analytics progress' },
  { id: 'partners', label: 'Partners', icon: '🤝', keywords: 'accountability shared' },
  { id: 'settings', label: 'Settings', icon: '⚙️', keywords: 'preferences config' },
]

export function CommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const commands: Command[] = NAV.map(c => ({
    ...c,
    action: (r) => {
      if (c.id === 'day-today') r.push(`/day/${format(new Date(), 'yyyy-MM-dd')}`)
      else if (c.id === 'assistant') window.dispatchEvent(new Event(OPEN_ASSISTANT))
      else r.push(`/${c.id}`)
    },
  }))

  const filtered = commands.filter(c => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (c.label + ' ' + (c.keywords || '')).toLowerCase().includes(q)
  })

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }, [])

  const run = useCallback((cmd: Command | undefined) => {
    if (!cmd) return
    close()
    cmd.action(router)
  }, [close, router])

  // Global shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(o => !o)
        setQuery('')
        setActive(0)
      }
    }
    const onOpen = () => { setOpen(true); setQuery(''); setActive(0) }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_COMMAND, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_COMMAND, onOpen)
    }
  }, [])

  // Escape, focus trap, focus-in on open and focus restore on close
  const dialogRef = useDialog<HTMLDivElement>(open, close)

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, filtered.length])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center pt-[8dvh] sm:pt-[12vh] px-3 sm:px-4 bg-ink/70 backdrop-blur-sm"
      onClick={close}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        tabIndex={-1}
        className="w-full max-w-lg rounded-xl border border-gold-dim/25 bg-surface-solid shadow-2xl shadow-black/50 overflow-hidden animate-fadeIn"
        onClick={e => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, filtered.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)) }
          if (e.key === 'Enter') { e.preventDefault(); run(filtered[active]) }
        }}
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4">
          <span className="text-parchment/65 text-sm">⌘</span>
          <input
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            placeholder="Where to?"
            className="flex-1 bg-transparent py-3.5 text-sm text-parchment placeholder:text-parchment/50 focus:outline-none"
          />
          <kbd className="rounded border border-white/10 bg-black/20 px-1.5 py-0.5 font-mono text-[12px] text-parchment/65">esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[min(50dvh,24rem)] overflow-y-auto p-2" data-lenis-prevent>
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-parchment/65">No matches for “{query}”</p>
          ) : (
            filtered.map((cmd, i) => (
              <button
                key={cmd.id}
                data-active={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => run(cmd)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                  i === active ? 'bg-gold/15 text-parchment' : 'text-parchment/70 hover:bg-white/5'
                }`}
              >
                <span className="text-base w-6 text-center shrink-0">{cmd.icon}</span>
                <span className="flex-1 text-sm font-medium truncate">{cmd.label}</span>
                {cmd.hint && <span className="font-mono text-[12px] text-parchment/65 shrink-0">{cmd.hint}</span>}
                {i === active && <span className="font-mono text-[12px] text-gold shrink-0">↵</span>}
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2">
          <p className="font-mono text-[12px] text-parchment/65">↑↓ navigate · ↵ open</p>
          <p className="font-mono text-[12px] text-parchment/65">Inchstone</p>
        </div>
      </div>
    </div>
  )
}