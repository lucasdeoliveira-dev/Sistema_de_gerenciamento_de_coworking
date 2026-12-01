const crypto = require('node:crypto');

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function gerarCodigoCheckin() {
  return [...crypto.randomBytes(8)].map((b) => ALFABETO[b % ALFABETO.length]).join('');
}

module.exports = { gerarCodigoCheckin };
