// Fiabilité : les situations rares où l'appli pouvait se tromper sans le dire (31 déc. 2026).
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path"), http = require("http");
test.describe.configure({ mode: "parallel" });

const RACINE = path.join(__dirname, ".."), ADRESSE = "http://appli.test/", V2 = "quart-d-heure-v2";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const PROFIL = { nom: "Jean Dupont", entreprise: "", type: [[480, 720], [780, 1020]], hebdo: 2100, pdf: "tout" };
const MARDI = "2026-03-10", LUNDI = "2026-03-09", AVANT = "2026-03-02";
const P = (d, f, l = "", n = "") => ({ d: d * 60, f: f * 60, l, n });
const SEMAINE = Object.fromEntries([2, 3, 4, 5].map(j => ["2026-03-0" + j, { b: [P(8, 18)] }])); // 40 h

async function ouvrir(page, etat = {}, date = MARDI + "T09:00:00+01:00") {
  await page.clock.setFixedTime(new Date(date));
  await page.route("**/*", route => {
    const f = path.join(RACINE, decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(RACINE) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" });
  });
  await page.addInitScript(([k, v]) => { if (v && !localStorage.getItem(k)) localStorage.setItem(k, v); }, [V2, etat && JSON.stringify({ v: 2, profil: PROFIL, ...etat })]);
  await page.goto(ADRESSE);
}
const stock = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), V2);
const textes = page => page.evaluate(() => Feuille.dessiner(donneesFeuille(ui.jour)).flat().filter(o => o.k === "t").map(o => o.t));

test("envoi : un double appui n'enregistre rien en plus ; partage refermé, la semaine n'est pas marquée envoyée", async ({ page }) => {
  await ouvrir(page, { jours: { [LUNDI]: { b: [P(8, 12)] } } });
  // comme un vrai téléphone : un deuxième partage pendant le premier est refusé (InvalidStateError)
  await page.evaluate(() => {
    window.appels = 0; window.recus = 0; let ouvert = null;
    navigator.canShare = () => true;
    navigator.share = () => { appels++; if (ouvert) return Promise.reject(new DOMException("deja", "InvalidStateError")); return new Promise((_, non) => { ouvert = () => { ouvert = null; non(new DOMException("ferme", "AbortError")); }; window.refermer = ouvert; }); };
    telecharger = () => { recus++; };
  });
  await page.click("#ongletSemaine");
  await page.evaluate(() => { document.getElementById("envoyer").click(); document.getElementById("envoyer").click(); });
  await page.waitForTimeout(200); await page.evaluate(() => refermer()); await page.waitForTimeout(200);
  expect(await page.evaluate(() => recus)).toBe(0);
  expect((await stock(page))?.envois?.[LUNDI]).toBeUndefined();
  // et le bouton remarche ensuite
  await page.evaluate(() => { document.getElementById("envoyer").click(); }); await page.waitForTimeout(100);
  expect(await page.evaluate(() => appels)).toBe(3);
});

test("envoi : si le partage échoue, l'appli dit que le PDF est à joindre soi-même", async ({ page }) => {
  await ouvrir(page, { jours: { [LUNDI]: { b: [P(8, 12)] } } });
  await page.evaluate(() => { navigator.canShare = () => true; navigator.share = () => Promise.reject(new DOMException("non", "NotAllowedError")); telecharger = () => {}; });
  await page.click("#ongletSemaine"); await page.click("#envoyer");
  await expect(page.locator("#message")).toContainText("joins-le à ton message");
});

test("heures prévues changées dans les réglages : les semaines déjà envoyées gardent leurs heures sup", async ({ page }) => {
  await ouvrir(page, { jours: { ...SEMAINE, [LUNDI]: { b: [P(8, 18)] } } });
  await page.evaluate(k => { ui.jour = k; ui.ecran = "semaine"; changer(() => { etat.envois[k] = { le: "2026-03-06", sig: empreinte(k) }; }); }, AVANT);
  await expect(page.locator("#bilanDetail")).toHaveText("dont 5h sup");
  await page.click("#ouvrirReglages"); await page.selectOption("#rHebdo", "2340"); await page.click("#dReg form .plein");
  await expect(page.locator("#bilanDetail")).toHaveText("dont 5h sup");
  await expect(page.locator("#etatEnvoi")).toContainText("Envoyée");
  expect(await page.evaluate(k => prevu(k), LUNDI)).toBe(2340); // la semaine en cours, elle, suit le réglage
});

test("PDF : un nom polonais, turc ou roumain garde toutes ses lettres", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, nom: "Paweł Nowiński", entreprise: "Yıldız Şahin" }, jours: { [MARDI]: { b: [P(8, 12, "Ștefănescu", "Dvořák, Đorđe")] } } });
  const t = (await textes(page)).join("|");
  for (const x of ["Pawel Nowinski", "Yildiz Sahin", "Stefanescu", "Dvorák, Dorde"]) expect(t).toContain(x);
  expect(await page.evaluate(() => sansAccent("Paweł Nowiński"))).toBe("Pawel-Nowinski");
});

