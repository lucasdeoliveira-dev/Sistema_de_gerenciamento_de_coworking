const { z } = require('zod');

// Data no formato AAAA-MM-DD. Período é opcional: o service aplica um
// padrão (últimos 30 dias) quando não vem nada.
const MAX_DIAS = 366;

function dataReal(valor) {
  const [ano, mes, dia] = valor.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return ano >= 2000 && d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

const data = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use uma data no formato AAAA-MM-DD')
  .refine(dataReal, 'Data inválida');

const ocupacaoQuery = z
  .object({
    inicio: data.optional(),
    fim: data.optional(),
  })
  .refine((d) => !d.inicio || !d.fim || d.inicio <= d.fim, {
    error: 'A data inicial não pode ser depois da final',
    path: ['inicio'],
  })
  .refine((d) => !d.inicio || !d.fim || (Date.parse(d.fim) - Date.parse(d.inicio)) / 86_400_000 < MAX_DIAS, {
    error: `O período pode ter no máximo ${MAX_DIAS} dias`,
    path: ['fim'],
  });

module.exports = { ocupacaoQuery };
