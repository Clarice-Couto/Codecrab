/** Selo "by CodeCrab" para rodapés (logo com fundo próprio: ok em fundo claro). */
export function Byline() {
  return (
    <footer class="byline">
      <span>&lt;/&gt; conduzido por</span>
      <img src="/brand/codecrab-icon-64.png" alt="" width="22" height="28" />
      <strong>CodeCrab</strong>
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
