const service = require('./backups.service');

async function listar(req, res) {
  res.json(await service.listar(req.validado.query));
}

async function solicitar(req, res) {
  res.status(202).json(await service.solicitar(req.ctx));
}

async function configuracao(req, res) {
  res.json(await service.configuracao());
}

async function salvarConfiguracao(req, res) {
  res.json(await service.salvarConfiguracao(req.validado.body, req.ctx));
}

module.exports = { listar, solicitar, configuracao, salvarConfiguracao };
