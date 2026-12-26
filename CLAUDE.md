# BR MKT: plataforma de gestão da agência

Plataforma da Brenda Rosa (BR MKT, Salvador) pra gerir clientes, conteúdo, agenda, financeiro e o portal que as clientes usam pra aprovar posts.

## Como trabalhar com a Brenda
- Português, tom leve e próximo, sem formalidade. Ela escreve por transcrição de voz e não é técnica: explique o resultado, não o código. Não use termos como branch, Node, terminal, commit; diga "versão de teste" e "versão oficial".
- Opinião firme e direção clara. Pode discordar com argumento.
- Ela já disse: não pergunte a cada passo. Pergunte só quando precisar de aprovação.
- Mostre o resultado antes de levar pra versão oficial.
- Foco e continuidade: ela se empolga com ideias novas, então mantenha a fila abaixo e não abra frentes novas sem ela pedir.

## Stack e endereços
- Next.js 14.2 (App Router) + Supabase + Vercel. Tailwind.
- Repositório: `brendxrosa/agencia-brmkt`
- Produção (branch `main`): https://agencia-brmkt.vercel.app. A cliente Ana já usa.
- Branch de teste: `novo-layout`. A Vercel faz build sozinha; a prévia usa o mesmo banco da produção.
  Prévia: https://agencia-brmkt-git-novo-layout-brendarosarosa-8056s-projects.vercel.app
- Supabase: projeto `xvdzzkwanjasrsrpmvpa` ("Agencia BRMKT").
- Regra de ouro: **nada vai pra `main` sem a Brenda aprovar a prévia.**
- Atenção: a prévia e a produção compartilham o banco. Mudança de dado vale pros dois.

## Layout (já feito na `novo-layout`)
Layout novo fiel ao protótipo do Claude Design (arquivos `Main`, `Cliente`, `Estrategia`). A Brenda foi clara: adaptar a plataforma ao design, não o contrário.
- Tokens: fonte de título `font-display` (Instrument Serif), corpo Bricolage Grotesque. Cores: vinho `#5A1A2B`, bege `#F1E6D2`, cartão `#FBF6EC`, rosa `#F5CFC8`, lima `#D4F25A`, musgo `#4F5A2B`.
- Home: `src/app/dashboard/page.tsx` (servidor, `force-dynamic`), com `components/home/ListaTarefas.tsx` e `AbasHome.tsx`. Cabeçalho em `components/layout/TopNav.tsx`, container em `MainWrap.tsx`.
- Celular importa: cabeçalho fininho, contadores numa linha, listas recolhíveis, agenda em lista por dia. Logo nunca distorcida.
- Calendário (`dashboard/calendario/page.tsx`): bloco na cor do cliente, borda na cor do status, ícone do formato, legenda de cores, copy/comentários no popup.
- Clientes pausados (Julio Teixeira / JT Sports) ficam escondidos em todas as listas. Filtro por `clientes.status = 'ativo'`.

## Cores dos clientes (tabela `clientes.cor`)
- BR MKT (posts sem cliente): vinho `#5A1A2B`
- Colibri: terracota `#B5573A`. Identidade própria: coral `#E06155`, menta `#CFDDCB`, dourado `#F6B959`, azul-petróleo `#306E87`; fontes Quicksand + Caveat.
- Ana Paula: verde musgo `#5F7040`. Brandbook: `#575852`, `#7E8073`, `#C8C2B7`, `#FFFCF2`; fontes Maleah + Poppins.

## Banco (Supabase)
Tabelas principais: `profiles`, `clientes` (nome, cor, status, data_fim_contrato), `posts` (status_interno, status_cliente, tipo, data_publicacao, copy, legenda, link_externo, midias_urls), `tarefas`, `eventos` (status 'pendente' = pedido da cliente), `pagamentos`, `docs`, `duvidas_clientes`, `rotinas_mensais`, `aprovacao_comentarios` (doc_id = id do post ou do documento).
Antes de mexer em esquema, inspecione as tabelas. Não tem migração versionada no repositório: documente cada mudança.

