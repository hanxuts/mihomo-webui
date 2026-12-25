import { Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Outlet, useLocation } from 'react-router-dom'

import { BrandMark } from '@/components/brand/Logo'
import { BottomNav } from '@/components/layout/BottomNav'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { CoreSetupDialog } from '@/components/layout/CoreSetupDialog'
import { Topbar } from '@/components/layout/Topbar'
import { LoadingPanel, Spinner } from '@/components/shared/Controls'
import { useAppearance } from '@/context/appearance'
import { useMihomoCore } from '@/context/mihomo'
import { PageChromeProvider } from '@/context/page-chrome'
import { findNavItem } from '@/lib/navigation'

export function AppShell() {
  const location = useLocation()
  const { booting, client } = useMihomoCore()
  const { resolvedReduceMotion } = useAppearance()
  const [commandOpen, setCommandOpen] = useState(false)
  const [setupDismissed, setSetupDismissed] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  if (booting) {
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <div className="coui-card flex w-full max-w-[380px] flex-col items-center px-8 py-10 text-center">
          <BrandMark className="size-12 rounded-[14px]" />
          <p className="mt-4 text-[18px] leading-[1.36] font-[550] text-[var(--text-1)]">
            ColorBoard
          </p>
          <p className="mt-1.5 text-[13px] leading-[1.38] text-[var(--text-2)]">
            正在探测 mihomo 控制器，请稍候…
          </p>
          <Spinner className="mt-5 text-[var(--accent)]" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <PageChromeProvider
        key={location.pathname}
        initialTitle={findNavItem(location.pathname).label}
      >
        <main className="mx-auto min-w-0 max-w-[1440px] px-4 pb-[calc(var(--bottom-nav-height)+var(--bottom-nav-gap)+env(safe-area-inset-bottom)+24px)] min-[600px]:px-6 min-[840px]:px-10">
          <Topbar onOpenCommand={() => setCommandOpen(true)} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={resolvedReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={resolvedReduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.3, 0, 0.1, 1] }}
            >
              <Suspense fallback={<LoadingPanel rows={7} className="mt-4" />}>
                <Outlet />
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </PageChromeProvider>

      <BottomNav />
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      <CoreSetupDialog
        open={!client && !setupDismissed}
        onSkip={() => setSetupDismissed(true)}
      />
    </div>
  )
}
