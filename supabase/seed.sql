-- supabase/seed.sql
insert into org_context (org_id, context)
values ('00000000-0000-0000-0000-000000000001', '')
on conflict (org_id) do nothing;
