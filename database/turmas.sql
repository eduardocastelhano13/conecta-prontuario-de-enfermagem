-- CONECTA: aplicar uma vez antes de publicar os novos painéis.
-- Alterações aditivas. O destino das atividades antigas permanece geral.
begin;
set local lock_timeout = '4s';
set local search_path = public, pg_catalog;
-- Garante private.eh_professor(), usada nas políticas de turmas.
-- Se a função já existir no seu projeto, ela é mantida como está.
create schema if not exists private;
grant usage on schema private to authenticated;
do $f$
begin
  if to_regprocedure('private.eh_professor()') is null then
    execute $q$
      create function private.eh_professor() returns boolean
      language sql stable security definer set search_path = '' as $b$
        select exists (select 1 from public.perfis where id = auth.uid() and papel = 'professor')
      $b$
    $q$;
    revoke all on function private.eh_professor() from public, anon;
    grant execute on function private.eh_professor() to authenticated;
  end if;
end $f$;
create schema conecta_interno;
revoke all on schema conecta_interno from public, anon, authenticated;
-- Cópia dos dados da única tabela existente que ganha colunas.
create table conecta_interno.atividades_antes as table public.atividades;
create table conecta_interno.regras_antes as select * from pg_policies where schemaname='public';
revoke all on all tables in schema conecta_interno from public, anon, authenticated;

create table public.turmas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 2 and 80),
  professor_id uuid not null default auth.uid() references public.perfis(id),
  codigo text not null unique default upper(left(replace(gen_random_uuid()::text,'-',''),12)),
  criada_em timestamptz not null default now()
);
create unique index turmas_nome on public.turmas(professor_id,lower(btrim(nome)));
create table public.turma_membros (
  turma_id uuid references public.turmas(id) on delete cascade,
  aluno_id uuid references public.perfis(id) on delete cascade,
  entrou_em timestamptz not null default now(),
  primary key (turma_id,aluno_id)
);
create index turma_por_aluno on public.turma_membros(aluno_id);
alter table public.turmas enable row level security;
alter table public.turma_membros enable row level security;
revoke all on public.turmas,public.turma_membros from public,anon,authenticated;
grant select on public.turmas,public.turma_membros to authenticated;
grant insert(nome),update(nome) on public.turmas to authenticated;

create function conecta_interno.dono(t uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.turmas where id=t and professor_id=auth.uid())
$$;
create policy ver_turmas on public.turmas for select to authenticated using (
 professor_id=auth.uid() or exists(select 1 from public.turma_membros m where m.turma_id=id and m.aluno_id=auth.uid())
);
create policy criar_turma on public.turmas for insert to authenticated
 with check (professor_id=auth.uid() and private.eh_professor());
create policy editar_turma on public.turmas for update to authenticated
 using (professor_id=auth.uid() and private.eh_professor()) with check(professor_id=auth.uid());
create policy ver_membros on public.turma_membros for select to authenticated
 using (aluno_id=auth.uid() or conecta_interno.dono(turma_id));

create function public.entrar_turma(p_codigo text) returns text
language plpgsql security definer set search_path='' as $$
declare t public.turmas;
begin
 if not exists(select 1 from public.perfis where id=auth.uid() and papel='aluno') then
   raise exception 'Apenas alunos podem entrar com um código.';
 end if;
 select * into t from public.turmas where codigo=upper(btrim(p_codigo));
 if not found then raise exception 'Código inválido. Confira com seu professor.'; end if;
 insert into public.turma_membros(turma_id,aluno_id) values(t.id,auth.uid()) on conflict do nothing;
 return t.nome;
end $$;
revoke all on function public.entrar_turma(text) from public,anon;
grant execute on function public.entrar_turma(text) to authenticated;

alter table public.atividades
 add column turma_id uuid references public.turmas(id),
 add column destinatario_aluno uuid,
 add constraint destino_unico check(turma_id is null or destinatario_aluno is null);
