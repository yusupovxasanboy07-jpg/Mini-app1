// Renders scripts/draw-products.html into assets/img/*.jpg (demo catalogue pictures).
// Usage: node demo-shop/scripts/make-images.cjs
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'draw-products.html'));
  const keys = await page.evaluate(() => Object.keys(window.ITEMS));
  for (const k of keys) {
    await page.evaluate((k) => window.draw(k), k);
    await page.screenshot({ path: path.join(__dirname, '..', 'assets', 'img', `${k}.jpg`), type: 'jpeg', quality: 82 });
  }
  await b.close();
  console.log('images:', keys.length);
})();
