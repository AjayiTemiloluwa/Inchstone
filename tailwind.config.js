/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './src/**/*.{js,ts,jsx,tsx,mdx}',
    ],
    // dark is the singular canonical theme; keep `class` so an override pass is possible later
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                // ── v2 canonical six tokens — wired to CSS vars so BOTH themes work.
                // The vars live in globals.css (:root = light, .dark = dark) and the
                // <html> class decides which set is active.
                ink: 'rgb(var(--ink-rgb) / <alpha-value>)', // background surface
                parchment: 'rgb(var(--parchment-rgb) / <alpha-value>)', // primary text
                gold: 'rgb(var(--gold-rgb) / <alpha-value>)', // the single accent
                'gold-dim': 'rgb(var(--gold-dim-rgb) / <alpha-value>)', // gold at rest
                ember: 'rgb(var(--ember-rgb) / <alpha-value>)', // warnings / destructive
                moss: 'rgb(var(--moss-rgb) / <alpha-value>)', // completed / achieved
                // semantic, mood-aware (globals.css "Semantic tokens"): readable text + solid surfaces
                danger: 'rgb(var(--danger-rgb) / <alpha-value>)', // red TEXT (errors, delete)
                good: 'rgb(var(--good-rgb) / <alpha-value>)', // green TEXT (done, saved)
                dialog: 'rgb(var(--dialog-rgb) / <alpha-value>)', // solid dialogs, popovers, toasts
                // ── deprecated aliases (mapped to token vars; components migrating off these) ──
                'gold-glow': 'rgb(var(--gold-glow-rgb) / <alpha-value>)', // hover brass
                sage: 'rgb(var(--moss-rgb) / <alpha-value>)', // → moss
                'sage-glow': 'rgb(var(--sage-glow-rgb) / <alpha-value>)',
                coral: 'rgb(var(--ember-rgb) / <alpha-value>)', // → ember
            },
            fontFamily: {
                sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
                mono: ['var(--font-sans)', 'system-ui', 'sans-serif'], // labels and figures: the clean sans, tabular figures in globals.css
                display: ['var(--font-playfair)', 'serif'],
            },
        },
    },
    plugins: [
        // Inchstone v3 input-model variants (DESIGN_PLAN_v2 section C):
        //   can-hover:    pointer devices with real hover (row actions fade in)
        //   pointer-fine: precise pointers, where hit areas may shrink below 44px
        function ({ addVariant }) {
            addVariant('can-hover', '@media (hover: hover)')
            addVariant('pointer-fine', '@media (pointer: fine)')
        },
    ],
}
