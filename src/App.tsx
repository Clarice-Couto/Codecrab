import { Privacy } from './pages/Privacy';
import { ParticipantApp } from './participant/ParticipantApp';
import { usePath } from './router';
import { Lazy } from './ui/Lazy';

const loadFounder = () => import('./founder/FounderApp');
const loadAdmin = () => import('./admin/AdminApp');

export function App() {
  const path = usePath();
  if (path === '/f' || path.startsWith('/f/')) return <Lazy key="founder" load={loadFounder} />;
  if (path === '/admin' || path.startsWith('/admin/')) return <Lazy key="admin" load={loadAdmin} />;
  if (path === '/privacidade') return <Privacy />;
  return <ParticipantApp path={path} />;
}
