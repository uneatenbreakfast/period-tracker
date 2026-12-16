import { chromium } from 'playwright'

const today = (() => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
})()

// Period Dec 3..7 (relative to a mid-December today) → fertile window.
const entries = []
for (const date of ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07']) {
  entries.push({ date, flow: 'medium', symptoms: [] })
}
const snapshot = { version: 1, entries, updatedAt: today }

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 })
await page.addInitScript((snap) => {
  window.localStorage.setItem('bloom.snapshot.v1', JSON.stringify(snap))
}, snapshot)
await page.goto('http://127.0.0.1:4319/', { waitUntil: 'networkidle' })
await page.click('button[data-tab="summary"]')
await page.waitForSelector('[data-testid="summary-stage-card"]')
const card = page.locator('[data-testid="summary-stage-card"]')
const info = await card.evaluate((el) => {
  const ps = el.querySelectorAll('p')
  const dayCount = ps[0]
  const cs = getComputedStyle(dayCount)
  const ring = el.querySelector('svg')
  return {
    text: dayCount.textContent,
    fontSize: cs.fontSize,
    lineHeight: cs.lineHeight,
    caption: ps[1]?.textContent,
    captionSize: ps[1] ? getComputedStyle(ps[1]).fontSize : null,
    ringPx: ring ? ring.getBoundingClientRect().width : null,
  }
})
console.log(JSON.stringify({ today, ...info }, null, 1))
await card.screenshot({ path: '.scratch/days-size-card.png' })
await page.screenshot({ path: '.scratch/days-size-page.png' })
await browser.close()
