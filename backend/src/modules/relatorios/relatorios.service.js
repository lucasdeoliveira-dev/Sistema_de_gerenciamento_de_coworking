const repo = require('./relatorios.repository');

const DIAS_PADRAO = 30;
const STATUS = ['PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'];

const num = (v) => Number(v ?? 0);
const iso = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);

// Período padrão: últimos 30 dias (incluindo hoje).
function periodoPadrao() {
  const fim = new Date();
  const inicio = new Date();
  inicio.setDate(inicio.getDate() - (DIAS_PADRAO - 1));
  return { inicio: iso(inicio), fim: iso(fim) };
}

// % de ocupação com uma casa, limitada a 100 (reservas podem passar um
// pouco das janelas; não faz sentido mostrar mais que 100%).
function taxa(horasUso, horasDisponiveis) {
  if (!horasDisponiveis) return null;
  return Math.round(Math.min((horasUso / horasDisponiveis) * 100, 100) * 10) / 10;
}

async function ocupacao({ inicio, fim } = {}) {
  const padrao = periodoPadrao();
  const periodo = { inicio: inicio ?? padrao.inicio, fim: fim ?? padrao.fim };

  const [porStatusBruto, espacosBruto, picoBruto, perfilBruto, topBruto] = await Promise.all([
    repo.totaisPorStatus(periodo.inicio, periodo.fim),
    repo.ocupacaoPorEspaco(periodo.inicio, periodo.fim),
    repo.horariosPico(periodo.inicio, periodo.fim),
    repo.perfilPorTipo(periodo.inicio, periodo.fim),
    repo.topSolicitantes(periodo.inicio, periodo.fim),
  ]);

  // Totais por status, sempre com os quatro status (zera os ausentes).
  const mapaStatus = new Map(porStatusBruto.map((r) => [r.status, r]));
  const porStatus = STATUS.map((status) => ({
    status,
    total: num(mapaStatus.get(status)?.total),
    horas: num(mapaStatus.get(status)?.horas),
  }));

  const totalReservas = porStatus.reduce((soma, s) => soma + s.total, 0);
  const aprovadas = porStatus.find((s) => s.status === 'APROVADA') ?? { total: 0, horas: 0 };

  const ocupacaoPorEspaco = espacosBruto.map((e) => {
    const horasUso = num(e.horas_uso);
    const horasDisponiveis = num(e.horas_disponiveis);
    return {
      espacoId: e.id,
      nome: e.nome,
      tipo: e.tipo,
      capacidade: e.capacidade,
      ativo: e.ativo,
      reservas: num(e.reservas),
      horasUso,
      horasDisponiveis,
      taxaOcupacao: taxa(horasUso, horasDisponiveis),
    };
  });

  // Ocupação geral = soma das horas usadas / soma das horas disponíveis.
  const totalUso = ocupacaoPorEspaco.reduce((s, e) => s + e.horasUso, 0);
  const totalDisponivel = ocupacaoPorEspaco.reduce((s, e) => s + e.horasDisponiveis, 0);

  // Horários de pico: array fixo de 24 horas, preenchendo as ausentes com 0.
  const mapaPico = new Map(picoBruto.map((r) => [r.hora, num(r.horas)]));
  const horariosPico = Array.from({ length: 24 }, (_, hora) => ({ hora, horas: mapaPico.get(hora) ?? 0 }));

  const porTipo = ['FISICA', 'JURIDICA'].map((tipo) => {
    const achado = perfilBruto.find((r) => r.tipo === tipo);
    return { tipo, reservas: num(achado?.reservas), horas: num(achado?.horas) };
  });

  const topSolicitantes = topBruto.map((r) => ({
    usuarioId: r.id,
    nome: r.nome,
    tipo: r.tipo,
    empresa: r.razao_social ? { razaoSocial: r.razao_social, nomeFantasia: r.nome_fantasia } : null,
    reservas: num(r.reservas),
    horas: num(r.horas),
  }));

  return {
    periodo,
    resumo: {
      totalReservas,
      reservasAprovadas: aprovadas.total,
      horasUso: Math.round(num(aprovadas.horas) * 10) / 10,
      taxaOcupacao: taxa(totalUso, totalDisponivel),
    },
    porStatus,
    ocupacaoPorEspaco,
    horariosPico,
    perfilSolicitantes: { porTipo, top: topSolicitantes },
  };
}

module.exports = { ocupacao };
