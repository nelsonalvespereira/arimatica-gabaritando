import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PenLine, Eraser, Undo2, Redo2, Trash2 } from 'lucide-react';
import { FOLHA, CORES, ESPESSURAS, desenharFolha, pontoCompacto, tracoTocado } from '../lib/tinta';

// Folha pautada para escrever à mão (dedo, caneta do tablet ou mouse).
// - Pointer Events: um código só para toque, caneta e mouse.
// - Apoio da mão: se o aluno usar caneta, toques de dedo são ignorados.
// - A caneta manda a pressão real; dedo e mouse têm pressão simulada.
// tracos/onChange: lista de traços controlada pelo componente pai (que salva).
export default function QuadroEscrita({ tracos, onChange }) {
  const caixaRef = useRef(null);
  const canvasRef = useRef(null);
  const [escala, setEscala] = useState(0);
  const [ferramenta, setFerramenta] = useState('caneta');
  const [cor, setCor] = useState(CORES[0].valor);
  const [espessura, setEspessura] = useState(ESPESSURAS[1].valor);
  const [pilhas, setPilhas] = useState({ d: 0, r: 0 }); // tamanho do desfazer/refazer (para os botões)

  const atual = useRef(null); // traço sendo desenhado agora
  const ponteiro = useRef(null); // id do dedo/caneta que está desenhando
  const usouCaneta = useRef(false);
  const desfazer = useRef([]);
  const refazer = useRef([]);
  const tracosRef = useRef(tracos);
  const quadro = useRef(0);
  useLayoutEffect(() => { tracosRef.current = tracos; }, [tracos]);
  const contarPilhas = () => setPilhas({ d: desfazer.current.length, r: refazer.current.length });

  // Encaixa a folha inteira no espaço disponível (largura e altura).
  useLayoutEffect(() => {
    const el = caixaRef.current;
    if (!el) return;
    const medir = () => {
      const { width, height } = el.getBoundingClientRect();
      const e = Math.min(width / FOLHA.w, height / FOLHA.h);
      setEscala(e > 0 ? e : 0);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const redesenhar = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv || !escala) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(FOLHA.w * escala * dpr);
    const h = Math.round(FOLHA.h * escala * dpr);
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    desenharFolha(cv.getContext('2d'), tracosRef.current, { escala, dpr, atual: atual.current });
  }, [escala]);

  useEffect(() => { redesenhar(); }, [redesenhar, tracos]);

  const pedirDesenho = () => {
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(redesenhar);
  };

  const mudar = (novos) => {
    desfazer.current.push(tracosRef.current);
    if (desfazer.current.length > 100) desfazer.current.shift();
    refazer.current = [];
    tracosRef.current = novos;
    contarPilhas();
    onChange(novos);
  };

  const naFolha = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) / escala, (e.clientY - r.top) / escala];
  };

  const apagarEm = (x, y) => {
    const raio = 14;
    const restantes = tracosRef.current.filter((t) => !tracoTocado(t, x, y, raio));
    if (restantes.length !== tracosRef.current.length) {
      tracosRef.current = restantes;
      onChange(restantes);
    }
  };

  const aoApertar = (e) => {
    if (e.pointerType === 'pen') usouCaneta.current = true;
    if (e.pointerType === 'touch' && usouCaneta.current) return; // palma da mão
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (ponteiro.current !== null) return;
    e.preventDefault();
    ponteiro.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const [x, y] = naFolha(e);
    if (ferramenta === 'borracha') {
      // guarda o estado de antes para o "desfazer" voltar a borrachada inteira
      desfazer.current.push(tracosRef.current);
      refazer.current = [];
      apagarEm(x, y);
      return;
    }
    const comPressao = e.pointerType === 'pen' && e.pressure > 0;
    atual.current = { c: cor, w: espessura, s: !comPressao, p: pontoCompacto(x, y, comPressao ? e.pressure : 0.5) };
    pedirDesenho();
  };

  const aoMover = (e) => {
    if (e.pointerId !== ponteiro.current) return;
    e.preventDefault();
    const eventos = e.nativeEvent.getCoalescedEvents?.() || [e];
    for (const ev of eventos.length ? eventos : [e]) {
      const [x, y] = naFolha(ev);
      if (ferramenta === 'borracha') {
        apagarEm(x, y);
      } else if (atual.current) {
        const pr = atual.current.s ? 0.5 : ev.pressure || 0.5;
        atual.current.p.push(...pontoCompacto(x, y, pr));
      }
    }
    if (ferramenta !== 'borracha') pedirDesenho();
  };

  const aoSoltar = (e) => {
    if (e.pointerId !== ponteiro.current) return;
    ponteiro.current = null;
    if (ferramenta === 'borracha') {
      // se a borracha não apagou nada, não cria um passo de desfazer à toa
      const antes = desfazer.current[desfazer.current.length - 1];
      if (antes === tracosRef.current) desfazer.current.pop();
      contarPilhas();
      return;
    }
    const t = atual.current;
    atual.current = null;
    if (t && t.p.length) mudar([...tracosRef.current, t]);
    else pedirDesenho();
  };

  const voltar = () => {
    const anterior = desfazer.current.pop();
    if (!anterior) return;
    refazer.current.push(tracosRef.current);
    tracosRef.current = anterior;
    contarPilhas();
    onChange(anterior);
  };

  const avancar = () => {
    const proximo = refazer.current.pop();
    if (!proximo) return;
    desfazer.current.push(tracosRef.current);
    tracosRef.current = proximo;
    contarPilhas();
    onChange(proximo);
  };

  const limpar = () => {
    if (!tracosRef.current.length) return;
    mudar([]);
  };

  const botao = (ativo) =>
    `h-10 min-w-10 px-2 rounded-xl flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
      ativo ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
    }`;

  return (
    <div className="flex flex-col gap-2 h-full min-h-0">
      {/* Ferramentas */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setFerramenta('caneta')} className={botao(ferramenta === 'caneta')} aria-pressed={ferramenta === 'caneta'} title="Caneta">
          <PenLine className="w-4 h-4" /> <span className="hidden sm:inline">Caneta</span>
        </button>
        <button type="button" onClick={() => setFerramenta('borracha')} className={botao(ferramenta === 'borracha')} aria-pressed={ferramenta === 'borracha'} title="Borracha (apaga o traço que encostar)">
          <Eraser className="w-4 h-4" /> <span className="hidden sm:inline">Borracha</span>
        </button>

        <span className="w-px h-6 bg-slate-200 mx-0.5" aria-hidden="true" />

        {CORES.map((c) => (
          <button
            key={c.valor}
            type="button"
            onClick={() => { setCor(c.valor); setFerramenta('caneta'); }}
            aria-label={`Cor ${c.nome}`}
            aria-pressed={cor === c.valor}
            title={c.nome}
            className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer border ${cor === c.valor ? 'border-slate-900 bg-slate-100' : 'border-transparent hover:bg-slate-100'}`}
          >
            <span className="w-5 h-5 rounded-full" style={{ background: c.valor }} />
          </button>
        ))}

        <span className="w-px h-6 bg-slate-200 mx-0.5" aria-hidden="true" />

        {ESPESSURAS.map((e) => (
          <button
            key={e.valor}
            type="button"
            onClick={() => { setEspessura(e.valor); setFerramenta('caneta'); }}
            aria-label={`Traço ${e.nome}`}
            aria-pressed={espessura === e.valor}
            title={e.nome}
            className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer border ${espessura === e.valor ? 'border-slate-900 bg-slate-100' : 'border-transparent hover:bg-slate-100'}`}
          >
            <span className="rounded-full bg-slate-800" style={{ width: e.valor + 4, height: e.valor + 4 }} />
          </button>
        ))}

        <div className="flex items-center gap-1.5 ml-auto">
          <button type="button" onClick={voltar} disabled={!pilhas.d} className={botao(false)} aria-label="Desfazer" title="Desfazer">
            <Undo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={avancar} disabled={!pilhas.r} className={botao(false)} aria-label="Refazer" title="Refazer">
            <Redo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={limpar} disabled={!tracos.length} className={botao(false)} aria-label="Limpar folha" title="Limpar folha (dá para desfazer)">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Folha */}
      <div ref={caixaRef} className="flex-1 min-h-[260px] flex items-start justify-center">
        {escala > 0 && (
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Folha para escrever à mão"
            onPointerDown={aoApertar}
            onPointerMove={aoMover}
            onPointerUp={aoSoltar}
            onPointerCancel={aoSoltar}
            onContextMenu={(e) => e.preventDefault()}
            className={`rounded-xl border border-orange-200 shadow-xs select-none ${ferramenta === 'borracha' ? 'cursor-cell' : 'cursor-crosshair'}`}
            style={{ width: FOLHA.w * escala, height: FOLHA.h * escala, touchAction: 'none' }}
          />
        )}
      </div>
    </div>
  );
}
