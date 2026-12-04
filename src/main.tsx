import { render } from 'preact';
import './lib/firebase';

function App() {
  return <h1>Crab Quest</h1>;
}

render(<App />, document.getElementById('app')!);
