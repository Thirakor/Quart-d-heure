// Tests automatiques de « Quart d'heure ».
// Chaque test ouvre l'appli comme sur un téléphone, avec de fausses données. Rien ne sort vers Internet.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const RACINE = path.join(__dirname, "..");
const ADRESSE = "http://appli.test/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const LS = "quart-d-heure-v1";
const PROFIL = { prenom: "Jean", nom: "Dupont", entreprise: "", matricule: "", journee: { start: "08:00", end: "17:00" }, midi: { start: "12:00", end: "13:00" }, hebdo: 2100, jours: [1, 2, 3, 4, 5] };

// Ouvre l'appli. « docs » : ce qui est déjà enregistré sur le téléphone (null = toute première ouverture).
// « date » : le jour du téléphone (par défaut le mardi 10 mars 2026).
async function ouvrir(page, docs = { profil: PROFIL }, { date = "2026-03-10T09:00:00+01:00" } = {}) {
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(String(e)));
  page.on("dialog", d => d.accept());
  await page.clock.setFixedTime(new Date(date));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin + "/" !== ADRESSE) return route.abort(); // rien ne sort vers Internet
    const f = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
    const fichier = path.join(RACINE, f);
    if (!fichier.startsWith(RACINE) || !fs.existsSync(fichier)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ body: fs.readFileSync(fichier), contentType: TYPES[path.extname(fichier)] || "application/octet-stream" });
  });
  if (docs) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [LS, JSON.stringify(docs)]);
  await page.goto(ADRESSE);
  await expect(page.locator("#syncInfo")).toContainText("sur ce téléphone");
  return erreurs;
}
// ce qui est enregistré sur le téléphone
const stock = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), LS);
// ce qui est écrit sur les feuilles de la semaine (PDF)
const textesFeuille = page => page.evaluate(() => { const out = []; weekDoc(() => { const d = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }); const t = d.text.bind(d); d.text = (s, ...a) => { out.push(String(s)); return t(s, ...a); }; return d; }); return out; });

async function saisirIntervention(page, { de = "08:00", a = "10:00", client = "Boulangerie Test", ref = "", desc = "", traj = null, hs = null } = {}) {
  await page.click("#addTask");
  await page.selectOption("#tStart", de);
  await page.selectOption("#tEnd", a);
  await page.fill("#tClient", client);
  if (ref) await page.fill("#tRef", ref);
  if (desc) await page.fill("#tDesc", desc);
  if (traj) await page.selectOption("#tTraj", traj);
  if (hs) await page.selectOption("#tHs", hs);
  await page.click("#tSave");
  await expect(page.locator("#taskForm")).toBeHidden();
}

test("1re ouverture : bienvenue, le profil est demandé, puis l'appli s'ouvre sans erreur", async ({ page }) => {
  const erreurs = await ouvrir(page, null);
  await expect(page.locator("#vProfil")).toBeVisible();
  await expect(page.locator("#pWelcome")).toBeVisible();
  await expect(page.locator("#dock")).toBeHidden();
  await expect(page.locator("#pJourS")).toHaveValue("08:00");
  await page.click("#pSave");
  await expect(page.locator("#pErr")).toBeVisible(); // nom et prénom obligatoires
  await page.fill("#pPrenom", "Jean");
  await page.fill("#pNom", "Dupont");
  await page.click("#pSave");
  await expect(page.locator("#pErr")).toContainText("où tu travailles"); // façon de travailler : jamais choisie d'avance
  await page.click('#pMode [data-v="clients"]');
  await page.click("#pSave");
  await expect(page.locator("#pErr")).toContainText("mêmes chaque semaine");
  await page.click('#pRythme [data-v="fixe"]');
  await expect(page.locator("#pHebdo")).toHaveValue("2100");
  await page.click("#pPlusS"); // réglages facultatifs, repliés
  await page.fill("#pEnt", "Ma Petite Entreprise");
  await page.click("#pSave");
  await expect(page.locator("#vHeures")).toBeVisible();
  await expect(page.locator("#dock")).toBeVisible();
  await expect(page.locator("#btnProfil")).toHaveText("JD");
  expect((await stock(page)).profil).toMatchObject({ prenom: "Jean", entreprise: "Ma Petite Entreprise", hebdo: 2100, mode: "clients", jours: [1, 2, 3, 4, 5] });
  expect(erreurs).toEqual([]);
});

test("rien d'une entreprise en particulier : ni logo, ni note de frais, ni récap", async ({ page }) => {
  await ouvrir(page);
  const html = fs.readFileSync(path.join(RACINE, "index.html"), "utf8") + fs.readFileSync(path.join(RACINE, "installer.html"), "utf8");
  expect(html).not.toMatch(/allin|hisma|valtra|note de frais|récap ot/i);
  await expect(page.locator("text=Frais")).toHaveCount(0);
});

