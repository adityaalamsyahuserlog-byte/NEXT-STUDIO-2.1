-- Fase 5: tabel pengaturan limit harian, caption/hashtag, dan antrian fair-queue render.
-- Jalankan di Supabase Dashboard → SQL Editor (atau `supabase db push`).

-- 1. Pengaturan aplikasi yang bisa diubah admin tanpa deploy ulang
create table if not exists public.app_settings (
  key         text primary key,
  value_int   integer not null check (value_int >= 1 and value_int <= 10000),
  description text not null default '',
  updated_at  timestamptz not null default now()
);

insert into public.app_settings (key, value_int, description)
values
  ('max_video_per_day', 10, 'Maksimal video generate per hari per akun'),
  ('avg_render_seconds', 45, 'Rata-rata estimasi waktu render per video (detik)')
on conflict (key) do nothing;

-- 2. Hasil caption & hashtag opsional per naskah
create table if not exists public.video_captions (
  id         uuid primary key default gen_random_uuid(),
  script_id  uuid not null references public.video_scripts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  caption    text not null,
  hashtags   text[] not null default '{}',
  platform   text not null default 'general'
             check (platform in ('general', 'tiktok', 'reels', 'shorts')),
  provider   text,
  model      text,
  created_at timestamptz not null default now()
);

create index if not exists video_captions_script_idx
  on public.video_captions (script_id, created_at desc);

-- 3. Antrian render fair-queue (prioritas akun dengan generate paling sedikit hari itu)
create table if not exists public.render_jobs (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references auth.users(id) on delete cascade,
  script_id              uuid not null references public.video_scripts(id) on delete cascade,
  edit_spec_id           uuid not null references public.video_edit_specs(id) on delete cascade,
  caption_id             uuid references public.video_captions(id) on delete set null,
  job_type               text not null default 'preview'
                         check (job_type in ('preview', 'final')),
  status                 text not null default 'queued'
                         check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  daily_usage_at_enqueue integer not null default 0
                         check (daily_usage_at_enqueue >= 0),
  bullmq_job_id          text,
  error_message          text,
  created_at             timestamptz not null default now(),
  started_at             timestamptz,
  completed_at           timestamptz
);

create index if not exists render_jobs_fair_queue_idx
  on public.render_jobs (status, daily_usage_at_enqueue asc, created_at asc);

create index if not exists render_jobs_user_created_idx
  on public.render_jobs (user_id, created_at desc);

-- RLS aktif TANPA policy + cabut hak anon/authenticated di semua tabel
alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;

alter table public.video_captions enable row level security;
revoke all on table public.video_captions from anon, authenticated;

alter table public.render_jobs enable row level security;
revoke all on table public.render_jobs from anon, authenticated;
