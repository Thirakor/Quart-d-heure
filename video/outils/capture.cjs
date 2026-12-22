// Ouvre la vraie appli hors ligne, avec la semaine inventée du film, et en tire ce que le film réutilise :
//   assets/fonds/*.png  les fonds en verre dépoli (surfaces vides, sans texte)
//   assets/feuille.js   les deux premières pages de la vraie feuille, redessinées en SVG aux mêmes positions que le PDF
//   essais/vrai-*.png   les vrais écrans, pour comparer avec ceux du film
// Usage : node outils/capture.cjs   (rien n'est envoyé sur Internet)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const VIDEO = path.join(__dirname, ".."), RACINE = path.join(VIDEO, ".."), ADRESSE = "http://appli.test/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const W = 362, H = 722; // l'écran du téléphone du film, sans la barre d'état
const T = (id, start, end, client, desc, traj = 0) => ({ id, start, end, client, ref: "", desc, traj, hs: 0 });
const SEMAINE = {
  profil: { prenom: "Camille", nom: "Martin", entreprise: "", matricule: "", journee: { start: "08:00", end: "17:00" }, midi: { start: "12:00", end: "13:00" }, hebdo: 2100, jours: [1, 2, 3, 4, 5], mode: "clients" },
  "j_2027-01-18": { tasks: [T("a1", "08:00", "12:00", "Résidence des Lilas", "remplacement chaudière", 30), T("a2", "13:00", "16:30", "Boulangerie Morel", "dépannage four")] },
  "j_2027-01-19": { tasks: [T("b1", "08:00", "12:00", "Mme Lambert", "fuite salle de bain"), T("b2", "13:00", "16:15", "École des Tilleuls", "entretien radiateurs", 15)] },
  "j_2027-01-20": { tasks: [T("c1", "08:30", "12:00", "Boulangerie Morel", "contrôle four"), T("c2", "13:00", "16:30", "Résidence des Lilas", "mise en service")] },
  "j_2027-01-21": { tasks: [T("d1", "08:00", "12:00", "Mme Lambert", "pose chauffe-eau", 30), T("d2", "13:00", "16:15", "Résidence des Lilas", "réglage chaudière")] },
  "j_2027-01-22": { tasks: [T("e1", "08:00", "12:00", "École des Tilleuls", "entretien radiateurs")] },
};
const FONDS = path.join(VIDEO, "assets/fonds"), ESSAIS = path.join(VIDEO, "essais");
for (const d of [FONDS, ESSAIS]) fs.mkdirSync(d, { recursive: true });

(async () => {
  const nav = await chromium.launch();
  const ouvrir = async dpr => {
    const ctx = await nav.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, locale: "fr-FR", timezoneId: "Europe/Paris", isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on("pageerror", e => { throw e; });
    await page.clock.setFixedTime(new Date("2027-01-22T17:20:00+01:00"));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin + "/" !== ADRESSE) return route.abort();
      const fichier = path.join(RACINE, decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html");
      if (!fichier.startsWith(RACINE) || !fs.existsSync(fichier)) return route.fulfill({ status: 404, body: "" });
      route.fulfill({ body: fs.readFileSync(fichier), contentType: TYPES[path.extname(fichier)] || "application/octet-stream" });
    });
    await page.addInitScript(v => {
      localStorage.setItem("quart-d-heure-v1", v);
      localStorage.setItem("quart-d-heure-rappels", JSON.stringify({ last: "2027-01-22", instSnooze: "2030-01-01" }));
      localStorage.setItem("quart-d-heure-compteur", JSON.stringify({ ok: false }));
    }, JSON.stringify(SEMAINE));
    await page.goto(ADRESSE);
    // fond liquide arrêté sur sa première image, aucune animation : des captures toujours identiques
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
    await page.waitForFunction(() => window.jspdf && document.fonts.status === "loaded");
    await page.waitForTimeout(300);
    return page;
  };

  // --- les vrais écrans (3 points par pixel), dans l'ordre du film
  const ecrans = async () => {
    const page = await ouvrir(3), photo = n => page.screenshot({ path: path.join(ESSAIS, `vrai-${n}.png`) });
    await photo("semaine-avant");
    await page.click("#addTask"); await page.waitForTimeout(200);
    await page.selectOption("#tEnd", "17:15"); await page.waitForTimeout(150); await photo("saisie");
    await page.tap("#tClient"); await page.waitForTimeout(150); await photo("suggestions");
    await page.locator("#clSug button", { hasText: "Mme Lambert" }).tap(); await page.waitForTimeout(150);
    await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(100); await photo("client");
    await page.click("#tSave"); await page.waitForTimeout(3200); await photo("jour-apres");
    console.log("défilement de la page après l'enregistrement :", await page.evaluate(() => scrollY));
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200); await photo("semaine-apres");
    await page.evaluate(() => window.scrollTo(0, 333)); await page.click("#dkShare"); await page.waitForTimeout(300); await photo("envoyer");
    // --- la vraie feuille : on note chaque tracé que l'appli demande à jsPDF
    const pages = await page.evaluate(() => {
      const pages = [[]]; let cur = 0;
      weekDoc(() => {
        const d = newPdf(), st = { fs: 10, b: false, tc: [0, 0, 0], fc: [0, 0, 0], dc: [0, 0, 0], lw: .2 };
        const col = a => a.length >= 3 ? a.slice(0, 3) : [a[0], a[0], a[0]];
        return new Proxy(d, { get(o, m) {
          const f = o[m]; if (typeof f !== "function") return f;
          return (...a) => {
            if (m === "setFontSize") st.fs = a[0]; if (m === "setFont") st.b = a[1] === "bold"; if (m === "setTextColor") st.tc = col(a);
            if (m === "setFillColor") st.fc = col(a); if (m === "setDrawColor") st.dc = col(a); if (m === "setLineWidth") st.lw = a[0];
            if (m === "addPage") { pages.push([]); cur = pages.length - 1; } if (m === "setPage") cur = a[0] - 1;
            if (["rect", "roundedRect", "circle", "line", "text"].includes(m)) {
              const e = { m, a: JSON.parse(JSON.stringify(a)), ...JSON.parse(JSON.stringify(st)) };
              if (m === "text") e.w = o.getTextWidth(String(a[0]));
              pages[cur].push(e);
            }
            return f.apply(o, a);
          };
        } });
      });
      return pages;
    });
    fs.writeFileSync(path.join(ESSAIS, "feuille.pdf"), Buffer.from((await page.evaluate(() => weekDoc().doc.output("datauristring"))).split(",")[1], "base64"));
    ecrireFeuille(pages);
  };

  // --- les fonds en verre : la surface seule, contenu caché, coins droits (le film redessine coins, bord et ombre)
  const fonds = async () => {
    const page = await ouvrir(1);
    const fond = async (nom, sel) => {
      await page.addStyleTag({ content: `${sel}{border-radius:0!important;border-color:transparent!important;box-shadow:none!important}${sel} *{visibility:hidden!important}` });
      const r = await page.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; }, sel);
      const y = Math.max(0, r.y), clip = { x: r.x + 1, y: y + 1, width: r.width - 2, height: Math.min(H, r.y + r.height) - y - 2 };
      await page.screenshot({ path: path.join(FONDS, nom + ".png"), clip });
      return r;
    };
    // la saisie et l'envoi d'abord (ils floutent la vraie page derrière eux)
    await page.click("#addTask"); await page.selectOption("#tEnd", "17:15"); await page.waitForTimeout(150);
    console.log("saisie", await fond("saisie", "#taskForm"));
    await page.evaluate(() => document.querySelector("#tCancel").click()); await page.waitForTimeout(150);
    await page.click("#dkShare"); await page.waitForTimeout(200);
    console.log("envoyer", await fond("envoyer", "#sendForm"));
    await page.evaluate(() => document.querySelector("#sCancel").click()); await page.waitForTimeout(150);
    await page.evaluate(() => window.scrollTo(0, 333)); await page.waitForTimeout(150);
    await page.addStyleTag({ content: ".dock{opacity:0!important}" });
    console.log("jour", await fond("jour", "#dayCard"));
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
    console.log("semaine", await fond("semaine", "#week"));
    await page.addStyleTag({ content: "main{visibility:hidden!important}main *{visibility:hidden!important}" });
    console.log("entete", await fond("entete", "header.top"));
    await page.addStyleTag({ content: "header.top{opacity:0!important}" });
    await page.screenshot({ path: path.join(FONDS, "page.png") });
  };

  await Promise.all([ecrans(), fonds()]);
  await nav.close();
})();

