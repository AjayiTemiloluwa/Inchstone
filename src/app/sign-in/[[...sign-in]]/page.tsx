import { SignIn } from '@clerk/nextjs'
import { AuthShell } from '@/components/fun/AuthShell'

export default function Page() {
  return (
    <AuthShell>
      <SignIn />
    </AuthShell>
  )
}
