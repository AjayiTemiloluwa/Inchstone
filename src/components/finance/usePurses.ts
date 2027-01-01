'use client'

import { useEffect, useState } from 'react'
import { api } from './money'

export interface PurseBalance { name: string; balance: number }

/** The live purses with their balances, and the purse each envelope was funded into this month. */
export function usePurses(enabled = true) {
  const [data, setData] = useState<{ purses: PurseBalance[]; envelopePurse: Record<string, string> } | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    void api('GET', '/api/purses').then((r) => {
      if (!live || !r.ok) return
      const balances = (r.data?.purseBalances ?? {}) as Record<string, number>
      setData({
        purses: ((r.data?.purses ?? []) as { name: string }[]).map((p) => ({ name: p.name, balance: balances[p.name] ?? 0 })),
        envelopePurse: (r.data?.envelopePurse ?? {}) as Record<string, string>,
      })
    })
    return () => { live = false }
  }, [enabled])
  return data
}
