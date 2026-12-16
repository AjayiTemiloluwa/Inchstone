'use client'

import { useEffect, useRef } from 'react'
import { animate, stagger } from 'animejs'
import { EChart } from '@/components/charts/EChart'
import { CountUp } from '@/components/bits/CountUp'
import { format, parseISO } from 'date-fns'
import type { ReportDay } from '@/lib/reports/types'

/**
 * Report charts on the app's quiet token palette. The score chart and the
 * completion ring are Apache ECharts (tooltips, average line, grow-in);
 * the breakdown bars are plain HTML filled by anime.js.
 *
 * Every colour is derived from the theme tokens (CSS custom properties), so
 * the charts follow light and dark mode. The "lifted" data hues mix a token
 * toward the text colour: lighter on dark ink, deeper on light paper, which
 * keeps bars legible against either background. Colours are applied through
 * `style` (not SVG presentation attributes) so `var()` always resolves.
 */
const tok = (name: string, alpha = 1) => `rgb(var(--${name}-rgb) / ${alpha})`
const lift = (name: string, pct: number) =>
    `color-mix(in srgb, rgb(var(--${name}-rgb)) ${pct}%, rgb(var(--parchment-rgb)))`

const PALETTE = {
    moss: tok('moss'),
    mossLight: lift('moss', 70),
    gold: tok('gold'),
    goldDim: tok('gold-dim'),
    ember: lift('ember', 70),
    parchment: tok('parchment'),
    parchmentDim: tok('parchment', 0.55),
    hairline: tok('gold', 0.2),
    faint: tok('parchment', 0.1),
}

/** Colour a day's bar based on where its score sits in the banding. */
export function scoreColor(score: number, active: boolean): string {
    if (!active) return PALETTE.faint
    if (score >= 100) return PALETTE.mossLight
    if (score >= 40) return PALETTE.gold
    return PALETTE.ember
}

export function relativeTrend(a: number, b: number): string {
    const diff = a - b
    if (diff === 0) return '±0'
    return diff > 0 ? `+${diff}` : `${diff}`
}
/**
 * Daily score bar chart (Apache ECharts). Bars grow in one after another,
 * a dashed line marks the average, and hovering a bar shows the day.
 */
export function ScoreBarChart({
    days,
    height = 200,
}: { days: ReportDay[]; height?: number }) {
    if (!days.length) return null
    const avg = days.reduce((s, d) => s + d.score, 0) / days.length
    const key = days.map(d => d.date + ':' + d.score).join('|')
    return (
        <EChart
            height={height}
            dataKey={key}
            label={`Daily completion score, average ${Math.round(avg)}%`}
            build={(t) => ({
                grid: { left: 4, right: 8, top: 16, bottom: 4, containLabel: true },
                tooltip: {
                    trigger: 'axis',
                    axisPointer: { type: 'shadow', shadowStyle: { color: t.faint } },
                    backgroundColor: t.surface,
                    borderColor: t.line,
                    textStyle: { color: t.text, fontSize: 12 },
                    formatter: (p: unknown) => {
                        const d = days[(p as { dataIndex: number }[])[0].dataIndex]
                        return `<b>${format(parseISO(d.date), 'EEE d MMM')}</b><br/>${d.score}% · ${d.completed}/${d.total} done`
                    },
                },
                xAxis: {
                    type: 'category',
                    data: days.map(d => format(parseISO(d.date), 'd MMM')),
                    axisLine: { lineStyle: { color: t.line } },
                    axisTick: { show: false },
                    axisLabel: { color: t.muted, fontSize: 11, hideOverlap: true },
                },
                yAxis: {
                    type: 'value', max: 100, interval: 50,
                    splitLine: { lineStyle: { color: t.line } },
                    axisLabel: { color: t.muted, fontSize: 11, formatter: '{value}%' },
                },
                series: [{
                    type: 'bar',
                    barMaxWidth: 28,
                    data: days.map(d => ({
                        value: d.score,
                        itemStyle: {
                            color: !d.active ? t.faint : d.score >= 100 ? t.accent : d.score >= 40 ? t.accentSoft : t.warn,
                            borderRadius: [4, 4, 0, 0],
                        },
                    })),
                    emphasis: { itemStyle: { opacity: 0.85 } },
                    markLine: avg > 0 ? {
                        symbol: 'none', silent: true,
                        lineStyle: { color: t.muted, type: 'dashed', width: 1 },
                        label: { formatter: `avg ${Math.round(avg)}%`, color: t.muted, fontSize: 11, position: 'insideEndTop' },
                        data: [{ yAxis: avg }],
                    } : undefined,
                    animationDuration: 700,
                    animationEasing: 'cubicOut',
                    animationDelay: (i: number) => i * Math.min(40, 600 / days.length),
                }],
            })}
        />
    )
}

