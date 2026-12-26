-- EMERGÊNCIA: só se o portal travar depois da parte 2. Volta a deixar as tabelas ABERTAS pra quem tem login.
-- Prefira desligar só a tabela com problema:  alter table public.NOME disable row level security;
-- Quem não tem login continua de fora.
begin;
do $$ declare t text; begin
  foreach t in array array['clientes','posts','docs','tarefas','eventos','pagamentos','mensagens','faq','duvidas_clientes',
    'dias_bloqueados','briefings','briefing_respostas','metricas','onboarding','aprovacoes_docs','aprovacao_comentarios']
  loop execute format('alter table public.%I disable row level security', t); end loop;
end $$;
drop trigger if exists zz_colunas_da_cliente on public.posts;
drop trigger if exists zz_colunas_da_cliente on public.docs;
drop trigger if exists zz_colunas_da_cliente on public.tarefas;
drop trigger if exists zz_colunas_da_cliente on public.mensagens;
drop trigger if exists zz_colunas_da_cliente on public.pagamentos;
commit;
