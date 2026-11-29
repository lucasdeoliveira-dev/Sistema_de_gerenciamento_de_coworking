// Barra horizontal simples (sem biblioteca de gráfico), no estilo do sistema.
// `proporcao` é 0..1 e define o preenchimento; `rotulo` e `valor` são textos.
export default function BarraOcupacao({ rotulo, valor, proporcao, tom = 'marca' }) {
  const largura = `${Math.max(0, Math.min(proporcao || 0, 1)) * 100}%`;
  const cor = tom === 'marca' ? 'bg-marca' : 'bg-sucesso';

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate font-medium text-texto">{rotulo}</span>
        <span className="shrink-0 tabular-nums text-suave">{valor}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-fundo" aria-hidden="true">
        <div className={`h-full rounded-full ${cor} transition-[width]`} style={{ width: largura }} />
      </div>
    </div>
  );
}
