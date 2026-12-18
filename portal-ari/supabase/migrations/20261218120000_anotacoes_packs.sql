-- Anotações também nos conteúdos dos packs (aulão, lista de questões, live).
-- Rode DEPOIS de 20261208120000_anotacoes.sql. Idempotente: pode rodar mais de uma vez.
--
-- Cada anotação agora é de UMA questão OU de UM item de pack (nunca dos dois).
-- As regras de acesso continuam as mesmas: só o próprio aluno vê e mexe nas dele.

do $$
declare
  tipo_id text;
begin
  -- Usa o mesmo tipo da coluna pack_itens.id (uuid ou número), seja qual for.
  select format_type(atttypid, atttypmod) into tipo_id
    from pg_attribute
   where attrelid = 'public.pack_itens'::regclass and attname = 'id';

  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'anotacoes' and column_name = 'pack_item_id'
  ) then
    execute format(
      'alter table public.anotacoes add column pack_item_id %s references public.pack_itens (id) on delete cascade',
      tipo_id
    );
  end if;
end $$;

alter table public.anotacoes alter column questao_id drop not null;

alter table public.anotacoes drop constraint if exists anotacoes_um_alvo;
alter table public.anotacoes
  add constraint anotacoes_um_alvo check (num_nonnulls(questao_id, pack_item_id) = 1);

alter table public.anotacoes drop constraint if exists anotacoes_user_pack_item_key;
alter table public.anotacoes
  add constraint anotacoes_user_pack_item_key unique (user_id, pack_item_id);
