// Tests automatiques de « Quart d'heure ».
// Chaque test ouvre l'appli comme sur un téléphone, avec de fausses données. Rien ne sort vers Internet.
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");
test.describe.configure({ mode: "parallel" });

const RACINE = path.join(__dirname, ".."), ADRESSE = "http://appli.test/", V2 = "quart-d-heure-v2", V1 = "quart-d-heure-v1";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const PROFIL = { nom: "Jean Dupont", entreprise: "", type: [[480, 720], [780, 1020]], hebdo: 2100, pdf: "tout" };
const MARDI = "2026-03-10";
const P = (d, f, l = "", n = "") => ({ d: d * 60, f: f * 60, l, n });

// Ouvre l'appli. « etat » : ce qui est déjà sur le téléphone (null = toute première ouverture). Date par défaut : mardi 10 mars 2026.
async function ouvrir(page, etat = {}, { date = MARDI + "T09:00:00+01:00", v1 } = {}) {
  const erreurs = [], sorties = [];
  page.on("pageerror", e => erreurs.push(String(e)));
  page.on("console", m => { if (m.type() === "error") erreurs.push(m.text()); });
  await page.clock.setFixedTime(new Date(date));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin + "/" !== ADRESSE) { sorties.push(url.href); return route.abort(); }
    const fichier = path.join(RACINE, decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html");
    if (!fichier.startsWith(RACINE) || !fs.existsSync(fichier)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ body: fs.readFileSync(fichier), contentType: TYPES[path.extname(fichier)] || "application/octet-stream" });
  });
  const mis = { ...(etat && { [V2]: JSON.stringify({ v: 2, profil: PROFIL, ...etat }) }), ...(v1 && { [V1]: JSON.stringify(v1) }) };
  await page.addInitScript(o => { for (const k in o) if (!localStorage.getItem(k)) localStorage.setItem(k, o[k]); }, mis);
  await page.goto(ADRESSE);
  return { erreurs, sorties };
}
const stock = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), V2);
const heuresDu = async (page, jour = MARDI) => ((await stock(page)).jours?.[jour]?.b || []).map(b => [b.d / 60, b.f / 60]);
const total = page => page.locator("#jourTotal");
const textes = page => page.evaluate(() => Feuille.dessiner(donneesFeuille(ui.jour)).flat().filter(o => o.k === "t").map(o => o.t));
// Saisit une plage avec le formulaire (heures en décimal : 8.25 = 8h15)
async function saisir(page, d, f) {
  await page.click("#ajouter");
  await page.selectOption("#bDebut select", String(d * 60)); await page.selectOption("#bFin select", String(f * 60)); await page.click("#bOk");
}
const ligne = (page, i) => page.locator("#tableau button").nth(i);

test("1re ouverture : nom et journée habituelle, puis la journée", async ({ page }) => {
  const { erreurs, sorties } = await ouvrir(page, null);
  await expect(page.locator("#appli")).toBeHidden();
  await page.fill("#aNom", "Léa Petit");
  await page.click("text=Commencer");
  await expect(page.locator("#jourNom")).toHaveText("Mardi 10 mars");
  expect((await stock(page)).profil).toEqual({ nom: "Léa Petit", entreprise: "", type: [[480, 720], [780, 1020]], hebdo: 0, pdf: "tout" });
  await page.reload();
  await expect(page.locator("#jourNom")).toBeVisible();
  expect(erreurs).toEqual([]); expect(sorties).toEqual([]);
});

test("rien d'une entreprise en particulier", async () => {
  for (const f of ["index.html", "app.js", "feuille.js", "animations.js", "animations.css", "style.css", "installer.html", "manifest.json"])
    expect(fs.readFileSync(path.join(RACINE, f), "utf8")).not.toMatch(/allin|note de frais|fiche OT|\bOT\b/i);
});

test("ajouter des heures : le tableau, le total et la pause, retrouvés à la réouverture", async ({ page }) => {
  const { erreurs } = await ouvrir(page);
  await page.click("#ajouter"); await page.click("#bOk"); // proposé d'office : le matin habituel
  await expect(total(page)).toHaveText("4h");
  await saisir(page, 13.5, 17);
  await expect(total(page)).toHaveText("7h30");
  await page.reload();
  await expect(page.locator("#tableau > *")).toHaveText(["DébutFinClient ou noteDurée", "8h12h4h", "12h13h30Pause1h30", "13h3017h3h30"]);
  await expect(page.locator("#frise i")).toHaveCount(2);
  expect(erreurs).toEqual([]);
});

test("rien à remplir au doigt : faire glisser sur la page n'enregistre rien", async ({ page }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12)] } } });
  await page.mouse.move(100, 300); await page.mouse.down(); await page.mouse.move(250, 500, { steps: 5 }); await page.mouse.up();
  expect(await heuresDu(page)).toEqual([[8, 12]]);
});

