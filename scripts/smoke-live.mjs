import path from 'node:path'
import { chromium } from 'playwright-core'
import { startMockController } from './mock-controller.mjs'

const baseUrl = process.env.WEBUI_URL ?? 'http://127.0.0.1:5173'
const edgePath =
  process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const mockPort = Number(process.env.MOCK_PORT ?? 19090)
const mockUrl = `http://127.0.0.1:${mockPort}`
const mock = await startMockController({ port: mockPort, secret: 'test-secret' })
const browser = await chromium.launch({ executablePath: edgePath, headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: 'zh-CN',
  colorScheme: 'light',
})
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseUrl })
const page = await context.newPage()
const errors = []
let allowRules500Error = false
const isExpectedProbe = (text, url) => url.includes('/version') || text.includes('/version')
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() !== 'error') return
  const text = message.text()
  const url = message.location()?.url ?? ''
  if (isExpectedProbe(text, url)) return
  if (allowRules500Error && url.includes('/rules/disable') && text.includes('500')) return
  errors.push(`console: ${text} (${url})`)
})

let passed = 0
function ok(label) {
  passed += 1
  console.log(`PASS L${passed.toString().padStart(2, '0')}  ${label}`)
}
function assert(condition, message) {
  if (!condition) throw new Error(`ASSERT: ${message}`)
}
async function go(hash) {
  await page.evaluate((nextHash) => {
    window.location.hash = nextHash
  }, hash)
  await page.waitForTimeout(600)
}
async function toast(text, timeout = 10000) {
  await page.getByText(text, { exact: false }).last().waitFor({ timeout })
}

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=网络运行', { timeout: 15000 })
  const setupDialog = page.locator('[role="dialog"]:not([data-type])')
  await setupDialog.getByRole('heading', { name: '添加核心' }).waitFor({ timeout: 5000 })
  assert((await setupDialog.textContent()).includes('未检测到可用的 mihomo 控制器'), '未连接时应弹出添加核心引导')
  await setupDialog.getByRole('button', { name: '在偏好设置中配置' }).click()
  await page.getByRole('heading', { name: '偏好设置', level: 1 }).waitFor()

  const controllerSection = page.getByRole('region', { name: '控制器连接' })
  await controllerSection.getByLabel('控制器地址').fill(mockUrl)
  await controllerSection.getByLabel('控制器密钥').fill('test-secret')
  await controllerSection.getByRole('button', { name: '测试连接' }).click()
  await controllerSection
    .getByRole('status')
    .filter({ hasText: '已连接 Mihomo v1.19.10-live-mock' })
    .waitFor({ timeout: 8000 })
  ok('真实 REST 探针使用 Bearer 密钥并通过版本校验')

  await controllerSection.getByRole('button', { name: '保存并连接' }).click()
  await toast('已连接真实控制器')
  await page.getByText('实时在线', { exact: true }).first().waitFor({ timeout: 8000 })
  await page.waitForTimeout(900)
  assert(mock.wsAuthFailures.length === 0, 'all WS connections should carry token')
  const openedPaths = new Set(mock.wsConnections)
  for (const streamPath of ['/traffic', '/memory', '/connections', '/logs']) {
    assert(openedPaths.has(streamPath), `WS stream ${streamPath} should connect`)
  }
  ok('四路 WebSocket 流（流量/内存/连接/日志）携带 token 建连')

  await go('#/')
  await page.getByRole('heading', { name: /网络运行/ }).waitFor()
  await page.waitForTimeout(1300)
  const dashboardText = await page.locator('main').textContent()
  assert(dashboardText.includes('Mihomo 控制器已连接'), 'dashboard should show live source')
  assert(!dashboardText.includes('演示数据模式'), 'dashboard must not label live as demo')
  await page.getByRole('button', { name: '更多' }).click()
  const moreDialog = page.locator('[role="dialog"]:not([data-type])')
  await moreDialog.waitFor({ timeout: 3000 })
  assert((await moreDialog.textContent()).includes('v1.19.10-live-mock'), 'more sheet should show live version')
  await page.keyboard.press('Escape')
  await moreDialog.waitFor({ state: 'hidden', timeout: 3000 })
  assert(/\d+\.\d+ MB\/s/.test(dashboardText), 'live traffic should render speed')
  assert(dashboardText.includes('条') && dashboardText.includes('活跃连接'), 'live connections metric should render')
  ok('实时概览展示真实版本、流量、连接与内存数据')

  await go('#/proxies')
  await page.getByRole('heading', { name: '代理节点', level: 1 }).waitFor()
  await page.waitForTimeout(500)
  const groups = page.getByRole('list', { name: '策略组' })
  await groups.getByRole('button', { name: /节点选择/ }).click()
  const rows = page.locator('ul[aria-label="候选节点列表"] li')
  await rows.filter({ hasText: '东京 · B' }).locator('[aria-pressed]').click()
  await toast('出口已切换')
  assert(mock.state.proxies['🚀 节点选择'].now === '🇯🇵 东京 · B', 'PUT /proxies group should mutate state')
  await page.getByRole('button', { name: '测试策略组延迟' }).click()
  await toast('测速完成', 10000)
  await page.getByRole('button', { name: /^测试 .* 延迟$/ }).first().click()
  await toast('77 ms', 9000)
  await page.keyboard.press('Escape')
  await rows.first().waitFor({ state: 'hidden' })
  ok('真实代理切换、整组测速与单节点测速接口生效')

  const original = mock.state.proxies
  const groupA = { name: '组A', type: 'Selector', all: ['DIRECT'], now: 'DIRECT' }
  const groupB = { ...groupA, name: '组B' }
  const custom = { name: '自定义组', type: 'custom-select', all: ['节点甲', '组A', '隐藏组', '不存在'], now: '组A' }
  const hiddenGroup = { ...groupA, name: '隐藏组', hidden: true, all: ['节点甲'], now: '节点甲' }
  const subscription = mock.state.proxyProviders['测试订阅'].proxies
  subscription.push({ name: '节点甲', type: 'Trojan', alive: true })
  mock.state.proxies = { 组A: groupA, 组B: groupB, 自定义组: custom, 隐藏组: hiddenGroup, DIRECT: original.DIRECT }
  async function checkOrder(expected) {
    await page.reload()
    const buttons = groups.getByRole('button')
    await buttons.nth(expected.length - 1).waitFor()
    await buttons.first().and(page.getByRole('button', { name: expected[0], exact: true })).waitFor()
    const labels = await buttons.evaluateAll(items => items.map(item => item.getAttribute('aria-label')))
    assert(labels.length === expected.length && expected.every((name, i) => labels[i] === name), `策略组顺序应为 ${expected}`)
  }
  await checkOrder(['组A', '组B', '自定义组'])
  mock.state.config['proxy-groups'] = [{ name: '自定义组' }]
  await checkOrder(['自定义组', '组A', '组B'])
  mock.state.config['proxy-groups'] = [{ name: '组B' }, { name: '隐藏组' }, { name: '组A' }, { name: '自定义组' }]
  await checkOrder(['组B', '组A', '自定义组'])
  assert(await groups.getByRole('button', { name: '隐藏组' }).count() === 0, '隐藏策略组不应出现在代理节点列表')
  await groups.getByRole('button', { name: '自定义组' }).click()
  const providerRow = rows.filter({ hasText: '节点甲' })
  await providerRow.waitFor()
  await rows.filter({ hasText: '组A' }).waitFor()
  assert(await rows.count() === 2, '只展示真实的订阅节点、嵌套组，并过滤隐藏组')
  await page.getByLabel('搜索节点').fill('节点甲')
  await providerRow.locator('[aria-pressed]').click()
  await providerRow.locator('[aria-pressed=true]').waitFor()
  assert(custom.now === '节点甲', '自定义组应通过 PUT 切换订阅节点')
  await providerRow.getByRole('button', { name: '测试 节点甲 延迟' }).click()
  await toast('节点可用', 9000)
  assert(
    mock.requests.some((request) => request.path === '/providers/proxies/测试订阅/节点甲/healthcheck'),
    '订阅节点测速应调用提供者节点 healthcheck 端点',
  )
  await go('#/')
  await page.getByRole('heading', { name: /网络运行/ }).waitFor()
  await page.getByRole('button', { name: '一键测速' }).click()
  await toast('已完成 3 个策略组测速')
  assert(['组A', '组B', '自定义组'].every(name => mock.requests.some(request => request.path === `/group/${name}/delay`)), '一键测速应调用所有可见组的延迟接口，包括自定义类型组')
  assert(!mock.requests.some(request => request.path === '/group/隐藏组/delay'), '隐藏策略组不应参与一键测速')
  mock.state.proxies = original
  delete mock.state.config['proxy-groups']
  subscription.pop()
  ok('策略组完整/部分/缺失配置排序，隐藏组过滤、自定义类型、嵌套组、订阅节点搜索切换与测速')

  await go('#/providers')
  await page.getByRole('heading', { name: '资源中心', level: 1 }).waitFor()
  await page.waitForTimeout(350)
  await page.getByRole('button', { name: '立即更新' }).first().click()
  await toast('订阅已更新')
  await page.getByRole('button', { name: '健康检查' }).first().click()
  await toast('健康检查完成')
  await page.getByRole('radio', { name: /规则提供者/ }).click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: '更新规则集 mock-rules' }).click()
  await toast('规则集已更新')
  ok('真实代理/规则提供者更新与健康检查接口生效')

  await go('#/rules')
  await page.getByRole('heading', { name: '路由规则', level: 1 }).waitFor()
  await page.waitForTimeout(350)
  assert((await page.locator('tbody tr').count()) === 5, 'mock rules should render 5 rows')

  let failToggleOnce = true
  const rulesRoute = '**/rules/disable'
  await page.route(rulesRoute, async (route) => {
    if (route.request().method() === 'PATCH' && failToggleOnce) {
      failToggleOnce = false
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'forced failure' }),
      })
      return
    }
    await route.continue()
  })
  allowRules500Error = true
  const firstRuleSwitch = page.locator('tbody tr').first().getByRole('switch')
  await firstRuleSwitch.click()
  await toast('操作未完成')
  await page.waitForTimeout(400)
  assert(mock.state.rules[0].extra.disabled !== true, '500 失败后 mock 状态不应改变')
  assert((await firstRuleSwitch.getAttribute('aria-checked')) === 'true', '失败后开关应保持启用状态')
  assert(await firstRuleSwitch.isEnabled(), '失败后开关应重新可操作')
  allowRules500Error = false
  await page.unroute(rulesRoute)
  ok('规则停用接口 500 时提示操作未完成、状态不漂移并可重试')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(350)
  assert((await page.locator('table[aria-label="路由规则"]').count()) === 0, '手机不挂载规则宽表')
  const mobileRuleSwitch = page.locator('ul[aria-label="规则列表"] > li').first().getByRole('switch')
  await mobileRuleSwitch.focus()
  await page.keyboard.press('Space')
  await toast('规则已临时停用')
  assert(mock.state.rules[0].extra.disabled === true, '手机 Space 切换应调用 PATCH /rules/disable')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.waitForTimeout(350)
  const desktopRuleSwitch = page.locator('tbody tr').first().getByRole('switch')
  await desktopRuleSwitch.focus()
  await page.keyboard.press('Space')
  await toast('规则已重新启用')
  assert(mock.state.rules[0].extra.disabled === false, 'second PATCH should enable rule')
  ok('真实规则列表渲染、失败恢复与手机 Space 禁用/启用接口生效')

  await go('#/connections')
  await page.getByRole('heading', { name: '实时连接', level: 1 }).waitFor()
  await page.waitForTimeout(500)
  assert((await page.locator('tbody tr').count()) === 3, 'mock connections should render 3 rows')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(350)
  assert((await page.locator('table[aria-label="实时连接"]').count()) === 0, '手机不挂载连接宽表')
  const mobileConnectionRows = page.locator('ul[aria-label="连接列表"] > li')
  assert((await mobileConnectionRows.count()) === 3, '手机连接列表应显示 3 条')
  const mobileHostButton = mobileConnectionRows.first().locator('button[aria-label^="查看连接 "]')
  await mobileHostButton.click()
  const connectionDialog = page.locator('[role="dialog"]:not([data-type])')
  await connectionDialog.getByText('Proxy chain').waitFor({ timeout: 3000 })
  await page.keyboard.press('Escape')
  await connectionDialog.waitFor({ state: 'hidden', timeout: 3000 })
  const returnedFocus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
  assert(returnedFocus.startsWith('查看连接 '), `Escape 后焦点应回到主机按钮，实际 ${returnedFocus}`)
  const mobileCloseButton = mobileConnectionRows.first().getByRole('button', {
    name: /^关闭连接 /,
  })
  assert(await mobileCloseButton.isVisible(), '手机关闭连接按钮应可见')
  await mobileCloseButton.click()
  await toast('连接已关闭')
  await page.waitForTimeout(400)
  assert(mock.state.connections.length === 2, 'DELETE one connection should remove it')
  await page.getByRole('button', { name: '关闭全部连接', exact: true }).first().click()
  const closeAllDialog = page.locator('[role="dialog"]:not([data-type])')
  await closeAllDialog.getByRole('button', { name: '取消', exact: true }).click()
  await closeAllDialog.waitFor({ state: 'hidden' })
  assert(mock.state.connections.length === 2, '取消关闭全部不应修改连接')
  await page.getByRole('button', { name: '关闭全部连接', exact: true }).first().click()
  await closeAllDialog.getByRole('button', { name: '关闭全部连接', exact: true }).click()
  await toast('已关闭全部连接')
  assert(mock.state.connections.length === 0, 'DELETE /connections should clear all')
  await page.getByText('当前没有活跃连接').waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.waitForTimeout(300)
  ok('真实连接 WebSocket 快照、手机详情回焦、单条关闭与全部关闭确认生效')

  await go('#/logs')
  await page.getByRole('heading', { name: '运行日志', level: 1 }).waitFor()
  await page.getByText('[mock] live log stream connected').waitFor({ timeout: 5000 })
  await page.getByText(/\[mock\] event #\d+ handled via/).first().waitFor({ timeout: 5000 })
  assert((await page.locator('ul[aria-label="运行日志"] > li').count()) > 0, '真实日志应渲染为列表项')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(350)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), '手机日志页不应横向溢出')
  const liveLogCopy = page.locator('ul[aria-label="运行日志"] > li').first().getByRole('button', { name: '复制这条日志' })
  assert(await liveLogCopy.isVisible(), '手机端复制按钮应直接可见')
  await liveLogCopy.click()
  await page.waitForTimeout(150)
  const liveCopied = await page.evaluate(() => navigator.clipboard.readText())
  assert(liveCopied.length > 0, '复制应写入剪贴板')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.waitForTimeout(300)
  ok('真实日志 WebSocket 多行 JSON 解析、手机换行不溢出与复制可达')

  await go('#/config')
  await page.getByRole('heading', { name: '配置中心', level: 1 }).waitFor()
  await page.waitForTimeout(350)
  await page.waitForTimeout(4500)
  const saveBar = page.getByRole('region', { name: '未保存的配置更改' })
  assert((await saveBar.count()) === 0, '无修改时保存栏不应挂载')
  const mixedInput = page.getByLabel('混合端口')
  await mixedInput.fill('7892')
  await saveBar.waitFor()
  await page.waitForTimeout(200)
  const saveBarHeight = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--save-bar-height')),
  )
  assert(saveBarHeight > 0, '保存栏应写入 --save-bar-height 供通知避让')
  await page.getByRole('button', { name: '保存并应用' }).click()
  await toast('配置已应用')
  await page.waitForTimeout(500)
  assert(mock.state.config['mixed-port'] === 7892, 'PATCH /configs should persist mixed port')
  assert((await saveBar.count()) === 0, '保存成功后保存栏应移除')
  await mixedInput.fill('7893')
  await saveBar.waitFor()
  await page.keyboard.press('Control+K')
  const paletteInput = page.getByPlaceholder('搜索页面、操作或关键词…')
  await paletteInput.waitFor({ timeout: 3000 })
  await paletteInput.fill('刷新全部数据')
  await paletteInput.press('Enter')
  await page.waitForTimeout(1200)
  assert((await mixedInput.inputValue()) === '7893', '刷新全部数据不应覆盖未保存配置')
  await page.getByRole('button', { name: '还原修改' }).click()
  await page.waitForTimeout(300)
  assert((await mixedInput.inputValue()) === '7892', '还原修改应恢复 baseline')
  assert((await saveBar.count()) === 0, '还原后保存栏应移除')
  await page.getByLabel('YAML 配置内容').fill('mixed-port: 7898\nmode: rule\nlog-level: info')
  await page.getByRole('button', { name: '重载配置' }).click()
  await toast('配置已重新加载')
  await page.waitForTimeout(1300)
  assert(mock.state.config['mixed-port'] === 7898, 'PUT /configs force should reload inline YAML')
  assert((await mixedInput.inputValue()) === '7898', 'reloaded value should refresh into the form')
  const cleanButtons = page.getByRole('button', { name: '清理', exact: true })
  await cleanButtons.nth(0).click()
  await toast('FakeIP 缓存已清理')
  await page.waitForTimeout(250)
  await cleanButtons.nth(1).click()
  await toast('DNS 缓存已清理')
  await page.getByRole('button', { name: '重启', exact: true }).click()
  await page.locator('[role="dialog"]:not([data-type])').getByRole('button', { name: '重启内核' }).click()
  await toast('内核已重启', 12000)
  ok('真实配置保存、YAML 热重载、缓存清理与重启接口生效')

  const expectedRoutes = [
    ['PATCH', '/configs'],
    ['PUT', '/configs'],
    ['PUT', '/proxies/🚀 节点选择'],
    ['GET', '/group/🚀 节点选择/delay'],
    ['PUT', '/providers/proxies/测试订阅'],
    ['GET', '/providers/proxies/测试订阅/healthcheck'],
    ['PUT', '/providers/rules/mock-rules'],
    ['PATCH', '/rules/disable'],
    ['DELETE', '/connections'],
    ['POST', '/cache/fakeip/flush'],
    ['POST', '/cache/dns/flush'],
    ['POST', '/restart'],
  ]
  for (const [method, routePath] of expectedRoutes) {
    assert(
      mock.requests.some((item) => item.method === method && item.path === routePath),
      `expected request ${method} ${routePath}`,
    )
  }
  assert(mock.restAuthFailures.length === 0, 'no REST auth failures allowed')
  ok('全部写操作均命中对应 mihomo REST 端点并携带正确鉴权')

  await go('#/settings')
  await page.getByRole('heading', { name: '偏好设置', level: 1 }).waitFor()
  const profileSection = page.getByRole('region', { name: '连接方案' })
  await profileSection.getByLabel('方案名称').fill('模拟控制器')
  await profileSection.getByLabel('方案控制器地址').fill(mockUrl)
  await profileSection.getByLabel('方案密钥').fill('test-secret')
  await profileSection.getByRole('button', { name: '保存为新方案' }).click()
  await toast('控制器方案已保存')
  assert((await profileSection.textContent()).includes('使用中'), '匹配当前连接的方案应标记使用中')
  await profileSection.getByLabel('方案名称').fill('不可达')
  await profileSection.getByLabel('方案控制器地址').fill('http://127.0.0.1:59999')
  await profileSection.getByRole('button', { name: '保存为新方案' }).click()
  await toast('控制器方案已保存')
  await profileSection.getByRole('button', { name: '应用', exact: true }).click()
  await toast('应用方案失败', 8000)
  await page.getByText('实时在线', { exact: true }).first().waitFor({ timeout: 8000 })
  await profileSection.getByRole('button', { name: '删除方案 不可达' }).click()
  await toast('已删除控制器方案')
  await page.getByRole('button', { name: '更多' }).click()
  const appliedDialog = page.locator('[role="dialog"]:not([data-type])')
  await appliedDialog.waitFor({ timeout: 3000 })
  assert((await appliedDialog.textContent()).includes('Mihomo 控制器'), 'connected view should show live controller')
  assert((await appliedDialog.textContent()).includes('v1.19.10-live-mock'), 'more sheet should show live version')
  await page.keyboard.press('Escape')
  await appliedDialog.waitFor({ state: 'hidden', timeout: 3000 })
  ok('连接方案保存、当前标记与不可达方案失败后保留实时连接')

  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: '偏好设置', level: 1 }).waitFor({ timeout: 15000 })
  await page.getByText('实时在线', { exact: true }).first().waitFor({ timeout: 8000 })
  assert((await page.locator('[role="dialog"]:not([data-type])').count()) === 0, '已保存控制器不应弹出添加核心引导')
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('hjvozb.gmgqkrmjua.k3') || '{}'),
  )
  assert(stored.endpoint === mockUrl && stored.secret === 'test-secret', '控制器地址与密钥应持久化')
  assert(!('mode' in stored), '持久化配置不应包含演示模式字段')
  await page.getByRole('button', { name: '更多' }).click()
  const reloadedDialog = page.locator('[role="dialog"]:not([data-type])')
  await reloadedDialog.waitFor({ timeout: 3000 })
  assert((await reloadedDialog.textContent()).includes('Mihomo 控制器'), 'reload should reconnect live')
  await page.keyboard.press('Escape')
  await reloadedDialog.waitFor({ state: 'hidden', timeout: 3000 })
  await page.screenshot({ path: path.resolve('.shots/live-settings.png'), fullPage: true })
  await go('#/')
  await page.waitForTimeout(1000)
  await page.screenshot({ path: path.resolve('.shots/live-dashboard.png'), fullPage: true })
  assert(!(await page.locator('body').textContent()).includes('演示'), 'live view must not include demo copy')
  ok('实时控制器配置持久化，刷新后自动重连')

  assert(errors.length === 0, `runtime errors detected: ${errors.join(' | ')}`)
  console.log(`\nALL ${passed} LIVE CHECKS PASSED — runtime errors: ${errors.length}`)
} finally {
  await browser.close()
  await mock.close()
}
