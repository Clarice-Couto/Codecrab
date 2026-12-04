// Teste de ponta a ponta do cadastro contra os emuladores.
// Rodar com: npm run test:smoke
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const app = initializeApp({ projectId: 'demo-crab-quest', apiKey: 'demo-key' });
const auth = getAuth(app);
const db = getFirestore(app);
const fns = getFunctions(app, 'southamerica-east1');
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);
connectFunctionsEmulator(fns, '127.0.0.1', 5001);

const register = httpsCallable(fns, 'register');
const recover = httpsCallable(fns, 'recover');
const email = `teste+${Date.now()}@exemplo.com`;
const ok = (msg) => console.log(`  ✓ ${msg}`);
const rejectsWith = (promise, code) =>
  assert.rejects(promise, (e) => {
    assert.ok(String(e.code).endsWith(code), `esperava ${code}, veio ${e.code}`);
    return true;
  });

// 1. Cadastro válido
await signInAnonymously(auth);
const { data: s1 } = await register({ name: '  Maria  da Silva ', email, phone: '(81) 99999-1234', consent: true, optIn: false });
assert.match(s1.code, /^[2-9A-HJKMNP-Z]{4}$/);
assert.equal(s1.firstName, 'Maria');
ok(`cadastro gera código ${s1.code}`);

const token = await auth.currentUser.getIdTokenResult(true);
assert.equal(token.claims.pid, s1.pid);
ok('claim pid gravado na sessão');

const me = await getDoc(doc(db, 'participants', s1.pid));
assert.equal(me.get('phone'), '+5581999991234');
assert.equal(me.get('optIn'), false);
assert.equal(me.get('optInAt'), null);
assert.ok(me.get('consentAt'));
ok('participante lê o próprio cadastro; aceite com data, opt-in desmarcado');

// 2. Cadastrar de novo no mesmo aparelho devolve a mesma sessão
const { data: again } = await register({});
assert.equal(again.code, s1.code);
ok('cadastro é idempotente no mesmo aparelho');

// 3. Outro aparelho com o mesmo e-mail não duplica
await signOut(auth);
await signInAnonymously(auth);
await rejectsWith(register({ name: 'Outra', email: email.toUpperCase(), phone: '81988887777', consent: true }), 'already-exists');
ok('e-mail duplicado é recusado (sem diferenciar maiúsculas)');

// 4. Não pode ler cadastro dos outros
await rejectsWith(getDoc(doc(db, 'participants', s1.pid)), 'permission-denied');
await rejectsWith(getDoc(doc(db, 'codes', s1.code)), 'permission-denied');
ok('outro participante não lê dados nem códigos');

// 5. Recuperar com código errado falha; com o certo, liga a sessão
await rejectsWith(recover({ email, code: s1.code === '2222' ? '3333' : '2222' }), 'not-found');
const { data: rec } = await recover({ email, code: s1.code.toLowerCase() });
assert.equal(rec.pid, s1.pid);
await auth.currentUser.getIdToken(true);
assert.ok((await getDoc(doc(db, 'participants', s1.pid))).exists());
ok('"já me cadastrei" com e-mail + código recupera a sessão');

// 6. Validação no servidor
await signOut(auth);
await signInAnonymously(auth);
await rejectsWith(register({ name: 'A', email: 'x', phone: '1', consent: false }), 'invalid-argument');
ok('servidor valida campos e aceite LGPD');

// 7. Força bruta no recover é limitada
let blocked = false;
for (let i = 0; i < 8 && !blocked; i++) {
  try {
    await recover({ email, code: '2345' });
  } catch (e) {
    if (String(e.code).endsWith('resource-exhausted')) blocked = true;
  }
}
assert.ok(blocked);
ok('tentativas de recuperar são limitadas');

console.log('\nsmoke cadastro: tudo certo');
process.exit(0);