/** Completion ring (Apache ECharts) with the percentage counting up beside it. */
export function CompletionDonut({
    scored,
    max,
    size = 150,
}: { scored: number; max: number; size?: number; thickness?: number }) {
    const pct = max > 0 ? Math.round((scored / max) * 100) : 0
    return (
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:justify-start">
            <div className="shrink-0" style={{ width: size }}>
                <EChart
                    height={size}
                    dataKey={`${scored}/${max}`}
                    label={`${pct}% completion`}
                    build={(t) => ({
                        series: [{
                            type: 'pie',
                            radius: ['74%', '90%'],
                            startAngle: 90,
                            silent: true,
                            label: { show: false },
                            itemStyle: { borderRadius: 8 },
                            data: [
                                { value: Math.max(0, scored), itemStyle: { color: t.accent } },
                                { value: Math.max(0, max - scored), itemStyle: { color: t.faint } },
                            ],
                            animationDuration: 900,
                            animationEasing: 'cubicOut',
                        }],
                    })}
                />
            </div>
            <div className="flex flex-col">
                <span className="font-display text-[2.25rem] leading-none text-parchment tabular-nums lining-nums">
                    <CountUp to={pct} />%
                </span>
                <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-parchment/45">Weighted completion</span>
                <span className="mt-1 text-caption text-parchment/50 tabular-nums">
                    {Math.round(scored)} / {Math.round(max)} pts
                </span>
            </div>
        </div>
    )
}

/** Horizontal two-tone breakdown bars; anime.js fills them in, one after another. */
export function BreakdownBars({ rows, color = 'moss' }: {
    rows: { label: string; total: number; completed: number }[]
    color?: 'moss' | 'gold' | 'ember'
}) {
    const fill = color === 'moss' ? PALETTE.mossLight : color === 'ember' ? PALETTE.ember : PALETTE.gold
    const maxTotal = Math.max(1, ...rows.map(r => r.total))
    const box = useRef<HTMLDivElement>(null)
    const key = rows.map(r => r.label + r.completed + '/' + r.total).join('|')
    useEffect(() => {
        const el = box.current
        if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const bars = el.querySelectorAll<HTMLElement>('[data-fill]')
        const a = animate(bars, {
            scaleX: [0, 1],
            duration: 800,
            delay: stagger(70),
            ease: 'outExpo',
        })
        return () => { a.revert() }
    }, [key])
    if (!rows.length) {
        return <p className="text-caption text-parchment/45">No tasks in this range.</p>
    }
    return (
        <div ref={box} className="space-y-4">
            {rows.map(r => {
                const pct = r.total ? Math.round((r.completed / r.total) * 100) : 0
                const share = (r.total / maxTotal) * 100
                return (
                    <div key={r.label}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-2">
                            <span className="truncate text-body text-parchment">{r.label}</span>
                            <span className="shrink-0 text-caption text-parchment/50 tabular-nums">
                                {r.completed}/{r.total} · {pct}%
                            </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: PALETTE.faint }}>
                            <div data-fill className="h-full origin-left rounded-full" style={{ width: `${pct}%`, backgroundColor: fill }} />
                        </div>
                        <div className="sr-only">{`${r.label} — ${share.toFixed(0)}% of tasks`}</div>
                    </div>
                )
            })}
        </div>
    )
}
