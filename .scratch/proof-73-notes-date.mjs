import { chromium } from 'playwright'

const p = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
const today = new Date()
const entries = []
for (const off of [4, 5, 6, 7, 8]) {
  const d = new Date(today)
  d.setDate(d.getDate() - off)
  entries.push({ date: iso(d), flow: 'medium', symptoms: [] })
}
const snapshot = { version: 1, entries, updatedAt: iso(today) }

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 })
await page.addInitScript((snap) => {
  window.localStorage.setItem('bloom.snapshot.v1', JSON.stringify(snap))
}, snapshot)
await page.goto('http://127.0.0.1:4329/', { waitUntil: 'networkidle' })
await page.waitForSelector('[data-testid="calendar-cycle-day"]')
const info = await page.evaluate(() => {
  const box = document.querySelector('[data-testid="calendar-cycle-day"]')
  const date = document.querySelector('[data-testid="calendar-cycle-date"]')
  const cyc = date.nextElementSibling
  const todayLabel = [...document.querySelectorAll('button[aria-label] span')].find(
    (s) => s.textContent.trim() === 'TODAY'
  )
  const db = date.getBoundingClientRect()
  const cb = cyc.getBoundingClientRect()
  const bb = box.getBoundingClientRect()
  const dcs = getComputedStyle(date)
  return {
    boxClass: box.className,
    boxTextAlign: getComputedStyle(box).textAlign,
    boxFlexDir: getComputedStyle(box).flexDirection,
    dateText: date.textContent,
    cycleText: cyc.textContent.trim(),
    dateFontSize: dcs.fontSize,
    dateColor: dcs.color,
    dateFontWeight: dcs.fontWeight,
    todayColor: todayLabel ? getComputedStyle(todayLabel).color : null,
    dateLeftOffset: +(db.left - bb.left).toFixed(1),
    cycleLeftOffset: +(cb.left - bb.left).toFixed(1),
    dateBottom: +db.bottom.toFixed(1),
    cycleTop: +cb.top.toFixed(1),
    stacked: cb.top >= db.bottom - 0.5,
    dateRightGap: +(bb.right - db.right).toFixed(1),
  }
})
console.log(JSON.stringify(info, null, 1))
const box = page.locator('[data-testid="calendar-cycle-day"]')
const section = page.locator('div.border-t.border-gray-200.pt-3')
await section.screenshot({ path: '.scratch/issue73-notes-section.png' })
await page.screenshot({ path: '.scratch/issue73-full-page.png' })
await browser.close()