test("journée habituelle en une touche, et on peut annuler", async ({ page }) => {
  await ouvrir(page);
  await page.click("text=Journée habituelle >> visible=true");
  await expect(total(page)).toHaveText("8h");
  expect(await heuresDu(page)).toEqual([[8, 12], [13, 17]]);
  await page.click("#message button");
  await expect(total(page)).toHaveText("0h");
});

test("« Annuler » ne touche qu'à la dernière modification : les heures ajoutées entre-temps restent", async ({ page }) => {
  await ouvrir(page);
  await page.click("text=Journée habituelle >> visible=true"); await expect(page.locator("#message button")).toBeVisible();
  await page.click("#ajouter"); await page.click("#bOk"); // une heure de plus, pendant que « Annuler » est encore proposé
  await expect(page.locator("#message")).toBeHidden(); expect(await heuresDu(page)).toEqual([[8, 12], [13, 17], [17, 18]]);
  await ligne(page, 2).click(); await page.click("#bSuppr"); await page.click("#message button"); // celui-ci annule la suppression, et rien d'autre
  expect(await heuresDu(page)).toEqual([[8, 12], [13, 17], [17, 18]]);
});

test("deux appuis au même endroit sur une flèche : deux semaines plus loin, pas de retour à aujourd'hui", async ({ page }) => {
  await ouvrir(page);
  for (const [fleche, attendu] of [["#semPlus", "Semaine 13"], ["#semMoins", "Semaine 9"]]) {
    const b = await page.locator(fleche).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.click(x, y); await page.mouse.click(x, y); await expect(page.locator("#semNum")).toHaveText(attendu);
    await page.click("#retourAuj"); await expect(page.locator("#semNum")).toHaveText("Semaine 11"); await expect(page.locator("#retourAuj")).toBeHidden();
  }
});

test("les flèches des semaines ne bougent pas, quels que soient le téléphone et la longueur des dates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await ouvrir(page); // au repos, sans attendre les glissements
  const place = () => page.evaluate(() => ["semMoins", "semPlus"].flatMap(i => { const r = document.getElementById(i).getBoundingClientRect(); return [r.x, r.y]; }));
  for (const [largeur, marge] of [[320, 8], [360, 0], [375, 0], [390, 0], [430, 0]]) { // 320 : les dates les plus longues y passent sur deux lignes
    await page.setViewportSize({ width: largeur, height: 700 }); await page.evaluate(() => aller("2026-03-10")); const depart = await place();
    for (const jour of ["2026-03-17", "2026-02-24", "2026-07-28", "2026-12-29"]) { // dont « 23 févr. au 1er mars », la plus longue
      await page.evaluate(j => aller(j), jour); const ici = await place();
      ici.forEach((v, i) => expect(Math.abs(v - depart[i]), largeur + " px, " + jour).toBeLessThanOrEqual(marge));
      expect(await page.evaluate(() => { const t = document.querySelector(".titreSem"), d = [...t.children].map(e => e.getBoundingClientRect()), v = [...document.querySelectorAll(".haut button:not([hidden])")].map(e => e.getBoundingClientRect()); return d.some(a => v.some(b => a.left < b.right && a.right > b.left)); }), "le titre passe sur un bouton").toBe(false);
    }
  }
});

test("recopier le dernier jour saisi, avec ses clients", async ({ page }) => {
  await ouvrir(page, { jours: { "2026-03-06": { b: [P(7, 11, "Garage", "Vidange")] } } });
  await page.click("text=Comme vendredi");
  expect((await stock(page)).jours[MARDI].b[0]).toMatchObject({ d: 420, f: 660, l: "Garage", n: "Vidange" });
});

test("client : proposé dans le formulaire ; modifier, noter, supprimer, récupérer", async ({ page }) => {
  await ouvrir(page, { jours: { "2026-03-09": { b: [P(8, 12, "Garage")] }, [MARDI]: { b: [P(8, 10)] } } });
  await ligne(page, 0).click();
  await expect(page.locator("#dBlocTitre")).toHaveText("2h");
  await page.click("#bPuces >> text=Garage"); await page.click("#bOk");
  expect((await stock(page)).jours[MARDI].b[0].l).toBe("Garage");
  await expect(page.locator("#dBloc")).toBeHidden(); // le temps que la fenêtre redescende
  await ligne(page, 0).focus(); await page.keyboard.press("Enter"); // au clavier aussi
  await page.selectOption("#bFin select", "615");
  await expect(page.locator("#dBlocTitre")).toHaveText("2h15");
  await page.fill("#bLieu", "École"); await page.fill("#bNote", "Chaudière");
  await page.click("#bOk");
  expect((await stock(page)).jours[MARDI].b[0]).toMatchObject({ d: 480, f: 615, l: "École", n: "Chaudière" });
  await expect(ligne(page, 0)).toHaveText("8h10h15ÉcoleChaudière2h15");
  await ligne(page, 0).click(); await page.click("#bSuppr");
  await expect(total(page)).toHaveText("0h");
  await page.click("#message button");
  await expect(total(page)).toHaveText("2h15");
});

