/* Le mouvement du film « Quart d'heure ». Le découpage est dans SHOTS.md : les temps ci-dessous sont ceux de son tableau. */
const BASE = 20.6, LEN = 20.6;                       // BASE = durée écrite, LEN = durée jouée (avec data-duration)
const W = 1080, H = 1920, CX = W / 2, CY = H / 2;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

/* ---------- les chiffres du film : une seule semaine, tout en découle (minutes) ---------- */
const PREVU = 35 * 60, AVANT = 33 * 60, VE_AVANT = 4 * 60, DEBUT = 13 * 60, FIN0 = 16 * 60 + 30, FIN = 17 * 60 + 15;
const AJOUT = FIN - DEBUT, APRES = AVANT + AJOUT;    // 4h15, 37h15
const h = m => Math.floor(m / 60) + "h" + String(Math.round(m) % 60).padStart(2, "0"), hh = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

/* ---------- les temps ---------- */
const T = {
  mot: 0.40, quarts: [0.62, 1.00, 1.38, 1.76],                              // 1. la question
  balai: 2.20, crans: [2.98, 3.17, 3.36],                                   // 2. l'aiguille balaie, la roue tourne
  large1: 3.80, champ: 5.65, puce: 6.58, sauve: 7.28,                       // 3. la saisie
  ligne: 7.48, large2: 8.28, zoom: 9.80, sup: 10.57,                        // 4. le total
  plonge: 11.85, envoi: 13.05, pret: 13.93, lundi: 14.90, reponse: 15.30,   // 5. la feuille
  plie: 16.95, fin: 17.35,                                                  // 6. le logo
};

/* ---------- géométrie : le décor en pixels, l'appli en points (362 de large), la feuille en millimètres ---------- */
const F = 776 / 362, AX = 152, AY = 549.18, MM = 760 / 210, FX = 160, FY = -625;
const A = (x, y) => [AX + F * x, AY + F * y];        // un point de l'appli dans le décor
const P = (x, y) => [FX + MM * x, FY + MM * y];      // un point de la feuille dans le décor
const aim = (fx, fy, s, sx = CX, sy = CY) => ({ scale: s, x: sx - CX - s * (fx - CX), y: sy - CY - s * (fy - CY) });
const toScreen = ([fx, fy], c) => [CX + c.x + c.scale * (fx - CX), CY + c.y + c.scale * (fy - CY)];
const toSet = ([sx, sy], c) => [CX + (sx - CX - c.x) / c.scale, CY + (sy - CY - c.y) / c.scale];
const AXE = 120;                                     // l'axe gauche de tous les titres : hors des boutons de TikTok, Reels et Shorts
const C = {
  roue: aim(...A(271.3, 246), 2.9), large: aim(540, 420, 1.15, 540, 575), client: aim(...A(181, 346), 1.4),
  sauve: aim(...A(181, 420), 1.2), ligne: aim(...A(181, 371), 1.4), total: aim(...A(181, 250), 1.8),
  envoi: aim(...A(181, 480), 1.4), feuille: aim(540, FY, 1.3, 540, 96), lundi: aim(...P(53.98, 71.2), 10.3 / MM),
};

/* ---------- pièces fabriquées ici : la roue, les pages, le carton ---------- */
document.getElementById("etat").insertAdjacentHTML("beforeend", P_SB_ICONS);
const PAS = 64, ROUE = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map(k => { const s = document.createElement("span"); s.textContent = hh(FIN0 + 15 * k); $("#roue").appendChild(s); return { k, s }; });
const svg = (page, tri = () => "textes") => {
  const g = { textes: "", loin: "", titre: "", kpi: "" };
  page.textes.replace(/<text .*?<\/text>/g, t => { g[tri(t)] += t; return ""; });
  return `<svg viewBox="0 0 210 297"><g class="formes">${page.formes}</g><g class="textes">${g.textes}</g><g class="loin">${g.loin}</g><g class="kpi">${g.kpi}</g><g class="titrep">${g.titre}</g></svg>`;
};
$("#pg1").innerHTML = svg(FEUILLE[0]);
// page du lundi : son titre et son total restent nets ; ce que le cadre coupe ou que la réponse recouvre s'efface presque
$("#pg2").innerHTML = svg(FEUILLE[1], t => {
  const [x, y] = t.match(/x="([^"]+)" y="([^"]+)"/).slice(1).map(Number);
  return />Lundi 18 janvier 2027</.test(t) ? "titre" : /x="89" y="5[18]"/.test(t) ? "kpi" : x > 85 || y > 140 || (y > 60 && y < 90) ? "loin" : "textes";
});
const caseLundi = [...$("#pg2 .formes").children].find(e => e.getAttribute("x") === "86" && e.getAttribute("y") === "46");
$("#pg2 .kpi").prepend(caseLundi);

