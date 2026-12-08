import { useEffect, useMemo, useRef } from 'react';
import { caminhoDoTraco, pontosDoTraco } from '../lib/tinta';

// Miniatura da escrita à mão (usada em Minhas Anotações). Desenha os traços
// guardados direto num canvas pequeno, recortado em volta do que foi escrito.
export default function MiniaturaTracos({ tracos, largura = 120, alturaMax = 150, className = '' }) {
  const ref = useRef(null);

  const recorte = useMemo(() => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const t of tracos) {
      for (const [x, y] of pontosDoTraco(t)) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y);
        x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
    }
    if (!Number.isFinite(x0)) return null;
    const margem = 40;
    const w = Math.max(x1 - x0 + margem * 2, 300);
    const h = Math.max(y1 - y0 + margem * 2, 200);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const escala = Math.min(largura / w, alturaMax / h);
    return { x: cx - w / 2, y: cy - h / 2, w, h, escala };
  }, [tracos, largura, alturaMax]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !recorte) return;
    const dpr = window.devicePixelRatio || 1;
    const { x, y, w, h, escala } = recorte;
    cv.width = Math.round(w * escala * dpr);
    cv.height = Math.round(h * escala * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr * escala, 0, 0, dpr * escala, -x * dpr * escala, -y * dpr * escala);
    for (const t of tracos) {
      ctx.fillStyle = t.c || '#0F172A';
      ctx.fill(new Path2D(caminhoDoTraco(t)));
    }
  }, [tracos, recorte]);

  if (!recorte) return null;
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Miniatura da anotação escrita à mão"
      className={`rounded-lg border border-orange-200 bg-white ${className}`}
      style={{ width: recorte.w * recorte.escala, height: recorte.h * recorte.escala }}
    />
  );
}
