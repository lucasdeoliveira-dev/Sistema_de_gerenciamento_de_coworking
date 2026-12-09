import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/modulos/auth/AuthContext';
import { listarEspacos } from '@/modulos/espacos/api';
import { EQUIPE } from '@/compartilhado/config/perfis';
import { dataHora } from '@/compartilhado/utils/formatos';
import CabecalhoPagina from '@/compartilhado/componentes/CabecalhoPagina';
import Campo from '@/compartilhado/componentes/Campo';
import CampoSelecao from '@/compartilhado/componentes/CampoSelecao';
import Botao from '@/compartilhado/componentes/Botao';
import Alerta from '@/compartilhado/componentes/Alerta';
import EstadoVazio from '@/compartilhado/componentes/EstadoVazio';
import Paginacao from '@/compartilhado/componentes/Paginacao';
import Secao from '@/compartilhado/componentes/Secao';
import { cancelarReserva, criarReserva, listarReservas } from '@/modulos/reservas/api';
import AgendaSemanal from '@/modulos/reservas/componentes/AgendaSemanal';
import ModalCodigoEntrada from '@/modulos/reservas/componentes/ModalCodigoEntrada';

const POR_PAGINA = 20;
const FORMULARIO_INICIAL = { espacoId: '', inicioEm: '', fimEm: '', finalidade: '' };
const OPCOES_STATUS = [
  { valor: '', rotulo: 'Todos os status' },
  { valor: 'PENDENTE', rotulo: 'Pendente' },
  { valor: 'APROVADA', rotulo: 'Aprovada' },
  { valor: 'REJEITADA', rotulo: 'Rejeitada' },
  { valor: 'CANCELADA', rotulo: 'Cancelada' },
];
const STATUS = {
  PENDENTE: { rotulo: 'Pendente', estilo: 'text-aviso' },
  APROVADA: { rotulo: 'Aprovada', estilo: 'text-sucesso' },
  REJEITADA: { rotulo: 'Rejeitada', estilo: 'text-erro' },
  CANCELADA: { rotulo: 'Cancelada', estilo: 'text-suave' },
};

function dataLocalParaIso(valor) {
  return new Date(valor).toISOString();
}