/* ---------- états de départ ---------- */
const LR = 768, RS = LR / 867, HR = 375 * RS, YR = 700;  // la réponse, une fois décollée : 768 px de large à l'écran, son bord haut à 700
gsap.set("#cam", C.roue); gsap.set("#scene", { autoAlpha: 0 });   // autoAlpha, jamais visibility : sinon un enfant réapparaît sous un parent caché
gsap.set("#balaiP", { attr: { d: "" } });
gsap.set("#q0", { transformOrigin: "0% 0%", scale: 1.6, y: 40 });
gsap.set(".m", { opacity: 0 });
gsap.set("#page", { y: -333 });
gsap.set(["#c1", "#c2", "#c3", "#dayCard", "#jours"], { autoAlpha: 0 });
gsap.set("#voile", { opacity: 1 }); gsap.set("#dock", { y: 95 });
gsap.set(["#sFond", "#sHaut", "#sBas"], { y: 0 }); gsap.set("#clSug button", { opacity: 0 });
gsap.set(["#tClientV", "#halo", "#ligneHalo", "#barreSup"], { opacity: 0 });
gsap.set("#envoi", { y: 330 }); gsap.set("#envoi .sub, #envoi .seg, #envoi .hint, #envoi .ghost", { opacity: 0.42 });
gsap.set("#barre", { xPercent: -100 * (1 - AVANT / PREVU) }); gsap.set("#barreSup", { xPercent: -100 * (1 - AVANT / PREVU) });
gsap.set("#tVe", { yPercent: 50 });
gsap.set("#blocVe", { scaleX: 0 }); gsap.set("#ligne", { opacity: 0, scale: 0.9 });
gsap.set("#feuille", { y: 1160, autoAlpha: 0 }); gsap.set("#pg2 svg", { autoAlpha: 0 }); gsap.set("#pg2 .textes", { opacity: 0.32 }); gsap.set("#pg2 .loin", { opacity: 0.13 }); gsap.set("#pg3", { rotation: 1.1, x: 5, y: 3 }); gsap.set("#pg4", { rotation: -0.8, x: -4, y: 5 });
gsap.set("#pret", { opacity: 0, scale: 2.1436 * 0.92, x: P(105, 0)[0] - FX - 190, y: 238 * MM - 62 }); gsap.set("#coche", { strokeDasharray: 24, strokeDashoffset: 24 });
gsap.set("#sup", { xPercent: -50, yPercent: -50, x: 0, y: 0, opacity: 0 });
gsap.set("#reponse", { opacity: 0 }); gsap.set("#reponse .or", { opacity: 0 });
gsap.set("#doigt", { x: A(330, 700)[0], y: A(330, 700)[1], opacity: 0 });
gsap.set("#fin", { autoAlpha: 0 }); gsap.set("#nuit", { clipPath: "circle(0px at 286px 866px)" }); gsap.set("#marque", { opacity: 0 });
gsap.set("#lien", { opacity: 0, y: 60 }); gsap.set("#echo", { opacity: 0, transformOrigin: "50% 50%" });
/* pendant la roue, le reste de la saisie est éteint */
const AUTOUR = ["#sHaut > .grab", "#sTitre", "#sDate", "#tDebut", "#tFleche", "#tCalc", "#lClient", "#sBas"];
gsap.set(AUTOUR, { opacity: 0 });