test("mémoire pleine : l'appli le dit, même en validant les réglages ou en enregistrant le PDF", async ({ page }) => {
  await ouvrir(page, { jours: { [LUNDI]: { b: [P(8, 12)] } } });
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("plein", "QuotaExceededError"); }; telecharger = () => {}; });
  await page.click("#ouvrirReglages"); await page.fill("#rNom", "Autre"); await page.click("#dReg form .plein");
  await expect(page.locator("#message")).toContainText("Pas enregistré");
  await page.waitForTimeout(500); await page.evaluate(() => { document.getElementById("message").firstElementChild.textContent = ""; });
  await page.click("#ongletSemaine"); await page.click("#enregistrer");
  await expect(page.locator("#message")).toContainText("Pas enregistré");
});

test("nom du PDF : la semaine 1 qui commence en décembre porte la bonne année", async ({ page }) => {
  await ouvrir(page, { jours: { "2025-12-30": { b: [P(8, 12)] } } }, "2025-12-30T09:00:00+01:00");
  await page.evaluate(() => { telecharger = f => { window.nomPdf = f.name; }; });
  await page.click("#ongletSemaine"); await page.click("#enregistrer");
  await expect.poll(() => page.evaluate(() => window.nomPdf)).toContain("Heures-2026-semaine-1-");
});

test("formulaire resté ouvert la veille : au retour, on est bien à aujourd'hui ; une saisie commencée est gardée", async ({ page }) => {
  const revenir = async d => { await page.clock.setFixedTime(new Date(d)); await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); };
  await ouvrir(page); await page.click("#ajouter");
  await revenir("2026-03-11T07:30:00+01:00");
  await expect(page.locator("#dBloc")).toBeHidden();
  await expect(page.locator("#jourNom")).toHaveText("Mercredi 11 mars");
  await page.click("#ajouter"); await page.fill("#bLieu", "Martin");
  await revenir("2026-03-12T07:30:00+01:00");
  await expect(page.locator("#dBloc")).toBeVisible(); await expect(page.locator("#bLieu")).toHaveValue("Martin");
  await page.click("#bOk");
  expect((await stock(page)).jours["2026-03-11"].b[0].l).toBe("Martin"); // sur le jour où elle a été commencée
});

test("téléphone neuf : reprendre une sauvegarde demande aussi au téléphone de protéger les heures", async ({ page }) => {
  await ouvrir(page, null);
  await page.evaluate(() => { window.protege = 0; Object.defineProperty(navigator, "storage", { value: { persist: async () => { protege++; return true; } } }); });
  await page.setInputFiles("#fichier", { name: "s.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "quart-d-heure", version: 2, etat: { v: 2, profil: PROFIL, jours: SEMAINE } })) });
  await expect(page.locator("#appli")).toBeVisible();
  expect(await page.evaluate(() => protege)).toBe(1);
});

test("PDF, détail des jours : une journée très remplie garde son absence", async ({ page }) => {
  const note = "Remplacement du faisceau et contrôle complet du circuit hydraulique, essai sur route puis nettoyage du poste ".repeat(2).slice(0, 199);
  await ouvrir(page, { profil: { ...PROFIL, pdf: "jours" }, jours: { [MARDI]: { b: [P(4, 5)] } } });
  // de 1 à 14 plages : selon la place qui reste en bas de page, l'absence doit toujours apparaître, et rien ne dépasser
  const perdues = await page.evaluate(([k, note]) => { const r = []; for (let n = 1; n <= 14; n++) {
    etat.jours[k] = { b: Array.from({ length: n }, (_, i) => ({ id: "" + i, d: 240 + i * 60, f: 300 + i * 60, l: "Client " + i, n: note })), abs: { m: "Récup", q: "am" } };
    const o = Feuille.dessiner(donneesFeuille(k)).flat(); if (!o.some(x => x.k === "t" && x.t.startsWith("Récup")) || o.some(x => x.k === "b" && x.h === 13 && x.y + 13 > 251)) r.push(n);
  } return r; }, [MARDI, note]);
  expect(perdues).toEqual([]);
});

// Ici, un vrai petit site et le vrai mode hors ligne (service worker).
test("hors ligne et site en panne : l'appli s'ouvre avec sa copie gardée", async ({ browser }) => {
  let panne = false;
  const site = http.createServer((q, r) => {
    const f = path.join(RACINE, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/+/, "") || "index.html");
    if (panne || !fs.existsSync(f)) { r.writeHead(panne ? 503 : 404, { "content-type": "text/html" }); return r.end("Site en panne"); }
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => site.listen(0, "127.0.0.1", ok));
  const c = await browser.newContext({ serviceWorkers: "allow", locale: "fr-FR" }), page = await c.newPage(), url = "http://127.0.0.1:" + site.address().port + "/";
  try {
    await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller);
    await c.setOffline(true); await page.reload(); await expect(page.locator("#accueil h1")).toBeVisible(); // sans réseau
    await c.setOffline(false); panne = true; await page.reload(); await expect(page.locator("#accueil h1")).toBeVisible(); // site en panne
  } finally { await c.close(); site.close(); }
});
