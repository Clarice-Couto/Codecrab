import { createHash, randomInt } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { generateCode, isValidCode, normalizeCode } from './shared/code.js';
import {
  firstName,
  isValidEmail,
  isValidName,
  NAME_MAX,
  normalizeEmail,
  normalizeName,
  normalizePhoneBR,
} from './shared/validation.js';
import { rateLimit } from './rateLimit.js';

/** Versão do texto de privacidade aceito (gravada junto com o aceite). */
export const PRIVACY_VERSION = '2026-12-04';

const emailKey = (email: string) => createHash('sha256').update(email).digest('hex');

interface RegisterInput {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  consent?: unknown;
  optIn?: unknown;
}

export interface SessionResult {
  pid: string;
  code: string;
  firstName: string;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/** Cadastro do participante. Exige sessão anônima; grava o claim `pid` na conta. */
export const register = onCall<RegisterInput>({ minInstances: 1, concurrency: 80 }, async (req): Promise<SessionResult> => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sessão não encontrada. Recarrega a página.');

  const db = getFirestore();

  // Já cadastrado neste aparelho: devolve a mesma sessão (idempotente).
  const existingPid = req.auth?.token.pid as string | undefined;
  if (existingPid) {
    const p = await db.collection('participants').doc(existingPid).get();
    if (p.exists) return { pid: p.id, code: p.get('code'), firstName: p.get('firstName') };
  }

  await rateLimit(`register_${uid}`, 10, 600);

  const name = normalizeName(str(req.data.name)).slice(0, NAME_MAX);
  const email = normalizeEmail(str(req.data.email));
  const phone = normalizePhoneBR(str(req.data.phone));
  const errors: Record<string, string> = {};
  if (!isValidName(name)) errors.name = 'Coloca teu nome (pelo menos 2 letras).';
  if (!isValidEmail(email)) errors.email = 'Esse e-mail não parece válido.';
  if (!phone) errors.phone = 'Coloca o WhatsApp com DDD.';
  if (req.data.consent !== true) errors.consent = 'Pra participar, precisa aceitar a política de privacidade.';
  if (Object.keys(errors).length) throw new HttpsError('invalid-argument', 'Confere os campos.', { errors });

  const optIn = req.data.optIn === true;
  const pid = db.collection('participants').doc().id;
  const emailRef = db.collection('emails').doc(emailKey(email));

  const code = await db.runTransaction(async (tx) => {
    const emailSnap = await tx.get(emailRef);
    if (emailSnap.exists) {
      throw new HttpsError('already-exists', 'Esse e-mail já está na trilha.');
    }

    // Sorteia um código livre (todas as leituras antes das escritas).
    let code = '';
    for (let i = 0; i < 12 && !code; i++) {
      const candidate = generateCode(randomInt);
      const taken = await tx.get(db.collection('codes').doc(candidate));
      if (!taken.exists) code = candidate;
    }
    if (!code) throw new HttpsError('unavailable', 'Não consegui gerar teu código. Tenta de novo.');

    const now = FieldValue.serverTimestamp();
    tx.create(db.collection('participants').doc(pid), {
      name,
      firstName: firstName(name),
      email,
      phone,
      code,
      consentAt: now,
      consentVersion: PRIVACY_VERSION,
      optIn,
      optInAt: optIn ? now : null,
      createdAt: now,
      uids: [uid],
    });
    tx.create(emailRef, { pid });
    tx.create(db.collection('codes').doc(code), { pid, firstName: firstName(name), done: {}, createdAt: now });
    return code;
  });

  await getAuth().setCustomUserClaims(uid, { pid });
  return { pid, code, firstName: firstName(name) };
});

interface RecoverInput {
  email?: unknown;
  code?: unknown;
}

/** "Já me cadastrei": e-mail + código liga este aparelho ao cadastro existente. */
export const recover = onCall<RecoverInput>(async (req): Promise<SessionResult> => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sessão não encontrada. Recarrega a página.');

  const email = normalizeEmail(str(req.data.email));
  const code = normalizeCode(str(req.data.code));
  if (!isValidEmail(email) || !isValidCode(code)) {
    throw new HttpsError('invalid-argument', 'Confere o e-mail e o código.');
  }

  // 5 tentativas por e-mail e 10 por aparelho a cada 15 min: inviabiliza chute.
  await rateLimit(`recover_email_${emailKey(email)}`, 5, 900);
  await rateLimit(`recover_uid_${uid}`, 10, 900);

  const db = getFirestore();
  const emailSnap = await db.collection('emails').doc(emailKey(email)).get();
  const pid = emailSnap.get('pid') as string | undefined;
  const participant = pid ? await db.collection('participants').doc(pid).get() : null;
  if (!participant?.exists || participant.get('code') !== code) {
    throw new HttpsError('not-found', 'E-mail e código não batem. Não lembra o código? Procura um founder.');
  }

  await participant.ref.update({ uids: FieldValue.arrayUnion(uid) });
  await db.collection('audit').add({ type: 'recover', pid: participant.id, actor: `anon:${uid}`, at: FieldValue.serverTimestamp() });
  await getAuth().setCustomUserClaims(uid, { pid: participant.id });
  return { pid: participant.id, code, firstName: participant.get('firstName') };
});