const tl = gsap.timeline();
const cue = (type, t, gain) => kCue(tl, type, t, gain == null ? {} : { gain });
const camTo = (t, dur, ease, st) => tl.to("#cam", { scale: st.scale, x: st.x, y: st.y, duration: dur, ease }, t);
const camFlou = (t, px, dur, ease = "power2.out") => { tl.fromTo("#cam", { filter: `blur(${px}px)` }, { filter: "blur(0px)", duration: dur, ease, immediateRender: false }, t); tl.set("#cam", { filter: "none" }, t + dur + 0.002); };
const derive = (st, dx, dy, ds = 0) => ({ scale: st.scale * (1 + ds), x: st.x + dx, y: st.y + dy });

/* ---------- le fond liquide dérive du début à la fin ---------- */
tl.fromTo("#s1", { x: 0, y: 0 }, { x: 260, y: 220, duration: BASE, ease: "none" }, 0);
tl.fromTo("#s2", { x: 0, y: 0 }, { x: -300, y: -260, duration: BASE, ease: "none" }, 0);
tl.fromTo("#s3", { x: 0, y: 0 }, { x: 240, y: -280, duration: BASE, ease: "none" }, 0);

/* ========== 1. Lundi, tu as fait combien d'heures ? ========== */
tl.to("#q0", { scale: 1.66, duration: T.mot - 0.04, ease: "none" }, 0);
tl.to("#q0", { scale: 1, x: 0, y: 0, duration: 0.42, ease: kBezier(.3, 0, .05, 1) }, T.mot - 0.04);
$$(".m").forEach((e, i) => tl.fromTo(e, { opacity: 0, x: 60, filter: "blur(6px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: 0.38, ease: "expo.out" }, T.mot + 0.24 + i * 0.066));
tl.fromTo("#q", { y: 0 }, { y: -14, duration: T.balai + 0.7, ease: "none" }, 0);
T.quarts.forEach((t, i) => { tl.to("#aiguille", { rotation: -90 * (i + 1), svgOrigin: "20 20", ...kSpring(.2, .25) }, t); cue("tick", t + 0.05, 0.55); });

/* ========== 2. l'aiguille balaie l'écran, l'appli est derrière ========== */
tl.set("#scene", { autoAlpha: 1 }, T.balai + 0.28);
tl.set("#accroche", { autoAlpha: 0 }, T.balai + 0.9);
cue("whoosh", T.balai + 0.05);
T.crans.forEach(t => cue("tick", t + 0.06, 1));
camTo(T.balai + 0.2, T.large1 - T.balai - 0.2, "none", derive(C.roue, 0, -34, 0.02));

/* ========== 3. la saisie ========== */
camTo(T.large1, 0.7, "expo.out", C.large); camFlou(T.large1, 6, 0.35);
tl.to(AUTOUR, { opacity: 1, duration: 0.2, ease: kCurve.standard }, T.large1 + 0.03);
tl.set("#c1", { autoAlpha: 1 }, T.large1 + 0.12); kMask(tl, "#c1", T.large1 + 0.12, { by: "word", spring: [0.45, 0.08], gap: 0.05 });
tl.fromTo("#tCalc", { scale: 0.5 }, { scale: 1, ...kSpring(.4, .35) }, T.large1 + 0.22); cue("pop", T.large1 + 0.26, 0.8);
camTo(T.large1 + 0.7, T.champ - 0.28 - T.large1 - 0.7, "none", derive(C.large, 0, 14, -0.012));

/* le doigt : arrive, touche, repart ; tout est en points de l'appli */
const doigt = (x, y, t, move) => pTap(tl, "#doigt", "#onde", ...A(x, y), t, { move, gain: 0.8 });
tl.to("#doigt", { opacity: 1, duration: 0.15, ease: "none" }, T.champ - 0.55);
doigt(236, 372, T.champ, 0.5);
camTo(T.champ - 0.25, 0.65, "expo.out", C.client); tl.set("#c1", { autoAlpha: 0 }, T.champ + 0.3);
const HEURES = ["#tDebut", "#tFin", "#tFleche"], RESTE = ["#sTitre", "#sDate", "#sBas .row", "#sBas > label", "#sBas .toggle"];
kDim(tl, [...HEURES, ...RESTE], T.champ - 0.28, { to: 0.32, dur: 0.16 }); kDim(tl, ["#sBas .btns", "header .in"], T.champ - 0.28, { to: 0, dur: 0.12 });
tl.to("#halo", { opacity: 1, duration: 0.12, ease: "none" }, T.champ + 0.02);
tl.to(["#sFond", "#sHaut"], { y: -40.8, ...kSpring(.34, .06) }, T.champ + 0.05);
tl.to("#sBas", { y: 39.2, ...kSpring(.34, .06) }, T.champ + 0.05);
$$("#clSug button").forEach((e, i) => { tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "none" }, T.champ + 0.14 + i * 0.05); tl.fromTo(e, { scale: 0.7, y: 10 }, { scale: 1, y: 0, ...kSpring(.32, .3) }, T.champ + 0.14 + i * 0.05); });
/* « Mme Lambert » */
doigt(261, 391, T.puce, 0.36);
tl.to("#puce", { scale: 0.92, duration: 0.07, yoyo: true, repeat: 1, ease: "power2.out" }, T.puce - 0.03);
tl.to("#clSug button", { opacity: 0, duration: 0.12, ease: "none" }, T.puce + 0.1);
tl.fromTo("#tClientV", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.2, ease: "expo.out" }, T.puce + 0.05);
tl.to("#halo", { opacity: 0, duration: 0.2, ease: "none" }, T.puce + 0.3);
tl.to(["#sFond", "#sHaut", "#sBas"], { y: 0, ...kSpring(.34, .04) }, T.puce + 0.14);
/* Enregistrer */
kDim(tl, [...HEURES, "#sBas .btns"], T.puce + 0.1, { to: 1, dur: 0.25 }); kDim(tl, "#sBas .ghost", T.puce + 0.1, { to: 0.32, dur: 0.1 });
camTo(T.puce + 0.08, 0.5, "power2.inOut", C.sauve);
doigt(318, 690, T.sauve, 0.42);
tl.to("#enregistrer", { scale: 0.94, duration: 0.08, yoyo: true, repeat: 1, ease: "power2.out" }, T.sauve - 0.03);

