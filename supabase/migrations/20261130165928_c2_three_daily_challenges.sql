begin;

alter table public.completions
    add column challenge_type text not null default 'run'
    check (challenge_type in ('run', 'concept2', 'lutin'));

grant insert (challenge_type), update (challenge_type)
    on public.completions to authenticated;

create policy own_available_completions_update on public.completions
    for update to authenticated
    using (
        participant_id in (select id from public.participants)
        and challenge_day in (select day from public.challenges where challenge_date <= (select public.c2_today()))
    )
    with check (
        participant_id in (select id from public.participants)
        and challenge_day in (select day from public.challenges where challenge_date <= (select public.c2_today()))
    );

-- Keep the public view signature compatible with users still running the previous client.
create or replace view public.c2_standings with (security_barrier = true) as
select participant.username,
    count(completion.id) as completed_days,
    coalesce(sum(challenge.distance_km) filter (where completion.challenge_type = 'run'), 0) as total_km,
    count(*) filter (where completion.challenge_type = 'run') as run_count,
    count(*) filter (where completion.challenge_type = 'concept2') as concept2_count,
    count(*) filter (where completion.challenge_type = 'lutin') as lutin_count
from public.participants participant
left join public.completions completion on completion.participant_id = participant.id
left join public.challenges challenge on challenge.day = completion.challenge_day
group by participant.id, participant.username;

commit;
