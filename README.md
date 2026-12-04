# Crab Quest 🦀

Trilha gamificada da **CodeCrab Community** na **DevFest Recife 2026** (GDG Recife).

O participante escaneia o QR Code, se cadastra e recebe um **código pessoal de 4 caracteres**.
Em cada ambiente do evento, mostra o código para um founder da CodeCrab, que marca a etapa no
painel. A tela do participante atualiza na hora. Quem completa todas as etapas ativas fica
**apto a concorrer** a um ingresso gratuito para o próximo evento do GDG.

| Rota | Quem usa | O que faz |
|---|---|---|
| `/` | participante | cadastro → trilha com código fixo no topo → vitória |
| `/entrar` | participante | "Já me cadastrei": e-mail + código em outro aparelho |
| `/f` | founders | escolher ambiente → digitar código → ver nome → confirmar |
| `/admin` | founders | números ao vivo, etapas, CSV de aptos/opt-in, exclusão LGPD |
| `/privacidade` | todos | política de privacidade (rascunho) |

## Stack

- **Front:** Vite + Preact + TypeScript, CSS próprio (identidade do GDG, modo Evergreen;
  painel dos founders no modo Dark). Fontes Google Sans Flex, JetBrains Mono e Press Start 2P
  hospedadas no app.
- **Backend:** Firebase: Firestore (tempo real + cache offline), Auth (anônimo para
  participantes, Google para founders), Cloud Functions v2 em `southamerica-east1`, Hosting.

```
src/
  participant/   cadastro, recuperação, trilha, comemoração
  founder/       login (allowlist), painel de marcação, resgate por e-mail
  admin/         dashboard, editor de etapas, CSV, LGPD
  lib/           Firebase, etapas, marcações
  ui/            caranguejo pixel, peça de quebra-cabeça, marca
functions/src/
  participants.ts  register / recover (código único, e-mail único, rate limit)
  marks.ts         gatilho: índice de códigos + auditoria
  admin.ts         exclusão LGPD
  shared/          código, validações e regra de "apto" (usado no app e no servidor)
firestore.rules    quem lê e escreve o quê (a segurança de verdade está aqui)
```

## Rodar localmente

Pré-requisitos: **Node.js 22+** e **Java 21+** (para os emuladores do Firebase).
No Windows: `winget install Microsoft.OpenJDK.21`.

```bash
npm install          # instala também as dependências de functions/
npm run dev          # functions (watch) + emuladores + Vite
npm run seed         # em outro terminal: cria etapas e a allowlist de founders
```

- App: <http://localhost:5173> · Emulator UI (ver dados): <http://localhost:4000>
- **No celular:** na mesma rede Wi-Fi, abra o endereço `Network` que o Vite mostra
  (ex.: `http://192.168.0.10:5173`). O app aponta os emuladores para o mesmo IP.
- Login de founder no emulador: na janela do Google de mentira, *Add new account* com um
  e-mail da allowlist (ex.: o que está em `functions/scripts/seed.mjs`).
- Os dados dos emuladores ficam em `emulator-data/` ao encerrar com Ctrl+C.

### Atalhos de desenvolvimento

```bash
npm run dev:mark -- K7PX etapa-1     # marca uma etapa sem o painel (só emulador)
npm run dev:mark -- K7PX all         # marca todas
npm run test:load -- 2000            # cria 2.000 participantes falsos e marca etapas
```

## Testes

```bash
npm test             # unitários (código, validações, regra de apto, CSV)
npm run typecheck    # TypeScript do app e das functions
npm run test:smoke   # ponta a ponta nos emuladores: cadastro, permissões, idempotência, LGPD
```

Roteiros visuais (screenshots num viewport de celular, usando o Edge instalado):
`scripts/shots*.mjs`. Teste de recarga offline: `scripts/check-offline.mjs`.

## Deploy

Passo a passo completo em **[docs/SETUP-FIREBASE.md](docs/SETUP-FIREBASE.md)**. Resumo:

```bash
# .env.production com a config web do projeto (ver .env.example)
npx firebase use --add        # apelido: prod
npm run deploy                # regras + functions + hosting
npm run seed -- --project SEU-PROJETO
npm run qr -- https://SEU-PROJETO.web.app
```

Checklist do evento e plano B: **[docs/DIA-DO-EVENTO.md](docs/DIA-DO-EVENTO.md)**.

## Configurar etapas

Pelo **`/admin → Etapas`**, sem mexer em código: criar, renomear, reordenar, trocar a cor e
ativar/desativar. A mudança aparece na hora para participantes e founders.

- Renomear ou reordenar não afeta quem já concluiu (as etapas têm id fixo).
- **Apto = concluiu todas as etapas ativas.** Ativar uma etapa nova tira o "apto" de quem
  ainda não passou nela; desativar uma etapa deixa de exigi-la.
- Não existe apagar etapa (para não perder histórico): desative.

## Cadastrar founders

A allowlist fica na coleção `founders`, com um documento por e-mail (em minúsculas):
`{ name: "Yasmin", active: true }`.

- Pelo seed: edite `FOUNDERS` em `functions/scripts/seed.mjs` e rode
  `npm run seed -- --project SEU-PROJETO --founders`.
- Pelo console do Firebase: Firestore → `founders` → novo documento com o e-mail como ID.
- Para tirar o acesso: `active: false`.

## Decisões e garantias

- **Código pessoal:** 4 caracteres de `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (sem O/0, I/1, L),
  único (reservado em transação) e fixo.
- **Idempotência:** a marcação tem id `CÓDIGO_etapa`; marcar de novo cai no mesmo documento.
- **Segurança:** só founder da allowlist (login Google verificado) marca etapa. As regras do
  Firestore conferem autor, hora do servidor, etapa ativa e vínculo código↔participante.
  O participante só lê os próprios dados. Rate limit no cadastro e na recuperação por e-mail
  (não por IP, porque o Wi-Fi do evento é compartilhado).
- **Offline:** o founder continua marcando sem rede (fila do Firestore + lista de códigos no
  aparelho); o participante recarrega e ainda vê o código (service worker + cache local).
- **LGPD:** coleta só nome, e-mail e WhatsApp; aceite e opt-in gravados com data/hora e
  versão da política; opt-in começa desmarcado; exclusão a pedido em `/admin → LGPD`.

## Pendências `[a confirmar]`

- Lockup oficial do GDG Recife / DevFest (hoje há um espaço reservado em `src/ui/Brand.tsx`).
- Política de privacidade: contato, prazo de retenção e envio de dados do sorteado ao GDG.
- E-mails da Yasmin, da Clarice e do Carlos na allowlist.
- Peso da primeira carga: ~210 KB gzip, quase tudo SDK do Firestore. Fica em cache depois
  da primeira visita.
