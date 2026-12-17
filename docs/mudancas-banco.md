# Mudanças no banco (Supabase)

Não há migração versionada no repositório. Toda mudança de esquema fica registrada aqui.

## 2026-12-17 · `posts.hora_publicacao`
```sql
alter table public.posts add column if not exists hora_publicacao time;
```
Horário de publicação (fuso de Salvador, America/Bahia). Junto com `data_publicacao`, define quando o post é programado. Coluna nova e opcional: não afeta a produção.
