import { render } from 'preact';
import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import { App } from './App';

render(<App />, document.getElementById('app')!);

// Só em produção: em dev o service worker atrapalharia o hot reload.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
