/* =========================================================================
   PLUMES DE CORBEAU (univers Haikyū) — fabrique partagée
   -------------------------------------------------------------------------
   Utilisée par transition.js (le coup de vent entre les pages) et par
   effects.js (les plumes qui dérivent en fond).

   👉 POUR METTRE TES PROPRES PLUMES : dépose tes images dans img/plumes/
      et liste-les ci-dessous. Les plumes seront tirées à tour de rôle.
      Liste vide = la plume dessinée en SVG (placeholder) est utilisée.
      Formats conseillés : voir IMAGES.md (partie « Plumes »).
   ========================================================================= */

(() => {
  "use strict";

  const FEATHER_IMAGES = [
    // "img/plumes/plume-1.webp",
    // "img/plumes/plume-2.webp",
    // "img/plumes/plume-3.webp",
  ];

  const PLACEHOLDER_SVG = `<svg viewBox="0 0 80 24" aria-hidden="true">
      <path class="feather__vane" d="M4 13C16 4 40 1 76 6c-6 2-10 5-14 7 4 1 8 3 12 6-26 4-52 2-70-6z"/>
      <path class="feather__shaft" d="M2 13.5C30 12 54 11 78 9"/>
    </svg>`;

  let next = 0;

  /* Crée une plume : un conteneur .feather (il se déplace avec le vent)
     et, dedans, .feather__body (il tournoie et ondule). Deux éléments =
     deux mouvements indépendants qui se combinent → trajectoire naturelle. */
  window.makeFeather = function makeFeather() {
    const feather = document.createElement("div");
    feather.className = "feather";
    const body = document.createElement("div");
    body.className = "feather__body";
    if (FEATHER_IMAGES.length) {
      const img = new Image();
      img.src = FEATHER_IMAGES[next++ % FEATHER_IMAGES.length];
      img.alt = "";
      img.decoding = "async";
      img.className = "feather__img";
      body.appendChild(img);
    } else {
      body.innerHTML = PLACEHOLDER_SVG;
    }
    feather.appendChild(body);
    return feather;
  };
})();
