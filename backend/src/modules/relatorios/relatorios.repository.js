const { query } = require('../../database/pool');

// Convenção do período: [inicio 00:00, fim+1dia 00:00), ou seja, o dia
// "fim" entra inteiro. As reservas são filtradas por inicio_em.
const FILTRO_PERIODO = `r.inicio_em >= $1::date AND r.inicio_em < ($2::date + 1)`;

// Totais por status no período (todas as reservas, não só aprovadas).
async function totaisPorStatus(inicio, fim) {
  const { rows } = await query(
    `SELECT r.status,
            count(*)::int AS total,
            COALESCE(SUM(EXTRACT(EPOCH FROM (r.fim_em - r.inicio_em)) / 3600.0), 0)::numeric(12, 2) AS horas
       FROM reservas r
      WHERE ${FILTRO_PERIODO}
      GROUP BY r.status`,
    [inicio, fim],
  );
  return rows;
}

// Ocupação por espaço: horas usadas (reservas APROVADAS) x horas
// disponíveis (horários de funcionamento multiplicados pela quantidade de
// cada dia da semana dentro do período). ISODOW: 1=segunda ... 7=domingo,
// igual à convenção de dia_semana do módulo 2.
async function ocupacaoPorEspaco(inicio, fim) {
  const { rows } = await query(
    `WITH dias AS (
         SELECT EXTRACT(ISODOW FROM gs)::int AS dia_semana, count(*)::int AS ocorrencias
           FROM generate_series($1::date, $2::date, INTERVAL '1 day') gs
          GROUP BY 1
     ),
     disponiveis AS (
         SELECT h.espaco_id,
                SUM(EXTRACT(EPOCH FROM (h.hora_fim - h.hora_inicio)) / 3600.0 * d.ocorrencias) AS horas_disp
           FROM horarios_funcionamento h
           JOIN dias d ON d.dia_semana = h.dia_semana
          WHERE h.ativo
          GROUP BY h.espaco_id
     ),
     usados AS (
         SELECT r.espaco_id,
                SUM(EXTRACT(EPOCH FROM (r.fim_em - r.inicio_em)) / 3600.0) AS horas_uso,
                count(*) AS reservas
           FROM reservas r
          WHERE r.status = 'APROVADA' AND ${FILTRO_PERIODO}
          GROUP BY r.espaco_id
     )
     SELECT e.id, e.nome, e.tipo, e.capacidade, e.ativo,
            COALESCE(us.horas_uso, 0)::numeric(12, 2)        AS horas_uso,
            COALESCE(us.reservas, 0)::int                    AS reservas,
            COALESCE(dp.horas_disp, 0)::numeric(12, 2)       AS horas_disponiveis
       FROM espacos e
       LEFT JOIN usados us      ON us.espaco_id = e.id
       LEFT JOIN disponiveis dp ON dp.espaco_id = e.id
      ORDER BY horas_uso DESC, e.nome`,
    [inicio, fim],
  );
  return rows;
}

// Horas de uso (reservas aprovadas) distribuídas por hora do dia (0-23),
// para enxergar os horários de pico. Cada reserva é "fatiada" em horas.
async function horariosPico(inicio, fim) {
  const { rows } = await query(
    `SELECT EXTRACT(HOUR FROM gs)::int AS hora, count(*)::int AS horas
       FROM reservas r
       JOIN LATERAL generate_series(
              date_trunc('hour', r.inicio_em),
              r.fim_em - INTERVAL '1 second',
              INTERVAL '1 hour') gs ON true
      WHERE r.status = 'APROVADA' AND ${FILTRO_PERIODO}
      GROUP BY 1
      ORDER BY 1`,
    [inicio, fim],
  );
  return rows;
}

// Perfil dos solicitantes: divisão pessoa física x jurídica.
async function perfilPorTipo(inicio, fim) {
  const { rows } = await query(
    `SELECT CASE WHEN u.empresa_id IS NULL THEN 'FISICA' ELSE 'JURIDICA' END AS tipo,
            count(*)::int AS reservas,
            COALESCE(SUM(EXTRACT(EPOCH FROM (r.fim_em - r.inicio_em)) / 3600.0), 0)::numeric(12, 2) AS horas
       FROM reservas r
       JOIN usuarios u ON u.id = r.solicitante_id
      WHERE r.status = 'APROVADA' AND ${FILTRO_PERIODO}
      GROUP BY 1`,
    [inicio, fim],
  );
  return rows;
}

// Ranking dos solicitantes que mais reservaram no período.
async function topSolicitantes(inicio, fim, limite = 10) {
  const { rows } = await query(
    `SELECT u.id,
            u.nome,
            CASE WHEN u.empresa_id IS NULL THEN 'FISICA' ELSE 'JURIDICA' END AS tipo,
            e.razao_social,
            e.nome_fantasia,
            count(*)::int AS reservas,
            COALESCE(SUM(EXTRACT(EPOCH FROM (r.fim_em - r.inicio_em)) / 3600.0), 0)::numeric(12, 2) AS horas
       FROM reservas r
       JOIN usuarios u ON u.id = r.solicitante_id
       LEFT JOIN empresas e ON e.id = u.empresa_id
      WHERE r.status = 'APROVADA' AND ${FILTRO_PERIODO}
      GROUP BY u.id, e.id
      ORDER BY reservas DESC, horas DESC, u.nome
      LIMIT $3`,
    [inicio, fim, limite],
  );
  return rows;
}

module.exports = {
  totaisPorStatus,
  ocupacaoPorEspaco,
  horariosPico,
  perfilPorTipo,
  topSolicitantes,
};
