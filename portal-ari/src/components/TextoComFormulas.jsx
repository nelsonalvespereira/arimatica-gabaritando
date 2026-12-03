import React, { useMemo } from 'react';
import katex from 'katex';
import { separarFormulas, separarIndices } from '../lib/formulas';

// Mostra texto com fórmulas em LaTeX (KaTeX), para Física, Química e Matemática.
//
// Como escrever no cadastro da questão:
//   $x^2 + y^2 = r^2$          → fórmula na linha do texto
//   $$\int_0^1 x\,dx$$          → fórmula em destaque, numa linha só dela
//   \( ... \) e \[ ... \]      → mesma coisa, forma alternativa
//   2^2  x^{n+1}  H_{2}O       → expoente/índice simples, sem precisar de $
//
// Para não confundir com dinheiro ("R$ 10"), o $ só abre fórmula se vier colado
// no conteúdo ($x$, e não "$ 10") e não vier logo depois de "R". Para escrever um
// cifrão de verdade dentro de uma fórmula, use \$.

const cache = new Map();

function renderizar(tex, display) {
  const chave = `${display ? 'D' : 'I'}${tex}`;
  if (cache.has(chave)) return cache.get(chave);
  let html;
  try {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' });
  } catch {
    html = null;
  }
  if (cache.size > 500) cache.clear();
  cache.set(chave, html);
  return html;
}

// Texto comum com expoentes/índices simples (2^2, x^{n+1}, H_{2}O).
function TextoComIndices({ valor }) {
  const partes = separarIndices(valor);
  if (partes.length === 1 && partes[0].tipo === 'texto') return <>{valor}</>;
  return (
    <>
      {partes.map((p, i) => {
        if (p.tipo === 'sup') return <sup key={i} className="text-[0.75em]">{p.valor}</sup>;
        if (p.tipo === 'sub') return <sub key={i} className="text-[0.75em]">{p.valor}</sub>;
        return <React.Fragment key={i}>{p.valor}</React.Fragment>;
      })}
    </>
  );
}

export default function TextoComFormulas({ texto }) {
  const partes = useMemo(() => (typeof texto === 'string' ? separarFormulas(texto) : null), [texto]);
  if (texto === null || texto === undefined || texto === '') return null;
  if (!partes) return <>{String(texto)}</>;
  if (partes.length === 1 && partes[0].tipo === 'texto') return <TextoComIndices valor={partes[0].valor} />;

  return (
    <>
      {partes.map((p, idx) => {
        if (p.tipo === 'texto') return <TextoComIndices key={idx} valor={p.valor} />;
        const html = renderizar(p.valor, p.tipo === 'display');
        if (!html) return <code key={idx}>{p.valor}</code>;
        return p.tipo === 'display' ? (
          <span key={idx} className="formula-display" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <span key={idx} className="formula-inline" dangerouslySetInnerHTML={{ __html: html }} />
        );
      })}
    </>
  );
}
