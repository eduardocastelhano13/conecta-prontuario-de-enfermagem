-- CONECTA: auditoria de segurança (somente leitura). Rode no Supabase > SQL Editor.
-- Nada aqui altera dados. Cada bloco deve retornar o que está descrito.

-- 1) Tabelas do schema public SEM RLS ligada (o ideal é: nenhuma linha).
select c.relname as tabela
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- 2) Tabelas com RLS ligada mas SEM nenhuma política (ninguém consegue ler: confira se é intencional).
select c.relname as tabela
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)
order by 1;

-- 3) Políticas de public.perfis: nenhuma pode permitir que o usuário altere a própria coluna "papel".
--    Se houver política de UPDATE, confira o with_check; o ideal é restringir as colunas (grant update(nome)).
select policyname, cmd, roles, qual, with_check from pg_policies
where schemaname = 'public' and tablename = 'perfis';
select grantee, privilege_type, column_name from information_schema.column_privileges
where table_schema = 'public' and table_name = 'perfis' and grantee in ('anon','authenticated')
order by 1,2,3;

-- 4) Políticas que liberam tudo (using true) para anon/public: revise cada uma.
select tablename, policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and (qual = 'true' or with_check = 'true')
order by 1,2;

-- 5) O que o papel "anon" (visitante sem login) consegue acessar (o ideal: nada sensível).
select table_name, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon' order by 1,2;

-- 6) A função private.eh_professor() existe?
select to_regprocedure('private.eh_professor()') as funcao;
