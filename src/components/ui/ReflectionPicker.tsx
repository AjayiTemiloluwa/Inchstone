'use client'

import { useCallback, useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useToast } from '@/components/ui/ToastProvider'

export interface SavedReflection {
  id: string
  itemId: string | null
  timePeriod: string
  periodKey: string
  content: string
  createdAt: string
  updatedAt: string
  item: { id: string; title: string; layer: number } | null
}

interface ReflectionPickerProps {
  timePeriod: 'day' | 'week' | 'month' | 'quarter' | 'year'
  periodKey: string
  itemId?: string | null
  onSelect: (content: string) => void
  onSaved?: (reflection: SavedReflection) => void
  className?: string
}

async function fetchReflectionList(timePeriod: string, periodKey: string): Promise<SavedReflection[] | null> {
  try {
    const url = new URL('/api/reflections', window.location.origin)
    url.searchParams.set('timePeriod', timePeriod)
    url.searchParams.set('periodKey', periodKey)
    const res = await fetch(url.toString())
    if (!res.ok) return null
    const data = await res.json()
    return data.reflections || []
  } catch (e) {
    console.error('Failed to fetch reflections', e)
    return null
  }
}

export function ReflectionPicker({
  timePeriod,
  periodKey,
  itemId,
  onSelect,
  onSaved,
  className = '',
}: ReflectionPickerProps) {
  const [reflections, setReflections] = useState<SavedReflection[]>([])
  // Which period the current `reflections` belong to; loading is derived from it
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const periodId = `${timePeriod}:${periodKey}`
  const loading = loadedKey !== periodId
  const [creating, setCreating] = useState(false)
  const [newContent, setNewContent] = useState('')
  const [saving, setSaving] = useState(false)
  const { showToast } = useToast()

  // Reload after a failed delete (resolves to the list, or null on failure)
  const refetch = useCallback(
    () => fetchReflectionList(timePeriod, periodKey).then(list => { if (list) setReflections(list) }),
    [timePeriod, periodKey],
  )

  useEffect(() => {
    let cancelled = false
    fetchReflectionList(timePeriod, periodKey).then(list => {
      if (cancelled) return
      if (list) setReflections(list)
      setLoadedKey(`${timePeriod}:${periodKey}`)
    })
    return () => {
      cancelled = true
    }
  }, [timePeriod, periodKey])

  const handleSelect = (content: string) => {
    onSelect(content)
  }

  const handleSaveNew = async () => {
    const content = newContent.trim()
    if (!content || saving) return
    if (!itemId) { showToast('Could not save that reflection', 'error'); return }
    setSaving(true)
    try {
      const res = await fetch('/api/reflections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId,
          timePeriod,
          periodKey,
          content,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        console.error('Failed to save reflection template:', data.error)
        showToast('Could not save that reflection', 'error')
        return
      }
      const data = await res.json()
      setNewContent('')
      setCreating(false)
      setReflections(prev => [data.reflection, ...prev])
      onSaved?.(data.reflection)
    } catch (e) {
      console.error('Failed to save reflection template', e)
      showToast('Could not save that reflection', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setReflections(prev => prev.filter(r => r.id !== id))
    try {
      const res = await fetch(`/api/reflections/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        showToast('Could not delete that reflection', 'error')
        await refetch()
      }
    } catch {
      showToast('Could not delete that reflection', 'error')
      await refetch()
    }
  }

  if (loading) {
    return (
      <div className={`flex items-center gap-2 text-[12px] text-parchment/60 ${className}`}>
        <span className="text-parchment/60 animate-pulse">●</span>
        <span className="text-parchment/60">Loading saved reflections…</span>
      </div>
    )
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-semibold text-parchment/75">
          Saved reflections
        </span>
        {creating ? (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <textarea
              value={newContent}
              onChange={e => setNewContent(e.target.value)}
              autoFocus
              aria-label="New reflection"
              placeholder="Something to reuse…"
              className="w-full min-w-0 sm:w-64 h-11 bg-parchment/[0.05] border border-parchment/15 rounded-lg px-3 py-2.5 text-base sm:text-sm text-parchment placeholder:text-parchment/50 focus:outline-none focus:ring-2 focus:ring-gold/30 resize-none"
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setCreating(false)
                  setNewContent('')
                  return
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void handleSaveNew()
                }
              }}
            />
            <button
              onClick={handleSaveNew}
              disabled={!newContent.trim() || saving}
              className="min-h-11 px-3 text-sm font-semibold bg-gold/10 text-gold rounded-lg border border-gold/30 hover:bg-gold/20 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              Save
            </button>
          </div>
        ) : (
          <button
            onClick={() => setCreating(true)}
            className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-gold hover:bg-gold/10"
          >
            <Plus className="w-4 h-4 shrink-0" /> Add new
          </button>
        )}
      </div>

      {reflections.length === 0 && !creating && (
        <p className="text-sm text-parchment/65">None yet. Add one to reuse it later.</p>
      )}

      <div className="space-y-1">
        {reflections.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between gap-1 rounded-lg border border-parchment/10 pr-1 transition hover:border-gold/30"
          >
            <button type="button" onClick={() => handleSelect(r.content)} className="min-h-11 min-w-0 flex-1 break-words px-3 py-2 text-left text-sm leading-snug text-parchment">{r.content}</button>
            <div className="flex items-center gap-1 shrink-0">
              <span
                className="text-[12px] font-mono text-parchment/60"
                title={new Date(r.updatedAt).toLocaleString()}
              >
                {new Date(r.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              <button
                type="button"
                onClick={() => { void handleDelete(r.id) }}
                className="grid h-11 w-11 place-items-center rounded-lg text-parchment/60 transition hover:bg-ember/15 hover:text-ember"
                aria-label="Delete this reflection"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
