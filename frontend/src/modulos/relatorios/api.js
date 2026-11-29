import { api } from '@/compartilhado/api/cliente';

export const obterOcupacao = (filtros, sinal) => api('/relatorios/ocupacao', { consulta: filtros, sinal });
