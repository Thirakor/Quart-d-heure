# Quart d'heure

Une appli toute simple pour noter ses **heures de travail** chaque jour et envoyer sa feuille en PDF chaque semaine.
La journée est une feuille quadrillée : **une case = un quart d'heure**, on la remplit au doigt. La pause, c'est ce qu'on laisse blanc.

- Pas de compte. Tout reste **sur le téléphone** : la page ne peut rien envoyer ailleurs (`Content-Security-Policy`).
- Le PDF de la semaine (jours, heures, clients ou lieux, absences, heures sup, signatures) s'envoie ou s'enregistre depuis « Ma semaine », au choix : le récap de la semaine, le détail des jours, ou les deux.
- Récap du mois dans « Ma semaine ».
- Sauvegarde et reprise par fichier dans les réglages (les sauvegardes de la première version marchent aussi).
- S'installe sur l'écran d'accueil et marche sans réseau. **À installer sur iPhone**, sinon Safari peut effacer les heures au bout de quelques semaines.

Fichiers : `index.html` (la page), `style.css` (l'apparence), `app.js` (le fonctionnement), `feuille.js` (le PDF et son aperçu), `installer.html` (fiche d'installation), `sw.js` + `manifest.json` + `icons/` (installation, hors ligne), `lib/` (jsPDF 2.5.1), `fonts/` (Bricolage Grotesque, licence SIL OFL).

- `tests/` + `.github/workflows/tests.yml` : à chaque modification, un robot ouvre l'appli et vérifie qu'elle marche.
- `.github/workflows/securite.yml` : robot de sécurité.
- `CLAUDE.md` : notes de travail, relues automatiquement par Claude.

En ligne : https://thirakor.github.io/Quart-d-heure/
