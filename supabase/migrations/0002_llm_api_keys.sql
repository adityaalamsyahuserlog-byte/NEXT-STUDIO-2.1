-- Fase 2: tabel API key LLM milik user (BYOK, terenkripsi AES-256-GCM).
-- Jalankan di Supabase Dashboard → SQL Editor (atau `supabase db push`).

create table if not exists public.llm_api_keys (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  provider       text not null
                 check (provider in ('openai', 'gemini', 'anthropic', 'groq', 'openrouter', 'custom')),
  label          text not null check (char_length(label) between 1 and 60),
  model          text,
  base_url       text,
  encrypted_key  text not null,
  key_preview    text not null,
  is_active      boolean not null default true,
  priority       integer not null default 0,
  last_used_at   timestamptz,
  cooldown_until timestamptz,
  failure_count  integer not null default 0 check (failure_count >= 0),
  last_error     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists llm_api_keys_user_active_idx
  on public.llm_api_keys (user_id, is_active, priority, created_at);

-- Batasi maksimal 10 API key per akun secara atomik di level database.
create or replace function public.enforce_max_llm_api_keys()
returns trigger
language plpgsql
as $$
declare
  current_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select count(*) into current_count
    from public.llm_api_keys
   where user_id = new.user_id;
  if current_count >= 10 then
    raise exception 'Maksimal 10 API key per akun'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists llm_api_keys_max_per_user on public.llm_api_keys;
create trigger llm_api_keys_max_per_user
  before insert on public.llm_api_keys
  for each row execute function public.enforce_max_llm_api_keys();

-- RLS aktif TANPA policy + cabut hak anon/authenticated:
-- hanya backend (service role) yang boleh membaca/menulis tabel ini,
-- supaya `encrypted_key` tidak pernah bisa diakses langsung dari browser.
alter table public.llm_api_keys enable row level security;
revoke all on table public.llm_api_keys from anon, authenticated;
