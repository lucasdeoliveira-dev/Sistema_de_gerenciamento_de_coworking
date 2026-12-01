const { z } = require('zod');

const STATUS_RESERVA = ['PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'];

const idParams = z.object({ id: z.string().uuid('Identificador inválido') });
const espacoId = z.coerce
  .number()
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

const atualizarStatusSchema = z
  .object({
    status: z.enum(['APROVADA', 'REJEITADA'], {
      error: 'A decisão deve ser aprovar ou rejeitar a reserva',
    }),
    motivoRejeicao: z
      .string()
      .trim()
      .min(3, 'O motivo da recusa deve ter pelo menos 3 caracteres')
      .max(500, 'O motivo da recusa deve ter no máximo 500 caracteres')
      .optional(),
  })
  .refine((dados) => dados.status !== 'REJEITADA' || Boolean(dados.motivoRejeicao), {
    error: 'Informe o motivo da recusa',
    path: ['motivoRejeicao'],
  });

const checkinSchema = z.object({
  codigo: z
    .string({ error: 'Informe o código de entrada' })
    .transform((valor) => valor.toUpperCase().replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^[A-Z2-9]{8}$/, 'O código tem 8 letras e números')),
});

module.exports = { idParams, listarQuery, criarSchema, atualizarStatusSchema, checkinSchema };
