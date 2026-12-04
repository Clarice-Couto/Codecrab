import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

/**
 * Cada escrita em marks/{code}_{stage}:
 *  - atualiza codes/{code}.done (o que o founder vê antes de confirmar);
 *  - registra a ação na auditoria (quem, quando, onde).
 * Idempotente: reprocessar o mesmo evento só regrava o mesmo estado.
 */
export const onMarkWritten = onDocumentWritten({ document: 'marks/{markId}', retry: true }, async (event) => {
  const after = event.data?.after;
  const before = event.data?.before;
  if (!after?.exists) return;

  const m = after.data()!;
  const wasDone = before?.exists && before.get('undone') === false;
  const isDone = m.undone === false;
  if (wasDone === isDone && before?.exists) return; // nada mudou de fato

  const db = getFirestore();
  const batch = db.batch();
  batch.update(db.collection('codes').doc(m.code), {
    [`done.${m.stageId}`]: isDone ? (m.at ?? m.clientAt) : FieldValue.delete(),
  });
  batch.create(db.collection('audit').doc(`${event.id}`), {
    type: isDone ? 'mark' : 'undo',
    markId: after.id,
    pid: m.pid,
    code: m.code,
    stageId: m.stageId,
    actor: isDone ? m.by : m.undoneBy,
    actorName: m.byName ?? null,
    clientAt: m.clientAt ?? null,
    at: FieldValue.serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (e) {
    // Reentrega do mesmo evento: a auditoria já existe, o resto já foi aplicado.
    if ((e as { code?: number }).code !== 6) throw e; // 6 = ALREADY_EXISTS
  }
});
