const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-gpu'] });
  for (const w of [360, 390, 430]) {
    const page = await browser.newPage({ viewport: { width: w, height: 932 } });
    await page.goto('http://localhost:5199/', { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const out = await page.evaluate(() => {
      const box = document.querySelector('[data-calendar-scroll]');
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      const res = [];
      while (walker.nextNode()) {
        const t = walker.currentNode.textContent.trim();
        if (/^(JAN|FEB)/i.test(t)) {
          const el = walker.currentNode.parentElement;
          const r = document.createRange(); r.selectNodeContents(el);
          const rects = [...r.getClientRects()];
          const cell = el.parentElement.getBoundingClientRect();
          res.push({ text: t, lines: new Set(rects.map(x => Math.round(x.top))).size, w: +el.getBoundingClientRect().width.toFixed(1), cellW: +cell.width.toFixed(1) });
          if (res.length >= 2) break;
        }
      }
      return res;
    });
    console.log(w, JSON.stringify(out));
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
