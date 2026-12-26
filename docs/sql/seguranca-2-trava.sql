-- SEGURANÇA, PARTE 2: TRAVA. Rodar só depois que o código novo estiver na versão oficial.
-- Desfazer: docs/sql/seguranca-desfazer.sql
begin;

-- 1) Sai tudo que era regra antiga (a de "profiles" entrava em recursão e travava até a administradora).
do $$ declare r record; begin
  for r in select schemaname, tablename, policyname from pg_policies
            where schemaname = 'public' or (schemaname = 'storage' and tablename = 'objects')
  loop execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename); end loop;
end $$;

-- 2) Quem não fez login não acessa nenhuma tabela.
revoke all on all tables in schema public from anon;

-- 3) Agência (admin e equipe): acesso completo às tabelas de trabalho.
do $$ declare t text; begin
  foreach t in array array['clientes','posts','docs','tarefas','eventos','pagamentos','mensagens','faq',
    'duvidas_clientes','dias_bloqueados','briefings','briefing_respostas','metricas','onboarding','prospectos',
    'aprovacoes_docs','aprovacao_comentarios','aprovacao_comentarios_old']
  loop execute format('create policy agencia_tudo on public.%I for all to authenticated
         using ((select privado.eh_agencia())) with check ((select privado.eh_agencia()))', t); end loop;
end $$;

-- 4) Só a administradora.
create policy admin_tudo on public.rotinas_mensais for all to authenticated
  using ((select privado.papel()) = 'admin') with check ((select privado.papel()) = 'admin');
create policy admin_tudo on public.equipe for all to authenticated
  using ((select privado.papel()) = 'admin') with check ((select privado.papel()) = 'admin');
create policy agencia_ve on public.equipe for select to authenticated using ((select privado.eh_agencia()));

-- 5) Perfis: cada pessoa vê e edita o seu; a agência vê todos; a administradora edita todos.
create policy ver on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select privado.eh_agencia()));
create policy editar on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select privado.papel()) = 'admin')
  with check (id = (select auth.uid()) or (select privado.papel()) = 'admin');

-- 6) Cliente: só o que é dela.
create policy cliente_ve on public.clientes for select to authenticated using (id = (select privado.meu_cliente()));
create policy cliente_ve on public.posts for select to authenticated using (cliente_id = (select privado.meu_cliente()));
create policy cliente_responde on public.posts for update to authenticated
  using (cliente_id = (select privado.meu_cliente())) with check (cliente_id = (select privado.meu_cliente()));
create policy cliente_ve on public.docs for select to authenticated
  using (cliente_id = (select privado.meu_cliente()) and visivel_cliente);
create policy cliente_responde on public.docs for update to authenticated
  using (cliente_id = (select privado.meu_cliente()) and visivel_cliente)
  with check (cliente_id = (select privado.meu_cliente()) and visivel_cliente);
create policy cliente_ve on public.tarefas for select to authenticated
  using (cliente_id = (select privado.meu_cliente()) and visivel_cliente);
create policy cliente_marca on public.tarefas for update to authenticated
  using (cliente_id = (select privado.meu_cliente()) and visivel_cliente)
  with check (cliente_id = (select privado.meu_cliente()) and visivel_cliente);
create policy cliente_ve on public.pagamentos for select to authenticated using (cliente_id = (select privado.meu_cliente()));
create policy cliente_avisa_que_pagou on public.pagamentos for update to authenticated
  using (cliente_id = (select privado.meu_cliente())) with check (cliente_id = (select privado.meu_cliente()));
create policy cliente_ve on public.eventos for select to authenticated
  using (cliente_id = (select privado.meu_cliente()) and visivel_cliente);
create policy cliente_pede on public.eventos for insert to authenticated
  with check (cliente_id = (select privado.meu_cliente()) and status = 'pendente' and solicitado_por = (select auth.uid()));
create policy cliente_ve on public.mensagens for select to authenticated using (cliente_id = (select privado.meu_cliente()));
create policy cliente_escreve on public.mensagens for insert to authenticated
  with check (cliente_id = (select privado.meu_cliente()) and autor_id = (select auth.uid()) and autor_role = 'cliente');
create policy cliente_marca_lida on public.mensagens for update to authenticated
  using (cliente_id = (select privado.meu_cliente())) with check (cliente_id = (select privado.meu_cliente()));
create policy cliente_ve on public.duvidas_clientes for select to authenticated using (cliente_id = (select privado.meu_cliente()));
create policy cliente_pergunta on public.duvidas_clientes for insert to authenticated
  with check (cliente_id = (select privado.meu_cliente()));
