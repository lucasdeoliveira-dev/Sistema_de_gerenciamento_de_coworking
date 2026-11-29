const service = require('./relatorios.service');

async function ocupacao(req, res) {
  res.json(await service.ocupacao(req.validado.query));
}

module.exports = { ocupacao };
