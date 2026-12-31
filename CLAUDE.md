# Quart d'heure — notes pour reprendre le travail

Feuilles d'heures neutres (aucune entreprise en particulier), à proposer en test à des gens de métiers différents.
**Refaite de zéro le 22 déc. 2026** (l'ancienne version reste dans l'historique git, avant ce changement). Demande de l'utilisateur : juste des heures, saisies tous les jours,
un PDF chaque semaine, une sauvegarde sur le téléphone. Ne pas rajouter de fonctions sans demande.
La première version était née d'une copie de `Thirakor/Mes-heures-Allin` (déc. 2026) dont on a retiré tout ce qui était propre à Allin :
logo, note de frais, récap OT, lecture de photo de fiche OT (Tesseract), format de la feuille papier Allin, « OT », vendredi 16h20.
**Ne rien remettre qui fasse reconnaître une entreprise** (un test le vérifie).

## Façon de travailler
- L'utilisateur n'est pas développeur : réponses en français, simples, en le tutoyant ; textes de l'appli en français, tutoiement.
- Messages de commit en français, qui expliquent le changement pour un non-développeur.
- Travailler sur une branche, pousser, puis **demander avant de fusionner dans `main`** (`main` = site en ligne, GitHub Pages : https://thirakor.github.io/Quart-d-heure/).
- **Montrer avant de faire** : pour un changement visible, envoyer d'abord des captures.
- À chaque changement de fichier de l'appli : augmenter `CACHE` dans `sw.js` (`qdh-vNN`).
- Lancer les tests avant de pousser ; vérifier le rendu du PDF (aperçu ou PDF exporté) quand on y touche.
- **Vérifier avant de dire « c'est fait »** : suivre le skill `verify` (`.claude/skills/verify/`), tests puis captures regardées.
- **Partir de l'objectif** : l'utilisateur dit le résultat voulu, Claude choisit les étapes. S'il manque de quoi savoir que c'est réussi, proposer un critère en une phrase et avancer ; ne poser une question que si le choix change vraiment le résultat.
- **Voir plus grand, sans déborder** : pour un bug, chercher la cause et corriger les cas du même genre, avec un test. Les idées de nouvelles fonctions se proposent à la fin, en une ligne ; elles ne se font pas sans accord.

## Fichiers
- `index.html` (page), `style.css`, `app.js` (données, écrans), `feuille.js` (PDF et aperçu), `installer.html` (fiche d'installation).
- `animations.js` et `animations.css` : tout ce qui bouge, et rien d'autre. Sans eux, l'appli marche pareil (un test le vérifie).
- `sw.js` : hors ligne (réseau d'abord, copie gardée au bout de 3 s). Tout nouveau fichier est à ajouter dans `SHELL`.
- `lib/` : jsPDF 4.2.1 (listé dans `.github/securite/bibliotheques.txt`). `fonts/` : Manrope (OFL), graisses 500, 700 et 800.

## Données (`localStorage`, clé `quart-d-heure-v2`)
- `{ v, profil:{nom, entreprise, type:[[début,fin],…], hebdo, pdf}, jours:{AAAA-MM-JJ:{b:[{id,d,f,l,n}], abs:{m,q}}}, prevu:{lundi:minutes}, envois:{lundi:{le,sig}}, encres:[lieux] }`
- Heures en minutes depuis minuit ; après minuit, elles dépassent 1440 et comptent sur le jour où la nuit a commencé (un morceau après la pause peut même *commencer* après 1440).
- `l` = client ou lieu, `n` = note, `abs.q` = "jour" | "matin" | "am" | "". `sig` : empreinte de la semaine, pour dire « modifiée depuis l'envoi ».
- `nettoyer()` vérifie tout ce qui est lu (téléphone ou fichier). `depuisV1()` reprend la première version (`quart-d-heure-v1`, jamais effacée) et ses sauvegardes : ne pas l'enlever.
- Toute modification passe par `changer()` (enregistre, et propose « Annuler »). « Annuler » ne vaut que pour la dernière : la modification suivante le retire (il effaçait aussi ce qui avait été saisi entre-temps).

## Choix faits (et pourquoi)
- **Saisie en tableau** (23 déc. 2026) : une ligne par plage (début, fin, client ou note, durée), une frise au-dessus, « Ajouter des heures » ouvre le formulaire, toucher une ligne la modifie.
  La refonte se remplissait au doigt sur une feuille quadrillée : **refusé par la testeuse, « pas intuitif »**, retiré. Ne pas remettre de saisie par glissement. Le look bleu, lui, plaît : le garder.
- Heures du formulaire : un menu (toutes les heures, au quart d'heure), **pas de boutons plus / moins** (trop long, demandé par l'utilisateur). Si le début dépasse la fin, la fin suit (`suivre`).
- Journée habituelle (accueil et réglages) : on indique **la journée, puis la pause** (« De 8h15 à 17h15, pause de 12h15 à 13h30 »). Demander le matin puis l'après-midi a piégé l'utilisateur. Les données restent en deux plages (`profil.type`).
- « Aujourd'hui » apparaît **à gauche** du titre : à droite, il poussait la flèche « semaine suivante » et se retrouvait sous le doigt au deuxième appui. Les flèches ne doivent pas bouger.
  Sous 390 px de large, le bouton devient « Auj. » : sinon le titre passe sur quatre lignes et tout descend.
- Jour vide : « Journée habituelle » et « Comme la veille » le remplissent en une touche (`raccourcis`).
- **Pas de notion de pause** : la pause, c'est le blanc entre deux plages (la ligne « Pause » du tableau est calculée).
- On ne passe jamais par-dessus des heures déjà prises, y compris la veille / le lendemain (`occupe`).
- **Design « lumière de l'ancienne »**, choisi par l'utilisateur (22 déc. 2026) sur deux propositions : fond éclairé turquoise / bleu / violet, vrai noir la nuit, dégradés, une jauge par jour, barre du bas en pilule.
  Le premier look de la refonte (aplats pastel sur bleu marine, quadrillage de tableau, liens soulignés) a été jugé « dépassé », surtout en mode nuit. Toujours vérifier les deux modes.
- Encres (`--g0` à `--g6`) : turquoise-bleu sans client (jamais donné à un client), puis violet, rose, vert, ardoise, brun, fuchsia selon l'ordre d'arrivée des clients (`encres`) ; elles reviennent au septième.
  Toucher le fond d'une fenêtre où l'on a changé quelque chose ne la ferme plus (`quitter`) : la saisie était perdue. Champs entourés d'un trait fin (`--contour`). Orange hachuré : absence. Mode sombre automatique.
- PDF : `Feuille.dessiner()` rend une liste de rectangles, cadres, traits et textes ; le PDF et l'aperçu (SVG) viennent de cette même liste. Une page A4 pour la semaine, la suite si besoin,
  puis une page par jour (`pageJour`, la journée à gauche, la liste à droite). Choix à trois boutons dans « Ma semaine » : Les deux / Récap semaine / Détail des jours (`profil.pdf`, "tout" par défaut).
  Remplacé un temps par une case à cocher, **redemandé par l'utilisateur** : ne plus l'enlever.
- Le PDF est **en liste, sobre, un seul bleu** (mise en page de la première version). Un essai avec cases et couleurs par client a été refusé par l'utilisateur : « trop chargé ».
- Récap du mois dans « Ma semaine » (`recapMois`) : du 1er au dernier jour, sans heures sup ; deux lignes si la semaine est à cheval sur deux mois.
  Retirés pendant la refonte puis **redemandés par l'utilisateur** (22 déc. 2026), comme les pages par jour : ne plus les enlever.
- Écrans peu hauts (640 px et moins, dont l'iPhone SE dans Safari) : « Ma semaine » est resserrée pour que le choix du PDF se voie en entier sans défiler, même sur deux mois (un test le vérifie).
- Icône (26 déc. 2026) : **le « Q horloge »** (Q blanc dont la queue est une aiguille, dégradé turquoise-bleu), choisi par l'utilisateur parmi six. Pour le téléphone et la fiche d'installation seulement.
- Accueil : pas de logo (l'utilisateur n'aimait pas), mais la journée habituelle dessinée en direct (`dessinerAffiche`, avec la même frise et le même tableau que l'appli).
- iPhone : Safari et l'icône de l'écran d'accueil n'ont pas la même mémoire, donc l'installation est proposée avant la première saisie.
- Heures sup = total moins heures prévues (réglages, ou semaine par semaine dans « Ma semaine »). Absences non comptées. Jours fériés affichés, calculés.

## Animations (23 déc. 2026)
- Demande de l'utilisateur, avec les mouvements gratuits de **transitions.dev** (usage libre, y compris dans une appli vendue ; ne pas y copier les « Pro »).
- `afficher()` redessine l'écran comme avant : `anim.releve()` note ce qui était affiché juste avant, puis anime ce qui a changé. On **va** ailleurs : le contenu glisse dans ce sens ;
  on **modifie** : la ligne s'ouvre ou se replie, la frise et la jauge se remplissent, les chiffres du total tournent. Ne rien animer d'autre : ça doit rester discret.
- Durées et courbes : les variables en haut de `animations.css` (le JS les relit). Tout est coupé si le téléphone demande de réduire les animations.
- Fermer une fenêtre : toujours `anim.fermer(d)`, jamais `d.close()`. Elle ne répond plus pendant qu'elle redescend (double appui sur « Supprimer »).
- Le total : le vrai texte est juste tout de suite ; les chiffres qui tournent sont un décor posé dessus, puis retiré.
- iPhone : poser la courbe sur l'image de départ (`jouer`), pas sur l'animation entière, sinon Safari l'ignore.

## Fiabilité (31 déc. 2026, `tests/fiabilite.spec.js`)
- Heures prévues changées dans les réglages : les semaines **déjà envoyées** gardent l'ancienne valeur (`prevu`), sinon leurs heures sup changeaient après coup.
- `changer()` rend faux si rien n'a pu être enregistré : ne pas afficher de message de réussite dans ce cas.
- Partage refusé par le téléphone : le PDF est enregistré et on dit de le joindre. Deuxième appui pendant un partage : rien n'est marqué envoyé.
- Fenêtre restée ouverte la veille : fermée au retour, sauf si une saisie est commencée.
- PDF : lettres hors d'Europe de l'Ouest remplacées par la même sans signe (`Feuille.lettres`). Limite connue : un nom en arabe ou en cyrillique ne s'imprime pas.
- Site en panne (erreur 5xx) : `sw.js` rend la copie gardée.
- Fiche iPhone : « Partager » est derrière les trois points dans les Safari récents (vérifié sur support.apple.com).

## Ancien compteur de testeurs et avis (Supabase)
- L'appli n'envoie plus rien (la page l'interdit : `connect-src 'self'`). Le schéma `quart_d_heure` (projet « Bases pannes Valtra ») et `supabase/avis.sql` existent toujours ; ne rien supprimer sans demander.

## Tests
```
cd tests && npm ci && npx playwright test
```
(Dans une session Claude en ligne : `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers npx playwright test --trace off`.)
`node captures.js` prend les écrans et le PDF en photo (voir le skill `verify`).
Le robot sert les fichiers du dépôt, fixe la date au mardi 10 mars 2026, et n'envoie rien sur Internet.
