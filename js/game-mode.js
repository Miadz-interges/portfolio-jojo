/* =========================================================================
   MODE « JEU MOBILE » (téléphones et tablettes uniquement)
   -------------------------------------------------------------------------
   1. Écran titre « タップしてスタート » au premier chargement.
      Un navigateur n'autorise le plein écran QUE juste après un geste de
      l'utilisateur (sécurité) : c'est pour ça que tous les jeux web ont un
      écran « touchez pour commencer ».
   2. Au toucher : plein écran (Fullscreen API) + blocage en paysage
      (Screen Orientation API). Marche sur Android ; iPhone ne le permet pas.
   3. Écran « tournez votre téléphone » si l'appareil est en portrait.
   4. Bouton plein écran dans la barre du haut : changer de page fait toujours
      sortir du plein écran dans un navigateur (limite des sites multi-pages).
      Installé sur l'écran d'accueil (manifest.webmanifest), le site reste en
      plein écran tout le temps, comme une vraie appli.
   Docs : https://developer.mozilla.org/fr/docs/Web/API/Fullscreen_API
          https://developer.mozilla.org/fr/docs/Web/API/ScreenOrientation/lock
   ========================================================================= */

(() => {
  "use strict";

  const root = document.documentElement;
  const touchDevice = window.matchMedia("(pointer: coarse)").matches;
  if (!touchDevice) return;                         // ordinateur : rien à faire

  const canFullscreen = Boolean(root.requestFullscreen || root.webkitRequestFullscreen);
  const inFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);

  async function goFullscreenLandscape() {
    try {
      if (!inFullscreen()) {
        if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: "hide" });
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      }
    } catch (e) { /* refusé ou non supporté : on continue sans */ }
    try {
      // Le blocage d'orientation ne marche qu'en plein écran (Android)
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape");
    } catch (e) { /* iPhone ou navigateur qui refuse : l'écran « tournez » prendra le relais */ }
  }

  /* 1) ÉCRAN TITRE ---------------------------------------------------------- */
  if (root.classList.contains("needs-start")) {
    const splash = document.createElement("div");
    splash.className = "game-splash";
    splash.setAttribute("role", "dialog");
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

    splash.addEventListener("click", async () => {
      try {
        sessionStorage.setItem("morioh-started", "1");
      } catch (e) { /* stockage bloqué */ }
      await goFullscreenLandscape();
      splash.classList.add("is-leaving");
      root.classList.remove("needs-start");
      // effects.js attend ce signal pour lancer la cascade d'entrée de la page
      document.dispatchEvent(new CustomEvent("morioh:reveal", { detail: { rebuilt: false } }));
      splash.addEventListener("animationend", () => splash.remove(), { once: true });
    }, { once: true });
  }

  /* 2) ÉCRAN « TOURNEZ VOTRE TÉLÉPHONE » ---------------------------------------
     Affiché par le CSS seulement en portrait (media query orientation). */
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

  /* 3) BOUTON PLEIN ÉCRAN dans la barre du haut ------------------------------- */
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
