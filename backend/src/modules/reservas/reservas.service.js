const { EQUIPE } = require('../../config/perfis');
const { transacao } = require('../../database/pool');
const AppError = require('../../utils/AppError');
const { enviarDecisaoReserva } = require('../../utils/email');
const reservasRepo = require('./reservas.repository');

const naoEncontrada = () => new AppError(404, 'RESERVA_NAO_ENCONTRADA', 'Reserva não encontrada.');
const jaAnalisada = () =>
  new AppError(409, 'RESERVA_JA_ANALISADA', 'Esta reserva já foi analisada.');
const horarioIndisponivel = () =>
  new AppError(
    409,
    'HORARIO_RESERVA_INDISPONIVEL',
    'Este espaço já possui uma reserva aprovada próxima desse horário. Deve haver pelo menos 20 minutos entre as reservas.',
  );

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

    const conflito = await reservasRepo.existeConflitoAprovado(db, {
      espacoId: dados.espacoId,
      inicioEm: dados.inicioEm,
      fimEm: dados.fimEm,
    });

    if (conflito) throw horarioIndisponivel();

    return reservasRepo.criar(db, {
      espacoId: dados.espacoId,
      solicitanteId: usuario.id,
      inicioEm: dados.inicioEm,
      fimEm: dados.fimEm,
      finalidade: dados.finalidade,
    });
  });
}

async function atualizarStatus(id, dados, ctx) {
  const reserva = await transacao(ctx, async (db) => {
    const existente = await reservasRepo.buscarPorId(id, db);
    if (!existente) throw naoEncontrada();
    if (existente.status !== 'PENDENTE') throw jaAnalisada();

    if (dados.status === 'APROVADA') {
      await reservasRepo.bloquearEspaco(existente.espaco_id, db);

      const conflito = await reservasRepo.existeConflitoAprovado(db, {
        espacoId: existente.espaco_id,
        inicioEm: existente.inicio_em,
        fimEm: existente.fim_em,
        reservaId: existente.id,
      });

      if (conflito) throw horarioIndisponivel();
    }

    const atualizada = await reservasRepo.atualizarStatus(
      db,
      id,
      dados.status,
      dados.motivoRejeicao,
    );

    if (!atualizada) throw jaAnalisada();
    return atualizada;
  });

  try {
    const solicitante = await reservasRepo.buscarContatoSolicitante(reserva.solicitante_id);

    if (solicitante) {
      await enviarDecisaoReserva({
        para: solicitante.email,
        nome: solicitante.nome,
        espacoNome: reserva.espaco_nome,
        inicioEm: reserva.inicio_em,
        fimEm: reserva.fim_em,
        status: reserva.status,
        motivoRejeicao: reserva.motivo_rejeicao,
      });
    }
  } catch (_erro) {
    console.error('[email] Falha no envio da notificação de decisão da reserva.');
  }

  return reserva;
}

module.exports = { listar, obter, criar, atualizarStatus };
