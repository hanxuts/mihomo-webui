import type { MihomoClient, ReloadConfigPayload } from '@/lib/client'
import { demoEngine } from '@/lib/demo-engine'
import type {
  ConfigPatch,
  ConnectionsSnapshot,
  MemorySample,
  MihomoConfig,
  ProxyItem,
  ProxyMode,
  ProxyProvider,
  RuleItem,
  RuleProvider,
  StreamHandlers,
  TrafficPoint,
  VersionInfo,
} from '@/types/mihomo'

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export class DemoClient implements MihomoClient {
  readonly kind = 'demo' as const
  readonly id = 'demo'
  readonly endpoint = 'demo://mihomo'

  async getVersion(): Promise<VersionInfo> {
    return structuredClone(demoEngine.version)
  }

  async getConfigs(): Promise<MihomoConfig> {
    return structuredClone(demoEngine.config)
  }

  async patchConfigs(patch: ConfigPatch): Promise<void> {
    await wait(320)
    demoEngine.patchConfigs(structuredClone(patch))
  }

  async setMode(mode: ProxyMode): Promise<void> {
    await wait(220)
    demoEngine.setMode(mode)
  }

  async getProxies(): Promise<Record<string, ProxyItem>> {
    return structuredClone(demoEngine.proxies)
  }

  async getProxyProviders(): Promise<Record<string, ProxyProvider>> {
    return structuredClone(demoEngine.proxyProviders)
  }

  async getRules(): Promise<RuleItem[]> {
    return structuredClone(demoEngine.rules)
  }

  async getRuleProviders(): Promise<Record<string, RuleProvider>> {
    return structuredClone(demoEngine.ruleProviders)
  }

  async getConnections(): Promise<ConnectionsSnapshot> {
    return demoEngine.snapshotConnections()
  }

  async selectProxy(group: string, name: string): Promise<void> {
    await wait(280)
    demoEngine.selectProxy(group, name)
  }

  async clearProxyFixed(group: string): Promise<void> {
    await wait(220)
    demoEngine.clearProxyFixed(group)
  }

  async testProxy(name: string, _provider?: string): Promise<number> {
    await wait(520 + Math.random() * 360)
    return demoEngine.applyProxyTest(name)
  }

  async testGroup(group: string): Promise<Record<string, number>> {
    await wait(900 + Math.random() * 380)
    return demoEngine.applyGroupTest(group)
  }

  async closeConnection(id: string): Promise<void> {
    await wait(160)
    demoEngine.closeConnection(id)
  }

  async closeAllConnections(): Promise<void> {
    await wait(260)
    demoEngine.closeAllConnections()
  }

  async updateProxyProvider(name: string): Promise<void> {
    await wait(1200)
    demoEngine.updateProvider(name)
  }

  async healthcheckProxyProvider(name: string): Promise<void> {
    await wait(1400)
    demoEngine.healthcheckProvider(name)
  }

  async updateRuleProvider(name: string): Promise<void> {
    await wait(1100)
    demoEngine.updateRuleProvider(name)
  }

  async setRuleDisabled(index: number, disabled: boolean): Promise<void> {
    await wait(180)
    demoEngine.setRuleDisabled(index, disabled)
  }

  async flushFakeIp(): Promise<void> {
    await wait(380)
    demoEngine.addLog('info', '[cache] fakeip cache flushed, 284 entries removed')
  }

  async flushDns(): Promise<void> {
    await wait(380)
    demoEngine.addLog('info', '[cache] dns cache flushed, 126 entries removed')
  }

  async restartCore(): Promise<void> {
    await wait(1200)
    demoEngine.resetAfterRestart()
  }

  async reloadConfig(payload: ReloadConfigPayload): Promise<void> {
    await wait(900)
    const mixedPort = payload.payload?.match(/mixed-port:\s*(\d+)/)?.[1]
    if (mixedPort) demoEngine.patchConfigs({ 'mixed-port': Number(mixedPort) })
    demoEngine.addLog(
      'info',
      payload.path
        ? `[config] configuration reloaded from ${payload.path}`
        : '[config] configuration reloaded from inline payload',
    )
  }

  stream(handlers: StreamHandlers): () => void {
    return demoEngine.subscribe(handlers)
  }
}

export function createDemoTrafficSeed(): TrafficPoint[] {
  return demoEngine.getTrafficHistory()
}

export function createDemoLogSeed() {
  return demoEngine.getLogs()
}

export function createDemoMemorySeed(): MemorySample {
  return structuredClone(demoEngine.memory)
}