test("saisie par formulaire : fin avant début et chevauchement refusés, avec l'explication", async ({ page }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12)] } } });
  await page.click("#ajouter");
  await expect(page.locator("#bDebut select")).toHaveValue("780"); // le trou suivant de la journée habituelle
  await page.selectOption("#bDebut select", "660"); await page.click("#bOk");
  await expect(page.locator("#bErreur")).toContainText("8h à 12h");
  await page.selectOption("#bFin select", "600"); await page.click("#bOk");
  await expect(page.locator("#bErreur")).toContainText("après le début");
  await page.selectOption("#bDebut select", "1080"); await page.click("#bOk"); // la fin suit, une heure plus tard
  await expect(total(page)).toHaveText("5h");
});

test("après-midi seule : on choisit 15h dans le menu, la fin suit à la fin de la journée habituelle", async ({ page }) => {
  await ouvrir(page);
  await page.click("#ajouter");
  await expect(page.locator("#dBloc .bornes button")).toHaveCount(0); // pas de plus ni de moins
  await page.selectOption("#bDebut select", "900");
  await expect(page.locator("#dBlocTitre")).toHaveText("2h");
  await page.click("#bOk");
  expect(await heuresDu(page)).toEqual([[15, 17]]);
});

test("nuit : 21h à 5h compte sur le jour du début, jamais deux fois", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, type: [[1260, 1740]] } });
  await page.click("text=Journée habituelle >> visible=true");
  await expect(total(page)).toHaveText("8h");
  await page.click("#jours button >> nth=2");
  await expect(total(page)).toHaveText("0h");
  await page.click("#ajouter");
  await page.selectOption("#bDebut select", "240"); await page.selectOption("#bFin select", "480"); await page.click("#bOk");
  await expect(page.locator("#bErreur")).toContainText("la veille");
  await page.selectOption("#bDebut select", "300"); await page.click("#bOk");
  await expect(total(page)).toHaveText("3h");
  await expect(page.locator("#nuit")).toHaveText("Jusqu'à 5h, c'est compté la veille.");
  expect(await textes(page)).toContain("21h à 5h");
});

test("nuit avec une pause après minuit : rien ne se perd à la réouverture, et les deux parties se modifient", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, type: [[1260, 1500], [1530, 1740]] } });
  await page.click("text=Journée habituelle >> visible=true");
  await page.reload();
  await expect(total(page)).toHaveText("7h30");
  await ligne(page, 1).click();
  await expect(page.locator("#bDebut select")).toHaveValue("1530");
  await page.selectOption("#bFin select", "1725"); await page.click("#bOk");
  expect(await heuresDu(page)).toEqual([[21, 25], [25.5, 28.75]]);
});

test("nuit : on ne prend pas les heures du lendemain", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, type: [[1260, 1740]] }, jours: { "2026-03-11": { b: [P(4, 6)] } } });
  await saisir(page, 22, 29);
  await expect(page.locator("#bErreur")).toContainText("le lendemain");
  await page.selectOption("#bFin select", String(28 * 60)); await page.click("#bOk");
  expect(await heuresDu(page)).toEqual([[22, 28]]);
});

test("absence : demi-journée avec des heures ; journée entière, elles sont retirées et récupérables", async ({ page }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12)] } } });
  await page.click("#actions >> text=Absent");
  await page.click("#dAbs >> text=Valider");
  await expect(page.locator("#absErreur")).toBeVisible();
  await page.click("#absMotifs >> text=Récup"); await page.click("#dAbs >> text=Valider");
  await expect(page.locator("#absence")).toContainText("Récup, l'après-midi");
  await expect(total(page)).toHaveText("4h");
  const f = await textes(page);
  expect(f.indexOf("Récup, l'après-midi")).toBeGreaterThan(f.indexOf("8h à 12h")); // après les heures du matin
  await page.click("#absence button"); await page.check("#absQuand [value=jour]"); await page.click("#dAbs >> text=Valider");
  await expect(total(page)).toHaveText("0h");
  await page.click("#message button");
  await expect(total(page)).toHaveText("4h");
  await page.click("#absence button"); await page.click("#absRetirer");
  await expect(page.locator("#absence")).toBeHidden();
});

test("semaine : total, heures sup, et heures prévues de cette semaine seulement", async ({ page }) => {
  const jours = {}; for (let i = 9; i < 14; i++) jours["2026-03-" + String(i).padStart(2, "0")] = { b: [P(8, 12), P(13, 17)] };
  await ouvrir(page, { jours });
  await page.click("#ongletSemaine");
  await expect(page.locator("#bilanTotal")).toHaveText("40h");
  await expect(page.locator("#bilanDetail")).toHaveText("dont 5h sup");
  expect(await textes(page)).toEqual(expect.arrayContaining(["Jean Dupont", "Semaine 11", "du 9 au 15 mars 2026", "Heures sup", "5h"]));
  await page.selectOption("#prevu", "2400");
  await expect(page.locator("#bilanDetail")).toHaveText("pile les heures prévues");
  await page.click("#semMoins");
  await expect(page.locator("#prevu")).toHaveValue("2100");
});

