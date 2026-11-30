import {makeBackend, legacyCode, validCode, validName, challengeTypes, countTypes} from "./data.js?v=defis-multiples";
import {conceptDays, conceptSource, elfDays, exerciseHelp} from "./workouts.js";

const order = [17, 4, 22, 8, 1, 13, 6, 24, 11, 19, 3, 15, 21, 9, 2, 16, 23, 5, 12, 20, 7, 14, 10, 18];
const tz = "America/Toronto";
const kilos = new Intl.NumberFormat("fr-CA");
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
const $ = selector => document.querySelector(selector);
const demo = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
    new URLSearchParams(location.search).get("demo") === "1";
const dialog = $("#modal");
const content = $("#modal-content");
let schedule, backend, profile, selected, choice, date, returnFocus, busy = false;

const deviceDate = () => {
    const parts = Object.fromEntries(dateFormat.formatToParts().map(({type,value}) => [type,value]));
    return [parts.year, parts.month, parts.day].join("-");
};
const labels = {run: "🏃 La course du jour", concept2: "🚣 Le défi Concept2", lutin: "🎁 Le défi du lutin"};
const badgeNames = {run: "Le renne du C2", concept2: "Le rameur du Père Noël", lutin: "L’elfe du C2"};
const completed = day => profile?.completions[day] ?? [];
const sameTypes = (a, b) => a.length === b.length && a.every(type => b.includes(type));
const kilometres = n => kilos.format(n) + " km";
const artwork = name => "art/" + name + ".jpg?v=lumieres";
const setText = (selector, text) => { $(selector).textContent = text; };

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}
function notice(message) {
    setText("#notice", message);
    $("#notice").hidden = !message;
}
function dateLabel(day) {
    return day === 1 ? "1er décembre" : day + " décembre";
}
function render() {
    const doors = $("#doors");
    const personal = $("#personal-calendar");
    if (!doors.childElementCount) {
        for (const day of order) {
            const door = element("button", undefined, "door");
            door.type = "button";
            door.dataset.day = day;
            const img = element("img");
            img.alt = "";
            img.width = img.height = 224;
            img.loading = "lazy";
            door.append(img, element("span", day, "number"), element("span", "", "state"));
            door.querySelector(".state").ariaHidden = "true";
            door.addEventListener("click", () => {
                selected = schedule[day - 1];
                choice = new Set(completed(day));
                if (selected.challenge_date <= date) showDay();
            });
            doors.append(door);
        }
        for (const {day} of schedule) personal.append(element("li", day));
    }
    for (const door of doors.children) {
        const day = Number(door.dataset.day);
        const challenge = schedule[day - 1];
        const done = completed(day).length > 0;
        door.disabled = challenge.challenge_date > date;
        door.classList.toggle("done", done);
        door.setAttribute("aria-label", dateLabel(day) + (door.disabled ? " · À venir" : done ? " · Terminée" : " · À ouvrir"));
        const src = artwork(done ? challenge.reward_illustration : challenge.illustration);
        const img = door.querySelector("img");
        if (img.getAttribute("src") !== src) img.src = src;
        door.querySelector(".state").textContent = door.disabled ? "◷" : done ? "✓" : "○";
    }
    const entries = Object.values(profile?.completions ?? {});
    const count = entries.length;
    const counts = countTypes(entries.flat());
    const distance = schedule.reduce((sum, item) => sum + (completed(item.day).includes("run") ? item.distance_km : 0), 0);
    setText("#personal-days", count + "/" + schedule.length);
    setText("#personal-km", kilometres(distance));
    for (const type of challengeTypes) setText("#personal-" + type, counts[type]);
    Object.assign($("#personal-bar"), {max: schedule.length, value: count});
    const medals = $("#medal");
    medals.replaceChildren();
    if (count === schedule.length) {
        medals.append(element("li", "🏅 L’athlète du pôle Nord"));
        for (const type of challengeTypes) {
            if (counts[type] === schedule.length) medals.append(element("li", "🏅 " + badgeNames[type]));
        }
    }
    medals.hidden = !medals.childElementCount;
    Array.from(personal.children).forEach((cell, index) => {
        const done = completed(index + 1).length > 0;
        cell.classList.toggle("done", done);
        cell.textContent = (index + 1) + (done ? " ✓" : "");
    });
    setText("#account", profile?.username || "Mon accès");
}
async function refreshStandings() {
    if (!backend) {
        setText("#standings-empty", "Les statistiques seront disponibles au lancement.");
        return;
    }
    try {
        const rows = await backend.standings();
        setText("#group-people", kilos.format(rows.length));
        setText("#group-days", kilos.format(rows.reduce((sum, row) => sum + Number(row.completed_days), 0)));
        for (const type of challengeTypes) {
            setText("#group-" + type, kilos.format(rows.reduce((sum, row) => sum + Number(row[type + "_count"]), 0)));
        }
        const tbody = $("#standings tbody");
        tbody.replaceChildren();
        for (const athlete of rows) {
            const row = element("tr");
            const name = element("th", athlete.username);
            name.scope = "row";
            row.append(name);
            for (const type of challengeTypes) row.append(element("td", athlete[type + "_count"]));
            row.append(element("td", athlete.completed_days + "/" + schedule.length));
            tbody.append(row);
        }
        $("#standings").hidden = !rows.length;
        setText("#standings-empty", rows.length ? "" : "Le tableau se remplira dès les premières inscriptions.");
    } catch (error) {
        setText("#standings-empty", error.message);
    }
}
function show(nodes) {
    if (!dialog.open) {
        returnFocus = document.activeElement;
        dialog.showModal();
    }
    content.replaceChildren(nodes);
    const title = $("#modal-title");
    title.tabIndex = -1;
    (content.querySelector("input") || title).focus();
}
function template(id) { return $("#" + id).content.cloneNode(true); }
function operation(control, action) {
    if (busy) return;
    busy = true;
    control.disabled = true;
    $("#close").disabled = true;
    Promise.resolve().then(action).catch(error => {
        const feedback = content.querySelector(".feedback");
        if (feedback) feedback.textContent = error.message;
    }).finally(() => {
        busy = false;
        control.disabled = false;
        $("#close").disabled = false;
    });
}
function challengeCard(type, options) {
    const card = element("div", undefined, "challenge-card");
    const label = element("label");
    const input = element("input");
    input.type = "checkbox";
    input.name = "challenge-type";
    input.value = type;
    input.checked = choice.has(type);
    input.addEventListener("change", () => options.onSelect(type, input.checked));
    label.append(input, element("span", labels[type]));
    card.append(label, ...options.body);
    return card;
}

