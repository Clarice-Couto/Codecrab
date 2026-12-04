// Roteiro visual do admin (notebook). Uso: BASE_URL=... node scripts/shots-admin.mjs <pasta>
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const out = process.argv[2] ?? '.';
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
const shot = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  console.log('shot', name);
};

await page.goto(`${base}/admin`);
const [popup] = await Promise.all([ctx.waitForEvent('page'), page.click('text=Entrar com Google')]);
await popup.waitForLoadState();
// Conta criada em outro roteiro aparece na lista; senão cria.
if (await popup.$('text=lucas18calixto@gmail.com')) await popup.click('text=lucas18calixto@gmail.com');
else {
  await popup.click('text=Add new account');
  await popup.fill('#email-input', 'lucas18calixto@gmail.com');
  await popup.click('#sign-in');
}
await page.waitForSelector('.kpis');
await shot('30-admin-ao-vivo');

await page.click('role=tab[name="Etapas"]');
await page.waitForSelector('.stage-edit');
const nameInput = '.stage-edit li >> nth=6 >> input.field__input';
const current = await page.inputValue(nameInput);
await page.fill(nameInput, current.includes('(Auditório)') ? 'Banker 2' : 'Banker 2 (Auditório)');
await page.click('text=Salvar etapas');
await page.waitForSelector('.notice--ok');
await shot('31-admin-etapas');

await page.click('role=tab[name="Exportar"]');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('text=Baixar CSV de aptos')]);
const file = `${out}/aptos.csv`;
await dl.saveAs(file);
console.log('csv:\n' + readFileSync(file, 'utf8').split('\r\n').slice(0, 4).join('\n'));
await shot('32-admin-exportar');
await browser.close();
