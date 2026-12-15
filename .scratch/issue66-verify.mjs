// Issue #66 — settings is a page behind the header cog, not a tab.
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://127.0.0.1:5211/'
const OUT = process.env.OUT || '.scratch'
const browser = await chromium.launch({
  headless: true,
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
})
const context = await browser.newContext({ viewport: { width: 430, height: 932 }, hasTouch: true, isMobile: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
page.on('console', (m) => m.type() === 'error' && errors.push('CONSOLE: ' + m.text()))
const fail = (m) => { console.error('FAIL:', m); process.exitCode = 1 }
const ok = (m) => console.log('ok -', m)

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(600)

const tabs = await page.$$eval('nav[aria-label="Views"] button', (bs) => bs.map((b) => b.textContent.trim()))
console.log('tabs:', JSON.stringify(tabs))
if (!tabs.some((t) => t.toLowerCase() === 'settings')) ok('no Settings tab')
else fail('Settings tab still in nav')

const cog = await page.$('[data-testid="settings-cog"]')
if (cog) ok('cog button present')
else fail('cog button missing')
const box = await cog.boundingBox()
const hdr = await page.$eval('header', (h) => h.getBoundingClientRect().toJSON())
console.log('cog box:', JSON.stringify(box), 'header:', JSON.stringify(hdr))
if (box && box.x + box.width > hdr.x + hdr.width - 40 && box.y < hdr.y + hdr.height) ok('cog sits top right of header')
else fail('cog not at top right')
await page.screenshot({ path: `${OUT}/issue66-calendar-cog.png` })

await page.click('[data-testid="settings-cog"]')
await page.waitForTimeout(350)
if (await page.$('[data-testid="settings-page"]')) ok('settings page opened from cog')
else fail('settings page did not open')
if (!(await page.$('nav[aria-label="Views"]'))) ok('tab bar hidden on settings page')
else fail('tab bar still visible')
const bodyText = await page.evaluate(() => document.body.innerText)
if (bodyText.includes('Cycle length')) ok('settings controls rendered')
else fail('settings controls missing')
const cogLabel = await page.getAttribute('[data-testid="settings-cog"]', 'aria-label')
console.log('cog label while open:', cogLabel)
await page.screenshot({ path: `${OUT}/issue66-settings-page.png` })

const before = await page.evaluate(() => document.body.scrollHeight)
await page.click('[data-testid="settings-cog"]')
await page.waitForTimeout(350)
if (!(await page.$('[data-testid="settings-page"]'))) ok('cog closes settings page')
else fail('settings page did not close')
if (await page.$('nav[aria-label="Views"]')) ok('tab bar back after close')
else fail('tab bar missing after close')
const active = await page.$eval('nav[aria-label="Views"] button[data-active="true"]', (b) => b.textContent.trim())
if (active === 'Calendar') ok('returned to previous tab: ' + active)
else fail('returned to ' + active)

console.log('errors:', JSON.stringify(errors))
if (errors.length) fail('console/page errors')
await browser.close()