test("PDF : enregistré, vrai fichier, et l'appli sait si la semaine a changé depuis", async ({ page }) => {
  const { erreurs } = await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12, "Garage")] } } });
  await page.click("#ongletSemaine");
  await expect(page.locator("#etatEnvoi")).toContainText("Pas encore envoyée");
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#enregistrer")]);
  expect(d.suggestedFilename()).toBe("Heures-2026-semaine-11-Jean-Dupont.pdf");
  expect(fs.readFileSync(await d.path()).subarray(0, 5).toString()).toBe("%PDF-");
  await expect(page.locator("#etatEnvoi")).toContainText("enregistrée le 10 mars");
  await page.click("#ongletJour"); await saisir(page, 14, 15.25); await page.click("#ongletSemaine");
  await expect(page.locator("#etatEnvoi")).toContainText("Modifiée depuis");
  expect(erreurs).toEqual([]);
});

test("PDF : partagé par le téléphone ; si on referme le partage, rien n'est marqué envoyé", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async o => { if (window.refus) throw new DOMException("", "AbortError"); window.partage = o.files[0].name; };
  });
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12)] } } });
  await page.click("#ongletSemaine");
  await page.evaluate(() => { window.refus = true; }); await page.click("#envoyer");
  await expect(page.locator("#etatEnvoi")).toContainText("Pas encore envoyée");
  await page.evaluate(() => { window.refus = false; }); await page.click("#envoyer");
  await expect(page.locator("#etatEnvoi")).toContainText("Envoyée");
  expect(await page.evaluate(() => window.partage)).toBe("Heures-2026-semaine-11-Jean-Dupont.pdf");
});

test("PDF : semaine très chargée, rien ne déborde ni ne se perd", async ({ page }) => {
  const jours = {}; let n = 0;
  for (let i = 9; i < 16; i++) jours["2026-03-" + String(i).padStart(2, "0")] = { b: Array.from({ length: 14 }, (_, h) => P(6 + h, 7 + h, "Client " + ++n, "Une note assez longue pour tenir sur plus d'une ligne de la feuille, avec du détail en plus pour être sûr")) };
  await ouvrir(page, { jours });
  const r = await page.evaluate(() => { const p = Feuille.dessiner(donneesFeuille(ui.jour)); return { pages: p.length, bas: Math.max(...p.flat().map(o => o.k === "l" ? Math.max(o.y1, o.y2) : o.y + (o.h || 0))), t: p.flat().filter(o => o.k === "t").map(o => o.t) }; });
  expect(r.pages).toBeGreaterThan(1); expect(r.bas).toBeLessThanOrEqual(291);
  for (let i = 1; i <= n; i++) expect(r.t.filter(x => x === "Client " + i)).toHaveLength(3); // liste de la semaine, puis dessin et liste de la page du jour
  expect(r.t).toContain("Signature du salarié");
});

test("PDF : une page par jour, et on peut s'en passer", async ({ page }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 9.5, "Garage", "Vidange"), P(22, 26)] }, "2026-03-12": { abs: { m: "Congé", q: "jour" } } } });
  await page.click("#ongletSemaine");
  await expect(page.locator("#pages svg")).toHaveCount(3); // la semaine, mardi, jeudi
  const [sem, jour] = await page.evaluate(() => Feuille.dessiner(donneesFeuille(ui.jour)).map(o => o.filter(x => x.k === "t").map(x => x.t)));
  expect(sem).toEqual(expect.arrayContaining(["Mardi", "8h à 9h30", "Garage", "Vidange", "22h à 2h", "Total mardi", "5h30", "Congé, toute la journée"]));
  expect(sem).not.toContain("Lundi"); // seulement les jours remplis
  expect(jour).toEqual(expect.arrayContaining(["Mardi 10 mars 2026", "5h30", "8h à 9h30", "Garage", "Vidange", "22h à 2h", "Page 2 sur 3, éditée le 10 mars 2026"]));
  const titres = () => page.evaluate(() => Feuille.dessiner(donneesFeuille(ui.jour)).map(o => o.find(x => x.k === "t").t));
  const enregistrer = async () => (await Promise.all([page.waitForEvent("download"), page.click("#enregistrer")]))[0].suggestedFilename();
  const pdf = await page.evaluate(() => Feuille.pdf(donneesFeuille(ui.jour)).text());
  expect(pdf).toContain("/Title (Heures, semaine 11, du 9 au 15 mars 2026)");
  await page.click("text=Récap semaine");
  await expect(page.locator("#pages svg")).toHaveCount(1);
  expect(await titres()).toEqual(["Semaine 11"]);
  expect(await enregistrer()).toMatch(/-recap\.pdf$/);
  await page.click("text=Détail des jours");
  await expect(page.locator("#pages svg")).toHaveCount(2);
  expect(await titres()).toEqual(["Mardi 10 mars 2026", "Jeudi 12 mars 2026"]);
  expect(await enregistrer()).toMatch(/-detail\.pdf$/);
  await page.reload(); await page.click("#ongletSemaine");
  await expect(page.locator("#choixPdf [aria-pressed=true]")).toHaveText("Détail des jours"); // choix retenu
  await page.click("#semPlus");
  await expect(page.locator("#pages svg")).toHaveCount(1); // semaine vide : la feuille reste visible
  await page.click("text=Les deux"); await page.click("#semMoins");
  await expect(page.locator("#pages svg")).toHaveCount(3);
});

