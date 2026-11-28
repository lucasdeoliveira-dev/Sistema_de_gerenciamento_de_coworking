const nodemailer = require('nodemailer');
const env = require('../config/env');

function formatarDataHora(valor) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(valor));
}

async function enviarDecisaoReserva({
  para,
  nome,
  espacoNome,
  inicioEm,
  fimEm,
  status,
  motivoRejeicao,
}) {
  const configuracaoCompleta =
    env.email.smtpHost &&
    env.email.smtpUser &&
    env.email.smtpPassword &&
    env.email.remetente;

  if (!configuracaoCompleta) {
    console.warn('[email] SMTP não configurado; notificação da reserva não enviada.');
    return false;
  }

  const aprovada = status === 'APROVADA';
  const decisao = aprovada ? 'aprovada' : 'recusada';
  const assunto = aprovada ? 'Sua reserva foi aprovada' : 'Sua reserva foi recusada';
  const texto = [
    `Olá, ${nome}.`,
    '',
    `Sua solicitação para o espaço ${espacoNome} foi ${decisao}.`,
    `Início: ${formatarDataHora(inicioEm)}.`,
    `Término: ${formatarDataHora(fimEm)}.`,
    ...(aprovada ? [] : ['', `Motivo da recusa: ${motivoRejeicao}`]),
  ].join('\n');

  const transportador = nodemailer.createTransport({
    host: env.email.smtpHost,
    port: env.email.smtpPort,
    secure: env.email.smtpSecure,
    auth: {
      user: env.email.smtpUser,
      pass: env.email.smtpPassword,
    },
  });

  await transportador.sendMail({
    from: env.email.remetente,
    to: para,
    subject: assunto,
    text: texto,
  });

  return true;
}

async function enviarRecuperacaoSenha({ para, nome, token, minutos }) {
  const link = `${env.frontendUrl}/redefinir-senha?token=${encodeURIComponent(token)}`;

  if (env.emProducao) {
    console.warn(`[email] envio de e-mail não configurado — recuperação para ${para} não foi enviada.`);
    return;
  }

  console.log(`[email] (desenvolvimento) Recuperação de senha para ${nome} <${para}> — válido por ${minutos} min:`);
  console.log(`[email]   ${link}`);
}

module.exports = { enviarDecisaoReserva, enviarRecuperacaoSenha };
