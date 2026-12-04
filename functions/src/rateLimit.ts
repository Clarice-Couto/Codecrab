import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

/**
 * Janela fixa por chave (conta anônima, hash de e-mail...).
 * Não limitamos por IP: no evento todo mundo sai pelo mesmo IP do Wi-Fi.
 */
export async function rateLimit(key: string, max: number, windowSeconds: number) {
  const db = getFirestore();
  const ref = db.collection('ratelimits').doc(key);
  const now = Date.now();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as { count: number; windowStart: Timestamp } | undefined;
    const fresh = !data || now - data.windowStart.toMillis() > windowSeconds * 1000;
    if (!fresh && data.count >= max) {
      throw new HttpsError('resource-exhausted', 'Muitas tentativas. Espera uns minutinhos e tenta de novo.');
    }
    tx.set(ref, fresh ? { count: 1, windowStart: Timestamp.fromMillis(now) } : { count: data.count + 1, windowStart: data.windowStart });
  });
}
