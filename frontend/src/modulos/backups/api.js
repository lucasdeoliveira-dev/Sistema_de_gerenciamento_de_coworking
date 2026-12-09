import { api } from '@/compartilhado/api/cliente';

export const listarBackups = (filtros, sinal) => api('/backups', { consulta: filtros, sinal });

export const solicitarBackup = () => api('/backups', { metodo: 'POST' });

export const buscarConfiguracaoBackup = (sinal) => api('/backups/configuracao', { sinal });

export const salvarPastaAdicional = (pastaAdicional) =>
  api('/backups/configuracao', { metodo: 'PUT', corpo: { pastaAdicional } });
