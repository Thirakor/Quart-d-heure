/* Quart d'heure. Une journée = un tableau : une ligne par plage d'heures ; le blanc entre deux lignes, c'est la pause.
   Les heures sont en minutes depuis minuit. Une fin après minuit dépasse 1440 et reste comptée sur le jour où l'on a commencé. */
"use strict";
const $ = id => document.getElementById(id);
const CLE = "quart-d-heure-v2", CLE_V1 = "quart-d-heure-v1";
const JOUR = 1440, MAX = 2160; // une journée peut déborder jusqu'au lendemain midi
const DUREE_MAX = 960; // 16 h d'affilée : au-delà, c'est une erreur de saisie
// Tout ce qui bouge est dans animations.js. S'il n'a pas pu se charger, l'appli marche pareil, sans mouvement.
const anim = typeof Anim === "object" ? Anim : { releve: () => () => {}, journee: () => () => {}, accueil() {}, monter() {}, noter() {}, chiffres() {}, secouer() {}, fait() {},
  fermer: d => d.close(), erreur: p => { p.hidden = false; }, montrer: m => { m.hidden = false; m.classList.add("is-open"); }, cacher: m => { m.hidden = true; } };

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
const proteger = () => { navigator.storage?.persist?.().catch(() => {}); }; // demande au téléphone de ne pas effacer les heures pour faire de la place
let etat = lire(CLE) ? nettoyer(lire(CLE)) : lire(CLE_V1) ? depuisV1(lire(CLE_V1)) : VIDE();
function garder() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); return true; }
  catch { message("Pas enregistré : la mémoire du téléphone est pleine. Crée un fichier de sauvegarde dans les réglages."); return false; }
}
// Toute modification passe par ici. « annulable » : le texte du message qui propose de revenir en arrière.
// « Annuler » remet tout comme avant cette modification-là : dès qu'il y en a une autre, il s'en va (sinon, il l'effacerait aussi).
function changer(f, annulable) {
  const avant = JSON.stringify(etat); f(); finAnnuler();
  const ok = garder(); if (ok && annulable) message(annulable, () => { etat = JSON.parse(avant); garder(); afficher(); });
  afficher(); return ok; // faux : mémoire pleine, le message le dit déjà, ne pas le recouvrir
}
function finAnnuler() { const m = $("message"); if (!m.lastElementChild.hidden) anim.cacher(m); }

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
const encre = l => l ? Math.max(0, etat.encres.indexOf(l)) % 6 + 1 : 0; // sans client : turquoise, réservé ; puis six couleurs de client, qui reviennent au septième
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
  m.firstElementChild.textContent = t; b.hidden = !annuler; b.onclick = () => { anim.cacher(m); annuler(); };
  anim.montrer(m); clearTimeout(finMessage); finMessage = setTimeout(() => anim.cacher(m), annuler || t.length > 60 ? 6500 : 3000);
}
const bouton = (t, c, f) => el("button", { type: "button", className: c, textContent: t, onclick: f });

/* ---------- écran « Ma journée » ---------- */
const ui = { jour: aujourdhui(), vu: aujourdhui(), ecran: "jour", neuf: null };

