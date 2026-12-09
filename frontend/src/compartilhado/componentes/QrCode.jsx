import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

const MARGEM = 2;

export default function QrCode({ texto, rotulo, tamanho = 224 }) {
  const desenho = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    const modulos = qr.getModuleCount();
    let caminho = '';
    for (let linha = 0; linha < modulos; linha++) {
      for (let coluna = 0; coluna < modulos; coluna++) {
        if (qr.isDark(linha, coluna)) caminho += `M${coluna + MARGEM} ${linha + MARGEM}h1v1h-1z`;
      }
    }
    return { caminho, lado: modulos + MARGEM * 2 };
  }, [texto]);

  return (
    <svg
      role="img"
      aria-label={rotulo}
      width={tamanho}
      height={tamanho}
      viewBox={`0 0 ${desenho.lado} ${desenho.lado}`}
      shapeRendering="crispEdges"
      className="rounded-lg"
    >
      <rect width="100%" height="100%" fill="#ffffff" />
      <path d={desenho.caminho} fill="#000000" />
    </svg>
  );
}
