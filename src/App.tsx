import { lazy } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AppShell } from '@/components/layout/AppShell'
import { ToastProvider, Toaster } from '@/components/ui/toast'
import { AppearanceProvider, useAppearance } from '@/context/appearance'
import { MihomoProvider } from '@/context/mihomo'

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const ProxiesPage = lazy(() =>
  import('@/pages/ProxiesPage').then((module) => ({ default: module.ProxiesPage })),
)
const ProvidersPage = lazy(() =>
  import('@/pages/ProvidersPage').then((module) => ({ default: module.ProvidersPage })),
)
const RulesPage = lazy(() =>
  import('@/pages/RulesPage').then((module) => ({ default: module.RulesPage })),
)
const ConnectionsPage = lazy(() =>
  import('@/pages/ConnectionsPage').then((module) => ({ default: module.ConnectionsPage })),
)
const LogsPage = lazy(() =>
  import('@/pages/LogsPage').then((module) => ({ default: module.LogsPage })),
)
const ConfigPage = lazy(() =>
  import('@/pages/ConfigPage').then((module) => ({ default: module.ConfigPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
    },
  },
})

function ThemedExperience() {
  const { resolvedReduceMotion } = useAppearance()
  return (
    <MotionConfig reducedMotion={resolvedReduceMotion ? 'always' : 'never'}>
      <ToastProvider limit={4} timeout={4200}>
        <MihomoProvider>
          <HashRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/proxies" element={<ProxiesPage />} />
                <Route path="/providers" element={<ProvidersPage />} />
                <Route path="/rules" element={<RulesPage />} />
                <Route path="/connections" element={<ConnectionsPage />} />
                <Route path="/logs" element={<LogsPage />} />
                <Route path="/config" element={<ConfigPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </HashRouter>
          <Toaster />
        </MihomoProvider>
      </ToastProvider>
    </MotionConfig>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        <ThemedExperience />
      </AppearanceProvider>
    </QueryClientProvider>
  )
}
