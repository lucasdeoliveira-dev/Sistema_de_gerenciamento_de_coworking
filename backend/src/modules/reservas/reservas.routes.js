const { Router } = require('express');
const { EQUIPE, GESTAO } = require('../../config/perfis');
const autenticar = require('../../middlewares/autenticar');
const autorizar = require('../../middlewares/autorizar');
const validar = require('../../middlewares/validar');
const controller = require('./reservas.controller');
const s = require('./reservas.schemas');

const router = Router();

router.use(autenticar);

router.get('/', validar({ query: s.listarQuery }), controller.listar);
router.post('/', validar({ body: s.criarSchema }), controller.criar);
router.post('/checkin', autorizar(...EQUIPE), validar({ body: s.checkinSchema }), controller.checkin);
router.patch(
  '/:id/status',
  autorizar(...GESTAO),
  validar({ params: s.idParams, body: s.atualizarStatusSchema }),
  controller.atualizarStatus,
);
router.patch('/:id/cancelar', validar({ params: s.idParams }), controller.cancelar);
router.get('/:id/checkin', validar({ params: s.idParams }), controller.codigoCheckin);
router.get('/:id', validar({ params: s.idParams }), controller.obter);

module.exports = router;
