const { query } = require('../../database/pool');

const SELECAO = `SELECT r.id, r.espaco_id, e.nome AS espaco_nome,
       r.solicitante_id, u.nome AS solicitante_nome, r.inicio_em, r.fim_em,
       r.finalidade, r.status, r.motivo_rejeicao, r.checkin_em, r.criado_em, r.atualizado_em
  FROM reservas r
  JOIN espacos e ON e.id = r.espaco_id
  JOIN vw_usuarios u ON u.id = r.solicitante_id`;

async function buscarEspacoAtivo(id, db = { query }) {
  const { rows } = await db.query('SELECT id FROM espacos WHERE id = $1 AND ativo FOR UPDATE', [id]);
  return rows[0] ?? null;
}

async function dentroDoFuncionamento(db, { espacoId, inicioEm, fimEm }) {
  const { rows } = await db.query(
    `WITH periodo AS (
       SELECT ($2::timestamptz AT TIME ZONE 'America/Sao_Paulo') AS inicio,
              ($3::timestamptz AT TIME ZONE 'America/Sao_Paulo') AS fim
     )
     SELECT EXISTS (
       SELECT 1
         FROM horarios_funcionamento h, periodo p
        WHERE h.espaco_id = $1
          AND h.ativo
          AND p.inicio::date = p.fim::date
          AND h.dia_semana = EXTRACT(ISODOW FROM p.inicio)
          AND p.inicio::time >= h.hora_inicio
          AND p.fim::time <= h.hora_fim
     ) AS dentro`,
    [espacoId, inicioEm, fimEm],
  );
  return rows[0].dentro;
}

async function contarPendentesFuturas(db, solicitanteId) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS total
       FROM reservas
      WHERE solicitante_id = $1 AND status = 'PENDENTE' AND inicio_em > clock_timestamp()`,
    [solicitanteId],
  );
  return rows[0].total;
}

async function cancelar(db, id) {
  const { rows } = await db.query(
    `UPDATE reservas
        SET status = 'CANCELADA', motivo_rejeicao = NULL
      WHERE id = $1
        AND status IN ('PENDENTE', 'APROVADA')
        AND checkin_em IS NULL
        AND inicio_em > clock_timestamp()
      RETURNING id`,
    [id],
  );
  return rows[0] ? buscarPorId(rows[0].id, db) : null;
}

async function existeConflitoAprovado(db, { espacoId, inicioEm, fimEm, reservaId }) {
  const { rows } = await db.query(
    `SELECT EXISTS (
       SELECT 1
         FROM reservas
        WHERE espaco_id = $1
          AND status = 'APROVADA'
          AND inicio_em < $3::timestamptz + INTERVAL '20 minutes'
          AND fim_em + INTERVAL '20 minutes' > $2::timestamptz
          AND ($4::uuid IS NULL OR id <> $4::uuid)
     ) AS existe`,
    [espacoId, inicioEm, fimEm, reservaId ?? null],
  );

  return rows[0].existe;
}

async function buscarPorId(id, db = { query }) {
  const { rows } = await db.query(`${SELECAO} WHERE r.id = $1`, [id]);
  return rows[0] ?? null;
}

async function buscarContatoSolicitante(id) {
  const { rows } = await query('SELECT nome, email FROM vw_usuarios WHERE id = $1', [id]);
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

async function atualizarStatus(db, id, status, motivoRejeicao, codigoCheckin) {
  const { rows } = await db.query(
    `UPDATE reservas
        SET status = $2,
            motivo_rejeicao = $3,
            codigo_checkin = $4
      WHERE id = $1 AND status = 'PENDENTE'
      RETURNING id`,
    [id, status, motivoRejeicao ?? null, codigoCheckin ?? null],
  );

  if (!rows[0]) return null;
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

async function buscarCodigoCheckin(id) {
  const { rows } = await query(
    `SELECT id, solicitante_id, status, codigo_checkin, checkin_em,
            inicio_em - INTERVAL '15 minutes' AS valido_de, fim_em AS valido_ate
       FROM reservas
      WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function buscarPorCodigoParaCheckin(db, codigo) {
  const { rows } = await db.query(
    `SELECT id, status, checkin_em, inicio_em, fim_em,
            clock_timestamp() >= inicio_em - INTERVAL '15 minutes' AS ja_abriu,
            clock_timestamp() <= fim_em AS ainda_vale
       FROM reservas
      WHERE codigo_checkin = $1
        FOR UPDATE`,
    [codigo],
  );
  return rows[0] ?? null;
}

async function registrarCheckin(db, id, usuarioId) {
  await db.query(
    `UPDATE reservas SET checkin_em = clock_timestamp(), checkin_por = $2
      WHERE id = $1 AND checkin_em IS NULL AND status = 'APROVADA'`,
    [id, usuarioId],
  );
  return buscarPorId(id, db);
}

module.exports = {
  buscarCodigoCheckin,
  buscarPorCodigoParaCheckin,
  registrarCheckin,
  buscarEspacoAtivo,
  dentroDoFuncionamento,
  contarPendentesFuturas,
  cancelar,
  existeConflitoAprovado,
  buscarPorId,
  buscarContatoSolicitante,
  criar,
  atualizarStatus,
  listar,
};
