import { chromium } from 'playwright'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 })
await page.addInitScript(() => {
  const entries = ['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07'].map(d => ({ date: d, flow: 'medium', symptoms: [] }))
  window.localStorage.setItem('bloom.snapshot.v1', JSON.stringify({ version: 1, entries, updatedAt: '2026-12-16' }))
})
await page.goto('http://127.0.0.1:4319/', { waitUntil: 'networkidle' })
await page.click('button[data-tab="summary"]')
await page.waitForSelector('[data-testid="summary-stage-card"]')
const info = await page.evaluate(() => {
  const card = document.querySelector('[data-testid="summary-stage-card"]')
  const ps = [...card.querySelectorAll('p')]
  const cr = card.getBoundingClientRect()
  return {
    card: { w: cr.width, h: cr.height },
    ring: (() => { const r = card.querySelector('svg').getBoundingClientRect(); return { w: r.width, h: r.height } })(),
    paragraphs: ps.map(p => { const r = p.getBoundingClientRect(); return { text: p.textContent, fs: getComputedStyle(p).fontSize, top: r.top - cr.top, h: r.height, w: r.width } }),
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
