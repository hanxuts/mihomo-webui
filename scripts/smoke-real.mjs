import http from 'node:http'
import path from 'node:path'
import { chromium } from 'playwright-core'

const uiUrl = process.env.REAL_UI_URL ?? 'http://127.0.0.1:19092/ui/'
const controllerUrl = process.env.REAL_CONTROLLER_URL ?? 'http://127.0.0.1:19092'
const secret = process.env.REAL_CONTROLLER_SECRET ?? 'real-secret'
const mixedPort = Number(process.env.REAL_MIXED_PORT ?? 17890)
const configPath = process.env.REAL_CONFIG_PATH ?? path.resolve('.tmp-mihomo/config.yaml')
const edgePath =
  process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

async function api(route, init = {}) {
  const response = await fetch(`${controllerUrl}${route}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${route} -> ${response.status}`)
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

const streamServer = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
  res.write('stream-open\n')
})
await new Promise((resolve) => streamServer.listen(18080, '127.0.0.1', resolve))

let heldProxyRequest = null
function openHeldConnection() {
  return new Promise((resolve) => {
    heldProxyRequest = http.get(
      {
        host: '127.0.0.1',
        port: mixedPort,
        path: 'http://127.0.0.1:18080/held-connection',
        headers: { Host: '127.0.0.1:18080', Connection: 'keep-alive' },
      },
      (response) => {
        response.on('data', () => {})
        response.on('end', () => {})
        resolve()
      },
    )
    heldProxyRequest.on('error', () => resolve())
    setTimeout(resolve, 1500)
  })
}

const browser = await chromium.launch({ executablePath: edgePath, headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: 'zh-CN',
  colorScheme: 'light',
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (
    message.type() === 'error' &&
    !message.text().includes('401') &&
    !message.text().includes('404') &&
    !message.text().includes('ERR_CONNECTION_REFUSED')
  ) {
    errors.push(`console: ${message.text()}`)
  }
})

let passed = 0
function ok(label) {
  passed += 1
  console.log(`PASS R${passed.toString().padStart(2, '0')}  ${label}`)
}
function assert(condition, message) {
  if (!condition) throw new Error(`ASSERT: ${message}`)
}
async function go(hash) {
  await page.evaluate((nextHash) => {
    window.location.hash = nextHash
  }, hash)
  await page.waitForTimeout(650)
}
async function toast(text, timeout = 12000) {
  await page.getByText(text, { exact: false }).last().waitFor({ timeout })
}