create policy cliente_ve on public.faq for select to authenticated
  using (ativo and (select privado.meu_cliente()) is not null);
create policy cliente_ve on public.briefings for select to authenticated
  using (ativo and (select privado.meu_cliente()) is not null
    and (cliente_id is null or cliente_id = (select privado.meu_cliente()) or (select privado.meu_cliente()) = any (clientes_ids)));
create policy cliente_ve on public.briefing_respostas for select to authenticated using (cliente_id = (select privado.meu_cliente()));
create policy cliente_responde on public.briefing_respostas for insert to authenticated
  with check (cliente_id = (select privado.meu_cliente()));
create policy cliente_edita on public.briefing_respostas for update to authenticated
  using (cliente_id = (select privado.meu_cliente())) with check (cliente_id = (select privado.meu_cliente()));
-- Comentários valem pra posts e documentos: a subconsulta já respeita as regras de cada tabela.
create policy cliente_ve on public.aprovacao_comentarios for select to authenticated
  using ((select privado.meu_cliente()) is not null
    and (exists (select 1 from public.posts p where p.id = doc_id) or exists (select 1 from public.docs d where d.id = doc_id)));
create policy cliente_comenta on public.aprovacao_comentarios for insert to authenticated
  with check (autor_role = 'cliente' and autor_id = (select auth.uid()) and (select privado.meu_cliente()) is not null
    and (exists (select 1 from public.posts p where p.id = doc_id) or exists (select 1 from public.docs d where d.id = doc_id)));

-- 7) A cliente responde, mas não reescreve: só estas colunas mudam pela mão dela.
create or replace function privado.so_colunas_da_cliente() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if privado.papel() = 'cliente' and (to_jsonb(new) - tg_argv) is distinct from (to_jsonb(old) - tg_argv) then
    raise exception 'Você não pode alterar esse campo.' using errcode = '42501';
  end if;
  return new;
end $$;
create or replace trigger zz_colunas_da_cliente before update on public.posts for each row
  execute function privado.so_colunas_da_cliente('status_cliente','status_interno','etiqueta_cliente','data_aprovacao','feedback_cliente');
create or replace trigger zz_colunas_da_cliente before update on public.docs for each row
  execute function privado.so_colunas_da_cliente('status_aprovacao','data_aprovacao','updated_at','assinado_cliente_em','assinado_cliente_url');
create or replace trigger zz_colunas_da_cliente before update on public.pagamentos for each row
  execute function privado.so_colunas_da_cliente('cliente_informou_em','comprovante_url');
create or replace trigger zz_colunas_da_cliente before update on public.tarefas for each row
  execute function privado.so_colunas_da_cliente('status');
create or replace trigger zz_colunas_da_cliente before update on public.mensagens for each row
  execute function privado.so_colunas_da_cliente('lida');

-- Ninguém se promove: papel, cliente, acesso e e-mail só mudam pela administradora ou pelo servidor.
create or replace function privado.protege_perfil() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and privado.papel() is distinct from 'admin'
     and (new.id, new.role, new.cliente_id, new.ativo, new.email) is distinct from (old.id, old.role, old.cliente_id, old.ativo, old.email) then
    raise exception 'Só a administradora pode alterar o acesso.' using errcode = '42501';
  end if;
  return new;
end $$;
create or replace trigger protege_perfil before update on public.profiles for each row execute function privado.protege_perfil();

-- 8) Liga a proteção.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public'
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

-- 9) Arquivos: os links continuam abrindo (pastas públicas), mas só quem tem login envia, e só a agência troca ou apaga o que não é seu.
create policy envia on storage.objects for insert to authenticated
  with check (bucket_id in ('docs','briefings','avatars') and (select privado.papel()) is not null);
create policy ve on storage.objects for select to authenticated
  using (bucket_id in ('docs','briefings','avatars') and ((select privado.eh_agencia()) or owner_id = (select auth.uid())::text));
create policy troca on storage.objects for update to authenticated
  using (bucket_id in ('docs','briefings','avatars') and ((select privado.eh_agencia()) or owner_id = (select auth.uid())::text))
  with check (bucket_id in ('docs','briefings','avatars') and ((select privado.eh_agencia()) or owner_id = (select auth.uid())::text));
create policy apaga on storage.objects for delete to authenticated
  using (bucket_id in ('docs','briefings','avatars') and (select privado.eh_agencia()));

-- 10) Chave antiga do Google sai de "profiles". A nova entra em integracao_google quando a agenda for reconectada.
update public.profiles set google_access_token = null, google_refresh_token = null, google_token_expiry = null
 where google_access_token is not null or google_refresh_token is not null;

commit;
