const { transacao } = require('../../database/pool');
const AppError = require('../../utils/AppError');
const env = require('../../config/env');
const repo = require('./backups.repository');
const { PASTA_PRINCIPAL } = require('./backups.schemas');

const ESPERA_MINUTOS = 5;

async function listar(filtros) {
  const [lista, resumo] = await Promise.all([repo.listar(filtros), repo.resumo()]);
  return { ...lista, resumo };
}

async function solicitar(ctx) {
  const resumo = await repo.resumo();
  if (resumo.em_andamento) {
    throw new AppError(
      409,
      'BACKUP_EM_ANDAMENTO',
      'Já existe um backup na fila ou em andamento. Aguarde ele terminar.',
    );
  }
  if (resumo.ultimo_pedido_em && Date.now() - new Date(resumo.ultimo_pedido_em).getTime() < ESPERA_MINUTOS * 60_000) {
    throw new AppError(429, 'BACKUP_RECENTE', `Aguarde ${ESPERA_MINUTOS} minutos entre um pedido de backup e outro.`);
  }
  try {
    return await transacao(ctx, (db) => repo.solicitar(db, ctx.usuarioId));
  } catch (erro) {
    if (erro.constraint === 'uq_backups_um_por_vez') {
      throw new AppError(
        409,
        'BACKUP_EM_ANDAMENTO',
        'Já existe um backup na fila ou em andamento. Aguarde ele terminar.',
      );
    }
    throw erro;
  }
}

const formatarConfiguracao = (linha) => ({
  pasta_principal: PASTA_PRINCIPAL,
  horario_automatico: '02:00',
  criptografia: 'ZIP AES-256',
  copias_mantidas: env.backup.copiasMantidas,
  ...linha,
});

async function configuracao() {
  return formatarConfiguracao(await repo.configuracao());
}

async function salvarConfiguracao({ pastaAdicional }, ctx) {
  const linha = await transacao(ctx, (db) => repo.salvarPastaAdicional(db, pastaAdicional, ctx.usuarioId));
  return formatarConfiguracao(linha);
}

module.exports = { listar, solicitar, configuracao, salvarConfiguracao };
