const { EQUIPE } = require('../../config/perfis');
const { transacao } = require('../../database/pool');
const AppError = require('../../utils/AppError');
const { enviarDecisaoReserva } = require('../../utils/email');
const { gerarCodigoCheckin } = require('../../utils/codigoCheckin');
const reservasRepo = require('./reservas.repository');

const naoEncontrada = () => new AppError(404, 'RESERVA_NAO_ENCONTRADA', 'Reserva não encontrada.');
const jaAnalisada = () => new AppError(409, 'RESERVA_JA_ANALISADA', 'Esta reserva já foi analisada.');
const LIMITE_PENDENTES = 20;
const HORIZONTE_DIAS = 180;

const foraDoFuncionamento = () =>
  new AppError(
    422,
    'FORA_DO_HORARIO',
    'O horário escolhido está fora do funcionamento do espaço. A reserva precisa caber inteira numa faixa de funcionamento do dia.',
  );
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
  const inicio = new Date(dados.inicioEm);
  if (inicio <= new Date()) {
    throw new AppError(422, 'DATA_RESERVA_INVALIDA', 'O início da reserva precisa estar no futuro.');
  }
  if (inicio.getTime() - Date.now() > HORIZONTE_DIAS * 86_400_000) {
    throw new AppError(
      422,
      'DATA_RESERVA_INVALIDA',
      `Só é possível reservar com até ${HORIZONTE_DIAS} dias de antecedência.`,
    );
  }

  return transacao(ctx, async (db) => {
    const espaco = await reservasRepo.buscarEspacoAtivo(dados.espacoId, db);
    if (!espaco) {
      throw new AppError(404, 'ESPACO_NAO_ENCONTRADO', 'Espaço não encontrado ou inativo.');
    }

    if (!(await reservasRepo.dentroDoFuncionamento(db, dados))) throw foraDoFuncionamento();

    if ((await reservasRepo.contarPendentesFuturas(db, usuario.id)) >= LIMITE_PENDENTES) {
      throw new AppError(
        429,
        'LIMITE_DE_PEDIDOS',
        `Você já tem ${LIMITE_PENDENTES} pedidos aguardando análise. Aguarde a resposta ou cancele algum.`,
      );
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
      if (new Date(existente.inicio_em) <= new Date()) {
        throw new AppError(
          422,
          'RESERVA_VENCIDA',
          'O horário desta reserva já passou. Ela não pode mais ser aprovada.',
        );
      }

      const espacoAtivo = await reservasRepo.buscarEspacoAtivo(existente.espaco_id, db);
      if (!espacoAtivo) {
        throw new AppError(
          422,
          'ESPACO_INATIVO',
          'O espaço desta reserva está inativo. Reative o espaço ou recuse a reserva.',
        );
      }

      const dentro = await reservasRepo.dentroDoFuncionamento(db, {
        espacoId: existente.espaco_id,
        inicioEm: existente.inicio_em,
        fimEm: existente.fim_em,
      });
      if (!dentro) throw foraDoFuncionamento();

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
      dados.status === 'REJEITADA' ? dados.motivoRejeicao : null,
      dados.status === 'APROVADA' ? gerarCodigoCheckin() : null,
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

async function cancelar(id, usuario, ctx) {
  return transacao(ctx, async (db) => {
    const existente = await reservasRepo.buscarPorId(id, db);
    if (!existente || (!EQUIPE.includes(usuario.perfil) && existente.solicitante_id !== usuario.id)) {
      throw naoEncontrada();
    }
    const cancelada = await reservasRepo.cancelar(db, id);
    if (!cancelada) {
      throw new AppError(
        409,
        'RESERVA_NAO_CANCELAVEL',
        'Só é possível cancelar reservas pendentes ou aprovadas que ainda não começaram e sem entrada registrada.',
      );
    }
    return cancelada;
  });
}

async function codigoCheckin(id, usuario) {
  const reserva = await reservasRepo.buscarCodigoCheckin(id);
  if (!reserva || reserva.solicitante_id !== usuario.id) throw naoEncontrada();
  if (reserva.status !== 'APROVADA' || !reserva.codigo_checkin) {
    throw new AppError(409, 'SEM_CHECKIN', 'O código de entrada só existe para reservas aprovadas.');
  }
  return {
    codigo: reserva.codigo_checkin,
    validoDe: reserva.valido_de,
    validoAte: reserva.valido_ate,
    checkinEm: reserva.checkin_em,
  };
}

async function checkin({ codigo }, ctx) {
  return transacao(ctx, async (db) => {
    const reserva = await reservasRepo.buscarPorCodigoParaCheckin(db, codigo);
    if (!reserva) throw new AppError(404, 'CODIGO_INVALIDO', 'Código de entrada não encontrado.');
    if (reserva.status !== 'APROVADA') {
      throw new AppError(409, 'RESERVA_NAO_APROVADA', 'Esta reserva não está aprovada (pode ter sido cancelada).');
    }
    if (reserva.checkin_em) {
      throw new AppError(409, 'CHECKIN_JA_FEITO', 'A entrada desta reserva já foi registrada.', {
        checkinEm: reserva.checkin_em,
      });
    }
    if (!reserva.ja_abriu) {
      throw new AppError(422, 'CHECKIN_CEDO', 'Ainda é cedo: a entrada abre 15 minutos antes do início da reserva.');
    }
    if (!reserva.ainda_vale) {
      throw new AppError(422, 'CHECKIN_ENCERRADO', 'O horário desta reserva já terminou.');
    }
    return reservasRepo.registrarCheckin(db, reserva.id, ctx.usuarioId);
  });
}

module.exports = { listar, obter, criar, atualizarStatus, cancelar, codigoCheckin, checkin };
