
import { chromium } from 'playwright';
const snap = {"version":1,"entries":[{"date":"2026-10-20","symptoms":[],"flow":"medium"},{"date":"2026-10-21","symptoms":[],"flow":"medium"},{"date":"2026-10-22","symptoms":[],"flow":"medium"},{"date":"2026-10-23","symptoms":[],"flow":"medium"},{"date":"2026-10-24","symptoms":[],"flow":"medium"},{"date":"2026-11-17","symptoms":[],"flow":"medium"},{"date":"2026-11-18","symptoms":[],"flow":"medium"},{"date":"2026-11-19","symptoms":[],"flow":"medium"},{"date":"2026-11-20","symptoms":[],"flow":"medium"},{"date":"2026-11-21","symptoms":[],"flow":"medium"}],"settings":{"cycleLength":28,"periodLength":5},"updatedAt":"2026-12-17"};
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:5377/');
await page.waitForTimeout(1500);
await page.evaluate((s) => { localStorage.setItem('bloom.snapshot.v1', JSON.stringify(s)); }, snap);
await page.reload();
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const ov = document.querySelector('[data-testid="calendar-ovulation-ring"]');
  if (!ov) return { found: false };
  const btn = ov.closest('button');
  return { found: true, iso: btn.getAttribute('aria-label'), rect: btn.getBoundingClientRect() };
});
console.log('ovulation', JSON.stringify(info));
if (info.found) {
  await page.evaluate(() => {
    const ov = document.querySelector('[data-testid="calendar-ovulation-ring"]');
    ov.closest('button').scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(400);
  const btn = page.locator(`button[aria-label="${info.iso}"]`);
  await btn.click();
  await page.waitForTimeout(600);
  const res = await page.evaluate((iso) => {
    const btn = document.querySelector(`button[aria-label="${iso}"]`);
    const ring = btn.querySelector('[data-testid="calendar-ovulation-ring"]');
    const cs = getComputedStyle(ring);
    return { borderColor: cs.borderColor, borderWidth: cs.borderWidth, bg: cs.backgroundColor, sel: ring.getAttribute('data-selection-ring') };
  }, info.iso);
  console.log('selected ovulation ring', JSON.stringify(res));
  const box = await btn.boundingBox();
  await page.screenshot({ path: '/tmp/ovu-selected.png', clip: { x: 0, y: Math.max(0, box.y - 120), width: 420, height: 300 } });
  // also click a plain day for comparison
  console.log('screenshot /tmp/ovu-selected.png');
}
await browser.close();
