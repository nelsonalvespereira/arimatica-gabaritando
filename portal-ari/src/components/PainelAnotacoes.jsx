import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Type, PenLine, Loader2, Check, AlertTriangle } from 'lucide-react';
import QuadroEscrita from './QuadroEscrita';
import { papelCss } from '../lib/tinta';

function rotuloStatus(status, salvoEm) {
  if (status === 'carregando') return { icone: Loader2, texto: 'Carregando...', cor: 'text-slate-400', gira: true };
  if (status === 'salvando') return { icone: Loader2, texto: 'Salvando...', cor: 'text-slate-500', gira: true };
  if (status === 'pendente') return { icone: null, texto: 'Salvando em instantes...', cor: 'text-amber-700' };
  if (status === 'erro') return { icone: AlertTriangle, texto: 'Não salvou. Verifique a internet.', cor: 'text-red-600' };
  if (salvoEm) {
    const hora = salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return { icone: Check, texto: `Salvo às ${hora}`, cor: 'text-emerald-700' };
  }
  return { icone: null, texto: 'Salva sozinho enquanto você escreve', cor: 'text-slate-400' };
}

// O "bloquinho" do aluno para a questão aberta.
// - No computador: coluna ao lado da questão (ou gaveta à direita, com flutuante).
// - No celular: sobe de baixo para cima por cima da questão.
// anotacao = retorno do useAnotacao(questaoId) do componente pai.
export default function PainelAnotacoes({ anotacao, numero, questaoId, onFechar, flutuante = false, mostrarLinkLista = true, titulo }) {
  const [aba, setAba] = useState(() => (anotacao.tracos.length && !anotacao.texto ? 'mao' : 'texto'));
  // Anotação só com desenho: abre direto na aba de escrever à mão.
  const escolheuAba = useRef(false);
  useEffect(() => {
    if (escolheuAba.current || !anotacao.pronto) return;
    escolheuAba.current = true;
    if (anotacao.tracos.length && !anotacao.texto.trim()) setAba('mao');
  }, [anotacao.pronto, anotacao.tracos.length, anotacao.texto]);

  const st = rotuloStatus(anotacao.status, anotacao.salvoEm);
  const Icone = st.icone;

  const fechar = () => {
    anotacao.salvarAgora();
    onFechar();
  };

  const abaClasse = (ativa) =>
    `flex-1 h-10 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
      ativa ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
    }`;

  return (
    <>
      {/* fundo escuro só no celular (no computador a questão continua visível ao lado) */}
      <div
        className="fixed inset-0 z-40 bg-slate-900/40 md:hidden"
        onClick={fechar}
        aria-hidden="true"
      />
      <aside
        aria-label={titulo ?? `Minhas anotações${numero ? ` da questão ${numero}` : ''}`}
        className={`fixed inset-x-0 bottom-0 z-50 h-[85dvh] rounded-t-3xl shadow-2xl bg-[#FFFBF5] flex flex-col
          ${flutuante
            ? 'md:inset-x-auto md:right-0 md:top-0 md:h-full md:w-[460px] md:rounded-none md:border-l md:border-orange-200'
            : 'md:static md:z-auto md:h-auto md:w-[420px] lg:w-[460px] md:rounded-none md:shadow-none md:border-l md:border-orange-200 shrink-0'}`}
      >
        <span className="md:hidden self-center mt-2 w-11 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />

        <div className="px-4 md:px-5 pt-3 md:pt-5 pb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-black text-brand-orange tracking-widest">MEU BLOQUINHO</p>
            <p className="text-base font-black text-slate-900">{titulo ?? <>Resolução {numero ? ` da questão ${numero}` : ''}</>}</p>
          </div>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar anotações"
            className="w-10 h-10 -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-orange-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 md:px-5">
          <div className="flex gap-1 p-1 bg-orange-100/70 rounded-xl" role="tablist">
            <button type="button" role="tab" aria-selected={aba === 'texto'} onClick={() => { escolheuAba.current = true; setAba('texto'); }} className={abaClasse(aba === 'texto')}>
              <Type className="w-4 h-4" /> Digitar
            </button>
            <button type="button" role="tab" aria-selected={aba === 'mao'} onClick={() => { escolheuAba.current = true; setAba('mao'); }} className={abaClasse(aba === 'mao')}>
              <PenLine className="w-4 h-4" /> Escrever à mão
              {anotacao.tracos.length > 0 && aba !== 'mao' && <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 px-4 md:px-5 py-3 flex flex-col">
          {aba === 'texto' ? (
            <>
              <label htmlFor={`nota-${questaoId}`} className="text-xs font-semibold text-slate-500 mb-1.5">
                Escreva seu raciocínio, uma fórmula ou um resumo:
              </label>
              <textarea
                id={`nota-${questaoId}`}
                value={anotacao.texto}
                onChange={(e) => anotacao.setTexto(e.target.value)}
                disabled={!anotacao.pronto}
                maxLength={20000}
                placeholder="Ex.: desconto sobre desconto → multiplica os fatores (0,8 × 0,9)"
                className="flex-1 min-h-[180px] w-full resize-none rounded-md border border-slate-200 pr-3 pb-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-brand-orange disabled:opacity-60"
                style={papelCss(28, 40, 8)}
              />
            </>
          ) : anotacao.pronto ? (
            <QuadroEscrita key={questaoId} tracos={anotacao.tracos} onChange={anotacao.setTracos} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          )}
        </div>

        <div className="px-4 md:px-5 pb-4 pt-1 flex items-center justify-between gap-3 flex-wrap">
          <span className={`text-xs font-semibold flex items-center gap-1.5 ${st.cor}`} aria-live="polite">
            {Icone && <Icone className={`w-3.5 h-3.5 ${st.gira ? 'animate-spin' : ''}`} />}
            {st.texto}
          </span>
          {mostrarLinkLista && (
            <Link to="/anotacoes" onClick={() => anotacao.salvarAgora()} className="text-xs font-bold text-brand-orange hover:underline">
              Ver todas as minhas anotações →
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
