begin;

-- A day remains one completion. Existing rows use their original single type.
alter table public.completions add column challenge_types text[]
    check (
        challenge_types is null or (
            array_ndims(challenge_types) = 1
            and challenge_types <@ array['run', 'concept2', 'lutin']
            and cardinality(challenge_types) = (('run' = any(challenge_types))::int
                + ('concept2' = any(challenge_types))::int + ('lutin' = any(challenge_types))::int)
            and cardinality(challenge_types) between 1 and 3
        )
    );

grant insert (challenge_types), update (challenge_types) on public.completions to authenticated;

create function public.c2_save_day(target_day smallint, types text[], expected text[])
returns text[] language plpgsql security invoker set search_path = ''
as $$
declare
    owner_id uuid;
    actual text[];
begin
    select id into strict owner_id from public.participants;
    if not exists (select 1 from public.challenges where day = target_day and challenge_date <= public.c2_today()) then
        raise exception 'Day is unavailable';
    end if;
    if types is null or expected is null then raise exception 'Missing challenge selections'; end if;

    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || target_day, 0));
    select coalesce(challenge_types, array[challenge_type]) into actual
    from public.completions where participant_id = owner_id and challenge_day = target_day;
    if coalesce(actual, '{}'::text[]) is distinct from expected then
        return coalesce(actual, '{}'::text[]);
    end if;

    if cardinality(types) = 0 then
        delete from public.completions where participant_id = owner_id and challenge_day = target_day;
    else
        insert into public.completions (participant_id, challenge_day, challenge_type, challenge_types)
        values (owner_id, target_day, types[1], types)
        on conflict (participant_id, challenge_day) do update
        set challenge_type = excluded.challenge_type, challenge_types = excluded.challenge_types;
    end if;
    return types;
end;
$$;

revoke all on function public.c2_save_day(smallint, text[], text[]) from public, anon, authenticated;
grant execute on function public.c2_save_day(smallint, text[], text[]) to authenticated;

create or replace view public.c2_standings with (security_barrier = true) as
select participant.username,
    count(completion.id) as completed_days,
    coalesce(sum(challenge.distance_km) filter (where 'run' = any(types.selected)), 0) as total_km,
    count(*) filter (where 'run' = any(types.selected)) as run_count,
    count(*) filter (where 'concept2' = any(types.selected)) as concept2_count,
    count(*) filter (where 'lutin' = any(types.selected)) as lutin_count
from public.participants participant
left join public.completions completion on completion.participant_id = participant.id
left join public.challenges challenge on challenge.day = completion.challenge_day
cross join lateral (select coalesce(completion.challenge_types, array[completion.challenge_type]) as selected) types
group by participant.id, participant.username;

commit;