/* ========== 4. la ligne se pose, puis le total ========== */
tl.set("#dayCard", { autoAlpha: 1 }, T.sauve + 0.06); tl.to("#saisie", { y: 650, duration: 0.36, ease: "power2.in" }, T.sauve + 0.08);
tl.set("#saisie", { autoAlpha: 0 }, T.sauve + 0.46);
tl.to("#voile", { opacity: 0, duration: 0.3, ease: "none" }, T.sauve + 0.1);
tl.to("#dock", { y: 0, duration: 0.35, ease: "expo.out" }, T.large2);
tl.to("#doigt", { opacity: 0, duration: 0.2, ease: "none" }, T.sauve + 0.1);
camTo(T.sauve + 0.1, 0.52, "expo.out", C.ligne); camTo(T.sauve + 0.62, T.large2 - T.sauve - 0.62, "none", derive(C.ligne, 0, -16, 0.012));
tl.to("#ligne", { opacity: 1, duration: 0.12, ease: "none" }, T.ligne);
tl.to("#ligne", { scale: 1, ...kSpring(.42, .3) }, T.ligne); cue("pop", T.ligne + 0.04);
tl.fromTo("#ligneHalo", { opacity: 0 }, { opacity: 1, duration: 0.15, ease: "none" }, T.ligne + 0.03);
tl.to("#ligneHalo", { opacity: 0, duration: 0.5, ease: "power1.in" }, T.ligne + 0.45);
tl.to("#blocVe", { scaleX: 1, duration: 0.45, ease: "expo.out" }, T.ligne + 0.05);
/* la page remonte, la question suivante arrive */
tl.set("#jours", { autoAlpha: 1 }, T.large2); tl.set("header .in", { opacity: 1 }, T.large2); tl.to("#page", { y: 0, duration: 0.72, ease: "expo.out" }, T.large2);
camTo(T.large2, 0.72, "expo.out", C.large); camFlou(T.large2, 7, 0.36);
tl.set("#c2", { autoAlpha: 1 }, T.large2 + 0.16); kMask(tl, "#c2", T.large2 + 0.16, { by: "word", spring: [0.45, 0.08], gap: 0.05 });
camTo(T.large2 + 0.72, T.zoom - T.large2 - 0.72, "none", derive(C.large, 0, 12, -0.012));
/* zoom éclair sur le total ; le reste s'éteint */
const LOIN = ["#week .wtop", "#jours", "#dayCard", "header.top", "#dock", "#etat"];
camTo(T.zoom, 0.1, "power3.in", big(C.total, 1.03)); camTo(T.zoom + 0.1, 0.32, "power2.out", C.total);
tl.fromTo("#cam", { filter: "blur(0px)" }, { filter: "blur(10px)", duration: 0.1, ease: "power3.in", immediateRender: false }, T.zoom); camFlou(T.zoom + 0.1, 10, 0.3);
cue("whoosh", T.zoom - 0.02, 1); tl.set("#c2", { autoAlpha: 0 }, T.zoom + 0.3);
kDim(tl, LOIN, T.zoom + 0.04, { to: 0.1, dur: 0.12 });
tl.to("#barre", { xPercent: 0, duration: 0.42, ease: "power2.inOut" }, T.zoom + 0.2);
tl.to("#barreSup", { xPercent: 0, duration: 0.42, ease: "power2.inOut" }, T.zoom + 0.2);
tl.to("#barreSup", { opacity: 1, duration: 0.3, ease: "none" }, T.sup - 0.18);
tl.to("#tVe", { yPercent: 0, ...kSpring(.5, .1) }, T.zoom + 0.2);
camTo(T.zoom + 0.42, T.plonge - T.zoom - 0.42, "none", derive(C.total, 0, -34, 0.04));
/* « +2h15 sup » se décolle de sa ligne et vient au premier plan */
const S0 = A(277.4, 249.5), S1 = A(181, 292);
tl.set("#sup", { opacity: 1 }, T.sup); tl.set("#goalR", { opacity: 0 }, T.sup);
tl.fromTo("#sup", { x: S0[0], y: S0[1], scale: 0.34 }, { x: S1[0], y: S1[1], scale: 1, ...kSpring(.42, .28), immediateRender: false }, T.sup); cue("pop", T.sup + 0.05, 1);