function sourceLink(label, url) {
    const link = element("a", label);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
}

function conceptBody(day) {
    const {instruction, links, sourceDay} = conceptDays[day - 1];
    const actions = element("p");
    for (const {label, url} of links) {
        if (actions.childElementCount) actions.append(" · ");
        actions.append(sourceLink(label === "ErgData" ? label : "ErgData · " + label, url));
    }
    if (actions.childElementCount) actions.append(" · ");
    actions.append(sourceLink("Calendrier Concept2 · jour " + sourceDay, conceptSource));
    return [element("p", instruction), actions];
}

function elfBody(day) {
    const [name, instruction] = elfDays[day - 1];
    const guide = element("details");
    guide.append(element("summary", "Mouvements et consignes"));
    const list = element("dl");
    for (const [term, explanation] of Object.entries(exerciseHelp)) {
        if (instruction.includes(term)) list.append(element("dt", term), element("dd", explanation));
    }
    if (list.childElementCount) guide.append(list);
    guide.append(element("p", "Une version adaptée compte aussi. Les durées de maintien sont cumulatives. Pour les mouvements alternés, compte les répétitions au total, sauf indication contraire."));
    return [
        element("strong", name), element("p", instruction), guide,
        element("p", "Adapte le défi à ton niveau. Prends des pauses au besoin et privilégie la qualité des mouvements.", "exercise-note")
    ];
}

