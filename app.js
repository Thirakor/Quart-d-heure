/* Quart d'heure. Une journée = une feuille quadrillée ; une case = un quart d'heure ; ce qu'on laisse blanc n'est pas compté.
   Les heures sont en minutes depuis minuit. Une fin après minuit dépasse 1440 et reste comptée sur le jour où l'on a commencé. */
"use strict";
const $ = id => document.getElementById(id);
const CLE = "quart-d-heure-v2", CLE_V1 = "quart-d-heure-v1";
const JOUR = 1440, MAX = 2160; // une journée peut déborder jusqu'au lendemain midi
const DUREE_MAX = 960; // 16 h d'affilée : au-delà, c'est une erreur de saisie

/* ---------- dates et heures ---------- */
const deux = n => String(n).padStart(2, "0");
const cle = d => d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate());
const date = k => { const [a, m, j] = k.split("-").map(Number); return new Date(a, m - 1, j); };
const plusJours = (k, n) => { const d = date(k); d.setDate(d.getDate() + n); return cle(d); };
const lundi = k => plusJours(k, -((date(k).getDay() + 6) % 7));
const semaine = k => Array.from({ length: 7 }, (_, i) => plusJours(lundi(k), i));
const aujourdhui = () => cle(new Date());
const numSemaine = k => { const j = date(plusJours(lundi(k), 3)), un = new Date(j.getFullYear(), 0, 1); return 1 + Math.floor(Math.round((j - un) / 864e5) / 7); };
const fmt = (k, o) => date(k).toLocaleDateString("fr-FR", o);
const jourLong = k => fmt(k, { weekday: "long", day: "numeric", month: "long" }).replace(/\b1 /, "1er ");
const maj = s => s[0].toUpperCase() + s.slice(1);
const heure = m => { m %= JOUR; return Math.floor(m / 60) + "h" + (m % 60 ? deux(m % 60) : ""); };
const duree = m => m && m < 60 ? m + " min" : Math.floor(m / 60) + "h" + (m % 60 ? deux(m % 60) : "");
const bornes = b => heure(b.d) + " à " + heure(b.f);
function datesSemaine(k, an) {
  const [a, , , , , , b] = semaine(k), da = date(a), db = date(b), o = { day: "numeric", month: an ? "long" : "short" };
  const court = da.getMonth() === db.getMonth() ? String(da.getDate()) : fmt(a, o);
  return court.replace(/^1(?= |$)/, "1er") + " au " + fmt(b, an ? { ...o, year: "numeric" } : o).replace(/^1 /, "1er ");
}
// jours fériés (France métropolitaine), à partir de la date de Pâques (méthode de Meeus)
const feries = {};
function ferie(k) {
  const y = +k.slice(0, 4);
  if (!feries[y]) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), q = c % 4, l = (32 + 2 * e + 2 * i - h - q) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    const paques = cle(new Date(y, Math.floor(n / 31) - 1, n % 31 + 1));
    feries[y] = { [y + "-01-01"]: "Jour de l'an", [plusJours(paques, 1)]: "Lundi de Pâques", [y + "-05-01"]: "Fête du Travail", [y + "-05-08"]: "Victoire 1945", [plusJours(paques, 39)]: "Ascension",
      [plusJours(paques, 50)]: "Lundi de Pentecôte", [y + "-07-14"]: "Fête nationale", [y + "-08-15"]: "Assomption", [y + "-11-01"]: "Toussaint", [y + "-11-11"]: "Armistice 1918", [y + "-12-25"]: "Noël" };
  }
  return feries[y][k] || "";
}

/* ---------- données : uniquement sur ce téléphone ---------- */
/* etat : { v:2, profil:{nom, entreprise, type:[[d,f],…], hebdo, pdf:"tout"|"semaine"|"jours"}, jours:{AAAA-MM-JJ:{b:[{id,d,f,l,n}], abs:{m,q}}}, prevu:{lundi:minutes}, envois:{lundi:{le,sig}}, encres:[lieux] } */
const VIDE = () => ({ v: 2, profil: null, jours: {}, prevu: {}, envois: {}, encres: [] });
const idNeuf = () => Math.random().toString(36).slice(2, 10);
const estJour = k => /^\d{4}-\d\d-\d\d$/.test(k) && cle(date(k)) === k;
const txt = (s, n) => typeof s === "string" ? s.trim().slice(0, n) : "";
const quart = m => typeof m === "number" && isFinite(m) ? Math.round(m / 15) * 15 : NaN;
const objet = o => o && typeof o === "object" && !Array.isArray(o) ? o : {};
const typeValide = t => (Array.isArray(t) ? t : []).filter(Array.isArray).map(([d, f]) => [quart(d), quart(f)]).filter(([d, f]) => d >= 0 && f > d && f <= MAX).slice(0, 2);

