/**
 * LOCAL DEVELOPMENT ONLY — a stand-in for @clerk/nextjs/server.
 * next.config.ts aliases Clerk to this file only when INCH_DEV_AS_USER is set and the app is
 * not a production build, so pages can be viewed on a database branch without Clerk keys.
 * It never ships: Vercel builds run with NODE_ENV=production and without that variable.
 */
import { NextResponse, type NextRequest } from 'next/server'

const uid = process.env.INCH_DEV_AS_USER || ''
const email = process.env.INCH_DEV_EMAIL || ''
const name = process.env.INCH_DEV_NAME || 'Dev'

const session = { userId: uid, sessionId: 'dev-session', orgId: null, getToken: async () => null, has: () => true }

export async function auth() {
  return session
}
auth.protect = async () => session

export async function currentUser() {
  return {
    id: uid,
    firstName: name,
    lastName: null,
    fullName: name,
    username: null,
    imageUrl: '',
    emailAddresses: [{ id: 'dev-email', emailAddress: email }],
    primaryEmailAddress: { id: 'dev-email', emailAddress: email },
  }
}

export function createRouteMatcher(patterns: string[]) {
  const res = patterns.map((p) => new RegExp('^' + p + '$'))
  return (req: NextRequest) => res.some((r) => r.test(req.nextUrl.pathname))
}

type Handler = (a: typeof auth, req: NextRequest) => unknown
export function clerkMiddleware(handler?: Handler) {
  return async (req: NextRequest) => {
    if (handler) await handler(auth, req)
    return NextResponse.next()
  }
}
