'use client'

import { Button, EmptyState, Page } from '@/components/ds'

export function LoadFailed({ onRetry }: { onRetry: () => unknown }) {
  return <Page width="narrow" className="pt-6"><EmptyState title="Your plan did not load" body="Check your connection, then try again." action={<Button variant="primary" onClick={() => { void Promise.resolve(onRetry()).then(() => window.location.reload(), () => window.location.reload()) }}>Try again</Button>} /></Page>
}
