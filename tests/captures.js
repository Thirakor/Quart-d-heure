// Prend en photo les écrans de l'appli (clair, nuit, petit téléphone) et le PDF, pour que Claude regarde le résultat.
// Usage : node captures.js [dossier]     (par défaut : tests/test-results/captures)
// Fausses données, date fixée au mardi 10 mars 2026, rien ne sort vers Internet.
const { chromium } = require("@playwright/test");
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, ".."), ADRESSE = "http://appli.test/", CLE = "quart-d-heure-v2";
const DOSSIER = path.resolve(process.argv[2] || path.join(__dirname, "test-results", "captures"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const P = (id, d, f, l = "", n = "") => ({ id, d: d * 60, f: f * 60, l, n });
const ETAT = {
  v: 2,
  profil: { nom: "Jean Dupont", entreprise: "", type: [[480, 720], [780, 1020]], hebdo: 2100, pdf: "tout" },
  jours: {
    "2026-03-09": { b: [P("a", 8, 12, "Chantier Martin"), P("b", 13, 18.5, "Mairie", "Reprise du portail")] },
    "2026-03-10": { b: [P("c", 7.5, 12, "Chantier Martin", "Pose de la charpente"), P("d", 13.25, 17, "Mairie"), P("e", 17, 18.75)] },
    "2026-03-11": { b: [P("f", 8, 12)], abs: { m: "Rendez-vous", q: "am" } },
  },
};
const VARIANTES = [
  { nom: "clair", viewport: { width: 390, height: 844 }, colorScheme: "light" },
  { nom: "nuit", viewport: { width: 390, height: 844 }, colorScheme: "dark" },
  { nom: "petit", viewport: { width: 320, height: 568 }, colorScheme: "light" },
];

(async () => {
  fs.mkdirSync(DOSSIER, { recursive: true });
  const nav = await chromium.launch(), problemes = [];
  async function ouvrir(v, etat, date = "2026-03-10T09:00:00+01:00") {
    const ctx = await nav.newContext({ viewport: v.viewport, colorScheme: v.colorScheme, deviceScaleFactor: 2, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("pageerror", e => problemes.push(`${v.nom} : ${e}`));
    page.on("console", m => { if (m.type() === "error") problemes.push(`${v.nom} : ${m.text()}`); });
    await page.clock.setFixedTime(new Date(date));
    await page.route("**/*", r => {
      const u = new URL(r.request().url()), f = path.join(RACINE, decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html");
      if (u.origin + "/" !== ADRESSE) { problemes.push(`${v.nom} : sortie vers ${u.origin}`); return r.abort(); }
      if (!f.startsWith(RACINE) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
      r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" });
    });
    if (etat) await page.addInitScript(([k, e]) => localStorage.setItem(k, e), [CLE, JSON.stringify(etat)]);
    await page.goto(ADRESSE);
    await page.evaluate(() => document.fonts.ready);
    return page;
  }
  for (const v of VARIANTES) {
    const photo = async (page, nom) => {
      const trop = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (trop > 0) problemes.push(`${v.nom}, ${nom} : dépasse de ${trop} px en largeur`);
      await page.screenshot({ path: path.join(DOSSIER, `${v.nom}-${nom}.png`) });
    };
    const neuf = await ouvrir(v, null);
    await photo(neuf, "1-accueil");
    await neuf.context().close();
    const page = await ouvrir(v, ETAT);
    await photo(page, "2-journee");
    await page.click("#ajouter"); await photo(page, "3-formulaire");
    await page.click("#dBloc [data-ferme]"); await page.locator("#dBloc").waitFor({ state: "hidden" });
    await page.click("#ongletSemaine"); await photo(page, "4-semaine");
    if (v.nom === "clair") {
      const [pdf] = await Promise.all([page.waitForEvent("download"), page.click("#enregistrer")]);
      await pdf.saveAs(path.join(DOSSIER, "feuille.pdf"));
    }
    await page.click("#ouvrirReglages"); await photo(page, "5-reglages");
    if (v.nom === "petit") { // semaine la plus chargée : deux mois, heures sup
      const jours = {};
      for (let i = 28; i <= 30; i++) jours[`2026-09-${i}`] = { b: [P("g" + i, 7, 12), P("h" + i, 13, 18)] };
      jours["2026-10-01"] = { b: [P("k", 7, 12), P("l", 13, 18)] }; jours["2026-10-02"] = { b: [P("m", 7, 12)], abs: { m: "RTT", q: "am" } };
      const chargee = await ouvrir(v, { ...ETAT, jours }, "2026-09-30T09:00:00+02:00");
      await chargee.click("#ongletSemaine"); await photo(chargee, "6-semaine-chargee");
      await chargee.context().close();
    }
    await page.context().close();
  }
  // Une planche par variante : tout se regarde d'un coup d'œil.
  for (const v of VARIANTES) {
    const page = await nav.newPage({ viewport: { width: 1980, height: 700 } });
    const images = fs.readdirSync(DOSSIER).filter(f => f.startsWith(v.nom + "-") && f.endsWith(".png")).sort();
    await page.setContent(`<body style="margin:10px;display:flex;align-items:flex-start;gap:10px;background:#888">` + images.map(f => `<img style="width:316px" src="data:image/png;base64,${fs.readFileSync(path.join(DOSSIER, f)).toString("base64")}">`).join(""));
    await page.screenshot({ path: path.join(DOSSIER, `planche-${v.nom}.png`), fullPage: true });
    await page.close();
  }
  await nav.close();
  const r = spawnSync("pdftoppm", ["-r", "70", "-png", path.join(DOSSIER, "feuille.pdf"), path.join(DOSSIER, "pdf")]);
  if (r.error) console.log("PDF non converti en images (pdftoppm absent) : ouvrir feuille.pdf.");
  console.log(`Captures dans ${DOSSIER}\n` + fs.readdirSync(DOSSIER).filter(f => /^(planche|pdf|feuille)/.test(f)).map(f => " - " + f).join("\n"));
  if (problemes.length) { console.log("PROBLÈMES :\n" + [...new Set(problemes)].map(p => " - " + p).join("\n")); process.exit(1); }
  console.log("Aucune erreur, rien ne dépasse, rien ne sort vers Internet.");
})().catch(e => { console.error(e); process.exit(1); });
