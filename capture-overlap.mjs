import { chromium } from 'playwright'

const starts = ['2026-09-15', '2026-10-06', '2026-10-27', '2026-11-17', '2026-12-08']
const entries = []
for (const s of starts) {
  const d = new Date(s + 'T00:00:00Z')
  for (let i = 0; i < 5; i++) {
    const x = new Date(d.getTime() + i * 86400000)
    entries.push({ date: x.toISOString().slice(0, 10), flow: 'medium', symptoms: [] })
  }
}
const snap = {
  version: 1,
  entries,
  settings: { cycleLength: 21, periodLength: 5 },
  updatedAt: '2026-12-16',
}

const port = process.argv[2] || '5195'
const out = process.argv[3] || '/tmp/bloom-overlap.png'
const browser = await chromium.launch({ args: ['--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 })
await page.goto(`http://localhost:${port}/`)
await page.waitForTimeout(1500)
await page.evaluate((s) => localStorage.setItem('bloom.snapshot.v1', JSON.stringify(s)), snap)
await page.reload()
await page.waitForTimeout(2500)
const info = await page.evaluate(() => {
  const rows = []
  for (const iso of ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15']) {
    const btn = document.querySelector(`button[aria-label="${iso}"]`)
    if (!btn) { rows.push({ iso, missing: true }); continue }
    const spans = [...btn.querySelectorAll('span[aria-hidden]')].map((sp) => {
      const cs = getComputedStyle(sp)
      return { bg: cs.backgroundColor, img: cs.backgroundImage, blend: cs.mixBlendMode, cls: sp.className, testid: sp.dataset.testid }
    })
    const rect = btn.getBoundingClientRect()
    rows.push({ iso, y: rect.y, spans })
  }
  return rows
})
console.log(JSON.stringify(info, null, 1))
await page.screenshot({ path: out })
console.log('shot', out)
await browser.close()
