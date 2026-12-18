import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { anotacaoVazia, tracosValidos } from '../lib/tinta';

const ESPERA_SALVAR = 1200; // ms parado antes de salvar sozinho

// Uma anotação é de uma questão (questao_id) ou de um conteúdo de pack (pack_item_id).
const COLUNA = { questao: 'questao_id', pack: 'pack_item_id' };

async function gravar({ alvoId, coluna, texto, tracos }) {
  if (anotacaoVazia(texto, tracos)) {
    // Apagou tudo: a anotação some (não fica um card vazio em Minhas Anotações).
    return supabase.from('anotacoes').delete().eq(coluna, alvoId);
  }
  return supabase
    .from('anotacoes')
    .upsert({ [coluna]: alvoId, texto, tracos }, { onConflict: `user_id,${coluna}` });
}

// Anotação (texto + escrita à mão) do aluno para UMA questão — ou, com tipo 'pack',
// para um conteúdo de pack — com salvamento automático.
// Trocar de questão salva na hora o que estava pendente na anterior.
export function useAnotacao(alvoId, tipo = 'questao') {
  const questaoId = alvoId; // nome antigo, mantido no resto do hook
  const coluna = COLUNA[tipo] ?? COLUNA.questao;
  const [texto, setTextoState] = useState('');
  const [tracos, setTracosState] = useState([]);
  const [status, setStatus] = useState('carregando'); // carregando | salvo | pendente | salvando | erro
  const [salvoEm, setSalvoEm] = useState(null);
  const [existe, setExiste] = useState(false);

  const pendente = useRef(null); // { alvoId, coluna, texto, tracos } ainda não gravado
  const timer = useRef(null);
  const atualRef = useRef({ texto: '', tracos: [] });
  const questaoIdRef = useRef(questaoId);

  const salvarAgora = useCallback(async () => {
    clearTimeout(timer.current);
    const dados = pendente.current;
    if (!dados) return;
    pendente.current = null;
    setStatus('salvando');
    const { error } = await gravar(dados);
    if (error) {
      console.error('Erro ao salvar anotação:', error);
      if (!pendente.current) pendente.current = dados; // tenta de novo na próxima mudança
      setStatus('erro');
      return;
    }
    if (dados.alvoId === questaoIdRef.current) {
      setExiste(!anotacaoVazia(dados.texto, dados.tracos));
      setSalvoEm(new Date());
      setStatus(pendente.current ? 'pendente' : 'salvo');
    }
  }, []);

  // Carrega a anotação da questão (e salva a da questão anterior, se ficou algo pendente).
  useEffect(() => {
    questaoIdRef.current = questaoId;
    if (pendente.current) salvarAgora();
    setTextoState('');
    setTracosState([]);
    atualRef.current = { texto: '', tracos: [] };
    setExiste(false);
    setSalvoEm(null);
    if (!questaoId) return;

    let ativo = true;
    setStatus('carregando');
    supabase
      .from('anotacoes')
      .select('texto, tracos, updated_at')
      .eq(coluna, questaoId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) {
          console.error('Erro ao carregar anotação:', error);
          setStatus('erro');
          return;
        }
        const t = data?.texto ?? '';
        const tr = tracosValidos(data?.tracos);
        atualRef.current = { texto: t, tracos: tr };
        setTextoState(t);
        setTracosState(tr);
        setExiste(!!data && !anotacaoVazia(t, tr));
        setSalvoEm(data?.updated_at ? new Date(data.updated_at) : null);
        setStatus('salvo');
      });
    return () => { ativo = false; };
  }, [questaoId, coluna, salvarAgora]);

  // Saiu da tela: grava o que faltou.
  useEffect(() => () => { if (pendente.current) salvarAgora(); }, [salvarAgora]);

  const agendar = (novo) => {
    atualRef.current = novo;
    pendente.current = { alvoId: questaoIdRef.current, coluna, ...novo };
    setStatus('pendente');
    clearTimeout(timer.current);
    timer.current = setTimeout(salvarAgora, ESPERA_SALVAR);
  };

  const setTexto = (t) => {
    setTextoState(t);
    agendar({ ...atualRef.current, texto: t });
  };

  const setTracos = (tr) => {
    setTracosState(tr);
    agendar({ ...atualRef.current, tracos: tr });
  };

  return {
    texto, setTexto, tracos, setTracos,
    status, salvoEm, existe: existe || !anotacaoVazia(texto, tracos),
    salvarAgora,
    pronto: status !== 'carregando',
  };
}

// Todas as anotações do aluno, com a questão junto (para a página Minhas Anotações).
export function useMinhasAnotacoes() {
  const [anotacoes, setAnotacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from('anotacoes')
      .select('id, questao_id, pack_item_id, texto, tracos, updated_at, questoes (*), pack_itens (id, titulo, tipo, pack_price_id)')
      .order('updated_at', { ascending: false });
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    setAnotacoes(
      (data ?? [])
        // questão apagada some; conteúdo de pack fica (mesmo com o pack expirado, a anotação é do aluno)
        .filter((a) => a.questoes || a.pack_item_id)
        .map((a) => ({ ...a, tracos: tracosValidos(a.tracos) }))
        .filter((a) => !anotacaoVazia(a.texto, a.tracos))
    );
    setLoading(false);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  return { anotacoes, loading, error, recarregar: carregar };
}