// La frise : la journée d'un coup d'œil. De 7h à 19h au moins ; un jour qui ne contient qu'une nuit commence à son début.
function frise(z, b) {
  z.hidden = !b.length; if (z.hidden) return;
  const d = b[0].d, f = b.at(-1).f, a = Math.floor((d >= 720 && f > JOUR ? d : Math.min(420, d)) / 60), h = Math.max(19, Math.ceil(f / 60)) - a, pas = h > 14 ? 3 : 2;
  z.replaceChildren(el("div", { className: "piste" }, ...b.map((x, i) => el("i", { "data-cle": x.id || i, style: { left: (x.d / 60 - a) / h * 100 + "%", width: (x.f - x.d) / .6 / h + "%", "--c": `var(--g${encre(x.l)})` } }))),
    el("div", { className: "echelle" }, ...Array.from({ length: Math.floor(h / pas) + 1 }, (_, i) => el("span", { textContent: (a + i * pas) % 24 + "h", style: { left: i * pas / h * 100 + "%", transform: i ? `translateX(${i * pas === h ? -100 : -50}%)` : "none" } }))));
}
// Les lignes du tableau. « ouvrir » : ce que fait un appui sur une ligne (rien sur l'accueil).
// Chacune est dans une enveloppe (rang) qui peut s'ouvrir et se replier ; sa clé dit laquelle c'est.
const rang = (cle, ligne) => el("div", { className: "t-row", "data-cle": cle, "data-state": "open" }, el("div", { className: "t-row-clip" }, ligne));
function lignes(b, ouvrir) {
  return b.flatMap((x, i) => {
    const pause = i ? x.d - b[i - 1].f : 0, cle = x.id || i;
    return [...(pause ? [rang("pause " + cle, el("div", { className: "ligne blanc" }, el("span", { textContent: heure(b[i - 1].f) }), el("span", { textContent: heure(x.d) }), el("span", { textContent: "Pause" }), el("span", { textContent: duree(pause) })))] : []),
      rang(cle, el(ouvrir ? "button" : "div", { className: "ligne", style: { "--c": `var(--e${encre(x.l)})` }, ...(ouvrir && { type: "button", "aria-label": bornes(x) + ", " + duree(x.f - x.d) + (x.l ? ", " + x.l : "") + (x.n ? ", " + x.n : "") + ". Modifier", onclick: () => ouvrir(x) }) },
        el("b", { textContent: heure(x.d) }), el("b", { textContent: heure(x.f) }), el("span", { className: "qui" }, x.l && el("b", { textContent: x.l }), x.n && el("small", { textContent: x.n })), el("b", { textContent: duree(x.f - x.d) })))];
  });
}
const entete = () => el("div", { className: "entete", "data-cle": "entete", "aria-hidden": "true" }, ...["Début", "Fin", "Client ou note", "Durée"].map(t => el("span", { textContent: t })));

function derniereJournee(k) { for (let i = 1; i <= 7; i++) { const j = plusJours(k, -i); if (blocs(j).length) return j; } return null; }
const memesHeures = (b, t) => b.length === t.length && b.every((x, i) => x.d === t[i][0] && x.f === t[i][1]) && b.every(x => !x.l && !x.n);
function remplir(liste, texte) {
  const k = ui.jour, neufs = liste.flatMap(b => libres(k, b.d, b.f).map(([d, f]) => ({ id: idNeuf(), d, f, l: b.l || "", n: b.n || "" })));
  changer(() => mettre(k, [...blocs(k), ...neufs]), texte);
}
// Jour vide : le remplir en une touche
function raccourcis(k) {
  const t = etat.profil.type.map(([d, f]) => ({ d, f })), j = derniereJournee(k), z = [], choix = (titre, b, f) => el("button", { type: "button", className: "choixJour", onclick: f }, el("b", { textContent: titre }), el("span", { textContent: b.map(bornes).join(", ") }));
  if (t.length) z.push(choix("Journée habituelle", t, () => remplir(t, "Journée remplie")));
  if (j && !memesHeures(blocs(j), etat.profil.type)) z.push(choix("Comme " + (j === plusJours(k, -1) ? "la veille" : fmt(j, { weekday: "long" })), blocs(j), () => remplir(blocs(j), "Journée recopiée")));
  return z;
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
  const b = blocs(k), nuit = blocs(plusJours(k, -1)).at(-1), T = $("tableau"); // la nuit de la veille déborde sur ce matin : on le dit
  $("jourTotal").textContent = duree(totalJour(k)); frise($("frise"), b);
  $("nuit").hidden = !(nuit?.f > JOUR); if (!$("nuit").hidden) $("nuit").textContent = "Jusqu'à " + heure(nuit.f) + ", c'est compté la veille.";
  T.hidden = !b.length; T.replaceChildren(entete(), ...lignes(b, ouvrirBloc));
  $("vide").hidden = !!b.length || !!a; $("vide").replaceChildren(el("p", { textContent: "Rien de saisi ce jour." }), ...raccourcis(k));
  $("absent").hidden = !!a;
  if (ui.neuf) { T.querySelectorAll("button")[b.findIndex(x => x.id === ui.neuf)]?.scrollIntoView({ block: "nearest" }); ui.neuf = null; }
}
$("ajouter").onclick = () => ouvrirBloc(null);
$("absent").onclick = () => ouvrirAbs();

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

