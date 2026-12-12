// Escrita à mão do caderno de anotações.
//
// Os traços ficam guardados numa "folha" de tamanho fixo (FOLHA.w x FOLHA.h),
// independente da tela. Assim a anotação feita no celular aparece igual no
// computador e no tablet: só muda a escala na hora de desenhar.
//
// Formato de um traço (é o que vai para a coluna anotacoes.tracos):
//   { c: '#0F172A', w: 6, s: true, p: [x, y, pressao, x, y, pressao, ...] }
//   c = cor, w = espessura, s = simular pressão (dedo/mouse; a caneta manda a pressão real)
import { getStroke } from 'perfect-freehand';

export const FOLHA = { w: 1000, h: 1300 };
export const PAUTA = 50; // distância entre as linhas do caderno

// Folha pautada simples: fundo levemente off-white, linhas azul-claras e margem vermelha.
// As mesmas cores são usadas no fundo da aba "Digitar" (ver PAPEL_CSS).
export const PAPEL = {
  fundo: '#F7F5F6',
  linha: '#A3C6CE',
  margem: '#C8424C',
  margemX: 100,
  primeiraLinha: 40,
};

export function desenharPapel(ctx) {
  const { w, h } = FOLHA;
  ctx.fillStyle = PAPEL.fundo;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PAPEL.linha;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = PAPEL.primeiraLinha; y < h; y += PAUTA) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.strokeStyle = PAPEL.margem;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(PAPEL.margemX, 0);
  ctx.lineTo(PAPEL.margemX, h);
  ctx.stroke();
}

// Mesmo papel em CSS, para o fundo do texto digitado.
// alturaLinha precisa ser igual ao line-height do texto; as linhas rolam junto com o texto.
export function papelCss(alturaLinha = 28, margemPx = 40, topo = 8) {
  return {
    backgroundColor: PAPEL.fundo,
    backgroundImage: [
      `linear-gradient(to right, transparent ${margemPx - 1}px, ${PAPEL.margem} ${margemPx - 1}px, ${PAPEL.margem} ${margemPx + 1}px, transparent ${margemPx + 1}px)`,
      `linear-gradient(to bottom, transparent ${alturaLinha - 1}px, ${PAPEL.linha} ${alturaLinha - 1}px)`,
    ].join(', '),
    backgroundSize: `100% 100%, 100% ${alturaLinha}px`,
    backgroundPosition: `0 0, 0 ${topo}px`,
    backgroundRepeat: 'no-repeat, repeat-y',
    backgroundAttachment: 'local',
    lineHeight: `${alturaLinha}px`,
    paddingTop: `${topo}px`,
    paddingLeft: `${margemPx + 12}px`,
  };
}

export const CORES = [
  { valor: '#0F172A', nome: 'Preto' },
  { valor: '#2563EB', nome: 'Azul' },
  { valor: '#DC2626', nome: 'Vermelho' },
  { valor: '#16A34A', nome: 'Verde' },
];

export const ESPESSURAS = [
  { valor: 5, nome: 'Fina' },
  { valor: 9, nome: 'Média' },
  { valor: 15, nome: 'Grossa' },
];

const arred = (n, casas) => {
  const f = 10 ** casas;
  return Math.round(n * f) / f;
};

// Ponto da tela (já convertido para a folha) -> números enxutos para guardar.
export function pontoCompacto(x, y, pressao) {
  return [
    arred(Math.min(Math.max(x, 0), FOLHA.w), 1),
    arred(Math.min(Math.max(y, 0), FOLHA.h), 1),
    arred(pressao ?? 0.5, 2),
  ];
}

export function pontosDoTraco(traco) {
  const p = traco?.p ?? [];
  const pts = [];
  for (let i = 0; i + 1 < p.length; i += 3) {
    pts.push([p[i], p[i + 1], p[i + 2] ?? 0.5]);
  }
  return pts;
}

export function opcoesTraco(traco, finalizado = true) {
  return {
    size: traco.w ?? 7,
    thinning: traco.s ? 0.5 : 0.6,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: !!traco.s,
    last: finalizado,
  };
}

const media = (a, b) => (a + b) / 2;

// Contorno do traço (polígono do perfect-freehand) -> caminho SVG.
export function caminhoDoContorno(pontos) {
  const n = pontos.length;
  if (n < 4) return '';
  let a = pontos[0];
  let b = pontos[1];
  const c = pontos[2];
  let r = `M${a[0].toFixed(2)},${a[1].toFixed(2)} Q${b[0].toFixed(2)},${b[1].toFixed(2)} ${media(b[0], c[0]).toFixed(2)},${media(b[1], c[1]).toFixed(2)} T`;
  for (let i = 2; i < n - 1; i++) {
    a = pontos[i];
    b = pontos[i + 1];
    r += `${media(a[0], b[0]).toFixed(2)},${media(a[1], b[1]).toFixed(2)} `;
  }
  return r + 'Z';
}

export function caminhoDoTraco(traco, finalizado = true) {
  const pts = pontosDoTraco(traco);
  if (!pts.length) return '';
  return caminhoDoContorno(getStroke(pts, opcoesTraco(traco, finalizado)));
}

// Distância de um ponto até um segmento.
function distSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// A borracha apaga o traço inteiro que ela encostar.
export function tracoTocado(traco, x, y, raio) {
  const pts = pontosDoTraco(traco);
  const alcance = raio + (traco.w ?? 7) / 2;
  if (pts.length === 1) return Math.hypot(pts[0][0] - x, pts[0][1] - y) <= alcance;
  for (let i = 0; i < pts.length - 1; i++) {
    if (distSegmento(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= alcance) return true;
  }
  return false;
}

export function anotacaoVazia(texto, tracos) {
  return !(texto ?? '').trim() && !(tracos ?? []).length;
}

// Só aceita do banco o que tem cara de traço (protege contra lixo na coluna).
export function tracosValidos(valor) {
  if (!Array.isArray(valor)) return [];
  return valor.filter((t) => t && Array.isArray(t.p) && t.p.length >= 3 && t.p.every((n) => typeof n === 'number'));
}

// Desenha a folha num <canvas>. escala = pixels de tela por unidade da folha.
const cachePath = new WeakMap();
export function desenharFolha(ctx, tracos, { escala, dpr = 1, pauta = true, atual = null }) {
  const W = FOLHA.w * escala;
  const H = FOLHA.h * escala;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  ctx.setTransform(dpr * escala, 0, 0, dpr * escala, 0, 0);
  if (pauta) desenharPapel(ctx);

  for (const t of tracos) {
    let p = cachePath.get(t);
    if (!p) {
      p = new Path2D(caminhoDoTraco(t));
      cachePath.set(t, p);
    }
    ctx.fillStyle = t.c || '#0F172A';
    ctx.fill(p);
  }
  if (atual && atual.p.length) {
    ctx.fillStyle = atual.c || '#0F172A';
    ctx.fill(new Path2D(caminhoDoTraco(atual, false)));
  }
}