export default function Reservas() {
  const { usuario } = useAuth();
  const equipe = EQUIPE.includes(usuario.perfil);
  const [espacos, setEspacos] = useState([]);
  const [carregandoEspacos, setCarregandoEspacos] = useState(true);
  const [erroEspacos, setErroEspacos] = useState(null);
  const [formulario, setFormulario] = useState(FORMULARIO_INICIAL);
  const [enviando, setEnviando] = useState(false);
  const [erroFormulario, setErroFormulario] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [status, setStatus] = useState('');
  const [pagina, setPagina] = useState(1);
  const [resultado, setResultado] = useState(null);
  const [erroLista, setErroLista] = useState(null);
  const [versao, setVersao] = useState(0);
  const [cancelando, setCancelando] = useState(null);
  const [codigoAberto, setCodigoAberto] = useState(null);
  const [parametros] = useSearchParams();
  const espacoDaUrl = parametros.get('espaco');

  useEffect(() => {
    const controle = new AbortController();
    listarEspacos({ pagina: 1, porPagina: 100, ativo: 'true' }, controle.signal)
      .then((dados) => {
        setEspacos(dados.itens);
        setErroEspacos(null);
        if (espacoDaUrl && dados.itens.some((espaco) => String(espaco.id) === espacoDaUrl)) {
          setFormulario((atual) => ({ ...atual, espacoId: espacoDaUrl }));
        }
      })
      .catch((erro) => {
        if (erro.name !== 'AbortError') setErroEspacos(erro.message);
      })
      .finally(() => {
        if (!controle.signal.aborted) setCarregandoEspacos(false);
      });
    return () => controle.abort();
  }, [espacoDaUrl]);

  useEffect(() => {
    const controle = new AbortController();
    listarReservas({ pagina, porPagina: POR_PAGINA, status }, controle.signal)
      .then((dados) => {
        setResultado(dados);
        setErroLista(null);
      })
      .catch((erro) => {
        if (erro.name !== 'AbortError') setErroLista(erro.message);
      });
    return () => controle.abort();
  }, [pagina, status, versao]);

  function atualizarFormulario(evento) {
    setFormulario((atual) => ({ ...atual, [evento.target.name]: evento.target.value }));
    setErroFormulario(null);
    setAviso(null);
  }

  function escolherNaAgenda(inicioEm, fimEm) {
    setFormulario((atual) => ({ ...atual, inicioEm, fimEm }));
    setErroFormulario(null);
    setAviso(null);
  }

  async function solicitar(evento) {
    evento.preventDefault();
    setErroFormulario(null);
    setAviso(null);

    const inicio = new Date(formulario.inicioEm);
    const fim = new Date(formulario.fimEm);
    if (inicio <= new Date()) {
      setErroFormulario('O início da reserva precisa estar no futuro.');
      return;
    }
    if (fim <= inicio) {
      setErroFormulario('O término deve ser posterior ao início.');
      return;
    }

    setEnviando(true);
    try {
      await criarReserva({
        espacoId: formulario.espacoId,
        inicioEm: dataLocalParaIso(formulario.inicioEm),
        fimEm: dataLocalParaIso(formulario.fimEm),
        finalidade: formulario.finalidade,
      });
      setFormulario((atual) => ({ ...FORMULARIO_INICIAL, espacoId: atual.espacoId }));
      setAviso('Solicitação enviada. Ela ficará pendente até ser analisada pela equipe.');
      setPagina(1);
      setVersao((atual) => atual + 1);
    } catch (erro) {
      setErroFormulario(erro.message);
    } finally {
      setEnviando(false);
    }
  }

  const podeCancelar = (reserva) =>
    reserva.solicitante_id === usuario.id &&
    ['PENDENTE', 'APROVADA'].includes(reserva.status) &&
    new Date(reserva.inicio_em) > new Date() &&
    !reserva.checkin_em;

  const podeVerCodigo = (reserva) =>
    reserva.solicitante_id === usuario.id &&
    reserva.status === 'APROVADA' &&
    !reserva.checkin_em &&
    new Date(reserva.fim_em) > new Date();

  async function cancelar(reserva) {
    if (!window.confirm(`Cancelar a reserva de ${reserva.espaco_nome} em ${dataHora(reserva.inicio_em)}?`)) return;
    setCancelando(reserva.id);
    setErroLista(null);
    setAviso(null);
    try {
      await cancelarReserva(reserva.id);
      setAviso('Reserva cancelada.');
      setVersao((atual) => atual + 1);
    } catch (erro) {
      setErroLista(erro.message);
    } finally {
      setCancelando(null);
    }
  }

  function mudarStatus(evento) {
    setStatus(evento.target.value);
    setPagina(1);
  }

  const espacosSelecionaveis = espacos.map((espaco) => ({ valor: espaco.id, rotulo: espaco.nome }));

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Reservas"
        descricao={
          equipe
            ? 'Solicitações de todos os usuários e novas reservas de espaços.'
            : 'Solicite um horário e acompanhe o andamento das suas reservas.'
        }
      />

      {aviso && <Alerta tipo="sucesso">{aviso}</Alerta>}

      <Secao
        titulo="Solicitar uma reserva"
        descricao="Escolha o espaço, clique num horário livre da agenda e confira o início e o término antes de enviar."
      >
        {erroEspacos && <Alerta tipo="erro">{erroEspacos}</Alerta>}
        {!carregandoEspacos && !erroEspacos && espacos.length === 0 && (
          <EstadoVazio
            titulo="Não há espaços ativos para reservar."
            texto="Tente novamente depois que a equipe cadastrar ou reativar um espaço."
          />
        )}
        {carregandoEspacos && <p className="text-sm text-suave">Carregando espaços…</p>}
        {espacos.length > 0 && (
          <form onSubmit={solicitar} className="space-y-4">
            <CampoSelecao
              rotulo="Espaço"
              name="espacoId"
              opcoes={[{ valor: '', rotulo: 'Selecione um espaço' }, ...espacosSelecionaveis]}
              value={formulario.espacoId}
              onChange={atualizarFormulario}
              required
            />
            {formulario.espacoId && (
              <AgendaSemanal
                espacoId={formulario.espacoId}
                selecionado={{ inicio: formulario.inicioEm, fim: formulario.fimEm }}
                aoEscolher={escolherNaAgenda}
                versao={versao}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                rotulo="Início"
                name="inicioEm"
                type="datetime-local"
                value={formulario.inicioEm}
                onChange={atualizarFormulario}
                required
              />
              <Campo
                rotulo="Término"
                name="fimEm"
                type="datetime-local"
                min={formulario.inicioEm || undefined}
                value={formulario.fimEm}
                onChange={atualizarFormulario}
                required
              />
            </div>
            <Campo
              rotulo="Finalidade"
              name="finalidade"
              value={formulario.finalidade}
              onChange={atualizarFormulario}
              maxLength={500}
              minLength={3}
              required
              placeholder="Descreva brevemente o uso do espaço"
            />
            {erroFormulario && <Alerta tipo="erro">{erroFormulario}</Alerta>}
            <Botao type="submit" carregando={enviando} disabled={carregandoEspacos}>
              Enviar solicitação
            </Botao>
          </form>
        )}
      </Secao>

      <Secao titulo="Acompanhar reservas">
        <CampoSelecao
          rotulo="Filtrar por status"
          className="max-w-sm"
          opcoes={OPCOES_STATUS}
          value={status}
          onChange={mudarStatus}
        />
        {erroLista && <Alerta tipo="erro">{erroLista}</Alerta>}
        {!resultado && !erroLista && <p className="text-sm text-suave">Carregando reservas…</p>}
        {resultado && resultado.itens.length === 0 && (
          <EstadoVazio
            titulo={status ? 'Nenhuma reserva com esse status.' : 'Nenhuma reserva encontrada.'}
            texto="Quando houver solicitações, elas aparecerão aqui."
          />
        )}
        {resultado && resultado.itens.length > 0 && (
          <>
            <div className="relative overflow-x-auto rounded-xl border border-borda">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Lista de reservas</caption>
                <thead className="border-b border-borda bg-fundo text-suave">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Espaço
                    </th>
                    {equipe && (
                      <th scope="col" className="px-4 py-3 font-bold">
                        Solicitante
                      </th>
                    )}
                    <th scope="col" className="px-4 py-3 font-bold">
                      Início
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Término
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Finalidade
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {resultado.itens.map((reserva) => (
                    <tr key={reserva.id}>
                      <td className="px-4 py-3 font-bold">{reserva.espaco_nome}</td>
                      {equipe && <td className="px-4 py-3">{reserva.solicitante_nome}</td>}
                      <td className="px-4 py-3 whitespace-nowrap">{dataHora(reserva.inicio_em)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{dataHora(reserva.fim_em)}</td>
                      <td className="px-4 py-3">{reserva.finalidade}</td>
                      <td className={`px-4 py-3 font-bold ${STATUS[reserva.status]?.estilo ?? ''}`}>
                        {STATUS[reserva.status]?.rotulo ?? reserva.status}
                        {reserva.status === 'REJEITADA' && reserva.motivo_rejeicao && (
                          <span className="block font-normal text-suave">Motivo: {reserva.motivo_rejeicao}</span>
                        )}
                        {reserva.checkin_em && (
                          <span className="block font-normal text-suave">Entrada: {dataHora(reserva.checkin_em)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {podeVerCodigo(reserva) && (
                            <Botao variante="secundario" onClick={() => setCodigoAberto(reserva)}>
                              QR de entrada
                            </Botao>
                          )}
                          {podeCancelar(reserva) && (
                            <Botao
                              variante="secundario"
                              carregando={cancelando === reserva.id}
                              disabled={cancelando !== null}
                              onClick={() => cancelar(reserva)}
                            >
                              Cancelar
                            </Botao>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao pagina={pagina} porPagina={POR_PAGINA} total={resultado.total} aoMudarPagina={setPagina} />
          </>
        )}
      </Secao>

      <ModalCodigoEntrada reserva={codigoAberto} aoFechar={() => setCodigoAberto(null)} />
    </div>
  );
}
