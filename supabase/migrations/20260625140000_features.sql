create table if not exists features (
    id uuid primary key default gen_random_uuid(),
    org_id uuid not null default '00000000-0000-0000-0000-000000000001',
    host text not null check (char_length(host) <= 512),
    name text not null check (char_length(name) <= 512),
    description text,
    status text not null check (status in ('passing','failing','blocked')),
    first_tested_at timestamptz not null default now(),
    last_run_at timestamptz not null default now(),
    last_run_id uuid,
    run_count int not null default 1,
    unique (org_id, host, name)
);
create index if not exists features_org_host_idx on features (org_id, host);
alter table features enable row level security;
