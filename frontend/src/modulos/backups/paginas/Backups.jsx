import { useCallback, useEffect, useState } from 'react';
import { listarBackups, solicitarBackup } from '@/modulos/backups/api';
import { dataHora, tempoRelativo } from '@/compartilhado/utils/formatos';
import CabecalhoPagina from '@/compartilhado/componentes/CabecalhoPagina';
import Botao from '@/compartilhado/componentes/Botao';
import Alerta from '@/compartilhado/componentes/Alerta';
import EstadoVazio from '@/compartilhado/componentes/EstadoVazio';
import Paginacao from '@/compartilhado/componentes/Paginacao';
import Secao from '@/compartilhado/componentes/Secao';
import DestinosBackup from '@/modulos/backups/componentes/DestinosBackup';

const POR_PAGINA = 20;
const ATUALIZAR_MS = 3000;

const STATUS = {
  SOLICITADO: { rotulo: 'Na fila', estilo: 'text-aviso' },
  EM_ANDAMENTO: { rotulo: 'Em andamento', estilo: 'text-aviso' },
  CONCLUIDO: { rotulo: 'Concluído', estilo: 'text-sucesso' },
  FALHOU: { rotulo: 'Falhou', estilo: 'text-erro' },
};

function tamanho(bytes) {
  const valor = Number(bytes);
  if (!valor) return '—';
  if (valor < 1024 * 1024) return `${(valor / 1024).toFixed(0)} KB`;
  return `${(valor / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

function Indicador({ titulo, valor, detalhe }) {
  return (
    <div className="rounded-xl border border-borda bg-superficie p-5">
      <p className="text-sm text-suave">{titulo}</p>
      <p className="mt-1 text-2xl font-bold">{valor}</p>
      {detalhe && <p className="mt-1 text-sm text-suave">{detalhe}</p>}
    </div>
  );
}

export default function Backups() {
  const [pagina, setPagina] = useState(1);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [pedindo, setPedindo] = useState(false);
  const [versao, setVersao] = useState(0);
  const [configuracao, setConfiguracao] = useState(null);
  const guardarConfiguracao = useCallback((dados) => setConfiguracao(dados), []);

  useEffect(() => {
    const controle = new AbortController();
    listarBackups({ pagina, porPagina: POR_PAGINA }, controle.signal)
      .then((dados) => {
        setResultado(dados);
        setErro(null);
      })
      .catch((falha) => {
        if (falha.name !== 'AbortError') setErro(falha.message);
      });
    return () => controle.abort();
  }, [pagina, versao]);

  const emAndamento = Boolean(resultado?.resumo.em_andamento);

  useEffect(() => {
    if (!emAndamento) return undefined;
    const temporizador = setTimeout(() => setVersao((atual) => atual + 1), ATUALIZAR_MS);
    return () => clearTimeout(temporizador);
  }, [emAndamento, resultado]);

  async function pedir() {
    setPedindo(true);
    setErro(null);
    setAviso(null);
    try {
      await solicitarBackup();
      setAviso('Pedido enviado. O serviço de backup começa em alguns segundos e esta tela se atualiza sozinha.');
      setPagina(1);
      setVersao((atual) => atual + 1);
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setPedindo(false);
    }
  }

  const resumo = resultado?.resumo;

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Backups do banco"
        descricao="Cópias de segurança de todo o banco de dados, criptografadas com senha. Saem sozinhas todo dia às 02:00 ou quando você pedir."
      >
        <Botao onClick={pedir} carregando={pedindo} disabled={!resultado || emAndamento}>
          {emAndamento ? 'Backup em andamento…' : 'Fazer backup agora'}
        </Botao>
      </CabecalhoPagina>

      {aviso && <Alerta tipo="sucesso">{aviso}</Alerta>}
      {erro && <Alerta tipo="erro">{erro}</Alerta>}

      {resumo && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Indicador
            titulo="Último backup concluído"
            valor={resumo.ultimo_concluido_em ? tempoRelativo(resumo.ultimo_concluido_em) : 'Nenhum ainda'}
            detalhe={resumo.ultimo_concluido_em ? dataHora(resumo.ultimo_concluido_em) : undefined}
          />
          <Indicador
            titulo="Cópias guardadas"
            valor={`${resumo.copias_disponiveis} de ${configuracao?.copias_mantidas ?? 5}`}
            detalhe={`Ficam as ${configuracao?.copias_mantidas ?? 5} mais recentes; a mais antiga sai quando entra uma nova.`}
          />
          <Indicador
            titulo="Backup automático"
            valor={`Todo dia às ${configuracao?.horario_automatico ?? '02:00'}`}
            detalhe={
              emAndamento ? 'Fazendo um backup agora…' : `Criptografia: ${configuracao?.criptografia ?? 'ZIP AES-256'}`
            }
          />
        </div>
      )}

      <DestinosBackup aoCarregar={guardarConfiguracao} />

      <Alerta tipo="info" titulo="Como abrir um backup">
        Cada backup é um arquivo .zip protegido com AES-256. Para abrir, use o 7-Zip ou o WinRAR e digite a senha
        BACKUP_SENHA, que fica só no arquivo .env do servidor. Sem a senha ninguém lê os dados, o que protege as
        informações pessoais dos usuários (LGPD). A restauração é feita pelo terminal; o passo a passo está no README.
      </Alerta>

      <Secao titulo="Histórico">
        {!resultado && !erro && <p className="text-sm text-suave">Carregando…</p>}
        {resultado && resultado.itens.length === 0 && (
          <EstadoVazio
            titulo="Nenhum backup feito ainda."
            texto="O primeiro automático sai às 02:00, ou clique em “Fazer backup agora”."
          />
        )}
        {resultado && resultado.itens.length > 0 && (
          <>
            <div className="relative overflow-x-auto rounded-xl border border-borda">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Histórico de backups</caption>
                <thead className="border-b border-borda bg-fundo text-suave">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Pedido em
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Origem
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Concluído em
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Tamanho
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Arquivo
                    </th>
                    <th scope="col" className="px-4 py-3 font-bold">
                      Cópia adicional
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {resultado.itens.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 whitespace-nowrap">{dataHora(item.solicitado_em)}</td>
                      <td className="px-4 py-3">
                        {item.origem === 'MANUAL' ? `Manual · ${item.solicitado_por_nome ?? '—'}` : 'Automático'}
                      </td>
                      <td className={`px-4 py-3 font-bold ${STATUS[item.status]?.estilo ?? ''}`}>
                        {STATUS[item.status]?.rotulo ?? item.status}
                        {item.erro && <span className="block font-normal text-suave">{item.erro}</span>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{dataHora(item.concluido_em)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{tamanho(item.tamanho_bytes)}</td>
                      <td className="px-4 py-3">
                        {item.arquivo ? (
                          <>
                            <span className="font-mono text-xs whitespace-nowrap">{item.arquivo}</span>
                            {item.criptografia && <span className="block text-xs text-suave">{item.criptografia}</span>}
                            {!item.disponivel && (
                              <span className="block text-xs text-suave">Removido (cópia antiga)</span>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {item.copia_status === 'OK' && (
                          <span className="text-sucesso">
                            Copiado para <span className="font-mono">{item.copia_pasta}</span>
                          </span>
                        )}
                        {item.copia_status === 'FALHOU' && <span className="text-erro">{item.copia_erro}</span>}
                        {item.copia_status === 'SEM_PASTA' && <span className="text-suave">Sem pasta adicional</span>}
                        {!item.copia_status && '—'}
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
    </div>
  );
}
