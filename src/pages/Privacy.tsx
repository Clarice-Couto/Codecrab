import { onLinkClick } from '../router';
import { Byline } from '../ui/Brand';

/**
 * Texto curto de privacidade. RASCUNHO: os trechos [a confirmar] precisam
 * ser revisados pela CodeCrab antes do evento. Versão: 2026-12-04
 * (mudou o texto? atualize PRIVACY_VERSION em api/participant.ts).
 */
export function Privacy() {
  return (
    <main class="screen prose">
      <a class="pill" href="/" onClick={history.length > 1 ? (e) => (e.preventDefault(), history.back()) : onLinkClick}>
        ← voltar
      </a>
      <h1>
        Política de <b>privacidade</b>
      </h1>
      <p class="pill pill--yellow">{' Versão 05/12/2026 · OFICIAL '}</p>

      <h2>Quem cuida dos teus dados</h2>
      <p>
        A <b>CodeCrab Community</b> é a responsável pelos dados coletados no Crab Quest, a ativação da CodeCrab na DevFest
        Recife 2026.
      </p>

      <h2>O que a gente coleta</h2>
      <ul>
        <li>Nome, e-mail e WhatsApp.</li>
        <li>As etapas da trilha que você completou, com data e hora, e qual founder marcou.</li>
        <li>Data e hora do teu aceite desta política e da tua escolha sobre receber novidades.</li>
      </ul>
      <p>Não coletamos CPF, idade, endereço nem localização.</p>

      <h2>Pra quê</h2>
      <ul>
        <li>Fazer a trilha funcionar e saber quem completou todas as etapas.</li>
        <li>Fazer o sorteio do ingresso para o próximo evento do GDG e falar com quem for sorteado.</li>
        <li>
          Mandar novidades da CodeCrab, <b>só</b> se você marcou essa opção. Dá pra sair quando quiser.
        </li>
      </ul>

  <h2>Com quem compartilhamos</h2>
<p>
  A lista completa fica só com a CodeCrab.
</p>
<p>
  Se você ganhar um desafio, enviaremos seu nome e e-mail ao GDG Recife,
  só para entregar a premiação. O GDG trata esses dados conforme a
  política dele. Os dados de quem não ganhou não são enviados ao GDG.
</p>

<h2>Por quanto tempo</h2>
<ul>
  <li>
    <b>Trilha e dados de participação:</b> apagamos em até <b>30 dias</b>{" "}
    após a entrega da premiação. Se ela não for entregue até 05/01/2027,
    apagamos em até 30 dias dessa data.
  </li>
  <li>
    <b>Novidades da CodeCrab (só se você marcou):</b> mantemos seu nome e
    e-mail até você sair, pelo link do e-mail ou por codecrabcontato@gmail.com.
    Depois do pedido, removemos você da lista.
  </li>
</ul>
      <h2>Teus direitos</h2>
      <p>
        Você pode pedir para ver, corrigir ou apagar teus dados, ou parar de receber novidades, a qualquer momento, pelo
        e-mail <a href="mailto:codecrabcontato@gmail.com" >codecrabcontato@gmail.com</a>. Apagar os dados tira você do sorteio.
      </p>

      <Byline />
    </main>
  );
}
