import { useEffect } from 'preact/hooks';
import { navigate } from '../router';
import { PixelCrab } from '../ui/PixelCrab';
import { Recover } from './Recover';
import { Register } from './Register';
import { retrySession, useSession } from './session';
import { Trail } from './Trail';

export function ParticipantApp({ path }: { path: string }) {
  const state = useSession();

  // Quem já tem sessão não precisa ver "/entrar".
  useEffect(() => {
    if (state.status === 'ready' && path !== '/') navigate('/', true);
  }, [state.status, path]);

  if (state.status === 'loading') {
    return (
      <main class="screen center" aria-busy="true">
        <PixelCrab size={72} mood="walk" />
        <p class="mono">carregando a trilha…</p>
      </main>
    );
  }

  if (state.status === 'offline') {
    return (
      <main class="screen center">
        <PixelCrab size={72} />
        <h1>
          Sem <b>conexão</b>
        </h1>
        <p>Precisa de internet só pra começar. Confere o Wi-Fi ou os dados móveis.</p>
        <button class="btn btn--primary" onClick={retrySession}>
          Tentar de novo
        </button>
      </main>
    );
  }

  if (state.status === 'ready') return <Trail session={state.session} />;

  return path === '/entrar' ? <Recover /> : <Register canRead />;
}
