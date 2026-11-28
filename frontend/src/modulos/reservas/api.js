import { api } from '@/compartilhado/api/cliente';

export const listarReservas = (filtros, sinal) => api('/reservas', { consulta: filtros, sinal });

export const criarReserva = (dados) => api('/reservas', { metodo: 'POST', corpo: dados });

export const aprovarReserva = (id) =>
  api(`/reservas/${id}/status`, { metodo: 'PATCH', corpo: { status: 'APROVADA' } });

export const rejeitarReserva = (id, motivoRejeicao) =>
  api(`/reservas/${id}/status`, {
    metodo: 'PATCH',
    corpo: { status: 'REJEITADA', motivoRejeicao },
  });
