const { Router } = require('express');
const { query } = require('./database/pool');

const router = Router();

router.get('/saude', async (req, res) => {
  const { rows } = await query('SELECT current_user AS usuario_banco, now() AS horario');
  res.json({ status: 'ok', ...rows[0] });
});

router.use('/auth', require('./modules/auth/auth.routes'));
router.use('/usuarios', require('./modules/usuarios/usuarios.routes'));
router.use('/espacos', require('./modules/espacos/espacos.routes'));
router.use('/reservas', require('./modules/reservas/reservas.routes'));
router.use('/relatorios', require('./modules/relatorios/relatorios.routes'));
router.use('/backups', require('./modules/backups/backups.routes'));

module.exports = router;