test("heures : une intervention saisie est enregistrée et retrouvée à la réouverture", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { ref: "2026-001", desc: "Dépannage", traj: "30" });
  await expect(page.locator("#tasks")).toContainText("Boulangerie Test");
  await expect(page.locator("#tasks")).toContainText("Réf. 2026-001 · Dépannage · trajet 0h30");
  await expect(page.locator("#dTotal")).toHaveText("2h00");
  await expect(page.locator("#wkTot")).toHaveText("2h00");
  await expect(page.locator("#goalR")).toHaveText("reste 33h00");
  expect((await stock(page))["j_2026-03-10"].tasks[0]).toMatchObject({ start: "08:00", end: "10:00", client: "Boulangerie Test", ref: "2026-001", desc: "Dépannage", traj: 30 });
  await page.reload();
  await expect(page.locator("#tasks")).toContainText("Boulangerie Test");
});

test("heures : la pause midi est déduite d'une intervention qui la traverse", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { de: "10:00", a: "15:00" });
  await expect(page.locator("#dTotal")).toHaveText("4h00");
  await expect(page.locator("#tasks .task.midi")).toHaveCount(1);
});

test("heures : une intervention qui chevauche une autre est découpée autour d'elle", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { de: "09:00", a: "10:00", client: "A" });
  await saisirIntervention(page, { de: "08:00", a: "11:00", client: "B" });
  const t = (await stock(page))["j_2026-03-10"].tasks.filter(x => x.client === "B").map(x => x.start + "-" + x.end).sort();
  expect(t).toEqual(["08:00-09:00", "10:00-11:00"]);
  await expect(page.locator("#dTotal")).toHaveText("3h00");
});

test("heures : une fin avant le début est refusée", async ({ page }) => {
  await ouvrir(page);
  await page.click("#addTask");
  await page.selectOption("#tStart", "10:00");
  await page.selectOption("#tEnd", "09:00");
  await page.click("#tSave");
  await expect(page.locator("#tErr")).toBeVisible();
});

test("clients et références : déjà saisis, ils sont proposés et repris", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { client: "Mairie de Saint-Rémy", ref: "R-42", desc: "Entretien" });
  await page.click("#days .day >> nth=2");
  await page.click("#addTask");
  await page.fill("#tRef", "R-42");
  await page.locator("#tRef").blur();
  await expect(page.locator("#tClient")).toHaveValue("Mairie de Saint-Rémy");
  await expect(page.locator("#tDesc")).toHaveValue("Entretien");
  await page.fill("#tClient", "mai");
  await expect(page.locator("#clSug")).toContainText("Mairie de Saint-Rémy");
});

test("heures sup : dans l'intervention, sur la feuille, pas recopiées avec la veille", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { hs: "90" });
  await expect(page.locator("#tasks")).toContainText("+1h30 sup");
  const textes = await textesFeuille(page);
  expect(textes).toContain("dont 1h30 sup");
  expect(textes).toContain("+1h30");
  await page.locator("#days .day").nth(2).click(); // mercredi
  await page.click("#copyPrev");
  await expect.poll(async () => ((await stock(page))["j_2026-03-11"] || { tasks: [] }).tasks.length).toBe(1);
  expect((await stock(page))["j_2026-03-11"].tasks[0].hs).toBeUndefined();
});

test("recopier la veille : marche aussi pour un congé ou un repos", async ({ page }) => {
  await ouvrir(page, { profil: PROFIL, "j_2026-03-10": { tasks: [], absence: "Repos", absDuree: "jour" } });
  await page.locator("#days .day").nth(2).click(); // mercredi
  await expect(page.locator("#copyPrev")).toBeVisible();
  await expect(page.locator("#copyPrev")).toHaveText("Recopier la veille");
  await page.click("#copyPrev");
  await expect.poll(async () => ((await stock(page))["j_2026-03-11"] || {}).absence).toBe("Repos");
  expect((await stock(page))["j_2026-03-11"].absDuree).toBe("jour");
  await expect(page.locator("#tasks")).toContainText("Repos");
  await expect(page.locator("#copyPrev")).toBeHidden(); // déjà rempli : plus rien à recopier
  // jeudi : on recopie la veille (le repos recopié), pas le dernier jour avec des interventions
  await page.locator("#days .day").nth(3).click();
  await page.click("#copyPrev");
  await expect.poll(async () => ((await stock(page))["j_2026-03-12"] || {}).absence).toBe("Repos");
});

