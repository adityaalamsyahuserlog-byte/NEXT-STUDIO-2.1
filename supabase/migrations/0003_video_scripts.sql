-- Fase 3: tabel naskah video + riwayat versi (Checkpoint 1).
-- Jalankan di Supabase Dashboard → SQL Editor (atau `supabase db push`).

create table if not exists public.video_scripts (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references auth.users(id) on delete cascade,
  title                  text not null default 'Naskah Baru'
                         check (char_length(title) between 1 and 120),
  source_mode            text not null default 'keyword'
                         check (source_mode in ('keyword', 'manual')),
  keyword_input          text,
  content                text not null default '',
  target_duration_sec    integer not null default 60
                         check (target_duration_sec between 15 and 300),
  estimated_duration_sec integer not null default 0
                         check (estimated_duration_sec >= 0),
  status                 text not null default 'draft'
                         check (status in ('draft', 'pending_review', 'approved', 'rejected')),
  current_version        integer not null default 1
                         check (current_version >= 1),
  approved_at            timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists video_scripts_user_updated_idx
  on public.video_scripts (user_id, updated_at desc);

create table if not exists public.video_script_versions (
  id             uuid primary key default gen_random_uuid(),
  script_id      uuid not null references public.video_scripts(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  content        text not null,
  source         text not null
                 check (source in ('manual', 'ai_generated', 'ai_refined', 'revert')),
  provider       text,
  model          text,
  created_at     timestamptz not null default now(),
  unique (script_id, version_number)
);

create index if not exists video_script_versions_script_idx
  on public.video_script_versions (script_id, version_number desc);

-- RLS aktif TANPA policy + cabut hak anon/authenticated:
-- hanya backend (service role) yang boleh mengakses kedua tabel ini.
alter table public.video_scripts enable row level security;
revoke all on table public.video_scripts from anon, authenticated;

alter table public.video_script_versions enable row level security;
revoke all on table public.video_script_versions from anon, authenticated;
