-- Fase 6: metadata video hasil render (file disimpan di Cloudflare R2, retensi 7 hari, kuota 500MB/akun).
-- Jalankan di Supabase Dashboard → SQL Editor (atau `supabase db push`).

create table if not exists public.rendered_videos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  script_id       uuid references public.video_scripts(id) on delete set null,
  render_job_id   uuid references public.render_jobs(id) on delete set null,
  title           text not null check (char_length(title) between 1 and 120),
  r2_file_key     text not null unique,
  file_size_bytes bigint not null check (file_size_bytes >= 0),
  duration_sec    integer not null default 0 check (duration_sec >= 0),
  -- Checkpoint 2: approval final sebelum/saat siap didownload
  approval_status text not null default 'pending_review'
                  check (approval_status in ('pending_review', 'approved', 'rejected')),
  downloaded_at   timestamptz,
  -- Retensi otomatis 7 hari sejak selesai dirender
  expires_at      timestamptz not null default (now() + interval '7 days'),
  created_at      timestamptz not null default now()
);

create index if not exists rendered_videos_user_created_idx
  on public.rendered_videos (user_id, created_at desc);

create index if not exists rendered_videos_expires_idx
  on public.rendered_videos (expires_at);

-- RLS aktif TANPA policy + cabut hak anon/authenticated
alter table public.rendered_videos enable row level security;
revoke all on table public.rendered_videos from anon, authenticated;
