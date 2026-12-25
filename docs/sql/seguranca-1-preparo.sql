-- SEGURANÇA, PARTE 1: PREPARO. Só acrescenta coisas; não muda quem acessa o quê.
-- Pode rodar antes de o código novo ir pra versão oficial.
begin;

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;

-- Papel de quem está logado ('admin', 'equipe', 'cliente') ou null se não tem perfil ativo.
-- SECURITY DEFINER de propósito: evita que a regra de "profiles" consulte a própria "profiles" sem fim.
create or replace function privado.papel() returns text
  language sql stable security definer set search_path = ''
  as $$ select role from public.profiles where id = (select auth.uid()) and ativo is not false $$;

create or replace function privado.eh_agencia() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select coalesce(privado.papel() in ('admin', 'equipe'), false) $$;

create or replace function privado.meu_cliente() returns uuid
  language sql stable security definer set search_path = ''
  as $$ select cliente_id from public.profiles where id = (select auth.uid()) and role = 'cliente' and ativo is not false $$;

revoke all on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated, service_role;

-- A cliente precisa saber quando a agenda está ocupada, sem ver com quem é o compromisso nem o motivo do bloqueio.
create or replace function public.agenda_ocupada(de date, ate date)
  returns table (data_inicio timestamptz, data_fim timestamptz, dia_todo boolean, bloqueado boolean)
  language sql stable security definer set search_path = ''
  as $$
    select e.data_inicio, e.data_fim, coalesce(e.dia_todo, false), false
      from public.eventos e
     where privado.papel() is not null and e.status = 'confirmado'
       and e.data_inicio >= (de::timestamp at time zone 'America/Bahia')
       and e.data_inicio < ((ate + 1)::timestamp at time zone 'America/Bahia')
    union all
    select d.data::timestamp at time zone 'America/Bahia', null, true, true
      from public.dias_bloqueados d
     where privado.papel() is not null and d.data between de and ate
  $$;
revoke all on function public.agenda_ocupada(date, date) from public, anon;
grant execute on function public.agenda_ocupada(date, date) to authenticated, service_role;

-- Chave do Google fora de "profiles": só o servidor lê.
create table if not exists public.integracao_google (
  id boolean primary key default true check (id),
  access_token text,
  refresh_token text,
  expira_em timestamptz,
  atualizado_em timestamptz not null default now()
);
alter table public.integracao_google enable row level security; -- sem política: só o servidor acessa
revoke all on public.integracao_google from anon, authenticated;
grant select, insert, update, delete on public.integracao_google to service_role;

-- Documento interno da agência (sem cliente) hoje é recusado pelo banco e se perde.
alter table public.docs alter column cliente_id drop not null;

commit;