const sansAccent = s => Feuille.lettres(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
function telecharger(f) {
  const u = URL.createObjectURL(f), a = el("a", { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function sortir(partager) {
  const k = ui.jour, l = lundi(k);
  if (!semaine(k).some(j => etat.jours[j])) return message("Rien à envoyer : cette semaine est vide.");
  let f;
  try { f = new File([Feuille.pdf(donneesFeuille(k))], ["Heures", plusJours(l, 3).slice(0, 4), "semaine", numSemaine(k), sansAccent(etat.profil.nom), { semaine: "recap", jours: "detail" }[etat.profil.pdf]].filter(Boolean).join("-") + ".pdf", { type: "application/pdf" }); }
  catch (e) { console.error(e); return message("Le PDF n'a pas pu être fait. Ferme l'appli, rouvre-la et réessaie."); }
  const sig = empreinte(k), peut = partager && navigator.canShare?.({ files: [f] }); let partage = peut;
  if (peut) {
    try { await navigator.share({ files: [f] }); } catch (e) {
      if (e.name === "AbortError") return;
      if (e.name === "InvalidStateError") return message("Le partage est déjà ouvert. S'il ne s'affiche pas, touche « Enregistrer »."); // double appui : rien n'est parti
      partage = false; // refusé par le téléphone : le PDF est enregistré, et on dit de le joindre
    }
  }
  if (!partage) telecharger(f);
  if (!changer(() => { etat.envois[l] = { le: aujourdhui(), sig }; })) return;
  anim.fait($(partager ? "envoyer" : "enregistrer"));
  if (!partage) message(partager ? "PDF enregistré : joins-le à ton message." : "PDF enregistré sur le téléphone");
}
$("envoyer").onclick = () => sortir(true);
$("enregistrer").onclick = () => sortir(false);

/* ---------- formulaires ---------- */
// Toucher le fond (ou le retour d'Android) ferme une fenêtre, sauf si on y a changé quelque chose : ce serait perdu sans prévenir.
const contenu = d => JSON.stringify([...d.querySelectorAll("form input, form select")].map(e => /radio|checkbox/.test(e.type) ? e.checked : e.value));
function ouvrirFenetre(d) { d.depart = contenu(d); d.showModal(); }
function quitter(d) {
  if (d.depart === undefined || contenu(d) === d.depart) return anim.fermer(d);
  const p = d.querySelector(".erreur"), ok = d.querySelector("form .plein");
  p.textContent = "Pas encore enregistré. Touche « " + ok.textContent + " » pour garder, ou « Annuler » pour abandonner.";
  anim.erreur(p, ok); ok.scrollIntoView({ block: "nearest" });
}
// Choix d'une heure : le menu du téléphone, de quart d'heure en quart d'heure
function menuHeure(id, titre, min, max, quand) {
  const s = el("select", { onchange: quand }), nuit = el("optgroup", { label: "Le lendemain" });
  for (let m = min; m <= max; m += 15) (m < JOUR ? s : nuit).append(el("option", { value: m, textContent: heure(m) }));
  s.append(nuit); $(id).replaceChildren(el("label", {}, titre + " ", el("span", { className: "opt", textContent: "le lendemain" }), s)); return s;
}
let enCours = null;
const sDeb = menuHeure("bDebut", "Début", 0, MAX - 15, () => { suivre(); titreBloc(); }), sFin = menuHeure("bFin", "Fin", 15, MAX, () => titreBloc());
// Début choisi après la fin : la fin suit, à la fin de la journée habituelle si possible, sinon une heure plus tard
function suivre() { const d = +sDeb.value, h = etat.profil.type.at(-1)?.[1]; if (+sFin.value <= d) sFin.value = h > d && h - d <= DUREE_MAX ? h : Math.min(MAX, d + 60); }
function titreBloc() { for (const s of [sDeb, sFin]) s.previousElementSibling.hidden = +s.value < JOUR; const m = +sFin.value - sDeb.value, t = $("dBlocTitre"), avant = anim.noter(t); t.textContent = m > 0 ? duree(m) : "Heures"; anim.chiffres(t, avant); $("bErreur").hidden = true; }
function pucesBloc() { $("bPuces").replaceChildren(...lieuxRecents().slice(0, 6).map(l => puce(l, $("bLieu").value.trim() === l, () => { $("bLieu").value = $("bLieu").value.trim() === l ? "" : l; pucesBloc(); }, encre(l)))); }
$("bLieu").oninput = pucesBloc;
function ouvrirBloc(b) {
  if ($("dBloc").open) return;
  enCours = b; let d, f;
  if (b) ({ d, f } = b); else {
    // premier vrai trou (1h ou plus) dans la journée habituelle, sinon une heure après la dernière plage
    const t = etat.profil.type.flatMap(([x, y]) => libres(ui.jour, x, y)).find(([x, y]) => y - x >= 60), der = Math.max(480, ...blocs(ui.jour).map(x => x.f));
    [d, f] = t || (der < JOUR ? [der, der + 60] : [480, 540]);
  }
  sDeb.value = d; sFin.value = f; $("bLieu").value = b?.l || ""; $("bNote").value = b?.n || ""; $("bSuppr").hidden = !b; $("bOk").textContent = b ? "Valider" : "Ajouter";
  titreBloc(); pucesBloc(); ouvrirFenetre($("dBloc"));
}
$("dBloc").firstElementChild.onsubmit = e => {
  e.preventDefault(); const d = +sDeb.value, f = +sFin.value, k = ui.jour, gene = occupe(k, enCours?.id).find(o => d < o.f && f > o.d);
  const err = f <= d ? "La fin doit être après le début. Pour une nuit, choisis une heure plus bas dans le menu, sous « Le lendemain »." : f - d > DUREE_MAX ? "Plus de 16h d'affilée : vérifie le début et la fin."
    : gene ? (gene.quand ? "Une partie de ces heures est déjà comptée " + (gene.quand.includes("veille") ? "la veille" : "le lendemain") + "." : "Ça chevauche les heures de " + bornes(gene) + ".") : "";
  if (err) { $("bErreur").textContent = err; return anim.erreur($("bErreur"), $("dBloc").querySelector(".bornes")); }
  const n = { id: enCours?.id || idNeuf(), d, f, l: txt($("bLieu").value, 80), n: txt($("bNote").value, 200) }; ui.neuf = n.id;
  anim.fermer($("dBloc")); changer(() => mettre(k, [...blocs(k).filter(b => b.id !== n.id), n]));
};
$("bSuppr").onclick = () => { const b = enCours; anim.fermer($("dBloc")); changer(() => mettre(ui.jour, blocs(ui.jour).filter(x => x.id !== b.id)), bornes(b) + " supprimé"); };

const MOTIFS = ["Congé", "RTT", "Récup", "Repos", "Maladie", "Formation"];
function pucesAbs() { $("absMotifs").replaceChildren(...MOTIFS.map(m => puce(m, $("absMotif").value.trim() === m, () => { $("absMotif").value = m; $("absErreur").hidden = true; pucesAbs(); }))); }
$("absMotif").oninput = pucesAbs;
function ouvrirAbs() {
  const a = abs(ui.jour); $("absMotif").value = a?.m || ""; $("absRetirer").hidden = !a; $("absErreur").hidden = true;
  $("absQuand").querySelectorAll("input").forEach(i => i.checked = a ? i.value === a.q : i.value === (blocs(ui.jour).length ? "am" : "jour"));
  pucesAbs(); ouvrirFenetre($("dAbs"));
}
$("dAbs").firstElementChild.onsubmit = e => {
  e.preventDefault(); const m = txt($("absMotif").value, 40), q = $("absQuand").querySelector("input:checked")?.value || "", k = ui.jour;
  if (!m) { $("absErreur").textContent = "Choisis un motif."; return anim.erreur($("absErreur"), $("absMotifs")); }
  const efface = q === "jour" && blocs(k).length; anim.fermer($("dAbs"));
  changer(() => mettre(k, efface ? [] : blocs(k), { m, q }), efface ? "Les heures du jour ont été retirées" : null);
};
$("absRetirer").onclick = () => { anim.fermer($("dAbs")); changer(() => mettre(ui.jour, blocs(ui.jour), null), "Absence retirée"); };

// Journée habituelle : du début à la fin, avec une pause au milieu si on veut (gardée en une ou deux plages).
// Une heure « avant » la précédente veut dire le lendemain (travail de nuit).
function champsType(id, t) {
  const v = t.length ? t : [[480, 720], [780, 1020]], z = $(id), sel = (m, l) => { const s = el("select", { "aria-label": l }); for (let x = 0; x < JOUR; x += 15) s.append(el("option", { value: x, textContent: heure(x) })); s.value = m % JOUR; return s; };
  const deb = sel(v[0][0], "Début de journée"), fin = sel(v.at(-1)[1], "Fin de journée"), pd = sel(v[1] ? v[0][1] : 720, "Début de la pause"), pf = sel(v[1]?.[0] ?? 780, "Fin de la pause"), c = el("input", { type: "checkbox", checked: v.length > 1 });
  const l2 = el("div", { className: "pli", "data-open": c.checked }, el("div", {}, el("div", { className: "type" }, "De", pd, "à", pf)));
  const apres = (m, ref) => m < ref ? m + JOUR : m, journee = () => { const d = +deb.value; return [d, apres(+fin.value, d)]; };
  z.lire = () => {
    const [d, f] = journee(), a = apres(+pd.value, d), b = apres(+pf.value, a);
    if (f === d || f - d > DUREE_MAX || f > MAX || c.checked && !(a > d && b > a && f > b)) return null;
    return c.checked ? [[d, a], [b, f]] : [[d, f]];
  };
  z.erreur = () => { const [d, f] = journee(); return f === d || f - d > DUREE_MAX ? "Vérifie le début et la fin de ta journée habituelle." : "La pause doit être pendant ta journée, entre " + heure(d) + " et " + heure(f) + "."; };
  c.onchange = () => {
    l2.dataset.open = c.checked; if (!c.checked || z.lire()) return;
    const [d, f] = journee(), m = quart((d + f) / 2); pd.value = m % JOUR; pf.value = (m + 30) % JOUR; // nuit, par exemple : la pause est proposée au milieu
  };
  z.replaceChildren(z.querySelector("legend"), el("div", { className: "type" }, "De", deb, "à", fin), el("label", { className: "coche" }, c, "Avec une pause"), l2);
}
$("ouvrirReglages").onclick = () => {
  const p = etat.profil; $("rNom").value = p.nom; $("rEntreprise").value = p.entreprise; champsType("rType", p.type); remplirHebdo($("rHebdo"), p.hebdo); $("rErreur").hidden = true; ouvrirFenetre($("dReg"));
};
$("dReg").firstElementChild.onsubmit = e => {
  e.preventDefault(); const type = $("rType").lire(), nom = txt($("rNom").value, 60);
  if (!type || !nom) { $("rErreur").textContent = nom ? $("rType").erreur() : "Indique ton nom : il est imprimé sur la feuille."; return anim.erreur($("rErreur"), $(nom ? "rType" : "rNom")); }
  const hebdo = +$("rHebdo").value; anim.fermer($("dReg"));
  if (changer(() => {
    // les semaines déjà envoyées gardent les heures prévues du jour de l'envoi : sinon leurs heures sup changeraient après coup
    if (hebdo !== etat.profil.hebdo) for (const l in etat.envois) etat.prevu[l] ??= etat.profil.hebdo;
    etat.profil = { ...etat.profil, nom, entreprise: txt($("rEntreprise").value, 60), type, hebdo };
  })) message("Réglages enregistrés");
};
document.querySelectorAll("[data-ferme]").forEach(b => b.onclick = () => anim.fermer(b.closest("dialog")));
document.querySelectorAll("dialog").forEach(d => {
  d.addEventListener("click", e => { if (e.target === d && e.clientY < d.getBoundingClientRect().top) quitter(d); }); // toucher le fond
  d.addEventListener("cancel", e => { e.preventDefault(); quitter(d); }); // touche Échap, ou retour sur Android
});

/* ---------- sauvegarde dans un fichier ---------- */
$("sauver").onclick = async () => {
  const f = new File([JSON.stringify({ app: "quart-d-heure", version: 2, date: new Date().toISOString(), etat })], "quart-d-heure-" + aujourdhui() + ".json", { type: "application/json" });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  telecharger(f); anim.fermer($("dReg")); message("Sauvegarde enregistrée dans tes fichiers");
};
$("reprendre").onclick = $("aReprendre").onclick = () => $("fichier").click();
$("fichier").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let n = null;
  try { const o = JSON.parse(await f.text()); n = o?.etat ? nettoyer(o.etat) : depuisV1(o?.docs || o); } catch { /* fichier illisible */ }
  if (!n || (!n.profil && !Object.keys(n.jours).length)) return message("Ce fichier n'est pas une sauvegarde de Quart d'heure.");
  const nb = Object.keys(n.jours).length; anim.fermer($("dReg"));
  // les jours du fichier remplacent les mêmes jours ici ; les autres jours déjà saisis sont gardés
  changer(() => { etat = nettoyer({ profil: n.profil || etat.profil, jours: { ...etat.jours, ...n.jours }, prevu: { ...etat.prevu, ...n.prevu }, envois: { ...etat.envois, ...n.envois }, encres: [...n.encres, ...etat.encres] }); }, nb + (nb > 1 ? " jours repris" : " jour repris")); proteger();
};

/* ---------- navigation et affichage ---------- */
function aller(k) { ui.jour = k; afficher(); $("defile").scrollTop = 0; }
$("semMoins").onclick = () => aller(plusJours(ui.jour, -7));
$("semPlus").onclick = () => aller(plusJours(ui.jour, 7));
$("retourAuj").onclick = () => aller(aujourdhui());
$("ongletJour").onclick = () => { ui.ecran = "jour"; afficher(); };
$("ongletSemaine").onclick = () => { ui.ecran = "semaine"; afficher(); };

function afficher() {
  const animer = anim.releve(); // note ce qui est à l'écran, pour animer ensuite ce qui a changé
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
  animer(k, ui.ecran);
}

/* ---------- première ouverture ---------- */
const installee = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (iphone && !installee) { $("iphoneDabord").hidden = false; $("formAccueil").hidden = true; }
$("continuerIci").onclick = () => { $("iphoneDabord").hidden = true; $("formAccueil").hidden = false; anim.monter($("formAccueil").children); };
champsType("aType", []);
// L'affiche de l'accueil : la journée habituelle comme elle sera dans l'appli, à jour dès qu'on change une heure
function dessinerAffiche() {
  const t = $("aType").lire(); if (!t) return;
  const b = t.map(([d, f]) => ({ d, f })), animer = anim.journee($("aFrise"), $("aTableau")); frise($("aFrise"), b); $("aTableau").replaceChildren(entete(), ...lignes(b)); animer();
}
dessinerAffiche(); $("aType").addEventListener("change", dessinerAffiche);
$("formAccueil").onsubmit = e => {
  e.preventDefault(); const type = $("aType").lire(), nom = txt($("aNom").value, 60);
  if (!nom || !type) { anim.secouer($(nom ? "aType" : "aNom")); return message(nom ? $("aType").erreur() : "Indique ton nom : il est imprimé sur la feuille."); }
  changer(() => { etat.profil = { nom, entreprise: "", type, hebdo: 0, pdf: "tout" }; }); scrollTo(0, 0); proteger();
};

if (etat.profil && !lire(CLE)) garder(); // heures de la première version reprises ; l'original n'est pas effacé
document.addEventListener("visibilitychange", () => { // rouverte un autre jour : on revient à aujourd'hui
  if (document.hidden || ui.vu === aujourdhui()) return;
  const d = document.querySelector("dialog[open]"); if (d && d.depart !== undefined && contenu(d) !== d.depart) return; // saisie commencée : on la laisse finir, sur son jour
  if (d) anim.fermer(d); // fenêtre oubliée ouverte la veille : les heures d'aujourd'hui iraient sur hier
  ui.vu = aujourdhui(); ui.ecran = "jour"; aller(ui.vu);
});
addEventListener("storage", e => { if (e.key === CLE && lire(CLE)) { etat = nettoyer(lire(CLE)); finAnnuler(); afficher(); } }); // ouverte deux fois : on reste d'accord
if ("serviceWorker" in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
afficher();
if (!etat.profil) anim.accueil();
addEventListener("touchstart", () => {}, { passive: true }); // iPhone : sans cela, les boutons ne réagissent pas sous le doigt