## Fila do que falta (em ordem; atualizada em 17/12/2026)
0. **Programar posts pela plataforma (prioridade).** Feito na `novo-layout`: anexos (`components/posts/AnexosPost.tsx`), `hora_publicacao`, caixa "Publicação no Instagram" (`components/posts/ProgramarPost.tsx`), robô `/api/publicar/rodar`, `/dashboard/conexoes` e `/api/meta/*` (`lib/meta.ts`).
   - **Travado do lado dela:** criar o app na Meta. A conta de desenvolvedor pede verificar celular e o SMS não chega (números "não confirmados" na Central de Contas; um dá "erro temporário", outro "use outro número"). Alternativa: verificar com cartão (ela digita).
   - Depois do app: `META_APP_ID`, `META_APP_SECRET`, `CRON_SECRET` na Vercel (Production e Preview); agendador a cada 5 min (pg_cron + pg_net chamando `/api/publicar/rodar` com `Authorization: Bearer CRON_SECRET`).
   - Antes de apagar o arquivo da nossa base, copiar pro Drive da cliente:
     `Cliente / Design / 2026 / Dezembro / 14-12 /` (páginas do carrossel dentro).
     `Cliente / Audiovisual / 2026 / Dezembro /` com pastas `Brutos` e `Fotos`; vídeo editado solto, nomeado `Data - Assunto do vídeo`.
   - Vídeo > 50 MB (limite da Supabase grátis): fica só no Drive e a plataforma busca de lá na hora de publicar.
