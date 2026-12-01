const { Router } = require('express');
const { PERFIS } = require('../../config/perfis');
const autenticar = require('../../middlewares/autenticar');
const autorizar = require('../../middlewares/autorizar');
const validar = require('../../middlewares/validar');
const controller = require('./backups.controller');
const s = require('./backups.schemas');

const router = Router();

router.use(autenticar, autorizar(PERFIS.ADMIN));

router.get('/', validar({ query: s.listarQuery }), controller.listar);
router.post('/', controller.solicitar);
router.get('/configuracao', controller.configuracao);
router.put('/configuracao', validar({ body: s.configuracaoSchema }), controller.salvarConfiguracao);

module.exports = router;
