// Records a phone-size (9:16) walkthrough of app/index.html. Run from app/: node ../content/videos/record-app-demo.js, then ffmpeg the .webm in /tmp/vid to MP4 (see README in reports).
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd()] }));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 780, height: 1688 }, recordVideo: { dir: '/tmp/vid', size: { width: 780, height: 1688 } } });
  const p = await ctx.newPage();
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  const w = (ms) => p.waitForTimeout(ms);
  await p.goto('file://' + process.cwd() + '/index.html'); await p.addStyleTag({ content: 'html{zoom:2} .fabs{right:12px !important}' }); await w(1200);
  await p.click('#age-yes'); await p.evaluate(() => document.fonts.ready); await w(1500);
  await p.mouse.wheel(0, 380); await w(1800);            // picks strip
  await p.mouse.wheel(0, 420); await w(2200);            // outlined total pick + why
  await p.mouse.wheel(0, 380); await w(2000);            // moneyline pick
  await p.locator('#screen-games .term[data-term="break-even"]').first().scrollIntoViewIfNeeded();
  await p.locator('#screen-games .bet-row.pick .term[data-term="break-even"]').first().click(); await w(2800); // word drawer with the math
  await p.mouse.wheel(0, 300); await w(1500);
  await p.keyboard.press('Escape'); await w(600);
  await p.click('.tab[data-tab="calculators"]'); await w(1200);
  const s = p.locator('#sl-odds'); const box = await s.boundingBox();
  for (let i = 0; i <= 24; i++) { await p.mouse.click(box.x + box.width * (0.47 + i * 0.016), box.y + box.height / 2); await w(110); }
  await w(1200);
  await p.click('.tab[data-tab="glossary"]'); await w(900);
  await p.fill('#gloss-search', 'parlay'); await w(900);
  await p.locator('.gloss-item').first().click(); await w(2500);
  await p.keyboard.press('Escape'); await w(400);
  await p.click('.tab[data-tab="progress"]'); await w(2200);
  await p.click('.seg[data-tab="backtest"]'); await w(2200);
  await ctx.close(); await b.close();
})();
