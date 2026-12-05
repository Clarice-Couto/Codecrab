import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/** Carrega uma tela sob demanda (o participante não baixa o painel). */
export function Lazy({ load }: { load: () => Promise<{ default: ComponentType }> }) {
  const [C, setC] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setC(null);
    setFailed(false);
    load()
      .then((m) => alive && setC(() => m.default))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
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
