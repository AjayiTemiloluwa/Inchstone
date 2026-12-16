'use client'
/** LOCAL DEVELOPMENT ONLY — a stand-in for @clerk/nextjs (see server.ts). */
import type { ReactNode } from 'react'

const uid = process.env.NEXT_PUBLIC_INCH_DEV_AS_USER || ''
const email = process.env.NEXT_PUBLIC_INCH_DEV_EMAIL || ''
const name = process.env.NEXT_PUBLIC_INCH_DEV_NAME || 'Dev'
const user = {
  id: uid,
  firstName: name,
  lastName: null,
  fullName: name,
  username: null,
  imageUrl: '',
  primaryEmailAddress: { id: 'dev-email', emailAddress: email },
  emailAddresses: [{ id: 'dev-email', emailAddress: email }],
}

export function ClerkProvider({ children }: { children: ReactNode; [k: string]: unknown }) {
  return <>{children}</>
}
export function useUser() {
  return { isLoaded: true, isSignedIn: true, user }
}
export function useAuth() {
  return { isLoaded: true, isSignedIn: true, userId: uid, signOut: async () => {} }
}
export function useClerk() {
  return { signOut: async () => {}, openUserProfile: () => {} }
}
export function UserButton(_: Record<string, unknown>) {
  return <span title="Local dev user" className="grid h-8 w-8 place-items-center rounded-full bg-gold text-xs font-bold text-ink">{name.charAt(0)}</span>
}
export function SignIn(_: Record<string, unknown>) {
  return <p>Local dev: already signed in.</p>
}
export function SignUp(_: Record<string, unknown>) {
  return <p>Local dev: already signed in.</p>
}
export function SignedIn({ children }: { children: ReactNode }) {
  return <>{children}</>
}
export function SignedOut(_: { children: ReactNode }) {
  return null
}
