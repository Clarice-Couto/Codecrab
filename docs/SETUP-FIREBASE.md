# Colocar o Crab Quest no ar (Firebase)

Passo a passo para quem vai criar o projeto na nuvem e fazer o deploy. Leva uns 30–40 min.
Até aqui, tudo roda só nos emuladores locais (projeto `demo-crab-quest`).

> **Prazo:** o evento é em 05/12/2026, das 8h às 18h. O deploy final precisa estar no ar
> e testado na véspera (até ~22h de 04/12), para os founders fazerem o login de teste.

## 0. Pré-requisitos

- Node.js 22 ou mais novo e `npm install` rodado na raiz do repositório.
- Uma conta Google que vai ser **dona** do projeto (de preferência da CodeCrab, não pessoal).
- Um cartão para o plano **Blaze**. Com 2.000 participantes o custo esperado é de centavos,
  mas o Blaze é obrigatório para Cloud Functions.

## 1. Criar o projeto

1. Acesse <https://console.firebase.google.com> → **Adicionar projeto**.
   Sugestão de nome: `crab-quest-devfest` (o ID vira parte da URL: `crab-quest-devfest.web.app`).
2. Google Analytics: pode desativar.
3. **Fazer upgrade para o Blaze**: engrenagem → *Uso e faturamento* → *Detalhes e configurações*.
4. **Alerta de orçamento**: no Google Cloud Console → *Faturamento* → *Orçamentos e alertas* →
   criar orçamento de **US$ 5** com alertas em 50%, 90% e 100%.

## 2. Firestore

*Build → Firestore Database → Criar banco de dados*

- Modo: **produção** (as regras do repositório substituem as padrão no deploy).
- Local: **`southamerica-east1` (São Paulo)**. ⚠️ Não dá para mudar depois.

## 3. Authentication

*Build → Authentication → Começar → Método de login*

- Ativar **Anônimo** (sessão do participante).
- Ativar **Google** (login dos founders). Escolha o e-mail de suporte do projeto.
- Em *Configurações → Domínios autorizados*: `PROJETO.web.app` e `PROJETO.firebaseapp.com`
  já vêm. Se usar domínio próprio, adicione aqui.

## 4. App web e variáveis

*Configurações do projeto (engrenagem) → Seus apps → `</>` Web* → registre o app
(nome: `crab-quest`; **não** precisa marcar Hosting aqui).

Copie os valores do `firebaseConfig` mostrado e crie na raiz o arquivo **`.env.production`**
(ele não vai para o git):

```env
VITE_FIREBASE_PROJECT_ID=crab-quest-devfest
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=crab-quest-devfest.firebaseapp.com
VITE_FIREBASE_APP_ID=1:...:web:...
VITE_USE_EMULATORS=false
```

> A `apiKey` do Firebase web não é segredo (identifica o projeto; quem protege os dados são
> as regras do Firestore e as validações nas functions).

## 5. Ligar o repositório ao projeto

```bash
npx firebase login
npx firebase use --add      # escolha o projeto e dê o apelido: prod
```

Isso adiciona `"prod": "crab-quest-devfest"` no `.firebaserc`. O `default` continua sendo o
`demo-crab-quest` dos emuladores, então ninguém faz deploy sem querer.

## 6. Deploy

```bash
npm run deploy
```

Publica, nesta ordem: regras e índices do Firestore, as Cloud Functions (`register`,
`recover`, `onMarkWritten`, `deleteParticipant`, em `southamerica-east1`) e o Hosting
(o build do Vite roda sozinho antes).

- Na primeira vez, o CLI pode pedir para ativar APIs (Cloud Functions, Cloud Build,
  Artifact Registry, Eventarc). Aceite e rode de novo se falhar.
- Se o deploy de functions reclamar de permissão do Eventarc na primeira vez, espere
  2–3 minutos e rode `npm run deploy` de novo (é a propagação das permissões do Google).

## 7. Etapas e founders (seed)

O seed cria as 7 etapas iniciais e a allowlist de founders. Ele precisa de uma credencial
local do Google Cloud:

```bash
gcloud auth application-default login
npm run seed -- --project crab-quest-devfest
```

**Founders:** edite a lista `FOUNDERS` em `functions/scripts/seed.mjs` com os 4 e-mails
(minúsculas) e rode com `--founders` para gravar de novo:

```bash
npm run seed -- --project crab-quest-devfest --founders
```

Sem `gcloud`? Dá para fazer pelo console: *Firestore → Iniciar coleção* `founders` →
ID do documento = e-mail em minúsculas → campos `name` (string) e `active` (boolean `true`).

## 8. Teste de fumaça na nuvem (10 min)

1. Celular A, 4G: abra `https://PROJETO.web.app`, cadastre-se com um e-mail de teste.
2. Celular B: abra `/f`, entre com Google (e-mail de founder), escolha um ambiente,
   digite o código do celular A → aparece o primeiro nome → **Confirmar**.
3. No celular A, a etapa vira ✓ em ~1–2 s, com a comemoração.
4. No celular B, toque em **desfazer** e confirme; no A a etapa volta a pendente.
5. No notebook, abra `/admin` → os números aparecem; aba **LGPD** → apague o e-mail de teste.

Se tudo isso passar, está pronto. Gere o QR: `npm run qr -- https://PROJETO.web.app`.

## 9. Preview antes de publicar (opcional)

```bash
npm run deploy:preview
```

Gera uma URL temporária (7 dias) só do Hosting, usando as mesmas functions e banco do `prod`.
Para o login Google funcionar nela, adicione o domínio do preview em *Domínios autorizados*.

## 10. Depois do evento

- Em `functions/src/participants.ts`, troque `minInstances: 1` por `0` e rode
  `npx firebase deploy --only functions -P prod` (para de cobrar a instância ligada).
- Exporte os CSVs no `/admin` e guarde em lugar seguro.
- Defina o prazo de retenção dos dados e atualize a política de privacidade
  (`src/pages/Privacy.tsx`).

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "Esse e-mail não está na lista de founders" | Falta `founders/{email}` com `active: true` (e-mail em minúsculas). |
| Login Google abre e fecha sem entrar | Domínio não está em *Domínios autorizados*. |
| Cadastro dá "internal" | Functions não publicadas ou região diferente de `southamerica-east1`. |
| Founder vê "Código não encontrado" para um cadastro novo | O aparelho está offline; espere a rede voltar. |
| Painel marca mas o participante não atualiza | Participante sem internet; atualiza sozinho quando a rede voltar. |
