import { chromium } from 'playwright-core'
import { startTestController } from './test-controller.mjs'

const baseUrl = process.env.WEBUI_URL ?? 'http://127.0.0.1:5173'
const edgePath =
  process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const STORAGE_KEY = 'mihomo.appearance.v1'
const CONTROLLER_STORAGE_KEY = 'hjvozb.gmgqkrmjua.k3'
const controllerPort = Number(process.env.TEST_CONTROLLER_PORT ?? 19190)
const controllerUrl = `http://127.0.0.1:${controllerPort}`
const testController = await startTestController({ port: controllerPort, secret: '' })
const controllerSeed = JSON.stringify({ endpoint: controllerUrl, secret: '', profiles: [] })
const LIGHT_BG = 'rgb(240, 241, 242)'
const DARK_BG = 'rgb(0, 0, 0)'

const browser = await chromium.launch({ executablePath: edgePath, headless: true })
let passed = 0
let mainContext = null

function ok(label) {
  passed += 1
  console.log(`PASS ${passed.toString().padStart(2, '0')}  ${label}`)
}
function assert(condition, message) {
  if (!condition) throw new Error(`ASSERT: ${message}`)
}
function isExpectedProbe(text, url) {
  return url.includes('/version') || text.includes('/version')
}

async function openTrackedPage(contextOptions = {}, initScript = null, initArg = null) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'zh-CN',
    colorScheme: 'light',
    ...contextOptions,
  })
  await context.addInitScript(
    ({ key, value }) => {
      try {
        if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value)
      } catch {
        // Storage may be intentionally blocked by a test.
      }
    },
    { key: CONTROLLER_STORAGE_KEY, value: controllerSeed },
  )
  if (initScript) {
    if (initArg === null) await context.addInitScript(initScript)
    else await context.addInitScript(initScript, initArg)
  }
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (isExpectedProbe(text, message.location()?.url ?? '')) return
    errors.push(`console: ${text} (${message.location()?.url ?? ''})`)
  })
  return { context, page, errors }
}

async function go(page, hash) {
  await page.evaluate((nextHash) => {
    window.location.hash = nextHash
  }, hash)
  await page.waitForTimeout(650)
}
async function toast(page, text, timeout = 9000) {
  await page.getByText(text, { exact: false }).last().waitFor({ timeout })
}
async function waitHeading(page, name, timeout = 15000) {
  await page.getByRole('heading', { name, level: 1 }).waitFor({ timeout })
}
async function waitForBoot(page) {
  await page.waitForSelector('text=网络运行', { timeout: 15000 })
  await page.waitForTimeout(1500)
}
function rootState(page) {
  return page.evaluate(() => {
    const root = document.documentElement
    return {
      dark: root.classList.contains('dark'),
      theme: root.dataset.theme,
      ambient: root.dataset.ambient,
      glass: root.dataset.glass,
      reduceMotion: root.dataset.reduceMotion,
      bg: getComputedStyle(document.body).backgroundColor,
      stored: window.localStorage.getItem('mihomo.appearance.v1'),
      keys: Object.keys(JSON.parse(window.localStorage.getItem('mihomo.appearance.v1') || '{}')),
    }
  })
}
function noHorizontalOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement
    return doc.scrollWidth <= doc.clientWidth + 1
  })
}

