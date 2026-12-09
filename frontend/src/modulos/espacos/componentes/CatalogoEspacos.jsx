import { Link } from 'react-router-dom';
import { NOMES_TIPO_ESPACO, resumoHorarios } from '@/modulos/espacos/tipos';

export default function CatalogoEspacos({ espacos }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Catálogo de espaços">
      {espacos.map((espaco) => (
        <li key={espaco.id} className="flex flex-col gap-3 rounded-xl border border-borda bg-superficie p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-suave">
              {NOMES_TIPO_ESPACO[espaco.tipo] ?? espaco.tipo} · até {espaco.capacidade} pessoas
            </p>
            <h2 className="text-lg font-bold">{espaco.nome}</h2>
          </div>

          {espaco.descricao && <p className="text-sm">{espaco.descricao}</p>}

          {espaco.equipamentos?.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={`Equipamentos de ${espaco.nome}`}>
              {espaco.equipamentos.map((item) => (
                <li key={item} className="rounded-full bg-marca-clara px-3 py-1 text-xs font-bold text-marca">
                  {item}
                </li>
              ))}
            </ul>
          )}

          <p className="text-sm text-suave">
            <span className="font-bold text-texto">Funcionamento: </span>
            {resumoHorarios(espaco.horarios)}
          </p>

          {espaco.termos_uso && (
            <details className="text-sm">
              <summary className="cursor-pointer font-bold text-marca">Termos de uso</summary>
              <p className="mt-2 whitespace-pre-line text-suave">{espaco.termos_uso}</p>
            </details>
          )}

          <Link
            to={`/reservas?espaco=${espaco.id}`}
            className="mt-auto inline-flex items-center justify-center rounded-lg bg-marca px-4 py-2.5 font-bold text-contraste hover:bg-marca-escura focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca"
          >
            Ver agenda e reservar
          </Link>
        </li>
      ))}
    </ul>
  );
}
