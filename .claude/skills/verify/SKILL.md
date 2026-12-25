---
name: verify
description: Vérifier que Quart d'heure marche vraiment après une modification (appli, style, PDF, hors ligne) - lance les tests, prend les écrans en photo et les regarde. À utiliser avant de dire « c'est fait » ou de pousser.
---

# Vérifier Quart d'heure

Ne jamais annoncer qu'un changement marche sans l'avoir vu marcher.

## 1. Les tests (environ 1 minute)
```
cd tests && npm ci && npx playwright test
```
Dans une session Claude en ligne, mettre `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` devant et `--trace off` à la fin.
Ailleurs, si le navigateur manque : `npx playwright install chromium`.
- Bug corrigé ou fonction ajoutée : écrire d'abord un test qui échoue, puis le faire passer.
- Un test qui casse signale un vrai problème : corriger l'appli. Ne changer le test que si l'utilisateur a demandé un autre comportement.

## 2. Les captures (quelques secondes), si quelque chose de visible change
```
cd tests && node captures.js
```
(même préfixe `PLAYWRIGHT_BROWSERS_PATH` en ligne). Le script s'arrête en erreur si la page plante, dépasse en largeur ou appelle Internet.
Puis **ouvrir et regarder** dans `tests/test-results/captures/` :
- `planche-clair.png`, `planche-nuit.png`, `planche-petit.png` : texte coupé, bouton caché, contraste, alignement ;
- `pdf-1.png` et les suivantes si `feuille.js` a bougé : totaux justes, rien ne déborde.
Totaux attendus avec les fausses données : mardi 10h, semaine 23h30, 1 absence.
Un écran ou un état que le script ne montre pas : l'ajouter dans `captures.js`.

## 3. Avant de pousser
- Fichier de l'appli modifié : `CACHE` augmenté dans `sw.js` ; nouveau fichier ajouté à `SHELL`.
- Petite retouche : une vérification de ce qui a changé suffit. Données, sauvegarde ou reprise : tout vérifier.

## 4. Le compte rendu
En français simple : ce qui a été vérifié, le résultat, et ce qui **n'a pas pu** l'être.
Le robot utilise Chrome, pas un vrai iPhone : pour l'installation, le partage du PDF, le hors-ligne ou la mémoire de Safari, donner à l'utilisateur le geste exact à essayer sur son téléphone.