test("toujours au même endroit : ni client, ni référence, ni trajet, à l'écran comme sur la feuille", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, mode: "lieu" } });
  await page.click("#addTask");
  await expect(page.locator("#tfTitle")).toHaveText("Nouvelle plage horaire");
  await expect(page.locator("#tClient")).toBeHidden();
  await expect(page.locator("#tRef")).toBeHidden();
  await expect(page.locator("#tTraj")).toBeHidden();
  await page.selectOption("#tStart", "07:00");
  await page.selectOption("#tEnd", "19:00");
  await page.fill("#tDesc", "Unité Alzheimer");
  await page.click("#tSave");
  await expect(page.locator("#dCount")).toHaveText("1 plage horaire");
  await expect(page.locator("#tasks")).toContainText("Unité Alzheimer");
  await expect(page.locator("#tasks")).not.toContainText("Sans client");
  const textes = await textesFeuille(page);
  expect(textes).toContain("Unité Alzheimer");
  expect(textes.join(" ")).not.toMatch(/client|réf\.|trajet/i);
});

test("heures qui changent chaque semaine : pas d'objectif, ou les heures prévues de cette semaine seulement", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, hebdo: 0 }, "j_2026-03-09": { tasks: [{ id: "a", start: "07:00", end: "20:00", client: "" }] } });
  await expect(page.locator("#wkObj")).toHaveText("au total");
  await expect(page.locator("#goal")).toBeHidden();
  await page.click("#wkPrevu");
  await page.selectOption("#hSem", String(55 * 60));
  await page.click("#hSave");
  await expect(page.locator("#wkObj")).toContainText("/ 55h");
  await expect(page.locator("#goalR")).toHaveText("reste 43h00");
  expect((await stock(page))["s_2026-03-09"]).toEqual({ hebdo: 3300 });
  const textes = await textesFeuille(page);
  expect(textes).toContain("55h00");
  // la semaine suivante garde le réglage du profil
  await page.click("#wNext");
  await expect(page.locator("#wkObj")).toHaveText("au total");
  // revenir aux heures habituelles
  await page.click("#wPrev");
  await page.click("#wkObj");
  await page.click("#hReset");
  await expect(page.locator("#wkObj")).toHaveText("au total");
  expect((await stock(page))["s_2026-03-09"]).toBeUndefined();
});

test("heures sup de la semaine : calculées toutes seules, même chiffre à l'écran et sur la feuille", async ({ page }) => {
  const j = hs => ({ tasks: [{ id: "a", start: "08:00", end: "19:00", client: "A", ...(hs ? { hs } : {}) }] }); // 10h par jour
  await ouvrir(page, { profil: PROFIL, "j_2026-03-09": j(60), "j_2026-03-10": j(60), "j_2026-03-11": j(60), "j_2026-03-12": j(60) });
  await expect(page.locator("#goalR")).toHaveText("+5h00 sup");
  let textes = await textesFeuille(page);
  expect(textes).toContain("+5h00");
  expect(textes).toContain("dont 5h00 sup au-delà des 35h00 prévues (4h00 repérées sur les interventions)");
  // sans objectif : seules les heures sup indiquées à la main comptent
  await page.evaluate(() => { docs.set("profil", { ...docs.get("profil"), hebdo: 0 }); render(); });
  textes = await textesFeuille(page);
  expect(textes).toContain("+4h00");
  expect(textes).toContain("dont 4h00 sup indiquées sur les interventions");
});

test("nuit : 21h → 5h compte 8h sur le jour du début, pause de nuit déduite, imprimée", async ({ page }) => {
  const erreurs = await ouvrir(page);
  await saisirIntervention(page, { de: "21:00", a: "05:00", client: "Astreinte" });
  await expect(page.locator("#dTotal")).toHaveText("8h00");
  await expect(page.locator("#tasks .task.midi")).toHaveCount(0); // pas de pause de midi sur une nuit
  await page.click("#addMidi");
  await page.selectOption("#mStart", "01:00");
  await page.selectOption("#mEnd", "01:30");
  await page.click("#mSave");
  await expect(page.locator("#dTotal")).toHaveText("7h30");
  await expect(page.locator("#dayTl .tl-blk:not(.midi)")).toHaveCount(2); // la nuit, coupée par la pause
  const textes = await textesFeuille(page);
  expect(textes).toContain("21:00-05:00");
  expect(textes).toContain("7h30");
  expect(erreurs).toEqual([]);
});

test("nuit : pas d'heures comptées deux fois avec le lendemain ou la veille", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { de: "21:00", a: "05:00", client: "Nuit" });
  await page.click("#days .day >> nth=2"); // mercredi
  await page.click("#addTask");
  await page.selectOption("#tStart", "04:00");
  await page.selectOption("#tEnd", "08:00");
  await page.click("#tSave");
  await expect(page.locator("#tErr")).toContainText("déjà prises par Nuit");
  await page.selectOption("#tStart", "05:00");
  await page.click("#tSave");
  await expect(page.locator("#dTotal")).toHaveText("3h00");
});

