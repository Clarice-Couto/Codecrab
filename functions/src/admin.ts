import { createHash } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { normalizeEmail } from './shared/validation.js';

/** Mesma checagem das regras: login Google verificado + allowlist ativa. */
export async function requireFounder(req: CallableRequest<unknown>) {
  const t = req.auth?.token;
  const email = t?.email?.toLowerCase();
  if (!t || !email || t.firebase?.sign_in_provider !== 'google.com' || t.email_verified !== true) {
    throw new HttpsError('permission-denied', 'Só founders.');
  }
  const f = await getFirestore().collection('founders').doc(email).get();
  if (!f.exists || f.get('active') !== true) throw new HttpsError('permission-denied', 'Só founders.');
  return email;
}

/**
 * LGPD: apaga os dados de um participante a pedido (cadastro, índice do
 * código, marcações, sessões). Fica só um registro de que a exclusão ocorreu.
 */
export const deleteParticipant = onCall<{ email?: unknown }>(async (req) => {
  const actor = await requireFounder(req);
  const email = normalizeEmail(typeof req.data.email === 'string' ? req.data.email : '');
  const db = getFirestore();
  const emailRef = db.collection('emails').doc(createHash('sha256').update(email).digest('hex'));
  const pid = (await emailRef.get()).get('pid') as string | undefined;
  if (!pid) throw new HttpsError('not-found', 'Nenhum cadastro com esse e-mail.');

  const pRef = db.collection('participants').doc(pid);
  const p = await pRef.get();
  const code = p.get('code') as string;
  const uids = (p.get('uids') as string[] | undefined) ?? [];

  const marks = await db.collection('marks').where('pid', '==', pid).get();
  const audits = await db.collection('audit').where('pid', '==', pid).get();
  const batch = db.batch();
  marks.forEach((d) => batch.delete(d.ref));
  audits.forEach((d) => batch.delete(d.ref));
  batch.delete(pRef);
  batch.delete(emailRef);
  if (code) batch.delete(db.collection('codes').doc(code));
  batch.create(db.collection('audit').doc(), { type: 'delete', actor, at: FieldValue.serverTimestamp() });
  await batch.commit();
  await Promise.all(uids.map((uid) => getAuth().deleteUser(uid).catch(() => {})));
  return { deleted: true, marks: marks.size };
});
