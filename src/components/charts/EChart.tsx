'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, PieChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, MarkLineComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import type { EChartsCoreOption } from 'echarts/core'

echarts.use([BarChart, PieChart, LineChart, GridComponent, TooltipComponent, MarkLineComponent, SVGRenderer])

/** Theme colours read from the app's CSS tokens, so charts follow Midnight in light and dark. */
export type ChartTokens = {
    accent: string
    accentSoft: string
    warn: string
    text: string
    muted: string
    faint: string
    line: string
    surface: string
    dark: boolean
}

function readTokens(): ChartTokens {
    const cs = getComputedStyle(document.documentElement)
    const rgb = (name: string, a = 1) => {
        const v = cs.getPropertyValue(`--${name}-rgb`).trim().replace(/\s+/g, ',')
        return v ? `rgba(${v},${a})` : `rgba(128,128,128,${a})`
    }
    return {
        accent: rgb('gold'),
        accentSoft: rgb('gold', 0.55),
        warn: rgb('ember', 0.85),
        text: rgb('parchment'),
        muted: rgb('parchment', 0.55),
        faint: rgb('parchment', 0.1),
        line: rgb('parchment', 0.09),
        surface: rgb('surface'),
        dark: document.documentElement.classList.contains('dark'),
    }
}

/**
 * One small wrapper around Apache ECharts: SVG renderer (crisp, light),
 * resizes with its box, re-reads the colours when the theme switches,
 * and skips the entrance animation for people who ask for reduced motion.
 */
export function EChart({
    build,
    dataKey,
    height,
    label,
    className,
}: {
    build: (t: ChartTokens) => EChartsCoreOption
    /** changes when the data changes, so the chart repaints only then */
    dataKey: string
    height: number
    label: string
    className?: string
}) {
    const box = useRef<HTMLDivElement>(null)
    const buildRef = useRef(build)
    useLayoutEffect(() => { buildRef.current = build })

    useEffect(() => {
        const el = box.current
        if (!el) return
        const chart = echarts.init(el, undefined, { renderer: 'svg' })
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const paint = (animate: boolean) => {
            const opt = buildRef.current(readTokens())
            chart.setOption({ animation: animate && !reduced, ...opt }, true)
        }
        paint(true)
        const ro = new ResizeObserver(() => chart.resize())
        ro.observe(el)
        // theme switch: the html class / palette attribute changes
        const mo = new MutationObserver(() => paint(false))
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-palette'] })
        return () => { ro.disconnect(); mo.disconnect(); chart.dispose() }
    }, [])

    // new data: ECharts morphs the bars to the new values
    const first = useRef(true)
    useEffect(() => {
        if (first.current) { first.current = false; return }
        const el = box.current
        const chart = el && echarts.getInstanceByDom(el)
        if (chart) chart.setOption(buildRef.current(readTokens()), true)
    }, [dataKey])

    return <div ref={box} role="img" aria-label={label} className={className} style={{ height, width: '100%' }} />
}