test("horaires : 23h → minuit accepté, une erreur de saisie (14h → 8h) est refusée", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page, { de: "23:00", a: "00:00" });
  await expect(page.locator("#dTotal")).toHaveText("1h00");
  await page.click("#addTask");
  await page.selectOption("#tStart", "14:00");
  await page.selectOption("#tEnd", "08:00");
  await page.click("#tSave");
  await expect(page.locator("#tErr")).toContainText("18h00");
});

test("profil de nuit : horaires acceptés avec une pause de nuit, absence de la journée bien comptée", async ({ page }) => {
  await ouvrir(page);
  await page.click("#dkProfil");
  await page.selectOption("#pJourS", "21:00");
  await page.selectOption("#pJourE", "05:00");
  await page.click("#pSave");
  await expect(page.locator("#pErr")).toContainText("pause");
  await page.selectOption("#pMidiS", "01:00");
  await page.selectOption("#pMidiE", "01:30");
  await page.click("#pSave");
  await page.click("#addAbs");
  await page.click("#absSug >> text=Congé");
  await page.click("#dSave");
  await expect(page.locator("#tasks .task.abs")).toContainText("7h30");
});

// le compteur, avec une fausse base : on note ce que l'appli enverrait
async function compteur(page) {
  const envois = [];
  await page.route("https://ixlsnjaikxcsajahvmvp.supabase.co/**", r => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
    envois.push([r.request().url().split("/").pop(), r.request().postDataJSON()]);
    return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
  });
  await page.evaluate(() => { cptActif = () => true; });
  return envois;
}

test("compteur : rien avant l'accord, puis un seul passage par jour, sans nom ni heures", async ({ page }) => {
  await ouvrir(page);
  const envois = await compteur(page);
  await saisirIntervention(page, { client: "Client secret" });
  await page.evaluate(() => cptPasse());
  expect(envois).toEqual([]);
  await page.click("#cptOui");
  await expect(page.locator("#cptRemind")).toBeHidden();
  await expect.poll(() => envois.length).toBe(1);
  await page.waitForFunction(() => cptGet().jour);
  await page.evaluate(() => cptPasse());
  expect(envois).toHaveLength(1);
  expect(envois[0][0]).toBe("qdh_passage");
  expect(Object.keys(envois[0][1]).sort()).toEqual(["p_id", "p_tel", "p_version"]);
  expect(envois[0][1].p_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(["iPhone", "Android", "Autre"]).toContain(envois[0][1].p_tel);
  // changer d'avis dans le profil : le numéro est effacé de la base et du téléphone
  await page.click("#dkProfil");
  await page.selectOption("#pCompte", "0");
  await page.click("#pSave");
  await expect.poll(() => envois.length).toBe(2);
  expect(envois[1]).toEqual(["qdh_oublier", { p_id: envois[0][1].p_id }]);
  await expect.poll(() => page.evaluate(() => cptGet())).toEqual({ ok: false });
});

test("compteur : refusé, rien n'est envoyé et on ne redemande pas", async ({ page }) => {
  await ouvrir(page);
  const envois = await compteur(page);
  await saisirIntervention(page);
  await page.click("#cptNon");
  await page.evaluate(() => cptPasse());
  expect(envois).toEqual([]);
  await page.reload();
  await expect(page.locator("#cptRemind")).toBeHidden();
});

test("compteur : 1re ouverture, rien n'est coché d'avance et la question vient après la 1re intervention", async ({ page }) => {
  await ouvrir(page, null);
  const envois = await compteur(page);
  await expect(page.locator("#pCompteBox")).toBeHidden();
  await page.fill("#pPrenom", "Jean");
  await page.fill("#pNom", "Dupont");
  await page.click('#pMode [data-v="clients"]');
  await page.click('#pRythme [data-v="fixe"]');
  await page.click("#pSave");
  await expect(page.locator("#cptRemind")).toBeHidden();
  await page.click("#dkProfil");
  await expect(page.locator("#pCompte")).toHaveValue("0");
  await page.click("#pSave");
  await saisirIntervention(page);
  await expect(page.locator("#cptRemind")).toBeVisible();
  await page.evaluate(() => cptPasse());
  expect(envois).toEqual([]);
});

test("1re ouverture : réglages repliés, dépliés si la pause de nuit manque", async ({ page }) => {
  await ouvrir(page, null);
  await expect(page.locator("#pMidiS")).toBeHidden();
  await page.fill("#pPrenom", "Jean");
  await page.fill("#pNom", "Dupont");
  await page.click('#pMode [data-v="clients"]');
  await page.click('#pRythme [data-v="fixe"]');
  await page.selectOption("#pJourS", "21:00");
  await page.selectOption("#pJourE", "05:00");
  await page.click("#pSave");
  await expect(page.locator("#pErr")).toBeVisible();
  await expect(page.locator("#pMidiS")).toBeVisible();
});

test("1re ouverture : « Ajouter » visible sans défiler, sur un petit écran d'iPhone dans Safari", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await ouvrir(page);
  const b = await page.locator("#addTask").boundingBox(), d = await page.locator("#dock").boundingBox();
  expect(b.y + b.height).toBeLessThanOrEqual(d.y);
});

