# Crab Quest · Deploy na Vercel + Postgres (100% Gratuito)

Esta branch (`vercel-postgres`) substitui o Firebase por **Vercel Serverless Functions (`/api`) + PostgreSQL gratuito (Neon ou Supabase)**, sem cartão, sem limite de 50 mil leituras/dia e sem bloqueio por IP no Wi-Fi do evento.

---

## Como fazer o deploy na Vercel (3 minutos)

1. **Importe o repositório na Vercel:**
   - Acesse <https://vercel.com/new>, selecione `codecrab-community/codecrab-devfest2026` e escolha a branch **`vercel-postgres`**.
   - Framework Preset: **Vite** (já detecta automaticamente `npm run build` e pasta `dist`).
   - Faça o primeiro deploy (ou adicione as variáveis antes — veja abaixo).

2. **Crie o Postgres gratuito (2 cliques dentro da Vercel):**
   - No painel do seu projeto na Vercel → aba **Storage** → **Create Database** → escolha **Neon Serverless Postgres** (plano Free, sem cartão).
   - Conecte ao projeto: a Vercel injeta `DATABASE_URL` / `POSTGRES_URL` automaticamente.
   *(Se preferir usar Supabase, basta colar a Connection String do Postgres na variável `DATABASE_URL`.)*

3. **Senha dos founders (já funciona direto):**
   - O painel `/f` e `/admin` já aceita a senha padrão **`codecrab2026`** (e se quiser trocar depois, basta criar a variável `FOUNDER_PASS` em **Settings → Environment Variables** na Vercel).
   - Se acabou de conectar o Neon, faça um **Redeploy** (aba *Deployments → ... → Redeploy*) para ativar `DATABASE_URL`.

4. **Envio automático do código por e-mail (opcional):**
   - Ao cadastrar, se houver um provedor configurado nas Environment Variables da Vercel, o sistema envia o código de 4 caracteres para o e-mail do participante automaticamente (sem nunca travar o cadastro se falhar).
   - Opções aceitas (escolha **apenas uma**):
     - **Gmail (mais rápido):** `SMTP_USER` = seu Gmail (`claricecouto2007@gmail.com`) e `SMTP_PASS` = uma *Senha de App* do Google (16 dígitos).
     - **Brevo (300/dia grátis):** `BREVO_API_KEY` + `MAIL_FROM`.
     - **Resend (100/dia grátis):** `RESEND_API_KEY` + `MAIL_FROM`.

4. **Pronto! As tabelas são criadas sozinhas:**
   - Na primeira vez que alguém abrir o site, o servidor cria automaticamente as tabelas `config_stages`, `participants`, `marks` e `audit_logs` e insere as **7 etapas padrão**.

---

## Como usar no evento

- **Participantes (`/`):** escaneiam o QR Code, fazem o cadastro e acompanham as etapas (atualiza automaticamente a cada ~5 s e mantém o código salvo no aparelho mesmo offline).
- **Recuperação (`/entrar`):** e-mail + código de 4 caracteres em outro celular.
- **Founders (`/f`):** entrem com nome (ex.: `Clarice`) + a senha `FOUNDER_PASS`. Funciona em qualquer navegador (sem popup do Google) e tem fila offline caso a rede oscile.
- **Admin (`/admin`):** números ao vivo, edição de etapas, exclusão LGPD e exportação de CSVs.

---

## Como resgatar os dados depois do evento

1. **Pelo próprio app (`/admin → Exportar`):**
   - **Lista de aptos** (`crab-quest-aptos-...csv`) → para o sorteio.
   - **Quem quer novidades** (`crab-quest-optin-...csv`) → contatos com opt-in.
   - **Backup completo** (`crab-quest-todos-...csv`) → todos os inscritos, progresso e datas.
2. **Direto no banco Postgres (Neon / Supabase):**
   - Abra o painel do Neon (*Storage → Open in Neon*) → **Tables** ou **SQL Editor** e rode:
     ```sql
     SELECT name, email, phone, code, opt_in, created_at FROM participants ORDER BY created_at;
     ```
   - Você também pode baixar como CSV/JSON direto pelo painel do Neon quando quiser.
