// Roteiro visual do painel do founder (login Google do emulador).
// Uso: BASE_URL=http://IP:5173 node scripts/shots-founder.mjs <pasta> <CÓDIGO>
import { chromium } from 'playwright-core';

const [out = '.', code] = process.argv.slice(2);
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
const shot = async (name, full = true) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  console.log('shot', name);
};

await page.goto(`${base}/f`);
await page.waitForSelector('text=Entrar com Google');
await shot('20-founder-login');

const [popup] = await Promise.all([ctx.waitForEvent('page'), page.click('text=Entrar com Google')]);
await popup.waitForLoadState();
await popup.click('text=Add new account');
await popup.fill('#email-input', 'lucas18calixto@gmail.com');
await popup.fill('#display-name-input', 'Lucas Calixto');
await popup.click('#sign-in');

await page.waitForSelector('.stage-grid');
await shot('21-founder-ambiente');
await page.click('.stage-btn >> nth=2');
await page.waitForSelector('.code-input');
await page.type('.code-input', code.toLowerCase(), { delay: 60 });
await page.waitForSelector('.preview');
await shot('22-founder-previa', false);
await page.click('.btn--huge');
await page.waitForSelector('.flash');
await shot('23-founder-confirmado', false);
await page.waitForTimeout(2500);
await page.type('.code-input', code, { delay: 30 });
await page.waitForSelector('.preview');
await shot('24-founder-ja-concluida', false);
await page.fill('.code-input', 'ZZZZ');
await shot('25-founder-nao-encontrado', false);
await browser.close();