// Une page de la feuille en SVG : mêmes millimètres, mêmes couleurs, mêmes corps de texte (1 pt = 0,3528 mm) que le PDF.
function ecrireFeuille(pages) {
  const c = v => "#" + v.map(n => Math.round(n).toString(16).padStart(2, "0")).join(""), n = v => +(+v).toFixed(2);
  const esc = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const page = traces => {
    const formes = [], textes = [];
    let trait = false;
    for (const e of traces) {
      const a = e.a, style = s => (/F/.test(s) ? ` fill="${c(e.fc)}"` : ' fill="none"') + (/S|D/.test(s) ? ` stroke="${c(e.dc)}" stroke-width="${n(e.lw)}"` : "");
      if (e.m === "rect" && a[1] === 39 && a[3] === 0.9) { if (!trait) formes.push('<rect x="14" y="39" width="182" height=".9" fill="url(#fg)"/>'); trait = true; continue; } // le filet dégradé, tracé par l'appli en 60 petits rectangles
      if (e.m === "rect") formes.push(`<rect x="${n(a[0])}" y="${n(a[1])}" width="${n(a[2])}" height="${n(a[3])}"${style(a[4])}/>`);
      if (e.m === "roundedRect") formes.push(`<rect x="${n(a[0])}" y="${n(a[1])}" width="${n(a[2])}" height="${n(a[3])}" rx="${n(a[4])}"${style(a[6])}/>`);
      if (e.m === "circle") formes.push(`<circle cx="${n(a[0])}" cy="${n(a[1])}" r="${n(a[2])}"${style(a[3])}/>`);
      if (e.m === "line") formes.push(`<path d="M${n(a[0])} ${n(a[1])}H${n(a[2])}" stroke="${c(e.dc)}" stroke-width="${n(e.lw)}"/>`);
      if (e.m === "text" && String(a[0]).trim()) {
        const o = a[3] || {}, esp = o.charSpace || 0;
        textes.push(`<text x="${n(a[1])}" y="${n(a[2])}" font-size="${n(e.fs * .3528)}" fill="${c(e.tc)}"${e.b ? ' font-weight="700"' : ""}${o.align === "right" ? ' text-anchor="end"' : ""}${esp ? ` letter-spacing="${esp}"` : ""}>${esc(String(a[0]))}</text>`);
      }
    }
    return { formes: formes.join(""), textes: textes.join("") };
  };
  fs.writeFileSync(path.join(VIDEO, "assets/feuille.js"), "/* Fabriqué par outils/capture.cjs : les pages 1 et 2 de la vraie feuille, tracé par tracé. Ne pas modifier à la main. */\nwindow.FEUILLE = " + JSON.stringify(pages.slice(0, 2).map(page), null, 1) + ";\n");
  console.log("feuille :", pages.length, "pages,", pages.map(p => p.length).join("/"), "tracés");
}
