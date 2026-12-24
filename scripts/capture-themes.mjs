import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.WEBUI_URL ?? 'http://127.0.0.1:5173'
const outDir = process.env.SHOT_DIR ?? path.resolve('.shots')
const edgePath =
  process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

mkdirSync(outDir, { recursive: true })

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

const OVERFLOW_WIDTHS = [320, 600, 839, 840]

function isExpectedProbe(text, url) {
  return url.includes('/version') || text.includes('/version')
}

function track(page, label) {
  const errors = []
  page.on('pageerror', (error) => errors.push(`${label} pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (isExpectedProbe(text, message.location()?.url ?? '')) return
    errors.push(`${label} console: ${text} (${message.location()?.url ?? ''})`)
  })
  return errors
}

async function openRoute(page, route, expectedTitle) {
  await page.evaluate((nextRoute) => {
    window.location.hash = `#${nextRoute}`
  }, route)
  await page.waitForFunction(
    (title) => document.querySelector('h1')?.textContent?.trim() === title,
    expectedTitle,
    { timeout: 10000 },
  )
  await page.waitForTimeout(500)
  const width = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  if (width.scrollWidth > width.clientWidth + 1) {
    throw new Error(`document overflow ${width.scrollWidth} > ${width.clientWidth}`)
  }
}

const browser = await chromium.launch({ executablePath: edgePath, headless: true })
const allErrors = []
let failed = false
const seen = new Set()

try {
  // 1440 dark, all eight routes
  const darkWide = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'zh-CN',
    colorScheme: 'dark',
  })
  await darkWide.addInitScript(() => {
    window.localStorage.setItem(
      'mihomo.appearance.v1',
      JSON.stringify({ theme: 'dark', reduceMotion: false }),
    )
  })
  const darkWidePage = await darkWide.newPage()
  const darkWideErrors = track(darkWidePage, '1440-dark')
  await darkWidePage.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await darkWidePage.waitForSelector('text=网络运行', { timeout: 15000 })
  await darkWidePage.waitForTimeout(1500)
  for (const [name, route, title] of ROUTES) {
    await openRoute(darkWidePage, route, title)
    await darkWidePage.screenshot({
      path: path.join(outDir, `${name}-dark.png`),
      fullPage: true,
    })
  }
  // settings at 1440 dark keeps the existing filename used by earlier tooling
  allErrors.push(...darkWideErrors)
  await darkWide.close()

  // 390 light/dark, all eight routes
  for (const mode of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      colorScheme: mode,
    })
    if (mode === 'dark') {
      await context.addInitScript(() => {
        window.localStorage.setItem(
          'mihomo.appearance.v1',
          JSON.stringify({ theme: 'dark', reduceMotion: false }),
        )
      })
    }
    const page = await context.newPage()
    const errors = track(page, `390-${mode}`)
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('text=网络运行', { timeout: 15000 })
    await page.waitForTimeout(1500)
    for (const [name, route, title] of ROUTES) {
      await openRoute(page, route, title)
      await page.screenshot({
        path: path.join(outDir, `${name}-mobile${mode === 'dark' ? '-dark' : ''}.png`),
        fullPage: true,
      })
    }
    await page.evaluate(() => {
      window.location.hash = '#/settings'
    })
    await page.waitForTimeout(400)
    await page.getByRole('button', { name: '打开导航菜单' }).click()
    await page.waitForTimeout(400)
    await page.screenshot({
      path: path.join(outDir, `drawer-mobile${mode === 'dark' ? '-dark' : ''}.png`),
    })
    allErrors.push(...errors)
    await context.close()
  }

  // Margin checks at 320 / 600 / 839 / 840 for every route (light)
  for (const width of OVERFLOW_WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale: 'zh-CN',
      colorScheme: 'light',
    })
    const page = await context.newPage()
    const errors = track(page, `${width}px`)
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('text=网络运行', { timeout: 15000 })
    await page.waitForTimeout(1200)
    for (const [name, route, title] of ROUTES) {
      try {
        await openRoute(page, route, title)
      } catch (error) {
        throw new Error(`${width}px ${name}: ${error.message}`)
      }
      if (width === 840 && name === 'dashboard') {
        const hasSidebar = await page.locator('aside').count()
        if (hasSidebar === 0) throw new Error('840px: sidebar should be mounted')
      }
      if (width === 839 && name === 'dashboard') {
        const hasSidebar = await page.locator('aside').count()
        if (hasSidebar !== 0) throw new Error('839px: sidebar should not be mounted')
      }
    }
    allErrors.push(...errors)
    await context.close()
  }

  for (const error of allErrors) {
    if (!seen.has(error)) {
      seen.add(error)
      console.error(error)
    }
  }
  if (seen.size > 0) {
    throw new Error(`unexpected runtime errors: ${seen.size}`)
  }
  console.log('capture-themes: all routes, themes and width checks passed')
} catch (error) {
  failed = true
  console.error(`capture-themes failed: ${error.message}`)
} finally {
  await browser.close()
}
if (failed) process.exitCode = 1
