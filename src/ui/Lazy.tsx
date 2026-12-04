import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/** Carrega uma tela sob demanda (o participante não baixa o painel). */
export function Lazy({ load }: { load: () => Promise<{ default: ComponentType }> }) {
  const [C, setC] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    load()
      .then((m) => setC(() => m.default))
      .catch(() => setFailed(true));
  }, [load]);
  if (failed) {
    return (
      <main class="screen center">
        <p>Não carregou. Confere a internet.</p>
        <button class="btn btn--primary" onClick={() => location.reload()}>
          Recarregar
        </button>
      </main>
    );
  }
  return C ? <C /> : <main class="screen center" aria-busy="true" />;
}
