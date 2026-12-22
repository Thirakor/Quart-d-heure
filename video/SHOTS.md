# Découpage : film « Quart d'heure » (1080×1920, vertical, 60 images/s)

À regarder sur un téléphone (~390 px de large), souvent sans le son.

Histoire : **« Lundi, tu as fait combien d'heures ? » → on note le vendredi au quart d'heure → les heures sup se calculent
toutes seules → la feuille sort en PDF → et lundi, c'était 7h30.** La question du début a sa réponse à la fin.

Banned: l'appli entière au milieu à ×1 pendant plus d'un plan · un fondu entre deux écrans · un logo qui apparaît en fondu
sur un fond plat · une fausse interface (tout vient du vrai code de l'appli) · une flèche ou un curseur de souris sur un
téléphone · un chiffre qui ne vient pas de la semaine du film · un visage, une entreprise ou un client réels · une musique
fabriquée par le code.

## Direction artistique : celle de l'appli

| | |
|---|---|
| Fond | le « liquide » pâle de l'appli (#eef2f9, taches turquoise, bleue et lilas) ; il passe au bleu nuit de son mode sombre pour la fin : c'est vendredi soir, c'est fini |
| Couleurs | dégradé turquoise → bleu (#12b5a5 → #3d7bff) pour ce qui agit et ce qui compte ; corail pour les heures sup, comme dans l'appli |
| Lettres | Manrope 800, serrée, encre, calée à gauche sur le bord du téléphone, avec la vraie apostrophe (’) dans les grands titres ; heures en JetBrains Mono, comme dans l'appli |
| Motif | **le quart** : l'aiguille du logo rembobine (la question), balaie l'écran (passage à l'appli), se règle par crans de 15 min (la saisie), puis se pose en un quart d'heure (le logo) |
| Procédé | **la réponse se décolle** : « +2h15 sup », la feuille, puis « 7h30 » sortent de leur support et viennent vers toi |

## Les chiffres (une seule semaine, jouée dans la vraie appli)

Camille Martin (inventée), semaine 3, du 18 au 24 janvier 2027, 35h prévues. Lundi 7h30 · mardi 7h15 · mercredi 7h00 ·
jeudi 7h15 · vendredi matin 4h00 = **33h00**. Le film ajoute vendredi 13:00 → 17:15 chez Mme Lambert = **4h15** :
vendredi 8h15, semaine **37h15**, soit **+2h15 sup**. La feuille est celle que l'appli dessine pour cette semaine.

## Les plans

Échelle ×S × point visé. Repères « x, y » en points de l'appli (écran de 362×722) ; « mm » sur la feuille A4.
Les temps sont ceux de `T`, en haut de `assets/film.js`.

| t (s) | Cadre : échelle × point visé | Action (qui fait quoi) | Caméra | Ce que ça change | Son (type @ t) |
|---|---|---|---|---|---|
| 0.00-0.36 | « Lundi, » seul en ×1.6 en haut, le grand cadran du logo en bas (960 px, coupé par le bord) | le cadran est là, son quart en haut à droite | le mot avance (×1.6 → ×1.66), le cadran gonfle doucement | une question commence | — |
| 0.36-2.20 | la question entière, 150 px, calée à gauche | « Lundi, » va à sa place, « tu as fait / combien / d'heures ? » arrivent un mot après l'autre ; le quart recule quatre fois | le texte monte de 14 px, le cadran gonfle jusqu'à ×1.06 | on remonte le temps, on ne sait plus | `tick` @ 0.67, 1.05, 1.43, 1.81 |
| 2.20-2.98 | du cadran à tout l'écran | le quart grandit et balaie l'écran comme une horloge ; l'appli est derrière lui | balayage d'horloge, `power2.inOut`, coupé avant qu'il ralentisse | la question est balayée | `whoosh` @ 2.25 |
| 2.98-3.80 | ×2.9 sur « Fin » (271, 246), le reste éteint | l'heure tourne par crans : 16:30 → 16:45 → 17:00 → 17:15 | dérive vers le haut | 17:15, au quart d'heure | `tick` @ 3.04, 3.23, 3.42 |
| 3.80-5.40 | ×1.15, le téléphone sous le titre | « Au quart d'heure près. » monte au-dessus du téléphone | recul 0.7 s `expo.out`, flou 6 → 0, puis dérive | « 4h15 de travail » apparaît | `pop` @ 4.06 |
| 5.40-6.66 | ×1.4 sur « Client » (181, 346), le reste à 0.32 | le doigt touche le champ, puis « Mme Lambert » dans les clients déjà connus | zoom engagé 0.65 s `expo.out` | les suggestions montent, puis le champ est rempli | `key` @ 5.65, 6.58 |
| 6.66-7.38 | ×1.2, toute la saisie ; seuls les heures, le client et le bouton sont allumés | le doigt descend et enregistre | descente 0.5 s `power2.inOut` | le bouton s'enfonce | `key` @ 7.28 |
| 7.38-8.28 | ×1.4 sur la nouvelle ligne (181, 371) | la saisie redescend, la ligne se pose dans la journée | suit la descente, 0.52 s `expo.out`, puis dérive | « Mme Lambert 4h15 », journée 4h00 → 8h15 | `pop` @ 7.52 |
| 8.28-9.80 | ×1.15, le téléphone sous le titre | la page remonte en haut ; « Tes heures sup ? » monte | défilement et recul 0.72 s `expo.out`, flou 7 → 0 | le total de la semaine attend : 33h00 | — |
| 9.80-11.85 | ×1.8 sur le total (181, 250), le reste à 0.1 | le total compte 33h00 → 37h15, la barre se remplit et vire au corail | zoom éclair (6 images `power3.in`), flou 0 → 10 → 0, puis se pose et dérive | « +2h15 sup » se décolle de sa ligne et grossit | `whoosh` @ 9.78, `pop` @ 10.62 |
| 11.85-13.15 | ×1.4 sur « Envoyer » (181, 480) | la feuille d'envoi monte ; « Ta feuille ? » en blanc sur l'appli assombrie ; le doigt touche Envoyer | plongée 0.52 s `power2.inOut`, flou 0 → 8 → 0 ; la semaine s'éteint pendant que la feuille d'envoi monte | le bouton s'enfonce | `key` @ 13.05 |
| 13.15-14.90 | ×1.3 sur la feuille, qui sort du haut du téléphone | le téléphone « imprime » la vraie feuille de la semaine | remontée 0.72 s `power2.inOut`, flou 0 → 12 → 0 | la feuille est là, « PDF prêt » se coche | `whoosh` @ 13.19, `notify` @ 13.99 |
| 14.90-16.95 | ×2.85 (10,3 px/mm) sur la page de lundi (54, 71 mm) ; sa grille reste en couleurs, ses petits textes s'effacent | la première page file avec son encre, celle de lundi est dessous ; son total se décolle | poussée 0.72 s `expo.out`, puis dérive | « Lundi 18 janvier 2027 : 7h30 », la réponse du début | `whoosh` @ 14.92 (léger), `pop` @ 15.42 |
| 16.95-17.70 | la case « 7h30 », sur l'axe gauche | la case se plie en carré et devient le logo ; la nuit s'ouvre derrière | iris 0.5 s `power2.out` | il ne reste que la marque | `impact` @ 17.38 |
| 17.70-20.60 | carton de fin, texte à gauche, le grand cadran du début en bas, éteint | nom, promesse, adresse montent ; le quart se pose dans le logo et dans le grand cadran | respire jusqu'à ×1.045, `none`, jusqu'à la dernière image | où aller | `tick` @ 18.62 |

Coutures, jamais deux fois la même de suite : balayage d'horloge · recul · zoom engagé · suivi de la descente · défilement ·
zoom éclair · plongée · sortie de la feuille · page qui file · la case devient le logo + iris.

## Hors des boutons des réseaux

Tous les textes de l'histoire partent du même axe, à 120 px du bord gauche, et tiennent dans la zone libre de TikTok, Reels et
Shorts (à quelques pixels près). Débords voulus, marqués `data-frame-ok` : l'en-tête et la barre de l'appli, les champs
facultatifs de la saisie, le titre de la journée, les jours de la semaine, la page 1 de la feuille. Ce sont les bouts de
téléphone et de papier coupés par le cadre, jamais un texte à lire.

## Écarts assumés avec la vraie appli

- Le total de la semaine attend 33h00 pendant « Tes heures sup ? », puis compte : dans l'appli il compte dès l'enregistrement.
- Le message « PDF prêt : envoie-le, imprime-le ou enregistre-le » est raccourci en « PDF prêt », sinon il est illisible.
- L'heure de fin défile dans sa case comme une roue : c'est une image du choix par quarts d'heure. Dans l'appli, le
  téléphone ouvre sa propre liste des heures.

## Avertissements des contrôles, lus et gardés

- Mots trop brefs : les crans 16:30, 16:45, 17:00 (c'est un compteur), les clients proposés (un seul compte, « Mme Lambert »),
  les lignes de la page 1 quand elle file (elles étaient là depuis une seconde).
- Texte plus petit que le plancher : la feuille vue de loin. C'est un document qu'on reconnaît, pas un texte à lire.
- Contraste : les petits textes gris de l'appli, repris tels quels, et ceux que le film éteint exprès.

## Mesures du film rendu

| Mesure | Résultat | Limite |
|---|---|---|
| Images fixes | 4,5 % | 10 % |
| Plus long arrêt | 0,12 s | 0,3 s |
| Écrans vides entre deux plans | aucun | aucun |
| Plus long moment sans grand texte | 1,4 s | 2,5 s |
| Du plan le plus large au plus serré | ×4,2 | ×2 au moins |
| Mots coupés par le bord ou sous les boutons des réseaux | aucun | aucun |
| Sons | 22 effets, chacun 15 à 20 ms après son image, tous audibles | 45 ms |
| Niveau du son | −16,9 LUFS, crête −1,1 dBTP | −17 à −13, −1 |

Le son est mesuré, pas écouté. Pas de musique : aucune source libre de droits sous la main, et on n'en fabrique pas par le code.
