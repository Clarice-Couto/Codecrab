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
      <p class="pill pill--yellow">{'{ versão 04/12/2026 · rascunho }'}</p>

      <h2>Quem cuida dos teus dados</h2>
      <p>
        A <b>CodeCrab Community</b> é a responsável pelos dados coletados no Crab Quest, a ativação da CodeCrab na DevFest
        Recife 2026. [a confirmar: razão social/CNPJ, se houver]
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
        Ninguém de fora da CodeCrab acessa a lista. Os dados ficam guardados na infraestrutura Vercel e PostgreSQL (Neon).
        [a confirmar: se os dados de quem for sorteado serão enviados ao GDG Recife para emitir o ingresso]
      </p>

      <h2>Por quanto tempo</h2>
      <p>[a confirmar: prazo de guarda dos dados após o sorteio]</p>

      <h2>Teus direitos</h2>
      <p>
        Você pode pedir para ver, corrigir ou apagar teus dados, ou parar de receber novidades, a qualquer momento, pelo
        e-mail [a confirmar: e-mail de contato da CodeCrab]. Apagar os dados tira você do sorteio.
      </p>

      <Byline />
    </main>
  );
}
