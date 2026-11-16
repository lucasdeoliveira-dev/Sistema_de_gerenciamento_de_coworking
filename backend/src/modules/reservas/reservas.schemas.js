const { z } = require('zod');

const STATUS_RESERVA = ['PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'];

const idParams = z.object({ id: z.string().uuid('Identificador inválido') });
const espacoId = z
  .coerce.number()
  .int()
  .min(1, 'Identificador do espaço inválido')
  .max(2147483647, 'Identificador do espaço inválido');

const listarQuery = z.object({
  pagina: z.coerce.number({ error: 'pagina deve ser um número' }).int().min(1).default(1),
  porPagina: z.coerce.number({ error: 'porPagina deve ser um número' }).int().min(1).max(100).default(20),
  status: z.enum(STATUS_RESERVA, { error: 'Status de reserva inválido' }).optional(),
  espacoId: espacoId.optional(),
});

const criarSchema = z
  .object({
    espacoId,
    inicioEm: z.iso.datetime({ offset: true, error: 'Informe a data de início com fuso horário' }),
    fimEm: z.iso.datetime({ offset: true, error: 'Informe a data de término com fuso horário' }),
    finalidade: z.string().trim().min(3, 'A finalidade deve ter ao menos 3 caracteres').max(500),
  })
  .refine((dados) => new Date(dados.fimEm) > new Date(dados.inicioEm), {
    error: 'O término deve ser posterior ao início',
    path: ['fimEm'],
  });

module.exports = { idParams, listarQuery, criarSchema };
