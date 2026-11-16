const { query } = require('../../database/pool');

const SELECAO = `SELECT r.id, r.espaco_id, e.nome AS espaco_nome,
       r.solicitante_id, u.nome AS solicitante_nome, r.inicio_em, r.fim_em,
       r.finalidade, r.status, r.criado_em, r.atualizado_em
  FROM reservas r
  JOIN espacos e ON e.id = r.espaco_id
  JOIN vw_usuarios u ON u.id = r.solicitante_id`;

async function buscarEspacoAtivo(id, db = { query }) {
  const { rows } = await db.query('SELECT id FROM espacos WHERE id = $1 AND ativo', [id]);
  return rows[0] ?? null;
}

async function buscarPorId(id, db = { query }) {
  const { rows } = await db.query(`${SELECAO} WHERE r.id = $1`, [id]);
  return rows[0] ?? null;
}

async function criar(db, { espacoId, solicitanteId, inicioEm, fimEm, finalidade }) {
  const { rows } = await db.query(
    `INSERT INTO reservas (espaco_id, solicitante_id, inicio_em, fim_em, finalidade)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [espacoId, solicitanteId, inicioEm, fimEm, finalidade],
  );
  return buscarPorId(rows[0].id, db);
}

async function listar({ pagina, porPagina, status, espacoId, solicitanteId }) {
  const filtros = [];
  const valores = [];

  if (solicitanteId) {
    valores.push(solicitanteId);
    filtros.push(`r.solicitante_id = $${valores.length}`);
  }
  if (status) {
    valores.push(status);
    filtros.push(`r.status = $${valores.length}`);
  }
  if (espacoId) {
    valores.push(espacoId);
    filtros.push(`r.espaco_id = $${valores.length}`);
  }

  const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
  const { rows: contagem } = await query(`SELECT count(*)::int AS total FROM reservas r ${where}`, valores);

  valores.push(porPagina, (pagina - 1) * porPagina);
  const { rows } = await query(
    `${SELECAO} ${where}
      ORDER BY r.inicio_em DESC, r.id
      LIMIT $${valores.length - 1} OFFSET $${valores.length}`,
    valores,
  );

  return { itens: rows, total: contagem[0].total, pagina, porPagina };
}

module.exports = { buscarEspacoAtivo, buscarPorId, criar, listar };
