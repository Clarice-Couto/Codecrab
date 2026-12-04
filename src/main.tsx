import { render } from 'preact';
import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import { App } from './App';

render(<App />, document.getElementById('app')!);
