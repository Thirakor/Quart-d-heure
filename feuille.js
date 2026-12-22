/* La feuille de la semaine. On décrit d'abord ce qu'il faut dessiner (rectangles, traits, textes, en mm sur une page A4),
   puis la même description sert au PDF et à l'aperçu à l'écran : les deux sont donc toujours identiques. */
"use strict";
const Feuille = (() => {
  const L = 210, H = 297, M = 14, BAS = H - 14;
  const ENCRES = ["#2347d8", "#c81e4a", "#0a7a4f", "#262b45"], NOIR = "#1a2145", GRIS = "#56608a", LIGNE = "#b9c8f0", FINE = "#dfe7fb";

  // La police du PDF ne connaît que les lettres d'Europe de l'Ouest : on remplace le reste.
  const net = s => String(s ?? "").normalize("NFC").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, "-").replace(/…/g, "...")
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

  /* d : { nom, entreprise, titre, total, detail:[[texte, valeur, rouge?]], de, a (heures affichées), jours:[{nom, date, total, info, absence, blocs:[{d,f,encre,quand,duree,lieu,note}]}], lieux:[{lieu,encre,duree}], parJour } */
  function dessiner(d) {
    const pages = []; let p, y;
    const rect = (x, yy, w, h, c) => p.push({ k: "r", x, y: yy, w, h, c });
    const trait = (x1, y1, x2, y2, c, e = .2) => p.push({ k: "l", x1, y1, x2, y2, c, e });
    const texte = (t, x, yy, taille = 9, o = {}) => { t = net(t); if (t) p.push({ k: "t", t, x, y: yy, s: taille, g: !!o.g, c: o.c || NOIR, a: o.a || "left" }); };
    const page = () => {
      p = []; pages.push(p);
      if (pages.length === 1) {
        const nom = lignes(d.nom, 125, 20, true).slice(0, 2);
        y = 22; nom.forEach(l => { texte(l, M, y, 20, { g: 1 }); y += 8; });
        y -= 1.5;
        if (d.entreprise) { texte(d.entreprise, M, y, 11, { c: GRIS }); y += 5.5; }
        texte(d.titre, M, y, 11); 
        texte(d.total, L - M, 24, 30, { g: 1, a: "right", c: ENCRES[0] });
        texte("sur la semaine", L - M, 30, 10, { a: "right", c: GRIS });
        y = Math.max(y, 30) + 7;
      } else { texte(d.nom, M, 17, 11, { g: 1 }); texte(d.titre + " (suite)", L - M, 17, 10, { a: "right", c: GRIS }); y = 23; }
    };
    const place = h => { if (y + h > BAS) page(); };
    // Une page par jour : la même grille que dans l'appli (une ligne = une heure, une case = un quart d'heure), et le détail à droite
    const pageJour = j => {
      const tete = suite => {
        p = []; pages.push(p);
        texte(j.nom + " " + j.date + " " + j.an + (suite ? " (suite)" : ""), M, 22, 18, { g: 1 }); texte(d.nom + (d.entreprise ? ", " + d.entreprise : ""), M, 29, 10, { c: GRIS });
        if (!suite) texte(j.total || "0h", L - M, 24, 26, { g: 1, a: "right", c: ENCRES[0] });
        trait(M, 35, L - M, 35, LIGNE, .3);
      };
      tete();
      const n = d.a - d.de, gx = M + 11, gy = 47, w = 96, h = Math.min(15, 226 / n), dx = gx + w + 8, dl = L - M - dx;
      [":00", ":15", ":30", ":45"].forEach((t, i) => texte(t, gx + i * w / 4 + 1, gy - 1.5, 8, { c: GRIS }));
      for (const b of j.blocs) for (let m = b.d; m < b.f;) {
        const H1 = Math.floor(m / 60), fin = Math.min(b.f, H1 * 60 + 60);
        rect(gx + (m - H1 * 60) / 60 * w, gy + (H1 - d.de) * h, (fin - m) / 60 * w, h, ENCRES[b.encre]); m = fin;
      }
      for (let i = 0; i <= n; i++) { trait(gx, gy + i * h, gx + w, gy + i * h, LIGNE); if (i < n) texte((d.de + i) % 24 + "h", M, gy + i * h + 3, 9, { c: GRIS }); }
      for (let i = 0; i <= 4; i++) trait(gx + i * w / 4, gy, gx + i * w / 4, gy + n * h, i % 4 ? FINE : LIGNE, i % 4 ? .15 : .2);
      let yy = gy + 3;
      for (const i of [j.absence, j.info].filter(Boolean)) { for (const l of lignes(i, dl, 10, true)) { texte(l, dx, yy, 10, { g: 1, c: i === j.absence ? ENCRES[2] : GRIS }); yy += 4.8; } yy += 3; }
      for (const b of j.blocs) {
        const li = b.lieu ? lignes(b.lieu, dl - 5, 10, true) : [], no = b.note ? lignes(b.note, dl - 5, 9.5) : [], ht = 5 + li.length * 4.8 + no.length * 4.4;
        if (yy + ht > BAS) { tete(true); yy = 45; }
        rect(dx, yy - 2.7, 2.8, 2.8, ENCRES[b.encre]); texte(b.quand, dx + 5, yy, 10); texte(b.duree, L - M, yy, 10, { a: "right", g: 1 }); yy += 4.8;
        for (const l of li) { texte(l, dx + 5, yy, 10, { g: 1 }); yy += 4.8; }
        for (const l of no) { texte(l, dx + 5, yy, 9.5, { c: GRIS }); yy += 4.4; }
        yy += 4;
      }
    };
    page();

    const X = M + 30, W = L - M - 20 - X, n = d.a - d.de, px = m => X + (m / 60 - d.de) / n * W;
    for (const j of d.jours) {
      const det = j.blocs.map(b => {
        const lieu = b.lieu ? lignes(b.lieu, 88, 9, true) : [], note = b.note ? lignes(b.note, 88, 9) : [];
        return { b, lieu, note, h: Math.max(1, lieu.length + note.length) * 4.1 + .6 };
      });
      const infos = [j.absence, j.info].filter(Boolean);
      place(Math.min(200, 15 + infos.length * 4.5 + (det[0]?.h || 0)));
      const y0 = y;
      trait(M, y, L - M, y, LIGNE, .3);
      texte(j.nom, M, y + 6, 11, { g: 1 }); texte(j.date, M, y + 10.5, 9, { c: GRIS });
      texte(j.total, L - M, y + 7.3, 13, { g: 1, a: "right" });
      // la bande quadrillée : une case = un quart d'heure
      const yb = y + 5;
      for (let h = 0; h <= n; h++) if (h % (n > 16 ? 3 : 2) === 0) texte(((d.de + h) % 24) + "h", X + h / n * W, yb - 1.1, 6.5, { a: "center", c: GRIS });
      for (const b of j.blocs) rect(px(b.d), yb, px(b.f) - px(b.d), 5.5, ENCRES[b.encre]);
      for (let q = 0; q <= n * 4; q++) trait(X + q / (n * 4) * W, yb, X + q / (n * 4) * W, yb + 5.5, q % 4 ? FINE : LIGNE, q % 4 ? .1 : .2);
      trait(X, yb, X + W, yb, LIGNE); trait(X, yb + 5.5, X + W, yb + 5.5, LIGNE);
      y = yb + 10;
      for (const i of infos) { texte(i, X, y, 9, { g: i === j.absence, c: i === j.absence ? ENCRES[2] : GRIS }); y += 4.5; }
      for (const e of det) {
        if (y + e.h > BAS) { page(); y += 3; texte(j.nom + " (suite)", M, y, 9, { g: 1 }); }
        rect(X, y - 2.3, 2.2, 2.2, ENCRES[e.b.encre]);
        texte(e.b.quand, X + 4, y, 9); 
        let yy = y;
        for (const l of e.lieu) { texte(l, X + 34, yy, 9, { g: 1 }); yy += 4.1; }
        for (const l of e.note) { texte(l, X + 34, yy, 9); yy += 4.1; }
        texte(e.b.duree, L - M, y, 9, { a: "right", c: GRIS });
        y += e.h;
      }
      y = Math.max(y, y0 < y ? y0 + 15 : 0);
    }
    trait(M, y, L - M, y, LIGNE, .3); y += 7;

    // totaux : par client ou lieu à gauche, la semaine à droite
    const lieux = d.lieux.slice(), hTot = d.detail.length * 5.5;
    place(Math.max(hTot, Math.min(lieux.length, 6) * 5) + 36);
    let yd = y; const pd = p;
    for (const [t, v, rouge] of d.detail) { texte(t, 132, yd, 10, { c: rouge ? ENCRES[1] : NOIR, g: rouge }); texte(v, L - M, yd, 10, { g: 1, a: "right", c: rouge ? ENCRES[1] : NOIR }); yd += 5.5; }
    for (const l of lieux) {
      if (y + 5 > BAS) { page(); y += 4; }
      rect(M, y - 2.5, 2.4, 2.4, ENCRES[l.encre]);
      const t = lignes(l.lieu, 76, 9.5); texte(t[0] + (t.length > 1 ? "..." : ""), M + 4.5, y, 9.5); texte(l.duree, 118, y, 9.5, { g: 1, a: "right" }); y += 5;
    }
    if (p === pd) y = Math.max(y, yd);
    place(30); y += 3;
    for (const [i, t] of ["Signature du salarié", "Signature du responsable"].entries()) {
      const x = M + i * 94, w = 88;
      texte(t, x, y, 9, { c: GRIS });
      for (const [a, b, c, e] of [[x, y + 2, x + w, y + 2], [x, y + 22, x + w, y + 22], [x, y + 2, x, y + 22], [x + w, y + 2, x + w, y + 22]]) trait(a, b, c, e, LIGNE, .3);
    }
    if (d.parJour) for (const j of d.jours) if (j.blocs.length || j.absence) pageJour(j);
    if (pages.length > 1) pages.forEach((q, i) => { p = q; texte("Page " + (i + 1) + " sur " + pages.length, L / 2, H - 7, 8, { a: "center", c: GRIS }); });
    return pages;
  }

  function pdf(d) {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
    doc.setProperties({ title: net("Heures " + d.titre), author: net(d.nom) });
    dessiner(d).forEach((ops, i) => {
      if (i) doc.addPage();
      for (const o of ops) {
        if (o.k === "r") { doc.setFillColor(o.c); doc.rect(o.x, o.y, o.w, o.h, "F"); }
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
        else if (o.k === "l") s.append(el("line", { x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, stroke: o.c, "stroke-width": o.e }));
        else { const t = el("text", { x: o.x, y: o.y, fill: o.c, "font-size": o.s * .3528, "font-family": "Helvetica,Arial,sans-serif", "font-weight": o.g ? 700 : 400, "text-anchor": o.a === "right" ? "end" : o.a === "center" ? "middle" : "start" }); t.textContent = o.t; s.append(t); }
      }
      return s;
    });
  }
  return { dessiner, pdf, apercu };
})();
