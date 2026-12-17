// Bloom TrendsCard E2E — seed 6 cycles (reference screens dates), verify stats,
// cycle rows, bar segments + icons, expand detail, tab switch back to calendar.
// Prereq: dev server on :5174 (bun run dev --port 5174), then:
//   NODE_PATH=/mnt/c/Repos/bookmarker/node_modules node bloom-trends-e2e.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BLOOM_BASE_URL || 'http://localhost:5174/';

const cycles = [
  { start: '2026-03-15', days: 6 },
  { start: '2026-04-10', days: 5 },
  { start: '2026-05-05', days: 6 },
  { start: '2026-05-31', days: 5 },
  { start: '2026-06-23', days: 5 },
  { start: '2026-07-21', days: 5 },
];

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });
  const page = await browser.newPage({ viewport: { width: 430, height: 932 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  const fail = (msg) => { console.error('ASSERT FAIL:', msg); process.exitCode = 1; };
  const ok = (msg) => console.log('ok -', msg);

  const isoAdd = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  };

  const seed = [];
  cycles.forEach(({ start, days }) => {
    for (let i = 0; i < days; i++) seed.push({ date: isoAdd(start, i), flow: i % 2 ? 'medium' : 'light', symptoms: [] });
  });
  // Symptoms inside the 23 Jun cycle: cramps on days 1-2, headache on day 5.
  const sym = (iso, list) => {
    const e = seed.find((s) => s.date === iso);
    if (e) e.symptoms = list;
  };
  sym('2026-06-23', ['cramps']);
  sym('2026-06-24', ['cramps']);
  sym('2026-06-27', ['headache']);

  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.evaluate((seed) => {
    localStorage.setItem('bloom.snapshot.v1', JSON.stringify({ version: 1, entries: seed, updatedAt: new Date().toISOString() }));
  }, seed);
  await page.reload({ waitUntil: 'networkidle0' });

  // STEP 1 — tabs present, trends switch
  const tabs = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Views"]');
    return nav ? [...nav.querySelectorAll('button')].map((b) => b.textContent.trim()) : [];
  });
  if (tabs.join(',') === 'Summary,Calendar,Health,Trends') ok('tabs SUMMARY | CALENDAR | HEALTH | TRENDS present (uppercased by CSS)');
  else fail('tabs wrong: ' + JSON.stringify(tabs));

  await page.click('nav[aria-label="Views"] button:has-text("Trends")');
  await page.waitForTimeout(250);
  const bodyC = await page.evaluate(() => document.body.innerText);
  if (bodyC.toUpperCase().includes('MY CYCLES')) ok('trends tab shows MY CYCLES heading');
  else fail('MY CYCLES heading missing');

  // STEP 2 — stat tiles
  const stats = await page.evaluate(() => {
    const get = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? el.innerText.replace(/\n/g, ' ') : null;
    };
    return { period: get('stat-period'), ovulation: get('stat-ovulation'), cycle: get('stat-cycle') };
  });
  if (stats.period && stats.period.includes('5') && stats.period.includes('Days')) ok('avg period length 5 Days: ' + stats.period);
  else fail('stat-period wrong: ' + JSON.stringify(stats.period));
  if (stats.ovulation && stats.ovulation.includes('13th') && stats.ovulation.includes('Day')) ok('avg ovulation 13th Day: ' + stats.ovulation);
  else fail('stat-ovulation wrong: ' + JSON.stringify(stats.ovulation));
  if (stats.cycle && stats.cycle.includes('26') && stats.cycle.includes('Days')) ok('avg cycle length 26 Days: ' + stats.cycle);
  else fail('stat-cycle wrong: ' + JSON.stringify(stats.cycle));

  // STEP 3 — 6 rows, newest first; row payload matches reference
  const rows = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="cycle-row-"]')].map((r) => r.innerText.replace(/\s+/g, ' ')));
  if (rows.length === 6) ok('6 cycle rows');
  else fail('expected 6 rows, got ' + rows.length);
  if (rows[0] && rows[0].includes('21 Jul - 15 Aug') && rows[0].includes('Period: 5 days') && rows[0].includes('Ovulation: 13th day') && rows[0].includes('Cycle Length: 26 days') && rows[0].includes(' | ')) {
    ok('newest row: 21 Jul - 15 Aug | Period: 5 days | Ovulation: 13th day | Cycle Length: 26 days');
  } else fail('newest row wrong: ' + JSON.stringify(rows[0]));
  const oldest = rows[rows.length - 1] || '';
  if (oldest.includes('15 Mar - 9 Apr') && oldest.includes('Period: 6 days')) ok('oldest row: 15 Mar - 9 Apr | Period: 6 days');
  else fail('oldest row wrong: ' + JSON.stringify(oldest));
  if (rows[1].includes('23 Jun - 20 Jul') && rows[1].includes('Ovulation: 15th day') && rows[1].includes('Cycle Length: 28 days')) ok('second row: 23 Jun - 20 Jul | Ovulation: 15th day | Cycle Length: 28 days');
  else fail('second row wrong: ' + JSON.stringify(rows[1]));
  const yearHeaders = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="cycle-year-"]')].map((y) => y.innerText.trim()));
  if (yearHeaders.join(',') === '2026') ok('one year header 2026 for same-year data');
  else fail('year headers wrong: ' + JSON.stringify(yearHeaders));
  const badgeCount = await page.evaluate(() => document.querySelectorAll('[data-testid^="cycle-outlier-"]').length);
  if (badgeCount === 0) ok('no outlier badges on normal 6-cycle data');
  else fail('unexpected outlier badges on normal data: ' + badgeCount);

  // STEP 4 — bar segments + icons on newest row (26-day cycle: pink 5d, blue window d7–13, gray tail)
  const bar = await page.evaluate(() => {
    const container = document.querySelector('[data-testid="cycle-bar-2026-07-21"]');
    if (!container) return null;
    const period = container.querySelector('[data-testid="cycle-bar-period"]');
    const fertile = container.querySelector('[data-testid="cycle-bar-fertile"]');
    const droplet = container.querySelector('svg[aria-label="Period start"]');
    const heart = container.querySelector('svg[aria-label="Ovulation day"]');
    const r = container.getBoundingClientRect();
    const pr = period.getBoundingClientRect();
    const fr = fertile.getBoundingClientRect();
    const dr = droplet.getBoundingClientRect();
    const hr = heart.getBoundingClientRect();
    return {
      trackW: r.width,
      trackWpc: parseFloat(container.style.width),
      trackTop: r.top,
      trackH: r.height,
      periodW: parseFloat(period.style.width),
      periodLeftPx: pr.left - r.left,
      periodRightPx: pr.right - r.left,
      fertile: !!fertile,
      fertileLeft: parseFloat(fertile.style.left),
      fertileW: parseFloat(fertile.style.width),
      fertileLeftPx: fr.left - r.left,
      fertileRightPx: fr.right - r.left,
      droplet: !!droplet,
      heart: !!heart,
      dropletFill: droplet ? droplet.querySelector('path')?.getAttribute('fill') : '',
      flowerPetalFill: heart ? heart.querySelector('circle')?.getAttribute('fill') : '',
      markerCircle: heart ? getComputedStyle(heart.closest('span')).backgroundColor : '',
      dropletCx: dr.left + dr.width / 2 - r.left,
      dropletCy: dr.top + dr.height / 2 - (r.top + r.height / 2),
      heartCx: hr.left + hr.width / 2 - r.left,
      heartCy: hr.top + hr.height / 2 - (r.top + r.height / 2),
    };
  });
  if (!bar) fail('newest cycle bar missing');
  else {
    // rows scale against the longest visible cycle (28d → 26/28 = 92.857%)
    if (Math.abs(bar.trackWpc - (26 / 28) * 100) < 0.5) ok(`track ${bar.trackWpc.toFixed(1)}% of max 28d row`);
    else fail('track width wrong: ' + bar.trackWpc);
    if (Math.abs(bar.periodW - (5 / 26) * 100) < 0.5) ok(`period segment ${bar.periodW.toFixed(1)}% ≈ 5/26`);
    else fail('period segment width wrong: ' + bar.periodW);
    if (bar.fertile) {
      const expectLeft = (7 / 26) * 100;
      const expectW = ((13 - 7) / 26) * 100;
      if (Math.abs(bar.fertileLeft - expectLeft) < 0.5 && Math.abs(bar.fertileW - expectW) < 0.5)
        ok(`fertile segment d7–d13: left ${bar.fertileLeft.toFixed(1)}% width ${bar.fertileW.toFixed(1)}% (Fitbit blue)`);
      else fail(`fertile segment wrong: left ${bar.fertileLeft} width ${bar.fertileW}`);
    } else fail('fertile segment missing');
    if (bar.droplet) {
      // droplet caps the pink segment start: center ~7px in from the track edge (ref match), vertically centered
      if (Math.abs(bar.dropletCx - bar.periodLeftPx - 7) < 2 && Math.abs(bar.dropletCy) < 6) ok('droplet at period start, centered on track');
      else fail(`droplet misplaced: cx ${bar.dropletCx.toFixed(1)} cy ${bar.dropletCy.toFixed(1)}`);
    } else fail('droplet missing');
    if (bar.dropletFill === '#ffffff') ok('period marker: white summary drop glyph (like the Summary tab)');
    else fail('period marker fill wrong: ' + bar.dropletFill);
    if (bar.heart) {
      // flower caps the blue segment end (ovulation day 13 = 50% of this 26d track)
      if (Math.abs(bar.heartCx - bar.fertileRightPx) < 6 && Math.abs(bar.heartCy) < 6) ok(`flower at ovulation day (right edge of blue), centered`);
      else fail(`flower misplaced: cx ${bar.heartCx.toFixed(1)} cy ${bar.heartCy.toFixed(1)}`);
      if (bar.flowerPetalFill === '#ffffff') ok('ovulation marker: white summary flower glyph (like the Summary tab)');
      else fail('flower petal fill wrong: ' + bar.flowerPetalFill);
    } else fail('flower missing');
    if (bar.markerCircle === 'rgb(75, 183, 232)') ok('marker circle blue (trendOvulation default #4bb7e8)');
    else fail('marker circle color wrong: ' + bar.markerCircle);
  }

  // STEP 5 — a cycle row opens the cycle detail page (23 Jun cycle = 28 days, ovulation day 15)
  await page.click('[data-testid="cycle-row-2026-06-23"]');
  await page.waitForTimeout(200);
  const detail = await page.evaluate(() => {
    const t = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? el.innerText.replace(/\n/g, ' ') : null;
    };
    const loggedDays = (key) => {
      const li = document.querySelector(`[data-testid="cycle-metric-${key}"]`);
      if (!li) return null;
      // one grid cell per cycle day; logged cells hold the dot with data-logged="true"
      const cells = [...li.querySelectorAll('div > span')];
      return cells
        .map((cell, i) => (cell.querySelector('[data-logged="true"]') ? i + 1 : null))
        .filter((d) => d !== null);
    };
    return {
      page: !!document.querySelector('[data-testid="cycle-detail-page"]'),
      list: !!document.querySelector('[data-testid="my-cycles-card"]'),
      title: t('cycle-detail-title'),
      period: t('detail-period'),
      ovulation: t('detail-ovulation'),
      cycle: t('detail-cycle'),
      dots: document.querySelectorAll('[data-testid="detail-day-dots"] > span').length,
      bar: !!document.querySelector('[data-testid="cycle-bar-2026-06-23"]'),
      cramps: t('cycle-metric-cramps'),
      headache: t('cycle-metric-headache'),
      // 1-based day columns whose dot carries data-logged="true"
      crampDays: loggedDays('cramps'),
      headacheDays: loggedDays('headache'),
      back: !!document.querySelector('[data-testid="cycle-detail-back"]'),
    };
  });
  if (detail.page && !detail.list) ok('cycle row opens the detail page and hides the list');
  else fail('detail page missing or list still shown: ' + JSON.stringify(detail));
  if (detail.title === '23 Jun - 20 Jul 2026') ok('detail title: 23 Jun - 20 Jul 2026');
  else fail('detail title wrong: ' + JSON.stringify(detail.title));
  if (detail.period && detail.period.includes('5 Days') && detail.period.includes('23 Jun - 27 Jun')) ok('detail period row: 5 Days, 23 Jun - 27 Jun');
  else fail('detail period row wrong: ' + JSON.stringify(detail.period));
  if (detail.ovulation && detail.ovulation.includes('15th Cycle Day') && detail.ovulation.includes('7 Jul')) ok('detail ovulation row: 15th Cycle Day, 7 Jul');
  else fail('detail ovulation row wrong: ' + JSON.stringify(detail.ovulation));
  if (detail.cycle && detail.cycle.includes('28 Days') && detail.cycle.includes('23 Jun - 20 Jul')) ok('detail cycle row: 28 Days, 23 Jun - 20 Jul');
  else fail('detail cycle row wrong: ' + JSON.stringify(detail.cycle));
  if (detail.dots === 28) ok('day scale has 28 dots');
  else fail('day scale dots wrong: ' + detail.dots);
  if (detail.bar) ok('detail page draws the cycle bar');
  else fail('detail cycle bar missing');
  if (detail.cramps && detail.headache) ok('metrics: cramps + headache rows present');
  else fail('metric rows missing: ' + JSON.stringify({ cramps: detail.cramps, headache: detail.headache }));
  if (Array.isArray(detail.crampDays) && detail.crampDays.length === 2 && detail.crampDays[0] === 1 && detail.crampDays[1] === 2)
    ok('cramps dots land on days 1 and 2 (2 logged dots)');
  else fail('cramps dots wrong: ' + JSON.stringify(detail.crampDays));
  if (Array.isArray(detail.headacheDays) && detail.headacheDays.length === 1 && detail.headacheDays[0] === 5)
    ok('headache dot lands on day 5');
  else fail('headache dots wrong: ' + JSON.stringify(detail.headacheDays));
  if (detail.back) ok('back control present');
  else fail('back control missing');
  await page.screenshot({ path: '/tmp/bloom-cycle-detail.png' });

  // back returns to the MY CYCLES list
  await page.click('[data-testid="cycle-detail-back"]');
  await page.waitForTimeout(200);
  const afterBack = await page.evaluate(() => ({
    list: !!document.querySelector('[data-testid="my-cycles-card"]'),
    detail: !!document.querySelector('[data-testid="cycle-detail-page"]'),
    rows: document.querySelectorAll('[data-testid^="cycle-row-"]').length,
  }));
  if (afterBack.list && !afterBack.detail && afterBack.rows === 6) ok('back returns to the 6-row MY CYCLES list');
  else fail('back navigation wrong: ' + JSON.stringify(afterBack));

  // STEP 5b — a row tapped near the bottom of the list opens at the top, and
  // Back restores the list's previous scroll offset.
  await page.setViewportSize({ width: 430, height: 520 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(100);
  const listScroll = await page.evaluate(() => ({
    y: Math.round(window.scrollY),
    max: document.documentElement.scrollHeight - window.innerHeight,
  }));
  if (listScroll.y > 100) ok(`list scrolled near the bottom (y=${listScroll.y})`);
  else fail('list did not scroll, cannot test scroll reset: ' + JSON.stringify(listScroll));
  await page.click('[data-testid="cycle-row-2026-03-15"]');
  await page.waitForTimeout(200);
  const openState = await page.evaluate(() => {
    const title = document.querySelector('[data-testid="cycle-detail-title"]');
    const back = document.querySelector('[data-testid="cycle-detail-back"]');
    const tr = title ? title.getBoundingClientRect() : null;
    const br = back ? back.getBoundingClientRect() : null;
    return {
      y: Math.round(window.scrollY),
      inView: !!tr && tr.top >= 0 && tr.bottom <= window.innerHeight,
      backInView: !!br && br.top >= 0 && br.bottom <= window.innerHeight,
    };
  });
  if (openState.y === 0 && openState.inView && openState.backInView)
    ok('detail opens at the top: title and Back control in the viewport');
  else fail('detail page did not reset scroll on open: ' + JSON.stringify(openState));
  await page.click('[data-testid="cycle-detail-back"]');
  await page.waitForTimeout(200);
  const restored = await page.evaluate(() => Math.round(window.scrollY));
  if (Math.abs(restored - listScroll.y) <= 2)
    ok(`Back restores the list offset (y=${restored})`);
  else fail(`Back scroll offset wrong: got ${restored}, want ${listScroll.y}`);
  await page.setViewportSize({ width: 430, height: 932 });

  // STEP 6 — back to calendar tab: calendar grid only, no cards
  await page.click('nav[aria-label="Views"] button:has-text("Calendar")');
  await page.waitForTimeout(250);
  const calState = await page.evaluate(() => ({
    scroller: !!document.querySelector('[data-calendar-scroll]'),
    body: document.body.innerText
  }));
  if (calState.scroller) ok('calendar tab shows the calendar grid');
  else fail('calendar grid missing on calendar tab');
  if (!calState.body.toUpperCase().includes('MENSTRUAL HEALTH')) ok('calendar tab has no menstrual health card');
  else fail('calendar tab still shows menstrual health card');
  await page.screenshot({ path: '/tmp/bloom-trends-calendar-back.png' });

  // STEP 7 — health tab: menstrual health card + cycle history, no calendar
  await page.click('nav[aria-label="Views"] button:has-text("Health")');
  await page.waitForTimeout(250);
  const healthText = await page.evaluate(() => document.body.innerText);
  if (healthText.toUpperCase().includes('MENSTRUAL HEALTH') && healthText.includes('Predicted period')) ok('health tab shows menstrual health card');
  else fail('health tab broken: menstrual health card missing');
  if (healthText.toUpperCase().includes('CYCLE HISTORY')) ok('health tab shows cycle history card');
  else fail('health tab broken: cycle history missing');
  if (!healthText.includes('Calendar')) ok('health tab has no calendar');
  else fail('health tab still shows calendar');

  // STEP 8 — real user data (bloom-backup.json): 2012 + 2026-06 periods → the
  // 5237-day gap is an outlier: row marked, omitted from averages, no fake prediction
  const backup = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'bloom-backup.json'), 'utf8'));
  await page.evaluate((snap) => localStorage.setItem('bloom.snapshot.v1', JSON.stringify(snap)), backup);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('nav[aria-label="Views"] button:has-text("Trends")');
  await page.waitForTimeout(250);

  const outlier = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid^="cycle-row-"]')].map((r) => r.innerText.replace(/\s+/g, ' '));
    const years = [...document.querySelectorAll('[data-testid^="cycle-year-"]')].map((y) => y.innerText.trim());
    const badges = [...document.querySelectorAll('[data-testid^="cycle-outlier-"]')].map((b) => ({
      id: b.getAttribute('data-testid'),
      text: b.innerText.replace(/\n/g, ' '),
    }));
    const bar = (start) => {
      const el = document.querySelector(`[data-testid="cycle-bar-${start}"]`);
      if (!el) return null;
      return {
        period: !!el.querySelector('[data-testid="cycle-bar-period"]'),
        fertile: !!el.querySelector('[data-testid="cycle-bar-fertile"]'),
        heart: !!el.querySelector('svg[aria-label="Ovulation day"]'),
        trackWpc: parseFloat(el.style.width),
      };
    };
    const get = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? el.innerText.replace(/\n/g, ' ') : null;
    };
    return { rows, years, badges, bar2012: bar('2012-02-14'), bar2026: bar('2026-06-17'), stats: { period: get('stat-period'), ovulation: get('stat-ovulation'), cycle: get('stat-cycle') } };
  });

  if (outlier.rows.length === 2) ok('real data → 2 cycle rows (2012 + 2026-06)');
  else fail('real data row count wrong: ' + outlier.rows.length);
  const oldRow = outlier.rows[1] || '';
  if (oldRow.includes('Period: 5 days') && oldRow.includes('Ovulation: —') && oldRow.includes('Cycle Length: —'))
    ok('outlier row: Period: 5 days | Ovulation: — | Cycle Length: — (data omitted)');
  else fail('outlier row payload wrong: ' + JSON.stringify(oldRow));
  if (outlier.years.join(',') === '2026,2012') ok('year headers 2026 then 2012 (year changed between rows)');
  else fail('year headers wrong with real data: ' + JSON.stringify(outlier.years));
  if (outlier.badges.length === 1 && outlier.badges[0].id === 'cycle-outlier-2012-02-14' && /outlier[\s·]+omitted from averages/i.test(outlier.badges[0].text))
    ok('outlier badge on 2012 row: ' + outlier.badges[0].text);
  else fail('outlier badge wrong: ' + JSON.stringify(outlier.badges));
  if (outlier.bar2012 && outlier.bar2012.period && !outlier.bar2012.fertile && !outlier.bar2012.heart)
    ok('outlier bar: period segment only (no fabricated fertile/heart)');
  else fail('outlier bar wrong: ' + JSON.stringify(outlier.bar2012));
  if (outlier.bar2026 && outlier.bar2026.fertile && outlier.bar2026.heart)
    ok('2026-06 row (latest, not outlier) keeps predicted fertile bar');
  else fail('2026-06 bar wrong: ' + JSON.stringify(outlier.bar2026));
  if (outlier.stats.cycle && outlier.stats.cycle.includes('28') && outlier.stats.cycle.includes('Days'))
    ok('avg cycle length falls back to 28 (5237-day gap excluded)');
  else fail('stat-cycle wrong with real data: ' + JSON.stringify(outlier.stats.cycle));
  if (outlier.stats.ovulation && outlier.stats.ovulation.includes('15th'))
    ok('avg ovulation 15th Day (only the non-outlier row counts)');
  else fail('stat-ovulation wrong with real data: ' + JSON.stringify(outlier.stats.ovulation));

  // STEP 9 — overlapping period + fertile days keep both colors (overlap band)
  // 23-day cycle with a 6-day period → ovulation day 10 → fertile day 5..10
  // overlaps period day 5..6: overlap band = 4/23..6/23.
  const overlapSeed = [];
  for (let i = 0; i < 6; i++) overlapSeed.push({ date: isoAdd('2026-05-01', i), flow: 'medium', symptoms: [] });
  for (let i = 0; i < 5; i++) overlapSeed.push({ date: isoAdd('2026-05-24', i), flow: 'medium', symptoms: [] });
  await page.evaluate((seed) => {
    localStorage.setItem('bloom.snapshot.v1', JSON.stringify({ version: 1, entries: seed, updatedAt: new Date().toISOString() }));
  }, overlapSeed);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('nav[aria-label="Views"] button:has-text("Trends")');
  await page.waitForTimeout(250);
  const overlap = await page.evaluate(() => {
    const container = document.querySelector('[data-testid="cycle-bar-2026-05-01"]');
    if (!container) return null;
    const fertile = container.querySelector('[data-testid="cycle-bar-fertile"]');
    const period = container.querySelector('[data-testid="cycle-bar-period"]');
    const band = container.querySelector('[data-testid="cycle-bar-overlap"]');
    return {
      fertileLeft: fertile ? parseFloat(fertile.style.left) : null,
      overlap: band ? { left: parseFloat(band.style.left), width: parseFloat(band.style.width), bg: band.style.backgroundColor } : null,
      periodBg: period ? period.style.backgroundColor : '',
      fertileBg: fertile ? fertile.style.backgroundColor : '',
    };
  });
  if (!overlap) fail('overlap bar row missing');
  else {
    if (overlap.fertileLeft !== null && Math.abs(overlap.fertileLeft - (4 / 23) * 100) < 0.5)
      ok(`fertile band starts at day 5 (${overlap.fertileLeft.toFixed(1)}%) — NOT pushed past the period`);
    else fail('fertile band start wrong for overlapping window: ' + JSON.stringify(overlap));
    if (
      overlap.overlap &&
      Math.abs(overlap.overlap.left - (4 / 23) * 100) < 0.5 &&
      Math.abs(overlap.overlap.width - (2 / 23) * 100) < 0.5
    )
      ok(`overlap band d5–d6: left ${overlap.overlap.left.toFixed(1)}% width ${overlap.overlap.width.toFixed(1)}%`);
    else fail('overlap band wrong: ' + JSON.stringify(overlap.overlap));
    if (overlap.overlap && overlap.overlap.bg !== overlap.periodBg && overlap.overlap.bg !== overlap.fertileBg)
      ok('overlap band blends both colors (' + overlap.overlap.bg + ')');
    else fail('overlap band color not blended: ' + JSON.stringify(overlap));
  }

  console.log('JS ERRORS:', errors.length ? errors.join(' | ') : 'none');
  if (errors.length) fail('page errors present');
  await browser.close();
  if (process.exitCode) { console.error('E2E FAILED'); process.exit(1); }
  console.log('E2E PASS');
})().catch((e) => { console.error('E2E FAILED:', e.message); process.exit(1); });