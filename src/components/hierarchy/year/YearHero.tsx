'use client'

import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, Pencil } from 'lucide-react'
import { Button, Field, Sheet, cx, inputClass } from '@/components/ds'
import { WorkClock } from '@/components/ui/WorkClock'
import { YearDropdownFloating } from '@/components/ui/YearPicker'
import { useHierarchyStore, type Item } from '@/stores/hierarchyStore'

// Old seeded anchors such as "Proverbs 16:3" are bare references, not something to read here.
const isBibleRef = (s: string) => /^\d?\s?[A-Za-z]+\s\d+:\d+$/i.test(s.trim())

/** The year, its name and question, and how far along it is. Tap the year to switch, the pencil to edit. */
export function YearHero({ yearItem, activeYear, score, gone, brief = false }: {
  yearItem: Item
  activeYear: number
  score: number
  /** 0–100: how much of that year has passed. */
  gone: number
  /** Year, name and score only, so the view under it starts higher. */
  brief?: boolean
}) {
  const updateItem = useHierarchyStore((s) => s.updateItem)
  const [menu, setMenu] = useState(false)
  const [edit, setEdit] = useState<{ theme: string; focus: string; anchor: string } | null>(null)
  const trigger = useRef<HTMLSpanElement>(null)
  const anchor = yearItem.anchorScripture && !isBibleRef(yearItem.anchorScripture) ? yearItem.anchorScripture.trim() : ''
  const open = () => setEdit({ theme: yearItem.theme ?? '', focus: yearItem.focusQuestion ?? '', anchor })
  const blank = !yearItem.theme && !yearItem.focusQuestion && !anchor

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!edit) return
    const theme = edit.theme.trim(), text = edit.anchor.trim()
    updateItem(yearItem.id, {
      theme: theme || null,
      title: theme ? `${activeYear} · ${theme}` : String(activeYear),
      focusQuestion: edit.focus.trim() || null,
      ...(text !== anchor ? { anchorScripture: text || null } : {}),
    })
    setEdit(null)
  }

  return (
    <header data-noreveal className="rounded-2xl border border-gold/15 bg-surface-solid p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <span ref={trigger} className="relative inline-block">
            <button type="button" onClick={() => setMenu((o) => !o)} aria-haspopup="menu" aria-expanded={menu} aria-label={`Year ${activeYear}, switch year`}
              className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
              <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] font-bold leading-none tabular-nums">{activeYear}</h1>
              <motion.span aria-hidden animate={{ rotate: menu ? 180 : 0 }}><ChevronDown className="h-5 w-5 text-gold" /></motion.span>
            </button>
          </span>
          {yearItem.theme && <p className="mt-1 text-lg font-semibold leading-snug">{yearItem.theme}</p>}
          {!brief && yearItem.focusQuestion && <p className="mt-1.5 text-[15px] leading-snug text-parchment/80">{yearItem.focusQuestion}</p>}
          {!brief && anchor && <p className="mt-1.5 text-[15px] italic leading-snug text-parchment/70">{anchor}</p>}
        </div>
        <div className="shrink-0"><WorkClock size={brief ? 72 : 104} progress={Math.min(100, Math.max(0, score))} primary={String(Math.round(score))} ringLabel="YEAR" /></div>
      </div>
      <div className={cx('mt-3 items-center gap-3 border-t border-parchment/[0.07] pt-3', brief ? 'hidden' : 'flex')}>
        <p className="min-w-0 flex-1 text-sm text-parchment/70">{gone >= 100 ? 'This year is complete' : gone <= 0 ? 'This year has not started' : <><b className="font-semibold text-parchment">{Math.round(gone)}%</b> of the year gone, <b className="font-semibold text-parchment">{Math.round(score)}%</b> of the plan done</>}</p>
        <Button size="sm" variant="ghost" icon={Pencil} onClick={open}>{blank ? 'Name the year' : 'Edit'}</Button>
      </div>

      <AnimatePresence>{menu && <YearDropdownFloating anchor={trigger} onClose={() => setMenu(false)} />}</AnimatePresence>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={`About ${activeYear}`}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Name or theme"><input autoFocus value={edit.theme} onChange={(e) => setEdit({ ...edit, theme: e.target.value })} placeholder="The Foundation Year" maxLength={80} className={inputClass} /></Field>
            <Field label="The question it should answer"><input value={edit.focus} onChange={(e) => setEdit({ ...edit, focus: e.target.value })} placeholder="What would make this year count?" maxLength={200} className={inputClass} /></Field>
            <Field label="A line to come back to"><input value={edit.anchor} onChange={(e) => setEdit({ ...edit, anchor: e.target.value })} placeholder="A quote or verse" maxLength={240} className={inputClass} /></Field>
            <Button type="submit" variant="primary" className="w-full">Save</Button>
          </form>
        )}
      </Sheet>
    </header>
  )
}
