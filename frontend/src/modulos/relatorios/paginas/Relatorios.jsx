import { useEffect, useRef, useState } from 'react';
import { obterOcupacao } from '@/modulos/relatorios/api';
import { ApiError } from '@/compartilhado/api/cliente';
import { NOMES_TIPO_ESPACO } from '@/modulos/espacos/tipos';
import { NOMES_TIPO_PESSOA } from '@/compartilhado/config/tiposPessoa';
import CabecalhoPagina from '@/compartilhado/componentes/CabecalhoPagina';
import Secao from '@/compartilhado/componentes/Secao';
import Campo from '@/compartilhado/componentes/Campo';
import Botao from '@/compartilhado/componentes/Botao';
import Alerta from '@/compartilhado/componentes/Alerta';
import EstadoVazio from '@/compartilhado/componentes/EstadoVazio';
import BarraOcupacao from '@/modulos/relatorios/componentes/BarraOcupacao';

const NOMES_STATUS = { PENDENTE: 'Pendentes', APROVADA: 'Aprovadas', REJEITADA: 'Recusadas', CANCELADA: 'Canceladas' };

const fmtNum = (n) => (n ?? 0).toLocaleString('pt-BR');
const fmtHoras = (h) => `${(h ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
const fmtPct = (p) => (p == null ? '—' : `${p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`);

function Cartao({ rotulo, valor, detalhe }) {
  return (
    <div className="rounded-lg border border-borda bg-fundo p-4">
      <p className="text-sm text-suave">{rotulo}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-suave">{detalhe}</p>}
    </div>
  );
}

export default function Relatorios() {
  const [filtros, setFiltros] = useState({ inicio: '', fim: '' });
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const sincronizou = useRef(false);

  useEffect(() => {
    const controlador = new AbortController();
    setCarregando(true);
    setErro(null);

    obterOcupacao(filtros, controlador.signal)
      .then((resposta) => {
        setDados(resposta);
        // Na primeira carga, mostra nos campos o período padrão que a API usou.
        if (!sincronizou.current) {
          setFiltros(resposta.periodo);
          sincronizou.current = true;
        }
      })
      .catch((falha) => {
        if (falha.name === 'AbortError') return;
        setErro(falha instanceof ApiError ? falha.message : 'Não foi possível carregar os relatórios.');
      })
      .finally(() => setCarregando(false));

    return () => controlador.abort();
  }, [filtros]);

  function aplicar(evento) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    setFiltros({ inicio: form.get('inicio') || '', fim: form.get('fim') || '' });
  }

  const picoMax = Math.max(1, ...(dados?.horariosPico ?? []).map((h) => h.horas));
  const totalPerfil = Math.max(1, ...(dados ? [dados.perfilSolicitantes.porTipo.reduce((s, t) => s + t.reservas, 0)] : [1]));

  return (
    <div className="space-y-8">
      <CabecalhoPagina
        titulo="Relatórios e ocupação"
        descricao="Taxa de ocupação dos espaços, horas de uso, horários de pico e perfil de quem solicita."
      />

      <form onSubmit={aplicar} className="flex flex-wrap items-end gap-4 rounded-xl border border-borda bg-superficie p-4">
        <Campo rotulo="De" type="date" name="inicio" defaultValue={filtros.inicio} className="min-w-40" key={`i-${filtros.inicio}`} />
        <Campo rotulo="Até" type="date" name="fim" defaultValue={filtros.fim} className="min-w-40" key={`f-${filtros.fim}`} />
        <Botao type="submit" carregando={carregando} textoCarregando="Carregando…">
          Aplicar
        </Botao>
      </form>

      {erro && <Alerta tipo="erro">{erro}</Alerta>}

      {!dados && carregando && <EstadoVazio titulo="Carregando relatórios…" />}

      {dados && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Cartao rotulo="Reservas no período" valor={fmtNum(dados.resumo.totalReservas)} />
            <Cartao rotulo="Reservas aprovadas" valor={fmtNum(dados.resumo.reservasAprovadas)} />
            <Cartao rotulo="Horas de uso" valor={fmtHoras(dados.resumo.horasUso)} detalhe="Somente reservas aprovadas" />
            <Cartao rotulo="Ocupação média" valor={fmtPct(dados.resumo.taxaOcupacao)} detalhe="Horas usadas ÷ disponíveis" />
          </section>

          <Secao titulo="Reservas por status">
            <div className="grid gap-4 sm:grid-cols-4">
              {dados.porStatus.map((s) => (
                <div key={s.status} className="rounded-lg border border-borda bg-fundo p-4">
                  <p className="text-sm text-suave">{NOMES_STATUS[s.status] ?? s.status}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">{fmtNum(s.total)}</p>
                </div>
              ))}
            </div>
          </Secao>

          <Secao
            titulo="Ocupação por espaço"
            descricao="Percentual das horas de funcionamento que foram efetivamente reservadas no período."
          >
            {dados.ocupacaoPorEspaco.length === 0 ? (
              <EstadoVazio titulo="Nenhum espaço cadastrado" />
            ) : (
              <div className="space-y-4">
                {dados.ocupacaoPorEspaco.map((e) => (
                  <BarraOcupacao
                    key={e.espacoId}
                    rotulo={`${e.nome} · ${NOMES_TIPO_ESPACO[e.tipo] ?? e.tipo}`}
                    valor={`${fmtPct(e.taxaOcupacao)} · ${fmtHoras(e.horasUso)}`}
                    proporcao={(e.taxaOcupacao ?? 0) / 100}
                  />
                ))}
              </div>
            )}
          </Secao>

          <Secao titulo="Horários de pico" descricao="Horas de uso (reservas aprovadas) distribuídas por hora do dia.">
            <div className="flex h-40 items-end gap-0.5">
              {dados.horariosPico.map((h) => (
                <div key={h.hora} className="flex h-full flex-1 flex-col items-center justify-end" title={`${h.hora}h — ${fmtNum(h.horas)}`}>
                  <div
                    className="w-full rounded-t bg-marca"
                    style={{ height: `${Math.max((h.horas / picoMax) * 100, h.horas > 0 ? 2 : 0)}%` }}
                    aria-hidden="true"
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-suave">
              <span>0h</span>
              <span>6h</span>
              <span>12h</span>
              <span>18h</span>
              <span>23h</span>
            </div>
          </Secao>

          <Secao titulo="Perfil dos solicitantes" descricao="Divisão entre pessoa física e jurídica e quem mais reservou.">
            <div className="space-y-4">
              {dados.perfilSolicitantes.porTipo.map((t) => (
                <BarraOcupacao
                  key={t.tipo}
                  rotulo={NOMES_TIPO_PESSOA[t.tipo] ?? t.tipo}
                  valor={`${fmtNum(t.reservas)} reserva(s) · ${fmtHoras(t.horas)}`}
                  proporcao={t.reservas / totalPerfil}
                  tom="sucesso"
                />
              ))}
            </div>

            {dados.perfilSolicitantes.top.length > 0 && (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-borda text-suave">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Solicitante</th>
                      <th className="py-2 pr-4 font-medium">Tipo</th>
                      <th className="py-2 pr-4 text-right font-medium">Reservas</th>
                      <th className="py-2 text-right font-medium">Horas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.perfilSolicitantes.top.map((s) => (
                      <tr key={s.usuarioId} className="border-b border-borda/60 last:border-0">
                        <td className="py-2 pr-4">
                          <span className="font-medium text-texto">{s.empresa?.razaoSocial ?? s.nome}</span>
                          {s.empresa && <span className="block text-xs text-suave">Resp.: {s.nome}</span>}
                        </td>
                        <td className="py-2 pr-4 text-suave">{NOMES_TIPO_PESSOA[s.tipo] ?? s.tipo}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{fmtNum(s.reservas)}</td>
                        <td className="py-2 text-right tabular-nums">{fmtHoras(s.horas)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Secao>
        </>
      )}
    </div>
  );
}
