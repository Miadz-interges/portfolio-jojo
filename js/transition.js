/* =========================================================================
   TRANSITIONS ENTRE PAGES — « BREAK DOWN » et « CRAZY DIAMOND »
   -------------------------------------------------------------------------
   - Changer de page  : LA PAGE ELLE-MÊME se fissure comme une vitre autour du
                        point de clic, puis ses morceaux tombent dans le vide.
   - Revenir à l'accueil : la page d'accueil se RECONSTRUIT morceau par morceau
                        (le pouvoir de Crazy Diamond dans JoJo Partie 4).

   L'astuce principale : on ne peut pas "photographier" une page web simplement.
   Alors chaque éclat contient une COPIE de la page (element.cloneNode(true)),
   décalée pour que seul le bon morceau soit visible, puis découpée en polygone
   avec clip-path. Tous les éclats ensemble = la page entière, au pixel près.

   Site multi-pages : la transition est coupée en deux moitiés.
     PAGE A : clic → la page casse → drapeau dans sessionStorage → navigation
     PAGE B : le <head> voit le drapeau et cache la page → fin de l'animation
   Doc sessionStorage : https://developer.mozilla.org/fr/docs/Web/API/Window/sessionStorage
   Doc Web Animations : https://developer.mozilla.org/fr/docs/Web/API/Element/animate
   ========================================================================= */

