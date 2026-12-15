// Verify the close X button matches the header cog: style, background, glyph.
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://127.0.0.1:5233/'
const OUT = process.env.OUT || '.scratch'
const browser = await chromium.launch({
  headless: true,
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome`,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: true,
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(500)

const read = () =>
  page.evaluate(() => {
    const b = document.querySelector('[data-testid="settings-cog"]')
    const r = b.getBoundingClientRect()
    const cs = getComputedStyle(b)
    const svg = b.querySelector('svg')
    return {
      box: { x: r.x, y: r.y, w: r.width, h: r.height },
      bg: cs.backgroundColor,
      borderColor: cs.borderTopColor,
      borderWidth: cs.borderTopWidth,
      color: cs.color,
      radius: cs.borderRadius,
      shadow: cs.boxShadow,
      svgAttrs: svg ? [...svg.attributes].map((a) => `${a.name}=${a.value}`).sort() : null,
      svgBox: svg ? svg.getBoundingClientRect().toJSON() : null,
      ariaLabel: b.getAttribute('aria-label'),
      path: svg ? svg.querySelector('path')?.getAttribute('d') : null,
    }
  })

const cog = await read()
await page.locator('[data-testid="settings-cog"]').screenshot({ path: `${OUT}/header-cog.png` })

await page.click('[data-testid="settings-cog"]')
await page.waitForTimeout(350)
const x = await read()
await page.locator('[data-testid="settings-cog"]').screenshot({ path: `${OUT}/header-x.png` })
await page.locator('header').screenshot({ path: `${OUT}/header-x-row.png` })

await page.click('[data-testid="settings-cog"]')
await page.waitForTimeout(300)
await page.locator('header').screenshot({ path: `${OUT}/header-cog-row.png` })

const out = { cog, x, errors }
console.log(JSON.stringify(out, null, 2))
await browser.close()
process.exit(errors.length ? 1 : 0)