/* ========== 5. la feuille ========== */
camTo(T.plonge, 0.52, "power2.inOut", C.envoi); camFlou(T.plonge + 0.24, 8, 0.3);
tl.fromTo("#cam", { filter: "blur(0px)" }, { filter: "blur(8px)", duration: 0.24, ease: "power2.in", immediateRender: false }, T.plonge);
tl.to("#sup", { opacity: 0, duration: 0.14, ease: "none" }, T.plonge + 0.1);
tl.to("#voile", { opacity: 1, duration: 0.24, ease: "none" }, T.plonge + 0.04);
tl.to("#envoi", { y: 0, duration: 0.5, ease: "expo.out" }, T.plonge + 0.08);
tl.to("#dock", { y: 95, duration: 0.2, ease: "power2.in" }, T.plonge + 0.05);
tl.to(["#dayCard", "#week"], { autoAlpha: 0, duration: 0.16, ease: "none" }, T.plonge + 0.1); tl.set("#page", { y: -333 }, T.plonge + 0.27);
tl.set("#c3", { autoAlpha: 1 }, T.plonge + 0.3); kMask(tl, "#c3", T.plonge + 0.3, { by: "word", spring: [0.45, 0.08], gap: 0.06 });
camTo(T.plonge + 0.52, T.envoi - T.plonge - 0.52, "none", derive(C.envoi, 0, -16, 0.012));
tl.set("#doigt", { x: A(330, 740)[0], y: A(330, 740)[1] }, T.plonge + 0.3); tl.to("#doigt", { opacity: 1, duration: 0.12, ease: "none" }, T.envoi - 0.5);
doigt(320, 690, T.envoi, 0.44);
tl.to("#envoyer", { scale: 0.94, duration: 0.08, yoyo: true, repeat: 1, ease: "power2.out" }, T.envoi - 0.03);
/* le téléphone « imprime » la feuille par le haut */
tl.to("#envoi", { y: 330, duration: 0.3, ease: "power2.in" }, T.envoi + 0.1); tl.to("#voile", { opacity: 0, duration: 0.3, ease: "none" }, T.envoi + 0.12);
tl.to("#c3", { opacity: 0, duration: 0.12, ease: "none" }, T.envoi + 0.05); tl.to("#doigt", { opacity: 0, duration: 0.14, ease: "none" }, T.envoi + 0.1);
tl.set("#page", { y: 0 }, T.envoi + 0.08); tl.set(".wtop", { autoAlpha: 0 }, T.envoi + 0.08); tl.set("#goalR", { opacity: 1 }, T.envoi + 0.08);
tl.to(["#dayCard", "#week"], { autoAlpha: 1, duration: 0.2, ease: "none" }, T.envoi + 0.17); tl.to(["#jours", "header.top", "#dock", "#etat"], { opacity: 1, duration: 0.2, ease: "none" }, T.envoi + 0.17);
camTo(T.envoi + 0.1, 0.72, "power2.inOut", C.feuille); cue("whoosh", T.envoi + 0.14, 1);
tl.fromTo("#cam", { filter: "blur(0px)" }, { filter: "blur(12px)", duration: 0.34, ease: "power2.in", immediateRender: false }, T.envoi + 0.12); camFlou(T.envoi + 0.46, 12, 0.34);
tl.set("#feuille", { autoAlpha: 1 }, T.envoi + 0.3); tl.to("#feuille", { y: 0, duration: 0.86, ease: "expo.out" }, T.envoi + 0.3);
camTo(T.envoi + 0.82, T.lundi - T.envoi - 0.82, "none", derive(C.feuille, 0, 18, -0.008));
/* « PDF prêt » : le vrai message de l'appli, sa coche se trace */
tl.to("#pret", { opacity: 1, duration: 0.12, ease: "none" }, T.pret); tl.to("#pret", { scale: 2.1436, ...kSpring(.42, .3) }, T.pret); cue("notify", T.pret + 0.06, 0.65);
tl.to("#coche", { strokeDashoffset: 0, duration: 0.3, ease: "power2.out" }, T.pret + 0.14);