// Ne garde que ce qui est correct : sert à la lecture du téléphone comme à la reprise d'un fichier.
// pages du PDF : le récap et les jours, ou l'un des deux (parJour : ancienne case à cocher, déc. 2026)
const choixPdf = (v, parJour) => ["tout", "semaine", "jours"].includes(v) ? v : parJour === false ? "semaine" : "tout";
function nettoyer(o) {
  o = objet(o); const e = VIDE(), p = objet(o.profil);
  if (txt(p.nom, 60)) e.profil = { nom: txt(p.nom, 60), entreprise: txt(p.entreprise, 60), type: typeValide(p.type), hebdo: quart(p.hebdo) > 0 ? Math.min(quart(p.hebdo), 6000) : 0, pdf: choixPdf(p.pdf, p.parJour) };
  for (const [k, j] of Object.entries(objet(o.jours))) {
    if (!estJour(k)) continue;
    const b = [];
    for (const x of (Array.isArray(j?.b) ? j.b : [])) {
      const d = quart(x?.d), f = quart(x?.f);
      if (!(d >= 0 && f > d && f <= MAX) || b.some(y => d < y.f && f > y.d)) continue;
      b.push({ id: idNeuf(), d, f, l: txt(x.l, 80), n: txt(x.n, 200) });
    }
    b.sort((x, y) => x.d - y.d);
    const m = txt(j?.abs?.m, 60), r = {};
    if (b.length) r.b = b;
    if (m) r.abs = { m, q: ["jour", "matin", "am"].includes(j.abs.q) ? j.abs.q : "" };
    if (r.b || r.abs) e.jours[k] = r;
  }
  for (const [k, m] of Object.entries(objet(o.prevu))) if (estJour(k) && quart(m) >= 0) e.prevu[k] = quart(m);
  for (const [k, x] of Object.entries(objet(o.envois))) if (estJour(k) && estJour(x?.le || "")) e.envois[k] = { le: x.le, sig: txt(x.sig, 40) };
  e.encres = [...new Set((Array.isArray(o.encres) ? o.encres : []).map(s => txt(s, 80)).filter(Boolean))];
  Object.keys(e.jours).sort().forEach(k => (e.jours[k].b || []).forEach(b => { if (b.l && !e.encres.includes(b.l)) e.encres.push(b.l); }));
  return e;
}

// Reprend les heures de la première version de l'appli (la pause y était notée à part : ici, elle devient un blanc).
function depuisV1(docs) {
  docs = objet(docs); const min = s => /^\d\d:\d\d$/.test(s || "") ? +s.slice(0, 2) * 60 + +s.slice(3) : NaN;
  const plage = (a, b) => { const d = min(a), f = min(b); return [d, f < d ? f + JOUR : f]; };
  const p = { journee: { start: "08:00", end: "17:00" }, midi: { start: "12:00", end: "13:00" }, hebdo: 2100, ...objet(docs.profil) };
  // retire les pauses d'une plage : rend les morceaux travaillés
  const sans = ([d, f], m) => {
    if (!m || !(f > d)) return f > d ? [[d, f]] : [];
    let [a, b] = plage(m.start, m.end); if (!(b > a)) return [[d, f]];
    if (!(a < f && b > d)) { a += JOUR; b += JOUR; }
    return a < f && b > d ? [[d, a], [b, f]].filter(([x, y]) => y > x) : [[d, f]];
  };
  const o = { profil: docs.profil ? { nom: [p.prenom, p.nom].filter(Boolean).join(" "), entreprise: p.entreprise, type: sans(plage(p.journee?.start, p.journee?.end), p.midi), hebdo: p.hebdo, pdf: p.pdf } : null, jours: {}, prevu: {} };
  for (const [k, v] of Object.entries(docs)) {
    const j = k.slice(2), x = objet(v);
    if (k.startsWith("s_") && typeof x.hebdo === "number") o.prevu[j] = x.hebdo;
    if (!k.startsWith("j_")) continue;
    const midi = "midi" in x ? x.midi : p.midi, r = { b: [] };
    for (const t of (Array.isArray(x.tasks) ? x.tasks : [])) {
      const n = [t?.ref && "Réf. " + t.ref, t?.desc, +t?.traj && "trajet " + duree(+t.traj), +t?.hs && "dont " + duree(+t.hs) + " sup"].filter(Boolean).join(", ");
      for (const [d, f] of sans(plage(t?.start, t?.end), midi)) r.b.push({ d, f, l: t.client, n });
    }
    if (txt(x.absence, 40)) r.abs = { m: txt(x.absence, 40) + (x.absDuree === "heures" && x.absDe && x.absA ? " de " + heure(min(x.absDe)) + " à " + heure(min(x.absA)) : ""), q: x.absDuree === "heures" ? "" : x.absDuree || "jour" };
    o.jours[j] = r;
  }
  return nettoyer(o);
}

const lire = (c) => { try { return JSON.parse(localStorage.getItem(c) || "null"); } catch { return null; } };
let etat = lire(CLE) ? nettoyer(lire(CLE)) : lire(CLE_V1) ? depuisV1(lire(CLE_V1)) : VIDE();
function garder() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); return true; }
  catch { message("Pas enregistré : la mémoire du téléphone est pleine. Crée un fichier de sauvegarde dans les réglages."); return false; }
}
// Toute modification passe par ici. « annulable » : le texte du message qui propose de revenir en arrière.
function changer(f, annulable) {
  const avant = JSON.stringify(etat); f();
  if (garder() && annulable) message(annulable, () => { etat = JSON.parse(avant); garder(); ui.sel = null; afficher(); });
  afficher();
}

const blocs = k => etat.jours[k]?.b || [];
const abs = k => etat.jours[k]?.abs || null;
const somme = b => b.reduce((s, x) => s + x.f - x.d, 0);
const totalJour = k => somme(blocs(k));
const totalSemaine = k => semaine(k).reduce((s, j) => s + totalJour(j), 0);
const prevu = k => etat.prevu[lundi(k)] ?? etat.profil.hebdo;
// Récap d'un mois (AAAA-MM), du 1er au dernier jour, sans heures sup : elles se comptent à la semaine
function recapMois(m) {
  const js = Object.keys(etat.jours).filter(j => j.startsWith(m)), travail = js.filter(totalJour).length, abse = js.filter(j => abs(j)).length;
  return { total: js.reduce((s, j) => s + totalJour(j), 0), texte: [travail && travail + (travail > 1 ? " jours travaillés" : " jour travaillé"), abse && abse + (abse > 1 ? " absences" : " absence")].filter(Boolean).join(", ") || "rien de saisi" };
}
const encre = l => l ? (Math.max(0, etat.encres.indexOf(l)) + 1) % 4 : 0; // sans client : turquoise ; puis violet, rose, vert
const QUAND = { jour: "toute la journée", matin: "le matin", am: "l'après-midi" };
const texteAbs = a => a.m + (a.q ? ", " + QUAND[a.q] : "");
function mettre(k, b, a = abs(k)) {
  b = b.slice().sort((x, y) => x.d - y.d);
  b.forEach(x => { if (x.l && !etat.encres.includes(x.l)) etat.encres.push(x.l); });
  if (b.length || a) etat.jours[k] = { ...(b.length && { b }), ...(a && { abs: a }) }; else delete etat.jours[k];
}
// Ce qui occupe déjà la feuille d'un jour, y compris la nuit de la veille et le lendemain matin.
const occupe = (k, sauf) => [...blocs(k).filter(b => b.id !== sauf),
  ...blocs(plusJours(k, -1)).filter(b => b.f > JOUR).map(b => ({ d: Math.max(0, b.d - JOUR), f: b.f - JOUR, quand: "Compté la veille" })),
  ...blocs(plusJours(k, 1)).map(b => ({ d: b.d + JOUR, f: b.f + JOUR, quand: "Compté le lendemain" }))];
