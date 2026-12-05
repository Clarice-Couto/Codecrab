import { onLinkClick } from '../router';

/** Selo "by CodeCrab" para rodapés (logo com fundo próprio: ok em fundo claro). */
export function Byline() {
  return (
    <footer class="byline-wrap">
      <div class="byline">
        <span>&lt;/&gt; conduzido por</span>
        <img src="/brand/codecrab-icon-64.png" alt="" width="22" height="28" />
        <strong>CodeCrab</strong>
      </div>
      <nav class="byline__links mono" aria-label="Acesso da equipe">
        <a href="/f" onClick={onLinkClick}>
          acesso founders
        </a>
        <span aria-hidden="true">·</span>
        <a href="/admin" onClick={onLinkClick}>
          admin
        </a>
      </nav>
    </footer>
  );
}

/**
 * Espaço do lockup oficial do GDG Recife / DevFest.
 * Trocar pelo arquivo fornecido pela organização (não redesenhar o símbolo).
 */
export function LockupSlot() {
  return (
    <div class="lockup-slot" aria-label="DevFest Recife 2026">
      {/* [a confirmar] lockup oficial GDG Recife / DevFest Recife 2026 */}
      <span class="pill pill--dark">DevFest Recife 2026</span>
    </div>
  );
}
