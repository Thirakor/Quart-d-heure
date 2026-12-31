/* La feuille de la semaine. On décrit d'abord ce qu'il faut dessiner (rectangles, cadres, traits, textes, en mm sur une page A4),
   puis la même description sert au PDF et à l'aperçu à l'écran : les deux sont donc toujours identiques. */
"use strict";
const Feuille = (() => {
  const L = 210, H = 297, M = 14;
  // un seul bleu, discret : la feuille doit rester sobre et s'imprimer en noir et blanc
  const NOIR = "#1a2145", GRIS = "#5d6782", BLEU = "#2347d8", PALE = "#eef3ff", BORD = "#d5dcea";

  // La police du PDF ne connaît que les lettres d'Europe de l'Ouest : ailleurs, on garde la lettre sans son signe (Nowiński : Nowinski).
  const SEULES = { "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ı": "i", "ħ": "h", "Ħ": "H", "ŧ": "t", "Ŧ": "T", "ə": "e", "Ə": "E", "ŋ": "n", "Ŋ": "N", "ẞ": "SS" };
  const lettres = s => String(s ?? "").normalize("NFC").replace(/[\u0100-\u024f\u0259\u1e00-\u1eff]/g, c => SEULES[c] || (c === "œ" || c === "Œ" ? c : c.normalize("NFD")[0]));
  const net = s => lettres(s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, "-").replace(/…/g, "...")
    .replace(/œ/g, "oe").replace(/Œ/g, "OE").replace(/€/g, "EUR").replace(/[\u00a0\u2000-\u200b\u202f]/g, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/[^\u0020-\u00ff]/gu, "").replace(/ {2,}/g, " ").trim();

  let mesure = null;
  function largeur(t, taille, gras) {
    mesure ||= new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    mesure.setFont("helvetica", gras ? "bold" : "normal"); mesure.setFontSize(taille);
    return mesure.getTextWidth(t);
  }
  // Coupe un texte en lignes qui tiennent dans la largeur (un mot trop long est coupé aussi).
  function lignes(t, w, taille, gras) {
    const out = []; let cur = "";
    for (let mot of net(t).split(" ")) {
      const essai = cur ? cur + " " + mot : mot;
      if (largeur(essai, taille, gras) <= w) { cur = essai; continue; }
      if (cur) out.push(cur);
      while (largeur(mot, taille, gras) > w) { let n = mot.length; while (n > 1 && largeur(mot.slice(0, n), taille, gras) > w) n--; out.push(mot.slice(0, n)); mot = mot.slice(n); }
      cur = mot;
    }
    if (cur) out.push(cur);
    return out;
  }

  const couper = (t, w, taille, gras) => { t = net(t); if (largeur(t, taille, gras) <= w) return t; while (t.length > 1 && largeur(t + "...", taille, gras) > w) t = t.slice(0, -1); return t.trimEnd() + "..."; };

  /* d : { nom, entreprise, semaine, dates, detail:[[titre, valeur]], de, a (heures affichées), edite, pdf ("tout", "semaine" ou "jours"),
           jours:[{nom, date, an, total, pause, info, absence, absApres (après les heures), absPlages:[[d,f]], blocs:[{d,f,quand,duree,lieu,note}]}] } */
  function dessiner(d) {
    const pages = [], D = L - M, LIM = 250; let p, y;
    const cadre = (x, yy, w, h, fond, bord) => p.push({ k: "b", x, y: yy, w, h, c: fond, bord });
    const rect = (x, yy, w, h, c) => p.push({ k: "r", x, y: yy, w, h, c });
    const trait = (x1, y1, x2, y2, c, e = .2) => p.push({ k: "l", x1, y1, x2, y2, c, e });
    const texte = (t, x, yy, taille = 9, o = {}) => { t = net(t); if (t) p.push({ k: "t", t, x, y: yy, s: taille, g: !!o.g, c: o.c || NOIR, a: o.a || "left" }); };
    const titre = (t, x, yy, a) => texte(t, x, yy, 7.5, { c: GRIS, a });
    // Haut et bas communs à toutes les pages : titre, nom, signatures
    const page = (gros, petit) => {
      p = []; pages.push(p);
      texte(couper(gros, 105, 21, true), M, 22, 21, { g: 1 }); texte(petit, M, 28.5, 9.5, { c: GRIS });
      lignes(d.nom, 72, 11, true).slice(0, 2).forEach((l, i) => texte(l, D, 18 + i * 5, 11, { g: 1, a: "right" }));
      if (d.entreprise) texte(couper(d.entreprise, 72, 9), D, 28.5, 9, { c: GRIS, a: "right" });
      trait(M, 33, D, 33, BLEU, .7);
      const w = (D - M - 4) / 2;
      ["Signature du salarié", "Visa du responsable"].forEach((t, i) => { cadre(M + i * (w + 4), 256, w, 19, null, BORD); titre(t, M + i * (w + 4) + 3, 260.5); });
    };
    const chiffres = (x, yy, w, l) => {
      const e = 3, c = (w - e * (l.length - 1)) / l.length;
      l.forEach(([t, v], i) => { const bx = x + i * (c + e); cadre(bx, yy, c, 15, i ? null : PALE, BORD); titre(t, bx + 3, yy + 5); texte(v, bx + 3, yy + 12, 13.5, { g: 1, c: i ? NOIR : BLEU }); });
    };
    const totalLigne = (t, v, x, yy) => { rect(x, yy, D - x, 6, "#f7f9fd"); trait(x, yy + 6, D, yy + 6, "#c9d2df", .35); texte(t, x + 1, yy + 4.1, 8, { g: 1, c: GRIS }); texte(v, D - 1, yy + 4.1, 8.5, { g: 1, a: "right" }); };

    /* La semaine, en liste */
    const jours = d.jours.filter(j => j.blocs.length || j.absence), blocs = jours.flatMap(j => j.blocs);
    const clients = blocs.some(b => b.lieu), notes = blocs.some(b => b.note), xc = M + 31, xn = clients ? M + 84 : xc;
    const entete = () => { titre("Horaire", M + 1, y); if (clients) titre("Client ou lieu", xc, y); if (notes) titre("Note", xn, y); titre("Durée", D - 1, y, "right"); trait(M, y + 2, D, y + 2, NOIR, .45); y += 2; };
    const suite = () => { page(d.semaine + " (suite)", d.dates); y = 42; entete(); };
    const place = h => { if (y + h > LIM) suite(); };
    page(d.semaine, d.dates); chiffres(M, 38, D - M, d.detail); y = 62; entete();
    if (!jours.length) texte("Aucune heure saisie cette semaine.", M + 1, y + 7, 9, { c: GRIS });
    for (const j of jours) {
      const lg = j.blocs.map(b => { const l = clients && b.lieu ? lignes(b.lieu, notes ? 50 : 125, 8.5, true) : [], n = b.note ? lignes(b.note, D - 18 - xn, 8.5) : []; return { b, l, n, h: 5.8 + Math.max(0, Math.max(l.length, n.length) - 1) * 3.9 }; });
      place(15 + lg.slice(0, 3).reduce((s, e) => s + e.h, 0) + (j.absence ? 6 : 0)); // un jour reste d'un bloc, sauf s'il est très long
      y += 6.5; texte(j.nom, M + 1, y, 9.5, { g: 1 }); texte(j.date + (j.info ? ", " + j.info.toLowerCase() : ""), M + 1 + largeur(j.nom, 9.5, true) + 2.5, y, 8, { c: GRIS }); y += 1.2;
      const absence = () => { y += 5.6; texte("Absence", M + 1, y, 8.5); texte(couper(j.absence, 110, 8.5, true), xc, y, 8.5, { g: 1 }); texte("non comptée", D - 1, y, 8, { c: GRIS, a: "right" }); trait(M, y + 2, D, y + 2, "#edf0f5"); };
      if (j.absence && !j.absApres) absence();
      for (const e of lg) {
        place(e.h + 8); y += 5.6; texte(e.b.quand, M + 1, y, 8.5); texte(e.b.duree, D - 1, y, 8.5, { g: 1, a: "right" });
        e.l.forEach((l, i) => texte(l, xc, y + i * 3.9, 8.5, { g: 1 })); e.n.forEach((l, i) => texte(l, xn, y + i * 3.9, 8.5));
        y += e.h - 5.8; trait(M, y + 2, D, y + 2, "#edf0f5");
      }
      if (j.absence && j.absApres) { place(14); absence(); }
      place(8); y += 2; totalLigne("Total " + j.nom.toLowerCase(), j.total || "0h", M, y); y += 6;
    }
    if (jours.length) { place(12); y += 7; texte("Total de la semaine", M + 1, y, 9.5, { g: 1 }); texte(d.detail[0][1], D - 1, y, 12, { g: 1, a: "right", c: BLEU }); }

    /* Une page par jour : la journée en un coup d'œil à gauche, la liste à droite */
    const pageJour = j => {
      const nom = j.nom + " " + j.date + " " + j.an, sous = d.semaine + (j.info ? ", " + j.info.toLowerCase() : "");
      page(nom, sous);
      const n = d.a - d.de, gy = 40, h = 208 / n, gx = M + 11, gd = M + 66, Y = m => gy + (m / 60 - d.de) * h;
      for (let i = 0; i <= n; i++) { trait(M, gy + i * h, gd, gy + i * h, "#d9dfe8", .25); if (i < n) texte((d.de + i) % 24 + "h", M, gy + i * h + 3, 7.5, { c: GRIS }); }
      const plage = (a, b, fond, barre, t1, t2) => {
        const y0 = Y(a) + .3, hh = Y(b) - Y(a) - .6; rect(gx, y0, gd - gx, hh, fond); rect(gx, y0, 1.1, hh, barre);
        if (hh >= 3.8) texte(couper(t1, gd - gx - 5, 8, true), gx + 3, y0 + 3.4, 8, { g: 1 }); if (hh >= 8 && t2) texte(t2, gx + 3, y0 + 7.2, 7.5, { c: GRIS });
      };
      for (const [a, b] of j.absPlages) plage(a, b, "#f3f4f8", "#a9b1c6", "Absence", "");
      for (const b of j.blocs) plage(b.d, b.f, PALE, BLEU, b.lieu || b.quand, b.lieu ? b.quand : "");
      const x = gd + 6, xl = x + 27, w = D - x;
      const tete = () => { titre("Horaire", x + 1, y); if (clients || notes) titre(clients ? "Client ou lieu" : "Note", xl, y); titre("Durée", D - 1, y, "right"); trait(x, y + 2, D, y + 2, NOIR, .45); y += 2; };
      chiffres(x, gy, w, [["Total de la journée", j.total || "0h"], ["Pause", j.pause || "-"]]); y = 65; tete();
      if (!j.blocs.length) { y += 5.5; texte("Pas d'heures ce jour.", x + 1, y, 8.5, { c: GRIS }); y += 2; }
      for (const b of j.blocs) {
        const l = b.lieu ? lignes(b.lieu, w - 43, 8.5, true) : [], no = b.note ? lignes(b.note, w - 43, 8) : [], ht = Math.max(1, l.length + no.length) * 3.9 + 3.3;
        if (y + ht + 8 > LIM) { page(nom + " (suite)", sous); y = 42; tete(); }
        y += 5; texte(b.quand, x + 1, y, 8.5); texte(b.duree, D - 1, y, 8.5, { g: 1, a: "right" });
        let yy = y; for (const t of l) { texte(t, xl, yy, 8.5, { g: 1 }); yy += 3.9; } for (const t of no) { texte(t, xl, yy, 8, { c: GRIS }); yy += 3.9; }
        y += ht - 5; trait(x, y, D, y, "#edf0f5");
      }
      totalLigne("Total", j.total || "0h", x, y); y += 12;
      if (j.absence && y + 14 > LIM) { page(nom + " (suite)", sous); y = 42; }
      if (j.absence) { cadre(x, y, w, 13, null, BORD); titre("Absence", x + 3, y + 4.5); texte(couper(j.absence, w - 6, 9, true), x + 3, y + 10, 9, { g: 1 }); y += 17; }
      if (y + 26 <= LIM) { cadre(x, y, w, 26, null, BORD); titre("Remarques", x + 3, y + 4.5); }
    };
    if (d.pdf === "jours" && jours.length) pages.length = 0; // le détail des jours seul
    if (d.pdf !== "semaine") jours.forEach(pageJour);
    pages.forEach((q, i) => { p = q; texte((pages.length > 1 ? "Page " + (i + 1) + " sur " + pages.length + ", " : "") + "éditée le " + d.edite, D, 284, 7, { a: "right", c: GRIS }); });
    return pages;
  }

  function pdf(d) {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
    doc.setProperties({ title: net("Heures, " + d.semaine.toLowerCase() + ", " + d.dates), author: net(d.nom) });
    dessiner(d).forEach((ops, i) => {
      if (i) doc.addPage();
      for (const o of ops) {
        if (o.k === "r") { doc.setFillColor(o.c); doc.rect(o.x, o.y, o.w, o.h, "F"); }
        else if (o.k === "b") { if (o.c) doc.setFillColor(o.c); doc.setDrawColor(o.bord); doc.setLineWidth(.25); doc.roundedRect(o.x, o.y, o.w, o.h, 2, 2, o.c ? "FD" : "S"); }
        else if (o.k === "l") { doc.setDrawColor(o.c); doc.setLineWidth(o.e); doc.line(o.x1, o.y1, o.x2, o.y2); }
        else { doc.setFont("helvetica", o.g ? "bold" : "normal"); doc.setFontSize(o.s); doc.setTextColor(o.c); doc.text(o.t, o.x, o.y, { align: o.a }); }
      }
    });
    return doc.output("blob");
  }

  function apercu(d) {
    const NS = "http://www.w3.org/2000/svg", el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
    return dessiner(d).map((ops, i) => {
      const s = el("svg", { viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": "Feuille d'heures, page " + (i + 1) });
      for (const o of ops) {
        if (o.k === "r") s.append(el("rect", { x: o.x, y: o.y, width: o.w, height: o.h, fill: o.c }));
        else if (o.k === "b") s.append(el("rect", { x: o.x, y: o.y, width: o.w, height: o.h, rx: 2, fill: o.c || "none", stroke: o.bord, "stroke-width": .25 }));
        else if (o.k === "l") s.append(el("line", { x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, stroke: o.c, "stroke-width": o.e }));
        else { const t = el("text", { x: o.x, y: o.y, fill: o.c, "font-size": o.s * .3528, "font-family": "Helvetica,Arial,sans-serif", "font-weight": o.g ? 700 : 400, "text-anchor": o.a === "right" ? "end" : o.a === "center" ? "middle" : "start" }); t.textContent = o.t; s.append(t); }
      }
      return s;
    });
  }
  return { dessiner, pdf, apercu, lettres };
})();
