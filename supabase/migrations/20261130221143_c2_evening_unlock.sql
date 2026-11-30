begin;

create function public.c2_calendar_date(at_time timestamptz)
returns date
language sql immutable security invoker set search_path = ''
as $$
    select local_time::date + case
        when local_time::date >= date '2026-12-01' and local_time::time >= time '21:00' then 1
        else 0
    end
    from (select at_time at time zone 'America/Toronto' as local_time) as clock;
$$;

revoke all on function public.c2_calendar_date(timestamptz) from public, anon, authenticated;
grant execute on function public.c2_calendar_date(timestamptz) to anon, authenticated;

-- Existing read, insert and correction paths all use this availability date.
create or replace function public.c2_today()
returns date language sql stable security invoker set search_path = ''
as $$ select public.c2_calendar_date(now()) $$;

commit;
