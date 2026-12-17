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
Tabelas principais: `profiles`, `clientes` (nome, cor, status, data_fim_contrato), `posts` (status_interno, status_cliente, tipo, data_publicacao, copy, legenda, link_externo, midias_urls), `tarefas`, `eventos` (status 'pendente' = pedido da cliente), `pagamentos`, `docs`, `duvidas_clientes`, `rotinas_mensais`, `aprovacao_comentarios` (doc_id = id do post).
Antes de mexer em esquema, inspecione as tabelas. Não tem migração versionada no repositório: documente cada mudança.

## Fila do que falta (em ordem)
0. **PRIORIDADE (pedido de 17/12/2026): programar posts pela plataforma.** Ela manda o post pronto; a plataforma publica no Instagram/Facebook na data e hora.
   - Feito: espaço de anexar arte (`components/posts/AnexosPost.tsx`, carrossel com ordem, foto vira JPEG) e `posts.hora_publicacao`.
   - Falta: app na Meta (Brenda cria, Claude guia; ela autoriza), botão "Programar" após aprovação, publicador automático na hora marcada, status de publicado/falhou.
   - Antes de apagar o arquivo da nossa base, ele precisa ir pro Drive da cliente:
     `Cliente / Design / 2026 / Dezembro / 14-12 /` (páginas do carrossel dentro).
     `Cliente / Audiovisual / 2026 / Dezembro /` com pastas `Brutos` e `Fotos`; o vídeo editado fica solto, nomeado `Data - Assunto do vídeo`.
   - Vídeo acima de 50 MB (limite do plano gratuito da Supabase): fica só no Drive e a plataforma busca de lá na hora de publicar.
1. **Portal da cliente** (`src/app/cliente/*`, ainda é o antigo). Refazer seguindo `Cliente.dc.html`:
   home por cliente com identidade própria, "O que precisa de você", próximos eventos, calendário de conteúdo (mensal/semanal/lista), aprovações, tarefas, status do plano e pagamento (em dia ou não), prévia do feed.
   Formulário "Agendar reunião ou captação": cria `eventos` com status `pendente`, avisa a Brenda e fica sob aprovação dela.
   O botão "Ver portal da Ana" deve abrir o portal da cliente certa, não sempre o da Ana.
2. **Anexos de foto e vídeo por preview do Drive** (iframe `https://drive.google.com/file/d/<ID>/preview`; o arquivo fica no Drive, o link precisa estar "qualquer pessoa com o link"). Galeria com várias fotos por post. Ela não pode pagar armazenamento. Notion foi descartado (links de arquivo expiram).
3. **Agenda**: o que aparece na home (reuniões, posts, tarefas) deve bater com a página `minha-agenda`, que hoje só mostra eventos.
4. **Integrações**: Google Calendar, Google Drive, avisos (e-mail via Resend, WhatsApp). Pendência do lado dela: usuários de teste no Google Cloud (erro 403 no OAuth) e crédito da API da Anthropic.
5. **Segurança do banco (fazer separado e com cuidado)**: 19 tabelas estão sem RLS. É crítico, mas ligar RLS sem política quebra a plataforma. Mapear quem acessa o quê (admin, cliente) e escrever política por tabela, testando antes. Não aplicar em lote às cegas.

## Cuidados
- Notion: linhas "Exemplo ·" só podem ser apagadas com um sim explícito da Brenda.
- Nunca colocar chaves ou senhas no repositório ou no chat.
- Se algo estiver estranho no banco, rode a consulta antes de mudar.
