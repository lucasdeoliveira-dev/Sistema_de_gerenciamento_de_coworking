const { EQUIPE } = require('../../config/perfis');
const { transacao } = require('../../database/pool');
const AppError = require('../../utils/AppError');
const reservasRepo = require('./reservas.repository');

const naoEncontrada = () => new AppError(404, 'RESERVA_NAO_ENCONTRADA', 'Reserva não encontrada.');

async function listar(filtros, usuario) {
  return reservasRepo.listar({
    ...filtros,
    solicitanteId: EQUIPE.includes(usuario.perfil) ? undefined : usuario.id,
  });
}

async function obter(id, usuario) {
  const reserva = await reservasRepo.buscarPorId(id);
  if (!reserva || (!EQUIPE.includes(usuario.perfil) && reserva.solicitante_id !== usuario.id)) {
    throw naoEncontrada();
  }
  return reserva;
}

async function criar(dados, usuario, ctx) {
  if (new Date(dados.inicioEm) <= new Date()) {
    throw new AppError(422, 'DATA_RESERVA_INVALIDA', 'O início da reserva precisa estar no futuro.');
  }

  return transacao(ctx, async (db) => {
    const espaco = await reservasRepo.buscarEspacoAtivo(dados.espacoId, db);
    if (!espaco) {
      throw new AppError(404, 'ESPACO_NAO_ENCONTRADO', 'Espaço não encontrado ou inativo.');
    }

    return reservasRepo.criar(db, {
      espacoId: dados.espacoId,
      solicitanteId: usuario.id,
      inicioEm: dados.inicioEm,
      fimEm: dados.fimEm,
      finalidade: dados.finalidade,
    });
  });
}

module.exports = { listar, obter, criar };
