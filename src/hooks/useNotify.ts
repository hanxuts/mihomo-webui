import { useMemo } from 'react'

import { useToast } from '@/components/ui/toast'

export function useNotify() {
  const toast = useToast()
  return useMemo(
    () => ({
      success: (title: string, description?: string) =>
        toast.add({ title, description, type: 'success', timeout: 3600 }),
      info: (title: string, description?: string) =>
        toast.add({ title, description, type: 'info', timeout: 4000 }),
      error: (title: string, description?: string) =>
        toast.add({ title, description, type: 'error', timeout: 5200 }),
    }),
    [toast],
  )
}
