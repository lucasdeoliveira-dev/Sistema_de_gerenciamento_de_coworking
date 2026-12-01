import { PERFIS, EQUIPE, GESTAO } from '@/compartilhado/config/perfis';

export const MENU = [
  { rotulo: 'Início', para: '/', perfis: null },
  {
    rotulo: 'Espaços',
    para: '/espacos',
    perfis: null,
    descricao: 'Coworking, laboratórios e salas, com os horários de funcionamento.',
  },
  {
    rotulo: 'Reservas',
    para: '/reservas',
    perfis: null,
    descricao: 'Solicitar horários e acompanhar o status das suas reservas.',
  },
  {
    rotulo: 'Aprovação e acesso',
    para: '/aprovacao-reservas',
    perfis: GESTAO,
    descricao: 'Analisar, aprovar ou negar solicitações de reserva.',
  },
  {
    rotulo: 'Check-in',
    para: '/checkin',
    perfis: EQUIPE,
    descricao: 'Registrar a chegada de quem tem reserva aprovada, lendo o QR Code ou digitando o código.',
  },
  {
    rotulo: 'Relatórios',
    para: '/relatorios',
    perfis: GESTAO,
    descricao: 'Taxa de ocupação, horas de uso, horários de pico e perfil de quem solicita.',
  },
  {
    rotulo: 'Usuários',
    para: '/admin/usuarios',
    perfis: [PERFIS.ADMIN],
    descricao: 'Criar contas da equipe, definir perfis e desativar quem não usa mais o sistema.',
  },
  {
    rotulo: 'Backups',
    para: '/admin/backups',
    perfis: [PERFIS.ADMIN],
    descricao: 'Ver as cópias de segurança do banco e pedir um backup na hora.',
  },
  {
    rotulo: 'Meu perfil',
    para: '/meu-perfil',
    perfis: null,
    descricao: 'Atualizar seus dados, trocar a senha e ver em quais aparelhos você está conectado.',
  },
];

export const AREAS_EM_CONSTRUCAO = [];

export const itensVisiveis = (perfil) => MENU.filter((item) => !item.perfis || item.perfis.includes(perfil));
