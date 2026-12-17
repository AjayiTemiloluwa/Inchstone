import type { NextConfig } from "next";
import path from "path";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // geolocation=(self): the atmosphere engine does a keyless Open-Meteo weather
  // lookup via navigator.geolocation (falls back to clear weather if denied).
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const devAsUser = process.env.NODE_ENV !== 'production' && !!process.env.INCH_DEV_AS_USER

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
    // LOCAL DEVELOPMENT ONLY: view the signed-in pages on a database branch without Clerk keys.
    // Needs INCH_DEV_AS_USER, and is ignored by every production build (Vercel included).
    ...(devAsUser ? { resolveAlias: { '@clerk/nextjs/server': './dev/clerk-stub/server.ts', '@clerk/nextjs': './dev/clerk-stub/client.tsx' } } : {}),
  },
  // The same stand-in for `next dev --webpack` (Turbopack dev on this Windows machine has leaked
  // thousands of worker processes, so local checks run on webpack).
  ...(devAsUser
    ? {
        webpack: (config: { resolve: { alias: Record<string, string> } }) => {
          config.resolve.alias = {
            ...config.resolve.alias,
            '@clerk/nextjs/server$': path.resolve(__dirname, 'dev/clerk-stub/server.ts'),
            '@clerk/nextjs$': path.resolve(__dirname, 'dev/clerk-stub/client.tsx'),
          }
          return config
        },
      }
    : {}),
  allowedDevOrigins: ['192.168.1.70'],
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;