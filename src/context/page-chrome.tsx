import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

interface PageChromeContextValue {
  title: string
  setTitle: (title: string) => void
  searchActive: boolean
  setSearchActive: (active: boolean) => void
}

const PageChromeContext = createContext<PageChromeContextValue | null>(null)

export function PageChromeProvider({
  initialTitle,
  children,
}: {
  initialTitle: string
  children: ReactNode
}) {
  const [title, setTitleState] = useState(initialTitle)
  const [searchActive, setSearchActiveState] = useState(false)

  const setTitle = useCallback((next: string) => setTitleState(next), [])
  const setSearchActive = useCallback((active: boolean) => setSearchActiveState(active), [])

  const value = useMemo<PageChromeContextValue>(
    () => ({ title, setTitle, searchActive, setSearchActive }),
    [title, setTitle, searchActive, setSearchActive],
  )

  return <PageChromeContext.Provider value={value}>{children}</PageChromeContext.Provider>
}

export function usePageChrome(): PageChromeContextValue {
  const context = useContext(PageChromeContext)
  if (!context) throw new Error('usePageChrome must be used inside PageChromeProvider')
  return context
}
