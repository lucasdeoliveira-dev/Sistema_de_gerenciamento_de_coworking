import { api } from '@/compartilhado/api/cliente';

export const listarReservas = (filtros, sinal) => api('/reservas', { consulta: filtros, sinal });

export const criarReserva = (dados) => api('/reservas', { metodo: 'POST', corpo: dados });
