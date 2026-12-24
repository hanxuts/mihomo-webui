import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'

interface AppearanceState {
  theme: ThemePreference
  reduceMotion: boolean
}

interface AppearanceContextValue extends AppearanceState {
  resolvedTheme: 'light' | 'dark'
  resolvedReduceMotion: boolean
  setTheme: (theme: ThemePreference) => void
  setReduceMotion: (reduce: boolean) => void
  toggleTheme: () => void
}

const STORAGE_KEY = 'mihomo.appearance.v1'

const DEFAULT_STATE: AppearanceState = { theme: 'light', reduceMotion: false }

const AppearanceContext = createContext<AppearanceContextValue | null>(null)

function readStoredState(): AppearanceState {
  if (typeof window === 'undefined') return DEFAULT_STATE
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_STATE
    const parsed = JSON.parse(raw) as Partial<AppearanceState> | null
    if (!parsed || typeof parsed !== 'object') return DEFAULT_STATE
    return {
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_STATE.theme,
      reduceMotion:
        typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : DEFAULT_STATE.reduceMotion,
    }
  } catch {
    return DEFAULT_STATE
  }
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function systemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppearanceState>(readStoredState)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  const [systemReduceMotion, setSystemReduceMotion] = useState(systemPrefersReducedMotion)

  useEffect(() => {
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleDark = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    darkQuery.addEventListener('change', handleDark)

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleMotion = (event: MediaQueryListEvent) => setSystemReduceMotion(event.matches)
    motionQuery.addEventListener('change', handleMotion)

    return () => {
      darkQuery.removeEventListener('change', handleDark)
      motionQuery.removeEventListener('change', handleMotion)
    }
  }, [])

  const resolvedTheme: 'light' | 'dark' =
    state.theme === 'system' ? (systemDark ? 'dark' : 'light') : state.theme
  const resolvedReduceMotion = state.reduceMotion || systemReduceMotion

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolvedTheme === 'dark')
    root.dataset.theme = resolvedTheme
    root.dataset.reduceMotion = resolvedReduceMotion ? 'true' : 'false'
    root.style.colorScheme = resolvedTheme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolvedTheme === 'dark' ? '#000000' : '#F0F1F2')
  }, [resolvedTheme, resolvedReduceMotion])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage can be unavailable; the UI still works for this session.
    }
  }, [state])

  const setTheme = useCallback((theme: ThemePreference) => {
    setState((current) => ({ ...current, theme }))
  }, [])

  const setReduceMotion = useCallback((reduceMotion: boolean) => {
    setState((current) => ({ ...current, reduceMotion }))
  }, [])

  const toggleTheme = useCallback(() => {
    setState((current) => {
      const effective =
        current.theme === 'system' ? (systemDark ? 'dark' : 'light') : current.theme
      return { ...current, theme: effective === 'dark' ? 'light' : 'dark' }
    })
  }, [systemDark])

  const value = useMemo<AppearanceContextValue>(
    () => ({
      ...state,
      resolvedTheme,
      resolvedReduceMotion,
      setTheme,
      setReduceMotion,
      toggleTheme,
    }),
    [state, resolvedTheme, resolvedReduceMotion, setTheme, setReduceMotion, toggleTheme],
  )

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}

export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext)
  if (!context) throw new Error('useAppearance must be used inside AppearanceProvider')
  return context
}
