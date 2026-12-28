'use client'

import { Sidebar } from "@/components/ui/Sidebar";
import { BottomNav } from "@/components/ui/BottomNav";
import { Topbar } from "@/components/ui/Topbar";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { RouteProgress } from "@/components/ui/RouteProgress";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { TouchHint } from "@/components/ui/TouchHint";
import { PageTransition } from "@/components/ui/PageTransition";
import { QuickAdd } from "@/components/ui/QuickAdd";
import { AlarmRinger } from "@/components/ui/AlarmRinger";
import { DeedCountdown } from "@/components/ui/DeedCountdown";
import { ApplicationRinger } from "@/components/applications/ApplicationRinger";
import { Assistant } from "@/components/ai/Assistant";
import { AtmosphereProvider } from "@/components/effects/atmosphere";
import { GLProvider } from "@/components/gl/GLProvider";
import { MotionFx } from "@/components/motion/MotionFx";
import { TickFx } from "@/components/motion/TickFx";
import { Welcome } from "@/components/fun/Welcome";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ToastProvider>
      <AtmosphereProvider>
        <RouteProgress />
        <CommandPalette />
        <TouchHint />
        <AlarmRinger />
        <DeedCountdown />
        <ApplicationRinger />
        <Assistant />
        <QuickAdd />
        <MotionFx />
        <TickFx />
        <Welcome />
        <GLProvider>
        <div className="app-shell relative flex h-screen h-dvh w-full overflow-hidden">
          {/* Backdrop: one calm veil behind the app UI (the animated sky and click/tap effects were retired for focus) */}
          <div className="app-overlay" aria-hidden="true" />
          <div className="relative z-[2] flex h-full w-full min-w-0">
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden main-content-wrapper">
              <Topbar />
              <main className="flex-1 overflow-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-8 pb-[calc(env(safe-area-inset-bottom,0px)+7rem)] lg:pb-8">
                <PageTransition>
                  <div data-scroll-content>{children}</div>
                </PageTransition>
              </main>
            </div>
            <BottomNav />
          </div>
        </div>
        </GLProvider>
      </AtmosphereProvider>
    </ToastProvider>
  );
}