const { query } = require('../../database/pool');

const SELECAO = `SELECT b.id, b.origem, b.status, b.solicitado_em, b.iniciado_em, b.concluido_em,
       b.arquivo, b.tamanho_bytes::text AS tamanho_bytes, b.disponivel, b.erro, b.criptografia,
       b.copia_pasta, b.copia_status, b.copia_erro,
       u.nome AS solicitado_por_nome
  FROM backups b
  LEFT JOIN vw_usuarios u ON u.id = b.solicitado_por`;

async function listar({ pagina, porPagina }) {
  const { rows: contagem } = await query('SELECT count(*)::int AS total FROM backups');
  const { rows } = await query(`${SELECAO} ORDER BY b.solicitado_em DESC, b.id DESC LIMIT $1 OFFSET $2`, [
    porPagina,
    (pagina - 1) * porPagina,
  ]);
  return { itens: rows, total: contagem[0].total, pagina, porPagina };
}

async function resumo() {
  const { rows } = await query(
    `SELECT (SELECT max(concluido_em) FROM backups WHERE status = 'CONCLUIDO') AS ultimo_concluido_em,
            (SELECT count(*)::int FROM backups WHERE disponivel) AS copias_disponiveis,
            (SELECT max(solicitado_em) FROM backups WHERE origem = 'MANUAL') AS ultimo_pedido_em,
            EXISTS (SELECT 1 FROM backups WHERE status IN ('SOLICITADO', 'EM_ANDAMENTO')) AS em_andamento`,
  );
  return rows[0];
}

async function solicitar(db, usuarioId) {
  const { rows } = await db.query('INSERT INTO backups (solicitado_por) VALUES ($1) RETURNING id', [usuarioId]);
  const { rows: item } = await db.query(`${SELECAO} WHERE b.id = $1`, [rows[0].id]);
  return item[0];
}

const SELECAO_CONFIGURACAO = `SELECT c.pasta_adicional, c.verificacao, c.verificacao_mensagem, c.verificado_em, c.atualizado_em,
       u.nome AS atualizado_por_nome
  FROM backup_configuracao c
  LEFT JOIN vw_usuarios u ON u.id = c.atualizado_por`;

async function configuracao(db) {
  const executar = db ? db.query.bind(db) : query;
  const { rows } = await executar(SELECAO_CONFIGURACAO);
  return rows[0];
}

async function salvarPastaAdicional(db, pasta, usuarioId) {
  if (pasta !== null) {
    await db.query('UPDATE backup_configuracao SET pasta_adicional = NULL, atualizado_por = $1', [usuarioId]);
  }
  await db.query('UPDATE backup_configuracao SET pasta_adicional = $1, atualizado_por = $2', [pasta, usuarioId]);
  return configuracao(db);
}

module.exports = { listar, resumo, solicitar, configuracao, salvarPastaAdicional };
