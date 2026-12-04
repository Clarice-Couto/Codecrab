// Confere que o app abre sem rede depois da primeira visita (build de produção).
// Precisa de https ou localhost (service worker). Com emuladores + npm run build:
//   npx vite preview --port 4173 & BASE_URL=http://localhost:4173 node scripts/check-offline.mjs
import { chromium } from 'playwright-core';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text().slice(0, 200)));
await page.goto(base);
await page.waitForSelector('form');
await page.fill('#f-name', 'Offline Teste');
await page.fill('#f-email', `off+${Date.now()}@exemplo.com`);
await page.fill('#f-phone', '81955554444');
await page.check('#f-consent');
await page.click('button[type=submit]');
await page.waitForSelector('.trail');
const code = (await page.textContent('.codebar__code')).trim();
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForTimeout(1500);

await ctx.setOffline(true);
await page.reload();
await page.waitForSelector('.codebar', { timeout: 10000 });
const after = (await page.textContent('.codebar__code')).trim();
console.log(after === code ? `✓ offline: recarregou e mostrou o código ${after}` : `✗ código diferente: ${after}`);
await page.waitForSelector('.trail', { timeout: 10000 });
console.log('✓ offline: trilha veio do cache');
await browser.close();
