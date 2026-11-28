import { useEffect, useState } from 'react';
import { dataHora } from '@/compartilhado/utils/formatos';
import CabecalhoPagina from '@/compartilhado/componentes/CabecalhoPagina';
import Campo, { ESTILO_ENTRADA } from '@/compartilhado/componentes/Campo';
import Botao from '@/compartilhado/componentes/Botao';
import Alerta from '@/compartilhado/componentes/Alerta';
import EstadoVazio from '@/compartilhado/componentes/EstadoVazio';
import Paginacao from '@/compartilhado/componentes/Paginacao';
import { aprovarReserva, listarReservas, rejeitarReserva } from '@/modulos/reservas/api';

const POR_PAGINA = 20;

export default function AprovacaoReservas() {
  const [pagina, setPagina] = useState(1);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [reservaEmAtualizacao, setReservaEmAtualizacao] = useState(null);
  const [reservaSelecionada, setReservaSelecionada] = useState(null);
  const [reservaEmNegacao, setReservaEmNegacao] = useState(null);
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [erroMotivo, setErroMotivo] = useState(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    const controle = new AbortController();

    listarReservas(
      { pagina, porPagina: POR_PAGINA, status: 'PENDENTE' },
      controle.signal,
    )
      .then((dados) => {
        setResultado(dados);
        setErro(null);
      })
      .catch((falha) => {
        if (falha.name !== 'AbortError') setErro(falha.message);
      });

    return () => controle.abort();
  }, [pagina, versao]);

  function alternarDetalhes(id) {
    setReservaSelecionada((atual) => (atual === id ? null : id));
    setReservaEmNegacao(null);
    setMotivoRejeicao('');
    setErroMotivo(null);
  }

  function iniciarNegacao(id) {
    setReservaEmNegacao(id);
    setMotivoRejeicao('');
    setErroMotivo(null);
  }

  function cancelarNegacao() {
    setReservaEmNegacao(null);
    setMotivoRejeicao('');
    setErroMotivo(null);
  }

  async function decidir(reserva, decisao, motivo) {
    setReservaEmAtualizacao(reserva.id);
    setErro(null);
    setAviso(null);

    try {
      if (decisao === 'APROVADA') {
        await aprovarReserva(reserva.id);
        setAviso('Reserva aprovada.');
      } else {
        await rejeitarReserva(reserva.id, motivo);
        setAviso('Reserva recusada e motivo registrado.');
      }

      setReservaSelecionada(null);
      setReservaEmNegacao(null);
      setMotivoRejeicao('');
      setVersao((atual) => atual + 1);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setReservaEmAtualizacao(null);
    }
  }

  function confirmarNegacao(evento, reserva) {
    evento.preventDefault();

    const motivo = motivoRejeicao.trim();
    if (motivo.length < 3) {
      setErroMotivo('Informe um motivo com pelo menos 3 caracteres.');
      return;
    }

    decidir(reserva, 'REJEITADA', motivo);
  }

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Aprovação e acesso"
        descricao="Selecione uma solicitação para consultar os detalhes e decidir."
      />

      {aviso && <Alerta tipo="sucesso">{aviso}</Alerta>}
      {erro && <Alerta tipo="erro">{erro}</Alerta>}
      {!resultado && !erro && (
        <p className="text-sm text-suave">Carregando solicitações…</p>
      )}

      {resultado && resultado.itens.length === 0 && (
        <EstadoVazio
          titulo="Não há solicitações pendentes."
          texto="Novas solicitações aparecerão aqui para análise."
        />
      )}

      {resultado && resultado.itens.length > 0 && (
        <>
          <ul className="space-y-3">
            {resultado.itens.map((reserva) => {
              const aberta = reservaSelecionada === reserva.id;
              const negando = reservaEmNegacao === reserva.id;
              const detalhesId = `detalhes-reserva-${reserva.id}`;

              return (
                <li
                  key={reserva.id}
                  className="overflow-hidden rounded-xl border border-borda bg-superficie"
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-fundo focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-marca"
                    aria-expanded={aberta}
                    aria-controls={detalhesId}
                    onClick={() => alternarDetalhes(reserva.id)}
                    disabled={Boolean(reservaEmAtualizacao)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-marca">
                        {reserva.espaco_nome}
                      </span>
                      <span className="mt-1 block truncate text-sm text-suave">
                        {reserva.solicitante_nome} · {dataHora(reserva.inicio_em)}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-marca">
                      {aberta ? 'Ocultar detalhes' : 'Ver detalhes'}
                    </span>
                  </button>

                  {aberta && (
                    <div id={detalhesId} className="border-t border-borda p-4">
                      <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="font-bold">Nome</dt>
                          <dd>{reserva.solicitante_nome}</dd>
                        </div>
                        <div>
                          <dt className="font-bold">Espaço</dt>
                          <dd>{reserva.espaco_nome}</dd>
                        </div>
                        <div>
                          <dt className="font-bold">Início</dt>
                          <dd>{dataHora(reserva.inicio_em)}</dd>
                        </div>
                        <div>
                          <dt className="font-bold">Término</dt>
                          <dd>{dataHora(reserva.fim_em)}</dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="font-bold">Finalidade</dt>
                          <dd>{reserva.finalidade}</dd>
                        </div>
                      </dl>

                      {negando ? (
                        <form
                          className="mt-4 space-y-4"
                          onSubmit={(evento) => confirmarNegacao(evento, reserva)}
                        >
                          <Campo
                            rotulo="Motivo da recusa"
                            erro={erroMotivo}
                          >
                            {(acessibilidade) => (
                              <textarea
                                {...acessibilidade}
                                className={ESTILO_ENTRADA}
                                rows={4}
                                minLength={3}
                                maxLength={500}
                                required
                                value={motivoRejeicao}
                                onChange={(evento) => {
                                  setMotivoRejeicao(evento.target.value);
                                  setErroMotivo(null);
                                }}
                              />
                            )}
                          </Campo>
                          <div className="flex flex-wrap gap-2">
                            <Botao
                              type="submit"
                              variante="perigo"
                              carregando={reservaEmAtualizacao === reserva.id}
                              disabled={Boolean(reservaEmAtualizacao)}
                            >
                              Confirmar recusa
                            </Botao>
                            <Botao
                              type="button"
                              variante="secundario"
                              onClick={cancelarNegacao}
                              disabled={Boolean(reservaEmAtualizacao)}
                            >
                              Cancelar
                            </Botao>
                          </div>
                        </form>
                      ) : (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Botao
                            onClick={() => decidir(reserva, 'APROVADA')}
                            carregando={reservaEmAtualizacao === reserva.id}
                            disabled={Boolean(reservaEmAtualizacao)}
                          >
                            Aprovar
                          </Botao>
                          <Botao
                            variante="perigo"
                            onClick={() => iniciarNegacao(reserva.id)}
                            disabled={Boolean(reservaEmAtualizacao)}
                          >
                            Negar
                          </Botao>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <Paginacao
            pagina={pagina}
            porPagina={POR_PAGINA}
            total={resultado.total}
            aoMudarPagina={setPagina}
          />
        </>
      )}
    </div>
  );
}
