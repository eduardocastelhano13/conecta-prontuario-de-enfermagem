-- Explicações por alternativa, disponíveis ao aluno somente após responder.
-- Execute no SQL Editor do Supabase antes de publicar o front-end atualizado.
begin;
alter table public.gabaritos add column if not exists explicacoes jsonb not null default '[]'::jsonb;

create or replace function public.explicacoes_respostas()
returns table (questao_id bigint, explicacoes jsonb)
language sql stable security definer set search_path = '' as $$
  select g.questao_id::bigint, g.explicacoes
  from public.gabaritos g
  join public.questoes q on q.id = g.questao_id
  join public.respostas_alunos r on r.atividade_id = q.atividade_id
  where r.aluno_id = auth.uid()
    and exists (select 1 from public.atividades a where a.id = q.atividade_id
      and (a.destinatario_aluno = auth.uid()
        or (a.destinatario_aluno is null and a.turma_id is null)
        or (a.destinatario_aluno is null and exists
          (select 1 from public.turma_membros m where m.turma_id = a.turma_id and m.aluno_id = auth.uid()))));
$$;
revoke all on function public.explicacoes_respostas() from public, anon;
grant execute on function public.explicacoes_respostas() to authenticated;
commit;
