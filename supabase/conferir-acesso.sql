-- Confere a segurança dos dados do CampoVendas. SÓ LEITURA: não altera nada.
-- Supabase → SQL Editor → New query → cole tudo → Run.
-- Esperado: "protecao_ligada" = true na tabela cv_docs; regras de cv_docs e da pasta "documentos"
-- usando auth.uid(); e o bucket "documentos" existindo com publico = false.
select 'tabela' as tipo, c.relname::text as nome, 'protecao_ligada = ' || c.relrowsecurity::text as detalhe
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
union all
select 'regra', p.tablename || ' · ' || p.policyname, p.cmd || ' · para ' || array_to_string(p.roles, ',') || ' · ver: ' || coalesce(p.qual, '-') || ' · gravar: ' || coalesce(p.with_check, '-')
from pg_policies p where p.schemaname = 'public' or (p.schemaname = 'storage' and p.tablename = 'objects')
union all
select 'bucket', b.id, 'publico = ' || b.public::text from storage.buckets b
order by 1, 2;
