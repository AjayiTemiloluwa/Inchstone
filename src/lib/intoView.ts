/** `ref` for the top of a form that opens further down a page: brings it on screen when it appears. */
export const intoView = (el: HTMLElement | null) => {
  if (!el) return
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }))
}
