import React from 'react';
import { NotebookPen } from 'lucide-react';

// Botão que abre/fecha o bloquinho de anotações. A bolinha laranja indica que já tem anotação.
// escuro = para telas de fundo escuro (packs, simulado personalizado).
export default function BotaoAnotacoes({ aberto, onClick, temAnotacao, escuro = false, className = '' }) {
  const cores = aberto
    ? 'border-brand-orange bg-orange-50 text-brand-orange'
    : escuro
      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-brand-orange hover:text-white'
      : 'border-slate-200 bg-white text-slate-600 hover:border-brand-orange hover:text-brand-orange';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aberto}
      title="Minhas anotações"
      className={`h-9 px-3 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${cores} ${className}`}
    >
      <NotebookPen className="w-4 h-4" /> Anotações
      {temAnotacao && <span className="w-2 h-2 rounded-full bg-brand-orange" aria-label="(tem anotação)" />}
    </button>
  );
}