test("heure de fin : celle du profil est proposée, sauf si la journée se découpe entre clients", async ({ page }) => {
  await ouvrir(page);
  await page.click("#addTask");
  await expect(page.locator("#tEnd")).toHaveValue("17:00");
  await page.selectOption("#tEnd", "10:00");
  await page.click("#tSave");
  await page.click("#addTask");
  await expect(page.locator("#tEnd")).toHaveValue("");
  await page.selectOption("#tEnd", "12:00");
  await page.click("#tSave");
  await page.click('#days [data-k="2026-03-11"]');
  await page.click("#addTask");
  await expect(page.locator("#tEnd")).toHaveValue("");
});

test("mois : récap la semaine où il se termine, du 1er au dernier jour seulement", async ({ page }) => {
  const t = { start: "08:00", end: "10:00", client: "A" }, j = (id) => ({ tasks: [{ ...t, id }] });
  await ouvrir(page, { profil: PROFIL, "j_2026-02-27": j("a"), "j_2026-03-02": j("b"), "j_2026-03-31": j("c"), "j_2026-04-01": j("d"), "j_2026-03-30": { tasks: [], absence: "Congé", absDuree: "jour" } });
  await expect(page.locator("#moisCard")).toBeHidden(); // semaine du 9 mars
  for (let i = 0; i < 3; i++) await page.click("#wNext");
  await expect(page.locator("#moisCard")).toBeVisible();
  await expect(page.locator("#moisT")).toHaveText("Mars 2026");
  await expect(page.locator("#moisTot")).toHaveText("4h00");
  await expect(page.locator("#moisInfo")).toContainText("2 jours travaillés");
  await expect(page.locator("#moisInfo")).toContainText("8h00 d'absence");
  await page.click("#wNext");
  await expect(page.locator("#moisCard")).toBeHidden();
});

test("mois : fin décembre à cheval sur l'année, et un mois qui finit un dimanche", async ({ page }) => {
  await ouvrir(page, { profil: PROFIL }, { date: "2026-12-30T09:00:00+01:00" });
  await expect(page.locator("#moisT")).toHaveText("Décembre 2026");
  await page.evaluate(() => { weekStart = new Date(2026, 4, 25); selDay = "2026-05-25"; renderWeek(); }); // 31 mai 2026 = dimanche
  await expect(page.locator("#moisT")).toHaveText("Mai 2026");
});

test("avis : envoyé directement, sans nom ni heures ; si ça échoue, menu de partage", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = async d => { window._partage = d; }; });
  await ouvrir(page);
  const envois = await compteur(page);
  await saisirIntervention(page, { client: "Client secret" });
  await page.click("#avOpen");
  await page.click("#avNote >> text=J'aime");
  await page.fill("#avTxt", "Très bien");
  await page.click("#avSend");
  await expect(page.locator("#avisForm")).toBeHidden();
  expect(envois).toHaveLength(1);
  expect(envois[0][0]).toBe("qdh_avis");
  expect(envois[0][1]).toEqual({ p_note: "J'aime", p_texte: "Très bien", p_metier: "", p_tel: "Autre", p_version: expect.any(String) });
  expect(await page.evaluate(() => window._partage)).toBeUndefined();
  await page.route("https://ixlsnjaikxcsajahvmvp.supabase.co/**", r => r.abort());
  await page.click("#avOpen");
  await page.fill("#avTxt", "Hors ligne");
  await page.click("#avSend");
  await expect(page.locator("#avisForm")).toBeHidden();
  expect(await page.evaluate(() => window._partage.text)).toContain("Hors ligne");
});

test("mise à jour : proposée seulement quand une autre version est en ligne", async ({ page }) => {
  await ouvrir(page);
  await page.waitForTimeout(300);
  await expect(page.locator("#majRemind")).toBeHidden();
  await page.route("**/index.html", r => r.fulfill({ body: 'const VERSION="autre";', contentType: "text/html" }));
  await page.evaluate(() => { majT = -1e9; return majCheck(); });
  await expect(page.locator("#majRemind")).toBeVisible();
});

test("avis : le texte est prêt à partager, sans les heures, et rien ne part sans choix", async ({ page }) => {
  await page.addInitScript(() => { navigator.share = async d => { window._partage = d; }; });
  await ouvrir(page);
  await saisirIntervention(page, { client: "Client secret" });
  await page.click("#avOpen");
  await page.click("#avSend");
  await expect(page.locator("#avErr")).toBeVisible();
  await page.click("#avNote >> text=Bof");
  await page.fill("#avTxt", "Il manque un total par mois");
  await page.fill("#avMetier", "Plombier");
  await page.click("#avSend");
  await expect(page.locator("#avisForm")).toBeHidden();
  const t = await page.evaluate(() => window._partage.text);
  expect(t).toContain("Bof"); expect(t).toContain("Il manque un total par mois"); expect(t).toContain("Plombier");
  expect(t).not.toContain("Client secret");
});

