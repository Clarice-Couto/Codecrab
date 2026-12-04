// Screenshots num viewport de celular, usando o Edge instalado no Windows.
// Uso: node scripts/shots.mjs <pasta-de-saida> [roteiro]
import { chromium } from 'playwright-core';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
const shot = async (name, full = true) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  console.log('shot', name);
};

await page.goto(base);
await page.waitForSelector('form');
await shot('01-cadastro');
await page.click('button[type=submit]');
await shot('02-cadastro-erros');
await page.fill('#f-name', 'Maria da Silva');
await page.fill('#f-email', `maria+${Date.now()}@exemplo.com`);
await page.fill('#f-phone', '81999991234');
await page.check('#f-consent');
await page.click('button[type=submit]');
await page.waitForSelector('.codebar');
await shot('03-trilha');
await page.reload();
await page.waitForSelector('.codebar');
console.log('após reload, código:', await page.textContent('.codebar__code'));
await page.goto(`${base}/privacidade`);
await shot('04-privacidade');
await browser.close();
