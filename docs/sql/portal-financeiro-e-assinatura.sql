-- FINANCEIRO E ASSINATURA NO PORTAL. Só acrescenta colunas; nada do que existe muda.
begin;

-- Boleto e links de cada mês, e o "já paguei" da cliente (quem confirma o pagamento é a agência).
alter table public.pagamentos
  add column if not exists boleto_arquivo text,
  add column if not exists boleto_link text,
  add column if not exists link_pagamento text,
  add column if not exists cliente_informou_em timestamptz,
  add column if not exists comprovante_url text;

-- Assinatura: a cliente assina primeiro, a agência depois.
-- link_assinatura = Autentique ou parecido (opcional). arquivo_assinado = versão final, com as duas assinaturas.
alter table public.docs
  add column if not exists pede_assinatura boolean not null default false,
  add column if not exists link_assinatura text,
  add column if not exists assinado_cliente_em timestamptz,
  add column if not exists assinado_cliente_url text,
  add column if not exists assinado_agencia_em timestamptz,
  add column if not exists arquivo_assinado text;

commit;