create index atividade_turma on public.atividades(turma_id) where turma_id is not null;
create index atividade_aluno on public.atividades(destinatario_aluno) where destinatario_aluno is not null;
create function conecta_interno.validar_destino() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if new.turma_id is distinct from old.turma_id or new.destinatario_aluno is distinct from old.destinatario_aluno then
     raise exception 'O público não pode mudar depois da publicação.';
   end if;
   return new;
 end if;
 if new.turma_id is not null and not conecta_interno.dono(new.turma_id) then
   raise exception 'Escolha uma das suas turmas.';
 end if;
 if new.destinatario_aluno is not null and not exists(
   select 1 from public.perfis where id=new.destinatario_aluno and papel='aluno'
 ) then raise exception 'Aluno inválido.'; end if;
 if new.turma_id is not null or new.destinatario_aluno is not null then new.criado_por:=auth.uid(); end if;
 return new;
end $$;
create trigger validar_publico before insert or update on public.atividades
 for each row execute function conecta_interno.validar_destino();

create function conecta_interno.recebe(t uuid,a uuid,u uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select case when a is not null then a=u when t is null then true else
 exists(select 1 from public.turma_membros where turma_id=t and aluno_id=u) end
$$;
-- As políticas permissivas originais continuam valendo para atividades gerais.
create policy publico_atividade on public.atividades as restrictive for select
 using (case when turma_id is null and destinatario_aluno is null then true
 when auth.uid() is null then false
 else criado_por=auth.uid() or conecta_interno.recebe(turma_id,destinatario_aluno,auth.uid()) end);
create policy edicao_destino on public.atividades as restrictive for update
 using ((turma_id is null and destinatario_aluno is null) or criado_por=auth.uid());
create policy exclusao_destino on public.atividades as restrictive for delete
 using ((turma_id is null and destinatario_aluno is null) or criado_por=auth.uid());
create policy publico_questao on public.questoes as restrictive for select
 using (exists(select 1 from public.atividades a where a.id=atividade_id));
create policy publico_anexo on public.anexos as restrictive for select
 using (atividade_id is null or exists(select 1 from public.atividades a where a.id=atividade_id));
create policy publico_entrega on public.entregas as restrictive for all
 using (exists(select 1 from public.atividades a where a.id=atividade_id));
create policy publico_resposta on public.respostas_alunos as restrictive for select
 using (exists(select 1 from public.atividades a where a.id=atividade_id));
-- Também confere envios feitos pelas funções de correção automática.
create function conecta_interno.filtrar_envio() returns trigger
language plpgsql security definer set search_path='' as $$
declare t uuid; a uuid;
begin
 if new.atividade_id is null then return new; end if;
 select turma_id,destinatario_aluno into t,a from public.atividades where id::text=new.atividade_id::text;
 if t is null and a is null then return new; end if;
 if tg_table_name='notificacoes' then
   if not conecta_interno.recebe(t,a,new.destinatario_id) then return null; end if;
 elsif not conecta_interno.recebe(t,a,new.aluno_id) then
   raise exception 'Esta atividade não foi atribuída a este aluno.';
 end if;
 return new;
end $$;
create trigger turma_avisos before insert on public.notificacoes for each row execute function conecta_interno.filtrar_envio();
create trigger turma_resposta before insert or update on public.respostas_alunos for each row execute function conecta_interno.filtrar_envio();
create trigger turma_entrega before insert or update on public.entregas for each row execute function conecta_interno.filtrar_envio();
do $$
begin
 if (select count(*) from public.atividades) <> (select count(*) from conecta_interno.atividades_antes)
 then raise exception 'Atividades mudaram durante a migração.'; end if;
 if exists(select 1 from public.atividades where turma_id is not null or destinatario_aluno is not null)
 then raise exception 'Revise o público original.'; end if;
end $$;
notify pgrst,'reload schema';
commit;
