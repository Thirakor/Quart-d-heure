# Quart d'heure — notes pour reprendre le travail

Feuilles d'heures neutres (aucune entreprise en particulier), à proposer en test à des gens de métiers différents.
Née d'une copie de `Thirakor/Mes-heures-Allin` (déc. 2026) dont on a retiré tout ce qui était propre à Allin :
logo, note de frais, récap OT, lecture de photo de fiche OT (Tesseract), format de la feuille papier Allin, « OT », vendredi 16h20.
**Ne rien remettre qui fasse reconnaître une entreprise** (un test le vérifie).

## Façon de travailler
- L'utilisateur n'est pas développeur : réponses en français, simples, en le tutoyant ; textes de l'appli en français, tutoiement.
- Messages de commit en français, qui expliquent le changement pour un non-développeur.
- Travailler sur une branche, pousser, puis **demander avant de fusionner dans `main`** (`main` = site en ligne, GitHub Pages : https://thirakor.github.io/Quart-d-heure/).
- **Montrer avant de faire** : pour un changement visible, envoyer d'abord des captures.
- À chaque changement de fichier de l'appli : augmenter `CACHE` dans `sw.js` (`qdh-vNN`).
- Lancer les tests avant de pousser ; vérifier le rendu du PDF (aperçu ou PDF exporté) quand on y touche.

## Fichiers
- `index.html` : toute l'appli (HTML + CSS + JS). Données dans `localStorage` (`quart-d-heure-v1`), rappels dans `quart-d-heure-rappels`.
- `sw.js` : hors ligne (réseau d'abord, copie gardée au bout de 3 s). `installer.html` : fiche d'installation.
- `lib/` : jsPDF 2.5.1 (listé dans `.github/securite/bibliotheques.txt`). `fonts/` : Manrope + JetBrains Mono (OFL).
- `video/` : le film de présentation (`quart-d-heure.mp4`, vertical, 20 s) et de quoi le refaire (`video/LISEZMOI.md`). Hors de l'appli :
  rien à changer dans `sw.js` quand on y touche. Personnes et clients inventés.

## Données (`localStorage`, une clé par élément)
- `profil` : prenom, nom, entreprise (facultatif, imprimée), matricule (facultatif), journee {start,end}, midi {start,end},
  hebdo (minutes prévues par semaine, 0 = pas d'objectif), jours (1 = lundi … 7 = dimanche), mode ("clients" | "lieu", absent = clients).
- `s_AAAA-MM-JJ` (lundi) : {hebdo} heures prévues de cette semaine seulement (gardé seulement s'il diffère du profil, `hebdoSem`).
- `j_AAAA-MM-JJ` : une journée. `tasks` [{id,start,end,client,ref,desc,traj (minutes),hs (minutes d'heures sup, comprises dans le temps)}],
  `midi` (absent = pause du profil, null = retirée), `absence` (motif), `absDuree` ("jour" | "matin" | "am" | "heures"), `absDe`, `absA`, `ferieTravail`.

## Choix faits (et pourquoi)
- Design « turquoise lagon » (choisi parmi 3 teintes, déc. 2026) : fond liquide (3 taches floues qui dérivent lentement), cartes et barres en verre dépoli,
  dégradé turquoise → bleu (`--a1` #12b5a5, `--a2` #3d7bff) pour les actions et les totaux, corail pour les heures sup, ambre hachuré pour les absences.
  Manrope pour le texte, JetBrains Mono pour les heures. Mode sombre automatique. Logo : carré dégradé, cadran blanc avec un quart rempli (symbole `#qlogo`).
- Barre du bas : Semaine, Aperçu (aperçu du PDF dessiné sur la page), Envoyer (menu de partage du téléphone avec le PDF), Profil.
- Pause midi du profil ajoutée toute seule dès qu'il y a une intervention ; modifiable / retirable jour par jour.
- Heures sup de la semaine : calculées (total moins heures prévues du profil), même chiffre à l'écran et sur le PDF (`weekStats().hs`).
  Le « dont heures sup » d'une intervention est facultatif (repère, non recopié par « Recopier la veille ») ; s'il dépasse le calcul, c'est lui qui compte.
- Nuit : une fin « avant » le début passe minuit (`plage`, `finM`), 14 h au maximum (au-delà = erreur de saisie). La nuit compte entièrement sur le jour
  où elle commence ; chevauchement avec la veille / le lendemain refusé (`voisin`). La pause peut tomber après minuit (`midiPlage`).
- Avis des testeurs : bouton sous la journée, envoyé directement dans la base (`qdh_avis`, voir plus bas) ; si ça échoue, menu de partage. Aucune adresse dans le code, aucune heure jointe.
- iPhone : Safari et l'icône de l'écran d'accueil n'ont pas la même mémoire (vérifié par l'utilisateur le 18 déc. 2026). À la 1re ouverture hors icône, l'installation est donc proposée avant le profil (`iosAvant`) ; ceux qui ont déjà saisi dans Safari passent par une sauvegarde, reprise sur l'accueil (« J'ai déjà une sauvegarde »).
- 1re ouverture : nom, prénom, horaires, et deux questions jamais cochées d'avance : « Où tu travailles ? » (chez des clients / toujours au même endroit)
  et « Tes heures chaque semaine ? » (toujours pareil → heures prévues / ça change → pas d'objectif). Le reste est replié (`#pPlus`).
- « Toujours au même endroit » (née d'une infirmière en EHPAD, déc. 2026) : pas de client, référence ni trajet, à l'écran comme sur le PDF ;
  on saisit des « plages horaires » avec une note facultative (`LIEU`, `nomT`, `titreT`, `sousT`). Pas de liste de métiers : impossible de tous les prévoir.
- Heures prévues d'une semaine : toucher « / 35h » (ou le lien « Indiquer les heures prévues ») ouvre la feuille `hebdoForm`. Compteur jamais coché d'avance : la question vient après la 1re intervention.
- Écran Semaine : la saisie d'abord (« Ajouter » visible sans défiler, un test le vérifie) ; bandeaux d'installation et de compteur sous la journée.
- Heure de fin du profil proposée pour la 1re intervention du jour, sauf si le dernier jour saisi compte plusieurs interventions (`finHabituelle`).
- Récap du mois : carte sous la journée, seulement la semaine où le mois se termine, du 1er au dernier jour. Sans heures sup (elles se comptent à la semaine).
- `VERSION` à changer avec `CACHE` **à chaque mise en ligne** :
  l'appli compare sa `VERSION` à celle du site et propose « Mettre à jour ».
- Absence : motif + Journée / Matin / Après-midi / Heures ; horaires tirés de la journée type et de la pause midi du profil. Non comptée dans le total.
  Une couleur par motif (`absCoul`) : congé ambre, repos violet, RTT vert, récup rose, maladie gris, formation brique ; un autre motif reçoit une couleur fixe tirée de son nom. Même couleur à l'écran et sur le PDF.
- « Recopier la veille » reprend le dernier jour saisi, interventions **ou absence** (congé, repos…), s'il est dans les 7 jours.
- Une intervention qui chevauche une autre est découpée autour d'elle. Jours fériés calculés (non imprimés sauf « J'ai travaillé ce jour »).
- Une référence déjà saisie remet son client et sa description ; les clients déjà saisis sont proposés.
- PDF (`/*PDF-START*/`) : page 1 récap de la semaine (continue sur une page « (suite) » si besoin), puis une page « détail du jour » par jour avec la grille au quart d'heure
  (7h → 19h au moins, élargie si besoin). Couleurs claires pour imprimer en noir et blanc. Police Helvetica (celle de jsPDF).
  Format au choix de l'utilisateur (`profil.pdf` : "tout" | "semaine" | "jours", par défaut "tout"), dans l'aperçu et dans la feuille « Envoyer » ;
  fichier `…_recap.pdf` ou `…_detail.pdf` quand on n'imprime qu'une partie.
  L'aperçu redessine le même PDF sur un canvas (`canvasDoc` : chaque fonction jsPDF utilisée doit y exister).
- Animations : barres qui poussent, totaux qui défilent, semaine qui glisse, interventions en cascade, la nouvelle s'allume,
  glisser du doigt (semaine / jour), formulaires en feuille qui monte du bas (toucher le fond ou tirer vers le bas = Annuler). Coupées si le téléphone demande moins d'animations.

## Compteur de testeurs (Supabase, projet « Bases pannes Valtra » : le forfait gratuit est limité à 2 projets)
- Tout est dans le schéma `quart_d_heure` (non exposé) : table `presences` (une ligne par téléphone et par jour), vue `suivi` (les chiffres en une ligne).
  Pour les chiffres : `select * from quart_d_heure.suivi;` (éditeur SQL de Supabase, ou Claude).
- Avis : table `avis`, fonction `qdh_avis`, créées par `supabase/avis.sql` (exécuté le 18 déc. 2026). Pour les lire : `select * from quart_d_heure.avis order by recu desc;`
- Le compteur n'appelle que deux fonctions : `qdh_passage` et `qdh_oublier`. **Ne jamais y ajouter nom, client, heures ni quoi que ce soit d'autre** sans changer le texte montré à l'utilisateur.
- Choix dans `quart-d-heure-compteur` (`ok`, `id`, `jour`, `oublier`), pas dans la sauvegarde. Rien n'est envoyé avant un choix, ni hors de thirakor.github.io.

## Tests
```
cd tests && npm ci && npx playwright test
```
(Dans une session Claude en ligne : `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers npx playwright test --trace off`.)
Le robot sert les fichiers du dépôt, fixe la date au mardi 10 mars 2026, et n'envoie rien sur Internet.

## Reste à faire / idées
- Rien en attente.