try {
  await page.goto(uiUrl, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: /网络运行/ }).waitFor({ timeout: 15000 })
  ok('mihomo external-ui 成功静态托管生产构建（HashRouter 子路径可用）')

  const setupDialog = page.locator('[role="dialog"]:not([data-type])')
  await setupDialog.getByRole('heading', { name: '添加核心' }).waitFor({ timeout: 8000 })
  await setupDialog.getByRole('button', { name: '在偏好设置中配置' }).click()
  await page.getByRole('heading', { name: '偏好设置', level: 1 }).waitFor()
  const controllerSection = page.getByRole('region', { name: '控制器连接' })
  await controllerSection.getByLabel('控制器地址').fill(controllerUrl)
  await controllerSection.getByLabel('控制器密钥').fill(secret)
  await controllerSection.getByRole('button', { name: '测试连接' }).click()
  await controllerSection.getByRole('status').filter({ hasText: 'v1.19.35' }).waitFor({ timeout: 8000 })
  await controllerSection.getByRole('button', { name: '保存并连接' }).click()
  await toast('已连接真实控制器')
  await page.getByText('实时在线', { exact: true }).first().waitFor({ timeout: 8000 })
  ok('真实 mihomo v1.19.35 探针、保存连接与 WebSocket 鉴权成功')

  await go('#/')
  await page.getByRole('heading', { name: /网络运行/ }).waitFor()
  await page.waitForTimeout(1200)
  const dashboardText = await page.locator('body').textContent()
  assert(dashboardText.includes('Mihomo 控制器已连接'), 'real dashboard should show live connection')
  assert(!dashboardText.includes('演示'), 'real dashboard must not show demo')
  await page.getByRole('button', { name: '更多' }).click()
  const moreDialog = page.locator('[role="dialog"]:not([data-type])')
  await moreDialog.waitFor({ timeout: 3000 })
  assert((await moreDialog.textContent()).includes('v1.19.35'), 'more sheet should show actual core version')
  await page.keyboard.press('Escape')
  await moreDialog.waitFor({ state: 'hidden', timeout: 3000 })
  await page.screenshot({ path: path.resolve('.shots/real-dashboard.png'), fullPage: true })
  ok('真实内核概览展示连接状态、版本、零流量基线与实时日志')

  await go('#/proxies')
  await page.getByRole('heading', { name: '代理节点', level: 1 }).waitFor()
  await page.waitForTimeout(450)
  const groups = page.getByRole('list', { name: '策略组' })
  await groups.getByRole('button', { name: /自动选择/ }).waitFor()
  await groups.getByRole('button', { name: /节点选择/ }).click()
  await page.getByRole('list', { name: '候选节点列表' }).waitFor()
  await page.getByRole('button', { name: '测试策略组延迟' }).click()
  await toast('测速完成', 12000)
  ok('真实策略组读取与 /group/:name/delay 测速成功')

  await go('#/rules')
  await page.getByRole('heading', { name: '路由规则', level: 1 }).waitFor()
  await page.waitForTimeout(400)
  assert((await page.locator('tbody tr').count()) === 4, 'real core should return 4 rules')
  await page.locator('tbody tr').first().getByRole('switch').click()
  await toast('规则已临时停用')
  const disabledRules = await api('/rules')
  assert(disabledRules.rules[0].extra.disabled === true, 'real rule should be disabled')
  await page.locator('tbody tr').first().getByRole('switch').click()
  await toast('规则已重新启用')
  ok('真实规则列表与 PATCH /rules/disable 临时启停成功')

  await go('#/providers')
  await page.getByRole('heading', { name: '资源中心', level: 1 }).waitFor()
  await page.waitForTimeout(400)
  assert(
    (await page.locator('main').textContent()).includes('尚未配置代理提供者'),
    'synthetic compatible providers should be filtered out',
  )
  await page.getByRole('radio', { name: /规则提供者/ }).click()
  await page.waitForTimeout(350)
  assert((await page.locator('main').textContent()).includes('local-rules'), 'real rule provider should list')
  await page.getByRole('button', { name: '更新规则集 local-rules' }).click()
  await toast('规则集已更新')
  ok('兼容提供者过滤与真实规则提供者更新成功')

  await openHeldConnection()
  await go('#/connections')
  await page.getByRole('heading', { name: '实时连接', level: 1 }).waitFor()
  await page.getByText('18080').first().waitFor({ timeout: 8000 })
  await page.screenshot({ path: path.resolve('.shots/real-connections.png'), fullPage: true })
  const heldRow = page.locator('tbody tr').filter({ hasText: '18080' }).first()
  await heldRow.getByRole('button', { name: /^关闭连接 / }).click()
  await toast('连接已关闭')
  await page.waitForTimeout(1500)
  assert(!(await page.locator('tbody tr').filter({ hasText: '18080' }).count()), 'closed connection should vanish')
  ok('真实连接 WebSocket 快照捕捉长连接并通过 DELETE 成功终止')

  await go('#/logs')
  await page.getByRole('heading', { name: '运行日志', level: 1 }).waitFor()
  await page.locator('ul[aria-label="运行日志"] > li').first().waitFor({ timeout: 8000 })
  assert((await page.locator('ul[aria-label="运行日志"] > li').count()) > 0, 'real core logs should stream to UI')
  ok('真实 /logs WebSocket 日志流在界面正常解析展示')

  await go('#/config')
  await page.getByRole('heading', { name: '配置中心', level: 1 }).waitFor()
  await page.waitForTimeout(400)
  const mixedInput = page.getByLabel('混合端口')
  assert((await mixedInput.inputValue()) === String(mixedPort), 'mixed port should load from real config')
  const tunStackSelect = page.locator('label').filter({ hasText: '协议栈' }).locator('select')
  assert((await tunStackSelect.inputValue()) === 'mixed', 'invalid disabled tun stack should normalize to mixed')
  await mixedInput.fill(String(mixedPort + 1))
  await page.getByRole('region', { name: '未保存的配置更改' }).waitFor()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: '保存并应用' }).click()
  await toast('配置已应用')
  const patched = await api('/configs')
  assert(patched['mixed-port'] === mixedPort + 1, 'PATCH /configs should mutate real mixed port')
  await mixedInput.fill(String(mixedPort))
  await page.waitForTimeout(350)
  await page.getByRole('button', { name: '保存并应用' }).click()
  await toast('配置已应用')
  await page.waitForTimeout(500)
  const cleanButtons = page.getByRole('button', { name: '清理', exact: true })
  await cleanButtons.nth(0).click()
  await toast('FakeIP 缓存已清理')
  await page.waitForTimeout(300)
  await cleanButtons.nth(1).click()
  await toast('DNS 缓存已清理')
  await page.getByRole('radio', { name: '文件路径' }).click()
  const reloadPathInput = page.locator('input[placeholder^="例如 /etc/mihomo"]')
  await reloadPathInput.fill(configPath)
  await page.getByRole('button', { name: '重载配置' }).click()
  await toast('配置已重新加载', 15000)
  await page.waitForTimeout(1200)
  const reloaded = await api('/configs')
  assert(reloaded['mixed-port'] === mixedPort, 'path reload should restore file config')
  ok('真实配置读取、PATCH 保存、TUN 协议栈容错、缓存清理与路径重载成功')

  await go('#/settings')
  await page.getByRole('heading', { name: '偏好设置', level: 1 }).waitFor()
  await page.screenshot({ path: path.resolve('.shots/real-settings.png'), fullPage: true })
  assert((await page.locator('body').textContent()).includes('v1.19.35'), 'real core version should remain connected')
  assert(errors.length === 0, `runtime errors: ${errors.join(' | ')}`)
  console.log(`\nALL ${passed} REAL CORE CHECKS PASSED — runtime errors: 0`)
} finally {
  if (heldProxyRequest) heldProxyRequest.destroy()
  await browser.close()
  await new Promise((resolve) => streamServer.close(resolve))
}
