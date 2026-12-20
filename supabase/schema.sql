-- Anonymous human-study storage for the brain test. Run once in the Supabase SQL editor.
-- Stores: board id, board type, score, optional rating bracket, timestamp. No names, emails or IPs.

create table if not exists public.trials (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  position_id text not null check (position_id ~ '^P[0-9]{2}$'),
  board       text not null check (board in ('real', 'random')),
  correct     int  not null check (correct between 0 and 32),
  total       int  not null check (total between 8 and 32 and correct <= total),
  rating      text check (rating in ('none', 'casual', 'club_u1600', 'club_1600_2000', 'expert_2000_plus'))
);

alter table public.trials enable row level security;

-- Visitors may add one row at a time; nobody can read raw rows through the public API.
drop policy if exists "anon insert" on public.trials;
create policy "anon insert" on public.trials for insert to anon with check (true);
revoke select, update, delete on public.trials from anon, authenticated;
grant insert on public.trials to anon;

-- Aggregates only (the view runs as its owner, so it can read the table).
create or replace view public.trial_stats as
  select position_id, board,
         count(*)::int as n,
         round(avg(100.0 * correct / total), 1) as mean_pct
  from public.trials
  group by position_id, board;

create or replace view public.trial_overall as
  select board,
         count(*)::int as n,
         round(avg(100.0 * correct / total), 1) as mean_pct,
         round(stddev_samp(100.0 * correct / total), 1) as sd_pct
  from public.trials
  group by board;

grant select on public.trial_stats, public.trial_overall to anon;

-- Light rate limit: at most 60 rows per minute overall (guards against scripted floods).
create or replace function public.trials_rate_limit() returns trigger language plpgsql security definer as $$
begin
  if (select count(*) from public.trials where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'rate limit';
  end if;
  return new;
end $$;
drop trigger if exists trials_rate_limit on public.trials;
create trigger trials_rate_limit before insert on public.trials for each row execute function public.trials_rate_limit();
