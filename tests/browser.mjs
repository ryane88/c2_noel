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
        const date = value => page.locator("#demo-date").fill(value);
        await page.goto(url + "/?demo=1");
        await waitText("#personal-km", "0/83 km");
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
        await waitText(".distance", "3 km");
        await button("Course terminée !").click();
        await page.locator('input[name="username"]').fill("Émile");
        await button("C’est parti !").click();
        const code = await page.locator("code.code").textContent();
        assert.match(code, /^[a-f0-9]{64}$/);
        await button("Continuer").click();
        await button("Course terminée !").click();
        await waitText(".feedback", "Bravo !");
        await button("Fermer").click();
        assert.equal(await page.locator('[data-day="1"]').evaluate(node => node === document.activeElement), true);
        await waitText("#group-days", "1");
        await page.reload();
        await waitText("#personal-days", "1/24");
        await waitText("#personal-km", "3/83 km");
        await open(1);
        await button("Annuler cette course").click();
        await waitText(".feedback", "retirée");
        await button("Fermer").click();
        await waitText("#group-days", "0");
        await button("Émile").click();
        await button("Fermer ma session").click();
        await button("Mon accès").waitFor();
        await open(1);
        await button("Course terminée !").click();
        await page.locator('input[name="username"]').fill("émile");
        await button("C’est parti !").click();
        await waitText(".feedback", "Nom déjà utilisé");
        await button("J’ai déjà un code d’accès").click();
        await page.locator('input[name="code"]').fill(code);
        await button("Récupérer mon accès").click();
        await button("Course terminée !").waitFor();
        await button("Fermer").click();
        await date("2026-12-24");
        assert.equal(await page.locator(".door:disabled").count(), 0);
        for (let day = 1; day <= 24; day++) {
            await open(day);
            await button("Course terminée !").click();
            await waitText(".feedback", "Bravo !");
            await button("Fermer").click();
        }
        await page.locator("#medal").waitFor({state:"visible"});
        await waitText("#personal-km", "83/83 km");
        await waitText("#group-km", "83 km");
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
