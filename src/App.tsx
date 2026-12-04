import { PixelCrab } from './ui/PixelCrab';

export function App() {
  return (
    <main class="screen">
      <PixelCrab size={96} mood="walk" label="Caranguejo da CodeCrab" />
      <h1>
        Crab <b>Quest</b>
      </h1>
    </main>
  );
}