(() => {
  "use strict";

  const STORAGE_KEY = "morioh-break";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Univers Haikyū : plumes emportées par le vent (sans flash). Animations réduites : simple fondu.
  const hqMode = () => document.documentElement.dataset.style === "haikyuu";
  // PC modeste (détecté dans le <head> ou par effects.js) : version allégée des effets
  const lowPerf = () => document.documentElement.dataset.perf === "low";
  const softMode = () => reduceMotion;

  let busy = false;        // empêche de lancer 2 transitions en même temps

  /* VITESSE GLOBALE des transitions : 1 = vitesse d'origine, 0.75 = 25 % plus rapide.
     Toutes les durées et tous les délais de ce fichier sont multipliés par TIME.
     ⚠ Quelques durées sont aussi dans le CSS (repère : « ×0,6 » dans style.css). */
  const TIME = 0.6;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms * TIME));
  /* play(element, ) avec durée et délai ajustés par TIME (null si l'élément n'existe pas) */
  const play = (el, keyframes, options) =>
    el ? el.animate(keyframes, { ...options, duration: options.duration * TIME, delay: (options.delay || 0) * TIME }) : null;
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
  const rand = (min, max) => min + Math.random() * (max - min);
  const isHome = (loc) => /(^|\/)(index\.html)?$/.test(loc.pathname);

  /* -----------------------------------------------------------------------
     1) GÉOMÉTRIE « VITRE BRISÉE »
     Un vrai verre casse en toile d'araignée : des RAYONS partent de l'impact,
     coupés par des ANNEAUX de plus en plus espacés. Chaque case entre deux
     rayons et deux anneaux devient un éclat. Les cases voisines partagent les
     mêmes points → aucun trou entre les morceaux.
     Tout est en pixels de l'écran (x, y).
     --------------------------------------------------------------------- */
  function makeGlass(cx, cy) {
    const W = innerWidth, H = innerHeight;
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
    const RAYS = lowPerf() ? 5 : 8; // moins de rayons = moins de morceaux = plus fluide

    const radii = [0];
    let r = rand(70, 100);
    while (r < far) { radii.push(r); r *= lowPerf() ? rand(3.2, 3.8) : rand(1.9, 2.3); }
    radii.push(far * 1.5);                          // dernier anneau bien au-delà des coins

    const angles = Array.from({ length: RAYS }, (_, i) => (i / RAYS) * Math.PI * 2 + rand(-0.2, 0.2));
    // pts[i][j] = point sur le rayon i, à l'anneau j (légèrement décalé au hasard)
    const pts = angles.map((a) =>
      radii.map((rr, j) => {
        if (j === 0) return [cx, cy];
        const last = j === radii.length - 1;
        const aa = a + (last ? 0 : rand(-0.09, 0.09));
        const k = last ? 1 : rand(0.85, 1.15);
        return [cx + Math.cos(aa) * rr * k, cy + Math.sin(aa) * rr * k];
      })
    );

    const cells = [];
    for (let i = 0; i < RAYS; i++) {
      const n = (i + 1) % RAYS;
      for (let j = 0; j < radii.length - 1; j++) {
        const poly = j === 0
          ? [pts[i][0], pts[i][1], pts[n][1]]                          // triangle au centre
          : [pts[i][j], pts[n][j], pts[n][j + 1], pts[i][j + 1]];       // quadrilatère
        cells.push({ poly, ring: j });
      }
    }
    return { cells, pts, rings: radii.length - 1 };
  }

  /* -----------------------------------------------------------------------
     2) COPIE DE LA PAGE
     On clone les blocs visibles du <body>. Les animations sont coupées dans les
     copies (voir .page-clone dans le CSS) et les id sont retirés (un id doit
     être unique dans une page). L'en-tête "collant" est replacé en haut.
     --------------------------------------------------------------------- */
  /* Copie de la page LIMITÉE À UNE ZONE de l'écran (la zone d'un éclat).
     On ne recopie en profondeur que les blocs qui touchent cette zone ; les
     autres deviennent des coquilles vides de même taille (la mise en page ne
     bouge pas). Un petit éclat ne contient donc presque rien à dessiner.
     Les positions (getBoundingClientRect) sont lues une seule fois et gardées
     dans une WeakMap, car on en a besoin pour chaque éclat. */
  let rectCache = new WeakMap();
  const rectOf = (el) => {
    let r = rectCache.get(el);
    if (!r) { r = el.getBoundingClientRect(); rectCache.set(el, r); }
    return r;
  };
  const INLINE = /^(SPAN|A|B|STRONG|EM|I|SMALL|CODE|BR|SUP|SUB|LABEL|ABBR|CITE|TIME|IMG)$/;

  function cloneVisible(el, box) {
    const copy = el.cloneNode(false);
    for (const child of el.childNodes) {
      if (child.nodeType !== 1 || INLINE.test(child.tagName) || child instanceof SVGElement) {
        copy.appendChild(child.cloneNode(true));       // texte, éléments en ligne, SVG : copie complète
        continue;
      }
      const r = rectOf(child);
      const outside = r.bottom < box.top || r.top > box.bottom || r.right < box.left || r.left > box.right;
      if (outside && (r.width || r.height)) {
        const shell = child.cloneNode(false);            // coquille : même balise, mêmes classes
        Object.assign(shell.style, { width: `${r.width}px`, height: `${r.height}px`, flex: "none", visibility: "hidden" });
        copy.appendChild(shell);
      } else {
        copy.appendChild(child.children.length ? cloneVisible(child, box) : child.cloneNode(true));
      }
    }
    return copy;
  }

  function snapshotPage(box) {
    const clone = document.createElement("div");
    clone.className = "page-clone";
    for (const el of document.body.children) {
      if (el.matches("script, .shatter, .heal-layer, .burst, dialog, .game-splash, .rotate-hint, .feather-air")) continue;
      clone.appendChild(cloneVisible(el, box));
    }
    clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    clone.querySelectorAll("dialog, template").forEach((el) => el.remove());
    const header = clone.querySelector(".site-header");
    if (header) { header.style.position = "relative"; header.style.top = `${scrollY}px`; }
    // Sur mobile, le menu est fixé en bas de l'écran (position: fixed). Dans une
    // copie, "fixed" ne marche plus : on le place à la main au même endroit.
    const realNav = document.querySelector(".site-nav");
    const copyNav = clone.querySelector(".site-nav");
    if (realNav && copyNav && getComputedStyle(realNav).position === "fixed") {
      const r = realNav.getBoundingClientRect();
      const h = document.querySelector(".site-header").getBoundingClientRect();
      Object.assign(copyNav.style, { position: "absolute", top: `${r.top - h.top}px`, left: `${r.left}px`, width: `${r.width}px`, bottom: "auto" });
    }
    clone.style.width = `${document.documentElement.clientWidth}px`;
    return clone;
  }

  /* -----------------------------------------------------------------------
     "SHADER" DES MORCEAUX : un filtre SVG qui traite chaque pixel
     (comme un fragment shader en WebGL, mais sans écrire de GLSL) :
       1. on sépare les canaux Rouge, Vert et Bleu (feColorMatrix) ;
       2. on décale le Rouge à droite et le Bleu à gauche (feOffset) ;
       3. on les recombine (feBlend "screen") → aberration chromatique,
          l'effet "image qui se dédouble" des chocs dans les animes.
     Avant ça, la palette de l'image est entièrement remplacée (voir palette()).
     Doc : https://developer.mozilla.org/fr/docs/Web/SVG/Element/filter
     --------------------------------------------------------------------- */
  /* Changement de palette : on calcule la luminosité de chaque pixel (feColorMatrix
     avec les coefficients 0.299 R + 0.587 G + 0.114 B), puis feComponentTransfer
     remappe cette luminosité sur 3 couleurs (sombre → moyen → clair).
     C'est l'effet des animes quand un Stand apparaît : tout le décor change de couleurs. */
  const palette = (id, dark, mid, light) => `
    <filter id="${id}" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" result="luma"/>
      <feComponentTransfer in="luma" result="tone">
        <feFuncR type="table" tableValues="${dark[0]} ${mid[0]} ${light[0]}"/>
        <feFuncG type="table" tableValues="${dark[1]} ${mid[1]} ${light[1]}"/>
        <feFuncB type="table" tableValues="${dark[2]} ${mid[2]} ${light[2]}"/>
      </feComponentTransfer>
      <feColorMatrix in="tone" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
      <feOffset in="red" dx="5" dy="1" result="redShift"/>
      <feColorMatrix in="tone" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/>
      <feColorMatrix in="tone" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue"/>
      <feOffset in="blue" dx="-5" dy="-1" result="blueShift"/>
      <feBlend in="redShift" in2="green" mode="screen" result="rg"/>
      <feBlend in="rg" in2="blueShift" mode="screen"/>
    </filter>`;
  const SHADER_SVG = `<svg class="shader-defs" width="0" height="0" aria-hidden="true">
    ${palette("shard-shader", [0.16, 0.04, 0.29], [1, 0.18, 0.56], [1, 0.89, 0.36])}
    ${palette("shard-heal", [0.04, 0.2, 0.27], [0.43, 0.91, 0.86], [1, 0.62, 0.84])}
  </svg>`;

  /* -----------------------------------------------------------------------
     3) CONSTRUCTION DU CALQUE D'ÉCLATS
     Chaque éclat = une boîte à la taille de sa case, qui contient une copie de
     la page décalée de (-gauche, -haut), découpée par clip-path: polygon().
     --------------------------------------------------------------------- */
  function buildShards(cx, cy, { text = "" } = {}) {
    const glass = makeGlass(cx, cy);
    const W = innerWidth, H = innerHeight;
    rectCache = new WeakMap();                          // positions lues une fois pour tous les éclats

    const overlay = document.createElement("div");
    overlay.className = "shatter";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = '<div class="shatter__void"></div>' + SHADER_SVG;

    const shards = [];
    for (const cell of glass.cells) {
      const xs = cell.poly.map((p) => p[0]), ys = cell.poly.map((p) => p[1]);
      const l = Math.min(...xs), t = Math.min(...ys), r = Math.max(...xs), b = Math.max(...ys);
      if (r < 0 || b < 0 || l > W || t > H) continue;      // case hors écran : inutile
      // On limite la boîte à l'écran : moins de pixels à dessiner
      const L = Math.max(l, -4), T = Math.max(t, -4), R = Math.min(r, W + 4), B = Math.min(b, H + 4);
      const w = R - L, h = B - T;

      const el = document.createElement("div");
      el.className = "shard";
      Object.assign(el.style, { left: `${L}px`, top: `${T}px`, width: `${w}px`, height: `${h}px` });
      const local = cell.poly.map(([x, y]) => [x - L, y - T]);
      el.style.clipPath = `polygon(${local.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;

      // .shard__fx porte le "shader" (filtre SVG) : il a la taille du morceau, donc
      // le filtre ne calcule que les pixels visibles, et une seule fois (il ne bouge pas
      // à l'intérieur du morceau : c'est le morceau entier qui est animé).
      const fx = document.createElement("div");
      fx.className = "shard__fx";
      const copy = snapshotPage({ left: L - 30, top: T - 30, right: R + 30, bottom: B + 30 });
      copy.style.left = `${-L}px`;
      copy.style.top = `${-T - scrollY}px`;
      fx.appendChild(copy);
      el.appendChild(fx);
      el.insertAdjacentHTML("beforeend", '<div class="shard__holo"></div>');
      // Arête blanche du morceau (le bord coupant du verre)
      el.insertAdjacentHTML("beforeend",
        `<svg class="shard__edge" width="${w}" height="${h}"><polygon points="${local.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}"/></svg>`);

      const ccx = xs.reduce((s, v) => s + v, 0) / xs.length;
      const ccy = ys.reduce((s, v) => s + v, 0) / ys.length;
      el.style.transformOrigin = `${ccx - L}px ${ccy - T}px`;   // pivot = centre du morceau
      overlay.appendChild(el);

      const dx = ccx - cx, dy = ccy - cy, dist = Math.hypot(dx, dy) || 1;
      shards.push({ el, ring: cell.ring, ux: dx / dist, uy: dy / dist });
    }

    overlay.insertAdjacentHTML("beforeend", cracksSVG(glass, W, H));
    if (text) overlay.insertAdjacentHTML("beforeend", `<div class="shatter__text">${text}</div>`);
    document.body.appendChild(overlay);
    return { overlay, shards, glass };
  }

  /* Les fissures suivent exactement les bords des éclats : rayons puis anneaux.
     pathLength="1" + stroke-dasharray permet de "dessiner" le trait (voir CSS). */
  function cracksSVG(glass, W, H) {
    const { pts, rings } = glass;
    const f = ([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`;
    let paths = "";
    pts.forEach((ray, i) => {
      paths += `<path pathLength="1" data-ring="0" style="animation-delay:${i * 12 * TIME}ms" d="M${ray.map(f).join(" L")}"/>`;
    });
    for (let j = 1; j < rings; j++) {
      paths += `<path pathLength="1" data-ring="${j}" style="animation-delay:${(60 + j * 55) * TIME}ms" d="M${pts.map((ray) => f(ray[j])).join(" L")} Z"/>`;
    }
    // Deux couches : un trait sombre large dessous, le trait blanc dessus.
    // (Beaucoup moins coûteux qu'un filtre drop-shadow recalculé à chaque image.)
    return `<svg class="cracks" viewBox="0 0 ${W} ${H}"><g class="cracks__under">${paths}</g><g class="cracks__over">${paths}</g></svg>`;
  }

  /* Éclair blanc très bref : il "vend" l'impact */
  function flash(overlay) {
    const el = document.createElement("div");
    el.className = "impact-flash";
    overlay.appendChild(el);
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }

  function shake() {
    const root = document.documentElement;
    root.classList.remove("impact");
    void root.offsetWidth;            // astuce : force le navigateur à "relancer" l'animation CSS
    root.classList.add("impact");
    setTimeout(() => root.classList.remove("impact"), 400);
  }

  /* Secoue UN élément (le calque d'éclats) avec la Web Animations API */
  function shakeEl(el) {
    play(el, [
      { transform: "translate(0, 0)" }, { transform: "translate(-10px, 6px)" }, { transform: "translate(9px, -7px)" },
      { transform: "translate(-6px, -4px)" }, { transform: "translate(5px, 5px)" }, { transform: "translate(0, 0)" },
    ], { duration: 380 });
  }

  /* Position "éclatée" d'un morceau : il part loin du point d'impact,
     tombe (gravité) et tourne dans les 3 dimensions. */
  function brokenTransform(s, strength = 1) {
    const push = rand(90, 280) * strength;
    const tx = s.ux * push;
    const ty = s.uy * push + rand(380, 900) * strength;
    if (lowPerf()) {                 // version allégée : chute en 2D (pas de 3D)
      return `translate(${tx}px, ${ty}px) rotate(${rand(-200, 200)}deg) scale(${rand(0.55, 0.85)})`;
    }
    return `translate(${tx}px, ${ty}px) perspective(900px) rotateX(${rand(-85, 85)}deg) rotateY(${rand(-85, 85)}deg) rotate(${rand(-220, 220)}deg) scale(${rand(0.55, 0.85)})`;
  }
  /* Position "fissurée" : le morceau a juste bougé de quelques pixels */
  const crackedTransform = (s) =>
    `translate(${s.ux * rand(2, 6)}px, ${s.uy * rand(2, 6)}px) rotate(${rand(-0.8, 0.8)}deg)`;

  /* -----------------------------------------------------------------------
     RÈGLE D'OR DE CE FICHIER : on préfère ATTENDRE plutôt que saccader.
       - settle() : avant tout mouvement, on attend que les polices soient
         chargées puis quelques images, le temps que le navigateur dessine tout ;
       - done()   : chaque étape attend la FIN RÉELLE de ses animations
         (animation.finished) avant de lancer la suivante, au lieu de deviner
         une durée avec setTimeout.
     --------------------------------------------------------------------- */
  async function settle(frames = 4) {
    try { await document.fonts.ready; } catch (e) { /* ancien navigateur */ }
    for (let i = 0; i < frames; i++) await nextFrame();
  }
  const done = (anims) => Promise.all(anims.filter(Boolean).map((a) => a.finished));
  const cssAnimsOf = (el) => (el ? el.getAnimations({ subtree: true }) : []);
  // Seulement les animations qui ont une fin (pas les boucles infinies, comme un battement d'ailes)
  const finiteAnimsOf = (el) => cssAnimsOf(el).filter((a) => a.effect.getTiming().iterations !== Infinity);
  // Prévient effects.js que la page devient visible (pour lancer sa cascade d'entrée)
  const announceReveal = (rebuilt) =>
    document.dispatchEvent(new CustomEvent("morioh:reveal", { detail: { rebuilt } }));

  /* -----------------------------------------------------------------------
     4) LA PAGE SE BRISE (départ)
     --------------------------------------------------------------------- */
  async function breakPage(cx, cy, text) {
    const { overlay, shards } = buildShards(cx, cy, { text });
    // Le calque est identique à la page : on peut prendre le temps de le
    // dessiner entièrement avant le premier mouvement.
    await settle(4);
    // La vraie page est maintenant entièrement cachée sous les morceaux :
    // on la fige et on la masque, pour que le navigateur ne la redessine plus.
    document.documentElement.classList.add("is-transitioning");
    flash(overlay);
    shakeEl(overlay);

    // a) Fissure : chaque morceau bouge de quelques pixels, les fissures se dessinent
    const crackAnims = shards.map((s) =>
      play(s.el, [{ transform: "none" }, { transform: crackedTransform(s) }],
        { duration: 160, delay: s.ring * 35, easing: "ease-out", fill: "forwards" })
    );
    const cracks = overlay.querySelector(".cracks");
    await done([...crackAnims, ...cssAnimsOf(cracks), ...cssAnimsOf(overlay.querySelector(".shatter__text"))]);
    await wait(250);                                   // petite pause : on "lit" l'impact

    // b) Chute : les morceaux proches de l'impact tombent en premier
    const falls = shards.map((s) => {
      const opts = { duration: rand(950, 1250), delay: s.ring * 80 + rand(0, 90), easing: "cubic-bezier(.45,0,.85,.55)", fill: "forwards" };
      return play(s.el, [{ transform: crackedTransform(s), opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: brokenTransform(s), opacity: 0 }], opts);
    });
    await done([
      ...falls,
      play(cracks, [{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }),
      play(overlay.querySelector(".shatter__text"), [{ opacity: 1 }, { opacity: 0, scale: 1.4 }], { duration: 500, delay: 200, fill: "forwards" }),
    ]);
  }

  /* -----------------------------------------------------------------------
     5) DÉPART : on casse la page puis on change d'adresse
     (on ne change de page QU'APRÈS la fin complète de l'animation)
     --------------------------------------------------------------------- */
  async function leave(url, ox, oy, mode) {
    if (busy) return;
    busy = true;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ x: ox, y: oy, mode }));
    } catch (e) { /* stockage bloqué (navigation privée stricte) : tant pis */ }

    if (softMode()) {               // version douce : simple fondu
      await play(document.body, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" }).finished;
      location.href = url;
      return;
    }

    if (hqMode()) {                 // univers Haikyū : envol de plumes depuis le clic
      await feathersBurstOut(ox, oy);
      location.href = url;
      return;
    }

    const cx = (ox / 100) * innerWidth, cy = (oy / 100) * innerHeight;
    if (mode === "heal") {
      // Crazy Diamond frappe d'abord : rafale de « ドラ » sur la page actuelle
      await punchRush(cx, cy);
      await breakPage(cx, cy, "");
    } else {
      await breakPage(cx, cy, "ブレイクダウン!!");
    }
    location.href = url;
  }

  async function punchRush(cx, cy) {
    const layer = document.createElement("div");
    layer.className = "heal-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
    await settle(2);
    let last = null;
    for (let i = 0; i < 7; i++) {
      const rush = document.createElement("span");
      const final = i === 6;
      rush.className = final ? "rush rush--final" : "rush";
      rush.textContent = final ? "ドラァ!!" : "ドラ";
      rush.style.left = final ? "50%" : `${Math.min(88, Math.max(12, (cx / innerWidth) * 100 + rand(-25, 25)))}%`;
      rush.style.top = final ? "50%" : `${Math.min(85, Math.max(18, (cy / innerHeight) * 100 + rand(-10, 40)))}%`;
      rush.style.setProperty("--r", `${rand(-25, 25)}deg`);
      layer.appendChild(rush);
      shake();
      last = rush;
      await wait(85);
    }
    await done(cssAnimsOf(last));                      // le dernier coup a fini de claquer
    await wait(200);
    // La rafale s'efface pendant que la page casse
    play(layer, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 250, fill: "forwards" })
      .finished.then(() => layer.remove());
  }

  /* -----------------------------------------------------------------------
     6) ARRIVÉE APRÈS UNE CASSE : le vide s'ouvre en cercle sur la nouvelle page
     --------------------------------------------------------------------- */
  async function revealFromVoid(data) {
    // Le fond de <html> devient le "vide" ; le <body> est découpé en cercle
    // (clip-path: circle) qui grandit depuis le point du clic.
    // clip-path s'anime sur la carte graphique : bien plus fluide qu'un masque.
    const root = document.documentElement;
    const at = `${data.x}% ${data.y}%`;
    root.classList.add("void-bg");
    document.body.style.clipPath = `circle(0% at ${at})`;  // page cachée, sans clignotement
    root.classList.remove("arriving", "heal");
    await settle(4);                                  // la nouvelle page est entièrement dessinée
    announceReveal(false);
    await play(document.body, 
      [{ clipPath: `circle(0% at ${at})` }, { clipPath: `circle(150% at ${at})` }],
      { duration: 750, easing: "cubic-bezier(.6,0,.9,.4)", fill: "forwards" }
    ).finished;
    document.body.style.clipPath = "";
    document.body.getAnimations().forEach((a) => a.cancel());
    root.classList.remove("void-bg");
  }

  /* -----------------------------------------------------------------------
     7) RETOUR À L'ACCUEIL : CRAZY DIAMOND RECONSTRUIT LA PAGE
     Exactement l'inverse de la casse : les morceaux de la page d'accueil
     reviennent du vide (les derniers tombés reviennent en premier, comme un
     film rembobiné), se recollent avec un petit rebond, puis les fissures
     se referment et des cœurs brillent.
     --------------------------------------------------------------------- */
  async function rebuildHome() {
    const root = document.documentElement;
    try { await document.fonts.ready; } catch (e) { /* rien */ }   // textes à leur vraie taille avant la copie
    const cx = innerWidth / 2, cy = innerHeight * 0.45;
    const { overlay, shards, glass } = buildShards(cx, cy, { text: "ドララララ!!" });
    overlay.classList.add("is-healing");
    const cracks = overlay.querySelector(".cracks");
    cracks.style.opacity = "0";                       // visibles seulement une fois la page recollée
    // Tous les morceaux démarrent "tombés" (invisibles) avant d'enlever l'écran d'attente
    const maxRing = glass.rings - 1;
    const anims = shards.map((s) =>
      play(s.el, [{ transform: brokenTransform(s, 1.2), opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "none", opacity: 1 }], {
        duration: rand(750, 950),
        delay: (maxRing - s.ring) * 110 + rand(0, 80),
        easing: "cubic-bezier(.2,1.25,.4,1)",
        fill: "backwards",
      })
    );
    anims.forEach((a) => a.pause());                  // en pause pendant la préparation
    root.classList.remove("arriving", "heal");
    await settle(4);                                  // morceaux dessinés avant le mouvement
    root.classList.add("is-transitioning");           // la vraie page, cachée dessous, ne bouge plus
    anims.forEach((a) => a.play());
    await done(anims);

    // Les fissures apparaissent une fois les morceaux en place, puis se referment
    // de l'extérieur vers le centre (le trait se "dé-dessine")
    cracks.style.opacity = "1";
    await wait(180);
    const closing = [...overlay.querySelectorAll(".cracks path")].map((p) =>
      play(p, [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }],
        { duration: 420, delay: (maxRing - Number(p.dataset.ring)) * 80, easing: "ease-in", fill: "forwards" })
    );
    // Cœurs sur les premiers anneaux
    glass.pts.forEach((ray) => {
      const [x, y] = ray[Math.min(2, ray.length - 1)];
      if (x > 0 && x < innerWidth && y > 0 && y < innerHeight) sparkle(overlay, x, y, rand(0, 300));
    });
    const ring = document.createElement("div");
    ring.className = "heal-ring";
    overlay.appendChild(ring);
    await done([
      ...closing,
      play(overlay.querySelector(".shatter__text"), [{ opacity: 1 }, { opacity: 0, scale: 1.3 }], { duration: 400, delay: 250, fill: "forwards" }),
      ...cssAnimsOf(ring),
      ...[...overlay.querySelectorAll(".heal-heart")].flatMap(cssAnimsOf),
    ]);
    root.classList.remove("is-transitioning");
    announceReveal(true);
    await play(overlay, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).finished;
    overlay.remove();
  }

  /* -----------------------------------------------------------------------
     7 bis) UNIVERS HAIKYŪ : UN COUP DE VENT ET DES PLUMES NOIRES (aucun flash)
     Un voile noir traverse l'écran de gauche à droite, comme poussé par le
     vent, avec des plumes de corbeau qui volent devant lui en tournoyant.
     Départ : le voile COUVRE la page. Arrivée : il continue et la DÉCOUVRE.
     Mouvement fluide, sans clignotement ni changement brusque de luminosité.
     --------------------------------------------------------------------- */
  // Les plumes viennent de js/feathers.js (window.makeFeather) : dessin SVG ou tes images.

  /* -----------------------------------------------------------------------
     ENVOL DE PLUMES (inspiré de la scène du corbeau dans l'anime)
       1. DÉPART : les plumes arrivent de tout autour et CONVERGENT vers le
          point du clic (aspirées par le vent). Profondeur : certaines arrivent
          énormes (premier plan), d'autres petites (au loin). Un voile sombre
          se fond pendant ce temps.
       2. Leurs positions finales sont gardées dans sessionStorage…
       3. ARRIVÉE : …les plumes reprennent EXACTEMENT là où elles étaient,
          puis chacune a son propre comportement (chute lente, suspension,
          tournoiement, éloignement) pendant que la nouvelle page apparaît
          en fondu. Aucun flash : seulement des mouvements et des fondus doux.
     --------------------------------------------------------------------- */
  const FEATHER_KEY = "morioh-feathers";
  const BEHAVIORS = ["fall", "fall", "hover", "spin", "recede"];  // la chute est la plus fréquente

  /* Deux calques : DEVANT la page (plumes proches + voile) et DERRIÈRE le contenu
     de la page (plumes lointaines). Le calque arrière a z-index: -1 : il passe
     sous les cases de la page, on ne voit ces plumes qu'entre les cases. */
  function buildBurst(veilOpacity) {
    const layer = document.createElement("div");
    layer.className = "feather-burst";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `<div class="feather-burst__veil" style="opacity:${veilOpacity}"></div>`;
    const back = document.createElement("div");
    back.className = "feather-burst-back";
    back.setAttribute("aria-hidden", "true");
    document.body.append(back, layer);
    layer.back = back;
    return layer;
  }
  /* Trois profondeurs, comme dans la scène de l'anime */
  const DEPTHS = {
    near: { kMid: [1.2, 1.8], kEnd: [2.4, 3.8], dist: [0.7, 1.1], opacity: 1 },      // fonce vers la caméra
    mid:  { kMid: [0.7, 1.1], kEnd: [0.8, 1.3], dist: [0.3, 0.7], opacity: 1 },
    far:  { kMid: [0.5, 0.7], kEnd: [0.28, 0.45], dist: [0.15, 0.45], opacity: 0.6 }, // s'éloigne, passe derrière
  };
  const pickDepth = () => { const r = Math.random(); return r < 0.25 ? "near" : r < 0.65 ? "mid" : "far"; };

  const featherTransform = (s) => `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.r.toFixed(1)}deg) scale(${s.k.toFixed(2)})`;

  async function feathersBurstOut(ox, oy) {
    const W = innerWidth, H = innerHeight;
    const cx = (ox / 100) * W, cy = (oy / 100) * H;
    const layer = buildBurst(0);
    const count = W < 700 ? 22 : 36;
    const finals = [];
    const anims = [];
    for (let i = 0; i < count; i++) {
      const f = window.makeFeather();
      f.style.setProperty("--sw", `${Math.round(rand(900, 1700))}ms`);
      const depth = pickDepth(), D = DEPTHS[depth];
      (depth === "far" ? layer.back : layer).appendChild(f);   // les lointaines passent DERRIÈRE la page
      // EFFET INVERSÉ : chaque plume arrive de loin (bord de l'écran, ou devant
      // la caméra pour les proches) et CONVERGE vers le clic, sans l'atteindre
      // tout à fait (u final entre 0,18 et 0,4 : elles s'arrêtent autour).
      // La taille (k) traduit la profondeur : les proches arrivent énormes et
      // rapetissent, les lointaines arrivent minuscules et grossissent un peu.
      const angle = rand(0, Math.PI * 2);
      // Départ DANS l'écran (sinon on ne voit pas le trajet) : distance limitée
      // à ce qui reste visible dans la direction choisie.
      const room = Math.min(
        Math.abs(Math.cos(angle)) > 0.01 ? (Math.cos(angle) > 0 ? W - cx : cx) / Math.abs(Math.cos(angle)) : Infinity,
        Math.abs(Math.sin(angle)) > 0.01 ? (Math.sin(angle) > 0 ? H - cy : cy) / Math.abs(Math.sin(angle) * 0.8) : Infinity);
      const dist = Math.min(rand(...D.dist) * Math.hypot(W, H) * 0.6, room * 0.95);
      // La plume POINTE vers le clic (le dessin SVG pointe vers la droite = 0°),
      // avec un léger flottement : on lit tout de suite la direction du vent.
      const aim = (angle * 180) / Math.PI + 180;
      const at = (u, k, dr) => ({ x: cx - 40 + Math.cos(angle) * dist * u, y: cy - 12 + Math.sin(angle) * dist * u * 0.8, r: aim + dr, k });
      const start = at(1, rand(...D.kEnd), rand(-25, 25));                     // loin du clic
      const mid = at(0.55, rand(...D.kMid), rand(-35, 35));
      const end = at(rand(0.12, 0.3), rand(...D.kMid) * 0.9, rand(-70, 70));   // tout près du clic
      finals.push({ ...end, depth });
      anims.push(play(f, [
        { transform: featherTransform(start), opacity: 0 },
        { transform: featherTransform(at(0.9, start.k, start.r - aim)), opacity: D.opacity, offset: 0.12 },  // visible très vite
        { transform: featherTransform(mid), opacity: D.opacity, offset: 0.55 },
        { transform: featherTransform(end), opacity: D.opacity },
      ], { duration: rand(1250, 1600) * (depth === "near" ? 0.85 : depth === "far" ? 1.15 : 1),   // parallaxe
           // Accélère puis freine doucement : le trajet reste visible du début à la fin
           delay: rand(0, 160), easing: "cubic-bezier(.4, .05, .35, 1)", fill: "both" }));
    }
    await settle(2);
    const veil = play(layer.querySelector(".feather-burst__veil"), [{ opacity: 0 }, { opacity: 1 }],
      { duration: 750, delay: 280, easing: "ease-in-out", fill: "forwards" });
    try { sessionStorage.setItem(FEATHER_KEY, JSON.stringify(finals)); } catch (e) { /* rien */ }
    await done([...anims, veil]);
  }

  /* Le comportement d'une plume après l'envol (images clés à partir de son état) */
  function settleKeyframes(s, behavior) {
    const sway = rand(20, 60) * (Math.random() < 0.5 ? -1 : 1);
    const base = DEPTHS[s.depth || "mid"].opacity;      // les plumes lointaines restent plus pâles
    const p = (dx, dy, dr, dk, o, offset) => ({ transform: featherTransform({ x: s.x + dx, y: s.y + dy, r: s.r + dr, k: s.k * dk }), opacity: o * base, ...(offset !== undefined && { offset }) });
    switch (behavior) {
      case "fall": {                          // tombe lentement en se balançant
        const drop = rand(140, 320);
        return [p(0, 0, 0, 1, 1), p(sway, drop * 0.4, 25, 1, 1, 0.35), p(-sway * 0.6, drop * 0.75, -15, 0.95, 1, 0.75), p(sway * 0.3, drop, 20, 0.9, 0)];
      }
      case "hover":                           // reste presque en suspension
        return [p(0, 0, 0, 1, 1), p(sway * 0.4, -rand(8, 25), rand(-30, 30), 1.03, 1, 0.5), p(sway * 0.3, rand(5, 20), rand(-30, 30), 1, 1, 0.8), p(sway * 0.2, rand(10, 40), rand(-40, 40), 1, 0)];
      case "spin":                            // tournoie sur elle-même en dérivant
        return [p(0, 0, 0, 1, 1), p(sway, rand(40, 90), rand(180, 260) * Math.sign(sway), 0.95, 1, 0.55), p(sway * 1.6, rand(110, 200), rand(360, 520) * Math.sign(sway), 0.85, 0)];
      default:                                // s'éloigne (rapetisse) en remontant un peu
        return [p(0, 0, 0, 1, 1), p(sway * 0.3, -rand(10, 40), rand(-40, 40), 0.6, 1, 0.55), p(sway * 0.5, -rand(30, 70), rand(-60, 60), 0.3, 0)];
    }
  }

  async function feathersSettleIn() {
    const root = document.documentElement;
    let states = [];
    try { states = JSON.parse(sessionStorage.getItem(FEATHER_KEY)) || []; sessionStorage.removeItem(FEATHER_KEY); } catch (e) { /* rien */ }
    const layer = buildBurst(1);
    const feathers = states.map((s) => {
      const f = window.makeFeather();
      f.style.setProperty("--sw", `${Math.round(rand(900, 1700))}ms`);
      f.style.transform = featherTransform(s);        // exactement là où elle était sur la page d'avant
      f.style.opacity = String(DEPTHS[s.depth || "mid"].opacity);
      (s.depth === "far" ? layer.back : layer).appendChild(f);   // même profondeur qu'avant
      return [f, s];
    });
    root.classList.remove("arriving", "heal");
    await settle(3);
    announceReveal(false);
    // Fondu de la nouvelle page (le voile s'efface) pendant que les plumes retombent.
    // Les plumes restent visibles un court instant sur la nouvelle page, puis
    // disparaissent : tout est terminé en moins d'une seconde.
    const veil = layer.querySelector(".feather-burst__veil").animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: 500, easing: "ease-in-out", fill: "forwards" });
    const anims = feathers.map(([f, s]) =>
      f.animate(settleKeyframes(s,
        s.depth === "far" ? (Math.random() < 0.6 ? "recede" : "hover")      // au loin : s'éloigne ou flotte
        : s.depth === "near" ? (Math.random() < 0.7 ? "fall" : "spin")      // proche : tombe vite hors du cadre
        : BEHAVIORS[Math.floor(Math.random() * BEHAVIORS.length)]),
        { duration: rand(560, 760), delay: rand(0, 80), easing: "cubic-bezier(.3, 0, .5, 1)", fill: "forwards" })
    );
    await veil.finished;
    // La page est visible : on la rend cliquable tout de suite, les plumes
    // continuent de tomber par-dessus comme un simple décor.
    layer.style.pointerEvents = "none";
    busy = false;
    done(anims).then(() => { layer.back.remove(); layer.remove(); });
  }

  function sparkle(layer, x, y, delay) {
    const heart = document.createElement("span");
    heart.className = "heal-heart";
    heart.textContent = "♥";
    heart.style.left = `${x}px`;
    heart.style.top = `${y}px`;
    heart.style.animationDelay = `${delay * TIME}ms`;
    heart.style.setProperty("--r", `${rand(-20, 20)}deg`);
    layer.appendChild(heart);
  }

  /* -----------------------------------------------------------------------
     8) À L'ARRIVÉE SUR UNE PAGE
     --------------------------------------------------------------------- */
  async function arrive() {
    let data = null;
    try {
      data = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* rien */ }

    const root = document.documentElement;
    if (!data) { root.classList.remove("arriving", "heal"); return; }

    if (softMode()) {
      root.classList.remove("arriving", "heal");
      announceReveal(false);
      play(document.body, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
      return;
    }

    busy = true;
    if (hqMode()) { await feathersSettleIn(); return; }   // (rend la main dès la fin du fondu)
    if (data.mode === "heal" && isHome(location)) await rebuildHome();
    else await revealFromVoid(data);
    busy = false;
  }

  /* -----------------------------------------------------------------------
     9) INTERCEPTION DES CLICS (délégation d'événement)
     --------------------------------------------------------------------- */
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link) return;

    // Comportement normal pour : nouvel onglet, ctrl/cmd-clic, liens externes,
    // mailto:, ancres (#) sur la même page, téléchargements.
    if (link.target === "_blank" || link.hasAttribute("download")) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const url = new URL(link.href, location.href);
    if (url.protocol !== location.protocol || url.origin !== location.origin) return;
    if (url.pathname === location.pathname) {
      if (url.hash) return;        // ancre interne
      event.preventDefault();      // lien vers la page actuelle : on ne fait rien
      return;
    }

    event.preventDefault();
    // event.detail === 0 → "clic" déclenché au clavier (Entrée) : impact au centre
    const x = event.detail === 0 ? 50 : (event.clientX / innerWidth) * 100;
    const y = event.detail === 0 ? 50 : (event.clientY / innerHeight) * 100;
    // Vers l'accueil : Crazy Diamond (réparation). Ailleurs : la page casse.
    leave(url.href, x, y, isHome(url) && !isHome(location) ? "heal" : "break");
  });

  /* bfcache : avec "Précédent", le navigateur peut restaurer la page telle qu'on
     l'a quittée… éclats compris ! On nettoie. Doc : https://web.dev/articles/bfcache */
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      document.querySelectorAll(".shatter, .heal-layer, .wind-wipe, .feather-burst, .feather-burst-back").forEach((el) => el.remove());
      document.documentElement.classList.remove("arriving", "heal", "impact", "is-transitioning");
      document.body.getAnimations().forEach((a) => a.cancel());   // annule un fondu resté figé
      busy = false;
    }
  });

  // On attend DOMContentLoaded : effects.js (chargé après ce fichier) a alors fini
  // de construire la page (ゴゴゴ, graphique…), donc les copies seront complètes.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrive);
  else arrive();
})();
