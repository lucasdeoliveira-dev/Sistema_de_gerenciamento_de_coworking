import { useEffect, useState } from 'react';
import { buscarCodigoCheckin } from '@/modulos/reservas/api';
import { dataHora } from '@/compartilhado/utils/formatos';
import Modal from '@/compartilhado/componentes/Modal';
import Alerta from '@/compartilhado/componentes/Alerta';
import QrCode from '@/compartilhado/componentes/QrCode';

const HORA = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' });
const formatarCodigo = (codigo) => `${codigo.slice(0, 4)}-${codigo.slice(4)}`;

export default function ModalCodigoEntrada({ reserva, aoFechar }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!reserva) return undefined;
    const controle = new AbortController();
    setDados(null);
    setErro(null);
    buscarCodigoCheckin(reserva.id, controle.signal)
      .then(setDados)
      .catch((falha) => {
        if (falha.name !== 'AbortError') setErro(falha.message);
      });
    return () => controle.abort();
  }, [reserva]);

  return (
    <Modal
      aberto={Boolean(reserva)}
      titulo="Código de entrada"
      descricao={reserva ? `${reserva.espaco_nome} · ${dataHora(reserva.inicio_em)}` : undefined}
      aoFechar={aoFechar}
      largura="pequena"
    >
      {erro && <Alerta tipo="erro">{erro}</Alerta>}
      {!dados && !erro && <p className="text-sm text-suave">Gerando o código…</p>}
      {dados && (
        <div className="flex flex-col items-center gap-4 text-center">
          {dados.checkinEm ? (
            <Alerta tipo="sucesso">Sua entrada já foi registrada em {dataHora(dados.checkinEm)}.</Alerta>
          ) : (
            <>
              <div className="rounded-xl border border-borda bg-white p-3">
                <QrCode texto={dados.codigo} rotulo={`QR Code de entrada ${formatarCodigo(dados.codigo)}`} />
              </div>
              <p className="font-mono text-3xl font-bold tracking-[0.2em]">{formatarCodigo(dados.codigo)}</p>
              <p className="text-sm text-suave">
                Mostre este QR Code na recepção ou diga o código. Ele vale das {HORA.format(new Date(dados.validoDe))}{' '}
                (15 minutos antes do início) até as {HORA.format(new Date(dados.validoAte))} do dia da reserva.
              </p>
              <p className="text-xs text-suave">O código é pessoal: não compartilhe com outras pessoas.</p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
