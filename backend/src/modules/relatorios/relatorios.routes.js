const { Router } = require('express');
const { GESTAO } = require('../../config/perfis');
const autenticar = require('../../middlewares/autenticar');
const autorizar = require('../../middlewares/autorizar');
const validar = require('../../middlewares/validar');
const controller = require('./relatorios.controller');
const s = require('./relatorios.schemas');

const router = Router();

// Relatórios são só para a gestão (ADMIN e GESTOR).
router.use(autenticar, autorizar(...GESTAO));

router.get('/ocupacao', validar({ query: s.ocupacaoQuery }), controller.ocupacao);

module.exports = router;
