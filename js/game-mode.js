/* =========================================================================
   ÉCRAN DE DÉMARRAGE + MODE « JEU MOBILE »
   -------------------------------------------------------------------------
   A. PREMIÈRE VISITE (tous les appareils) : avertissement « épilepsie
      photosensible ». L'univers JoJo contient des flashs, des inversions de
      couleurs et des tremblements. Si la personne y est sensible, on l'envoie
      dans l'univers Volley (aucun flash). Le choix est mémorisé (localStorage).
      Si le système demande déjà moins d'animations (prefers-reduced-motion),
      le bouton « Volley » est mis en avant.
   B. TÉLÉPHONE, visites suivantes : écran titre « タップしてスタート ».
      Un navigateur n'autorise le plein écran QUE juste après un geste de
      l'utilisateur : le toucher sur l'écran de démarrage sert de geste.
   C. Plein écran + blocage en paysage (Android), écran « tournez votre
      téléphone » en portrait, bouton plein écran dans la barre du haut.
   Docs : https://developer.mozilla.org/fr/docs/Web/API/Fullscreen_API
          https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold
   ========================================================================= */

(() => {
  "use strict";

  const root = document.documentElement;
  const touchDevice = window.matchMedia("(pointer: coarse)").matches;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canFullscreen = Boolean(root.requestFullscreen || root.webkitRequestFullscreen);
  const inFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* bloqué */ } };
  let needsSafety = true;
  try { needsSafety = !localStorage.getItem("morioh-safety"); } catch (e) { /* bloqué */ }

  async function goFullscreenLandscape() {
    if (!touchDevice) return;
    try {
      if (!inFullscreen()) {
        if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: "hide" });
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      }
    } catch (e) { /* refusé ou non supporté */ }
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape");
    } catch (e) { /* iPhone : l'écran « tournez » prend le relais */ }
  }

  /* Applique un univers et met à jour le bouton du haut */
  function setUniverse(style) {
    root.dataset.style = style;
    store("morioh-style", style);
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      const volley = style === "volley";
      btn.textContent = volley ? "Mode JoJo" : "Mode Volley";
      btn.setAttribute("aria-pressed", String(volley));
    });
  }

  /* Ferme l'écran de démarrage et lance la page */
  async function start(splash) {
    try { sessionStorage.setItem("morioh-started", "1"); } catch (e) { /* bloqué */ }
    await goFullscreenLandscape();
    splash.classList.add("is-leaving");
    root.classList.remove("needs-start");
    // effects.js attend ce signal pour lancer la cascade d'entrée de la page
    document.dispatchEvent(new CustomEvent("morioh:reveal", { detail: { rebuilt: false } }));
    splash.addEventListener("animationend", () => splash.remove(), { once: true });
    setTimeout(() => splash.remove(), 800);          // sécurité si les animations sont coupées
  }

  /* A + B) ÉCRAN DE DÉMARRAGE ------------------------------------------------ */
  if (root.classList.contains("needs-start")) {
    const splash = document.createElement("div");
    splash.setAttribute("role", "dialog");
    splash.setAttribute("aria-modal", "true");

    if (needsSafety) {
      // A) Avertissement épilepsie : écran calme (pas de rotation, pas de clignotement)
      splash.className = "game-splash game-splash--safety";
      splash.setAttribute("aria-labelledby", "safety-title");
      splash.innerHTML = `
        <div class="game-splash__content">
          <p class="safety__icon" aria-hidden="true">⚠</p>
          <h1 class="safety__title" id="safety-title">Avertissement — photosensibilité</h1>
          <p class="safety__text">
            L'univers <strong>JoJo</strong> contient des <strong>flashs lumineux</strong>, des inversions de couleurs
            et des effets rapides qui peuvent déclencher des crises chez les personnes atteintes
            d'<strong>épilepsie photosensible</strong>.
          </p>
          <p class="safety__question">Êtes-vous sensible aux flashs lumineux ?</p>
          <div class="safety__choices">
            <button class="safety__btn safety__btn--volley" type="button" data-universe="volley">
              <strong>Oui</strong><span>Univers Volley · sans aucun flash</span>
            </button>
            <button class="safety__btn safety__btn--jojo" type="button" data-universe="jojo">
              <strong>Non</strong><span>Univers JoJo · effets intenses</span>
            </button>
          </div>
          <p class="safety__note">Vous pourrez changer d'univers à tout moment avec le bouton en haut à droite.</p>
        </div>`;
      if (reduceMotion) splash.querySelector(".safety__btn--volley").classList.add("is-recommended");
      document.body.appendChild(splash);
      splash.querySelector(".safety__btn--volley").focus({ preventScroll: true });
      splash.querySelectorAll("[data-universe]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const universe = btn.dataset.universe;
          store("morioh-safety", universe === "volley" ? "sensible" : "ok");
          setUniverse(universe);
          start(splash);
        }, { once: true })
      );
    } else if (touchDevice) {
      // B) Écran titre de jeu mobile
      splash.className = "game-splash";
      splash.setAttribute("aria-label", "Écran de démarrage");
      splash.innerHTML = `
        <div class="game-splash__rays" aria-hidden="true"></div>
        <div class="game-splash__content">
          <span class="game-splash__badge" aria-hidden="true">AR</span>
          <p class="game-splash__name">Andriamihaja<br>Ranaivoson</p>
          <p class="game-splash__role">Architecte Data · Portfolio</p>
          <button class="game-splash__start" type="button">
            <span class="game-splash__jp" aria-hidden="true">タップしてスタート</span>
            Touchez pour commencer
          </button>
          <p class="game-splash__hint">Plein écran · mode paysage</p>
        </div>`;
      document.body.appendChild(splash);
      splash.addEventListener("click", () => start(splash), { once: true });
    } else {
      root.classList.remove("needs-start");
    }
  }

  if (!touchDevice) return;                         // la suite ne concerne que les écrans tactiles

  /* C) « TOURNEZ VOTRE TÉLÉPHONE » (affiché par le CSS seulement en portrait) */
  const hint = document.createElement("div");
  hint.className = "rotate-hint";
  hint.innerHTML = `
    <div class="rotate-hint__phone" aria-hidden="true"></div>
    <p class="rotate-hint__jp" aria-hidden="true">画面を横にしてください</p>
    <p class="rotate-hint__txt">Tournez votre téléphone en mode paysage</p>
    <button class="rotate-hint__skip" type="button">Continuer en portrait</button>`;
  document.body.appendChild(hint);
  hint.querySelector(".rotate-hint__skip").addEventListener("click", () => {
    try { sessionStorage.setItem("morioh-portrait-ok", "1"); } catch (e) { /* rien */ }
    root.classList.add("portrait-ok");
  });

  /* Bouton plein écran dans la barre du haut */
  if (canFullscreen) {
    const hud = document.querySelector(".hud");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fs-toggle";
    btn.setAttribute("aria-label", "Passer en plein écran");
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
    hud?.prepend(btn);
    const refresh = () => { btn.hidden = inFullscreen(); };
    document.addEventListener("fullscreenchange", refresh);
    refresh();
    btn.addEventListener("click", goFullscreenLandscape);
  }
})();
