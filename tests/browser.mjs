import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createReadStream, existsSync} from "node:fs";
import {extname} from "node:path";
import {fileURLToPath} from "node:url";
const {chromium} = await import(process.env.C2_PLAYWRIGHT || "playwright");
const root = fileURLToPath(new URL("../docs/", import.meta.url));
const mime = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".jpg":"image/jpeg"};
const server = createServer((request, response) => {
    const uri = new URL(request.url, "http://localhost");
    const file = root + (uri.pathname === "/" ? "index.html" : uri.pathname.slice(1));
    if (!existsSync(file)) {response.writeHead(404).end(); return;}
    response.writeHead(200, {"Content-Type": mime[extname(file)] || "application/octet-stream"});
    createReadStream(file).pipe(response);
});
await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
let browser;
try {
    browser = await chromium.launch({executablePath: process.env.C2_CHROME});
    const url = "http://127.0.0.1:" + server.address().port;
    for (const width of [375, 1400]) {
        const page = await browser.newPage({viewport: {width, height: 920}});
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        const open = day => page.locator('[data-day="' + day + '"]').click();
        const button = name => page.getByRole("button", {name, exact:true});
        const waitText = (selector, value) => page.waitForFunction(([s,v]) => document.querySelector(s)?.textContent.includes(v), [selector,value]);
        const select = type => page.locator('input[value="' + type + '"]').check();
        const confirm = button("J’ai relevé le défi !");
        const date = value => page.locator("#demo-date").fill(value);
        await page.goto(url + "/?demo=1");
        await waitText("#personal-km", "0 km");
        await page.locator("#doors img").evaluateAll(images => Promise.all(images.map(img => {
            img.loading = "eager";
            return img.decode();
        })));
        await page.locator(".village").evaluate(img => img.decode());
        const numbers = await page.locator(".door .number").allTextContents();
        assert.equal(numbers.length, 24);
        assert.equal(new Set(numbers).size, 24);
        assert.notEqual(numbers[0], "1");
        assert.equal(await page.locator(".door:disabled").count(), 12);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (process.env.C2_SCREENSHOTS) await page.screenshot({path: process.env.C2_SCREENSHOTS + "/c2-" + width + ".png", fullPage:true});
        await page.locator('[data-day="1"]').focus();
        await page.keyboard.press("Enter");
        await waitText(".challenge-card", "3 km");
        assert.equal(await page.locator(".challenge-card").count(), 3);
        assert.equal(await confirm.isDisabled(), true);
        await select("run");
        await confirm.click();
        await page.locator('input[name="username"]').fill("Émile");
        const code = "123456";
        await page.locator('input[name="code"]').fill("abc");
        await button("C’est parti !").click();
        await waitText(".feedback", "6 à 64 caractères");
        await page.locator('input[name="code"]').fill(code);
        await button("C’est parti !").click();
        await confirm.click();
        await waitText(".feedback", "Bravo !");
        await button("Fermer").click();
        assert.equal(await page.locator('[data-day="1"]').evaluate(node => node === document.activeElement), true);
        await waitText("#group-days", "1");
        await page.reload();
        await waitText("#personal-days", "1/24");
        await waitText("#personal-km", "3 km");
        await open(1);
        assert.equal(await page.locator('input[value="run"]').isChecked(), true);
        await select("concept2");
        await select("lutin");
        await button("Mettre à jour mes défis").click();
        await waitText("#personal-run", "1");
        await waitText("#personal-concept2", "1");
        await waitText("#personal-lutin", "1");
        assert.equal(await page.locator("#personal-days").textContent(), "1/24");
        await page.locator('input[value="run"]').uncheck();
        await page.locator('input[value="lutin"]').uncheck();
        await button("Mettre à jour mes défis").click();
        await waitText(".feedback", "mis à jour");
        await waitText("#personal-km", "0 km");
        await waitText("#group-concept2", "1");
        await waitText("#group-days", "1");
        await button("Annuler les défis du jour").click();
        await waitText(".feedback", "retiré");
        await button("Fermer").click();
        await waitText("#group-days", "0");
        await button("Émile").click();
        await button("Fermer ma session").click();
        await button("Mon accès").waitFor();
        await open(1);
        await select("run");
        await confirm.click();
        await page.locator('input[name="username"]').fill("émile");
        await button("C’est parti !").click();
        await waitText(".feedback", "Nom déjà utilisé");
        await button("J’ai déjà un code d’accès").click();
        await page.locator('input[name="username"]').fill("émile");
        await page.locator('input[name="code"]').fill("123457");
        await button("Récupérer mon accès").click();
        await waitText(".feedback", "invalide");
        await page.locator('input[name="code"]').fill(code);
        await button("Récupérer mon accès").click();
        await confirm.waitFor();
        await button("Fermer").click();
        await date("2026-12-24");
        assert.equal(await page.locator(".door:disabled").count(), 0);
        for (let day = 1; day <= 24; day++) {
            await open(day);
            assert.equal(await page.locator(".challenge-card").count(), 3);
            assert.equal(await confirm.isDisabled(), true);
            assert.equal(await page.locator(".challenge-card").nth(1).getByRole("link").count(), 0);
            await select(day === 1 ? "concept2" : day === 2 ? "lutin" : "run");
            if (day === 14) {
                const [run, concept, elf] = await page.locator(".challenge-card").all();
                assert.equal(await run.locator("p").textContent(), "7 km");
                assert.equal(await concept.locator("strong").last().textContent(), "Pyramide inversée");
                assert.deepEqual(await concept.locator("p").allTextContents(), [
                    "Rameur ou SkiErg : 6–4–2–4–6 min, avec 1 minute de repos entre les intervalles.",
                    "22 min d’effort · 4 min de repos · 26 min au total."
                ]);
                assert.match(await elf.textContent(), /Le renne en équilibre/);
            }
            if (day === 3) {
                const elf = page.locator(".challenge-card").nth(2);
                assert.match(await elf.textContent(), /Le réveil des épaules/);
                for (const movement of ["Snow Angels", "World’s Greatest Stretches", "Twisted Crosses"]) {
                    assert.match(await elf.locator("p").first().textContent(), new RegExp("5 " + movement));
                    assert(await elf.locator("dt").allTextContents().then(terms => terms.includes(movement)));
                }
            }
            if (day === 2) {
                await page.locator(".challenge-card details summary").click();
                await waitText(".challenge-card details", "primal pull-throughs");
            }
            await confirm.click();
            await waitText(".feedback", "Bravo !");
            await button("Fermer").click();
        }
        await page.locator("#medal").waitFor({state:"visible"});
        await waitText("#medal", "L’athlète du pôle Nord");
        await waitText("#personal-km", "76 km");
        await waitText("#personal-run", "22");
        await waitText("#group-concept2", "1");
        await waitText("#group-lutin", "1");
        await waitText("#group-days", "24");
        await button("Émile").click();
        await button("Fermer ma session").click();
        await open(1);
        await select("run");
        await confirm.click();
        await page.locator('input[name="username"]').fill("Belle");
        await button("C’est parti !").click();
        await confirm.click();
        await waitText(".feedback", "Bravo !");
        await page.reload();
        await waitText("#personal-days", "1/24");
        await waitText("#group-days", "25");
        assert.deepEqual(errors, []);
        await page.goto(url);
        await waitText("#personal-days", "0/24");
        assert.equal(await page.locator("#demo").isHidden(), true);
        await page.close();
        console.log("Chrome " + width + " px : 24 portes, dates, accès, reprise, annulation, médaille et totaux.");
    }
} finally {
    await browser?.close();
    server.close();
}
