interface ProgressBarProps {
  progress: number // 0 to 100
  colorClass?: string
  className?: string
  showLabel?: boolean
}

export function ProgressBar({ progress, colorClass = 'bg-gold', className = '', showLabel = false }: ProgressBarProps) {
  const safeProgress = Math.min(100, Math.max(0, progress))

  // Determine glow color based on the bar color
  const glowColor = colorClass.includes('sage') || colorClass.includes('moss')
    ? 'rgb(var(--moss-rgb) / 0.4)'
    : colorClass.includes('coral') || colorClass.includes('ember')
      ? 'rgb(var(--ember-rgb) / 0.4)'
      : 'rgb(var(--gold-rgb) / 0.4)'

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-between mb-1.5 text-xs font-mono text-parchment/60">
          <span>Progress</span>
          <span className="font-bold text-parchment/70">{Math.round(safeProgress)}%</span>
        </div>
      )}
      <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${colorClass} animate-progressFill relative`}
          style={{
            width: `${safeProgress}%`,
            transition: 'width 0.6s cubic-bezier(0.4,0,0.2,1)',
            boxShadow: safeProgress > 0 ? `0 0 12px ${glowColor}` : 'none',
          }}
        >
          {/* Shimmer overlay on the filled portion */}
          {safeProgress > 10 && (
            <div
              className="absolute inset-0 rounded-full animate-shimmer"
              style={{ background: 'linear-gradient(90deg, transparent 30%, rgb(var(--on-gold-rgb) / 0.22) 50%, transparent 70%)', backgroundSize: '200% 100%' }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
