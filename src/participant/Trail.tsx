import type { Session } from './session';
import { CodeHeader } from '../ui/CodeHeader';
import { Byline } from '../ui/Brand';

export function Trail({ session }: { session: Session }) {
  return (
    <>
      <CodeHeader code={session.code} />
      <main class="screen">
        <h1>
          Oi, <b>{session.firstName}!</b>
        </h1>
        <p>Mostra esse código pra um founder da CodeCrab em cada ambiente.</p>
        <Byline />
      </main>
    </>
  );
}
