// Gera o QR Code para impressão (SVG vetorial + PNG grande).
//   npm run qr -- https://crab-quest-devfest.web.app
import QRCode from 'qrcode';

const url = process.argv[2];
if (!url?.startsWith('https://')) {
  console.error('uso: npm run qr -- https://SEU-DOMINIO');
  process.exit(1);
}
// Correção de erro alta (H): o QR continua lendo mesmo amassado ou com reflexo.
const opts = { errorCorrectionLevel: 'H', margin: 2, color: { dark: '#1e1e1eff', light: '#ffffffff' } };
await QRCode.toFile('qr-crab-quest.svg', url, { ...opts, type: 'svg' });
await QRCode.toFile('qr-crab-quest.png', url, { ...opts, width: 1600 });
console.log(`✓ qr-crab-quest.svg e qr-crab-quest.png → ${url}`);
