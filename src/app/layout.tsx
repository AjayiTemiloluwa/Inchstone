import type { Metadata, Viewport } from "next";
import { Geist_Mono, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { ClerkProvider } from '@clerk/nextjs'
import Script from 'next/script'
import { InstallPrompt } from '@/components/ui/InstallPrompt'
import { OfflineSync } from '@/components/ui/OfflineSync'
import { CursorGlow } from '@/components/ui/CursorGlow'
import ScrollEffects from '@/components/ui/ScrollEffects'
import "./globals.css";

// Type system: Playfair Display for titles (with its real italic, not a
// slanted fake), Plus Jakarta Sans for the interface, Geist Mono for the
// small-caps labels and every figure.
const sans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const mono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Inchstone App",
  description: "A Christian productivity framework",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A0908", // --ink
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
    >
      <html
        lang="en"
        className={`${sans.variable} ${mono.variable} ${playfair.variable} dark h-full antialiased`}
        suppressHydrationWarning
      >
        <head>
          <link rel="manifest" href="/manifest.json" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        </head>
        <body className="min-h-full flex flex-col bg-paper text-ink font-sans">
          <script
            dangerouslySetInnerHTML={{
              __html: `
                (function() {
                  try {
                    var stored = localStorage.getItem('theme');
                    // the html tag ships with "dark"; a saved light choice has to take it away again
                    var wantDark = stored !== 'light'; // dark stays the default, as it always looked
                    document.documentElement.classList.toggle('dark', wantDark);
                  } catch (e) {}
                  // Palette — the colour mood (lib/palette.ts); classic has no attribute.
                  try {
                    var palette = localStorage.getItem('inchstone-palette');
                    // Bloom arrives as the new look: once per device, anyone on the old default
                    // (classic, or never chosen) moves to it and an old accent mix is cleared.
                    // After that every choice in Settings is respected, classic included.
                    if (!localStorage.getItem('inchstone-bloom')) {
                      if (!palette || palette === 'classic') {
                        palette = 'bloom';
                        localStorage.setItem('inchstone-palette', 'bloom');
                        localStorage.removeItem('inchstone-accent');
                        localStorage.removeItem('inchstone-accent-vars');
                      }
                      localStorage.setItem('inchstone-bloom', '1');
                    }
                    if (!palette) palette = 'bloom';
                    if (palette !== 'classic') document.documentElement.setAttribute('data-palette', palette);
                  } catch (e) {}
                  // Accent — replay the stored --gold* mix before first paint, so a
                  // chosen accent never flashes brass. lib/accent.ts keeps both mixes.
                  try {
                    var accent = JSON.parse(localStorage.getItem('inchstone-accent-vars') || 'null');
                    if (accent) {
                      var mixForTheme = document.documentElement.classList.contains('dark') ? accent.dark : accent.light;
                      for (var key in mixForTheme) {
                        document.documentElement.style.setProperty(key, mixForTheme[key]);
                      }
                    }
                  } catch (e) {}
                })();
              `,
            }}
          />
          <Script
            id="register-sw"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                if ('serviceWorker' in navigator) {
                  window.addEventListener('load', function() {
                    // Unregister any stale service workers first, then register the new one.
                    // This clears old cache-first handlers that caused ERR_FAILED on dev server restarts.
                    navigator.serviceWorker.getRegistrations().then(function(registrations) {
                      var unregisterAll = registrations.map(function(r) {
                        // Keep only our current sw.js; unregister anything else
                        if (!r.active || !r.active.scriptURL.endsWith('/sw.js')) {
                          return r.unregister();
                        }
                        return Promise.resolve();
                      });
                      return Promise.all(unregisterAll);
                    }).then(function() {
                      return navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
                    }).catch(function(err) {
                      console.warn('SW registration failed:', err);
                    });
                  });
                }
              `,
            }}
          />
          <InstallPrompt />
          <OfflineSync />
          <CursorGlow />
          <ScrollEffects />
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
