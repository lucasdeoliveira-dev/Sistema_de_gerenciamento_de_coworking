const { z } = require('zod');

const TIPOS = ['COWORKING', 'LABORATORIO', 'SALA'];

const tipo = z.enum(TIPOS, { error: `Tipo deve ser: ${TIPOS.join(', ')}` });

const capacidade = z
  .number({ error: 'Informe a capacidade' })
  .int({ error: 'A capacidade deve ser um número inteiro' })
  .min(1, 'A capacidade deve ser pelo menos 1')
  .max(500, 'A capacidade pode ser no máximo 500');

const nome = z.string({ error: 'Nome é obrigatório' }).trim().min(2, 'Nome muito curto').max(120, 'Nome muito longo');

const textoOpcional = (maximo, mensagem) => z.string().trim().max(maximo, mensagem).nullable();

function vazioParaNulo(dados) {
  const saida = { ...dados };
  for (const campo of ['descricao', 'termosUso']) {
    if (saida[campo] === '') saida[campo] = null;
  }
  return saida;
}

const descricao = textoOpcional(1000, 'A descrição pode ter no máximo 1000 caracteres');
const termosUso = textoOpcional(2000, 'Os termos de uso podem ter no máximo 2000 caracteres');

const equipamentos = z
  .array(
    z
      .string({ error: 'Equipamento inválido' })
      .trim()
      .min(1, 'Equipamento vazio')
      .max(80, 'Cada equipamento pode ter no máximo 80 caracteres'),
    { error: 'Equipamentos devem ser uma lista' },
  )
  .max(30, 'No máximo 30 equipamentos')
  .transform((lista) => {
    const vistos = new Set();
    return lista.filter((item) => {
      const chave = item.toLocaleLowerCase('pt-BR');
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
  });

const hora = z.string({ error: 'Horário inválido' }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:MM');

const horarioSchema = z
  .object({
    diaSemana: z
      .number({ error: 'Dia da semana inválido' })
      .int({ error: 'Dia da semana inválido' })
      .min(1, 'Dia da semana vai de 1 (segunda) a 7 (domingo)')
      .max(7, 'Dia da semana vai de 1 (segunda) a 7 (domingo)'),
    horaInicio: hora,
    horaFim: hora,
  })
  .refine((faixa) => faixa.horaFim > faixa.horaInicio, {
    error: 'O fim precisa ser depois do início',
    path: ['horaFim'],
  });

function semSobreposicao(horarios) {
  const ordenados = [...horarios].sort((a, b) => a.diaSemana - b.diaSemana || a.horaInicio.localeCompare(b.horaInicio));
  for (let i = 1; i < ordenados.length; i += 1) {
    const anterior = ordenados[i - 1];
    const atual = ordenados[i];
    if (anterior.diaSemana === atual.diaSemana && anterior.horaFim > atual.horaInicio) return false;
  }
  return true;
}

const horariosSchema = z
  .array(horarioSchema)
  .min(1, 'Informe ao menos um horário de funcionamento')
  .max(21, 'No máximo 21 horários')
  .refine(semSobreposicao, { error: 'Há horários sobrepostos no mesmo dia.' });

const idParams = z.object({
  id: z.coerce.number().int().min(1, 'Identificador inválido').max(2147483647, 'Identificador inválido'),
});

const listarQuery = z.object({
  pagina: z.coerce.number({ error: 'pagina deve ser um número' }).int().min(1, 'pagina deve ser 1 ou mais').default(1),
  porPagina: z.coerce
    .number({ error: 'porPagina deve ser um número' })
    .int()
    .min(1, 'porPagina deve ser 1 ou mais')
    .max(100, 'porPagina pode ser no máximo 100')
    .default(20),
  busca: z.string().trim().max(100).optional(),
  tipo: tipo.optional(),
  ativo: z
    .enum(['true', 'false'], { error: 'Use true ou false' })
    .transform((v) => v === 'true')
    .optional(),
});

const criarSchema = z
  .object({
    nome,
    tipo,
    capacidade,
    descricao: descricao.optional(),
    equipamentos: equipamentos.default([]),
    termosUso: termosUso.optional(),
    horarios: horariosSchema,
  })
  .transform(vazioParaNulo);

const atualizarSchema = z
  .object({
    nome: nome.optional(),
    tipo: tipo.optional(),
    capacidade: capacidade.optional(),
    descricao: descricao.optional(),
    equipamentos: equipamentos.optional(),
    termosUso: termosUso.optional(),
    ativo: z.boolean({ error: 'ativo deve ser true ou false' }).optional(),
    horarios: horariosSchema.optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    error: 'Envie ao menos um campo para atualizar',
  })
  .transform(vazioParaNulo);

function dataReal(valor) {
  const [ano, mes, dia] = valor.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return ano >= 2000 && d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

const agendaQuery = z.object({
  inicio: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use uma data no formato AAAA-MM-DD')
    .refine(dataReal, 'Data inválida')
    .optional(),
});

module.exports = { idParams, listarQuery, criarSchema, atualizarSchema, agendaQuery };
