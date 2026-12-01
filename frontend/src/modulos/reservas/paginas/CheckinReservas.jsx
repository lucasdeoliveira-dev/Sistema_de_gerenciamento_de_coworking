import { useCallback, useState } from 'react';
import { registrarCheckin } from '@/modulos/reservas/api';
import { dataHora } from '@/compartilhado/utils/formatos';
import CabecalhoPagina from '@/compartilhado/componentes/CabecalhoPagina';
import Campo from '@/compartilhado/componentes/Campo';
import Botao from '@/compartilhado/componentes/Botao';
import Alerta from '@/compartilhado/componentes/Alerta';
import Secao from '@/compartilhado/componentes/Secao';
import LeitorQr from '@/modulos/reservas/componentes/LeitorQr';

const HORA = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' });
const limpar = (texto) =>
  String(texto ?? '')
    .toUpperCase()
    .replace(/[\s-]/g, '');

export default function CheckinReservas() {
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  const [registrada, setRegistrada] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [camera, setCamera] = useState(false);

  const enviar = useCallback(async (valor) => {
    const limpo = limpar(valor);
    setErro(null);
    setRegistrada(null);
    if (!/^[A-Z2-9]{8}$/.test(limpo)) {
      setErro('O código tem 8 letras e números, por exemplo ABCD-2345.');
      return;
    }
    setEnviando(true);
    try {
      const reserva = await registrarCheckin(limpo);
      setRegistrada(reserva);
      setHistorico((atual) => [reserva, ...atual.filter((item) => item.id !== reserva.id)].slice(0, 10));
      setCodigo('');
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setEnviando(false);
    }
  }, []);

  function enviarFormulario(evento) {
    evento.preventDefault();
    enviar(codigo);
  }

  const lerDaCamera = useCallback(
    (texto) => {
      setCamera(false);
      setCodigo(texto);
      enviar(texto);
    },
    [enviar],
  );

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Check-in"
        descricao="Registre a chegada de quem tem reserva aprovada: leia o QR Code com a câmera ou digite o código de 8 caracteres."
      />

      <Secao
        titulo="Registrar entrada"
        descricao="A entrada abre 15 minutos antes do início e fecha no fim da reserva."
      >
        <form onSubmit={enviarFormulario} className="flex flex-wrap items-end gap-3">
          <Campo
            rotulo="Código de entrada"
            name="codigo"
            value={codigo}
            onChange={(evento) => setCodigo(evento.target.value.toUpperCase())}
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABCD-2345"
            className="w-56 [&_input]:font-mono [&_input]:tracking-widest"
            autoFocus
          />
          <Botao type="submit" carregando={enviando}>
            Registrar entrada
          </Botao>
          <Botao variante="secundario" onClick={() => setCamera((atual) => !atual)}>
            {camera ? 'Fechar câmera' : 'Ler QR Code'}
          </Botao>
        </form>

        {camera && <LeitorQr aoLer={lerDaCamera} />}

        {erro && <Alerta tipo="erro">{erro}</Alerta>}
        {registrada && (
          <Alerta tipo="sucesso" titulo="Entrada registrada">
            {registrada.solicitante_nome} · {registrada.espaco_nome} · {dataHora(registrada.inicio_em)} até{' '}
            {HORA.format(new Date(registrada.fim_em))}
          </Alerta>
        )}
      </Secao>

      {historico.length > 0 && (
        <Secao titulo="Entradas registradas agora" descricao="Só nesta tela; o registro completo fica em Reservas.">
          <ul className="divide-y divide-borda">
            {historico.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>
                  <strong>{item.solicitante_nome}</strong> · {item.espaco_nome}
                </span>
                <span className="text-suave">entrou às {HORA.format(new Date(item.checkin_em))}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </div>
  );
}
