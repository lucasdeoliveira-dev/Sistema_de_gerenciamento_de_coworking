import { useEffect, useMemo, useState } from 'react';
import { agendaEspaco } from '@/modulos/espacos/api';
import { DIAS_SEMANA } from '@/modulos/espacos/tipos';
import Alerta from '@/compartilhado/componentes/Alerta';
import Botao from '@/compartilhado/componentes/Botao';

const PASSO = 30;
const MINUTO = 60_000;
const DIA = 86_400_000;

const ESTADOS = {
  livre: { rotulo: 'Livre', estilo: 'bg-superficie hover:bg-marca-clara cursor-pointer' },
  selecionado: { rotulo: 'Sua escolha', estilo: 'bg-marca text-contraste' },
  ocupado: { rotulo: 'Ocupado', estilo: 'bg-erro-fundo text-erro' },
  intervalo: { rotulo: 'Intervalo de limpeza', estilo: 'bg-aviso-fundo text-aviso' },
  pendente: { rotulo: 'Seu pedido (pendente)', estilo: 'bg-aviso-fundo text-aviso font-bold' },
  minha: { rotulo: 'Sua reserva aprovada', estilo: 'bg-sucesso-fundo text-sucesso font-bold' },
  fechado: {
    rotulo: 'Fechado ou já passou',
    estilo: 'bg-[repeating-linear-gradient(135deg,var(--color-fundo)_0_6px,var(--color-borda)_6px_7px)] text-suave',
  },
};

const somarDias = (data, dias) => new Date(Date.parse(`${data}T12:00:00Z`) + dias * DIA).toISOString().slice(0, 10);
const instante = (data, minutos) => Date.parse(`${data}T00:00:00-03:00`) + minutos * MINUTO;
const paraMinutos = (hora) => {
  const [h, m] = String(hora).split(':').map(Number);
  return h * 60 + m;
};
const paraHora = (minutos) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
const diaMes = (data) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

function montarFaixas(horarios) {
  return horarios.map((faixa) => {
    const fimReal = paraMinutos(faixa.hora_fim);
    return {
      dia: faixa.dia_semana,
      inicio: paraMinutos(faixa.hora_inicio),
      fim: fimReal >= 1439 ? 1440 : fimReal,
      fimReal,
    };
  });
}

function classificar({ data, dia, minuto, faixas, ocupados, intervalo, agora }) {
  const comeco = instante(data, minuto);
  const termino = comeco + PASSO * MINUTO;
  const faixa = faixas.find((f) => f.dia === dia && f.inicio <= minuto && minuto + PASSO <= f.fim);
  if (!faixa || comeco < agora) return { estado: 'fechado' };

  const sobrepoe = (inicio, fim) => inicio < termino && fim > comeco;
  for (const item of ocupados) {
    if (!sobrepoe(item.inicio, item.fim)) continue;
    if (item.minha) return { estado: item.status === 'PENDENTE' ? 'pendente' : 'minha' };
    return { estado: 'ocupado' };
  }
  const folga = intervalo * MINUTO;
  if (ocupados.some((item) => item.status === 'APROVADA' && sobrepoe(item.inicio - folga, item.fim + folga))) {
    return { estado: 'intervalo' };
  }
  return { estado: 'livre', faixa };
}

