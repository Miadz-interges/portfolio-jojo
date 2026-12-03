# Images et logos des projets — spécifications

Chaque projet a **deux emplacements optionnels**, dans `projets.html`, sur sa balise `<article>` :

```html
<article class="panel project" data-slug="hubspace"
         data-cover="img/projets/hubspace-cover.webp"
         data-logo="img/projets/hubspace-logo.svg">
```

Si un attribut est **vide** (`data-cover=""`), la vignette dessinée en CSS reste affichée.
Pour ajouter une image, il suffit donc de **déposer le fichier** et de **remplir l'attribut**.

**Une seule image sert aux deux univers**, et le site l'adapte tout seul :
- **JoJo** : couleurs d'origine, avec une trame de points manga par-dessus ; le logo est dans un hexagone.
- **Haikyū** : l'image passe en noir et blanc teinté d'orange ; le logo est dans un rond cerclé d'orange.

---

## 1. Image de vignette (`data-cover`)

| Caractéristique | Valeur |
|---|---|
| **Format** | **WebP** (sinon JPG) |
| **Dimensions** | **1600 × 900 px** (ratio 16:9) |
| **Poids** | **moins de 250 Ko** (qualité WebP 75–80) |
| **Zone sûre** | garder l'essentiel dans le **centre (60 % de la largeur, 50 % de la hauteur)** : la vignette est rognée différemment selon la taille de la case (panoramique, moyenne, petite) et le découpage en trapèze |
| **Contenu conseillé** | capture d'écran, maquette, rendu 3D ou photo de prototype ; **éviter le texte** dans l'image (illisible une fois rognée) |
| **Contraste** | une image bien contrastée, car elle passe en noir et blanc dans l'univers Haikyū |
| **Nom du fichier** | `img/projets/<slug>-cover.webp` |

## 2. Logo (`data-logo`, optionnel)

| Caractéristique | Valeur |
|---|---|
| **Format** | **SVG** de préférence ; sinon PNG transparent |
| **Dimensions** | carré, **512 × 512 px** si PNG |
| **Marges** | garder **10 % de marge** autour du dessin (il est affiché dans un hexagone ou un rond de 52 px) |
| **Couleurs** | il doit rester lisible **sur fond blanc (JoJo) ET sur fond noir (Haikyū)** ; à défaut, un logo d'une seule couleur avec un contour |
| **Poids** | moins de 30 Ko |
| **Nom du fichier** | `img/projets/<slug>-logo.svg` (ou `.png`) |

## 3. Photo de profil (page Profil)

| Caractéristique | Valeur |
|---|---|
| **Format** | WebP ou JPG, **600 × 800 px** (portrait 3:4), moins de 150 Ko |
| **Cadrage** | visage dans le tiers haut, fond simple |
| **Mise en place** | `img/photo.webp`, puis dans `profil.html` remplacer `<span>AR</span>` du portrait par `<img src="img/photo.webp" alt="">` |

---

## 4. Liste des projets (slug → fichiers à créer)

| Projet | Slug | Idée d'image |
|---|---|---|
| Portfolio 2026 | `portfolio-2026` | capture de la page d'accueil |
| HubSpace | `hubspace` | maquette du fil social / messagerie |
| GestureFlow AI | `gestureflow-ai` | capture de la détection de la main |
| WhoDisTrack | `whodistrack` | écran de jeu du blind test |
| ContextSub Overlay | `contextsub-overlay` | sous-titres affichés sur une vidéo |
| Volley Arcade | `volley-arcade` | capture en plein match |
| Ce portfolio | `ce-portfolio` | capture de la transition (page brisée) |
| Shadow Pop | `shadow-pop` | les 3 ombres + le volume en voxels |
| Batalia Plantus | `batalia-plantus` | vue de la carte peinte |
| Rolling in the Deep Canyon | `rolling-canyon` | le chariot dans le canyon |
| Veille prix RAM DDR5 | `veille-ram-ddr5` | courbe des prix / rapport |
| Mini OS pour montre | `mini-os-montre` | photo ou maquette de l'écran de la montre |
| Workflow de gouvernance des données | `workflow-donnees` | ⚠ **maquette anonymisée** |
| Pipeline d'intégration des médias | `pipeline-medias` | ⚠ **schéma du pipeline** |
| Automatisation de processus métier | `automatisation-processus` | ⚠ **schéma du flux** |
| Reporting et analyse de données | `reporting-donnees` | ⚠ **graphique avec données fictives** |
| Plateforme catalogue connectée au PIM | `plateforme-catalogue` | ⚠ **maquette sans vraies données** |
| Outils de suivi de la production | `suivi-production` | ⚠ **schéma ou maquette anonymisée** |
| Réservation de parkings | `reservation-parkings` | carte + liste de places |
| Outils XR pour tests véhicule | `outils-xr` | ⚠ **visuel générique de réalité mixte** |

⚠ **Projets d'entreprise** : n'utilise **jamais** de vraie capture avec des données internes
(noms de clients, codes articles, chiffres, adresses de serveurs). Préfère un **schéma**, une
**maquette avec des données fictives**, ou un visuel générique, et vérifie avec ton entreprise.

## 5. Outils utiles
- Convertir en WebP et compresser : https://squoosh.app
- Optimiser un SVG : https://jakearchibald.github.io/svgomg/