/* la page du lundi : la réponse à la question du début */
tl.to("#pret", { opacity: 0, duration: 0.12, ease: "none" }, T.lundi - 0.06);
tl.to("#pg1", { x: -1150, rotation: -9, duration: 0.32, ease: "power2.in" }, T.lundi); tl.set("#pg1", { autoAlpha: 0 }, T.lundi + 0.33); cue("whoosh", T.lundi + 0.02, 0.6);
camTo(T.lundi + 0.12, 0.72, "expo.out", C.lundi); camFlou(T.lundi + 0.12, 5, 0.36);
tl.set("#pg2 svg", { autoAlpha: 1 }, T.lundi - 0.02);
const J1 = derive(C.lundi, 0, -20, 0.02);
camTo(T.lundi + 0.84, T.fin - T.lundi - 0.84, "none", J1);
const rs = RS / J1.scale, R0 = P(103.335, 53.5), R1 = toSet([AXE + LR / 2, YR + HR / 2], J1);
gsap.set("#reponse", { xPercent: -50, yPercent: -50, x: R0[0], y: R0[1], scale: 34.67 * MM / 867 });
tl.set("#reponse", { opacity: 1 }, T.reponse); tl.set("#pg2 .kpi", { opacity: 0 }, T.reponse);
tl.to("#reponse", { x: R1[0], y: R1[1], scale: rs, ...kSpring(.5, .16) }, T.reponse); cue("pop", T.reponse + 0.12, 1);