test("absence : congé du matin (horaires du profil), affiché et imprimé", async ({ page }) => {
  await ouvrir(page);
  await page.click("#addAbs");
  await expect(page.locator("#absDurBox")).toBeHidden();
  await page.click("#absSug >> text=Congé");
  await expect(page.locator("#absDur button[data-v=jour]")).toHaveAttribute("aria-pressed", "true");
  await page.click("#absDur button[data-v=matin]");
  await page.click("#dSave");
  expect((await stock(page))["j_2026-03-10"]).toMatchObject({ absence: "Congé", absDuree: "matin" });
  await expect(page.locator("#tasks .task.abs")).toContainText("Congé");
  await expect(page.locator("#tasks .task.abs")).toContainText("4h00");
  await saisirIntervention(page, { de: "13:00", a: "17:00" });
  await expect(page.locator("#dTotal")).toHaveText("4h00"); // l'absence ne compte pas
  const textes = await textesFeuille(page);
  expect(textes).toContain("Absence · Congé (matin)");
  expect(textes).toContain("Absence : Congé");
  expect(textes).toContain("08:00 - 12:00");
});

test("absence : récup en heures choisies, non comptées, imprimée, et retirée en effaçant le motif", async ({ page }) => {
  await ouvrir(page);
  await saisirIntervention(page);
  await page.click("#addAbs");
  await page.click("#absSug >> text=Récup");
  await expect(page.locator("#absDur button[data-v=heures]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#absA")).toHaveValue("17:00"); // fin de journée du profil
  await page.selectOption("#absDe", "16:00");
  await page.selectOption("#absA", "14:00");
  await page.click("#dSave");
  await expect(page.locator("#aErr")).toBeVisible(); // fin avant le début
  await page.selectOption("#absDe", "14:00");
  await page.selectOption("#absA", "16:30");
  await page.click("#dSave");
  await expect(page.locator("#dTotal")).toHaveText("2h00");
  await expect(page.locator("#dayTl .tl-blk.abs")).toHaveCount(1);
  const textes = await textesFeuille(page);
  expect(textes).toContain("Absence · Récup de 14h00 à 16h30 (2h30)");
  await page.click("#tasks .task.abs");
  await page.fill("#dAbs", "");
  await page.click("#dSave");
  const j = (await stock(page))["j_2026-03-10"];
  expect(j.absence).toBe("");
  expect(j.absDuree).toBeUndefined();
});

test("semaine : objectif du profil, jours non travaillés, jours vides sans chiffre", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, hebdo: 120 } });
  await saisirIntervention(page, { de: "08:00", a: "11:00" });
  await expect(page.locator("#goalR")).toHaveText("+1h00 sup");
  await expect(page.locator("#days .day.off")).toHaveCount(2); // samedi, dimanche
  const v = await page.locator("#days em").allTextContents();
  expect(v.filter(x => x === "")).toHaveLength(6);
});

test("jours fériés : rien à saisir sauf si « J'ai travaillé ce jour »", async ({ page }) => {
  await ouvrir(page, undefined, { date: "2026-05-01T09:00:00+02:00" });
  await expect(page.locator("#dCount")).toHaveText("Férié");
  await expect(page.locator("#addTask")).toBeHidden();
  await page.click("#ferWork");
  await expect(page.locator("#addTask")).toBeVisible();
});

test("PDF : récap de la semaine + une page par jour, bon numéro de semaine en fin d'année", async ({ page }) => {
  await ouvrir(page, { profil: { ...PROFIL, entreprise: "SARL Test" } });
  await saisirIntervention(page);
  const r = await page.evaluate(() => { const x = weekDoc(); return { nom: x.name, debut: x.doc.output().slice(0, 4), pages: x.doc.getNumberOfPages() }; });
  expect(r).toEqual({ nom: "Heures_S11_2026_Dupont.pdf", debut: "%PDF", pages: 2 });
  const textes = await textesFeuille(page);
  for (const t of ["Semaine 11", "Jean Dupont", "SARL Test", "Mardi 10 mars 2026", "Boulangerie Test", "Total semaine", "Page 1 / 2 · éditée le 10/03/2026"]) expect(textes).toContain(t);
  const noms = await page.evaluate(() => {
    const t = { tasks: [{ id: "a", start: "08:00", end: "09:00" }] };
    docs.set("j_2026-12-29", t); docs.set("j_2027-01-05", t);
    weekStart = new Date(2026, 11, 28); const a = weekDoc().name;
    weekStart = new Date(2027, 0, 4); const b = weekDoc().name;
    return [a, b];
  });
  expect(noms).toEqual(["Heures_S53_2026_Dupont.pdf", "Heures_S1_2027_Dupont.pdf"]);
});

