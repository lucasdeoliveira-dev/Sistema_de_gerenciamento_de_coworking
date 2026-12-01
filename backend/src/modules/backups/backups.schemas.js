const { z } = require('zod');

const listarQuery = z.object({
  pagina: z.coerce.number({ error: 'pagina deve ser um número' }).int().min(1).default(1),
  porPagina: z.coerce.number({ error: 'porPagina deve ser um número' }).int().min(1).max(50).default(20),
});

const PASTA_PRINCIPAL = 'C:\\backup';
const PARTE_VALIDA = /^[^<>:"/\\|?*\u0000-\u001f]+$/;

function normalizarPasta(valor) {
  if (valor === null) return null;
  if (typeof valor !== 'string') return valor;
  const limpo = valor
    .trim()
    .replace(/\//g, '\\')
    .replace(/\\{2,}/g, '\\')
    .replace(/\\+$/, '');
  if (limpo === '') return null;
  return limpo.replace(/^([a-z]):/, (_, letra) => `${letra.toUpperCase()}:`);
}

const partes = (pasta) => pasta.split('\\').slice(1);

const pastaAdicional = z.preprocess(
  normalizarPasta,
  z
    .string({ error: 'Informe o caminho da pasta ou deixe em branco' })
    .max(240, 'O caminho pode ter no máximo 240 caracteres')
    .regex(/^[A-Z]:(\\|$)/, 'Informe o caminho completo, começando pelo disco (ex.: C:\\Backups\\SGEC)')
    .regex(/^C:/, 'Só dá para usar pastas do disco C:, que é o disco ligado ao serviço de backup')
    .refine((pasta) => partes(pasta).length > 0, 'Escolha uma pasta dentro do disco C:, não a raiz do disco')
    .refine(
      (pasta) => partes(pasta).every((parte) => PARTE_VALIDA.test(parte) && parte !== '.' && parte !== '..'),
      'O caminho tem caracteres que o Windows não aceita em nomes de pasta (< > : " | ? * ou ..)',
    )
    .refine(
      (pasta) => pasta.toLowerCase() !== PASTA_PRINCIPAL.toLowerCase(),
      'Essa já é a pasta principal. Escolha outra pasta para a cópia',
    )
    .nullable(),
);

const configuracaoSchema = z.object({ pastaAdicional });

module.exports = { listarQuery, configuracaoSchema, PASTA_PRINCIPAL, normalizarPasta };
