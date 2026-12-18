# Quart d'heure

Une appli toute simple pour remplir ses **feuilles d'heures**, au quart d'heure, et les envoyer chaque semaine en PDF.
Pas de compte, pas d'abonnement. Le nom, les clients et les heures restent sur le téléphone.

- Les données restent **sur le téléphone de chacun** (stockage du navigateur).
- Installable sur l'écran d'accueil, marche sans réseau. **À installer** : sur iPhone, un site non installé peut perdre ses données après quelques semaines sans être ouvert ; l'appli affiche un bandeau qui explique comment faire.
- La page s'interdit elle-même d'envoyer quoi que ce soit ailleurs que sur son site et vers la base du compteur et des avis (`connect-src`).
- **Compteur de testeurs** (refusable) : une fois par jour, un numéro tiré au hasard, « iPhone » ou « Android » et la version. Effacé après 6 mois, ou dès que la personne refuse.
- **Avis** : envoyé seulement quand la personne touche « Envoyer » (ce qu'elle écrit, « iPhone » ou « Android », la version). Effacé après un an.
- **Récap du mois** : total des heures, affiché la semaine où le mois se termine.
- PDF de la semaine : une page de récap (tableau jour par jour, totaux, heures sup, absences, trajets, signatures), puis une page par jour avec la grille au quart d'heure. Envoi, impression ou enregistrement depuis le téléphone.
- Sauvegarde / restauration par fichier dans « Profil ».

Fichiers : `index.html` (l'appli), `installer.html` (fiche d'installation à imprimer, ouverte depuis « Profil »), `sw.js` + `manifest.json` + `icons/` (installation, hors ligne), `lib/` (jsPDF 2.5.1), `fonts/` (Manrope et JetBrains Mono, licence SIL OFL).
Le dossier est autonome : il peut être copié tel quel sur un autre hébergement.

- `tests/` + `.github/workflows/tests.yml` : tests automatiques. À chaque modification envoyée sur GitHub, un robot ouvre l'appli avec de fausses données et vérifie : profil, saisie, pause midi, chevauchement, heures sup, absences, jours fériés, PDF, aperçu, import, sécurité.
- `.github/workflows/securite.yml` : robot de sécurité (clés oubliées, failles connues des bibliothèques, protection de la page, analyse du code).
- `CLAUDE.md` : notes de travail (choix faits, façon de travailler), relues automatiquement par Claude.

En ligne : https://thirakor.github.io/Quart-d-heure/
