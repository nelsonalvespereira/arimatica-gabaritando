-- Caderno de anotações do aluno: uma anotação por aluno e por questão.
-- Idempotente: pode rodar mais de uma vez.
--
-- texto  = o que o aluno digitou
-- tracos = a escrita à mão (lista de traços em JSON; cada traço tem cor, espessura e pontos)
--
-- Privacidade: só o próprio aluno lê, cria, altera e apaga as anotações dele.
-- O user_id é sempre preenchido pelo banco (ninguém grava em nome de outro).

do $$
declare
  tipo_id text;
begin
  -- Usa o mesmo tipo da coluna questoes.id (uuid ou número), seja qual for.
  select format_type(atttypid, atttypmod) into tipo_id
    from pg_attribute
   where attrelid = 'public.questoes'::regclass and attname = 'id';

  execute format($f$
    create table if not exists public.anotacoes (
      id          bigint generated always as identity primary key,
      user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
      questao_id  %s not null references public.questoes (id) on delete cascade,
      texto       text not null default '' check (char_length(texto) <= 20000),
      tracos      jsonb not null default '[]'::jsonb
                  check (jsonb_typeof(tracos) = 'array' and pg_column_size(tracos) <= 1500000),
      created_at  timestamptz not null default now(),
      updated_at  timestamptz not null default now(),
      unique (user_id, questao_id)
    )$f$, tipo_id);
end $$;

create index if not exists anotacoes_user_updated_idx on public.anotacoes (user_id, updated_at desc);

-- Dono sempre = quem está logado; updated_at sempre = agora.
create or replace function public.anotacoes_dono()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_anotacoes_dono on public.anotacoes;
create trigger trg_anotacoes_dono
  before insert or update on public.anotacoes
  for each row execute function public.anotacoes_dono();

alter table public.anotacoes enable row level security;

drop policy if exists anotacoes_ler on public.anotacoes;
create policy anotacoes_ler on public.anotacoes
  for select to authenticated using (user_id = auth.uid());

drop policy if exists anotacoes_criar on public.anotacoes;
create policy anotacoes_criar on public.anotacoes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists anotacoes_alterar on public.anotacoes;
create policy anotacoes_alterar on public.anotacoes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists anotacoes_apagar on public.anotacoes;
create policy anotacoes_apagar on public.anotacoes
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.anotacoes to authenticated;
