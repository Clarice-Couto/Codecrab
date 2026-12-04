// Importado primeiro em index.ts: em ESM os imports rodam antes do corpo do
// módulo, então as opções globais precisam estar num módulo próprio.
import { initializeApp } from 'firebase-admin/app';
import { setGlobalOptions } from 'firebase-functions/v2';

initializeApp();

// São Paulo: menor latência para Recife.
setGlobalOptions({ region: 'southamerica-east1', maxInstances: 20 });
