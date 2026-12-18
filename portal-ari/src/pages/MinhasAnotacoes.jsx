import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { NotebookPen, Loader2, Search, X, ChevronRight, Package } from 'lucide-react';
import Sidebar from './Sidebar';
import QuestaoPreviewCard from '../components/QuestaoPreviewCard';
import PainelAnotacoes from '../components/PainelAnotacoes';
import MiniaturaTracos from '../components/MiniaturaTracos';
import { useAnotacao, useMinhasAnotacoes } from '../hooks/useAnotacoes';
import { blocosParaTexto } from '../lib/blocos';

const semAcento = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function textoDaQuestao(q) {
  if (q?.enunciado) return q.enunciado;
  if (Array.isArray(q?.blocos_enunciado)) return blocosParaTexto(q.blocos_enunciado);
  return '';
}

const PACKS = '__packs__'; // filtro "Packs"
const TIPO_PACK = { aulao: 'Aulão', questoes: 'Lista de questões', live: 'Live' };

// Texto usado na busca e no card, para questão ou conteúdo de pack.
function descricao(a) {
  if (a.questoes) return textoDaQuestao(a.questoes) || 'Questão';
  return a.pack_itens?.titulo || 'Conteúdo de pack';
}

function dataCurta(iso) {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hoje.toDateString()) return `Hoje, ${hora}`;
  if (d.toDateString() === ontem.toDateString()) return `Ontem, ${hora}`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

