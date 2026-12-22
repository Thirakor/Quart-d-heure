# Le film de Quart d'heure

`quart-d-heure.mp4` : la vidéo à partager (verticale, 1080×1920, 20 secondes, 60 images par seconde).
Le reste du dossier sert à la refaire ou à la modifier. **Rien ici ne fait partie de l'appli** : on peut supprimer
le dossier `video/` sans rien casser.

- `SHOTS.md` : l'histoire, les plans seconde par seconde, les chiffres de la semaine du film, les mesures.
- `index.html`, `assets/film.css`, `assets/film.js` : le film (le décor, puis le mouvement). Les temps sont tous dans `T`,
  en haut de `film.js` ; les textes sont dans `index.html`.
- `assets/appli.css`, `assets/feuille.js`, `assets/fonds/` : le style, la feuille et les fonds de la **vraie** appli,
  tirés de son code par les deux outils ci-dessous. Ne pas les modifier à la main.
- `outils/capture.cjs` : joue la semaine du film dans la vraie appli (hors ligne) et en tire la feuille et les fonds.
- `outils/appli-css.py` : reprend le style de l'appli depuis son `index.html`.
- `outils/photo.cjs` : photographie le film à des instants donnés, sans le rendre.
- `outils/grain.py` : fabrique le grain, invisible à l'œil, qui évite les anneaux dans le bleu nuit de la fin.

Tout est inventé : Camille Martin, Mme Lambert, l'École des Tilleuls, la Résidence des Lilas, la Boulangerie Morel.

## Refaire le film après un changement de l'appli

Demander à Claude : « Refais le film de Quart d'heure avec le skill ui-motion, le dossier est `video/` ». Les étapes :

```
cp -r <dossier du skill ui-motion>/kit assets/kit && cp assets/brand.css assets/kit/brand.css
mkdir -p assets/kit/fonts && for g in 500 600 700 800; do cp assets/fonts/manrope-latin-$g-normal.woff2 assets/kit/fonts/brand-manrope-latin-$g-normal.woff2; done
node outils/capture.cjs && python3 outils/appli-css.py     # si l'appli a changé
node <skill>/scripts/sound.mjs .                            # pose les sons à partir du mouvement
mkdir -p sound/prises && ffmpeg -y -i assets/sfx/impact-bass-1.mp3 -af "afade=t=out:st=0.25:d=0.75:curve=qsin" -t 1 -ar 48000 sound/prises/impact.wav
node <skill>/scripts/sound.mjs . --sfx-dir sound/prises     # l'impact du logo, écourté : sinon il couvre le dernier « tic »
npx hyperframes@0.10.60 check && node <skill>/scripts/framing.mjs .
npx hyperframes@0.10.60 render --fps 60 --quality delivery --output renders/film.mp4
python3 <skill>/scripts/master_audio.py renders/film.mp4 --target -16.5   # écrit renders/film-master.mp4
cp renders/film-master.mp4 quart-d-heure.mp4
```

- Le `kit/` du skill n'est pas dans ce dépôt public : il n'a pas de licence qui permette de le republier.
- Avec HyperFrames 0.10.60, l'aperçu n'accepte que le lien avec clé qu'il affiche. Les scripts `sound.mjs` et `framing.mjs`
  du skill ne le savent pas encore : dans une copie de `scripts/lib/page.mjs`, ouvrir d'abord `st.studioUrl`.
- Dans `film.js`, cacher un élément avec `autoAlpha`, jamais avec `visibility` : sinon il peut réapparaître sous un parent caché.

## Licences

Polices : Manrope, JetBrains Mono et Feuille Sans (Liberation Sans réduite), licence OFL, textes dans `assets/fonts/`. Mouvement : GSAP 3.15
(licence standard gratuite, https://gsap.com/standard-license). Sons : effets fournis avec HyperFrames (licence Pixabay : usage libre,
sans crédit, mais pas de redistribution en fichiers séparés, donc absents du dépôt : `sound.mjs` les remet). Pas de musique.
