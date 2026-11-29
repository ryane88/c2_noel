import {makeBackend, newCode, validName} from "./data.js";

const order = [17, 4, 22, 8, 1, 13, 6, 24, 11, 19, 3, 15, 21, 9, 2, 16, 23, 5, 12, 20, 7, 14, 10, 18];
const tz = "America/Toronto";
const kilos = new Intl.NumberFormat("fr-CA");
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
const $ = selector => document.querySelector(selector);
const demo = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
    new URLSearchParams(location.search).get("demo") === "1";
const dialog = $("#modal");
const content = $("#modal-content");
let schedule, backend, profile, selected, date, returnFocus, busy = false;

const deviceDate = () => {
    const parts = Object.fromEntries(dateFormat.formatToParts().map(({type,value}) => [type,value]));
    return [parts.year, parts.month, parts.day].join("-");
};
const completed = day => profile?.days.includes(day) ?? false;
const kilometres = n => kilos.format(n) + " km";
const artwork = name => "art/" + name + ".jpg";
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
                if (selected.challenge_date <= date) showDay();
            });
            doors.append(door);
        }
        for (const {day} of schedule) personal.append(element("li", day));
    }
    for (const door of doors.children) {
        const day = Number(door.dataset.day);
        const challenge = schedule[day - 1];
        const done = completed(day);
        door.disabled = challenge.challenge_date > date;
        door.classList.toggle("done", done);
        door.setAttribute("aria-label", dateLabel(day) + (door.disabled ? " · À venir" : done ? " · Terminée" : " · À ouvrir"));
        const src = artwork(done ? challenge.reward_illustration : challenge.illustration);
        const img = door.querySelector("img");
        if (img.getAttribute("src") !== src) img.src = src;
        door.querySelector(".state").textContent = door.disabled ? "◷" : done ? "✓" : "○";
    }
    const count = schedule.filter(item => completed(item.day)).length;
    const total = schedule.reduce((sum, item) => sum + item.distance_km, 0);
    const distance = schedule.reduce((sum, item) => sum + (completed(item.day) ? item.distance_km : 0), 0);
    setText("#personal-days", count + "/" + schedule.length);
    setText("#personal-km", kilos.format(distance) + "/" + kilometres(total));
    Object.assign($("#personal-bar"), {max: schedule.length, value: count});
    $("#medal").hidden = count !== schedule.length;
    Array.from(personal.children).forEach((cell, index) => {
        const done = completed(index + 1);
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
        setText("#group-km", kilometres(rows.reduce((sum, row) => sum + Number(row.total_km), 0)));
        const tbody = $("#standings tbody");
        tbody.replaceChildren();
        for (const {username, completed_days, total_km} of rows) {
            const row = element("tr");
            const progress = element("progress");
            progress.max = schedule.length;
            progress.value = completed_days;
            progress.setAttribute("aria-label", username + " · " + completed_days + " sur " + schedule.length);
            const name = element("th", username);
            name.scope = "row";
            const bar = element("td");
            bar.append(progress);
            row.append(name, element("td", completed_days), element("td", kilometres(total_km)), bar);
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
function showDay(message = "") {
    const {day, distance_km, reward_illustration, message: rewardMessage} = selected;
    const view = template("day-dialog");
    view.querySelector("h2").textContent = dateLabel(day);
    view.querySelector(".distance").textContent = kilometres(distance_km);
    view.querySelector(".feedback").textContent = message;
    const action = view.querySelector(".action");
    const done = completed(day);
    action.textContent = done ? "Annuler cette course" : "Course terminée !";
    if (done) {
        const reward = element("img", undefined, "reward");
        reward.src = artwork(reward_illustration);
        reward.alt = "";
        view.querySelector(".daily-label").before(reward);
    }
    action.addEventListener("click", () => {
        if (!backend) return setText(".feedback", "Les inscriptions seront disponibles au lancement.");
        if (!profile) return showJoin();
        operation(action, async () => {
            await backend.toggle(day, done, profile);
            profile.days = done ? profile.days.filter(value => value !== day) : [...new Set([...profile.days, day])];
            render();
            showDay(done ? "La course a été retirée." : rewardMessage);
            await refreshStandings();
        });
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
        operation(form.querySelector("button"), async () => {
            const code = newCode();
            await backend.register(username, code);
            showCode(code);
            await updateProfile();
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
        const code = form.elements.code.value.replace(/\s/g, "").toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(code)) return setText(".feedback", "Entre le code d’accès de 64 caractères.");
        operation(form.querySelector("button"), async () => {
            await backend.restore(code);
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
function showCode(code) {
    const view = accountTitle("Ton code d’accès privé");
    const copy = element("button", "Copier le code", "primary");
    const next = element("button", "Continuer", "text-button");
    const feedback = element("p", "", "feedback");
    feedback.role = "status";
    copy.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(code);
            feedback.textContent = "Code copié.";
        } catch {
            feedback.textContent = "Sélectionne le code et copie-le.";
        }
    });
    next.addEventListener("click", async () => {
        if (!profile) {
            operation(next, async () => {
                await updateProfile();
                if (selected) showDay();
                else dialog.close();
            });
        } else if (selected) showDay();
        else dialog.close();
    });
    view.append(element("p", "Enregistre ce code dans un endroit sûr. Il permet de retrouver ton défi sur un autre appareil. Garde-le pour toi."),
        element("code", code, "code"), feedback, copy, next);
    show(view);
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
    view.append(element("p", "Session de " + profile.username + "."), feedback, signOut);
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
    backend = await makeBackend(demo, schedule);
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
