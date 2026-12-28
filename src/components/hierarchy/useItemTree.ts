'use client'

import { useEffect, useState } from 'react'
import { loadPlan, PLAN_CHANGED } from '@/lib/deeds'
import { useHierarchyStore } from '@/stores/hierarchyStore'

/**
 * Keeps the plan in the store fresh and exposes `fetchItems` to refresh after
 * a change. When the plan is already loaded the page draws straight away and
 * the fetch updates it behind, so moving between pages shows no loader.
 */
export function useItemTree() {
  const loaded = useHierarchyStore(s => s.loaded)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let live = true
    const load = () => loadPlan().then(() => { if (live) setFailed(false) }, e => { console.error(e); if (live) setFailed(true) })
    void load()
    window.addEventListener(PLAN_CHANGED, load)
    return () => { live = false; window.removeEventListener(PLAN_CHANGED, load) }
  }, [])

  return { loading: !loaded && !failed, failed: failed && !loaded, fetchItems: loadPlan }
}
