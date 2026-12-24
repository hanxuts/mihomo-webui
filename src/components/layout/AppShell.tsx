import { Suspense, useEffect, useState } from 'react'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { AnimatePresence, motion } from 'motion/react'
import { Outlet, useLocation } from 'react-router-dom'

import { BrandMark } from '@/components/brand/Logo'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { SidebarContent } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { LoadingPanel, Spinner } from '@/components/shared/Controls'
import { useAppearance } from '@/context/appearance'
import { useMihomoCore } from '@/context/mihomo'
import { PageChromeProvider } from '@/context/page-chrome'
import { useWideLayout } from '@/hooks/useWideLayout'
import { findNavItem } from '@/lib/navigation'

export function AppShell() {
  const location = useLocation()
  const { booting } = useMihomoCore()
  const { resolvedReduceMotion } = useAppearance()
  const wide = useWideLayout()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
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
            Mihomo 凝光控制台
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
      {wide ? (
        <aside className="fixed top-0 bottom-0 left-0 z-40 w-[240px] overflow-y-auto border-r border-[var(--line)] bg-[var(--card)] p-4 dark:bg-[var(--surface)]">
          <SidebarContent />
        </aside>
      ) : (
        <BaseDialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <BaseDialog.Portal>
            <BaseDialog.Backdrop className="fixed inset-0 z-200 bg-[var(--scrim)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
            <BaseDialog.Popup className="coui-material-pop fixed top-0 bottom-0 left-0 z-201 w-[280px] max-w-[calc(100vw-48px)] overflow-y-auto border-r border-[var(--line)] p-4 outline-none">
              <BaseDialog.Title className="sr-only">导航菜单</BaseDialog.Title>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </BaseDialog.Popup>
          </BaseDialog.Portal>
        </BaseDialog.Root>
      )}

      <div className={wide ? 'pl-[240px]' : undefined}>
        <PageChromeProvider
          key={location.pathname}
          initialTitle={findNavItem(location.pathname).label}
        >
          <main className="mx-auto min-w-0 max-w-[1440px] px-4 pb-10 min-[600px]:px-6 min-[840px]:px-10">
            <Topbar
              onOpenMenu={() => setMobileOpen(true)}
              onOpenCommand={() => setCommandOpen(true)}
            />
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
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  )
}