// Les morceaux de [d,f] encore libres
const libres = (k, d, f) => occupe(k).reduce((l, o) => l.flatMap(([a, b]) => o.d < b && o.f > a ? [[a, o.d], [o.f, b]].filter(([x, y]) => y > x) : [[a, b]]), [[d, f]]);

// Empreinte de la semaine : pour savoir si elle a changé depuis l'envoi
function empreinte(k) {
  const s = JSON.stringify([semaine(k).map(j => [blocs(j).map(b => [b.d, b.f, b.l, b.n]), abs(j)]), prevu(k)]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/* ---------- petits outils d'affichage ---------- */
function el(n, props = {}, ...enfants) {
  const e = document.createElement(n);
  for (const [k, v] of Object.entries(props)) k === "style" ? Object.entries(v).forEach(([a, b]) => e.style.setProperty(a, b)) : k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...enfants.filter(x => x != null && x !== false)); return e;
}
let finMessage;
function message(t, annuler) {
  const m = $("message"), b = m.lastElementChild;
  m.firstElementChild.textContent = t; b.hidden = !annuler; b.onclick = () => { m.hidden = true; annuler(); };
  m.hidden = false; clearTimeout(finMessage); finMessage = setTimeout(() => m.hidden = true, annuler || t.length > 60 ? 6500 : 3000);
}
const bouton = (t, c, f) => el("button", { type: "button", className: c, textContent: t, onclick: f });

/* ---------- écran « Ma journée » ---------- */
const ui = { jour: aujourdhui(), vu: aujourdhui(), ecran: "jour", sel: null, debut: null, trace: null, tot: 0, tard: 0, neuf: new Set() };

// Heures affichées sur la feuille : la journée habituelle et ce qui est saisi, avec un peu de marge
function fenetre(k) {
  const t = [...(etat.profil.type.length ? etat.profil.type.map(([d, f]) => ({ d, f })) : [{ d: 480, f: 1020 }]), ...blocs(k)];
  let a = Math.floor(Math.min(...t.map(x => x.d)) / 60) - 1, b = Math.ceil(Math.max(...t.map(x => x.f)) / 60) + 1;
  while (b - a < 12) { b++; if (b - a < 12) a--; }
  return [Math.max(0, a - ui.tot), Math.min(36, b + ui.tard)];
}

function segments(b, a, z, c, o = {}) {
  // une plage occupe plusieurs lignes : un morceau par heure
  const out = [], d = Math.max(b.d, a * 60), f = Math.min(b.f, z * 60);
  for (let h = Math.floor(d / 60); h * 60 < f; h++) { const x = Math.max(d, h * 60), y = Math.min(f, h * 60 + 60); if (y > x) out.push([h, x - h * 60, y - x]); }
  if (!out.length) return [];
  let i = out.findIndex(s => s[2] === 60); if (i < 0) i = out.reduce((m, s, n) => s[2] > out[m][2] ? n : m, 0);
  const lignes = o.textes || [b.l, bornes(b)].filter(Boolean), t = {};
  if (lignes.length > 1 && out[i + 1]?.[2] === 60) { t[i] = lignes[0]; t[i + 1] = lignes[1]; } else t[i] = lignes.join(", ");
  // coins arrondis : ceux du bloc, y compris quand il commence ou finit au milieu d'une heure
  const der = out.length - 1, tard = out[0][1] > 0, tot = out[der][1] + out[der][2] < 60;
  const coins = n => (n === 0 ? " deb hg hd" : "") + (n === der ? " fin bg bd" : "") + (n === 1 && tard ? " hg" : "") + (n === der - 1 && tot ? " bd" : "");
  return out.map(([h, x, w], n) => el(b.id && !n ? "button" : "div", {
    className: "seg " + (c || "") + coins(n) + (t[n] ? " texte" : ""), textContent: t[n] || "",
    ...(b.id && !n ? { type: "button", "aria-label": bornes(b) + ", " + duree(b.f - b.d) + (b.l ? ", " + b.l : "") + ". Modifier", onclick: e => { if (!e.detail) ouvrirBloc(b); } } : { "aria-hidden": "true" }),
    style: { left: x / .6 + "%", width: w / .6 + "%", top: `calc(var(--rh)*${h - a})`, "--c": `var(--g${encre(b.l)})`, "--x": x / 15, "--i": n },
  }));
}

function dessinerCases() {
  const k = ui.jour, [a, z] = fenetre(k), cases = $("cases"), vide = !blocs(k).length && !abs(k) && !ui.trace && ui.debut == null;
  const n = z - a, rh = Math.min(46, Math.max(22, Math.floor(($("defile").clientHeight - 1) / n)));
  $("cadre").style.setProperty("--rh", rh + "px"); cases.style.height = rh * n + 1 + "px"; cases.style.setProperty("--q", cases.clientWidth / 4 + "px");
  $("heures").replaceChildren(...Array.from({ length: n }, (_, i) => el("div", { textContent: (a + i) % 24 + "h", className: a + i >= 24 ? "demain" : "" })));
  const segs = [];
  if (vide && !ferie(k) && date(k).getDay() % 6) etat.profil.type.forEach(([d, f]) => libres(k, d, f).forEach(([x, y]) => segs.push(...segments({ d: x, f: y }, a, z, "type", { textes: [bornes({ d: x, f: y })] }))));
  occupe(k).filter(o => o.quand).forEach(o => segs.push(...segments(o, a, z, "pris", { textes: [o.quand] })));
  blocs(k).filter(b => b.id !== ui.trace?.id).forEach(b => segs.push(...segments(b, a, z, ui.neuf.has(b.id) ? "neuf" : "")));
  if (ui.trace) segs.push(...segments(ui.trace, a, z, "brouillon"));
  else if (ui.debut != null) segs.push(...segments({ d: ui.debut, f: ui.debut + 15 }, a, z, "brouillon", { textes: [""] }));
  cases.replaceChildren(...segs); ui.neuf.clear();
  const t = ui.trace;
  $("jourTotal").textContent = t ? heure(t.d) + " à " + heure(t.f) + ", " + duree(t.f - t.d) : duree(totalJour(k));
}

function derniereJournee(k) { for (let i = 1; i <= 7; i++) { const j = plusJours(k, -i); if (blocs(j).length) return j; } return null; }
const memesHeures = (b, t) => b.length === t.length && b.every((x, i) => x.d === t[i][0] && x.f === t[i][1]) && b.every(x => !x.l && !x.n);
function remplir(liste, texte) {
  const k = ui.jour, neufs = liste.flatMap(b => libres(k, b.d, b.f).map(([d, f]) => ({ id: idNeuf(), d, f, l: b.l || "", n: b.n || "" })));
  neufs.forEach(b => ui.neuf.add(b.id)); ui.sel = null; ui.debut = null;
  changer(() => mettre(k, [...blocs(k), ...neufs]), texte);
}
function actions() {
  const k = ui.jour, z = $("actions"), b = blocs(k), sel = b.find(x => x.id === ui.sel);
  if (ui.debut != null) return z.replaceChildren(el("span", { className: "consigne", textContent: "Début à " + heure(ui.debut) + ". Touche le dernier quart d'heure." }), bouton("Annuler", "lien", () => { ui.debut = null; afficher(); }));
  if (sel) {
    // on vient de remplir : à qui sont ces heures ?
    const l = lieuxRecents().slice(0, 6), rang = el("div", { className: "defilePuces" }, ...l.map(x => puce(x, sel.l === x, () => { ui.sel = null; changer(() => mettre(k, b.map(y => y.id === sel.id ? { ...y, l: x } : y))); }, encre(x))), bouton("Autre…", "puce", () => ouvrirBloc(sel)));
    return z.replaceChildren(l.length ? rang : bouton("Ajouter un client ou une note", "trait", () => ouvrirBloc(sel)), el("button", { type: "button", className: "rond", textContent: "×", "aria-label": "Sans client", onclick: () => { ui.sel = null; afficher(); } }));
  }
  const out = [], abse = bouton("Absent", "trait", ouvrirAbs), main = bouton("Saisir les heures", "trait", () => ouvrirBloc(null));
  if (!b.length && !abs(k)) {
    const t = etat.profil.type, j = derniereJournee(k);
    if (t.length) out.push(bouton("Journée habituelle", "plein", () => remplir(t.map(([d, f]) => ({ d, f })), "Journée remplie")));
    if (j && !memesHeures(blocs(j), t)) out.push(bouton("Comme " + (j === plusJours(k, -1) ? "la veille" : fmt(j, { weekday: "long" })), "trait", () => remplir(blocs(j), "Journée recopiée")));
    if (out.length < 2) out.push(main);
  } else out.push(main);
  if (!abs(k)) out.push(abse);
  z.replaceChildren(...out);
}

function lieuxRecents() {
  const vus = new Set();
  for (const k of Object.keys(etat.jours).sort().reverse()) { for (const b of blocs(k).slice().reverse()) if (b.l) vus.add(b.l); if (vus.size >= 12) break; }
  return [...vus];
}
const puce = (t, actif, f, e) => el("button", { type: "button", className: "puce", textContent: t, "aria-pressed": String(!!actif), onclick: f, style: e == null ? {} : { "--c": `var(--e${e})`, "--d": `var(--g${e})` } });

function afficherJour() {
  const k = ui.jour, a = abs(k), f = ferie(k), z = $("absence");
  $("jourNom").textContent = maj(jourLong(k));
  z.hidden = !a && !f; z.className = a ? "" : "info";
  z.replaceChildren(el("span", { textContent: a ? texteAbs(a) : "Jour férié : " + f }), ...(a ? [bouton("Modifier", "lien", ouvrirAbs)] : []));
  // rappel : la semaine passée a des heures mais n'est pas partie
  const p = plusJours(lundi(aujourdhui()), -7), r = $("rappel");
  r.hidden = !(k === aujourdhui() && totalSemaine(p) && !etat.envois[p]);
  if (!r.hidden) r.replaceChildren(el("span", { textContent: "La semaine " + numSemaine(p) + " n'est pas encore envoyée." }), bouton("Voir", "lien", () => { ui.jour = p; ui.ecran = "semaine"; afficher(); }));
  $("plusTot").disabled = fenetre(k)[0] <= 0; $("plusTard").disabled = fenetre(k)[1] >= 36;
  $("plusTot").style.visibility = $("plusTot").disabled ? "hidden" : ""; $("plusTard").style.visibility = $("plusTard").disabled ? "hidden" : "";
  actions(); dessinerCases();
}

/* Remplir au doigt : glisser, ou toucher la première puis la dernière case. Partir du bord d'une plage déjà remplie la rallonge ou la raccourcit. */
let doigt = null;
function caseSous(e) {
  const r = $("cases").getBoundingClientRect(), [a, z] = fenetre(ui.jour), rh = (r.height - 1) / (z - a);
  const h = Math.min(z - a - 1, Math.max(0, Math.floor((e.clientY - r.top) / rh))), q = Math.min(3, Math.max(0, Math.floor((e.clientX - r.left) / r.width * 4)));
  return (a + h) * 60 + q * 15;
}
// De la case « ancre » à la case « c », sans jamais passer sur des heures déjà prises
function etendue(ancre, c, sauf) {
  let d = ancre, f = ancre + 15;
  const pris = occupe(ui.jour, sauf), libre = m => !pris.some(o => m >= o.d && m < o.f);
  while (f <= c && libre(f) && f - d < DUREE_MAX) f += 15;
  while (d > c && d - 15 >= 0 && libre(d - 15) && f - d < DUREE_MAX) d -= 15;
  return { d, f };
}
$("cases").addEventListener("pointerdown", e => {
  if (doigt || e.button) return;
  const c = caseSous(e), b = blocs(ui.jour).find(x => c >= x.d && c < x.f), pris = !b && occupe(ui.jour).find(o => c >= o.d && c < o.f);
  if (pris) return message("Ces heures sont déjà comptées " + (pris.quand.includes("veille") ? "la veille." : "le lendemain."));
  const nuit = blocs(ui.jour).some(x => x.f >= JOUR); // la nuit a commencé avant minuit : on peut la continuer après une pause
  if (!b && c >= JOUR && ui.debut == null && !nuit) return message("Ces heures sont celles du lendemain : commence avant minuit, ou change de jour.");
  doigt = { id: e.pointerId, c, b, ancre: !b ? c : c === b.d && b.f - b.d > 15 ? b.f - 15 : c === b.f - 15 ? b.d : null, bouge: false };
  $("cases").setPointerCapture(e.pointerId);
});
$("cases").addEventListener("pointermove", e => {
  if (!doigt || e.pointerId !== doigt.id) return;
  const c = caseSous(e);
  if (c === doigt.c && !doigt.bouge || doigt.ancre == null) return;
  doigt.bouge = true; ui.debut = null; ui.sel = null;
  const t = etendue(doigt.ancre, c, doigt.b?.id);
  if ((ui.trace && t.d === ui.trace.d && t.f === ui.trace.f)) return;
  ui.trace = { ...(doigt.b || { l: "", n: "" }), ...t }; dessinerCases();
});
$("cases").addEventListener("pointerup", e => {
  if (!doigt || e.pointerId !== doigt.id) return;
  const { c, b, bouge } = doigt, t = ui.trace; doigt = null; ui.trace = null;
  if (bouge && t) return poser(t, b);
  if (bouge) return afficher();
  if (b) { ui.debut = null; return ouvrirBloc(b); }
  if (ui.debut == null) { ui.debut = c; ui.sel = null; return afficher(); }
  const a = ui.debut; ui.debut = null; poser({ ...etendue(a, c), l: "", n: "" });
});
$("cases").addEventListener("pointercancel", () => { doigt = null; ui.trace = null; afficher(); });
$("cases").addEventListener("contextmenu", e => e.preventDefault());
function poser(t, ancien) {
  const n = { id: ancien?.id || idNeuf(), d: t.d, f: t.f, l: t.l, n: t.n };
  ui.sel = n.id; changer(() => mettre(ui.jour, [...blocs(ui.jour).filter(b => b.id !== n.id), n]), ancien ? "Heures changées" : null);
}

/* ---------- écran « Ma semaine » ---------- */
function donneesFeuille(k) {
  const js = semaine(k), tous = js.flatMap(blocs), tot = somme(tous), p = prevu(k), type = etat.profil.type, nbAbs = js.filter(j => abs(j)).length;
  const a = tous.length ? Math.min(...tous.map(b => b.d)) : 480, z = tous.length ? Math.max(...tous.map(b => b.f)) : 1080;
  // où dessiner l'absence sur la page du jour : la journée habituelle, ou sa première / deuxième partie, là où rien n'est saisi
  const absPlages = j => { const q = abs(j)?.q, t = q === "jour" ? type : q && type.length > 1 ? [type[q === "matin" ? 0 : 1]] : []; return t.flatMap(([d, f]) => libres(j, d, f)).filter(([d, f]) => d >= Math.min(7, Math.floor(a / 60)) * 60 && f <= Math.max(19, Math.ceil(z / 60)) * 60); };
  return {
    nom: etat.profil.nom, entreprise: etat.profil.entreprise, semaine: "Semaine " + numSemaine(k), dates: "du " + datesSemaine(k, true), pdf: etat.profil.pdf, edite: fmt(aujourdhui(), { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er "),
    de: Math.min(7, Math.floor(a / 60)), a: Math.max(19, Math.ceil(z / 60)),
    detail: [["Total de la semaine", duree(tot)], ...(p ? [["Heures prévues", duree(p)], ["Heures sup", tot > p ? duree(tot - p) : "0h"]] : []), ["Absences", String(nbAbs)]],
    jours: js.map(j => {
      const b = blocs(j), t = somme(b), pause = b.length ? b.at(-1).f - b[0].d - t : 0;
      return { nom: maj(fmt(j, { weekday: "long" })), date: fmt(j, { day: "numeric", month: "long" }).replace(/^1 /, "1er "), an: j.slice(0, 4), total: t ? duree(t) : "", pause: pause ? duree(pause) : "", info: ferie(j) && "Jour férié : " + ferie(j), absence: abs(j) && texteAbs(abs(j)), absApres: abs(j)?.q === "am", absPlages: absPlages(j),
        blocs: b.map(x => ({ d: x.d, f: x.f, quand: bornes(x), duree: duree(x.f - x.d), lieu: x.l, note: x.n })) };
    }),
  };
}
const remplirHebdo = (s, v) => { const o = [el("option", { value: 0, textContent: "Pas d'objectif" })]; for (let m = 60; m <= 6000; m += 15) if (m % 30 === 0 || m === v) o.push(el("option", { value: m, textContent: duree(m) })); s.replaceChildren(...o); s.value = v; };
function afficherSemaine() {
  const k = ui.jour, l = lundi(k), t = totalSemaine(k), p = prevu(k), env = etat.envois[l];
  $("bilanTotal").textContent = duree(t);
  $("bilanDetail").replaceChildren(p ? t > p ? el("span", { className: "sup", textContent: "dont " + duree(t - p) + " sup" }) : t === p ? "pile les heures prévues" : "sur " + duree(p) : "");
  $("mois").replaceChildren(...[...new Set(semaine(k).map(j => j.slice(0, 7)))].map(m => { const r = recapMois(m); return el("p", {}, maj(fmt(m + "-01", { month: "long" })), el("span", { textContent: r.texte }), el("b", { textContent: duree(r.total) })); }));
  for (const b of $("choixPdf").children) b.setAttribute("aria-pressed", String(b.dataset.v === etat.profil.pdf));
  remplirHebdo($("prevu"), p);
  const e = $("etatEnvoi"), jour = env && fmt(env.le, { day: "numeric", month: "long" }), change = env && env.sig !== empreinte(k);
  e.replaceChildren(el("span", { textContent: !env ? (t ? "Pas encore envoyée" : "Rien de saisi cette semaine") : change ? "Modifiée depuis l'envoi du " + jour + " : à renvoyer" : "Envoyée ou enregistrée le " + jour }),
    ...(!env && t ? [bouton("Déjà envoyée", "lien", () => changer(() => { etat.envois[l] = { le: aujourdhui(), sig: empreinte(k) }; }, "Semaine marquée comme envoyée"))] : []));
  $("pages").replaceChildren(...Feuille.apercu(donneesFeuille(k)).map(s => el("button", { type: "button", "aria-label": "Agrandir la feuille", onclick: () => { $("grand").replaceChildren(...Feuille.apercu(donneesFeuille(ui.jour))); $("dPage").showModal(); } }, s)));
}
for (const b of $("choixPdf").children) b.onclick = () => changer(() => { etat.profil.pdf = b.dataset.v; });
$("prevu").onchange = e => changer(() => { const v = +e.target.value, l = lundi(ui.jour); if (v === etat.profil.hebdo) delete etat.prevu[l]; else etat.prevu[l] = v; });

const sansAccent = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
function telecharger(f) {
  const u = URL.createObjectURL(f), a = el("a", { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function sortir(partager) {
  const k = ui.jour, l = lundi(k);
  if (!semaine(k).some(j => etat.jours[j])) return message("Rien à envoyer : cette semaine est vide.");
  let f;
  try { f = new File([Feuille.pdf(donneesFeuille(k))], ["Heures", l.slice(0, 4), "semaine", numSemaine(k), sansAccent(etat.profil.nom), { semaine: "recap", jours: "detail" }[etat.profil.pdf]].filter(Boolean).join("-") + ".pdf", { type: "application/pdf" }); }
  catch (e) { console.error(e); return message("Le PDF n'a pas pu être fait. Ferme l'appli, rouvre-la et réessaie."); }
  const sig = empreinte(k), partage = partager && navigator.canShare?.({ files: [f] });
  if (partage) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; telecharger(f); } } else telecharger(f);
  changer(() => { etat.envois[l] = { le: aujourdhui(), sig }; });
  if (!partage) message(partager ? "PDF enregistré : joins-le à ton message." : "PDF enregistré sur le téléphone");
}
$("envoyer").onclick = () => sortir(true);
$("enregistrer").onclick = () => sortir(false);

/* ---------- formulaires ---------- */
const optHeure = m => el("option", { value: m, textContent: heure(m) + (m >= JOUR ? " (lendemain)" : "") });
// Choix d'une heure : liste, avec − et + pour avancer d'un quart d'heure
function pas(id, titre, min, max, quand) {
  const s = el("select", { "aria-label": titre }); for (let m = min; m <= max; m += 15) s.append(optHeure(m));
  const va = n => { const v = +s.value + n; if (v >= min && v <= max) { s.value = v; quand(); } };
  s.onchange = quand;
  $(id).replaceChildren(el("b", { textContent: titre }), el("div", { className: "pas" }, el("button", { type: "button", textContent: "−", "aria-label": titre + " un quart d'heure plus tôt", onclick: () => va(-15) }), s, el("button", { type: "button", textContent: "+", "aria-label": titre + " un quart d'heure plus tard", onclick: () => va(15) })));
  return s;
}
let enCours = null;
const sDeb = pas("bDebut", "Début", 0, MAX - 15, () => titreBloc()), sFin = pas("bFin", "Fin", 15, MAX, () => titreBloc());
function titreBloc() { const m = +sFin.value - sDeb.value; $("dBlocTitre").textContent = m > 0 ? duree(m) : "Heures"; $("bErreur").hidden = true; }
function pucesBloc() { $("bPuces").replaceChildren(...lieuxRecents().slice(0, 6).map(l => puce(l, $("bLieu").value.trim() === l, () => { $("bLieu").value = $("bLieu").value.trim() === l ? "" : l; pucesBloc(); }, encre(l)))); }
$("bLieu").oninput = pucesBloc;
function ouvrirBloc(b) {
  if ($("dBloc").open) return;
  enCours = b; let d, f;
  if (b) ({ d, f } = b); else {
    // premier trou dans la journée habituelle, sinon une heure après la dernière plage
    const t = etat.profil.type.flatMap(([x, y]) => libres(ui.jour, x, y))[0], der = Math.max(480, ...blocs(ui.jour).map(x => x.f));
    [d, f] = t || (der < JOUR ? [der, der + 60] : [480, 540]);
  }
  sDeb.value = d; sFin.value = f; $("bLieu").value = b?.l || ""; $("bNote").value = b?.n || ""; $("bSuppr").hidden = !b;
  titreBloc(); pucesBloc(); $("dBloc").showModal();
}
$("dBloc").firstElementChild.onsubmit = e => {
  const d = +sDeb.value, f = +sFin.value, k = ui.jour, gene = occupe(k, enCours?.id).find(o => d < o.f && f > o.d);
  const err = f <= d ? "La fin doit être après le début. Pour une nuit, choisis une heure « lendemain »." : f - d > DUREE_MAX ? "Plus de 16h d'affilée : vérifie le début et la fin."
    : gene ? (gene.quand ? "Une partie de ces heures est déjà comptée " + (gene.quand.includes("veille") ? "la veille" : "le lendemain") + "." : "Ça chevauche les heures de " + bornes(gene) + ".") : "";
  if (err) { e.preventDefault(); $("bErreur").textContent = err; $("bErreur").hidden = false; return; }
  const n = { id: enCours?.id || idNeuf(), d, f, l: txt($("bLieu").value, 80), n: txt($("bNote").value, 200) }; ui.sel = null; ui.debut = null;
  changer(() => mettre(k, [...blocs(k).filter(b => b.id !== n.id), n]));
};
$("bSuppr").onclick = () => { const b = enCours; $("dBloc").close(); ui.sel = null; changer(() => mettre(ui.jour, blocs(ui.jour).filter(x => x.id !== b.id)), bornes(b) + " supprimé"); };

const MOTIFS = ["Congé", "RTT", "Récup", "Repos", "Maladie", "Formation"];
function pucesAbs() { $("absMotifs").replaceChildren(...MOTIFS.map(m => puce(m, $("absMotif").value.trim() === m, () => { $("absMotif").value = m; $("absErreur").hidden = true; pucesAbs(); }))); }
$("absMotif").oninput = pucesAbs;
function ouvrirAbs() {
  const a = abs(ui.jour); $("absMotif").value = a?.m || ""; $("absRetirer").hidden = !a; $("absErreur").hidden = true;
  $("absQuand").querySelectorAll("input").forEach(i => i.checked = a ? i.value === a.q : i.value === (blocs(ui.jour).length ? "am" : "jour"));
  pucesAbs(); $("dAbs").showModal();
}
$("dAbs").firstElementChild.onsubmit = e => {
  const m = txt($("absMotif").value, 40), q = $("absQuand").querySelector("input:checked")?.value || "", k = ui.jour;
  if (!m) { e.preventDefault(); $("absErreur").textContent = "Choisis un motif."; $("absErreur").hidden = false; return; }
  const efface = q === "jour" && blocs(k).length; ui.sel = null; ui.debut = null;
  changer(() => mettre(k, efface ? [] : blocs(k), { m, q }), efface ? "Les heures du jour ont été retirées" : null);
};
$("absRetirer").onclick = () => { $("dAbs").close(); changer(() => mettre(ui.jour, blocs(ui.jour), null), "Absence retirée"); };

// Journée habituelle : une ou deux plages. Une heure « avant » la précédente veut dire le lendemain (travail de nuit).
function champsType(id, t) {
  const v = t.length ? t : [[480, 720], [780, 1020]], z = $(id), sel = (m, l) => { const s = el("select", { "aria-label": l }); for (let x = 0; x < JOUR; x += 15) s.append(el("option", { value: x, textContent: heure(x) })); s.value = m % JOUR; return s; };
  const s = [sel(v[0][0], "Début"), sel(v[0][1], "Fin"), sel(v[1]?.[0] ?? 780, "Reprise"), sel(v[1]?.[1] ?? 1020, "Fin après la pause")], c = el("input", { type: "checkbox", checked: v.length > 1 });
  const l2 = el("div", { className: "type", hidden: !c.checked }, "puis de", s[2], "à", s[3]);
  c.onchange = () => { l2.hidden = !c.checked; if (!l2.hidden && +s[1].value === 1020) { s[1].value = 720; } };
  z.replaceChildren(z.querySelector("legend"), el("div", { className: "type" }, "De", s[0], "à", s[1]), el("label", { className: "coche" }, c, "Avec une pause"), l2);
  z.lire = () => {
    const h = s.slice(0, c.checked ? 4 : 2).map(x => +x.value);
    for (let i = 1; i < h.length; i++) while (h[i] < h[i - 1]) h[i] += JOUR;
    if (h.some((x, i) => i && x === h[i - 1]) || h.at(-1) - h[0] > DUREE_MAX || h.at(-1) > MAX) return null;
    return c.checked ? [[h[0], h[1]], [h[2], h[3]]] : [[h[0], h[1]]];
  };
}
const ERR_TYPE = "Vérifie les heures de ta journée habituelle : elles doivent se suivre.";
$("ouvrirReglages").onclick = () => {
  const p = etat.profil; $("rNom").value = p.nom; $("rEntreprise").value = p.entreprise; champsType("rType", p.type); remplirHebdo($("rHebdo"), p.hebdo); $("rErreur").hidden = true; $("dReg").showModal();
};
$("dReg").firstElementChild.onsubmit = e => {
  const type = $("rType").lire(), nom = txt($("rNom").value, 60);
  if (!type || !nom) { e.preventDefault(); $("rErreur").textContent = nom ? ERR_TYPE : "Indique ton nom : il est imprimé sur la feuille."; $("rErreur").hidden = false; return; }
  changer(() => { etat.profil = { ...etat.profil, nom, entreprise: txt($("rEntreprise").value, 60), type, hebdo: +$("rHebdo").value }; }); message("Réglages enregistrés");
};
document.querySelectorAll("[data-ferme]").forEach(b => b.onclick = () => b.closest("dialog").close());
document.querySelectorAll("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close(); })); // toucher le fond = annuler

/* ---------- sauvegarde dans un fichier ---------- */
$("sauver").onclick = async () => {
  const f = new File([JSON.stringify({ app: "quart-d-heure", version: 2, date: new Date().toISOString(), etat })], "quart-d-heure-" + aujourdhui() + ".json", { type: "application/json" });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  telecharger(f); $("dReg").close(); message("Sauvegarde enregistrée dans tes fichiers");
};
$("reprendre").onclick = $("aReprendre").onclick = () => $("fichier").click();
$("fichier").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let n = null;
  try { const o = JSON.parse(await f.text()); n = o?.etat ? nettoyer(o.etat) : depuisV1(o?.docs || o); } catch { /* fichier illisible */ }
  if (!n || (!n.profil && !Object.keys(n.jours).length)) return message("Ce fichier n'est pas une sauvegarde de Quart d'heure.");
  const nb = Object.keys(n.jours).length; $("dReg").close();
  // les jours du fichier remplacent les mêmes jours ici ; les autres jours déjà saisis sont gardés
  changer(() => { etat = nettoyer({ profil: n.profil || etat.profil, jours: { ...etat.jours, ...n.jours }, prevu: { ...etat.prevu, ...n.prevu }, envois: { ...etat.envois, ...n.envois }, encres: [...n.encres, ...etat.encres] }); }, nb + (nb > 1 ? " jours repris" : " jour repris"));
};

/* ---------- navigation et affichage ---------- */
function aller(k) { ui.jour = k; ui.sel = ui.debut = ui.trace = null; ui.tot = ui.tard = 0; afficher(); }
$("semMoins").onclick = () => aller(plusJours(ui.jour, -7));
$("semPlus").onclick = () => aller(plusJours(ui.jour, 7));
$("retourAuj").onclick = () => aller(aujourdhui());
$("plusTot").onclick = () => { ui.tot += 2; afficher(); $("defile").scrollTop = 0; };
$("plusTard").onclick = () => { ui.tard += 2; afficher(); $("defile").scrollTop = 1e4; };
$("ongletJour").onclick = () => { ui.ecran = "jour"; afficher(); };
$("ongletSemaine").onclick = () => { ui.ecran = "semaine"; ui.sel = ui.debut = null; afficher(); };

function afficher() {
  const pret = !!etat.profil; $("appli").hidden = !pret; $("accueil").hidden = pret;
  if (!pret) return;
  const k = ui.jour, auj = aujourdhui(), jour = ui.ecran === "jour";
  $("semNum").textContent = "Semaine " + numSemaine(k); $("semDates").textContent = datesSemaine(k);
  $("retourAuj").hidden = lundi(k) === lundi(auj);
  $("jours").replaceChildren(...semaine(k).map(j => {
    const t = totalJour(j), a = abs(j);
    return el("button", { type: "button", className: (j === auj ? "auj " : "") + (a && !t ? "abs" : ""), "aria-label": jourLong(j) + ", " + (t ? duree(t) : a ? a.m : "rien de saisi"), ...(jour && j === k ? { "aria-current": "date" } : {}), onclick: () => { ui.ecran = "jour"; aller(j); } },
      fmt(j, { weekday: "short" }).replace(".", ""), el("b", { textContent: date(j).getDate() }), el("i", { style: { "--h": Math.min(100, t / 6) + "%" } }));
  }));
  $("vueJour").hidden = !jour; $("vueSemaine").hidden = jour;
  for (const [id, a] of [["ongletJour", jour], ["ongletSemaine", !jour]]) a ? $(id).setAttribute("aria-current", "page") : $(id).removeAttribute("aria-current");
  jour ? afficherJour() : afficherSemaine();
}

/* ---------- première ouverture ---------- */
const installee = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (iphone && !installee) { $("iphoneDabord").hidden = false; $("formAccueil").hidden = true; }
$("continuerIci").onclick = () => { $("iphoneDabord").hidden = true; $("formAccueil").hidden = false; };
champsType("aType", []);
// L'affiche de l'accueil : la journée habituelle, case par case, à jour dès qu'on change une heure
function dessinerAffiche() {
  const t = $("aType").lire(); if (!t) return;
  let a = Math.max(0, Math.floor(t[0][0] / 60) - 1), z = Math.ceil(t.at(-1)[1] / 60) + 1, i = 0; z = Math.max(z, a + 11);
  const c = []; for (let h = a; h < z; h++) { c.push(el("span", { textContent: (h - a) % 2 ? "" : h % 24 + "h" })); for (let q = 0; q < 4; q++) { const m = h * 60 + q * 15, p = t.some(([d, f]) => m >= d && m < f); c.push(el("i", p ? { className: "plein0", style: { "--i": i++, "--x": q } } : {})); } }
  $("aGrille").replaceChildren(...c);
}
dessinerAffiche(); $("aType").addEventListener("change", () => { $("aGrille").classList.add("pose"); dessinerAffiche(); });
$("formAccueil").onsubmit = e => {
  e.preventDefault(); const type = $("aType").lire(), nom = txt($("aNom").value, 60);
  if (!nom || !type) return message(nom ? ERR_TYPE : "Indique ton nom : il est imprimé sur la feuille.");
  changer(() => { etat.profil = { nom, entreprise: "", type, hebdo: 0, pdf: "tout" }; }); scrollTo(0, 0); navigator.storage?.persist?.().catch(() => {});
};

if (etat.profil && !lire(CLE)) garder(); // heures de la première version reprises ; l'original n'est pas effacé
new ResizeObserver(() => { if (etat.profil && ui.ecran === "jour" && !doigt) dessinerCases(); }).observe($("defile"));
document.addEventListener("visibilitychange", () => { // rouverte un autre jour : on revient à aujourd'hui
  if (!document.hidden && ui.vu !== aujourdhui()) { ui.vu = aujourdhui(); if (!document.querySelector("dialog[open]")) { ui.ecran = "jour"; aller(ui.vu); } }
});
addEventListener("storage", e => { if (e.key === CLE && lire(CLE)) { etat = nettoyer(lire(CLE)); ui.sel = null; afficher(); } }); // ouverte deux fois : on reste d'accord
if ("serviceWorker" in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
afficher();
