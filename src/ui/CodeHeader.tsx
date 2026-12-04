/** Código pessoal fixo no topo: pílula escura, mono grande, letras espaçadas. */
export function CodeHeader({ code, done, total }: { code: string; done?: number; total?: number }) {
  return (
    <header class="codebar" role="banner">
      <div class="codebar__inner">
        <div class="codebar__label mono">seu código</div>
        <div class="codebar__code mono" aria-label={`Seu código: ${code.split('').join(' ')}`}>
          {code.split('').map((ch, i) => (
            <span key={i}>{ch}</span>
          ))}
        </div>
        {total ? (
          <div class="codebar__count mono" aria-label={`${done} de ${total} etapas concluídas`}>
            {'{ '}
            {done}/{total}
            {' }'}
          </div>
        ) : null}
      </div>
    </header>
  );
}
