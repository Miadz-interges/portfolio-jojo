/* =========================================================================
   GACHA — tirage d'un projet au hasard (page Projets)
   -------------------------------------------------------------------------
   1. TIRAGE PONDÉRÉ : on tire d'abord une RARETÉ selon les taux affichés
      (SSR 15 %, SR 35 %, R 50 %), puis un projet au hasard dans cette rareté.
      Chaque projet a sa rareté dans le HTML : <article data-rarity="SSR">.
   2. ANIMATION D'INVOCATION en étapes, comme dans les jeux :
        charge (cercle magique + ゴゴゴ) → rayon de lumière (sa couleur
        annonce la rareté) → [SSR : « SSR!! » + tremblement] → la carte se
        retourne. Chaque étape ajoute une classe CSS sur la <dialog> ;
        le CSS fait le reste.
   3. On peut passer l'animation ("Passer") : toutes les attentes se
      terminent immédiatement et on saute à la révélation.
   ========================================================================= */

(() => {
  "use strict";

  const banner = document.querySelector(".gacha-banner");
  if (!banner) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const softMode = () => reduceMotion || document.documentElement.dataset.style === "sobre";

  const RATES = [["SSR", 0.15], ["SR", 0.35], ["R", 0.5]];
  const STARS = { SSR: "★★★★★", SR: "★★★★", R: "★★★" };
  const cards = [...document.querySelectorAll(".project[data-rarity]")];
  let lastCard = null;

  /* --- 1) Tirage pondéré ------------------------------------------------------
     On tire un nombre entre 0 et 1, puis on "retire" la part de chaque rareté
     jusqu'à tomber dans la bonne tranche :
       0 ─── 0,15 ─────── 0,50 ─────────────── 1
         SSR       SR                R                                   */
  function draw() {
    let x = Math.random();
    let tier = "R";
    for (const [name, rate] of RATES) {
      if (x < rate) { tier = name; break; }
      x -= rate;
    }
    let pool = cards.filter((c) => c.dataset.rarity === tier && c !== lastCard);
    if (!pool.length) pool = cards.filter((c) => c !== lastCard);
    lastCard = pool[Math.floor(Math.random() * pool.length)];
    return lastCard;
  }

  /* --- La fenêtre d'invocation (une <dialog> plein écran) -------------------- */
  const dlg = document.createElement("dialog");
  dlg.className = "gacha-summon";
  dlg.setAttribute("aria-label", "Invocation de projet");
  dlg.innerHTML = `
    <div class="gs__rays" aria-hidden="true"></div>
    <div class="gs__circle" aria-hidden="true">
      <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="74"/>
        <polygon points="100,18 171,141 29,141"/><polygon points="100,182 29,59 171,59"/></svg>
    </div>
    <p class="gs__chant" aria-hidden="true">ゴゴゴゴ…</p>
    <div class="gs__beam" aria-hidden="true"></div>
    <p class="gs__rarity" aria-hidden="true"></p>
    <div class="gs__card">
      <div class="gs__face gs__back" aria-hidden="true"><span>AR</span></div>
      <div class="gs__face gs__front">
        <div class="project__cover gs__cover" aria-hidden="true"></div>
        <p class="gs__stars"></p>
        <p class="status gs__status"></p>
        <h3 class="gs__title"></h3>
        <ul class="tags gs__tags"></ul>
      </div>
    </div>
    <div class="gs__actions">
      <button class="btn gs__open" type="button">Ouvrir le dossier ▸</button>
      <button class="btn btn--alt gs__again" type="button">Retirer ×1</button>
      <button class="gs__close" type="button">Fermer</button>
    </div>
    <button class="gs__skip" type="button">Passer ▸▸</button>
    <p class="sr-only" aria-live="polite"></p>`;
  document.body.appendChild(dlg);

  const $ = (sel) => dlg.querySelector(sel);
  let current = null;

  /* Recopie le projet tiré dans la face avant de la carte */
  function fill(card) {
    const rarity = card.dataset.rarity;
    const cover = card.querySelector(".project__cover");
    $(".gs__cover").textContent = cover.textContent.trim();
    $(".gs__cover").style.cssText = cover.style.cssText;        // reprend --cover (la couleur)
    $(".gs__stars").textContent = `${rarity} ${STARS[rarity]}`;
    $(".gs__status").textContent = card.querySelector(".status")?.textContent ?? "";
    $(".gs__title").textContent = card.querySelector("h3").textContent;
    $(".gs__tags").replaceChildren(...[...card.querySelectorAll(".tags li")].slice(0, 4).map((li) => li.cloneNode(true)));
    $(".gs__rarity").textContent = `${rarity}!!`;
    $(".sr-only").textContent = `Projet tiré : ${card.querySelector("h3").textContent}, rareté ${rarity}.`;
    dlg.dataset.rarity = rarity;
  }

  /* --- 3) Attentes "sautables" ----------------------------------------------- */
  let skipping = false;
  let skipNow = null;
  const step = (ms) => skipping ? Promise.resolve() : new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    skipNow = () => { clearTimeout(t); resolve(); };
  });

  /* --- 2) La séquence d'invocation ------------------------------------------ */
  async function summon() {
    current = draw();
    fill(current);
    dlg.classList.remove("is-charging", "is-beam", "is-hype", "is-revealed");
    skipping = false;
    if (!dlg.open) dlg.showModal();
    void dlg.offsetWidth;                   // relance proprement les animations CSS

    if (softMode()) { dlg.classList.add("is-revealed"); return; }

    dlg.classList.add("is-charging");       // cercle magique + ゴゴゴ
    await step(1100);
    dlg.classList.add("is-beam");           // rayon de lumière couleur rareté + carte qui tombe
    await step(900);
    if (current.dataset.rarity === "SSR") {
      dlg.classList.add("is-hype");         // « SSR!! » + tremblement
      await step(900);
    }
    dlg.classList.add("is-revealed");       // la carte se retourne, boutons visibles
    $(".gs__open").focus({ preventScroll: true });
  }

  banner.querySelector(".gacha-pull").addEventListener("click", summon);
  $(".gs__skip").addEventListener("click", () => { skipping = true; skipNow?.(); });
  $(".gs__again").addEventListener("click", summon);
  $(".gs__close").addEventListener("click", () => dlg.close());
  // Ouvrir le dossier : on ferme l'invocation puis on clique sur le bouton de la carte
  $(".gs__open").addEventListener("click", () => {
    dlg.close();
    current?.querySelector(".project__open")?.click();
  });
  // Pendant l'animation, Échap passe l'animation au lieu de fermer
  dlg.addEventListener("cancel", (e) => {
    if (!dlg.classList.contains("is-revealed")) { e.preventDefault(); skipping = true; skipNow?.(); }
  });
})();
