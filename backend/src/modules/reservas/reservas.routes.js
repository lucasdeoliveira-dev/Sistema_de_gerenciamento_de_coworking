const { Router } = require('express');
const { EQUIPE } = require('../../config/perfis');
const autenticar = require('../../middlewares/autenticar');
const autorizar = require('../../middlewares/autorizar');
const validar = require('../../middlewares/validar');
const controller = require('./reservas.controller');
const s = require('./reservas.schemas');

const router = Router();

router.use(autenticar);

router.get('/', validar({ query: s.listarQuery }), controller.listar);
router.post('/', validar({ body: s.criarSchema }), controller.criar);
router.patch(
  '/:id/status',
  autorizar(...EQUIPE),
  validar({ params: s.idParams, body: s.atualizarStatusSchema }),
  controller.atualizarStatus,
);
router.get('/:id', validar({ params: s.idParams }), controller.obter);

module.exports = router;
