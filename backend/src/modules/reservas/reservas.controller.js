const service = require('./reservas.service');

async function listar(req, res) {
  res.json(await service.listar(req.validado.query, req.usuario));
}

async function obter(req, res) {
  res.json(await service.obter(req.validado.params.id, req.usuario));
}

async function criar(req, res) {
  res.status(201).json(await service.criar(req.validado.body, req.usuario, req.ctx));
}

async function atualizarStatus(req, res) {
  res.json(await service.atualizarStatus(req.validado.params.id, req.validado.body, req.ctx));
}

async function cancelar(req, res) {
  res.json(await service.cancelar(req.validado.params.id, req.usuario, req.ctx));
}

async function codigoCheckin(req, res) {
  res.json(await service.codigoCheckin(req.validado.params.id, req.usuario));
}

async function checkin(req, res) {
  res.json(await service.checkin(req.validado.body, req.ctx));
}

module.exports = { listar, obter, criar, atualizarStatus, cancelar, codigoCheckin, checkin };
