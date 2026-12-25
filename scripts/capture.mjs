import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { startTestController } from './test-controller.mjs'

const baseUrl = process.env.WEBUI_URL ?? 'http://127.0.0.1:5173'
const outDir = process.env.SHOT_DIR ?? path.resolve('.shots')
const edgePath =
  process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const controllerPort = Number(process.env.TEST_CONTROLLER_PORT ?? 19192)
const testController = await startTestController({ port: controllerPort, secret: '' })

const ROUTES = [
  ['dashboard', '/', '网络运行'],
  ['proxies', '/proxies', '代理节点'],
  ['providers', '/providers', '资源中心'],
  ['rules', '/rules', '路由规则'],
  ['connections', '/connections', '实时连接'],
  ['logs', '/logs', '运行日志'],
  ['config', '/config', '配置中心'],
  ['settings', '/settings', '偏好设置'],
]

function isExpectedProbe(text, url) {
  return url.includes('/version') || text.includes('/version')
}

mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ executablePath: edgePath, headless: true })
let failed = false
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    locale: 'zh-CN',
    colorScheme: 'light',
  })
  await context.addInitScript(
    ({ key, value }) => {
      try {
        if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value)
      } catch {
        // Storage unavailable; the setup dialog covers this state.
      }
    },
    {
      key: 'hjvozb.gmgqkrmjua.k3',
      value: JSON.stringify({
        endpoint: `http://127.0.0.1:${controllerPort}`,
        secret: '',
        profiles: [],
      }),
    },
  )
  const page = await context.newPage()
  const errors = []
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (isExpectedProbe(text, message.location()?.url ?? '')) return
    errors.push(`console: ${text} (${message.location()?.url ?? ''})`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=网络运行', { timeout: 15000 })
  await page.waitForTimeout(1800)

  for (const [name, route, expectedTitle] of ROUTES) {
    await page.evaluate((nextRoute) => {
      window.location.hash = `#${nextRoute}`
    }, route)
    await page.waitForFunction(
      (title) => document.querySelector('h1')?.textContent?.trim() === title,
      expectedTitle,
      { timeout: 8000 },
    )
    await page.waitForTimeout(900)
    const heading = (await page.locator('h1').first().textContent())?.trim() ?? ''
    if (heading !== expectedTitle) {
      throw new Error(`${name}: expected h1 "${expectedTitle}", got "${heading}"`)
    }
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
    }))
    if (metrics.scrollWidth > metrics.clientWidth + 1) {
      throw new Error(
        `${name}: document overflow ${metrics.scrollWidth} > ${metrics.clientWidth}`,
      )
    }
    await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: true })
    console.log(`${name}: heading=${heading} ${JSON.stringify(metrics)}`)
  }

  if (errors.length > 0) {
    throw new Error(`unexpected runtime errors:\n${errors.join('\n')}`)
  }
  console.log('errors=0')
} catch (error) {
  failed = true
  console.error(`capture failed: ${error.message}`)
} finally {
  await browser.close()
  await testController.close()
}
if (failed) process.exitCode = 1