/* ========== 6. la case se plie et devient le logo, la nuit tombe ========== */
tl.fromTo("#reponse", { clipPath: "inset(0px 0px 0px 0px round 60px)" }, { clipPath: "inset(0px 492px 0px 0px round 112px)", duration: 0.36, ease: "power3.inOut", immediateRender: false }, T.plie);
tl.fromTo("#reponse .or", { scaleX: 1 }, { scaleX: 375 / 867, duration: 0.36, ease: "power3.inOut", immediateRender: false }, T.plie);
tl.to(["#reponse small", "#reponse b"], { opacity: 0, duration: 0.14, ease: "none" }, T.plie + 0.02);
tl.to("#reponse .or", { opacity: 1, duration: 0.24, ease: "none" }, T.plie + 0.08);
tl.set("#fin", { autoAlpha: 1 }, T.fin); tl.set("#scene", { autoAlpha: 0 }, T.fin + 0.52); tl.set("#marque", { opacity: 1 }, T.fin); tl.set("#reponse", { opacity: 0 }, T.fin);
gsap.set("#marque", { transformOrigin: "0% 0%", scale: HR / 210, y: YR - 300 }); gsap.set("#mAnneau", { attr: { r: 0 }, opacity: 0 });
tl.to("#nuit", { clipPath: "circle(1560px at 286px 866px)", duration: 0.5, ease: "power2.out" }, T.fin); cue("impact", T.fin + 0.03, 0.55);
tl.to("#mAnneau", { attr: { r: 11 }, ...kSpring(.4, .25) }, T.fin + 0.02); tl.to("#mAnneau", { opacity: 1, duration: 0.08, ease: "none" }, T.fin + 0.02);
tl.to("#marque", { scale: 1, y: 0, ...kSpring(.55, .18) }, T.fin + 0.16);
cue("tick", T.fin + 1.27, 1.3);
kMask(tl, "#nom", T.fin + 0.42, { by: "word", spring: [0.5, 0.08], gap: 0.07 });
kMask(tl, "#promesse", T.fin + 0.66, { by: "word", spring: [0.45, 0.05], gap: 0.03 });
tl.to("#lien", { opacity: 1, duration: 0.18, ease: "none" }, T.fin + 0.86); tl.to("#lien", { y: 0, ...kSpring(.5, .15) }, T.fin + 0.86);
tl.to("#echo", { opacity: 1, duration: 0.5, ease: "none" }, T.fin + 0.3); tl.fromTo("#echo", { scale: 0.9 }, { scale: 1, duration: 0.9, ease: "expo.out", immediateRender: false }, T.fin + 0.3); tl.to("#echo", { scale: 1.08, duration: BASE - T.fin - 1.2, ease: "none" }, T.fin + 1.2);
tl.fromTo("#carton", { scale: 1 }, { scale: 1.045, duration: BASE - T.fin - 0.5, ease: "none" }, T.fin + 0.5);
tl.fromTo("#n1", { x: 0, y: 0 }, { x: 160, y: 140, duration: BASE - T.fin, ease: "none" }, T.fin);
tl.fromTo("#n2", { x: 0, y: 0 }, { x: -180, y: -160, duration: BASE - T.fin, ease: "none" }, T.fin);
tl.fromTo("#n3", { x: 0, y: 0 }, { x: 170, y: -150, duration: BASE - T.fin, ease: "none" }, T.fin);