try {
  // ---------------------------------------------------------------- main page
  mainContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'zh-CN',
    colorScheme: 'light',
    acceptDownloads: true,
  })
  await mainContext.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseUrl })
  await mainContext.addInitScript(
    ({ key, value }) => {
      try {
        if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value)
      } catch {
        // Storage may be intentionally blocked by a test.
      }
    },
    { key: CONTROLLER_STORAGE_KEY, value: controllerSeed },
  )
  const page = await mainContext.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (isExpectedProbe(text, message.location()?.url ?? '')) return
    errors.push(`console: ${text} (${message.location()?.url ?? ''})`)
  })

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await waitForBoot(page)
  await waitHeading(page, '网络运行')
  await page.getByText('实时在线', { exact: true }).first().waitFor({ timeout: 8000 })
  assert(!(await page.locator('body').textContent()).includes('演示'), '未连接时不应回退演示数据')
  ok('首次启动自动探测并连接真实控制器')

  // Dashboard modes, exit chain and keyboard interaction on the radiogroup
  const networkRegion = page.getByRole('region', { name: '网络状态' })
  const dashboardText = await page.locator('main').textContent()
  assert(
    !dashboardText.includes('当前出口') &&
      !dashboardText.includes('策略组总览') &&
      !dashboardText.includes('最近动态'),
    '首页不应显示已移除的当前出口、策略组总览与最近动态',
  )
  await page.getByRole('radio', { name: '全局', exact: true }).click()
  await toast(page, '已切换为全局模式')
  assert((await networkRegion.textContent()).includes('全局模式'), '模式卡片应显示全局模式')
  await page.waitForTimeout(350)
  await page.getByRole('radio', { name: '直连', exact: true }).click()
  await toast(page, '已切换为直连模式')
  assert((await networkRegion.textContent()).includes('直连模式'), '直连模式应显示在模式卡片')
  await page.waitForTimeout(350)
  const modeGroup = page.getByRole('radiogroup', { name: '代理模式' })
  await modeGroup.getByRole('radio', { name: '规则', exact: true }).click()
  await toast(page, '已切换为规则模式')
  await modeGroup.getByRole('radio', { name: '规则', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(500)
  assert(
    (await modeGroup.getByRole('radio', { name: '全局', exact: true }).getAttribute('aria-checked')) === 'true',
    'ArrowRight 应选中全局',
  )
  await page.keyboard.press('Home')
  await page.waitForTimeout(500)
  assert(
    (await modeGroup.getByRole('radio', { name: '规则', exact: true }).getAttribute('aria-checked')) === 'true',
    'Home 应回到规则',
  )
  const tabIndexes = await modeGroup.getByRole('radio').evaluateAll((nodes) =>
    nodes.map((node) => node.tabIndex),
  )
  assert(tabIndexes.filter((value) => value === 0).length === 1, '单选组在 Tab 序列中只能有一项')
  await page.getByRole('button', { name: '一键测速' }).click()
  await toast(page, '已完成 8 个策略组测速', 12000)
  ok('概览模式切换、已移除区块隐藏、键盘单选与一键测速')

  // Command palette (Ctrl+K / Meta+K, keyboard selection, no match, Escape)
  await page.keyboard.press('Control+K')
  let paletteInput = page.getByPlaceholder('搜索页面、操作或关键词…')
  await paletteInput.waitFor({ timeout: 3000 })
  await page.keyboard.press('Escape')
  await paletteInput.waitFor({ state: 'hidden', timeout: 3000 })
  await page.keyboard.press('Meta+K')
  paletteInput = page.getByPlaceholder('搜索页面、操作或关键词…')
  await paletteInput.waitFor({ timeout: 3000 })
  await paletteInput.fill('主题')
  await page.keyboard.press('ArrowDown')
  const activeLabel = await page.locator('[data-index][class*="accent-soft"]').first().textContent()
  assert(activeLabel?.includes('切换到深色外观'), 'ArrowDown 应高亮主题操作项')
  await paletteInput.fill('__coui_no_match__')
  await page.getByText('没有找到匹配项').waitFor({ timeout: 2000 })
  await paletteInput.fill('规则')
  await paletteInput.press('Enter')
  await page.waitForTimeout(600)
  assert(page.url().includes('#/rules'), '命令面板应跳转到规则页')
  await waitHeading(page, '路由规则')
  ok('Ctrl+K 与 Meta+K 命令面板、方向键选择、无结果与跳转')

  // Notification bell popover
  await page.getByRole('button', { name: '最近告警' }).click()
  await page.getByText('最近告警', { exact: true }).waitFor({ timeout: 3000 })
  await page.mouse.click(700, 500)
  await page.getByText('最近告警', { exact: true }).waitFor({ state: 'hidden', timeout: 3000 })
  await page.getByRole('button', { name: '最近告警' }).click()
  await page.getByText('最近告警', { exact: true }).waitFor({ timeout: 3000 })
  await page.keyboard.press('Escape')
  await page.getByText('最近告警', { exact: true }).waitFor({ state: 'hidden', timeout: 3000 })
  ok('告警浮层打开、外点与 Escape 关闭')

  // Rules page: search, keyboard switch toggle, pagination
  const ruleSearch = page.getByLabel('搜索规则')
  await ruleSearch.fill('openai')
  await page.waitForTimeout(250)
  const filteredRows = page.locator('tbody tr')
  assert((await filteredRows.count()) > 0, '规则搜索应返回行')
  const ruleSwitch = filteredRows.first().getByRole('switch')
  await ruleSwitch.focus()
  await page.keyboard.press('Space')
  await toast(page, '规则已临时停用')
  await ruleSwitch.focus()
  await page.keyboard.press('Space')
  await toast(page, '规则已重新启用')
  await ruleSearch.fill('')
  await page.waitForTimeout(250)
  await page.getByRole('button', { name: '下一页' }).click()
  await page.getByText(/第\s*2\s*\/\s*7\s*页/).waitFor({ timeout: 3000 })
  ok('规则搜索、Space 启停与分页')

  // Rules page 2 resize: desktop table <-> mobile list, query preserved, no document overflow
  assert((await page.locator('table[aria-label="路由规则"] tbody tr').count()) === 12, '桌面第 2 页应有 12 行')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(350)
  assert((await page.locator('table[aria-label="路由规则"]').count()) === 0, '手机不应挂载宽表')
  const mobileRules = page.locator('ul[aria-label="规则列表"] > li')
  assert((await mobileRules.count()) === 12, '手机规则列表应显示同一页 12 条')
  assert((await page.getByText(/第\s*2\s*\/\s*7\s*页/).count()) > 0, '手机分页应保留当前页')
  assert(await noHorizontalOverflow(page), '手机规则页不应横向溢出')
  await ruleSearch.fill('__coui_no_match__')
  await page.getByText('没有符合条件的规则').waitFor({ timeout: 3000 })
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await page.waitForTimeout(350)
  assert((await page.getByLabel('搜索规则').inputValue()) === '', '取消应清空搜索')
  assert((await mobileRules.count()) === 12, '取消后应恢复匹配记录')
  await page.getByRole('combobox', { name: '启用状态' }).selectOption({ label: '仅已启用' })
  await page.getByLabel('搜索规则').fill('openai')
  await page.getByLabel('搜索规则').press('Escape')
  await page.waitForTimeout(350)
  assert((await page.getByLabel('搜索规则').inputValue()) === '', 'Escape 应清空搜索')
  assert(
    (await page.getByRole('combobox', { name: '启用状态' }).inputValue()) === 'enabled',
    '取消搜索不应清除其他筛选',
  )
  await page.getByRole('combobox', { name: '启用状态' }).selectOption({ label: '全部状态' })
  await page.setViewportSize({ width: 840, height: 900 })
  await page.waitForTimeout(350)
  assert((await page.locator('table[aria-label="路由规则"]').count()) === 1, '840px 应恢复桌面表格')
  assert((await page.locator('table[aria-label="路由规则"] tbody tr').count()) === 12, '桌面表格应保留同一页')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.waitForTimeout(300)
  ok('规则页 1440→390→840 切换保留同一查询/分页，取消/Escape 与无溢出')

  // Proxies page
  await go(page, '#/proxies')
  await waitHeading(page, '代理节点')
  const groups = page.getByRole('list', { name: '策略组' }).getByRole('button')
  const picker = page.locator('[role="dialog"]:not([data-type])')
  const expectedGroups = ['流媒体', '自定义策略', '节点选择', '自动选择', 'AI 服务', '国内直连', '漏网之鱼', '广告拦截']
  await groups.nth(7).waitFor()
  const labels = await groups.evaluateAll(items => items.map(item => item.getAttribute('aria-label')))
  assert(labels.length === expectedGroups.length && expectedGroups.every((name, i) => labels[i].endsWith(name)), '策略组应按配置排序')
  assert(!await picker.isVisible(), '默认只显示组入口')
  const rows = picker.locator('li')
  const custom = groups.nth(1)
  await custom.click()
  await picker.getByLabel('搜索节点').fill('东京')
  await rows.filter({ hasText: '东京 · 樱雾 01' }).waitFor()
  assert(await rows.count() === 1, '自定义组应按节点名筛选')
  await rows.locator('[aria-pressed]').click()
  await rows.locator('[aria-pressed=true]').waitFor()
  await toast(page, '出口已切换')
  await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label')?.endsWith('自定义策略'))
  assert((await custom.innerText()).includes('樱雾 01'), '关闭后组入口应显示新出口')
  await page.setViewportSize({ width: 390, height: 844 })
  await groups.last().click({ timeout: 4000 })
  await picker.getByRole('heading', { name: /广告拦截/ }).waitFor()
  await page.goBack()
  await picker.waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 320, height: 640 })
  await groups.nth(3).click()
  await picker.getByRole('heading', { name: /自动选择/ }).waitFor()
  await rows.last().scrollIntoViewIfNeeded()
  assert(await picker.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight), '手机弹窗不应越界')
  await picker.getByRole('button', { name: '测试策略组延迟' }).click()
  await toast(page, '测速完成', 12000)
  await picker.getByRole('button', { name: '🇯🇵 东京 · 樱雾 02', exact: true }).click()
  await toast(page, '出口已切换')
  await picker.getByRole('button', { name: '恢复自动' }).click()
  await toast(page, '已恢复自动调度')
  await picker.getByRole('button', { name: /^测试 .* 延迟$/ }).first().click()
  await toast(page, /节点可用|延迟测试完成/, 9000)
  await page.goBack()
  await picker.waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await groups.nth(2).click()
  await picker.getByRole('button', { name: '🇯🇵 东京 · 樱雾 02', exact: true }).click()
  await toast(page, '出口已切换')
  await page.waitForFunction(() => document.querySelectorAll('ul[aria-label="策略组"] li')[2]?.textContent?.includes('东京 · 樱雾 02'))
  assert((await page.locator('ul[aria-label="策略组"] li').nth(2).textContent())?.includes('东京 · 樱雾 02'), '策略组入口应反映所选出口')
  await picker.getByRole('button', { name: '关闭', exact: true }).click()
  await picker.waitFor({ state: 'hidden' })
  ok('策略组切换、单节点/整组测速、固定与恢复自动')

  // Providers page
  await go(page, '#/providers')
  await waitHeading(page, '资源中心')
  await page.getByRole('button', { name: /查看全部节点（11）/ }).click()
  const nodeDialog = page.locator('[role="dialog"]:not([data-type])')
  await nodeDialog.getByText('ColorBoard 节点 · 节点列表').waitFor()
  assert(
    (await nodeDialog.locator('ul[aria-label="提供者节点"] > li').count()) >= 11,
    '提供者详情应列出 11 个节点',
  )
  await nodeDialog.getByRole('button', { name: '完成', exact: true }).click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: '健康检查' }).first().click()
  await toast(page, '健康检查完成', 10000)
  await page.getByRole('button', { name: '立即更新' }).first().click()
  await toast(page, '订阅已更新', 10000)
  await page.getByRole('radio', { name: /规则提供者/ }).click()
  await page.waitForTimeout(350)
  await page.getByRole('button', { name: '更新规则集 category-ads-all' }).click()
  await toast(page, '规则集已更新', 10000)
  ok('订阅节点浏览、健康检查、更新订阅与规则集')

  // Connections page
  await go(page, '#/connections')
  await waitHeading(page, '实时连接')
  const connectionSearch = page.getByLabel('搜索连接')
  await connectionSearch.fill('https')
  await page.waitForTimeout(300)
  await page.locator('tbody tr').first().locator('button').first().click()
  const detailDialog = page.locator('[role="dialog"]:not([data-type])')
  await detailDialog.getByText('Proxy chain').waitFor()
  await detailDialog.getByRole('button', { name: '关闭', exact: true }).click()
  await page.waitForTimeout(300)
  await connectionSearch.fill('')
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: /^关闭连接 / }).first().click()
  await toast(page, '连接已关闭')
  await page.getByRole('button', { name: '关闭全部连接' }).click()
  await page.locator('[role="dialog"]:not([data-type])').getByRole('button', { name: '关闭全部连接' }).click()
  await toast(page, '已关闭全部连接')
  ok('连接搜索、详情对话框、单条关闭与全部关闭确认')

  // Logs page
  await go(page, '#/logs')
  await waitHeading(page, '运行日志')
  await page.getByRole('button', { name: '暂停视图' }).click()
  await page.waitForTimeout(2600)
  const resumeButton = page.getByRole('button', { name: /继续接收（\d+ 条新日志）/ })
  await resumeButton.waitFor({ timeout: 3000 })
  await resumeButton.click()
  await page.getByRole('button', { name: /^错误 \d+$/ }).click()
  await page.waitForTimeout(300)
  const logRows = page.locator('ul[aria-label="运行日志"] > li')
  assert((await logRows.count()) > 0, '错误级别筛选应显示日志')
  const firstLogText = await logRows.first().textContent()
  assert(firstLogText.includes('ERROR'), '筛出的日志应为 ERROR')
  await page.getByRole('button', { name: /^全部 \d+$/ }).click()
  const logSearch = page.getByLabel('搜索日志')
  await logSearch.fill('chatgpt')
  await page.waitForTimeout(300)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出日志' }).click()
  const download = await downloadPromise
  assert(download.suggestedFilename().startsWith('mihomo-logs-'), '日志导出文件名前缀')
  assert(download.suggestedFilename().endsWith('.log'), '日志导出应结束于 .log')
  await logSearch.fill('')
  await page.waitForTimeout(250)
  const logCopyRow = logRows.first()
  const copyButton = logCopyRow.getByRole('button', { name: '复制这条日志' })
  assert(await copyButton.isVisible(), '复制按钮应始终可见')
  await copyButton.click()
  await page.waitForTimeout(200)
  const copiedMessage = await page.evaluate(() => navigator.clipboard.readText())
  assert(copiedMessage.length > 0, '复制日志应写入剪贴板')
  await page.getByRole('button', { name: '暂停视图' }).click()
  await page.waitForTimeout(150)
  await page.getByRole('button', { name: /继续接收/ }).click()
  ok('日志暂停/恢复缓存、级别筛选、搜索、复制与导出')

  // Config page
  await go(page, '#/config')
  await waitHeading(page, '配置中心')
  const saveBar = page.getByRole('region', { name: '未保存的配置更改' })
  assert((await saveBar.count()) === 0, '未修改时不应挂载保存栏')
  const mixedInput = page.getByLabel('混合端口')
  await mixedInput.fill('7895')
  await saveBar.waitFor()
  await page.getByRole('button', { name: '保存并应用' }).click()
  await toast(page, '配置已应用')
  await page.waitForTimeout(800)
  assert((await mixedInput.inputValue()) === '7895', '混合端口保存后应保持')
  assert((await saveBar.count()) === 0, '保存成功后应移除保存栏')
  await mixedInput.fill('7893')
  await saveBar.waitFor()
  await page.keyboard.press('Control+K')
  const refreshPalette = page.getByPlaceholder('搜索页面、操作或关键词…')
  await refreshPalette.waitFor({ timeout: 3000 })
  await refreshPalette.fill('刷新全部数据')
  await refreshPalette.press('Enter')
  await page.waitForTimeout(1200)
  assert((await mixedInput.inputValue()) === '7893', '轮询/手动刷新不应覆盖未保存配置')
  await page.getByRole('button', { name: '还原修改' }).click()
  await page.waitForTimeout(300)
  assert((await mixedInput.inputValue()) === '7895', '还原修改应恢复 baseline')
  assert((await saveBar.count()) === 0, '还原后应移除保存栏')
  const yamlArea = page.getByLabel('YAML 配置内容')
  await yamlArea.fill('mixed-port: 7897\nmode: rule\nlog-level: info')
  await page.getByRole('button', { name: '重载配置' }).click()
  await toast(page, '配置已重新加载', 10000)
  await page.waitForTimeout(1400)
  assert((await mixedInput.inputValue()) === '7897', '内联 YAML 重载应更新混合端口')
  const cleanButtons = page.getByRole('button', { name: '清理', exact: true })
  await cleanButtons.nth(0).click()
  await toast(page, 'FakeIP 缓存已清理', 8000)
  await page.waitForTimeout(300)
  await cleanButtons.nth(1).click()
  await toast(page, 'DNS 缓存已清理', 8000)
  await page.getByRole('button', { name: '重启', exact: true }).click()
  await page.locator('[role="dialog"]:not([data-type])').getByRole('button', { name: '重启内核' }).click()
  await toast(page, '内核已重启', 10000)
  ok('配置校验保存、dirty 刷新保护/还原、YAML 重载、缓存清理与重启')

  // Settings: appearance persistence + theme system mode (main page)
  await go(page, '#/settings')
  await waitHeading(page, '偏好设置')
  const lightRadio = page.getByRole('radio', { name: '浅色', exact: true })
  const darkRadio = page.getByRole('radio', { name: '深色', exact: true })
  const systemRadio = page.getByRole('radio', { name: '跟随系统', exact: true })
  await lightRadio.click()
  await page.waitForTimeout(150)
  let state = await rootState(page)
  assert(state.theme === 'light' && state.bg === LIGHT_BG, '浅色主题背景应为 #F0F1F2')
  await darkRadio.click()
  await page.waitForTimeout(200)
  state = await rootState(page)
  assert(state.theme === 'dark' && state.dark && state.bg === DARK_BG, '深色主题背景应为 #000000')
  assert(state.ambient === undefined && state.glass === undefined, '不再设置 ambient/glass 属性')
  await systemRadio.click()
  await page.emulateMedia({ colorScheme: 'light' })
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  assert((await rootState(page)).theme === 'light', '跟随系统应响应浅色')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  assert((await rootState(page)).theme === 'dark', '跟随系统应响应深色')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitHeading(page, '偏好设置')
  assert(await systemRadio.isChecked(), '刷新后保留跟随系统选项')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  assert((await rootState(page)).theme === 'light', '刷新后仍跟随系统')
  await darkRadio.click()
  await page.waitForTimeout(200)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.waitForTimeout(200)
  assert((await rootState(page)).theme === 'dark', '显式深色不被系统浅色覆盖')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitHeading(page, '偏好设置')
  assert(await darkRadio.isChecked(), '刷新后保留显式深色')
  await page.emulateMedia({ colorScheme: 'light' })
  await lightRadio.click()
  await page.waitForTimeout(200)
  ok('浅色/深色/跟随系统、系统变化与刷新持久化')

  // Settings: profiles & unreachable controller
  const profileSection = page.getByRole('region', { name: '连接方案' })
  await profileSection.getByLabel('方案名称').fill('本机测试')
  await profileSection.getByLabel('方案控制器地址').fill('http://127.0.0.1:9090')
  await profileSection.getByLabel('方案密钥').fill('abc12345')
  await profileSection.getByRole('button', { name: '保存为新方案' }).click()
  await toast(page, '控制器方案已保存')
  assert((await profileSection.textContent()).includes('本机测试'), '保存的方案应显示')
  assert(!(await profileSection.textContent()).includes('abc12345'), '方案密钥应被掩码显示')
  await profileSection.getByRole('button', { name: '删除方案 本机测试' }).click()
  await toast(page, '已删除控制器方案')
  assert(!(await profileSection.textContent()).includes('本机测试'), '删除后方案应消失')

  const controllerSection = page.getByRole('region', { name: '控制器连接' })
  await controllerSection.getByLabel('控制器地址').fill('http://127.0.0.1:59999')
  await controllerSection.getByLabel('控制器密钥').fill('')
  await controllerSection.getByRole('button', { name: '测试连接' }).click()
  await controllerSection.getByRole('status').filter({ hasText: '无法连接控制器' }).waitFor({ timeout: 8000 })
  ok('连接方案新增/删除（密钥掩码）与不可达控制器错误提示')

  // Settings: mobile collapsed top bar and rule search cancel/Escape
  const mobile = await openTrackedPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const mobilePage = mobile.page
  try {
    await mobilePage.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
    await waitHeading(mobilePage, '偏好设置')
    await mobilePage.waitForTimeout(700)
    const header = mobilePage.locator('header.coui-topbar')
    const title = mobilePage.locator('h1')
    let box = await header.boundingBox()
    let fontSize = await title.evaluate((node) => getComputedStyle(node).fontSize)
    assert(Math.abs(box.height - 116) <= 1, `settings 顶栏展开高度应为 116，实际 ${box.height}`)
    assert(fontSize === '40px', `settings 展开标题应为 40px，实际 ${fontSize}`)
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.waitForTimeout(200)
    for (let i = 0; i < 3; i += 1) {
      await mobilePage.evaluate(() => window.scrollBy(0, 120))
      await mobilePage.waitForTimeout(200)
    }
    const scrolled = await mobilePage.evaluate(() => window.scrollY)
    assert(scrolled >= 64, `settings 页面应可滚动，实际 scrollY=${scrolled}`)
    box = await header.boundingBox()
    fontSize = await title.evaluate((node) => getComputedStyle(node).fontSize)
    assert(Math.abs(box.height - 52) <= 1, `settings 滚动后顶栏应折叠到 52，实际 ${box.height}`)
    assert(fontSize === '18px', `settings 折叠标题应为 18px，实际 ${fontSize}`)

    // Bottom navigation and More sheet: floating five entries, scroll show/hide, focus trap
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.waitForFunction(
      () => !document.querySelector('nav[aria-label="主导航"]')?.hasAttribute('data-hidden'),
    )
    await mobilePage.waitForTimeout(300)
    const bottomNav = mobilePage.getByRole('navigation', { name: '主导航' })
    await bottomNav.waitFor()
    const navLabels = await bottomNav.locator('a, button').allInnerTexts()
    assert(
      JSON.stringify(navLabels.map((label) => label.trim())) ===
        JSON.stringify(['首页', '代理节点', '日志', '设置', '更多']),
      `底栏入口应仅包含 首页/代理节点/日志/设置/更多，实际 ${navLabels.join('|')}`,
    )
    assert((await mobilePage.locator('aside').count()) === 0, '底栏布局不应挂载侧栏')
    const navBox = await bottomNav.boundingBox()
    assert(
      navBox && Math.abs(navBox.y + navBox.height - (844 - 12)) <= 1,
      '浮动底栏应距视口底部 12px',
    )
    assert(navBox && navBox.x > 0 && navBox.x + navBox.width < 390, '底栏应左右留白')
    const navRadius = await bottomNav.evaluate((node) => Number.parseFloat(getComputedStyle(node).borderRadius))
    assert(navRadius >= 28, `浮动底栏应为大圆角，实际 ${navRadius}`)
    await mobilePage.evaluate(() => window.scrollTo(0, 320))
    await mobilePage.waitForFunction(
      () => document.querySelector('nav[aria-label="主导航"]')?.getAttribute('data-hidden') === 'true',
    )
    assert(
      (await bottomNav.evaluate((node) => getComputedStyle(node).pointerEvents)) === 'none',
      '向下滚动后底栏应隐藏且不可点击',
    )
    await mobilePage.evaluate(() => window.scrollTo(0, 180))
    await mobilePage.waitForFunction(
      () => !document.querySelector('nav[aria-label="主导航"]')?.hasAttribute('data-hidden'),
    )
    await mobilePage.evaluate(() => window.scrollTo(0, 0))
    await mobilePage.waitForFunction(
      () => !document.querySelector('nav[aria-label="主导航"]')?.hasAttribute('data-hidden'),
    )
    await mobilePage.waitForTimeout(300)
    const moreButton = bottomNav.getByRole('button', { name: '更多' })
    await moreButton.click()
    const dialog = mobilePage.locator('[role="dialog"]:not([data-type])')
    await dialog.waitFor({ timeout: 3000 })
    const dialogRadius = await dialog.evaluate((node) => Number.parseFloat(getComputedStyle(node).borderRadius))
    assert(Math.abs(dialogRadius - 32) <= 0.5, `更多面板应为 32px 圆角，实际 ${dialogRadius}`)
    for (let i = 0; i < 4; i += 1) {
      await mobilePage.keyboard.press('Tab')
      const inside = await mobilePage.evaluate(
        () => Boolean(document.activeElement?.closest('[role="dialog"]')),
      )
      assert(inside, '更多面板焦点不应逃出')
    }
    await mobilePage.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden', timeout: 3000 })
    const focusLabel = await mobilePage.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    assert(focusLabel === '更多', 'Escape 关闭更多面板后应回到更多按钮')
    await moreButton.click()
    await dialog.getByRole('link', { name: /路由规则/ }).click()
    await dialog.waitFor({ state: 'hidden', timeout: 3000 })
    await waitHeading(mobilePage, '路由规则')
    assert((await moreButton.getAttribute('data-active')) === 'true', '次级页面应激活更多入口')

    // Direct hash refresh on mobile + rules mobile list + cancel/Escape
    await mobilePage.goto(`${baseUrl}/#/rules`, { waitUntil: 'domcontentloaded' })
    await waitHeading(mobilePage, '路由规则')
    await mobilePage.locator('ul[aria-label="规则列表"] > li').first().waitFor({ timeout: 8000 })
    assert((await mobilePage.locator('ul[aria-label="规则列表"] > li').count()) === 12, '手机直达规则页应渲染列表')
    assert((await mobilePage.locator('table[aria-label="路由规则"]').count()) === 0, '手机不挂载规则表格')
    const mobileRuleSearch = mobilePage.getByLabel('搜索规则')
    await mobileRuleSearch.fill('openai')
    await mobilePage.waitForTimeout(300)
    await mobilePage.getByRole('button', { name: '取消', exact: true }).click()
    await mobilePage.waitForTimeout(300)
    assert((await mobileRuleSearch.inputValue()) === '', '手机取消应清空规则搜索')
    await mobileRuleSearch.fill('openai')
    await mobileRuleSearch.press('Escape')
    await mobilePage.waitForTimeout(300)
    assert((await mobileRuleSearch.inputValue()) === '', '手机 Escape 应清空规则搜索')

    // 839 -> 840 layout switch keeps the global bottom bar without a sidebar
    await mobilePage.setViewportSize({ width: 839, height: 900 })
    await mobilePage.waitForTimeout(300)
    assert((await mobilePage.locator('aside').count()) === 0, '839px 不应挂载侧栏')
    assert((await mobilePage.getByRole('navigation', { name: '主导航' }).count()) === 1, '839px 应显示底栏')
    await mobilePage.setViewportSize({ width: 840, height: 900 })
    await mobilePage.waitForTimeout(300)
    assert((await mobilePage.locator('aside').count()) === 0, '840px 不应挂载侧栏')
    assert((await mobilePage.getByRole('navigation', { name: '主导航' }).count()) === 1, '840px 应显示底栏')
    const wideNavBox = await mobilePage.getByRole('navigation', { name: '主导航' }).boundingBox()
    assert(wideNavBox && wideNavBox.x > 0 && wideNavBox.width <= 560, '840px 底栏应保持浮动宽度')
    assert(await noHorizontalOverflow(mobilePage), '断点切换不应造成横向溢出')
    assert(mobile.errors.length === 0, `移动端运行时错误: ${mobile.errors.join(' | ')}`)
    ok('手机顶栏折叠、全局底栏与更多面板、规则搜索取消与 839/840 断点')
  } finally {
    await mobile.context.close()
  }

  // ---------------------------------------------------------- storage & motion
  // Legacy seed: ambient/glass ignored, reduceMotion + theme preserved
  const legacy = await openTrackedPage(
    {},
    ({ key, seed }) => window.localStorage.setItem(key, seed),
    {
      key: STORAGE_KEY,
      seed: JSON.stringify({ theme: 'dark', ambient: 'sunset', glass: 'solid', reduceMotion: true }),
    },
  )
  try {
    await legacy.page.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
    await waitHeading(legacy.page, '偏好设置')
    await legacy.page.waitForTimeout(300)
    const state = await rootState(legacy.page)
    assert(state.theme === 'dark' && state.dark && state.bg === DARK_BG, '旧 seed 应保留深色')
    assert(state.ambient === undefined && state.glass === undefined, '旧 ambient/glass 应被忽略')
    assert(state.reduceMotion === 'true', '旧 seed 的 reduceMotion 应生效')
    assert((await legacy.page.getByRole('radio', { name: '暮霞橘', exact: true }).count()) === 0, '不应显示旧氛围选项')
    assert(await legacy.page.getByRole('radio', { name: '深色', exact: true }).isChecked(), '深色应选中')
    assert(await legacy.page.getByRole('switch', { name: '减少动态效果' }).isChecked(), '减少动效应选中')
    assert(state.keys.sort().join(',') === 'reduceMotion,theme', `存储只应写入两个字段: ${state.keys}`)
    assert(legacy.errors.length === 0, `旧 seed 运行时错误: ${legacy.errors.join(' | ')}`)
  } finally {
    await legacy.context.close()
  }
  ok('旧外观 seed 迁移：忽略旧装饰并保留主题与减少动效')

  // Invalid / missing / corrupt storage falls back to defaults and stays usable
  const badSeeds = [null, '{bad', 'null', JSON.stringify({ theme: 'unknown', reduceMotion: 'yes' })]
  for (const raw of badSeeds) {
    const bad = await openTrackedPage(
      {},
      ({ key, value }) => {
        if (window.sessionStorage.getItem('__seeded__')) return
        if (value === null) window.localStorage.removeItem(key)
        else window.localStorage.setItem(key, value)
        window.sessionStorage.setItem('__seeded__', '1')
      },
      { key: STORAGE_KEY, value: raw },
    )
    try {
      await bad.page.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
      await waitHeading(bad.page, '偏好设置')
      await bad.page.waitForTimeout(250)
      assert(await bad.page.getByRole('radio', { name: '浅色', exact: true }).isChecked(), `seed ${raw} 应回退浅色`)
      await bad.page.getByRole('radio', { name: '深色', exact: true }).click()
      await bad.page.waitForTimeout(200)
      const state = await rootState(bad.page)
      assert(state.theme === 'dark' && state.bg === DARK_BG, `seed ${raw} 切入深色应生效`)
      await bad.page.reload({ waitUntil: 'domcontentloaded' })
      await waitHeading(bad.page, '偏好设置')
      assert(await bad.page.getByRole('radio', { name: '深色', exact: true }).isChecked(), '合法选择刷新后保留')
      assert(bad.errors.length === 0, `seed ${raw} 运行时错误: ${bad.errors.join(' | ')}`)
    } finally {
      await bad.context.close()
    }
  }
  ok('缺失、损坏 JSON、null 与非法字段回退默认并可切换')

  // Storage blocked: still works for the session
  const blocked = await openTrackedPage(
    {},
    (key) => {
      Storage.prototype.getItem = function blockedRead() {
        throw new DOMException('blocked', 'SecurityError')
      }
      Storage.prototype.setItem = function blockedWrite() {
        throw new DOMException('blocked', 'SecurityError')
      }
      void key
    },
    STORAGE_KEY,
  )
  try {
    await blocked.page.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
    const setupDialog = blocked.page.locator('[role="dialog"]:not([data-type])')
    await setupDialog.getByRole('heading', { name: '添加核心' }).waitFor({ timeout: 8000 })
    await setupDialog.getByRole('button', { name: '在偏好设置中配置' }).click()
    await setupDialog.waitFor({ state: 'hidden' })
    await waitHeading(blocked.page, '偏好设置')
    assert((await blocked.page.locator('main').textContent()).includes('尚未连接控制器'), '跳过引导后应显示未连接状态')
    await blocked.page.getByRole('radio', { name: '深色', exact: true }).click()
    await blocked.page.waitForTimeout(250)
    const state = await blocked.page.evaluate(() => ({
      dark: document.documentElement.classList.contains('dark'),
      bg: getComputedStyle(document.body).backgroundColor,
    }))
    assert(state.dark && state.bg === DARK_BG, '存储被禁止时当前会话仍可切主题')
    await go(blocked.page, '#/proxies')
    await waitHeading(blocked.page, '代理节点')
    assert(blocked.errors.length === 0, `存储被禁止运行时错误: ${blocked.errors.join(' | ')}`)
  } finally {
    await blocked.context.close()
  }
  ok('本地存储被禁止时不白屏且会话内可切换主题')

  // OS reduced motion vs user option
  const osReduce = await openTrackedPage({ reducedMotion: 'reduce' })
  try {
    await osReduce.page.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
    await waitHeading(osReduce.page, '偏好设置')
    await osReduce.page.waitForTimeout(250)
    const state = await rootState(osReduce.page)
    assert(state.reduceMotion === 'true', '系统减少动效应生效')
    assert(
      !(await osReduce.page.getByRole('switch', { name: '减少动态效果' }).isChecked()),
      '用户开关不应被系统偏好误标为开启',
    )
    const duration = await osReduce.page
      .locator('header.coui-topbar')
      .evaluate((node) => getComputedStyle(node).transitionDuration)
    assert(Number.parseFloat(duration) < 0.001, `系统减少动效时应禁用过渡，实际 ${duration}`)
    const navDuration = await osReduce.page
      .getByRole('navigation', { name: '主导航' })
      .evaluate((node) => getComputedStyle(node).transitionDuration)
    assert(Number.parseFloat(navDuration) < 0.001, `底栏在系统减少动效时应禁用过渡，实际 ${navDuration}`)
    assert(osReduce.errors.length === 0, `系统减少动效运行时错误: ${osReduce.errors.join(' | ')}`)
  } finally {
    await osReduce.context.close()
  }
  const userReduce = await openTrackedPage({ reducedMotion: 'no-preference' })
  try {
    await userReduce.page.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
    await waitHeading(userReduce.page, '偏好设置')
    await userReduce.page.waitForTimeout(250)
    assert((await rootState(userReduce.page)).reduceMotion === 'false', '未开启时不应有减少动效')
    const reduceSwitch = userReduce.page.getByRole('switch', { name: '减少动态效果' })
    await reduceSwitch.click()
    await userReduce.page.waitForTimeout(200)
    assert((await rootState(userReduce.page)).reduceMotion === 'true', '用户开关应生效')
    assert(await reduceSwitch.isChecked(), '用户开关应保持选中')
    assert(
      (await userReduce.page.getByRole('navigation', { name: '主导航' }).getAttribute('data-reduce-motion')) ===
        'true',
      '底栏应响应用户减少动效设置',
    )
    await userReduce.page.reload({ waitUntil: 'domcontentloaded' })
    await waitHeading(userReduce.page, '偏好设置')
    assert(await reduceSwitch.isChecked(), '用户减少动效刷新后保留')
    assert(
      JSON.parse((await rootState(userReduce.page)).stored).reduceMotion === true,
      '存储应保留 reduceMotion 布尔值',
    )
    assert(userReduce.errors.length === 0, `用户减少动效运行时错误: ${userReduce.errors.join(' | ')}`)
  } finally {
    await userReduce.context.close()
  }
  ok('系统与用户减少动效分别生效并持久化')

  // Disconnected boot opens the add-core guide and can connect directly
  const onboarding = await openTrackedPage(
    {},
    (key) => window.localStorage.removeItem(key),
    CONTROLLER_STORAGE_KEY,
  )
  try {
    await onboarding.page.goto(`${baseUrl}/#/settings`, { waitUntil: 'domcontentloaded' })
    const setupDialog = onboarding.page.locator('[role="dialog"]:not([data-type])')
    await setupDialog.getByRole('heading', { name: '添加核心' }).waitFor({ timeout: 8000 })
    await setupDialog.getByLabel('控制器地址').fill(controllerUrl)
    await setupDialog.getByRole('button', { name: '保存并连接' }).click()
    await toast(onboarding.page, '控制器已连接', 8000)
    await setupDialog.waitFor({ state: 'hidden', timeout: 5000 })
    await waitHeading(onboarding.page, '偏好设置')
    await onboarding.page.getByText('实时控制器已连接', { exact: true }).waitFor({ timeout: 5000 })
    const stored = await onboarding.page.evaluate(
      (key) => JSON.parse(window.localStorage.getItem(key) || '{}'),
      CONTROLLER_STORAGE_KEY,
    )
    assert(stored.endpoint === controllerUrl, '引导连接成功后应持久化控制器地址')
    assert(onboarding.errors.length === 0, `未连接引导运行时错误: ${onboarding.errors.join(' | ')}`)
  } finally {
    await onboarding.context.close()
  }
  ok('未连接时弹出添加核心引导并可直接完成连接')

  // Reduced transparency / opaque fallback for top bar and overlays
  const cdp = await mainContext.newCDPSession(page)
  await page.goto(`${baseUrl}/#/`, { waitUntil: 'domcontentloaded' })
  await waitHeading(page, '网络运行')
  await page.waitForTimeout(400)
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  })
  const transparencySupported = await page.evaluate(() =>
    window.matchMedia('(prefers-reduced-transparency: reduce)').matches,
  )
  if (!transparencySupported) {
    await page.emulateMedia({ forcedColors: 'active' })
  }
  await page.waitForTimeout(200)
  await page.getByRole('button', { name: '最近告警' }).click()
  await page.getByText('最近告警', { exact: true }).waitFor({ timeout: 3000 })
  const opaque = await page.evaluate(() => {
    const header = document.querySelector('header.coui-topbar')
    const popup = [...document.querySelectorAll('.coui-material-pop')].find(
      (node) => !node.classList.contains('coui-bottom-nav'),
    )
    const nav = document.querySelector('nav[aria-label="主导航"]')
    const read = (node) => {
      if (!node) return null
      const style = getComputedStyle(node)
      return { background: style.backgroundColor, filter: style.backdropFilter }
    }
    return { header: read(header), popup: read(popup), nav: read(nav) }
  })
  assert(opaque.header && !opaque.header.background.endsWith(', 0)'), '顶栏应为不透明背景')
  assert(opaque.header.filter === 'none', `顶栏应禁用模糊，实际 ${opaque.header.filter}`)
  assert(opaque.popup && !opaque.popup.background.endsWith(', 0)'), '浮层应为不透明背景')
  assert(opaque.popup.filter === 'none', `浮层应禁用模糊，实际 ${opaque.popup.filter}`)
  assert(opaque.nav && !opaque.nav.background.endsWith(', 0)'), '底栏应为不透明背景')
  assert(opaque.nav.filter === 'none', `底栏应禁用模糊，实际 ${opaque.nav.filter}`)
  await page.keyboard.press('Escape')
  await cdp.send('Emulation.setEmulatedMedia', { features: [] })
  await page.emulateMedia({ forcedColors: 'none' })
  ok('减少透明/强制色彩下的不透明顶栏与浮层')

  assert(errors.length === 0, `runtime errors detected: ${errors.join(' | ')}`)
  console.log(`\nALL ${passed} CHECKS PASSED — runtime errors: ${errors.length}`)
} finally {
  if (mainContext) await mainContext.close()
  await browser.close()
  await testController.close()
}
