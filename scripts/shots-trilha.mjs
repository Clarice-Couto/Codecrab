// Roteiro visual da trilha: cadastra, marca etapas pelo emulador e fotografa.
// Uso: BASE_URL=http://IP:5173 node scripts/shots-trilha.mjs <pasta>
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const mark = (...args) => execFileSync('node', ['functions/scripts/dev-mark.mjs', ...args], { stdio: 'inherit' });
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
const shot = async (name, full = true) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  console.log('shot', name);
};

await page.goto(base);
await page.waitForSelector('form');
await page.fill('#f-name', 'João Pedro');
await page.fill('#f-email', `joao+${Date.now()}@exemplo.com`);
await page.fill('#f-phone', '81988887777');
await page.check('#f-consent');
await page.click('button[type=submit]');
await page.waitForSelector('.trail');
const code = (await page.textContent('.codebar__code')).trim();
console.log('código', code);
await shot('10-trilha-vazia');

const t0 = Date.now();
mark(code, 'etapa-2');
await page.waitForSelector('.celebrate');
console.log(`comemoração apareceu em ${Date.now() - t0}ms`);
await shot('11-comemoracao', false);
await page.click('.celebrate button');
mark(code, 'etapa-1');
await page.waitForSelector('.celebrate');
await page.click('.celebrate button');
mark(code, 'etapa-5');
await page.waitForSelector('.celebrate');
await page.click('.celebrate button');
await shot('12-trilha-3de7');

mark(code, 'all');
await page.waitForSelector('.victory');
await page.waitForTimeout(500);
while (await page.$('.celebrate')) {
  await page.click('.celebrate button');
  await page.waitForTimeout(150);
}
await shot('13-vitoria');
await browser.close();
