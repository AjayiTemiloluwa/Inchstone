'use client'

import { useEffect, useState } from 'react'
import { api } from './money'

export interface PurseBalance { name: string; balance: number }

/** Everywhere money can sit, with its balance, and the purse each envelope's spending most likely comes from. */
export function usePurses(enabled = true) {
  const [data, setData] = useState<{ purses: PurseBalance[]; envelopePurse: Record<string, string> } | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    void api('GET', '/api/purses').then((r) => {
      if (!live || !r.ok) return
      setData({
        purses: ((r.data?.places ?? []) as PurseBalance[]).map(({ name, balance }) => ({ name, balance })),
        envelopePurse: (r.data?.envelopePurse ?? {}) as Record<string, string>,
      })
    })
    return () => { live = false }
  }, [enabled])
  return data
}