1. **Ícone e instalar no celular**: feito. Em 18/12/2026 a Brenda pediu pra levar tudo da `novo-layout` pra `main` (versão oficial), e foi levado.
2. **Correção do Kanban (bug), feita em 18/12 na versão de teste:** quando a cliente reprova/pede ajuste e a agência ajusta e manda de novo pra aprovação, tem que limpar a etiqueta (ajuste/reprovado) e voltar `status_cliente` pra pendente. Hoje fica "reprovado" pra sempre.
3. **Menu de cima, feito em 24/12, já na versão oficial** (seletor do portal em `lib/portal.ts` + `AvisoVisualizacao.tsx`; `dashboard/caixa-de-entrada`): tirar "Tarefas e agenda" e "Estratégia · Dinheiro · Prompts" do menu principal (continuam no fim da home). Pôr Kanban e Conexões no menu principal. "Conteúdo geral" abre direto o calendário de conteúdo; "Caixa de entrada" abre página própria. Renomear "Calendário" para "Calendário de conteúdo" e a agenda para "Google Agenda". Botão "Ver portal da Ana" vira "Ver portal da cliente" com escolha da cliente.
4. **Portal da cliente, feito em 24/12, já na versão oficial:** identidade por cliente em `lib/temas.ts` (as cores do Tailwind são variáveis; `components/portal/PortalShell.tsx` troca), início novo em `src/app/cliente/page.tsx` seguindo `project/Cliente.dc.html` (artefato "BR MKT · Painel de gestão (protótipo)"), `CalendarioConteudo.tsx` e `PedirHorario.tsx`. As outras páginas do portal pegaram cores e fontes, mas o desenho delas ainda é o antigo. Falta: arquivo da fonte Maleah (Ana Paula; hoje usa Instrument Serif) e identidade do Shopping Barra (hoje montada a partir de `clientes.cor`).
5. **Página de cada cliente, feita em 24/12, já na versão oficial** (`src/app/dashboard/clientes/[id]/page.tsx`; `?editar=<id>` em `/dashboard/clientes` abre o cadastro e volta) (ao clicar em Ana Paula, Colibri no menu Clientes): resumo do portal dela com tudo reunido numa aba só.
6. **Perfil da própria agência (BR MKT)** tratado como cliente: calendário, posts e programação no Instagram da agência.
7. **Kanban repaginado:** a disposição atual parece bagunçada; testar outra. Aba "Arquivados" pra tirar os publicados antigos da lista gigante.
8. **Home:** em "Meu conteúdo / Conteúdo geral", ver por cliente o que já foi publicado, o que falta e o que está atrasado. Agenda da semana ligada ao Google Agenda.
9. **Documentos com modelos editáveis:** fatura, recibo etc. abrem no modelo, preenche ali e envia por e-mail e pro portal da cliente. Hoje "Prompts e modelos" abre Documentos sem modelo editável.
10. **Financeiro e Estratégia:** hoje estão básicos (não dá pra movimentar nada). Repensar o financeiro (ex.: o que fazer quando acabar o NIBS) e dar mais conteúdo à estratégia.
11. **Briefings e relatórios:** Briefings = biblioteca de modelos (sem nome de cliente) + briefings enviados/respondidos, separados. Relatórios de verdade: anexar prints/dados do Meta Business Suite e gerar a leitura.
12. **Tarefas:** página feia e pouco útil; integrar com as tarefas da home.
13. **Equipe:** repaginar, está desorganizada.
14. **Agenda**: home (reuniões, posts, tarefas) bater com `minha-agenda`. **Integrações**: Google Calendar, Google Drive, avisos (Resend, WhatsApp). Pendência dela: usuários de teste no Google Cloud (erro 403 no OAuth).
15. **Segurança e documentos/aprovações, feito em 25/12 na versão de teste** (aprovado pela Brenda como plano de 6 etapas). Pra virar oficial, nesta ordem e só com o ok dela na prévia:
   1. rodar `docs/sql/seguranca-1-preparo.sql` (só acrescenta); 2. levar o código pra `main` e esperar publicar; 3. rodar `docs/sql/seguranca-2-trava.sql`; 4. conferir como agência e como cliente; 5. Brenda reconecta o Google Agenda e troca a senha. Emergência: `docs/sql/seguranca-desfazer.sql`.
   - Depois da trava, tabela nova precisa de RLS + política (usar `privado.eh_agencia()` e `privado.meu_cliente()`), e coluna que a cliente possa mudar entra na lista do gatilho `zz_colunas_da_cliente`.
   - Rota de API nova: `usuarioDaEquipe` ou `usuarioAdmin` (`lib/servidor.ts`) na primeira linha; no navegador, `apiFetch` (`lib/api.ts`). `@supabase/ssr` é 0.1: cookies com `get/set/remove`.
   - Documentos: tipos e situações em `lib/docs.ts`, envio de arquivo em `lib/arquivos.ts`, conversa única em `components/Conversa.tsx`, botões da cliente em `components/ResponderAprovacao.tsx`. A tabela `aprovacoes_docs` não é usada.
16. **Check da home, financeiro e assinatura, feito em 25/12 na versão de teste.** Só vai pra `main` depois de `ligar-protecao.sql` rodar (senão boleto, "já paguei" e assinatura dão erro ao salvar).
   - Home: cada item da lista tem `acao` (o que gravar e como desfazer) em `components/home/ListaTarefas.tsx`; sem `acao` aparece a seta. Post atrasado vira `publicado`, futuro vira `agendado`.
   - Avisos de atraso são calculados na hora pela data (home, sino, caixa de entrada, faixa no portal). Não há e-mail nem WhatsApp automático.
   - Próximo passo possível: Autentique pela API (conta e chave dela, na Vercel) pra criar o link e atualizar sozinho. gov.br só tem integração pra órgão público. Cópia no Drive ainda é manual.

## Cuidados
- Notion: linhas "Exemplo ·" só podem ser apagadas com um sim explícito da Brenda.
- Nunca colocar chaves ou senhas no repositório ou no chat.
- Se algo estiver estranho no banco, rode a consulta antes de mudar.
