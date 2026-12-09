const { transacao } = require('../../database/pool');
const { GESTAO } = require('../../config/perfis');
const AppError = require('../../utils/AppError');
const espacosRepo = require('./espacos.repository');

const naoEncontrado = () => new AppError(404, 'ESPACO_NAO_ENCONTRADO', 'Espaço não encontrado.');

function listar(filtros, perfil) {
  const consulta = GESTAO.includes(perfil) ? filtros : { ...filtros, ativo: true };
  return espacosRepo.listar(consulta);
}

async function obter(id, perfil) {
  const espaco = await espacosRepo.buscarPorId(id);
  if (!espaco || (!GESTAO.includes(perfil) && !espaco.ativo)) throw naoEncontrado();
  return espaco;
}

async function criar(dados, ctx) {
  return transacao(ctx, async (db) => {
    const id = await espacosRepo.criar(db, dados);
    await espacosRepo.substituirHorarios(db, id, dados.horarios);
    return espacosRepo.buscarPorId(id, db);
  });
}

async function atualizar(id, dados, ctx) {
  return transacao(ctx, async (db) => {
    const espaco = await espacosRepo.atualizar(db, id, dados);
    if (!espaco) throw naoEncontrado();
    if (!dados.horarios) return espaco;

    await espacosRepo.substituirHorarios(db, id, dados.horarios);
    return espacosRepo.buscarPorId(id, db);
  });
}

const DIA_MS = 86_400_000;
const LIMITE_DIAS_AGENDA = 366;

const hojeEmBrasilia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

function segundaDaSemana(dataIso) {
  const d = new Date(`${dataIso}T12:00:00Z`);
  const diaSemana = d.getUTCDay() || 7;
  return new Date(d.getTime() - (diaSemana - 1) * DIA_MS).toISOString().slice(0, 10);
}

async function agenda(id, { inicio }, usuario) {
  const espaco = await obter(id, usuario.perfil);
  const semana = segundaDaSemana(inicio ?? hojeEmBrasilia());
  const distancia = Math.abs(Date.parse(semana) - Date.parse(hojeEmBrasilia())) / DIA_MS;
  if (distancia > LIMITE_DIAS_AGENDA) {
    throw new AppError(400, 'DATA_FORA_DO_LIMITE', 'A agenda mostra até um ano antes ou depois de hoje.');
  }

  const ocupados = await espacosRepo.agendaDaSemana(id, semana, usuario.id);
  return {
    espaco: { id: espaco.id, nome: espaco.nome, horarios: espaco.horarios },
    inicio: semana,
    fim: new Date(Date.parse(`${semana}T12:00:00Z`) + 6 * DIA_MS).toISOString().slice(0, 10),
    intervaloMinutos: 20,
    ocupados,
  };
}

module.exports = { listar, obter, criar, atualizar, agenda };