test("PDF : une semaine très chargée continue sur une 2e page de récap", async ({ page }) => {
  const docs = { profil: PROFIL };
  for (let j = 9; j <= 13; j++) docs["j_2026-03-" + String(j).padStart(2, "0")] = { tasks: Array.from({ length: 9 }, (_, i) => ({ id: "t" + i, start: `${String(8 + i).padStart(2, "0")}:00`, end: `${String(8 + i).padStart(2, "0")}:45`, client: "Client " + i })) };
  await ouvrir(page, docs);
  const textes = await textesFeuille(page);
  expect(textes).toContain("Semaine 11 (suite)");
  const n = await page.evaluate(() => weekDoc().doc.getNumberOfPages());
  expect(n).toBeGreaterThanOrEqual(2 + 5); // au moins 2 pages de récap, puis 1 page par jour
});

test("aperçu : la barre du bas ouvre l'aperçu de la feuille", async ({ page }) => {
  const erreurs = await ouvrir(page);
  await saisirIntervention(page);
  await page.click("#dkView");
  await expect(page.locator("#pvCard")).toBeVisible();
  await expect(page.locator("#wPreview canvas")).toHaveCount(2);
  await expect(page.locator("#pvInfo")).toHaveText("2 pages");
  await page.click("#dkProfil");
  await expect(page.locator("#vProfil")).toBeVisible();
  await page.click("#dkWeek");
  await expect(page.locator("#vHeures")).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("format de la feuille : on choisit récap, détail des jours ou les deux, et le choix est retenu", async ({ page }) => {
  const erreurs = await ouvrir(page);
  await saisirIntervention(page);
  await saisirIntervention(page, { de: "10:00", a: "11:00" }); // même jour
  await page.evaluate(() => { docs.set("j_2026-03-11", { tasks: [{ id: "b", start: "08:00", end: "09:00" }] }); });
  const essai = () => page.evaluate(() => { const x = weekDoc(); return [x.name, x.doc.getNumberOfPages()]; });
  expect(await essai()).toEqual(["Heures_S11_2026_Dupont.pdf", 3]);
  // depuis « Envoyer » : la feuille qui monte propose les 3 formats
  await page.click("#dkShare");
  await expect(page.locator("#sendForm")).toBeVisible();
  await expect(page.locator('#sFmt button[data-v="tout"]')).toHaveAttribute("aria-pressed", "true");
  await page.click('#sFmt button[data-v="semaine"]');
  await expect(page.locator("#sHint")).toContainText("Une seule page");
  expect(await essai()).toEqual(["Heures_S11_2026_Dupont_recap.pdf", 1]);
  await page.click("#sCancel");
  await expect(page.locator("#sendForm")).toBeHidden();
  // depuis l'aperçu : le choix est le même, et l'aperçu suit
  await page.click("#dkView");
  await expect(page.locator('#pvFmt button[data-v="semaine"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#wPreview canvas")).toHaveCount(1);
  await page.click('#pvFmt button[data-v="jours"]');
  await expect(page.locator("#wPreview canvas")).toHaveCount(2);
  expect(await essai()).toEqual(["Heures_S11_2026_Dupont_detail.pdf", 2]);
  const textes = await textesFeuille(page);
  expect(textes).toContain("Page 1 / 2 · éditée le 10/03/2026");
  expect(textes).not.toContain("Total semaine");
  // retenu à la réouverture, et gardé quand on enregistre le profil
  await page.reload();
  await page.click("#dkProfil"); await page.click("#pSave");
  expect((await stock(page)).profil.pdf).toBe("jours");
  expect(erreurs).toEqual([]);
});

test("sécurité : des données piégées s'affichent comme du texte, sans exécuter de code", async ({ page }) => {
  const piege = '"><img src=x onerror="window.__pirate=1">';
  const erreurs = await ouvrir(page, { profil: { ...PROFIL, prenom: "J" + piege }, "j_2026-03-10": { tasks: [{ id: "t1" + piege, start: "08:00", end: "10:00", ref: "1" + piege, desc: piege, client: "EARL" + piege }], absence: "Congé" + piege } });
  await expect(page.locator("#tasks")).toContainText("EARL");
  await page.click("#dkView");
  expect(await page.evaluate(() => window.__pirate)).toBeUndefined();
  expect(await page.locator("img[src=x]").count()).toBe(0);
  expect(erreurs).toEqual([]);
});

test("import : une sauvegarde abîmée ne bloque pas l'appli, le bon est repris", async ({ page }) => {
  await ouvrir(page);
  const fichier = test.info().outputPath("sauvegarde.json");
  fs.writeFileSync(fichier, JSON.stringify({ docs: { "j_2026-03-02": { tasks: "x" }, "j_2026-03-03": { tasks: [{ start: 8 }] }, "autre": { a: 1 }, "j_2026-03-04": { tasks: [{ id: "z", start: "09:00", end: "10:00", client: "BON" }] } } }));
  await page.click("#dkProfil");
  await page.setInputFiles("#accImport", fichier);
  await expect.poll(async () => Object.keys(await stock(page)).filter(k => k !== "profil").sort()).toEqual(["j_2026-03-04"]);
  await page.reload();
  await expect(page.locator("#wTitle")).toContainText("Semaine");
});

test.describe("iPhone dans Safari", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" });
  test("l'installation est proposée avant toute saisie, et on peut s'en passer", async ({ page }) => {
    await ouvrir(page, null);
    await expect(page.locator("#iosCard")).toBeVisible();
    await expect(page.locator("#iosSafari")).toBeHidden(); // déjà dans Safari
    await expect(page.locator("#pPrenom")).toBeHidden();
    await page.click("#iosSkip");
    await expect(page.locator("#pPrenom")).toBeVisible();
    await page.reload();
    await expect(page.locator("#pPrenom")).toBeVisible(); // on ne redemande pas
  });
  test("ouverte depuis l'icône : le profil directement, et une sauvegarde faite dans Safari est reprise", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await ouvrir(page, null);
    await expect(page.locator("#iosCard")).toBeHidden();
    await expect(page.locator("#pPrenom")).toBeVisible();
    const fichier = test.info().outputPath("sauvegarde.json");
    fs.writeFileSync(fichier, JSON.stringify({ docs: { profil: PROFIL, "j_2026-03-10": { tasks: [{ id: "z", start: "09:00", end: "10:00", client: "Repris" }] } } }));
    await page.setInputFiles("#repImport", fichier);
    await expect(page.locator("#vHeures")).toBeVisible();
    await expect(page.locator("#tasks")).toContainText("Repris");
    await expect(page.locator("#instRemind")).toBeHidden();
  });
  test("heures déjà saisies dans Safari : le bandeau dit de sauvegarder d'abord", async ({ page }) => {
    await ouvrir(page);
    await expect(page.locator("#instTxt")).toContainText("ne suivent pas");
    await expect(page.locator("#instNow")).toHaveText("Sauvegarder");
  });
});
test.describe("iPhone, page ouverte dans une autre appli", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]" });
  test("on demande d'ouvrir Safari", async ({ page }) => { await ouvrir(page, null); await expect(page.locator("#iosSafari")).toBeVisible(); });
});

