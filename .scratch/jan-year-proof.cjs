const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:5199/', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  const out = await page.evaluate(() => {
    const box = document.querySelector('[data-calendar-scroll]');
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let jan = null;
    let feb = null;
    while (walker.nextNode()) {
      const t = walker.currentNode.textContent.trim();
      if (/^JAN/i.test(t)) jan = walker.currentNode.parentElement;
      if (/^FEB/i.test(t)) feb = walker.currentNode.parentElement;
    }
    jan.scrollIntoView({ block: 'center' });
    const r = jan.getBoundingClientRect();
    const cell = jan.parentElement.getBoundingClientRect();
    const scroller = box.getBoundingClientRect();
    const card = box.closest('.rounded-3xl') || box.parentElement;
    const cr = card.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(jan);
    const tr = range.getBoundingClientRect();
    return {
      janRect: { x: r.x, y: r.y, w: r.width, h: r.height },
      textRect: { x: tr.x, y: tr.y, w: tr.width, h: tr.height },
      cellRect: { x: cell.x, w: cell.width },
      scrollerRect: { x: scroller.x, w: scroller.width },
      cardRect: { x: cr.x, w: cr.width },
      scrollX: box.scrollLeft,
    };
  });
  console.log(JSON.stringify(out, null, 1));
  const clip = { x: 90, y: 360, width: 340, height: 260 };
  await page.screenshot({ path: '.scratch/jan-year-proof.png', clip });
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
