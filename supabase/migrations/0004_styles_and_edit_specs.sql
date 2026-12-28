-- Fase 4: tabel gaya video custom + riwayat JSON edit-spec (tervalidasi Zod).
-- Jalankan di Supabase Dashboard → SQL Editor (atau `supabase db push`).

create table if not exists public.video_styles (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references auth.users(id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 60),
  description      text not null default '' check (char_length(description) <= 300),
  config           jsonb not null,
  svg_asset        text,
  asset_size_bytes integer not null default 0
                   check (asset_size_bytes >= 0 and asset_size_bytes <= 5242880),
  -- Default privat: hanya bisa dipakai pemilik sampai direview manual admin
  is_public        boolean not null default false,
  review_status    text not null default 'private'
                   check (review_status in ('private', 'pending_review', 'approved', 'rejected')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists video_styles_owner_idx
  on public.video_styles (owner_id, updated_at desc);

create table if not exists public.video_edit_specs (
  id                 uuid primary key default gen_random_uuid(),
  script_id          uuid not null references public.video_scripts(id) on delete cascade,
  user_id            uuid not null references auth.users(id) on delete cascade,
  style_source       text not null check (style_source in ('preset', 'custom')),
  style_key          text not null,
  style_name         text not null,
  spec_json          jsonb not null,
  total_duration_sec integer not null check (total_duration_sec >= 1),
  attempts_used      integer not null check (attempts_used between 1 and 3),
  provider           text,
  model              text,
  version_number     integer not null check (version_number >= 1),
  created_at         timestamptz not null default now(),
  unique (script_id, version_number)
);

create index if not exists video_edit_specs_script_idx
  on public.video_edit_specs (script_id, version_number desc);

-- RLS aktif TANPA policy + cabut hak anon/authenticated:
-- hanya backend (service role) yang boleh mengakses kedua tabel ini.
alter table public.video_styles enable row level security;
revoke all on table public.video_styles from anon, authenticated;

alter table public.video_edit_specs enable row level security;
revoke all on table public.video_edit_specs from anon, authenticated;