export default function AgendaSemanal({ espacoId, selecionado, aoEscolher, versao = 0 }) {
  const [semana, setSemana] = useState(null);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    setSemana(null);
  }, [espacoId]);

  useEffect(() => {
    const controle = new AbortController();
    setCarregando(true);
    agendaEspaco(espacoId, semana ?? undefined, controle.signal)
      .then((resposta) => {
        setDados(resposta);
        setErro(null);
      })
      .catch((falha) => {
        if (falha.name !== 'AbortError') setErro(falha.message);
      })
      .finally(() => {
        if (!controle.signal.aborted) setCarregando(false);
      });
    return () => controle.abort();
  }, [espacoId, semana, versao]);

  const grade = useMemo(() => {
    if (!dados || dados.espaco.horarios.length === 0) return null;
    const faixas = montarFaixas(dados.espaco.horarios);
    const primeira = Math.floor(Math.min(...faixas.map((f) => f.inicio)) / PASSO) * PASSO;
    const ultima = Math.ceil(Math.max(...faixas.map((f) => f.fim)) / PASSO) * PASSO;
    const ocupados = dados.ocupados.map((item) => ({
      ...item,
      inicio: Date.parse(item.inicio_em),
      fim: Date.parse(item.fim_em),
    }));
    const agora = Date.now();
    const dias = DIAS_SEMANA.map((dia, i) => ({ ...dia, data: somarDias(dados.inicio, i) }));
    const linhas = [];
    for (let minuto = primeira; minuto < ultima; minuto += PASSO) {
      linhas.push({
        minuto,
        celulas: dias.map((dia) => ({
          dia,
          ...classificar({
            data: dia.data,
            dia: dia.valor,
            minuto,
            faixas,
            ocupados,
            intervalo: dados.intervaloMinutos,
            agora,
          }),
        })),
      });
    }
    return { dias, linhas };
  }, [dados]);

  const escolhaInicio = selecionado?.inicio ? Date.parse(`${selecionado.inicio}:00-03:00`) : null;
  const escolhaFim = selecionado?.fim ? Date.parse(`${selecionado.fim}:00-03:00`) : null;
  const estaSelecionado = (data, minuto) => {
    if (!escolhaInicio || !escolhaFim || escolhaFim <= escolhaInicio) return false;
    const comeco = instante(data, minuto);
    return comeco < escolhaFim && comeco + PASSO * MINUTO > escolhaInicio;
  };

  function escolher(linhaIndice, celula) {
    let fim = grade.linhas[linhaIndice].minuto + PASSO;
    const coluna = grade.dias.findIndex((d) => d.data === celula.dia.data);
    for (let i = linhaIndice + 1; i < grade.linhas.length && fim - grade.linhas[linhaIndice].minuto < 60; i++) {
      if (grade.linhas[i].celulas[coluna].estado !== 'livre') break;
      fim += PASSO;
    }
    const inicio = grade.linhas[linhaIndice].minuto;
    const termino = Math.min(fim, celula.faixa.fimReal);
    aoEscolher(`${celula.dia.data}T${paraHora(inicio)}`, `${celula.dia.data}T${paraHora(termino)}`);
  }

  const titulo = dados
    ? `${diaMes(dados.inicio)} a ${diaMes(dados.fim)}/${dados.fim.slice(0, 4)}`
    : 'Carregando a semana…';

  return (
    <div className="space-y-3" aria-busy={carregando || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold" aria-live="polite">
          Agenda de {dados?.espaco.nome ?? '…'} · {titulo}
        </p>
        <div className="flex flex-wrap gap-2">
          <Botao
            variante="secundario"
            disabled={!dados || carregando}
            onClick={() => setSemana(somarDias(dados.inicio, -7))}
          >
            ← Anterior
          </Botao>
          <Botao variante="secundario" disabled={!dados || carregando} onClick={() => setSemana(null)}>
            Esta semana
          </Botao>
          <Botao
            variante="secundario"
            disabled={!dados || carregando}
            onClick={() => setSemana(somarDias(dados.inicio, 7))}
          >
            Próxima →
          </Botao>
        </div>
      </div>

      {erro && <Alerta tipo="erro">{erro}</Alerta>}
      {dados && !grade && <Alerta tipo="aviso">Este espaço ainda não tem horário de funcionamento cadastrado.</Alerta>}

      {grade && (
        <>
          <div className="relative max-h-[28rem] overflow-auto rounded-xl border border-borda">
            <table className="w-full min-w-[42rem] table-fixed border-collapse text-center text-xs">
              <caption className="sr-only">
                Horários da semana. Clique num horário livre para preencher o formulário.
              </caption>
              <thead className="sticky top-0 z-10 bg-fundo">
                <tr>
                  <th scope="col" className="w-16 border-b border-borda px-2 py-2 text-suave">
                    Hora
                  </th>
                  {grade.dias.map((dia) => (
                    <th key={dia.data} scope="col" className="border-b border-l border-borda px-1 py-2">
                      <span className="block font-bold">{dia.sigla}</span>
                      <span className="block font-normal text-suave">{diaMes(dia.data)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grade.linhas.map((linha, indice) => (
                  <tr key={linha.minuto}>
                    <th
                      scope="row"
                      className="border-t border-borda px-2 py-0 font-normal whitespace-nowrap text-suave"
                    >
                      {paraHora(linha.minuto)}
                    </th>
                    {linha.celulas.map((celula) => {
                      const estado =
                        celula.estado === 'livre' && estaSelecionado(celula.dia.data, linha.minuto)
                          ? 'selecionado'
                          : celula.estado;
                      const descricao = `${celula.dia.rotulo} ${diaMes(celula.dia.data)} às ${paraHora(linha.minuto)}: ${ESTADOS[estado].rotulo}`;
                      return (
                        <td key={celula.dia.data} className="h-7 border-t border-l border-borda p-0">
                          {celula.estado === 'livre' ? (
                            <button
                              type="button"
                              title={descricao}
                              aria-label={descricao}
                              aria-pressed={estado === 'selecionado'}
                              onClick={() => escolher(indice, celula)}
                              className={`block h-7 w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca ${ESTADOS[estado].estilo}`}
                            />
                          ) : (
                            <span
                              title={descricao}
                              className={`flex h-7 items-center justify-center ${ESTADOS[estado].estilo}`}
                            >
                              <span className="sr-only">{descricao}</span>
                              {estado === 'ocupado' && <span aria-hidden="true">●</span>}
                              {estado === 'pendente' && <span aria-hidden="true">?</span>}
                              {estado === 'minha' && <span aria-hidden="true">✓</span>}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs" aria-label="Legenda da agenda">
            {Object.entries(ESTADOS).map(([chave, item]) => (
              <li key={chave} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`inline-block h-4 w-6 rounded border border-borda ${item.estilo}`}
                />
                {item.rotulo}
              </li>
            ))}
          </ul>
          <p className="text-xs text-suave">
            Os horários são de Brasília. Entre duas reservas fica um intervalo de {dados.intervaloMinutos} minutos para
            limpeza e organização. Reservas de outras pessoas aparecem só como “ocupado”.
          </p>
        </>
      )}
    </div>
  );
}
