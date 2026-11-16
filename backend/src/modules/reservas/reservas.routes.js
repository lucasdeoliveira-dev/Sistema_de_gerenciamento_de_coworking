const { Router } = require('express');
const autenticar = require('../../middlewares/autenticar');
const validar = require('../../middlewares/validar');
const controller = require('./reservas.controller');
const s = require('./reservas.schemas');

const router = Router();

router.use(autenticar);

router.get('/', validar({ query: s.listarQuery }), controller.listar);
router.post('/', validar({ body: s.criarSchema }), controller.criar);
router.get('/:id', validar({ params: s.idParams }), controller.obter);

module.exports = router;