test("choix des pages du PDF : repris de la première version et de l'ancienne case à cocher", async ({ page }) => {
  await ouvrir(page);
  expect(await page.evaluate(() => [
    depuisV1({ profil: { nom: "A", pdf: "jours" } }), depuisV1({ profil: { nom: "A", pdf: "semaine" } }), depuisV1({ profil: { nom: "A" } }),
    { profil: { nom: "A", parJour: false } }, { profil: { nom: "A", parJour: true } }, { profil: { nom: "A", pdf: "n'importe" } },
  ].map(o => nettoyer(o).profil.pdf))).toEqual(["jours", "semaine", "tout", "semaine", "tout", "tout"]);
});

test("récap du mois : du 1er au dernier jour, et les deux mois d'une semaine à cheval", async ({ page }) => {
  await ouvrir(page, { jours: { "2026-02-28": { b: [P(8, 9)] }, "2026-03-01": { b: [P(8, 10)] }, "2026-03-31": { b: [P(8, 12)] }, "2026-03-12": { abs: { m: "RTT", q: "jour" } }, "2026-04-01": { b: [P(8, 11)] } } });
  await page.click("#ongletSemaine");
  await expect(page.locator("#mois p")).toHaveText(["Mars2 jours travaillés, 1 absence6h"]);
  await page.evaluate(() => { ui.jour = "2026-03-30"; afficher(); });
  await expect(page.locator("#mois b")).toHaveText(["6h", "3h"]);
});

test("accueil : pas de logo, et le tableau suit les horaires choisis", async ({ page }) => {
  await ouvrir(page, null);
  await expect(page.locator("#accueil img")).toHaveCount(0);
  await expect(page.locator("#aTableau .ligne")).toHaveText(["8h12h4h", "12h13hPause1h", "13h17h4h"]);
  await page.selectOption("#aType select >> nth=1", "1080");
  await expect(page.locator("#aTableau .ligne").last()).toHaveText("13h18h5h");
});

test("rappel quand la semaine passée n'est pas envoyée", async ({ page }) => {
  await ouvrir(page, { jours: { "2026-03-04": { b: [P(8, 12)] } } });
  await page.click("#rappel button");
  await expect(page.locator("#semNum")).toHaveText("Semaine 10");
  await page.click("text=Déjà envoyée");
  await page.click("#retourAuj"); await page.click("#ongletJour");
  await expect(page.locator("#rappel")).toBeHidden();
});

test("dates : semaine 53, année à cheval, jours fériés", async ({ page }) => {
  await ouvrir(page, {}, { date: "2027-01-01T10:00:00+01:00" });
  await expect(page.locator("#semNum")).toHaveText("Semaine 53");
  await expect(page.locator("#jourNom")).toHaveText("Vendredi 1er janvier");
  await expect(page.locator("#absence")).toHaveText("Jour férié : Jour de l'an");
  expect(await textes(page)).toEqual(expect.arrayContaining(["Semaine 53", "du 28 décembre au 3 janvier 2027"]));
  expect(await page.evaluate(() => [ferie("2026-04-06"), ferie("2026-05-14"), ferie("2026-05-25"), numSemaine("2026-12-31"), numSemaine("2027-01-04"), numSemaine("2026-03-30")])).toEqual(["Lundi de Pâques", "Ascension", "Lundi de Pentecôte", 53, 1, 14]);
});

