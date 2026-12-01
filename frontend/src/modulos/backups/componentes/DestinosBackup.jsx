import { useEffect, useRef, useState } from 'react';
import { buscarConfiguracaoBackup, salvarPastaAdicional } from '@/modulos/backups/api';
import { errosPorCampo } from '@/compartilhado/api/cliente';
import { dataHora } from '@/compartilhado/utils/formatos';
import Alerta from '@/compartilhado/componentes/Alerta';
import Botao from '@/compartilhado/componentes/Botao';
import Campo from '@/compartilhado/componentes/Campo';
import Secao from '@/compartilhado/componentes/Secao';

const VERIFICAR_MS = 1500;

const SITUACAO = {
  VERIFICANDO: { tipo: 'info', titulo: 'Verificando a pasta…' },
  OK: { tipo: 'sucesso', titulo: 'Pasta encontrada' },
  NAO_EXISTE: { tipo: 'erro', titulo: 'Pasta não encontrada' },
  SEM_PERMISSAO: { tipo: 'erro', titulo: 'Sem permissão na pasta' },
};

export default function DestinosBackup({ aoCarregar }) {
  const [configuracao, setConfiguracao] = useState(null);
  const [pasta, setPasta] = useState('');
  const [erroCampo, setErroCampo] = useState(null);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [versao, setVersao] = useState(0);
  const primeiraCarga = useRef(true);

  useEffect(() => {
    const controle = new AbortController();
    buscarConfiguracaoBackup(controle.signal)
      .then((dados) => {
        setConfiguracao(dados);
        setErro(null);
        aoCarregar?.(dados);
        if (primeiraCarga.current) {
          primeiraCarga.current = false;
          setPasta(dados.pasta_adicional ?? '');
        }
      })
      .catch((falha) => {
        if (falha.name !== 'AbortError') setErro(falha.message);
      });
    return () => controle.abort();
  }, [versao, aoCarregar]);

  useEffect(() => {
    if (configuracao?.verificacao !== 'VERIFICANDO') return undefined;
    const temporizador = setTimeout(() => setVersao((atual) => atual + 1), VERIFICAR_MS);
    return () => clearTimeout(temporizador);
  }, [configuracao]);

  async function salvar(valor) {
    setSalvando(true);
    setErro(null);
    setErroCampo(null);
    try {
      const dados = await salvarPastaAdicional(valor);
      setConfiguracao(dados);
      setPasta(dados.pasta_adicional ?? '');
      aoCarregar?.(dados);
    } catch (falha) {
      const campos = errosPorCampo(falha);
      if (campos.pastaAdicional) setErroCampo(campos.pastaAdicional);
      else setErro(falha.message);
    } finally {
      setSalvando(false);
    }
  }

  function enviar(evento) {
    evento.preventDefault();
    salvar(pasta);
  }

  const situacao = configuracao?.pasta_adicional ? SITUACAO[configuracao.verificacao] : null;

  return (
    <Secao
      titulo="Onde os backups são salvos"
      descricao="Todo backup vai para a pasta principal. Se você informar uma pasta adicional, ele também é copiado para lá."
    >
      {erro && <Alerta tipo="erro">{erro}</Alerta>}
      {!configuracao && !erro && <p className="text-sm text-suave">Carregando…</p>}
      {configuracao && (
        <div className="grid gap-4 md:grid-cols-2">
          <Campo
            rotulo="Pasta principal"
            value={configuracao.pasta_principal}
            readOnly
            dica="Fixa. Se a pasta não existir, o serviço de backup cria sozinho."
            className="[&_input]:bg-fundo [&_input]:font-mono"
          />

          <form onSubmit={enviar} className="space-y-3">
            <Campo
              rotulo="Pasta adicional"
              opcional
              name="pastaAdicional"
              value={pasta}
              onChange={(evento) => {
                setPasta(evento.target.value);
                setErroCampo(null);
              }}
              placeholder="C:\Backups\SGEC"
              maxLength={240}
              autoComplete="off"
              spellCheck={false}
              erro={erroCampo}
              dica="Caminho completo de uma pasta que já existe no disco C: do servidor."
              className="[&_input]:font-mono"
            />
            <div className="flex flex-wrap gap-2">
              <Botao type="submit" carregando={salvando}>
                Salvar pasta
              </Botao>
              {configuracao.pasta_adicional && (
                <Botao variante="secundario" disabled={salvando} onClick={() => salvar(null)}>
                  Remover pasta adicional
                </Botao>
              )}
            </div>
          </form>
        </div>
      )}

      {situacao && (
        <Alerta tipo={situacao.tipo} titulo={situacao.titulo}>
          {configuracao.verificacao === 'VERIFICANDO'
            ? `Conferindo se ${configuracao.pasta_adicional} existe no servidor.`
            : configuracao.verificacao_mensagem}
          {configuracao.verificado_em && (
            <span className="mt-1 block text-xs opacity-80">Verificado em {dataHora(configuracao.verificado_em)}</span>
          )}
        </Alerta>
      )}
    </Secao>
  );
}
