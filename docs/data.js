import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const stateKey = "c2-noel-demo-v1";
const legacyCredentials = code => ({email: code.slice(0, 32) + "@c2-noel.invalid", password: code.slice(32)});
export const validName = name => /^[\p{L}\p{N}][\p{L}\p{N} _.'’-]{1,23}$/u.test(name);
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, "0")).join("");

export const validCode = code => /^[^\s\p{C}]{6,64}$/u.test(code);
export const legacyCode = code => /^[a-f0-9]{64}$/i.test(code);
const nameKey = username => username.toLowerCase().normalize("NFC");

async function digestHex(value) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function namedCredentials(username, code) {
    const id = (await digestHex("c2-noel-access-v1:" + nameKey(username))).slice(0, 32);
    const password = await digestHex("c2-noel-password-v1:" + id + ":" + code);
    return {email: id + "@c2-noel.invalid", password};
}

function demoBackend(schedule) {
    const read = () => JSON.parse(localStorage.getItem(stateKey) || '{"accounts":[],"active":null}');
    const write = state => localStorage.setItem(stateKey, JSON.stringify(state));
    return {
        async profile() {
            const state = read();
            return state.accounts.find(account => account.code === state.active) || null;
        },
        async standings() {
            return read().accounts.map(({username, days}) => ({
                username, completed_days: days.length,
                total_km: days.reduce((sum, day) => sum + schedule[day - 1].distance_km, 0)
            })).sort((a, b) => a.username.localeCompare(b.username, "fr-CA"));
        },
        async register(username, code) {
            const state = read();
            if (state.accounts.some(account => account.username.toLowerCase() === username.toLowerCase())) {
                throw new Error("Nom déjà utilisé. Choisis un autre nom.");
            }
            const account = {username, code: randomCode(), recovery: code || null, days: []};
            state.accounts.push(account);
            state.active = account.code;
            write(state);
        },
        async restore(username, code) {
            const state = read();
            const match = state.accounts.find(account => username
                ? nameKey(account.username) === nameKey(username) && account.recovery === code
                : !Object.hasOwn(account, "recovery") && account.code === code.toLowerCase());
            if (!match) throw new Error("Nom ou code d’accès invalide.");
            state.active = match.code;
            write(state);
        },
        async toggle(day, completed) {
            const state = read();
            const profile = state.accounts.find(account => account.code === state.active);
            if (!profile) throw new Error("Récupère ton accès pour continuer.");
            const days = new Set(profile.days);
            completed ? days.delete(day) : days.add(day);
            profile.days = [...days];
            write(state);
        },
        async signOut() { const state = read(); state.active = null; write(state); }
    };
}

function result({data, error}, message) {
    if (error) throw new Error(message);
    return data;
}

export async function makeBackend(demo, schedule) {
    if (demo) return demoBackend(schedule);
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
    await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "./vendor/supabase.js";
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
    });
    const client = globalThis.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {detectSessionInUrl: false, storageKey: "c2-noel-auth-v1"}
    });
    return {
        async schedule() {
            return result(await client.from("challenges").select("*").order("day"), "Calendrier temporairement indisponible.");
        },
        async today() {
            return result(await client.rpc("c2_today"), "Impossible de vérifier la date du défi.");
        },
        async profile() {
            const {session} = result(await client.auth.getSession(), "Impossible de vérifier ton accès.");
            if (!session) return null;
            const profile = result(await client.from("participants").select("id,username").maybeSingle(), "Impossible de charger ton profil.");
            if (!profile) return null;
            const completions = result(await client.from("completions").select("challenge_day"), "Impossible de charger tes courses.");
            return {...profile, days: completions.map(row => row.challenge_day)};
        },
        async standings() {
            const rows = [];
            const batch = 500;
            for (let offset = 0; ; offset += batch) {
                const page = result(await client.from("c2_standings").select("username,completed_days,total_km")
                    .order("username").range(offset, offset + batch - 1), "Statistiques de groupe temporairement indisponibles.");
                rows.push(...page);
                if (page.length < batch) return rows;
            }
        },
        async register(username, code) {
            const available = result(await client.rpc("c2_name_available", {candidate: username}), "Impossible de vérifier le nom.");
            if (!available) throw new Error("Nom déjà utilisé. Choisis un autre nom.");
            const {error, data} = await client.auth.signUp({...await namedCredentials(username, code || randomCode()), options: {data: {c2_username: username}}});
            if (error || !data.session) {
                const stillAvailable = await client.rpc("c2_name_available", {candidate: username});
                if (stillAvailable.data === false) throw new Error("Nom déjà utilisé. Choisis un autre nom.");
                throw new Error("L’inscription n’a pas abouti. Réessaie dans quelques instants.");
            }
        },
        async restore(username, code) {
            const credentials = username ? await namedCredentials(username, code) : legacyCredentials(code.toLowerCase());
            result(await client.auth.signInWithPassword(credentials), "Impossible de récupérer l’accès. Vérifie ton nom et ton code.");
        },
        async toggle(day, completed, profile) {
            const query = client.from("completions");
            const update = completed
                ? query.delete().eq("participant_id", profile.id).eq("challenge_day", day)
                : query.upsert({participant_id: profile.id, challenge_day: day}, {
                    onConflict: "participant_id,challenge_day", ignoreDuplicates: true
                });
            result(await update, "La course n’a pas été mise à jour. Vérifie la date ou réessaie.");
        },
        async signOut() {
            result(await client.auth.signOut({scope: "local"}), "Impossible de fermer la session.");
        }
    };
}
