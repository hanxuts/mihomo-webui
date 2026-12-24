import { useQuery, type UseQueryResult } from '@tanstack/react-query'

import { useMihomoCore, type QueryName } from '@/context/mihomo'
import type { MihomoClient } from '@/lib/client'
import type {
  ConnectionsSnapshot,
  MihomoConfig,
  ProxyItem,
  ProxyProvider,
  RuleItem,
  RuleProvider,
  VersionInfo,
} from '@/types/mihomo'

export interface MihomoQueryMap {
  version: VersionInfo
  config: MihomoConfig
  proxies: Record<string, ProxyItem>
  proxyProviders: Record<string, ProxyProvider>
  rules: RuleItem[]
  ruleProviders: Record<string, RuleProvider>
  connections: ConnectionsSnapshot
}

const DEFAULT_INTERVALS: Record<QueryName, number | false> = {
  version: 60_000,
  config: 30_000,
  proxies: 10_000,
  proxyProviders: 20_000,
  rules: 30_000,
  ruleProviders: 30_000,
  connections: 15_000,
}

function fetchQuery<K extends QueryName>(client: MihomoClient, name: K): Promise<MihomoQueryMap[K]> {
  switch (name) {
    case 'version':
      return client.getVersion() as Promise<MihomoQueryMap[K]>
    case 'config':
      return client.getConfigs() as Promise<MihomoQueryMap[K]>
    case 'proxies':
      return client.getProxies() as Promise<MihomoQueryMap[K]>
    case 'proxyProviders':
      return client.getProxyProviders() as Promise<MihomoQueryMap[K]>
    case 'rules':
      return client.getRules() as Promise<MihomoQueryMap[K]>
    case 'ruleProviders':
      return client.getRuleProviders() as Promise<MihomoQueryMap[K]>
    case 'connections':
      return client.getConnections() as Promise<MihomoQueryMap[K]>
  }
}

export function mihomoQueryKey(clientId: string | undefined, name: QueryName) {
  return ['mihomo', clientId ?? 'boot', name] as const
}

export function useMihomoQuery<K extends QueryName>(
  name: K,
  options: {
    enabled?: boolean
    refetchInterval?: number | false
    staleTime?: number
  } = {},
): UseQueryResult<MihomoQueryMap[K], Error> {
  const { client } = useMihomoCore()
  const isLive = client?.kind === 'live'
  return useQuery<MihomoQueryMap[K], Error>({
    queryKey: mihomoQueryKey(client?.id, name),
    queryFn: () => fetchQuery(client as MihomoClient, name),
    enabled: Boolean(client) && (options.enabled ?? true),
    retry: name === 'version' ? false : 1,
    staleTime: options.staleTime ?? (isLive ? 4_000 : Number.POSITIVE_INFINITY),
    refetchInterval: isLive
      ? (options.refetchInterval ?? DEFAULT_INTERVALS[name])
      : false,
    refetchOnWindowFocus: isLive,
  })
}
