const { query } = require('../../database/pool');

// Registra um aceite de termos (LGPD). Append-only: sempre insere.
async function registrar(db, { usuarioId, versao, ip }) {
  const { rows } = await db.query(
    `INSERT INTO consentimentos (usuario_id, versao, ip)
     VALUES ($1, $2, $3)
     RETURNING id, aceito_em`,
    [usuarioId, versao, ip ?? null],
  );
  return rows[0];
}

// Último consentimento de um usuário (para exibir no perfil, se preciso).
async function ultimoDoUsuario(usuarioId, db = { query }) {
  const { rows } = await db.query(
    `SELECT id, versao, aceito_em
       FROM consentimentos
      WHERE usuario_id = $1
      ORDER BY aceito_em DESC
      LIMIT 1`,
    [usuarioId],
  );
  return rows[0] ?? null;
}

module.exports = { registrar, ultimoDoUsuario };
