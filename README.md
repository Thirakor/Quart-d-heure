# Quart d'heure

Une appli toute simple pour noter ses **heures de travail** chaque jour et envoyer sa feuille en PDF chaque semaine.
La journée est un tableau : **une ligne par plage d'heures** (début, fin, client ou note, durée), au quart d'heure près. La pause, c'est le blanc entre deux lignes.

- Pas de compte. Tout reste **sur le téléphone** : la page ne peut rien envoyer ailleurs (`Content-Security-Policy`).
- Le PDF de la semaine (jours, heures, clients ou lieux, absences, heures sup, signatures) s'envoie ou s'enregistre depuis « Ma semaine », au choix : le récap de la semaine, le détail des jours, ou les deux.
- Récap du mois dans « Ma semaine ».
- Sauvegarde et reprise par fichier dans les réglages (les sauvegardes de la première version marchent aussi).
- S'installe sur l'écran d'accueil et marche sans réseau. **À installer sur iPhone**, sinon Safari peut effacer les heures au bout de quelques semaines.

Fichiers : `index.html` (la page), `style.css` (l'apparence), `app.js` (le fonctionnement), `feuille.js` (le PDF et son aperçu), `animations.js` + `animations.css` (les mouvements, d'après [transitions.dev](https://transitions.dev)), `installer.html` (fiche d'installation), `sw.js` + `manifest.json` + `icons/` (installation, hors ligne), `lib/` (jsPDF 4.2.1), `fonts/` (Manrope, licence SIL OFL).

- `tests/` + `.github/workflows/tests.yml` : à chaque modification, un robot ouvre l'appli et vérifie qu'elle marche.
- `.github/workflows/securite.yml` : robot de sécurité.
- `CLAUDE.md` : notes de travail, relues automatiquement par Claude.

En ligne : https://thirakor.github.io/Quart-d-heure/
