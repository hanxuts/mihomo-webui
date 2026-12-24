import { useEffect, useState } from 'react'

const WIDE_QUERY = '(min-width: 840px)'

function readWide(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(WIDE_QUERY).matches
}

export function useWideLayout(): boolean {
  const [wide, setWide] = useState(readWide)

  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY)
    const handleChange = (event: MediaQueryListEvent) => setWide(event.matches)
    setWide(query.matches)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])

  return wide
}
