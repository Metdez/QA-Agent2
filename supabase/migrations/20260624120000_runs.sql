-- supabase/migrations/20260624120000_runs.sql
create table if not exists runs (
    id uuid primary key,
    org_id uuid not null default '00000000-0000-0000-0000-000000000001',
    url text not null check (char_length(url) <= 2048),
    brief text,
    status text not null default 'running' check (status in ('running','finished','error')),
    summary text,
    passed int,
    total int,
    defect_count int,
    report jsonb,
    created_at timestamptz not null default now(),
    finished_at timestamptz
);
create index if not exists runs_org_created_idx on runs (org_id, created_at desc);
create index if not exists runs_running_idx on runs (status) where status = 'running';

create table if not exists org_context (
    org_id uuid primary key,
    context text
);

-- RLS on, NO policies: blocks anon/authenticated PostgREST; service-role bypasses.
alter table runs enable row level security;
alter table org_context enable row level security;
