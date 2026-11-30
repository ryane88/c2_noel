import assert from "node:assert/strict";
import {readdir, readFile} from "node:fs/promises";
const {PGlite} = await import(process.env.C2_PGLITE || "@electric-sql/pglite");
const db = new PGlite();
const migrationDir = new URL("../supabase/migrations/", import.meta.url);
const [migration, upgrade, multiple, evening] = (await readdir(migrationDir)).sort();
const query = async (sql, parameters) => (await db.query(sql, parameters)).rows;
const alice = "11111111-1111-4111-8111-111111111111";
const belle = "22222222-2222-4222-8222-222222222222";
const addUser = (id, name, prefix) => query("insert into auth.users values ($1, $2, $3)", [
    id, prefix.repeat(32) + "@c2-noel.invalid", {c2_username: name}
]);
const impersonate = async (role, id = "") => {
    await db.exec("reset role");
    await query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    await db.exec("set role " + role);
};
try {
    await db.exec(`
        create role anon;
        create role authenticated;
        create schema auth;
        create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
        create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        grant usage on schema auth to anon, authenticated;
    `);
    await db.exec(await readFile(new URL(migration, migrationDir), "utf8"));
    const source = JSON.parse(await readFile(new URL("../docs/schedule.json", import.meta.url)));
    const schedule = await query("select day, distance_km from challenges order by day");
    assert.deepEqual(schedule.map(row => row.day), Array.from({length: 24}, (_, i) => i + 1));
    assert.deepEqual(schedule.map(row => row.distance_km), source);
    assert.equal(source.reduce((sum, value) => sum + value, 0), 83);
    await addUser(alice, "Émile", "a");
    await addUser(belle, "Belle", "b");
    const duplicate = "33333333-3333-4333-8333-333333333333";
    await assert.rejects(addUser(duplicate, "émile", "c"), {code: "23505"});
    assert.deepEqual(await query("select id from auth.users where id=$1", [duplicate]), []);
    const [aliceProfile] = await query("select id from participants where auth_user_id=$1", [alice]);
    const [belleProfile] = await query("select id from participants where auth_user_id=$1", [belle]);
    // Put one challenge either side of the real Toronto date, regardless of when CI runs.
    await db.exec("update challenges set challenge_date = challenge_date + interval '200 years'");
    await db.exec("update challenges set challenge_date = public.c2_today() - 1 where day = 1");
    await db.exec("update challenges set challenge_date = public.c2_today() where day = 2");
    await impersonate("anon");
    assert.equal((await query("select * from challenges")).length, 24);
    assert.equal((await query("select c2_name_available('ÉMILE') as available"))[0].available, false);
    assert.equal((await query("select * from c2_standings")).length, 2);
    await assert.rejects(query("select * from completions"), {code: "42501"});
    await impersonate("authenticated", alice);
    assert.deepEqual(await query("select id, username from participants"), [{id: aliceProfile.id, username: "Émile"}]);
    const add = (id, day) => query(
        "insert into completions(participant_id, challenge_day) values($1,$2) on conflict(participant_id,challenge_day) do nothing",
        [id, day]
    );
    await add(aliceProfile.id, 1);
    await add(aliceProfile.id, 1);
    await add(aliceProfile.id, 2);
    await assert.rejects(add(aliceProfile.id, 3), {code: "42501"});
    await assert.rejects(add(belleProfile.id, 1), {code: "42501"});
    const original = await query("select * from completions order by challenge_day");
    await db.exec("reset role");
    await db.exec(await readFile(new URL(upgrade, migrationDir), "utf8"));
    await impersonate("authenticated", alice);
    assert.deepEqual(await query("select * from completions order by challenge_day"),
        original.map(row => ({...row, challenge_type: "run"})));
    const correct = (id, day, type) => query(
        "update completions set challenge_type=$3 where participant_id=$1 and challenge_day=$2 returning *",
        [id, day, type]
    );
    const [changed] = await correct(aliceProfile.id, 1, "concept2");
    assert.deepEqual(changed, {...original[0], challenge_type: "concept2"});
    await assert.rejects(correct(aliceProfile.id, 1, "unknown"), {code: "23514"});
    await assert.rejects(query("update completions set challenge_day=2 where challenge_day=1"), {code: "42501"});
    await db.exec("reset role");
    await db.exec("update challenges set challenge_date = public.c2_today() + 1 where day = 2");
    await impersonate("authenticated", alice);
    assert.deepEqual(await correct(aliceProfile.id, 2, "lutin"), []);
    await impersonate("authenticated", belle);
    assert.deepEqual(await query("select * from completions"), []);
    assert.deepEqual(await correct(aliceProfile.id, 1, "lutin"), []);
    assert.deepEqual(await query("delete from completions where participant_id=$1 returning id", [aliceProfile.id]), []);
    await query("insert into completions(participant_id,challenge_day,challenge_type) values ($1,1,'lutin')", [belleProfile.id]);
    await assert.rejects(query("insert into completions(participant_id,challenge_day,challenge_type) values ($1,1,'run')", [belleProfile.id]), {code:"23505"});
    await impersonate("anon");
    const [stats] = await query("select sum(completed_days)::int as days, sum(total_km)::int as km, sum(run_count)::int as runs, sum(concept2_count)::int as erg, sum(lutin_count)::int as lutin from c2_standings");
    assert.deepEqual(stats, {days: 3, km: 4, runs: 1, erg: 1, lutin: 1});
    await impersonate("authenticated", alice);
    assert.equal((await query("delete from completions where challenge_day=1 returning id")).length, 1);
    assert.equal((await query("select challenge_day from completions"))[0].challenge_day, 2);
    await db.exec("reset role");
    await db.exec(await readFile(new URL(multiple, migrationDir), "utf8"));
    await impersonate("authenticated", belle);
    const saveDay = (day, types, expected) => query("select c2_save_day($1::smallint,$2,$3) as types", [day, types, expected]);
    const all = ["run", "concept2", "lutin"];
    const [originalBelle] = await query("select * from completions");
    assert.deepEqual(await saveDay(1, all, ["lutin"]), [{types: all}]);
    const [updatedBelle] = await query("select * from completions");
    assert.equal(updatedBelle.id, originalBelle.id);
    assert.deepEqual(await saveDay(1, [], ["lutin"]), [{types: all}]);
    await assert.rejects(saveDay(1, ["run", "run"], all), {code: "23514"});
    await assert.rejects(saveDay(2, ["run"], []));
    await impersonate("anon");
    await assert.rejects(saveDay(1, [], all), {code: "42501"});
    const [multipleStats] = await query("select completed_days::int, run_count::int, concept2_count::int, lutin_count::int from c2_standings where username='Belle'");
    assert.deepEqual(multipleStats, {completed_days:1, run_count:1, concept2_count:1, lutin_count:1});
    await impersonate("authenticated", belle);
    assert.deepEqual(await saveDay(1, [], all), [{types:[]}]);
    await db.exec("reset role");
    await db.exec(await readFile(new URL(evening, migrationDir), "utf8"));
    await impersonate("anon");
    const calendarDate = async at => (await query("select c2_calendar_date($1::timestamptz)::text as day", [at]))[0].day;
    assert.equal(await calendarDate("2026-11-30T21:00:00-05:00"), "2026-11-30");
    assert.equal(await calendarDate("2026-12-01T20:59:59-05:00"), "2026-12-01");
    assert.equal(await calendarDate("2026-12-01T21:00:00-05:00"), "2026-12-02");
    assert.equal(await calendarDate("2026-12-02T00:00:00-05:00"), "2026-12-02");
    assert.equal(await calendarDate("2026-12-23T21:00:00-05:00"), "2026-12-24");
    console.log("PostgreSQL : calendrier, inscription atomique, fuseau, unicité, RLS et statistiques vérifiés.");
} finally {
    await db.close();
}