const ANCIEN = {
  profil: { prenom: "Jean", nom: "Dupont", entreprise: "", journee: { start: "08:00", end: "17:00" }, midi: { start: "12:00", end: "13:00" }, hebdo: 2100, jours: [1, 2, 3, 4, 5] },
  "s_2026-03-09": { hebdo: 1800 },
  "j_2026-03-09": { tasks: [{ id: "a", start: "08:00", end: "17:00", client: "Garage", ref: "12", desc: "Vidange", traj: 30 }] },
  "j_2026-03-10": { midi: { start: "01:00", end: "01:30" }, tasks: [{ id: "b", start: "21:00", end: "05:00", client: "" }] },
  "j_2026-03-12": { tasks: [{ id: "c", start: "08:00", end: "13:00", client: "X" }], midi: null },
  "j_2026-03-13": { tasks: [], absence: "Récup", absDuree: "heures", absDe: "14:00", absA: "16:30" },
};
test("première version de l'appli : tout est repris, avec les mêmes totaux, et l'original est gardé", async ({ page }) => {
  await ouvrir(page, null, { v1: ANCIEN });
  await expect(page.locator("#jourNom")).toBeVisible();
  expect(await heuresDu(page, "2026-03-09")).toEqual([[8, 12], [13, 17]]);
  expect(await heuresDu(page)).toEqual([[21, 25], [25.5, 29]]);
  expect(await heuresDu(page, "2026-03-12")).toEqual([[8, 13]]);
  const e = await stock(page);
  expect(e.jours["2026-03-09"].b[0]).toMatchObject({ l: "Garage", n: "Réf. 12, Vidange, trajet 30 min" });
  expect(e.jours["2026-03-13"].abs.m).toBe("Récup de 14h à 16h30");
  expect(e.prevu["2026-03-09"]).toBe(1800); expect(e.profil).toEqual(PROFIL);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)), V1)).toEqual(ANCIEN);
});

test("sauvegarde : créée, puis reprise sur un téléphone neuf ; les anciennes marchent aussi", async ({ page, browser }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12, "Garage")] } } });
  await page.click("#ouvrirReglages");
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#sauver")]);
  const f = fs.readFileSync(await d.path());
  const p2 = await (await browser.newContext({ timezoneId: "Europe/Paris", locale: "fr-FR" })).newPage();
  await ouvrir(p2, null);
  await p2.setInputFiles("#fichier", { name: "a.json", mimeType: "application/json", buffer: Buffer.from("pas une sauvegarde") });
  await expect(p2.locator("#message")).toContainText("n'est pas une sauvegarde");
  await p2.setInputFiles("#fichier", { name: "a.json", mimeType: "application/json", buffer: f });
  await expect(p2.locator("#jourTotal")).toHaveText("4h");
  await p2.setInputFiles("#fichier", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "quart-d-heure", version: 1, docs: { "j_2026-03-11": ANCIEN["j_2026-03-12"] } })) });
  await expect.poll(() => heuresDu(p2, "2026-03-11")).toEqual([[8, 13]]);
  await expect(p2.locator("#jourTotal")).toHaveText("4h"); // ce qui était déjà là est gardé
});

test("sécurité : des données piégées ou abîmées s'affichent comme du texte et ne bloquent rien", async ({ page }) => {
  const x = "<img src=x onerror=window.pirate=1>";
  const { erreurs } = await ouvrir(page, { profil: { ...PROFIL, nom: x }, encres: [null, 3], prevu: { n: 1 }, envois: { [MARDI]: 4 }, jours: { [MARDI]: { b: [P(8, 12, x, x), P(9, 10), { d: "a" }, null], abs: { m: x, q: "z" } }, bidon: 1, "2026-03-11": null } });
  await expect(total(page)).toHaveText("4h");
  await page.click("#ongletSemaine");
  await expect(page.locator("#pages svg")).toHaveCount(2);
  expect(await page.evaluate(() => window.pirate)).toBeUndefined();
  expect(erreurs).toEqual([]);
});

test("réglages : changés, et une journée habituelle impossible est refusée", async ({ page }) => {
  await ouvrir(page);
  await page.click("#ouvrirReglages");
  await page.selectOption("#rType select >> nth=1", "480"); await page.click("#dReg >> text=Valider");
  await expect(page.locator("#rErreur")).toBeVisible();
  await page.selectOption("#rType select >> nth=1", "1020"); await page.selectOption("#rType select >> nth=2", "750"); await page.fill("#rEntreprise", "Chez Paul"); await page.click("#dReg >> text=Valider");
  expect((await stock(page)).profil).toMatchObject({ entreprise: "Chez Paul", type: [[480, 750], [780, 1020]] });
  expect(await textes(page)).toContain("Chez Paul");
});

test("journée habituelle : la journée, puis la pause (8h15 à 17h15, pause de 12h15 à 13h30)", async ({ page }) => {
  await ouvrir(page);
  const regler = async v => { for (const [i, h] of v.entries()) await page.selectOption("#rType select >> nth=" + i, String(h * 60)); await page.click("#dReg >> text=Valider"); };
  const type = async () => (await stock(page)).profil.type.map(x => x.map(m => m / 60));
  await page.click("#ouvrirReglages"); await regler([8.25, 17.25, 12.25, 13.5]);
  expect(await type()).toEqual([[8.25, 12.25], [13.5, 17.25]]);
  await page.click("#ouvrirReglages");
  expect(await page.locator("#rType select").evaluateAll(l => l.map(s => s.value / 60))).toEqual([8.25, 17.25, 12.25, 13.5]);
  await regler([8.25, 17.25, 18, 19]);
  await expect(page.locator("#rErreur")).toHaveText("La pause doit être pendant ta journée, entre 8h15 et 17h15.");
  await regler([21, 5, 1, 1.5]); // de nuit
  expect(await type()).toEqual([[21, 25], [25.5, 29]]);
  await page.click("#ouvrirReglages"); await page.uncheck("#rType input"); await page.click("#dReg >> text=Valider");
  expect(await type()).toEqual([[21, 29]]);
});

