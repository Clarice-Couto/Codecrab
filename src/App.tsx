import { Privacy } from './pages/Privacy';
import { ParticipantApp } from './participant/ParticipantApp';
import { usePath } from './router';

export function App() {
  const path = usePath();
  if (path === '/privacidade') return <Privacy />;
  return <ParticipantApp path={path} />;
}
