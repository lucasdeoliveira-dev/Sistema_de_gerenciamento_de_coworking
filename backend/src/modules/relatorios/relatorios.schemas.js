const { z } = require('zod');

// Data no formato AAAA-MM-DD. Período é opcional: o service aplica um
// padrão (últimos 30 dias) quando não vem nada.
const data = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use uma data no formato AAAA-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Data inválida');

const ocupacaoQuery = z
  .object({
    inicio: data.optional(),
    fim: data.optional(),
  })
  .refine((d) => !d.inicio || !d.fim || d.inicio <= d.fim, {
    error: 'A data inicial não pode ser depois da final',
    path: ['inicio'],
  });

module.exports = { ocupacaoQuery };
