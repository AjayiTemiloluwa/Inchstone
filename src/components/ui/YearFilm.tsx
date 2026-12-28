'use client'

import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useHierarchyStore } from '@/stores/hierarchyStore'
import { format, eachDayOfInterval } from 'date-fns'
import { dayScoreOf, tasksByDay } from '@/components/day/dayTasks'
import { Play, Pause } from 'lucide-react'

interface DayFrame {
  date: Date
  label: string
  weekday: string
  pct: number
  done: number
  total: number
}

/**
 * YearFilm — plays your whole year like a film.
 * Pure-canvas frames driven by live Inchstone data (daily completion),
 * scrubbable via slider or horizontal drag, with autoplay.
 */
export function YearFilm({ year }: { year: number }) {
  const items = useHierarchyStore(s => s.items)
  const getFlatItems = useHierarchyStore(s => s.getFlatItems)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [moved, setIdx] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)

  // ── One frame per day, counted the way the Day page counts it ──
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getFlatItems reads the same tree
  const plan = useMemo(() => tasksByDay(getFlatItems()), [items])
  const frames: DayFrame[] = useMemo(() => eachDayOfInterval({ start: new Date(year, 0, 1), end: new Date(year, 11, 31) }).map(date => {
    const tasks = plan.get(format(date, 'yyyy-MM-dd')) ?? []
    return { date, label: format(date, 'MMMM d'), weekday: format(date, 'EEEE'), pct: dayScoreOf(tasks), done: tasks.filter(t => t.completed).length, total: tasks.length }
  }), [plan, year])

  const totalFrames = Math.max(frames.length, 1)
  // Opens on the first day that had a plan, not on an empty 1 January.
  const opening = Math.max(0, frames.findIndex(f => f.total > 0))
  const idx = moved ?? opening

  // ── Canvas painter ──
  const paint = useCallback((i: number) => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const frame = frames[Math.min(i, frames.length - 1)]
    if (!frame) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const W = wrap.clientWidth
    const H = 300
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr
      canvas.height = H * dpr
      canvas.style.width = `${W}px`
      canvas.style.height = `${H}px`
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const css = getComputedStyle(document.documentElement)
    const SANS = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif'
    const accentRgb = css.getPropertyValue('--gold-rgb').trim().split(/[\s,]+/).join(',') || '61,220,151'
    // The film stays dark in both themes; how full a day was is one colour, faint to strong.
    const shade = (pct: number) => (pct > 0 ? `rgba(${accentRgb},${0.35 + 0.65 * Math.min(1, pct / 100)})` : 'rgba(243,239,230,0.28)')

    ctx.fillStyle = '#0a0908'
    ctx.fillRect(0, 0, W, H)

    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(243,239,230,0.65)'
    ctx.font = `600 13px ${SANS}`
    ctx.fillText(`${year} · Day ${i + 1} of ${frames.length}`, 20, 30)

    ctx.fillStyle = '#f3efe6'
    ctx.font = `700 44px ${SANS}`
    ctx.fillText(frame.weekday, 18, 92)
    ctx.fillStyle = 'rgba(243,239,230,0.55)'
    ctx.font = `500 16px ${SANS}`
    ctx.fillText(frame.label, 20, 118)

    // Completion ring
    const cx = W - 78
    const cy = 86
    const r = 46
    const accent = shade(frame.pct)
    ctx.lineWidth = 7
    ctx.strokeStyle = 'rgba(243,239,230,0.08)'
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
    if (frame.pct > 0) {
      ctx.strokeStyle = accent
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (frame.pct / 100) * Math.PI * 2)
      ctx.stroke()
      ctx.lineCap = 'butt'
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f3efe6'
    ctx.font = `700 22px ${SANS}`
    ctx.fillText(`${Math.round(frame.pct)}%`, cx, cy + 8)

    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(243,239,230,0.7)'
    ctx.font = `500 13px ${SANS}`
    ctx.fillText(
      frame.total > 0 ? `${frame.done} of ${frame.total} done` : 'Nothing planned',
      20,
      152,
    )

    // Year strip — one tick per day, coloured by its own completion
    const stripY = H - 52
    const pad = 20
    const tickW = (W - pad * 2) / frames.length
    for (let d = 0; d < frames.length; d++) {
      const f = frames[d]
      let color = 'rgba(243,239,230,0.10)'
      if (d <= i && f.total > 0) {
        color = shade(f.pct)
      }
      ctx.fillStyle = color
      const h = d === i ? 26 : 14
      ctx.fillRect(pad + d * tickW, stripY + (28 - h), Math.max(tickW - (tickW > 3 ? 1 : 0), 1), h)
    }

    ctx.fillStyle = '#f3efe6'
    ctx.fillRect(pad + i * tickW - (tickW > 3 ? 1 : 0), stripY - 6, Math.max(tickW, 2), 40)

    ctx.fillStyle = 'rgba(243,239,230,0.6)'
    ctx.font = `600 12px ${SANS}`
    ctx.textAlign = 'left'
    ctx.fillText('Drag to move', 20, H - 10)
    ctx.textAlign = 'right'
    ctx.fillText('Jan to Dec', W - 20, H - 10)
  }, [frames, year])

  // Repaint on index / data / resize
  useEffect(() => {
    paint(idx)
    const onResize = () => paint(idx)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [idx, paint])

  // Autoplay
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      setIdx(at => {
        const i = at ?? opening
        if (i >= totalFrames - 1) { setPlaying(false); return i }
        return i + 1
      })
    }, 85)
    return () => window.clearInterval(id)
  }, [playing, totalFrames, opening])

  // Horizontal drag scrub
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let dragging = false
    let startX = 0
    let startIdx = 0

    const down = (e: PointerEvent) => {
      dragging = true
      startX = e.clientX
      startIdx = idx
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!dragging) return
      const next = Math.round(startIdx + (e.clientX - startX) / 6)
      setIdx(Math.max(0, Math.min(totalFrames - 1, next)))
    }
    const up = () => { dragging = false }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [idx, totalFrames])

  const current = frames[Math.min(idx, frames.length - 1)]

  return (
    <div className="rounded-xl border border-gold/15 bg-surface-solid overflow-hidden" data-lenis-prevent>
      <div className="flex items-center justify-between gap-3 flex-wrap px-4 pt-4 pb-3 border-b border-gold/10 sm:px-6">
        <h2 className="text-[15px] font-semibold">Play the year back</h2>
      </div>

      <div ref={wrapRef} className="relative select-none">
        <canvas ref={canvasRef} data-cursor="Drag" className="block w-full cursor-grab active:cursor-grabbing touch-pan-y" />
        
      </div>

      <div className="flex items-center gap-3 px-4 py-3 border-t border-white/10">
        <button
          onClick={() => {
            if (!playing && idx >= totalFrames - 1) setIdx(opening)
            setPlaying(p => !p)
          }}
          aria-label={playing ? 'Pause' : 'Play'}
          className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl bg-gold text-ink hover:bg-gold-glow transition-colors"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>
        <input
          type="range"
          min={0}
          max={totalFrames - 1}
          value={idx}
          onChange={e => setIdx(Number(e.target.value))}
          aria-label="Scrub through the year"
          className="min-w-0 flex-1 h-1 bg-gold/15 rounded-full appearance-none cursor-pointer accent-gold"
        />
        <span className="font-mono text-[12px] text-parchment/65 whitespace-nowrap tabular-nums">
          {current ? format(current.date, 'MMM d') : '—'}
        </span>
      </div>
    </div>
  )
}