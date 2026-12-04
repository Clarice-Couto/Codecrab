# Crab Quest · checklist do dia (05/12/2026, 8h–18h)

## Véspera (04/12, até 22h)

- [ ] Deploy final no ar e teste de fumaça feito (`docs/SETUP-FIREBASE.md`, passo 8).
- [ ] Etapas conferidas no `/admin → Etapas` (nomes, ordem, todas as que valem **ativas**).
- [ ] Os 4 founders na allowlist; **cada um** entra no `/f` no próprio celular, com internet.
      Isso deixa o app e a lista de códigos salvos no aparelho.
- [ ] Cada founder faz uma marcação de teste e desfaz. Depois, apague o participante de teste
      no `/admin → LGPD`.
- [ ] Política de privacidade revisada (trechos `[a confirmar]` em `src/pages/Privacy.tsx`).
- [ ] QR Code gerado (`npm run qr -- https://URL`) e impresso: várias cópias, A5 ou maior,
      plastificado se der. Testado com iPhone **e** Android, de perto e a 1 m.
- [ ] Embaixo do QR, a URL escrita por extenso (para quem não consegue escanear).
- [ ] Celulares carregados + power banks.

## Abertura (antes das 8h)

- [ ] Cada founder abre o `/f` e escolhe o ambiente onde vai começar.
- [ ] Ponto verde **online** aparecendo.
- [ ] Alguém deixa o `/admin` aberto num notebook para acompanhar os números.

## Durante

- Peça para a pessoa **mostrar a tela** com o código em vez de ditar (B, D, P, T e V soam parecido).
- Confira o **primeiro nome** que aparece antes de tocar em Confirmar.
- Errou? Toque em **desfazer** na lista "suas últimas marcações" (fica registrado).
- Pessoa trocou de celular ou limpou o navegador: ela entra em **"Já me cadastrei"** com
  e-mail + código. Esqueceu o código: **"Buscar por e-mail"** no painel.
- Mudou de ambiente? Toque no bloco colorido do topo → **trocar**.
- **Não faça logout** durante o evento: o logout apaga a lista de códigos salva no aparelho.

## Plano B · a internet caiu

| Situação | O que fazer |
|---|---|
| Founder sem rede | Continue marcando. As marcações ficam na fila ("N na fila") e enviam sozinhas quando a rede volta. Não feche nem faça logout até a fila zerar. |
| Founder sem rede e o código não aparece | O cadastro é mais novo que a lista do aparelho. Anote **e-mail + ambiente** num papel e marque depois (Buscar por e-mail → código). |
| Participante sem rede | O código continua na tela (salvo no aparelho). A etapa atualiza quando a rede dele voltar. |
| Ninguém consegue se cadastrar | Peça para usar dados móveis (4G). Se não der, anote nome + e-mail e ajude a cadastrar depois. |
| Site fora do ar | Veja o status em <https://status.firebase.google.com>. As marcações em fila não se perdem. |

## Encerramento (18h)

- [ ] Founders param de marcar. Esperar todas as filas zerarem (sem "na fila" no painel).
- [ ] `/admin → Exportar`: baixar **CSV de aptos** e **CSV de opt-in**. Guardar em local seguro
      (são dados pessoais, não compartilhar fora da CodeCrab).
- [ ] Reduzir `minInstances` para 0 (ver `docs/SETUP-FIREBASE.md`, passo 10).
