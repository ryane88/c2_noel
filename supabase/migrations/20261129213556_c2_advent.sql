begin;

create schema if not exists c2_private;
revoke all on schema c2_private from public, anon, authenticated;

create table public.participants (
    id uuid primary key default gen_random_uuid(),
    username text not null check (char_length(username) between 2 and 24
        and username ~ '^[[:alnum:]][[:alnum:] _.''’-]{1,23}$'
        and username = btrim(username)),
    auth_user_id uuid not null unique references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);
create unique index participants_username_lower_idx on public.participants (lower(username));

create table public.challenges (
    day smallint primary key check (day between 1 and 24),
    challenge_date date not null unique,
    distance_km smallint not null check (distance_km > 0),
    illustration text not null check (illustration ~ '^porte-([1-9]|1[0-9]|2[0-4])$'),
    reward_illustration text not null check (reward_illustration ~ '^porte-([1-9]|1[0-9]|2[0-4])$'),
    message text not null
);

create table public.completions (
    id uuid primary key default gen_random_uuid(),
    participant_id uuid not null references public.participants(id) on delete cascade,
    challenge_day smallint not null references public.challenges(day),
    completed_at timestamptz not null default now(),
    unique (participant_id, challenge_day)
);
create index completions_challenge_day_idx on public.completions(challenge_day);

alter table public.participants enable row level security;
alter table public.challenges enable row level security;
alter table public.completions enable row level security;
revoke all on public.participants, public.challenges, public.completions from public, anon, authenticated;
grant select (id, username) on public.participants to authenticated;
grant select on public.challenges to anon, authenticated;
grant select, delete on public.completions to authenticated;
grant insert (participant_id, challenge_day) on public.completions to authenticated;

create policy own_profile on public.participants for select to authenticated
    using (auth_user_id = (select auth.uid()));
create policy public_schedule on public.challenges for select to anon, authenticated using (true);

create function public.c2_today()
returns date language sql stable security invoker set search_path = ''
as $$ select (now() at time zone 'America/Toronto')::date $$;
revoke all on function public.c2_today() from public, anon, authenticated;
grant execute on function public.c2_today() to anon, authenticated;

create policy own_completions_read on public.completions for select to authenticated
    using (participant_id in (select id from public.participants));
create policy own_completions_delete on public.completions for delete to authenticated
    using (participant_id in (select id from public.participants));
create policy own_available_completions_insert on public.completions for insert to authenticated
    with check (
        participant_id in (select id from public.participants)
        and challenge_day in (select day from public.challenges where challenge_date <= (select public.c2_today()))
    );

create function c2_private.register_participant()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
    if new.email ~ '^[a-f0-9]{32}@c2-noel[.]invalid$' then
        insert into public.participants (username, auth_user_id)
        values (new.raw_user_meta_data ->> 'c2_username', new.id);
    end if;
    return new;
end;
$$;
revoke all on function c2_private.register_participant() from public, anon, authenticated;
create trigger c2_auth_signup after insert on auth.users
    for each row execute function c2_private.register_participant();

-- The view intentionally uses the owner's privileges to aggregate across participants.
-- Expose just screen name and counts, never identifiers, dates, or individual completions.
create view public.c2_standings with (security_barrier = true) as
select participant.username, count(completion.id) as completed_days,
    coalesce(sum(challenge.distance_km), 0) as total_km
from public.participants participant
left join public.completions completion on completion.participant_id = participant.id
left join public.challenges challenge on challenge.day = completion.challenge_day
group by participant.id, participant.username;

revoke all on public.c2_standings from public, anon, authenticated;
grant select on public.c2_standings to anon, authenticated;

create function public.c2_name_available(candidate text)
returns boolean language sql stable security invoker set search_path = ''
as $$
    select not exists (
        select 1 from public.c2_standings where lower(username) = lower(candidate)
    )
$$;
revoke all on function public.c2_name_available(text) from public, anon, authenticated;
grant execute on function public.c2_name_available(text) to anon, authenticated;

insert into public.challenges (day, challenge_date, distance_km, illustration, reward_illustration, message)
values
    (1, '2026-12-01', 3, 'porte-1', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (2, '2026-12-02', 4, 'porte-2', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (3, '2026-12-03', 1, 'porte-3', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (4, '2026-12-04', 3, 'porte-4', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (5, '2026-12-05', 5, 'porte-5', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (6, '2026-12-06', 1, 'porte-6', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (7, '2026-12-07', 4, 'porte-7', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (8, '2026-12-08', 2, 'porte-8', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (9, '2026-12-09', 6, 'porte-9', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (10, '2026-12-10', 1, 'porte-10', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (11, '2026-12-11', 3, 'porte-11', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (12, '2026-12-12', 5, 'porte-12', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (13, '2026-12-13', 2, 'porte-13', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (14, '2026-12-14', 7, 'porte-14', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (15, '2026-12-15', 1, 'porte-15', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (16, '2026-12-16', 4, 'porte-16', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (17, '2026-12-17', 3, 'porte-17', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (18, '2026-12-18', 6, 'porte-18', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (19, '2026-12-19', 1, 'porte-19', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (20, '2026-12-20', 8, 'porte-20', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (21, '2026-12-21', 2, 'porte-21', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (22, '2026-12-22', 5, 'porte-22', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (23, '2026-12-23', 1, 'porte-23', 'porte-24', 'Bravo ! Une course de plus vers Noël !'),
    (24, '2026-12-24', 5, 'porte-24', 'porte-24', 'Bravo ! Une course de plus vers Noël !')
on conflict (day) do nothing;

commit;
