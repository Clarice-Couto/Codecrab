// Teste de ponta a ponta do painel do founder contra os emuladores.
// Rodar com: npm run test:smoke   (ou direto, com os emuladores no ar)
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInAnonymously, signInWithCredential } from 'firebase/auth';
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const FOUNDER = 'lucas18calixto@gmail.com';
let n = 0;
function client() {
  const app = initializeApp({ projectId: 'demo-crab-quest', apiKey: 'demo-key' }, `c${n++}`);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const fns = getFunctions(app, 'southamerica-east1');
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  return { auth, db, fns };
}
const google = (email) => GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true }));
const ok = (msg) => console.log(`  ✓ ${msg}`);
const denied = (p) =>
  assert.rejects(p, (e) => {
    assert.equal(e.code, 'permission-denied');
    return true;
  });
const waitFor = async (fn, ms = 20000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('timeout esperando condição');
};

// Participante
const P = client();
await signInAnonymously(P.auth);
const email = `founder-test+${Date.now()}@exemplo.com`;
const { data: me } = await httpsCallable(P.fns, 'register')({ name: 'Ana Lima', email, phone: '81977776666', consent: true });
await P.auth.currentUser.getIdToken(true);

// Founder
const F = client();
await signInWithCredential(F.auth, google(FOUNDER));
const base = (stageId, extra = {}) => ({
  pid: me.pid,
  code: me.code,
  stageId,
  by: FOUNDER,
  byName: 'Calixto',
  at: serverTimestamp(),
  clientAt: Timestamp.now(),
  undone: false,
  undoneBy: null,
  undoneAt: null,
  ...extra,
});
const markRef = (db, stageId) => doc(db, 'marks', `${me.code}_${stageId}`);

const entry = await getDoc(doc(F.db, 'codes', me.code));
assert.equal(entry.get('firstName'), 'Ana');
ok('founder lê o índice de códigos (prévia do nome)');

// Participante escuta; mede o tempo até ver a marcação.
let seenAt = 0;
const unsub = onSnapshot(query(collection(P.db, 'marks'), where('pid', '==', me.pid)), (s) => {
  if (s.docs.some((d) => d.get('stageId') === 'etapa-1' && !d.get('undone'))) seenAt ||= Date.now();
});
const t0 = Date.now();
await setDoc(markRef(F.db, 'etapa-1'), base('etapa-1'));
await waitFor(() => seenAt > 0);
ok(`marcação aparece para o participante em ${seenAt - t0} ms`);

await waitFor(async () => (await getDoc(doc(F.db, 'codes', me.code))).get('done')?.['etapa-1']);
ok('gatilho atualiza as etapas feitas no índice de códigos');

// Idempotência: marcar de novo cai no mesmo documento.
await setDoc(markRef(F.db, 'etapa-1'), base('etapa-1'));
const mine = await getDocs(query(collection(F.db, 'marks'), where('pid', '==', me.pid)));
assert.equal(mine.size, 1);
ok('marcar duas vezes não duplica');

// Auditoria
await waitFor(async () => (await getDocs(query(collection(F.db, 'audit'), where('pid', '==', me.pid)))).size >= 1);
const audit = (await getDocs(query(collection(F.db, 'audit'), where('pid', '==', me.pid)))).docs.map((d) => d.data());
assert.ok(audit.some((a) => a.type === 'mark' && a.actor === FOUNDER && a.stageId === 'etapa-1'));
ok('auditoria registra quem, quando e onde');

// Validações das regras
await denied(setDoc(markRef(F.db, 'etapa-2'), base('etapa-2', { by: 'outra@pessoa.com' })));
ok('não dá pra marcar em nome de outro founder');
await denied(setDoc(markRef(F.db, 'etapa-2'), base('etapa-2', { pid: 'pid-falso' })));
ok('pid precisa bater com o código');
await denied(setDoc(markRef(F.db, 'etapa-99'), base('etapa-99')));
ok('etapa inexistente ou inativa é recusada');
await denied(setDoc(doc(F.db, 'marks', `XXXX_etapa-2`), base('etapa-2')));
ok('id do documento precisa ser código_etapa');
await denied(setDoc(markRef(F.db, 'etapa-2'), base('etapa-2', { at: Timestamp.fromDate(new Date('2020-01-01')) })));
ok('hora da marcação vem do servidor');

// Desfazer
await updateDoc(markRef(F.db, 'etapa-1'), { undone: true, undoneBy: FOUNDER, undoneAt: serverTimestamp() });
await waitFor(async () => !(await getDoc(doc(F.db, 'codes', me.code))).get('done')?.['etapa-1']);
ok('desfazer tira a etapa (e fica registrado)');
await setDoc(markRef(F.db, 'etapa-1'), base('etapa-1'));
ok('dá pra marcar de novo depois de desfazer');

// Quem não é founder
const A = client();
await signInAnonymously(A.auth);
await denied(setDoc(markRef(A.db, 'etapa-3'), base('etapa-3')));
await denied(getDocs(collection(A.db, 'codes')));
ok('sessão anônima não marca nem lê códigos');

const G = client();
await signInWithCredential(G.auth, google('intruso@gmail.com'));
await denied(setDoc(markRef(G.db, 'etapa-3'), base('etapa-3', { by: 'intruso@gmail.com' })));
await denied(getDocs(query(collection(G.db, 'participants'), where('email', '==', email))));
ok('login Google fora da allowlist não marca nem busca cadastro');

await denied(setDoc(markRef(P.db, 'etapa-3'), base('etapa-3')));
ok('participante não marca a própria etapa');

// Resgate por e-mail
const found = await getDocs(query(collection(F.db, 'participants'), where('email', '==', email)));
assert.equal(found.docs[0].get('code'), me.code);
await addDoc(collection(F.db, 'audit'), { type: 'rescue', actor: FOUNDER, pid: me.pid, at: serverTimestamp() });
ok('founder acha o código pelo e-mail (resgate registrado)');

// LGPD: exclusão a pedido
await assert.rejects(httpsCallable(A.fns, 'deleteParticipant')({ email }), (e) => e.code === 'functions/permission-denied');
unsub();
const { data: del } = await httpsCallable(F.fns, 'deleteParticipant')({ email });
assert.equal(del.deleted, true);
assert.equal((await getDoc(doc(F.db, 'codes', me.code))).exists(), false);
assert.equal((await getDocs(query(collection(F.db, 'marks'), where('pid', '==', me.pid)))).size, 0);
assert.equal((await getDocs(query(collection(F.db, 'participants'), where('email', '==', email)))).size, 0);
ok('exclusão LGPD apaga cadastro, código e etapas (só founder pode)');

console.log('\nsmoke founder: tudo certo');
process.exit(0);
