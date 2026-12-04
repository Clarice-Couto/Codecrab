#!/usr/bin/env node
/**
 * Cria a configuração inicial: etapas da trilha e allowlist de founders.
 *
 *   Emulador (padrão):  npm run seed
 *   Projeto real:       npm run seed -- --project SEU-PROJETO
 *                       (precisa de `gcloud auth application-default login`)
 *
 * Só cria o que não existe: rodar de novo não apaga etapas editadas no admin.
 * Para trocar a lista de founders: edite FOUNDERS e rode com --founders.
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const projectFlag = args.indexOf('--project');
const project = projectFlag >= 0 ? args[projectFlag + 1] : 'demo-crab-quest';
if (project.startsWith('demo-')) process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';

// [a confirmar] faltam os e-mails da Yasmin, da Clarice e do Carlos.
const FOUNDERS = [{ email: 'lucas18calixto@gmail.com', name: 'Calixto' }];

const COLORS = ['blue', 'red', 'yellow', 'green'];
const STAGES = ['NERD · térreo', 'NERD · 1º andar', 'NERD · 2º andar', 'NERD · 3º andar', 'Espaço Bradesco', 'Banker 1', 'Banker 2'].map(
  (name, i) => ({
    id: `etapa-${i + 1}`,
    name,
    order: i + 1,
    active: true,
    color: COLORS[i % COLORS.length],
  }),
);

initializeApp({ projectId: project });
const db = getFirestore();

const stagesRef = db.doc('config/stages');
const current = await stagesRef.get();
if (!current.exists) {
  await stagesRef.set({
    stages: STAGES,
    // Lista derivada usada pelas regras do Firestore (o painel admin mantém).
    activeIds: STAGES.filter((s) => s.active).map((s) => s.id),
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: 'seed',
  });
  console.log(`✓ ${STAGES.length} etapas criadas`);
} else if (!current.get('activeIds')) {
  await stagesRef.update({ activeIds: current.get('stages').filter((s) => s.active).map((s) => s.id) });
  console.log('✓ activeIds adicionado às etapas existentes');
} else {
  console.log('· etapas já existem (mantidas)');
}

const forceFounders = args.includes('--founders');
for (const f of FOUNDERS) {
  const ref = db.collection('founders').doc(f.email.toLowerCase());
  if (forceFounders || !(await ref.get()).exists) {
    await ref.set({ name: f.name, active: true });
    console.log(`✓ founder ${f.name}`);
  }
}
console.log(`pronto (${project})`);