export default function MinhasAnotacoes() {
  const { anotacoes, loading, error, recarregar } = useMinhasAnotacoes();
  const [busca, setBusca] = useState('');
  const [assunto, setAssunto] = useState('');
  const [aberta, setAberta] = useState(null); // a anotação aberta (de questão ou de pack)
  const [painelAberto, setPainelAberto] = useState(true);
  const ehPack = !!aberta?.pack_item_id;
  const anotacao = useAnotacao(aberta ? (ehPack ? aberta.pack_item_id : aberta.questoes.id) : null, ehPack ? 'pack' : 'questao');
  const questaoAberta = aberta?.questoes;

  const assuntos = useMemo(
    () => [...new Set(anotacoes.map((a) => a.questoes?.assunto).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [anotacoes]
  );
  const temPacks = anotacoes.some((a) => a.pack_item_id);

  const filtradas = useMemo(() => {
    const termo = semAcento(busca.trim());
    return anotacoes.filter((a) => {
      if (assunto === PACKS && !a.pack_item_id) return false;
      if (assunto && assunto !== PACKS && a.questoes?.assunto !== assunto) return false;
      if (!termo) return true;
      return semAcento(`${a.texto} ${a.questoes?.assunto ?? ''} ${a.questoes?.materia ?? ''} ${descricao(a)}`).includes(termo);
    });
  }, [anotacoes, busca, assunto]);

  const abrir = (a) => {
    setAberta(a);
    setPainelAberto(true);
  };

  const fechar = async () => {
    await anotacao.salvarAgora();
    setAberta(null);
    recarregar();
  };

  const chip = (ativo) =>
    `px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
      ativo ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-400'
    }`;

  return (
    <div className="flex h-screen bg-[#f3f4f6] font-sans overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 bg-orange-50 text-brand-orange rounded-xl flex items-center justify-center shrink-0">
            <NotebookPen className="w-4.5 h-4.5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 leading-tight">Minhas Anotações</h2>
            <p className="text-xs font-medium text-slate-500">
              {loading ? 'Carregando...' : `${anotacoes.length} anotaç${anotacoes.length === 1 ? 'ão' : 'ões'} no seu caderno`}
            </p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-5xl mx-auto space-y-4 pb-24 md:pb-10">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <label className="relative flex-1 max-w-md">
                <span className="sr-only">Buscar nas anotações</span>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar nas anotações..."
                  className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-2 focus:outline-brand-orange"
                />
              </label>
            </div>

            {assuntos.length + (temPacks ? 1 : 0) > 1 && (
              <div className="flex gap-2 flex-wrap">
                <button type="button" onClick={() => setAssunto('')} className={chip(!assunto)}>Todos os assuntos</button>
                {assuntos.map((a) => (
                  <button type="button" key={a} onClick={() => setAssunto(a === assunto ? '' : a)} className={chip(a === assunto)}>
                    {a}
                  </button>
                ))}
                {temPacks && (
                  <button type="button" onClick={() => setAssunto(assunto === PACKS ? '' : PACKS)} className={chip(assunto === PACKS)}>
                    Packs
                  </button>
                )}
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
                <Loader2 className="w-5 h-5 animate-spin" /> Carregando...
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl text-sm font-medium">
                Erro ao carregar: {error.message}
              </div>
            )}

            {!loading && !error && anotacoes.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                <NotebookPen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="font-bold text-slate-700 mb-1">Seu caderno ainda está vazio</h3>
                <p className="text-sm text-slate-500">
                  No Banco de Questões, toque em <b>Anotações</b> em qualquer questão para digitar ou escrever à mão o seu raciocínio. Tudo aparece aqui.
                </p>
              </div>
            )}

            {!loading && anotacoes.length > 0 && filtradas.length === 0 && (
              <p className="text-sm text-slate-500 py-8 text-center">Nenhuma anotação encontrada com esse filtro.</p>
            )}

            <div className="grid gap-3.5 grid-cols-1 md:grid-cols-2">
              {filtradas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => abrir(a)}
                  className="text-left bg-white border border-slate-200 hover:border-orange-300 rounded-2xl p-4 flex flex-col gap-2.5 transition-colors cursor-pointer shadow-2xs group"
                >
                  <span className="flex items-center justify-between gap-2 w-full">
                    <span className="flex items-center gap-1.5 flex-wrap min-w-0">
                      {a.pack_item_id ? (
                        <span className="text-xs font-bold text-white bg-slate-900 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <Package className="w-3 h-3" /> Pack · {TIPO_PACK[a.pack_itens?.tipo] ?? 'Conteúdo'}
                        </span>
                      ) : (
                        <>
                          {a.questoes.assunto && (
                            <span className="text-xs font-bold text-brand-orange bg-orange-50 px-2 py-0.5 rounded-md">{a.questoes.assunto}</span>
                          )}
                          {a.questoes.banca && (
                            <span className="text-xs font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md">
                              {a.questoes.banca}{a.questoes.ano ? ` · ${a.questoes.ano}` : ''}
                            </span>
                          )}
                        </>
                      )}
                    </span>
                    <span className="text-xs text-slate-500 shrink-0">{dataCurta(a.updated_at)}</span>
                  </span>

                  <span className="text-sm font-semibold text-slate-600 line-clamp-2">{descricao(a)}</span>

                  <span className="flex gap-3 items-start">
                    {a.texto.trim() && (
                      <span className="flex-1 min-w-0 text-sm leading-relaxed text-slate-800 bg-[#FFFBF5] border-l-[3px] border-brand-orangeLight rounded-md px-3 py-2 whitespace-pre-line line-clamp-5">
                        {a.texto}
                      </span>
                    )}
                    {a.tracos.length > 0 && (
                      <MiniaturaTracos tracos={a.tracos} largura={a.texto.trim() ? 96 : 140} className="shrink-0" />
                    )}
                  </span>

                  <span className="text-xs font-bold text-brand-orange flex items-center gap-1">
                    {a.pack_item_id ? 'Abrir anotação' : 'Abrir questão e anotação'} <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {aberta && (
        <div
          className={`fixed inset-0 z-30 flex items-start justify-center p-4 py-8 bg-slate-900/40 backdrop-blur-sm overflow-y-auto ${painelAberto ? 'md:pr-[480px]' : ''}`}
          onClick={fechar}
        >
          <div className="max-w-3xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end items-center gap-2">
              {!painelAberto && (
                <button
                  type="button"
                  onClick={() => setPainelAberto(true)}
                  className="h-8 px-3 bg-white rounded-full flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-brand-orange shadow-sm cursor-pointer"
                >
                  <NotebookPen className="w-4 h-4" /> Ver anotação
                </button>
              )}
              <button
                type="button"
                onClick={fechar}
                aria-label="Fechar questão"
                className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shadow-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {questaoAberta ? (
              <QuestaoPreviewCard
                materia={questaoAberta.materia}
                assunto={questaoAberta.assunto}
                dificuldade={questaoAberta.dificuldade}
                enunciado={questaoAberta.enunciado}
                blocosEnunciado={questaoAberta.blocos_enunciado}
                blocosEnunciadoInferior={questaoAberta.blocos_enunciado_inferior}
                imagemUrl={questaoAberta.imagem_url}
                alternativas={questaoAberta.alternativas || []}
                respostaCorreta={questaoAberta.resposta_correta}
                comentario={questaoAberta.comentario}
                resolucaoVideoUrl={questaoAberta.video_resolucao_url || questaoAberta.resolucao_video_url}
              />
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <p className="text-xs font-bold text-brand-orange uppercase tracking-wider flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" /> Pack · {TIPO_PACK[aberta.pack_itens?.tipo] ?? 'Conteúdo'}
                </p>
                <h3 className="text-lg font-black text-slate-900 mt-1">{aberta.pack_itens?.titulo || 'Conteúdo de pack'}</h3>
                {aberta.pack_itens?.pack_price_id ? (
                  <Link
                    to={`/pack/${encodeURIComponent(aberta.pack_itens.pack_price_id)}`}
                    onClick={() => anotacao.salvarAgora()}
                    className="inline-flex items-center gap-1 mt-3 text-sm font-bold text-brand-orange hover:underline"
                  >
                    Abrir no pack <ChevronRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <p className="text-sm text-slate-500 mt-2">O acesso a este pack terminou, mas sua anotação continua guardada aqui.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {aberta && painelAberto && (
        <PainelAnotacoes
          anotacao={anotacao}
          questaoId={ehPack ? `pack-${aberta.pack_item_id}` : aberta.questoes.id}
          titulo={ehPack ? `Anotações: ${aberta.pack_itens?.titulo || 'conteúdo do pack'}` : undefined}
          onFechar={() => setPainelAberto(false)}
          flutuante
          mostrarLinkLista={false}
        />
      )}
    </div>
  );
}
