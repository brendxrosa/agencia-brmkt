# Mudanças no banco (Supabase)

Não há migração versionada no repositório. Toda mudança de esquema fica registrada aqui.

## 2026-12-17 · `posts.hora_publicacao`
```sql
alter table public.posts add column if not exists hora_publicacao time;
```
Horário de publicação (fuso de Salvador, America/Bahia). Junto com `data_publicacao`, define quando o post é programado. Coluna nova e opcional: não afeta a produção.

## 2026-12-17 · Programação de posts
```sql
alter table public.posts
  add column if not exists agendado_para timestamptz,
  add column if not exists publicar_em text[] default array['instagram'],
  add column if not exists publicacao_status text check (publicacao_status in ('agendado','publicando','publicado','falhou','cancelado')),
  add column if not exists publicacao_erro text,
  add column if not exists publicacao_tentativas int not null default 0,
  add column if not exists publicacao_meta jsonb,
  add column if not exists publicado_em timestamptz,
  add column if not exists publicado_link text;
create index if not exists posts_fila_publicacao_idx on public.posts (agendado_para)
  where publicacao_status in ('agendado','publicando');

create table if not exists public.contas_sociais (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.clientes(id) on delete set null,
  fb_page_id text not null unique, fb_page_nome text,
  ig_user_id text, ig_username text,
  page_access_token text,
  conectado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.contas_sociais enable row level security;  -- sem política: só o servidor acessa
revoke all on public.contas_sociais from anon, authenticated;
```
- `agendado_para`: data e hora exatas da publicação (calculadas de `data_publicacao` + `hora_publicacao`, fuso de Salvador).
- `publicacao_status`: andamento da publicação automática. `publicacao_meta` guarda os ids de trabalho da Meta.
- `contas_sociais`: guarda o token da Meta de cada página/Instagram. Nunca exposta ao navegador.

## 2026-12-17 · Tipo de cliente e "publica sem aprovação"
```sql
alter table public.clientes
  add column if not exists tipo text not null default 'direto' check (tipo in ('direto','terceirizado')),
  add column if not exists publica_sem_aprovacao boolean not null default false;
```
- `tipo = 'terceirizado'`: trabalho feito via outra agência (ex.: Shopping Barra pela Nibs). Entra na lista do dia, sem portal nem aprovação.
- `publica_sem_aprovacao`: a cliente deu autonomia (ex.: Colibri). Os posts dela não aparecem como "esperando a cliente" na home.
Colunas novas com valor padrão: não afetam a produção.

## 2026-12-18 · Reenvio pra aprovação limpa a etiqueta
Gatilho `posts_reenvio_limpa_etiqueta` (BEFORE UPDATE OF status_interno ON posts): quando o post entra em
`aguardando_cliente` ou `aprovacao_arte` vindo de outra coluna, e a atualização não está mudando a etiqueta
(ou seja, não é a cliente aprovando/reprovando), zera `etiqueta_cliente`, volta `status_cliente` pra `pendente`
e limpa `data_aprovacao`. Corrige o post que ficava "reprovado" pra sempre mesmo depois de ajustado.
Dado corrigido na hora: post "Institucional de Natal: Boas Festas" (Ana Paula) voltou pra pendente.

## Agendamentos do portfólio de modelo (/brenda-rosa) · aplicado em 22/12/2026
```sql
create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  codigo uuid not null unique default gen_random_uuid(),
  nome text not null,
  telefone text not null,
  local text not null,
  observacoes text,
  servico text not null,
  servico_nome text not null,
  horas int not null check (horas between 1 and 12),
  inicio timestamptz not null,
  fim timestamptz not null,
  valor_total numeric(10,2) not null,
  valor_sinal numeric(10,2) not null,
  forma_pagamento text not null default 'sinal' check (forma_pagamento in ('sinal','integral')),
  pagamento_status text not null default 'aguardando' check (pagamento_status in ('aguardando','sinal','integral')),
  status text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  agenda_conferida boolean not null default false,
  google_event_id text,
  respondido_em timestamptz,
  created_at timestamptz not null default now(),
  check (fim > inicio)
);
create index agendamentos_periodo on public.agendamentos (inicio, fim);
alter table public.agendamentos enable row level security;
revoke all on public.agendamentos from anon, authenticated;
```
- Tem nome, telefone e endereço de quem agenda: nunca exposta ao navegador, só pelas rotas `/api/agendamentos/*`.
- `codigo`: vai no link de acompanhamento da pessoa. `agenda_conferida`: false quando o Google estava desconectado na hora do pedido.

Em 22/12/2026 o portfólio de modelo saiu da plataforma. A tabela `agendamentos` ficou sem uso, guardada até a Brenda decidir se apaga.

## Proteção do banco
`seguranca-1-preparo.sql` rodou em 25/12/2026. A trava ainda NÃO: a confirmação pelo conector expira, então a Brenda vai colar no SQL Editor um arquivo único com `portal-financeiro-e-assinatura.sql` + `seguranca-2-trava.sql` (Biblioteca do projeto, `portal/ligar-protecao.sql`).
Arquivos em `docs/sql/`: `seguranca-1-preparo.sql`, `seguranca-2-trava.sql` e `seguranca-desfazer.sql`. Anotar aqui a data quando cada um rodar.

## Financeiro e assinatura (`docs/sql/portal-financeiro-e-assinatura.sql`, ainda NÃO aplicada)
- `pagamentos`: `boleto_arquivo`, `boleto_link`, `link_pagamento` (agência); `cliente_informou_em`, `comprovante_url` (cliente). A cliente avisa, quem marca `pago` é a agência. Situação sempre por `situacaoPag()` em `lib/pagamentos.ts`.
- `docs`: `pede_assinatura`, `link_assinatura`, `assinado_cliente_em/url`, `assinado_agencia_em`, `arquivo_assinado` (versão final). Situação por `situacaoDoc()`.
