// Ensaio de carga contra os emuladores: cadastros em paralelo e marcações.
// Também serve de seed de participantes falsos para testar painel e admin.
//
//   node scripts/load-test.mjs [total=2000] [simultâneos=10] [marcar=0.3]
//
// Use até ~10 simultâneos no Windows: o emulador abre um processo Node por
// chamada concorrente e, acima disso, alguns falham ao carregar ("Failed to
// load function"). Em produção cada instância atende 80 chamadas por vez.
//
// O emulador roda numa máquina só, então os tempos não são os da nuvem:
// o objetivo é achar erro de lógica sob concorrência (código repetido,
// e-mail duplicado, transação que falha), não medir o Firebase de verdade.
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInAnonymously, signInWithCredential } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const [total = 2000, concurrency = 10, markRatio = 0.3] = process.argv.slice(2).map(Number);
const FOUNDER = 'lucas18calixto@gmail.com';
const NAMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Felipe', 'Gabi', 'Heitor', 'Iara', 'João', 'Larissa', 'Mateus', 'Nina', 'Otávio', 'Paula', 'Rafa', 'Sofia', 'Tiago', 'Vitória', 'Yuri'];
const run = Date.now().toString(36);

let n = 0;
function client() {
  const app = initializeApp({ projectId: 'demo-crab-quest', apiKey: 'demo-key' }, `load${n++}`);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const fns = getFunctions(app, 'southamerica-east1');
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  return { auth, db, fns };
}

const pct = (arr, p) => arr.sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor((p / 100) * arr.length))] ?? 0;

async function pool(items, size, fn) {
  const results = [];
  let i = 0;
  await Promise.all(
    // Cada worker tem o próprio cliente (w): nada de duas chamadas na mesma sessão.
    Array.from({ length: size }, async (_, w) => {
      while (i < items.length) {
        const idx = i++;
        results[idx] = await fn(items[idx], idx, w);
      }
    }),
  );
  return results;
}

// Clientes reaproveitados (um por "vaga" de concorrência) para não abrir 2.000 conexões.
const clients = Array.from({ length: concurrency }, client);

console.log(`cadastrando ${total} participantes, ${concurrency} por vez…`);
const lat = [];
const errors = {};
const t0 = Date.now();
const people = await pool([...Array(total).keys()], concurrency, async (i, _idx, w) => {
  const c = clients[w];
  const t = Date.now();
  try {
    await signInAnonymously(c.auth); // nova sessão a cada cadastro
    const name = `${NAMES[i % NAMES.length]} Teste${i}`;
    const { data } = await httpsCallable(c.fns, 'register')({
      name,
      email: `carga-${run}-${i}@exemplo.com`,
      phone: `819${String(10000000 + i).slice(-8)}`,
      consent: true,
      optIn: i % 3 === 0,
    });
    lat.push(Date.now() - t);
    return data;
  } catch (e) {
    errors[e.code ?? e.message] = (errors[e.code ?? e.message] ?? 0) + 1;
    return null;
  } finally {
    await c.auth.signOut();
  }
});
const ok = people.filter(Boolean);
const secs = (Date.now() - t0) / 1000;
const codes = new Set(ok.map((p) => p.code));
console.log(`  ${ok.length}/${total} ok em ${secs.toFixed(1)}s (${(ok.length / secs).toFixed(0)}/s)`);
console.log(`  latência p50 ${pct(lat, 50)} ms · p95 ${pct(lat, 95)} ms · máx ${pct(lat, 100)} ms`);
console.log(`  códigos únicos: ${codes.size === ok.length ? 'sim' : `NÃO (${ok.length - codes.size} repetidos)`}`);
if (Object.keys(errors).length) console.log('  erros:', errors);

// Marcações: 4 founders em paralelo (mesma conta, 4 conexões).
const F = Array.from({ length: 4 }, client);
await Promise.all(F.map((f) => signInWithCredential(f.auth, GoogleAuthProvider.credential(JSON.stringify({ sub: FOUNDER, email: FOUNDER, email_verified: true })))));
const stages = (await getDoc(doc(F[0].db, 'config', 'stages'))).get('activeIds');
const toMark = [];
for (const p of ok) if (Math.random() < markRatio) for (const s of stages) if (Math.random() < 0.6) toMark.push({ p, s });
console.log(`\nmarcando ${toMark.length} etapas com 4 founders…`);
const mlat = [];
let merr = 0;
const t1 = Date.now();
await pool(toMark, 40, async ({ p, s }, i) => {
  const t = Date.now();
  try {
    await setDoc(doc(F[i % 4].db, 'marks', `${p.code}_${s}`), {
      pid: p.pid,
      code: p.code,
      stageId: s,
      by: FOUNDER,
      byName: `Founder ${(i % 4) + 1}`,
      at: serverTimestamp(),
      clientAt: Timestamp.now(),
      undone: false,
      undoneBy: null,
      undoneAt: null,
    });
    mlat.push(Date.now() - t);
  } catch {
    merr++;
  }
});
const msecs = (Date.now() - t1) / 1000;
console.log(`  ${mlat.length}/${toMark.length} ok em ${msecs.toFixed(1)}s · p50 ${pct(mlat, 50)} ms · p95 ${pct(mlat, 95)} ms · erros ${merr}`);
process.exit(0);
