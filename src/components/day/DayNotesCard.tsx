'use client'

import { BookOpen, Plus, StickyNote } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { DayNote } from './types'

export function DayNotesCard({
  notes,
  onAdd,
  onEdit,
}: {
  notes: DayNote[]
  onAdd: () => void
  onEdit: (note: DayNote) => void
}) {
  return (
<Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <StickyNote className="w-5 h-5 text-gold" />
            <h2 className="text-xl font-display font-bold text-ink">Notes</h2>
          </div>
          <button
            onClick={onAdd}
            data-cursor="Jot a note"
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-gold/25 px-3 text-sm font-semibold text-gold transition hover:bg-gold/10 pointer-fine:min-h-9"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add note</span>
          </button>
        </div>
        {notes.length === 0 ? (
          <p className="text-xs text-parchment/60 text-center py-4">No notes for this day yet.</p>
        ) : (
          <div className="space-y-3">
            {notes.map(note => (
              <div key={note.id} className="bg-black/20 border border-white/10 rounded-xl p-4 hover:border-gold/50 transition-all">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-sm text-ink break-words">{note.title}</h4>
                    <div
                      className="text-xs text-parchment/70 mt-1 prose prose-sm max-w-none line-clamp-2"
                      dangerouslySetInnerHTML={{ __html: note.content }}
                    />
                    <p className="text-[12px] text-parchment/60 mt-2 font-mono">
                      {new Date(note.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center space-x-1 ml-3">
                    <button
                      onClick={() => onEdit(note)}
                      className="p-2 sm:p-1.5 hover:bg-mist rounded transition text-parchment/60 hover:text-gold"
                      title="Edit note"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
  )
}
