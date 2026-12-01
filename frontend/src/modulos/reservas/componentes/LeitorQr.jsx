import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import Alerta from '@/compartilhado/componentes/Alerta';

const INTERVALO_MS = 150;

function mensagemDoErro(erro) {
  if (erro?.name === 'NotAllowedError')
    return 'O navegador bloqueou a câmera. Permita o acesso no cadeado da barra de endereço.';
  if (erro?.name === 'NotFoundError') return 'Nenhuma câmera foi encontrada neste aparelho.';
  return 'Não foi possível abrir a câmera. Digite o código no campo acima.';
}

export default function LeitorQr({ aoLer }) {
  const video = useRef(null);
  const tela = useRef(null);
  const aoLerAtual = useRef(aoLer);
  const [erro, setErro] = useState(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    aoLerAtual.current = aoLer;
  }, [aoLer]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setErro('A câmera só funciona em https:// ou no próprio computador (localhost). Digite o código no campo acima.');
      return undefined;
    }

    let fluxo = null;
    let temporizador = null;
    let ativo = true;

    function ler() {
      const elemento = video.current;
      if (!ativo || !elemento) return;
      if (elemento.readyState >= elemento.HAVE_ENOUGH_DATA && elemento.videoWidth > 0) {
        const largura = elemento.videoWidth;
        const altura = elemento.videoHeight;
        const canvas = tela.current;
        canvas.width = largura;
        canvas.height = altura;
        const contexto = canvas.getContext('2d', { willReadFrequently: true });
        contexto.drawImage(elemento, 0, 0, largura, altura);
        const imagem = contexto.getImageData(0, 0, largura, altura);
        const resultado = jsQR(imagem.data, largura, altura, { inversionAttempts: 'dontInvert' });
        if (resultado?.data) {
          ativo = false;
          aoLerAtual.current(resultado.data);
          return;
        }
      }
      temporizador = setTimeout(ler, INTERVALO_MS);
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((recebido) => {
        if (!ativo) {
          recebido.getTracks().forEach((trilha) => trilha.stop());
          return;
        }
        fluxo = recebido;
        video.current.srcObject = recebido;
        return video.current.play().then(() => {
          setPronto(true);
          ler();
        });
      })
      .catch((falha) => {
        if (ativo) setErro(mensagemDoErro(falha));
      });

    return () => {
      ativo = false;
      clearTimeout(temporizador);
      fluxo?.getTracks().forEach((trilha) => trilha.stop());
    };
  }, []);

  if (erro) return <Alerta tipo="aviso">{erro}</Alerta>;

  return (
    <div className="space-y-2">
      <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-xl border border-borda bg-black">
        <video ref={video} muted playsInline className="h-full w-full object-cover" aria-label="Imagem da câmera" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[15%] rounded-xl border-4 border-white/80"
        />
      </div>
      <canvas ref={tela} hidden />
      <p className="text-center text-sm text-suave" aria-live="polite">
        {pronto ? 'Aponte a câmera para o QR Code da pessoa.' : 'Abrindo a câmera…'}
      </p>
    </div>
  );
}
