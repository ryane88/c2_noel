import {readFile} from "node:fs/promises";
const schedule = JSON.parse(await readFile(new URL("../docs/schedule.json", import.meta.url)));
if (schedule.length !== 24 || schedule.some(value => !Number.isInteger(value) || value < 1)) {
    throw new Error("Le calendrier doit contenir 24 distances entières positives.");
}
const rows = schedule.map((km, index) => {
    const day = index + 1;
    const date = "2026-12-" + String(day).padStart(2, "0");
    return `    (${day}, '${date}', ${km}, 'porte-${day}', 'porte-24', 'Bravo ! Une course de plus vers Noël !')`;
});
process.stdout.write("insert into public.challenges (day, challenge_date, distance_km, illustration, reward_illustration, message)\nvalues\n"
    + rows.join(",\n") + "\non conflict (day) do nothing;\n");
