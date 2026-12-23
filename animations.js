/* Quart d'heure : tout ce qui bouge à l'écran, et rien d'autre. Les durées et les courbes se règlent dans animations.css.
   app.js redessine l'écran comme il l'a toujours fait. Ici, on note ce qui était affiché juste avant, on compare, et on anime ce qui a changé :
   - on change de jour, de semaine ou d'écran : le contenu glisse dans le sens où l'on va ;
   - on modifie des heures : la ligne s'ouvre ou se replie, la frise et la jauge se remplissent, les chiffres du total tournent.
   À l'arrêt, la page est la même qu'avec les animations coupées. Mouvements repris de transitions.dev (Jakub Antalik), usage libre. */
"use strict";
const Anim = (() => {
  const $ = id => document.getElementById(id), calme = matchMedia("(prefers-reduced-motion: reduce)");
  const bouge = () => !calme.matches; // téléphone réglé sur « Réduire les animations » : rien ne bouge
  const reglage = (nom, e = document.documentElement) => getComputedStyle(e).getPropertyValue(nom).trim();
  const nb = (nom, e) => parseFloat(reglage(nom, e)) || 0;
  // La courbe est posée sur l'image de départ, pas sur l'animation entière : sinon, Safari l'ignore quand c'est la carte graphique qui anime.
  const jouer = (e, de, a, duree, delay = 0, plus) => e.animate([{ ...de, easing: reglage("--ease-smooth-out") || "ease-out" }, a], { duration: nb(duree), delay, fill: "backwards", ...plus });
  const place = e => e?.getBoundingClientRect();
  const span = (c, t) => { const s = document.createElement("span"); s.className = c; if (t) s.textContent = t; return s; };

  /* ---------- les mouvements ---------- */
  // Ce qui arrive glisse dans le sens où l'on va (1 : plus tard, -1 : plus tôt)
  const glisser = (e, sens) => jouer(e, { opacity: 0, translate: nb("--page-slide-distance") * sens + "px" }, { opacity: 1, translate: "0px" }, "--page-slide-dur");
  // Des éléments apparaissent l'un après l'autre, en montant un peu
  const monter = (liste, delai = 0) => [...liste].forEach((e, i) => jouer(e, { opacity: 0, translate: `0 ${nb("--stagger-distance")}px`, filter: `blur(${nb("--stagger-blur")}px)` }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }, "--stagger-dur", delai + i * nb("--stagger-stagger")));
  // Un texte en remplace un autre
  const remplacer = e => e && jouer(e, { opacity: 0, translate: `0 ${nb("--text-swap-translate-y")}px`, filter: `blur(${nb("--text-swap-blur")}px)` }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }, "--text-swap-dur");
  // Le fond du choix en cours part de l'ancien choix (« de » : sa place d'avant) et glisse jusqu'au nouveau
  function pastille(vers, de) {
    const a = place(vers); if (!a?.width || !de) return;
    const calque = { pseudoElement: "::before" };
    if (!de.width) jouer(vers, { opacity: 0 }, { opacity: 1 }, "--tabs-dur", 0, calque);
    else if (de.left !== a.left) jouer(vers, { transform: `translateX(${de.left - a.left}px)`, width: de.width + "px" }, { transform: "translateX(0px)", width: a.width + "px" }, "--tabs-dur", 0, calque);
  }
  // Les jauges de la semaine passent de l'ancienne hauteur à la nouvelle (« avant » vide : elles partent de zéro, l'une après l'autre)
  function jauges(avant, delai) {
    $("jours").querySelectorAll("i").forEach((i, n) => {
      const h = i.style.getPropertyValue("--h"), de = avant[n] || "0%";
      if (h !== de && !i.parentElement.classList.contains("abs")) jouer(i, { backgroundSize: "100% " + de }, { backgroundSize: "100% " + h }, "--progress-dur", delai + (avant.length ? 0 : n * nb("--stagger-stagger")));
    });
  }
  // La frise : un nouveau morceau se remplit de gauche à droite, un morceau modifié glisse, un morceau retiré s'efface
  function frise(z, avant, delai) {
    const piste = z.querySelector(".piste"); if (z.hidden || !piste) return;
    const ici = [...piste.children], cle = e => e.dataset.cle; let n = 0;
    for (const i of ici) {
      const o = avant.find(x => cle(x) === cle(i));
      if (!o) jouer(i, { clipPath: "inset(0 100% 0 0 round 8px)" }, { clipPath: "inset(0 0% 0 0 round 8px)" }, "--progress-dur", delai + n++ * nb("--progress-stagger"));
      else if (o.style.left !== i.style.left || o.style.width !== i.style.width) jouer(i, { left: o.style.left, width: o.style.width }, { left: i.style.left, width: i.style.width }, "--resize-dur", delai);
    }
    for (const o of avant) if (!ici.some(i => cle(i) === cle(o))) { piste.append(o); jouer(o, { opacity: 1 }, { opacity: 0 }, "--rows-exit", delai).onfinish = () => o.remove(); }
  }
  // Le tableau : une nouvelle ligne ouvre sa place, une ligne retirée se replie, une ligne modifiée s'éclaire
  function lignes(z, avant, delai) {
    const parCle = l => new Map(l.map(e => [e.dataset.cle, e])), ici = parCle([...z.children]), la = parCle(avant), neuves = [], parties = [], eclairer = [];
    for (const [c, e] of ici) {
      const o = la.get(c); if (!o) { neuves.push(e); e.dataset.pose = ""; e.dataset.state = "closed"; } // « pose » : repliée d'un coup
      if (o?.textContent !== e.textContent && e.querySelector(".ligne:not(.blanc)")) eclairer.push(e);
    }
    let prec = null; // les lignes retirées reprennent leur place, le temps de se replier
    for (const o of avant) {
      const e = ici.get(o.dataset.cle); if (e) { prec = e; continue; }
      prec ? prec.after(o) : z.prepend(o); prec = o; o.inert = true; o.setAttribute("aria-hidden", "true"); parties.push(o);
    }
    void z.offsetHeight; neuves.forEach(e => delete e.dataset.pose); // l'état de départ doit être en place avant de bouger
    setTimeout(() => {
      neuves.forEach(e => e.dataset.state = "open"); parties.forEach(e => e.dataset.state = "closed"); eclairer.forEach(e => e.dataset.new = "");
      setTimeout(() => parties.forEach(e => e.remove()), nb("--rows-exit") + nb("--rows-collapse") + 40);
      setTimeout(() => { if (eclairer[0]?.isConnected) eclairer[0].scrollIntoView({ block: "nearest", behavior: "smooth" }); }, nb("--rows-enter") + 20);
      setTimeout(() => eclairer.forEach(e => delete e.dataset.new), nb("--rows-flash-dur"));
    }, delai);
  }
  // Une journée = une frise et un tableau. Note leur contenu ; rend la fonction qui anime ce qui a changé.
  function journee(f, t) {
    const morceaux = f.hidden ? [] : [...f.querySelectorAll(".piste i")], rangs = t.hidden ? [] : [...t.children].filter(e => e.dataset.state !== "closed");
    return (delai = 0) => {
      if (!bouge() || !t.offsetParent) return; // rien à l'écran
      frise(f, morceaux, delai); if (rangs.length) return lignes(t, rangs, delai);
      for (const e of [f, t]) jouer(e, { opacity: 0 }, { opacity: 1 }, "--page-slide-dur", delai); // jour encore vide : tout apparaît
      monter(t.children, delai);
    };
  }

  /* Le total : « 4h » devient « 7h30 ». On cale les deux sur le « h », qui glisse à sa nouvelle place ; les chiffres qui changent sortent et entrent en le suivant.
     Le vrai texte est déjà le bon (il est lu, copié, testé) : par-dessus, un décor joue le mouvement, puis s'en va. */
  const decors = new WeakMap(), minutes = t => { const [, a, u, b] = t.match(/^(\d+)(h| min)(\d*)/) || []; return u === "h" ? a * 60 + +b : +a || 0; };
  function noter(e) { // le texte, son bord gauche, sa largeur, et la place de chaque caractère à l'écran
    const t = e.textContent, b = place(e), r = document.createRange(); if (!b.width || !t) return { t };
    return { t, g: b.left, l: b.width, x: [...t].map((_, i) => { r.setStart(e.firstChild, i); r.setEnd(e.firstChild, i + 1); return place(r).left; }) };
  }
  function ranger(e) { const d = decors.get(e); if (d) { clearTimeout(d.fin); d.g.remove(); delete e.dataset.anime; decors.delete(e); } }
  function chiffres(e, av, delai = 0) {
    ranger(e); const ap = noter(e); if (!bouge() || !av || !ap.x || av.t === ap.t || !/^\d/.test(av.t) || !/^\d/.test(ap.t)) return;
    if (!av.x) { e.textContent = av.t; av = noter(e); e.textContent = ap.t; } // l'ancien n'était pas à l'écran : on mesure où il aurait été
    const s = getComputedStyle(e), b = place(e), z = place(e.offsetParent), g = span("t-digit-group"), h0 = av.t.search(/\D/), h1 = ap.t.search(/\D/), dx = av.x[h0] - ap.x[h1]; let n = 0;
    g.setAttribute("aria-hidden", "true");
    for (const [k, v] of Object.entries({ left: b.left - z.left + "px", top: b.top - z.top + "px", font: s.font, "letter-spacing": s.letterSpacing, "--sens": minutes(ap.t) < minutes(av.t) ? -1 : 1, "--retard": delai + "ms" })) g.style.setProperty(k, v);
    const poser = (classe, o, i, de, a) => { const x = span(classe, o.t[i]); for (const [k, v] of Object.entries({ left: o.x[i] - ap.g + "px", "--x": o.g - o.x[i] + "px", "--w": o.l + "px", "--digit-i": n })) x.style.setProperty(k, v);
      g.append(x); if (de !== a) jouer(x, { translate: de + "px" }, { translate: a + "px" }, "--resize-dur", delai, { fill: "both" }); return x; };
    for (let k = -Math.max(h0, h1); k < Math.max(av.t.length - h0, ap.t.length - h1); k++) { // colonne par colonne, de part et d'autre du « h »
      const i = h0 + k, j = h1 + k, ancien = av.t[i], neuf = ap.t[j];
      if (ancien === neuf) { poser("t-digit", ap, j, av.x[i] - ap.x[j], 0).dataset.same = ""; continue; }
      if (ancien) poser("t-digit-old", av, i, 0, -dx);
      if (neuf) poser("t-digit", ap, j, dx, 0);
      n++;
    }
    e.after(g); e.dataset.anime = "";
    decors.set(e, { g, fin: setTimeout(() => ranger(e), delai + nb("--digit-dur") + nb("--digit-enter-delay") + n * nb("--digit-stagger") + 30) });
  }

  /* ---------- l'écran entier ---------- */
  let vue = null; const vus = {}; // ce qui était affiché ; le dernier total vu de chaque semaine
  // Note ce qui est à l'écran ; rend la fonction à appeler une fois l'écran redessiné.
  function releve() {
    const texte = id => $(id).textContent, choisi = z => $(z).querySelector("[aria-current],[aria-pressed=true]"), bas = document.querySelector(".bas"), enBas = () => bas.querySelector("[aria-current]");
    const av = bouge() && {
      jauges: [...$("jours").querySelectorAll("i")].map(i => i.style.getPropertyValue("--h")), dates: texte("semDates"), total: noter($("jourTotal")), etat: texte("etatEnvoi"), detail: texte("bilanDetail"),
      jour: place(choisi("jours")) || { width: 0 }, pdf: place(choisi("choixPdf")), bas: place(enBas()), haut: place($("defile")).top, vide: $("vide").hidden, absence: $("absence").hidden, retour: $("retourAuj").hidden, journee: journee($("frise"), $("tableau")),
    };
    return (jour, ecran) => {
      const debut = !vue, sens = debut ? 0 : ecran !== vue.ecran ? (ecran === "jour" ? -1 : 1) : jour > vue.jour ? 1 : jour < vue.jour ? -1 : 0;
      const dates = texte("semDates"), semaine = debut || av.dates !== dates, enJour = ecran === "jour", total = texte("bilanTotal"), dejaVu = vus[dates];
      vue = { jour, ecran }; if (!enJour) vus[dates] = total;
      ranger($("jourTotal")); ranger($("bilanTotal")); if (!av) return;
      const delai = document.querySelector("dialog[data-state=closed]") ? nb("--sheet-close-dur") / 2 : 0; // une fenêtre se referme : on la laisse dégager
      if (!debut) pastille(enBas(), av.bas);
      if (av.retour && !$("retourAuj").hidden) jouer($("retourAuj"), { opacity: 0, scale: nb("--chips-scale"), filter: `blur(${nb("--chips-blur")}px)` }, { opacity: 1, scale: 1, filter: "blur(0px)" }, "--chips-enter");
      if (!semaine) pastille(choisi("jours"), av.jour);
      jauges(semaine ? [] : av.jauges, delai);
      if (sens) { // on va ailleurs
        for (const e of [...(semaine ? [document.querySelector(".titreSem"), $("jours")] : []), ...(enJour ? [document.querySelector(".titreJour"), $("rappel"), $("absence"), $("defile")] : [$("defileSem")])]) glisser(e, sens);
        if (!enJour && dejaVu) chiffres($("bilanTotal"), { t: dejaVu }, nb("--page-slide-dur") / 2);
      } else if (enJour) { // on a modifié la journée (ou on vient d'ouvrir l'appli)
        av.journee(delai); if (!debut) chiffres($("jourTotal"), av.total, delai);
        if ((debut || av.vide) && !$("vide").hidden) monter($("vide").children, delai);
        if (debut) return;
        const dy = av.haut - place($("defile")).top; if (dy) jouer($("defile"), { translate: `0 ${dy}px` }, { translate: "0 0" }, "--resize-dur", delai);
        if (av.absence && !$("absence").hidden) monter([$("absence")], delai);
      } else { // on a modifié la semaine
        if (av.etat !== texte("etatEnvoi")) remplacer($("etatEnvoi").firstElementChild);
        if (av.detail !== texte("bilanDetail")) remplacer($("bilanDetail"));
        const p = choisi("choixPdf"), dx = place(p).left - av.pdf?.left; if (dx) { pastille(p, av.pdf); glisser($("pages"), Math.sign(dx)); }
      }
    };
  }
  // Toute première ouverture : le titre, la journée en exemple, puis le formulaire
  function accueil() { if (bouge()) { monter([...document.querySelectorAll(".affiche h1,#aFrise,#aTableau,#iphoneDabord,#formAccueil>*")].filter(e => e.offsetParent)); frise($("aFrise"), [], nb("--stagger-dur") / 2); } }

  /* ---------- fenêtres, messages, boutons ---------- */
  // Une fenêtre redescend, puis se ferme vraiment. Entre les deux, plus rien n'y répond :
  // un double appui sur « Supprimer » supprimerait deux fois, et « Annuler » ne rendrait plus rien.
  function fermer(d) {
    if (!d.open || d.dataset.state === "closed") return;
    const t = bouge() && nb("--fermeture", d); if (!t) return d.close();
    d.dataset.state = "closed"; d.inert = true;
    setTimeout(() => { d.close(); d.inert = false; delete d.dataset.state; }, t);
  }
  function secouer(e) { if (bouge()) { e.classList.remove("is-shaking"); void e.offsetWidth; e.classList.add("is-shaking"); e.onanimationend = () => e.classList.remove("is-shaking"); } }
  // Une erreur dans un formulaire : le message apparaît (la fenêtre grandit en douceur) et le champ à corriger tremble
  function erreur(p, champ) {
    const d = p.closest("dialog"), h = d.offsetHeight; p.hidden = false; if (!bouge()) return;
    const dy = d.offsetHeight - h; if (dy) jouer(d, { translate: `0 ${dy}px` }, { translate: "0 0" }, "--resize-dur");
    jouer(p, { opacity: 0 }, { opacity: 1 }, "--error-dur"); secouer(champ);
  }
  function montrer(m) { clearTimeout(m.fin); if (m.classList.contains("is-open") && bouge()) remplacer(m.firstElementChild); m.hidden = false; void m.offsetWidth; m.classList.add("is-open"); }
  function cacher(m) { clearTimeout(m.fin); m.classList.remove("is-open"); m.fin = setTimeout(() => m.hidden = true, bouge() ? nb("--toast-close") : 0); }
  function fait(b) { clearTimeout(b.fin); b.dataset.state = "done"; b.fin = setTimeout(() => delete b.dataset.state, nb("--done-hold")); }

  return { releve, journee, accueil, monter: (l) => bouge() && monter(l), noter, chiffres, fermer, secouer, erreur, montrer, cacher, fait };
})();