test.describe("petit iPhone dans Safari", () => {
  test.use({ viewport: { width: 375, height: 553 }, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1" });
  test("l'installation est proposée d'abord, et on peut s'en passer", async ({ page }) => {
    await ouvrir(page, null);
    await expect(page.locator("#formAccueil")).toBeHidden();
    await page.click("#continuerIci");
    await expect(page.locator("#aNom")).toBeVisible();
  });
  test("les boutons restent visibles, rien ne dépasse en largeur", async ({ page }) => {
    await ouvrir(page, { jours: { "2026-03-04": { b: [P(8, 12)] } } });
    await expect(page.locator("#actions .plein")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#ongletSemaine")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});

// Semaine la plus chargée : à cheval sur deux mois, avec heures sup et absences. Tout le haut de « Ma semaine » doit tenir sans défiler.
for (const [width, height] of [[320, 568], [360, 640], [375, 553], [375, 667]])
  test(`petit téléphone ${width} × ${height} : « Ma semaine » tient sans choix du PDF coupé ni texte qui déborde`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const jours = {};
    for (let i = 21; i <= 30; i++) jours[`2026-09-${i}`] = { b: [P(7, 12), P(13, 18)] };
    jours["2026-10-01"] = { b: [P(7, 12), P(13, 18)] }; jours["2026-10-02"] = { b: [P(7, 12)], abs: { m: "RTT", q: "am" } }; jours["2026-09-18"] = { b: [], abs: { m: "RTT", q: "jour" } };
    await ouvrir(page, { jours }, { date: "2026-09-30T09:00:00+02:00" });
    await page.click("#ongletSemaine");
    await expect(page.locator("#mois p")).toHaveCount(2);
    for (const b of await page.locator("#choixPdf button").all()) {
      await expect(b).toBeInViewport({ ratio: 1 });
      expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44); // assez grand pour le doigt
    }
    expect(await page.evaluate(() => [...document.querySelectorAll("#vueSemaine :is(button,label,p,span,b,#bilanDetail)")].filter(e => !e.closest("#pages") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map(e => e.id || e.textContent))).toEqual([]);
  });

// Les animations : un décor. Elles ne doivent ni changer ce qui est écrit, ni laisser de trace, ni gêner.
const calme = page => page.waitForFunction(() => !document.getAnimations().length && !document.querySelector(".t-digit-group,[data-anime],[data-state=closed],[data-new],.is-shaking"));
const parcours = async page => { // un peu de tout ; rend la page telle qu'elle est une fois au repos, étape par étape
  const vues = [], photo = async () => { await calme(page); vues.push(await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelector("#message").remove(); return c.innerHTML.replace(/ data-cle="[^"]*"/g, ""); })); }; // sauf le message, qui a sa propre minuterie
  await page.click("text=Journée habituelle >> visible=true"); await photo();
  await ligne(page, 0).click(); await page.selectOption("#bFin select", "690"); await page.click("#bOk"); await photo();
  await ligne(page, 1).click(); await page.click("#bSuppr"); await photo();
  await page.click("#message button"); await photo();
  await page.click("#actions >> text=Absent"); await page.click("#absMotifs >> text=RTT"); await page.click("#dAbs >> text=Valider"); await photo();
  await page.click("#jours button >> nth=4"); await photo();
  await page.click("#ongletSemaine"); await page.click("text=Récap semaine"); await photo();
  await page.click("#semMoins"); await page.click("#retourAuj"); await page.click("#ongletJour"); await photo();
  return vues;
};
test("animations : une fois l'écran au repos, tout est exactement comme sans elles", async ({ page, browser }) => {
  const { erreurs } = await ouvrir(page), avec = await parcours(page);
  const p2 = await (await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Paris", locale: "fr-FR", reducedMotion: "reduce" })).newPage();
  await ouvrir(p2); expect(avec).toEqual(await parcours(p2)); expect(erreurs).toEqual([]);
});
test("animations : le bon total est écrit tout de suite, sans attendre la fin du mouvement", async ({ page }) => {
  await ouvrir(page);
  expect(await page.evaluate(() => { document.querySelector(".choixJour").click(); return [document.getElementById("jourTotal").textContent, document.querySelectorAll(".t-digit-group").length]; })).toEqual(["8h", 1]);
  await calme(page); await expect(page.locator(".t-digit-group")).toHaveCount(0);
});
test("animations : un double appui n'ajoute ni ne supprime deux fois, et « Annuler » rend la ligne", async ({ page }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(8, 12)] } } });
  await page.click("#ajouter"); await page.dblclick("#bOk"); await expect(page.locator("#dBloc")).toBeHidden();
  await expect(page.locator("#bErreur")).toBeHidden(); expect(await heuresDu(page)).toEqual([[8, 12], [13, 17]]);
  await ligne(page, 0).click(); await page.dblclick("#bSuppr"); await expect(page.locator("#dBloc")).toBeHidden();
  expect(await heuresDu(page)).toEqual([[13, 17]]);
  await page.click("#message button"); expect(await heuresDu(page)).toEqual([[8, 12], [13, 17]]);
});
test("animations : téléphone réglé sur « Réduire les animations », rien ne bouge et rien n'attend", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await ouvrir(page);
  await page.click("#ajouter");
  expect(await page.evaluate(() => { document.getElementById("bOk").click(); return [document.getElementById("dBloc").open, document.getAnimations().length, document.querySelectorAll(".t-digit-group").length]; })).toEqual([false, 0, 0]);
  await expect(total(page)).toHaveText("4h");
});
test("animations.js n'a pas pu se charger : l'appli marche pareil", async ({ page }) => {
  await ouvrir(page); await page.route("**/animations.*", r => r.abort()); await page.reload();
  const erreurs = []; page.on("pageerror", e => erreurs.push(String(e)));
  await page.click("text=Journée habituelle >> visible=true"); await expect(page.locator("#message")).toBeVisible();
  await ligne(page, 1).click(); await page.click("#bSuppr"); await expect(total(page)).toHaveText("4h");
  await page.click("#message button"); await expect(total(page)).toHaveText("8h");
  await page.click("#ajouter"); await page.click("#bOk"); await expect(page.locator("#dBloc")).toBeHidden();
  await page.click("#ouvrirReglages"); await page.uncheck("#rType input"); await expect(page.locator("#rType select").nth(2)).toBeHidden(); await page.click("#dReg >> text=Valider");
  await page.click("#ongletSemaine"); await Promise.all([page.waitForEvent("download"), page.click("#enregistrer")]); expect(erreurs).toEqual([]);
});

test("hors ligne : tous les fichiers à garder existent", () => {
  const sw = fs.readFileSync(path.join(RACINE, "sw.js"), "utf8"), liste = JSON.parse(sw.match(/const SHELL = (\[.*?\]);/s)[1]);
  for (const f of liste) if (f !== "./") expect(fs.existsSync(path.join(RACINE, f)), f).toBe(true);
  const html = fs.readFileSync(path.join(RACINE, "index.html"), "utf8");
  for (const [, f] of html.matchAll(/(?:src|href)="([^"]+)"/g)) expect(liste, f).toContain(f);
});

test("fenêtre : toucher le fond ne perd pas ce qui est saisi ; sans changement, elle se ferme", async ({ page }) => {
  await ouvrir(page);
  await page.click("#ajouter"); await page.mouse.click(195, 30); await expect(page.locator("#dBloc")).toBeHidden();
  await page.click("#ajouter"); await page.fill("#bNote", "Portail"); await page.mouse.click(195, 30);
  await expect(page.locator("#bErreur")).toContainText("Pas encore enregistré. Touche « Ajouter »");
  await page.waitForTimeout(500); await expect(page.locator("#dBloc")).toBeVisible(); await expect(page.locator("#bNote")).toHaveValue("Portail");
  await page.click("#bOk"); expect((await stock(page)).jours[MARDI].b[0].n).toBe("Portail");
  await page.click("#ajouter"); await page.fill("#bNote", "x"); await page.click("#dBloc [data-ferme]"); await expect(page.locator("#dBloc")).toBeHidden();
  await page.click("#absent"); await page.click("text=RTT"); await page.keyboard.press("Escape");
  await expect(page.locator("#absErreur")).toContainText("Pas encore enregistré"); await page.click("#dAbs [data-ferme]"); await expect(page.locator("#dAbs")).toBeHidden();
  await page.click("#ouvrirReglages"); await page.fill("#rNom", "Léa"); await page.mouse.click(195, 10);
  await expect(page.locator("#rErreur")).toBeInViewport(); await page.click("#dReg [data-ferme]"); await expect(page.locator("#dReg")).toBeHidden();
  expect((await stock(page)).profil.nom).toBe("Jean Dupont");
});

test("couleurs : six clients différents, et aucun n'a celle de « sans client »", async ({ page }) => {
  await ouvrir(page, { jours: { [MARDI]: { b: [P(6, 7), ..."ABCDEF".split("").map((c, i) => P(7 + i, 8 + i, c))] } } });
  const c = await page.locator("#frise i").evaluateAll(l => l.map(e => getComputedStyle(e).backgroundImage));
  expect(c).toHaveLength(7); expect(new Set(c).size).toBe(7); expect(c).not.toContain("none");
});