test("installation : tous les fichiers gardés hors ligne existent, et la page ne contacte que son site", () => {
  const sw = fs.readFileSync(path.join(RACINE, "sw.js"), "utf8");
  const liste = JSON.parse(sw.match(/const SHELL = (\[[^\]]*\]);/)[1]);
  for (const f of liste) expect(fs.existsSync(path.join(RACINE, f === "./" ? "index.html" : f)), f).toBe(true);
  const page = fs.readFileSync(path.join(RACINE, "index.html"), "utf8");
  for (const m of page.matchAll(/<script src="([^"]+)"/g)) expect(fs.existsSync(path.join(RACINE, m[1])), m[1]).toBe(true);
  for (const m of page.matchAll(/url\((fonts\/[^)]+)\)/g)) expect(fs.existsSync(path.join(RACINE, m[1])), m[1]).toBe(true);
  expect(page).toContain("connect-src 'self' blob: data: https://ixlsnjaikxcsajahvmvp.supabase.co;");
  expect(fs.existsSync(path.join(RACINE, "installer.html"))).toBe(true);
});

// Glisse un doigt sur l'écran (comme un vrai toucher), de (x, y) jusqu'à dy pixels plus bas.
async function glisser(page, x, y, dy, { pas = 10, attente = 16 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const t = (type, yy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: yy }] });
  await t("touchStart", y);
  for (let i = 1; i <= pas; i++) { await t("touchMove", y + dy * i / pas); await page.waitForTimeout(attente); }
  await t("touchEnd", y + dy);
}
test.describe("formulaire en feuille", () => {
  test.use({ hasTouch: true });
  test("on le ferme en le descendant avec le doigt ; un petit mouvement lent ne le ferme pas", async ({ page }) => {
    const erreurs = await ouvrir(page, undefined);
    await page.click("#addTask");
    await expect(page.locator("#taskForm")).toBeVisible();
    await page.waitForTimeout(500);
    const box = await page.locator("#tfTitle").boundingBox();
    await glisser(page, box.x + 40, box.y + 5, 30, { pas: 6, attente: 60 });
    await page.waitForTimeout(400);
    await expect(page.locator("#taskForm")).toBeVisible();
    await glisser(page, box.x + 40, box.y + 5, 250);
    await expect(page.locator("#taskForm")).toBeHidden();
    await expect(page.locator("#addTask")).toBeVisible();
    expect(erreurs).toEqual([]);
  });
});
