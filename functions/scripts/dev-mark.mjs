#!/usr/bin/env node
/**
 * SÓ PARA DESENVOLVIMENTO (emulador): marca etapas de um código sem o painel.
 *   npm run dev:mark -- K7PX etapa-1     marca uma etapa
 *   npm run dev:mark -- K7PX all         marca todas as ativas
 *   npm run dev:mark -- K7PX etapa-1 --undo
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
initializeApp({ projectId: 'demo-crab-quest' });
const db = getFirestore();

const [code, which, flag] = process.argv.slice(2);
if (!code || !which) {
  console.error('uso: dev-mark <CÓDIGO> <etapa-id|all> [--undo]');
  process.exit(1);
}
const codeSnap = await db.doc(`codes/${code.toUpperCase()}`).get();
if (!codeSnap.exists) {
  console.error(`código ${code} não existe`);
  process.exit(1);
}
const stages = (await db.doc('config/stages').get()).get('stages').filter((s) => s.active);
const ids = which === 'all' ? stages.map((s) => s.id) : [which];
for (const stageId of ids) {
  await db.doc(`marks/${code.toUpperCase()}_${stageId}`).set({
    pid: codeSnap.get('pid'),
    code: code.toUpperCase(),
    stageId,
    by: 'dev@local',
    byName: 'Dev',
    at: FieldValue.serverTimestamp(),
    clientAt: Timestamp.now(),
    undone: flag === '--undo',
  });
  console.log(`${flag === '--undo' ? '↺' : '✓'} ${code} ${stageId}`);
}
