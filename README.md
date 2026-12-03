# Portfolio — Andriamihaja Ranaivoson (univers JoJo, Nancy)

Mini site portfolio (4 pages) dans l'ambiance de la **Partie 4 de JoJo's Bizarre Adventure** :
couleurs pastel/néon, onomatopées japonaises (ゴゴゴ, ドドド), fiche de Stand…
et surtout une **transition où l'écran se fissure et vole en éclats** à chaque changement de page.

Aucun framework, aucune installation : HTML + CSS + JavaScript « vanilla ».

---

## 1. Lancer le site

**Option la plus simple** : double-cliquer sur `index.html`.

**Option recommandée** (plus proche d'un vrai hébergement) : lancer un petit serveur local
depuis le dossier du projet, puis ouvrir http://localhost:8000.

```bash
python3 -m http.server 8000
```

ou, avec Node.js :

```bash
npx serve .
```

Avec VS Code, l'extension **Live Server** fait la même chose (clic droit → *Open with Live Server*).

## 2. Structure des fichiers

```
portfolio-morioh/
├── index.html      ← Accueil (hero + ゴゴゴ)
├── profil.html     ← "Fiche de Stand" : bio + graphique radar de compétences
├── projets.html    ← cartes de projets
├── contact.html    ← formulaire (démo) + liens
├── css/
│   └── style.css   ← tout le style, commenté par sections
└── js/
    ├── transition.js  ← la transition "break down" (le cœur du projet)
    └── effects.js     ← ゴゴゴ, graphique de Stand, formulaire
```

## 3. Personnaliser

| Quoi | Où |
|---|---|
| Images et logos des projets | Voir **[IMAGES.md](IMAGES.md)** : formats, tailles et noms de fichiers |
| Ta photo | Mettre `img/photo.jpg` et remplacer le `<span>AR</span>` du portrait dans `profil.html` par `<img src="img/photo.jpg" alt="">` |
| Couleurs | Variables en haut de `css/style.css` (`--pink`, `--teal`…) |
| Notes du graphique (A → E) | Attribut `data-stats` dans `profil.html` |
| Ajouter un projet | Copier un bloc `<article class="project">` dans `projets.html` |
| Nombre d'éclats | `COLS` et `ROWS` en haut de `js/transition.js` |
| Nombre de ゴ | Attribut `data-menacing="8"` sur un élément |

> 💡 Le header et le footer sont copiés dans chaque page. C'est normal pour un site statique
> simple ; plus tard tu pourras éviter cette répétition avec un générateur (Eleventy, Astro)
> ou un framework (React, Vue).

---

## 4. Comment marchent les transitions ?

| Navigation | Effet |
|---|---|
| Vers une autre page | **La page se brise** : fissures en toile d'araignée autour du clic, puis les morceaux de la vraie page tombent dans le vide. Le vide s'ouvre ensuite en cercle sur la nouvelle page. |
| Retour à l'accueil | **Crazy Diamond** : rafale de « ドラ », la page actuelle casse, puis les morceaux de la page d'accueil reviennent un par un et se recollent. |

### Le problème
Sur un site à plusieurs pages, le navigateur **efface** la page au clic. On découpe donc
chaque transition en deux moitiés : la page A joue la casse, pose un drapeau dans
**`sessionStorage`** (qui survit au changement de page), puis la page B lit ce drapeau et
termine l'animation.

### Casser la VRAIE page : l'astuce des copies
Une page web ne se « photographie » pas facilement. À la place :

1. **Géométrie de vitre brisée** (`makeGlass`) : des rayons partent du point d'impact et sont
   coupés par des anneaux de plus en plus espacés. Chaque case devient un éclat, et les cases
   voisines partagent leurs points, donc il n'y a aucun trou.
2. **Chaque éclat contient une copie de la page** (`element.cloneNode(true)`), décalée pour que
   le bon morceau tombe pile dans la case. Elle est découpée avec **`clip-path: polygon()`**.
   Tous les éclats réunis reforment la page au pixel près.
   📖 https://developer.mozilla.org/fr/docs/Web/CSS/clip-path
3. **Optimisation** (`prune`) : copier une page longue 40 fois coûterait trop cher. On
   remplace dans la copie tout ce qui est hors de l'écran par une coquille vide de même hauteur.
4. **Animation en 2 temps** avec la Web Animations API (`element.animate`) : d'abord une
   *fissure* (chaque morceau bouge de 2 à 6 px pendant que les fissures se dessinent), puis la
   *chute* (gravité, rotation 3D `rotateX/rotateY`, reflet de verre). Les morceaux proches de
   l'impact tombent en premier.
   📖 https://developer.mozilla.org/fr/docs/Web/API/Element/animate
5. **Raccord invisible** : la page A finit sur le « vide » sombre, et la page B commence sur le
   même vide (classe `.arriving` posée par le script du `<head>` avant l'affichage). Ensuite
   un masque circulaire (`mask` + variable animée avec `@property`) ouvre le vide sur la page.

### Le « shader » des morceaux cassés
Un vrai *shader* s'écrit en **GLSL** pour **WebGL** : un petit programme exécuté par la carte
graphique sur chaque pixel. Ici on obtient un effet du même genre sans WebGL, avec un
**filtre SVG** (`SHADER_SVG` dans `transition.js`) appliqué aux morceaux :
1. `feColorMatrix` sépare les canaux Rouge, Vert et Bleu ;
2. `feOffset` décale le Rouge à droite et le Bleu à gauche ;
3. `feBlend mode="screen"` les recombine → **aberration chromatique** (l'image qui se dédouble au choc).

Par-dessus, un calque `.shard__holo` (dégradé rose/turquoise + trame manga, `mix-blend-mode: overlay`)
donne le reflet « verre holographique ».

⚡ **Performance** : le filtre est posé sur `.shard__fx`, qui a la taille du morceau et ne bouge
pas à l'intérieur. Le navigateur le calcule **une seule fois**, puis déplace l'image obtenue
(le morceau entier est animé avec `transform`). Un filtre sur un élément qui change à chaque
image serait recalculé 60 fois par seconde.
📖 https://developer.mozilla.org/fr/docs/Web/SVG/Element/filter

### Retour à l'accueil : la reconstruction « Crazy Diamond »
Dans la Partie 4, Crazy Diamond répare tout ce qu'il frappe. Sur l'accueil (`rebuildHome`),
on fabrique les éclats de la page d'accueil **dans leur position « tombée »**, puis on les
anime vers leur place, comme un film rembobiné :
- `fill: "backwards"` : pendant son délai d'attente, chaque morceau reste dans sa position cassée ;
- les derniers tombés reviennent en premier (délai selon l'anneau) ;
- une courbe avec un léger dépassement donne le « clac » du morceau qui se recolle ;
- ensuite, les fissures roses se « dé-dessinent » (`stroke-dashoffset` de 0 à -1), des ♥
  apparaissent et un anneau de soin termine l'effet.

### Pièges gérés (bons réflexes)
- **Copies propres** : les `id` sont retirés (un id doit être unique) et les animations sont
  coupées dans les copies (`.page-clone * { animation: none }`).
- **En-tête collant** : dans la copie, il est replacé en haut de l'écran même si on a défilé.
- **On attend `DOMContentLoaded`** avant la reconstruction : `effects.js` a alors fini de
  construire la page (ゴゴゴ, graphique…), donc les copies sont complètes.
- **Bouton « Précédent » (bfcache)** : le navigateur peut restaurer la page en plein effet ;
  l'événement `pageshow` nettoie. 📖 https://web.dev/articles/bfcache
- **Liens non interceptés** : `target="_blank"`, Ctrl/Cmd+clic, `mailto:`, sites externes, ancres `#`.
- **Accessibilité / thème sobre** : avec « réduire les animations » ou le thème sobre, simple fondu.

## 5. Deux univers : JoJo et Haikyū (+ avertissement épilepsie)

**À la première visite**, un écran demande : « Êtes-vous sensible aux flashs lumineux ? »
- **Oui** → univers **Haikyū** : noir et orange, **aucun flash**.
- **Non** → univers **JoJo** : flashs, inversions de couleurs, tremblements.

Le choix est mémorisé dans `localStorage`. Si le système demande déjà moins d'animations
(`prefers-reduced-motion`), « Haikyū » est mis en avant. Le bouton en haut à droite permet de
changer d'univers à tout moment. 📖 Règle WCAG 2.3.1 :
https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold

### L'univers Haikyū : la passion comme fil conducteur
Une passion peut être éphémère ou durer toute une vie, être un simple jeu ou un projet immense :
c'est ce qu'on aime et qu'on partage qui forge notre personnalité et nos relations. Dans cet
univers, **aucune référence à JoJo ni à la musique** :
- **飛べ** (*tobe*, « envole-toi ! »), écrit à la verticale avec une police pinceau (Yuji Syuku,
  chargée uniquement pour ces deux caractères grâce au paramètre `text=` de Google Fonts) ;
- la phrase **« 敗者たちよ、明日は何者になる？ »** (« Vous, les perdants d'aujourd'hui… que
  deviendrez-vous demain ? ») ;
- le découpage manga reste, mais sobre : trait fin, noir et orange ;
- **projets en catalogue**, sans gacha, dans un découpage de planche de match : une grande case
  panoramique, puis deux cases en diagonale, puis trois cases serrées (`:nth-child(6n+…)`) ;
- **transitions** : un **envol de plumes de corbeau** (inspiré de la scène du corbeau dans l'anime).
  Au départ, les plumes jaillissent du point du clic vers la caméra (profondeur avec `scale`) et
  l'écran se fond dans le noir. Leurs positions sont gardées dans `sessionStorage`, et à l'arrivée
  elles reprennent exactement là où elles étaient. Chacune a ensuite son propre comportement (chute,
  suspension, tournoiement ou éloignement) pendant que la nouvelle page apparaît en fondu.

**Technique** : les éléments `.only-jojo` sont cachés en mode Haikyū, et les `.only-hq` n'existent
qu'en mode Haikyū. C'est le même HTML, et deux textes selon l'univers.

**Pour changer l'univers par défaut** : `data-style="jojo"` ou `"haikyuu"` sur `<html>`.

## 6. Les modales « apparition de Stand »

Sur la page Projets, **« Ouvrir le dossier »** affiche le détail dans une fenêtre :

- L'élément natif **`<dialog>`** ouvert avec `showModal()` gère seul le focus, la touche Échap
  et le voile (`::backdrop`). 📖 https://developer.mozilla.org/fr/docs/Web/HTML/Element/dialog
- Le détail de chaque projet est rangé dans un **`<template>`** à l'intérieur de sa carte :
  invisible sur la page, il est copié dans la modale au clic.
  📖 https://developer.mozilla.org/fr/docs/Web/HTML/Element/template
- Animation JoJo : le panneau surgit flou et surexposé, puis se stabilise avec un rebond.
  Une aura pulse autour et « スタンド!! » apparaît. Thème sobre : un simple fondu.
- Fermeture animée : on joue l'animation de sortie **puis** on appelle `dialog.close()`.
  Un `setTimeout` sert de sécurité si l'animation est désactivée.

## 7. Le motion design

Toutes les animations suivent quatre règles de base :

1. **N'animer que `transform`, `translate`, `scale`, `rotate` et `opacity`.** Ces propriétés
   sont calculées par la carte graphique, sans recalcul de la mise en page : c'est fluide.
2. **Une seule famille de courbes d'accélération**, rangée dans des variables (`--ease-out`,
   `--ease-punch`, `--ease-in`). C'est ce qui donne au site un « caractère » cohérent.
   À tester sur https://cubic-bezier.com
3. **Des décalages en cascade (stagger)** plutôt que tout en même temps : chaque élément
   reçoit un numéro `--i`, et son délai vaut `base + i × 70 ms`.
4. **Respecter `prefers-reduced-motion`** : tout est coupé pour les personnes sensibles au mouvement.

| Effet | Technique | Où regarder |
|---|---|---|
| Entrée de page en cascade, titre qui « s'écrase » | `@keyframes` + `--i` | CSS 10.a, `effects.js` 6.a |
| Cartes qui montent au défilement, sans JS | Scroll-driven animations (`animation-timeline: view()`) | CSS 10.b |
| Inclinaison 3D qui suit la souris | `perspective()` + `rotateX/Y` pilotés par variables CSS | CSS cartes, `effects.js` 6.b |
| Lignes de vitesse qui tournent au survol | `@property` (variable d'angle animable) dans un `repeating-conic-gradient` | CSS cartes |
| « ドン! » au clic | élément créé en JS, animé en CSS puis supprimé | CSS 10.c, `effects.js` 6.c |
| Flash blanc à l'impact | calque blanc qui s'efface en 0,3 s | CSS 10.d, `transition.js` |
| Notes du Stand une par une | délai `--k` sur chaque lettre SVG | CSS 10.e |
| Changement de thème en fondu | View Transitions API (`document.startViewTransition`) | `effects.js` 3 |

💡 **Piège rencontré** : une animation avec `fill: both` garde ses valeurs finales et
**bloque** les autres règles sur la même propriété. Les cartes animent donc `translate` à
l'entrée et `scale` au survol : deux propriétés séparées, aucun conflit.

📖 Pour aller plus loin : https://developer.mozilla.org/fr/docs/Web/CSS/CSS_animations ·
https://web.dev/articles/animations-guide

## 7 bis. Mise en page « planche de manga » et menu « gacha »

**Cases en trapèze.** Chaque `.panel` est découpé par `clip-path: polygon()` à partir de
8 variables CSS (`--a` à `--h`) qui décalent ses 4 coins. Exemple pour un bord droit en diagonale :
```css
.cut-hero { --c: 70px; }   /* le coin haut-droit rentre de 70 px */
```
**Contour noir.** La case entière est noire (`background: var(--ink)`), et un `::before` de
même forme, rentré de 4 px (`--bw`), peint le papier par-dessus. Le trait noir est simplement
ce qui dépasse.

**Gouttières en diagonale.** Deux cases voisines ont des bords **parallèles** (même pente),
donc l'espace entre elles (le `gap` de la grille) forme une bande inclinée, comme dans un manga.

**Menu gacha.** Ce sont des tuiles en parallélogramme, avec un reflet qui balaie en boucle
(`::after` + `translate` animé). Sur mobile, le menu devient une barre fixée en bas de l'écran,
comme dans les jeux. Le thème sobre remet tout en rectangles (`clip-path: none`).

**Palette « sortie de Stand ».** Le filtre SVG des morceaux cassés calcule la luminosité de
chaque pixel, puis la remappe sur 3 couleurs (`feComponentTransfer` + `tableValues`) :
violet → magenta → jaune pour la casse, turquoise → rose pour Crazy Diamond.

## 7 ter. Mode « jeu mobile » (`js/game-mode.js`)

Sur téléphone et tablette (`pointer: coarse`) :
- **Écran titre « タップしてスタート »** au premier chargement. Un navigateur n'autorise le plein
  écran **que juste après un geste de l'utilisateur** : c'est pour ça que les jeux web commencent
  par « touchez pour commencer ».
- Au toucher : **plein écran** (`requestFullscreen`) et **blocage en paysage**
  (`screen.orientation.lock("landscape")`). Ça marche sur Android ; sur iPhone, Apple ne l'autorise pas.
- **« Tournez votre téléphone »** s'affiche en portrait (media query `orientation: portrait`),
  avec un lien « continuer en portrait ».
- **Mise en page paysage** (`orientation: landscape` et `max-height: 520px`) : l'accueil tient
  sur un seul écran, comme un menu de jeu.
- **PWA** (`manifest.webmanifest`) : une fois « ajouté à l'écran d'accueil », le site s'ouvre en
  plein écran, sans barre du navigateur (et en paysage sur Android), et le reste d'une page à
  l'autre. Dans un navigateur normal, changer de page fait sortir du plein écran : le bouton
  plein écran de la barre du haut permet d'y revenir.

📖 https://developer.mozilla.org/fr/docs/Web/API/Fullscreen_API ·
https://developer.mozilla.org/fr/docs/Web/Progressive_web_apps

## 7 quater. Le gacha : tirage d'un projet au hasard (`js/gacha.js`)

Sur la page Projets, la bannière **召喚 « Invocation de projet »** tire un projet au hasard.
- **Tirage pondéré** : on tire d'abord une rareté selon les taux (SSR 15 %, SR 35 %, R 50 %),
  puis un projet de cette rareté. La rareté de chaque projet est dans le HTML :
  `<article data-rarity="SSR">`. Le même projet ne peut pas sortir deux fois de suite.
- **Animation par étapes** : chaque étape ajoute une classe CSS à la `<dialog>`
  (`is-charging` → `is-beam` → `is-hype` pour une SSR → `is-revealed`), et le CSS anime le reste.
  La couleur du rayon annonce la rareté avant la révélation, comme dans les vrais jeux.
- **Retournement de carte** : deux faces superposées, `backface-visibility: hidden`, et on
  anime `rotate: y 180deg`.
- **« Passer »** (ou Échap) : toutes les attentes se terminent d'un coup, et on saute à la révélation.
- **« Ouvrir le dossier »** ouvre la modale « Stand » du projet tiré.
- **Onomatopées flottantes** (ゴゴゴ, ドドドド, ドン!, バァーン!!) : des `<span>` créés en JS, avec
  leur position, taille, angle et délai passés en variables CSS (`--x`, `--y`, `--s`, `--r`, `--d`).
- **Effet « THE WORLD » pour une SSR** : un grand disque blanc avec `mix-blend-mode: difference`
  **inverse les couleurs** de tout ce qui est dessous. On l'agrandit avec `scale`, puis
  `animation-play-state: paused` **fige toutes les animations** (le temps s'arrête). Un compteur
  « 1秒… 2秒… 3秒経過 » défile, puis le disque rétrécit et le temps repart.

## 7 quinquies. Performance : version allégée pour les PC modestes

Les effets JoJo sont lourds : chaque éclat contient une copie de la page. Pour les PC modestes :
- **Détection** (`<html data-perf="low">`) : 4 cœurs ou moins, ou 4 Go de mémoire ou moins
  (`navigator.hardwareConcurrency`, `navigator.deviceMemory`), ou un **test de fluidité** au
  premier chargement (moins d'environ 40 images/s sur une page presque immobile).
- **Version allégée** : environ 10 éclats au lieu de 30, chute en 2D au lieu de la 3D, pas de
  filtre « shader », fissures affichées d'un coup.
- **Pour tout le monde** :
  - chaque éclat ne copie que **sa zone** de la page (`cloneVisible`) ;
  - la vraie page est **figée et cachée** sous le calque pendant la transition (`.is-transitioning`).
- **Forcer un mode** : `localStorage.setItem("morioh-perf", "low")` (ou `"high"`) dans la console.

Mesuré en simulant un PC lent (Chrome DevTools, *CPU throttling*) : le pire blocage passe
d'environ 300–430 ms à environ 130–150 ms.

## 8. Autres techniques CSS à étudier dans le projet

| Technique | Où la voir | Doc |
|---|---|---|
| Variables CSS | `:root` dans style.css | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/Using_CSS_custom_properties) |
| Trame « halftone » en `radial-gradient` | fond du `body` | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/gradient/radial-gradient) |
| Lignes de vitesse en `repeating-conic-gradient` | `.project__cover` | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/gradient/repeating-conic-gradient) |
| Contour de texte | `-webkit-text-stroke` + `paint-order` | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/-webkit-text-stroke) |
| Taille fluide | `clamp()` sur les titres | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/clamp) |
| Grille responsive sans media query | `repeat(auto-fill, minmax(280px, 1fr))` | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/repeat) |
| Écriture verticale japonaise | `writing-mode: vertical-rl` | [MDN](https://developer.mozilla.org/fr/docs/Web/CSS/writing-mode) |
| Flèche « To Be Continued » | `clip-path` sur `.tbc` | — |
| Graphique radar en SVG | `effects.js` (cos/sin) | [MDN SVG](https://developer.mozilla.org/fr/docs/Web/SVG/Tutorial) |

## 9. Pistes pour aller plus loin

1. **Brancher le formulaire** sur un vrai service : [Formspree](https://formspree.io),
   Netlify Forms ou EmailJS (actuellement c'est une démo).
2. **Mettre en ligne gratuitement** : GitHub Pages, Netlify ou Vercel (glisser-déposer le dossier).
3. **View Transitions API** : la nouvelle méthode native pour animer entre deux pages
   (`@view-transition { navigation: auto; }`). Compare-la avec la technique de ce projet !
   📖 https://developer.mozilla.org/fr/docs/Web/API/View_Transition_API
4. Ajouter un son « バキッ » au moment de l'impact avec l'API `Audio`.

## 10. Droits d'auteur

C'est un **hommage non officiel** : tout le visuel est fait en CSS/SVG, sans image officielle.
Si tu ajoutes des images ou musiques de l'anime, vérifie que tu as le droit de les utiliser,
surtout pour un portfolio public.