/* ---------- ce qui se calcule image par image : fonctions du temps, donc toujours justes quand on se déplace dans le film ---------- */
const ease = n => gsap.parseEase(n), pr = (t, a, d, e) => ease(e)(Math.min(1, Math.max(0, (t - a) / d)));
const pt = (cx, cy, r, a) => `${cx + r * Math.sin(a * Math.PI / 180)} ${cy - r * Math.cos(a * Math.PI / 180)}`;
const bande = (cx, cy, r, a, b) => b - a < .1 ? "" : b - a > 359.8 ? sec(cx, cy, r, 360) : `M${cx} ${cy}L${pt(cx, cy, r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(cx, cy, r, b)}Z`;
const sec = (cx, cy, r, a) => { if (r <= 0 || a <= 0) return ""; if (a >= 359.9) return `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`; const w = a * Math.PI / 180; return `M${cx} ${cy}V${cy - r}A${r} ${r} 0 ${a > 180 ? 1 : 0} 1 ${cx + r * Math.sin(w)} ${cy - r * Math.cos(w)}Z`; };
const cadran = $("#cadran"), balai = $("#balaiP"), scene = $("#scene"), aig = $("#aiguille"), quart = $("#mQuart"), echo = $("#eQuart"), txt = (e, v) => { if (e.textContent !== v) e.textContent = v; };
const eT = $("#wkTot"), eR = $("#goalR"), eJ = $("#dTotal"), eV = $("#hVe"), eC = $("#tCalc");
function image(t) {
  // le balayage : l'aiguille du cadran grandit, puis s'ouvre de 90° à 360° ; l'appli s'ouvre juste derrière elle
  const enfle = 1 + 0.08 * Math.min(1, t / (T.balai + 0.6)), k = pr(t, T.balai, 0.34, "power3.in"), r0 = 291.84 * enfle, r = r0 + (1260 - r0) * k, cx = 740 - 200 * k, cy = 1480 - 520 * k;
  cadran.style.transform = `scale(${enfle})`;
  const g = Math.min(360, 90 + 310 * pr(t, T.balai + 0.22, 0.6, "power2.inOut")), w = Math.min(360, 400 * pr(t, T.balai + 0.3, 0.66, "power2.inOut")), actif = t >= T.balai && w < 359.9;
  balai.setAttribute("d", actif ? bande(cx, cy, r, Math.max(0, w - 3), g) : ""); aig.style.visibility = t >= T.balai ? "hidden" : "";
  scene.style.clipPath = actif ? (w > 0 ? `path("${sec(540, 960, 1300, w)}")` : "circle(0px at 540px 960px)") : "none";
  // la roue : un cran = un quart d'heure
  const pos = T.crans.reduce((s, c) => s + pr(t, c, 0.17, "power3.out"), 0), voisins = 1 - pr(t, T.large1 - 0.06, 0.16, "none");
  ROUE.forEach(({ k, s }) => { const d = Math.abs(k - pos); s.style.transform = `translateY(${((k - pos) * PAS).toFixed(3)}px)`; s.style.opacity = d < .2 ? 1 : (d < .6 ? 1 - (d - .2) * 1.95 : Math.max(0, d < 2 ? .22 - Math.max(0, d - 1) * .15 : .07 - (d - 2) * .07) * voisins).toFixed(3); });
  txt(eC, h(FIN0 - DEBUT + 15 * Math.round(pos)) + " de travail");
  // les totaux
  const n = Math.round(AVANT + AJOUT * pr(t, T.zoom + 0.16, 0.62, "power2.inOut"));
  txt(eT, h(n)); txt(eR, n <= PREVU ? "reste " + h(PREVU - n) : "+" + h(n - PREVU) + " sup");
  const j = Math.round(VE_AVANT + AJOUT * pr(t, T.ligne + 0.05, 0.45, "power2.out")); txt(eJ, h(j)); txt(eV, h(Math.round(VE_AVANT + AJOUT * pr(t, T.zoom + 0.16, 0.62, "power2.inOut"))));
  // le logo de fin : l'aiguille se pose sur un quart d'heure
  const q = sec(20, 20, 7.6, 90 * pr(t, T.fin + 0.95, 0.34, "power2.inOut")); quart.setAttribute("d", q); echo.setAttribute("d", q);
}
function big(c, k) { return { scale: c.scale * k, x: c.x * k, y: c.y * k }; }
/* un accesseur plutôt qu'un onUpdate : l'image est juste même quand on saute dans le film sans jouer les événements */
let instant = 0; const horloge = { get t() { return instant; }, set t(v) { instant = v; image(v); } }; image(0);
tl.fromTo(horloge, { t: 0 }, { t: BASE, duration: BASE, ease: "none" }, 0);

/* serrés, le « r » et le « t » de « quart » se touchent : un peu d'air entre les deux */
$$("#c1 span span, #nom span span").forEach(e => { if (/rt$/.test(e.textContent)) e.innerHTML = e.textContent.replace(/rt$/, '<span style="letter-spacing:.012em">r</span>t'); });

const main = gsap.timeline({ paused: true }).add(tl.timeScale(BASE / LEN), 0);
window.__timelines = window.__timelines || {}; window.__timelines.main = main;