function showDay(message = "") {
    const {day, distance_km, reward_illustration, message: rewardMessage} = selected;
    const view = template("day-dialog");
    const options = view.querySelector(".challenge-options");
    const actions = view.querySelector(".challenge-actions");
    const action = view.querySelector(".action");
    const existing = completed(day);
    view.querySelector("h2").textContent = dateLabel(day);
    view.querySelector(".feedback").textContent = message;
    const selectedTypes = () => challengeTypes.filter(type => choice.has(type));
    const changed = () => !sameTypes(selectedTypes(), existing);
    const onSelect = (type, checked) => {
        if (checked) choice.add(type);
        else choice.delete(type);
        action.disabled = !changed();
    };
    for (const [type, body] of [
        ["run", [element("p", kilometres(distance_km))]],
        ["concept2", conceptBody(day)],
        ["lutin", elfBody(day)]
    ]) options.append(challengeCard(type, {body, onSelect}));
    action.disabled = !changed();
    if (existing.length) {
        const reward = element("img", undefined, "reward");
        reward.src = artwork(reward_illustration);
        reward.alt = "";
        options.before(reward, element("p", "Défis enregistrés : " + existing.map(type => labels[type]).join(" · ")));
        action.textContent = "Mettre à jour mes défis";
        const undo = element("button", "Annuler les défis du jour", "text-button");
        undo.type = "button";
        undo.addEventListener("click", () => operation(undo, () => save([], "Les défis du jour ont été retirés.")));
        actions.append(undo);
    }
    async function save(types, success) {
        const saved = await backend.saveCompletion(day, types, profile);
        if (saved.length) profile.completions[day] = saved;
        else delete profile.completions[day];
        choice = new Set(saved);
        render();
        showDay(sameTypes(saved, types) ? success : "Tes défis ont changé sur un autre appareil. Vérifie la sélection et réessaie.");
        await refreshStandings();
    }
    action.addEventListener("click", () => {
        if (!changed()) return;
        if (!backend) return setText(".feedback", "Les inscriptions seront disponibles au lancement.");
        if (!profile) return showJoin();
        const success = existing.length ? "Tes défis ont été mis à jour." :
            rewardMessage.replace("Une course", "Un défi");
        operation(action, () => save(selectedTypes(), success));
    });
    show(view);
}
function showJoin() {
    const view = template("join-dialog");
    const form = view.querySelector("form");
    view.querySelector(".restore").addEventListener("click", showRestore);
    form.addEventListener("submit", event => {
        event.preventDefault();
        const username = form.elements.username.value.trim().normalize("NFC");
        if (!validName(username)) return setText(".feedback", "Choisis de 2 à 24 caractères. Utilise des lettres, des chiffres, des espaces ou des signes simples.");
        const code = form.elements.code.value.trim().normalize("NFC");
        if (code && !validCode(code)) return setText(".feedback", "Choisis un code de 6 à 64 caractères, ou laisse le champ vide.");
        operation(form.querySelector("button"), async () => {
            await backend.register(username, code);
            await updateProfile();
            if (selected) showDay();
            else dialog.close();
        });
    });
    show(view);
}
function showRestore() {
    const view = template("restore-dialog");
    const form = view.querySelector("form");
    view.querySelector(".join").addEventListener("click", showJoin);
    form.addEventListener("submit", event => {
        event.preventDefault();
        const username = form.elements.username.value.trim().normalize("NFC");
        const code = form.elements.code.value.trim().normalize("NFC");
        if (username ? !validName(username) || !validCode(code) : !legacyCode(code)) {
            return setText(".feedback", "Entre ton nom et ton code d’au moins 6 caractères, ou seulement ton ancien code de 64 caractères.");
        }
        operation(form.querySelector("button"), async () => {
            await backend.restore(username, code);
            await updateProfile();
            if (selected) showDay();
            else dialog.close();
        });
    });
    show(view);
}
function accountTitle(text) {
    const title = element("h2", text);
    title.id = "modal-title";
    const view = document.createDocumentFragment();
    view.append(title);
    return view;
}
function showAccount() {
    selected = null;
    if (!backend) {
        const view = accountTitle("Mon accès");
        view.append(element("p", "Les accès seront disponibles au lancement."));
        return show(view);
    }
    if (!profile) return showRestore();
    const view = accountTitle("Mon accès");
    const signOut = element("button", "Fermer ma session", "primary");
    const feedback = element("p", "", "feedback");
    feedback.role = "status";
    signOut.addEventListener("click", () => operation(signOut, async () => {
        await backend.signOut();
        await updateProfile();
        dialog.close();
    }));
    view.append(element("p", "Session de " + profile.username + "."),
        element("p", "Si tu fermes ta session sans code d’accès, tu pourrais perdre l’accès à tes défis."),
        feedback, signOut);
    show(view);
}
async function updateProfile() {
    profile = await backend.profile();
    render();
    await refreshStandings();
}
async function syncClock() {
    if (demo) date = $("#demo-date").value;
    else if (backend) date = await backend.today();
    else date = deviceDate();
    render();
}
async function init() {
    const distances = await fetch("./schedule.json").then(response => {
        if (!response.ok) throw new Error("Le calendrier est indisponible.");
        return response.json();
    });
    schedule = distances.map((distance_km, i) => {
        const day = i + 1;
        return {day, distance_km, challenge_date: "2026-12-" + String(day).padStart(2, "0"),
            illustration: "porte-" + day, reward_illustration: "porte-24", message: "Bravo ! Une course de plus vers Noël !"};
    });
    backend = await makeBackend(demo);
    if (demo) {
        $("#demo").hidden = false;
        $("#demo-date").addEventListener("change", () => { if ($("#demo-date").value) syncClock(); });
    } else if (backend) {
        try {
            const live = await backend.schedule();
            if (live.length !== order.length || live.some((item, i) => item.day !== i + 1)) throw new Error("Calendrier incomplet.");
            schedule = live;
        } catch {
            notice("Le calendrier partagé est temporairement indisponible.");
        }
    }
    try { await syncClock(); }
    catch {
        date = deviceDate();
        render();
        notice("L’heure du défi est temporairement indisponible. Le serveur vérifie encore chaque course.");
    }
    if (backend) {
        try { profile = await backend.profile(); } catch (error) { notice(error.message); }
        render();
    }
    $("#account").addEventListener("click", showAccount);
    $("#close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
    dialog.addEventListener("close", () => returnFocus?.focus());
    await refreshStandings();
    if (!demo) {
        const refresh = () => {
            if (!document.hidden && !busy) {
                syncClock().catch(() => {});
                refreshStandings();
            }
        };
        window.setInterval(refresh, 60000);
        document.addEventListener("visibilitychange", refresh);
    }
}
init().catch(() => notice("Le calendrier n’a pas pu être chargé. Recharge la page pour réessayer."));
