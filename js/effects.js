/* =========================================================================
   EFFETS DÉCORATIFS
     1. "ゴゴゴゴ" (menacing) autour des éléments [data-menacing]
     2. Graphique de statistiques de Stand (radar hexagonal en SVG)
     3. Formulaire de contact (démo, sans serveur)
   ========================================================================= */

(() => {
  "use strict";
  const rand = (min, max) => min + Math.random() * (max - min);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. ゴゴゴゴ ---------------------------------------------------------------
     <div data-menacing="8"> → crée 8 caractères ゴ placés au hasard.
     Les valeurs aléatoires sont passées au CSS via des variables (--x, --y…). */
  document.querySelectorAll("[data-menacing]").forEach((el) => {
    const count = Number(el.dataset.menacing) || 6;
    for (let i = 0; i < count; i++) {
      const go = document.createElement("span");
      go.className = "go";
      go.textContent = "ゴ";
      go.setAttribute("aria-hidden", "true");   // purement décoratif
      // On place les ゴ sur les bords (à gauche ou à droite).
      // Avec data-menacing-out, ils sont placés EN DEHORS de l'élément (utile pour la modale).
      const out = el.hasAttribute("data-menacing-out");
      const side = i % 2 === 0 ? (out ? rand(-16, -7) : rand(-6, 12)) : (out ? rand(99, 106) : rand(80, 98));
      go.style.setProperty("--x", `${side}%`);
      go.style.setProperty("--y", `${rand(-5, 90)}%`);
      go.style.setProperty("--s", `${rand(1.6, 3.2)}rem`);
      go.style.setProperty("--r", `${rand(-18, 18)}deg`);
      go.style.setProperty("--d", `${rand(0, 1.4)}s`);
      el.appendChild(go);
    }
  });

  /* 2. GRAPHIQUE DE STAND -----------------------------------------------------
     <div class="stand-chart" data-stats='{"HTML/CSS":"A", ...}'>
     Les notes vont de E (min) à A, plus S pour "hors norme" : S touche le bord
     extérieur (anneau en pointillés), au-delà de l'anneau A.
     On calcule les sommets d'un hexagone avec un peu de trigonométrie :
       x = centreX + cos(angle) × rayon
       y = centreY + sin(angle) × rayon                                  */
  const GRADES = { S: 6, A: 5, B: 4, C: 3, D: 2, E: 1 };
  const MAX = 6; // nombre de niveaux (E → S)
  const SVG_NS = "http://www.w3.org/2000/svg";

  document.querySelectorAll(".stand-chart[data-stats]").forEach((el) => {
    const stats = JSON.parse(el.dataset.stats);
    const names = Object.keys(stats);
    const n = names.length;
    const cx = 150, cy = 150, R = 95;

    // Angle du i-ème axe ; -90° pour que le premier pointe vers le haut
    const point = (i, r) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    const polygon = (radiusOf) =>
      names.map((_, i) => point(i, radiusOf(i)).map((v) => v.toFixed(1)).join(",")).join(" ");

    let svg = "";
    // Anneaux de E à A, puis l'anneau S en pointillés
    for (let g = 1; g <= MAX; g++) {
      svg += `<polygon class="ring${g === MAX ? " ring--s" : ""}" points="${polygon(() => (R * g) / MAX)}"/>`;
    }
    // Axes
    names.forEach((_, i) => {
      const [x, y] = point(i, R);
      svg += `<line class="axis" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`;
    });
    // Valeurs
    svg += `<polygon class="value" points="${polygon((i) => (R * GRADES[stats[names[i]]]) / MAX)}"/>`;
    // Étiquettes
    names.forEach((name, i) => {
      const [x, y] = point(i, R + 32);
      const anchor = Math.abs(x - cx) < 5 ? "middle" : x > cx ? "start" : "end";
      svg += `<text class="stat-name" x="${x}" y="${y - 4}" text-anchor="${anchor}">${name}</text>`;
      svg += `<text class="stat-grade${stats[name] === "S" ? " stat-grade--s" : ""}" style="--k:${i}" x="${x}" y="${y + 22}" text-anchor="${anchor}">${stats[name]}</text>`;
    });

    const root = document.createElementNS(SVG_NS, "svg");
    root.setAttribute("viewBox", "-50 -20 400 350");
    root.setAttribute("role", "img");
    root.setAttribute(
      "aria-label",
      "Statistiques : " + names.map((k) => `${k} ${stats[k]}`).join(", ")
    );
    root.innerHTML = svg;
    el.appendChild(root);
  });

  /* 3. BASCULE DE THÈME ---------------------------------------------------------
     Le thème est un simple attribut sur <html> : data-style="jojo" ou "haikyuu".
     Tout le reste est fait en CSS (voir la section 9 de style.css).
     Le choix est mémorisé dans localStorage, relu par le mini script du <head>. */
  const root = document.documentElement;
  const toggles = document.querySelectorAll("[data-theme-toggle]");

  function refreshToggles() {
    const hq = root.dataset.style === "haikyuu";
    toggles.forEach((btn) => {
      btn.textContent = hq ? "Mode JoJo" : "Mode Haikyū";
      btn.setAttribute("aria-pressed", String(hq));
      btn.title = hq ? "Univers JoJo (contient des flashs)" : "Univers Haikyū (sans flash)";
    });
  }
  toggles.forEach((btn) =>
    btn.addEventListener("click", () => {
      const swap = () => {
        root.dataset.style = root.dataset.style === "haikyuu" ? "jojo" : "haikyuu";
        try { localStorage.setItem("morioh-style", root.dataset.style); } catch (e) { /* stockage bloqué */ }
        refreshToggles();
      };
      // View Transitions API : le navigateur photographie la page, applique le
      // changement, puis fait un fondu entre les deux états. Sinon : changement direct.
      // Doc : https://developer.mozilla.org/fr/docs/Web/API/View_Transition_API
      if (document.startViewTransition && !reduceMotion) document.startViewTransition(swap);
      else swap();
    })
  );
  refreshToggles();

  /* 4. MODALES "APPARITION DE STAND" --------------------------------------------
     Une seule <dialog> par page. Au clic sur "Ouvrir le dossier", on recopie
     dans la modale : la vignette, le statut, le titre et le contenu du <template>
     de la carte. Le contenu d'un <template> n'est pas affiché ni exécuté :
     on le duplique avec template.content.cloneNode(true).
     Doc : https://developer.mozilla.org/fr/docs/Web/HTML/Element/template */
  const modal = document.querySelector("#stand-modal");
  if (modal) {
    const cover = modal.querySelector(".stand-modal__cover");
    const status = modal.querySelector(".stand-modal__status");
    const title = modal.querySelector(".stand-modal__title");
    const body = modal.querySelector(".stand-modal__body");
    let lastButton = null;   // pour rendre le focus au bon bouton à la fermeture

    document.querySelectorAll(".project__open").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".project");
        const cardCover = card.querySelector(".project__cover");
        cover.replaceChildren(...cardCover.cloneNode(true).childNodes);   // texte + image + logo
        cover.className = cardCover.className + " stand-modal__cover";
        cover.style.cssText = cardCover.style.cssText;   // reprend --cover (la couleur)
        status.textContent = card.querySelector(".status")?.textContent ?? "";
        title.textContent = card.querySelector("h3").textContent;
        body.replaceChildren(card.querySelector("template.project__details").content.cloneNode(true));
        lastButton = btn;
        modal.classList.remove("is-closing");
        modal.showModal();
        modal.querySelector(".stand-modal__panel").scrollTop = 0;
      });
    });

    // Fermeture animée : on joue l'animation de sortie, PUIS on ferme vraiment.
    function closeModal() {
      if (!modal.open || modal.classList.contains("is-closing")) return;
      modal.classList.add("is-closing");
      const finish = () => {
        modal.classList.remove("is-closing");
        modal.close();
        lastButton?.focus();
      };
      // animationend peut ne jamais arriver (animations désactivées) : sécurité avec un délai
      const timer = setTimeout(finish, 300);
      modal.querySelector(".stand-modal__frame").addEventListener(
        "animationend",
        () => { clearTimeout(timer); finish(); },
        { once: true }
      );
    }

    modal.querySelector(".stand-modal__close").addEventListener("click", closeModal);
    // Échap déclenche l'événement "cancel" : on l'annule pour jouer notre animation
    modal.addEventListener("cancel", (event) => { event.preventDefault(); closeModal(); });
    // Clic sur le voile (en dehors du panneau) : la cible est la <dialog> elle-même
    modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
  }

  /* 6. MOTION DESIGN ------------------------------------------------------------
     a) cascade d'entrée  b) inclinaison 3D des cartes  c) onomatopée au clic */
  const isJojo = () => root.dataset.style !== "haikyuu";

  // Le texte de chaque vignette est mis dans un <span> pour l'animer à part
  document.querySelectorAll(".projects .project__cover").forEach((cover) => {
    const span = document.createElement("span");
    span.className = "project__cover-text";
    span.textContent = cover.textContent;
    cover.replaceChildren(span);
  });

  // Images et logos de projets : renseignés dans le HTML (data-cover, data-logo).
  // Vides = on garde la vignette dessinée en CSS. Voir IMAGES.md pour les formats.
  document.querySelectorAll(".project").forEach((card) => {
    const cover = card.querySelector(".project__cover");
    if (!cover) return;
    if (card.dataset.cover) {
      const img = new Image();
      img.className = "project__img";
      img.src = card.dataset.cover;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      cover.prepend(img);
      cover.classList.add("has-img");
    }
    if (card.dataset.logo) {
      const logo = new Image();
      logo.className = "project__logo";
      logo.src = card.dataset.logo;
      logo.alt = "";
      cover.append(logo);
    }
  });

  // a) Cascade d'entrée : on numérote les éléments du premier écran (--i).
  //    Si on arrive par une transition, on attend que transition.js annonce que la
  //    page devient visible (événement "morioh:reveal") : la cascade ne se joue
  //    pas en cachette derrière l'animation. Après une reconstruction Crazy Diamond,
  //    pas de cascade : les blocs ont déjà eu leur propre animation.
  function startCascade() {
    root.style.setProperty("--reveal-base", "60ms");
    const targets = document.querySelectorAll(
      "main > h1, .cut-hero > :not(.go), .cut-town, .cut-stand, .gacha-btn, .ticker, .chapters, #perso > .group-title, .profile > .panel, .profile__side > .panel, .contact > .panel, .id-card"
    );
    targets.forEach((el, i) => {
      el.style.setProperty("--i", i);
      el.classList.add("reveal");
      // une fois jouée, on retire la classe (seulement pour SA propre animation,
      // pas celle d'un enfant qui "remonte" jusqu'à lui)
      el.addEventListener("animationend", function end(e) {
        if (e.target !== el) return;
        el.classList.remove("reveal");
        el.removeEventListener("animationend", end);
      });
    });
  }
  let pendingTransition = null;
  try { pendingTransition = JSON.parse(sessionStorage.getItem("morioh-break")); } catch (e) { /* rien */ }
  if (!reduceMotion) {
    if (pendingTransition || root.classList.contains("needs-start")) {
      document.addEventListener("morioh:reveal", (e) => { if (!e.detail.rebuilt) startCascade(); }, { once: true });
    } else {
      startCascade();
    }
  }

  // b) Inclinaison 3D qui suit la souris (souris uniquement, pas au doigt)
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".projects .project").forEach((card) => {
      card.addEventListener("pointermove", (event) => {
        if (!isJojo()) return;
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;   // 0 à gauche → 1 à droite
        const y = (event.clientY - box.top) / box.height;   // 0 en haut  → 1 en bas
        card.classList.add("is-tilting");
        card.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
        card.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
      });
      card.addEventListener("pointerleave", () => {
        card.classList.remove("is-tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  // c) Onomatopée au clic sur les boutons et liens principaux
  const SFX = ["ドン!", "バン!", "ドドン!", "ゴッ!", "バーン!"];
  document.addEventListener("pointerdown", (event) => {
    if (reduceMotion || !isJojo()) return;
    if (!event.target.closest(".btn, .gacha-btn, .gacha-pull, .project__open, .site-nav a, .theme-toggle, .chapters a")) return;
    const burst = document.createElement("span");
    burst.className = "burst";
    burst.setAttribute("aria-hidden", "true");
    burst.textContent = SFX[Math.floor(Math.random() * SFX.length)];
    burst.style.setProperty("--x", `${event.clientX}px`);
    burst.style.setProperty("--y", `${event.clientY}px`);
    burst.style.setProperty("--r", `${rand(-16, 10)}deg`);
    document.body.appendChild(burst);
    burst.addEventListener("animationend", () => burst.remove(), { once: true });
  });

  /* 7. PLUMES QUI DÉRIVENT EN FOND (univers Haikyū) ----------------------------
     Créées une seule fois ; le CSS ne les affiche qu'en mode Haikyū et les coupe
     si l'utilisateur demande moins d'animations. Délais NÉGATIFS : chaque plume
     démarre "en cours de route", l'écran n'est jamais vide au chargement. */
  if (!reduceMotion) {
    const air = document.createElement("div");
    air.className = "feather-air";
    air.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 7; i++) {
      const f = window.makeFeather ? window.makeFeather() : document.createElement("div");
      f.style.setProperty("--y", `${rand(8, 88)}%`);
      f.style.setProperty("--s", rand(0.6, 1.3).toFixed(2));
      const t = rand(18, 30);
      f.style.setProperty("--t", `${t.toFixed(1)}s`);
      f.style.setProperty("--d", `${(-rand(0, t)).toFixed(1)}s`);
      f.style.setProperty("--sw", `${rand(2.4, 4.2).toFixed(1)}s`);       // balancement lent
      f.style.setProperty("--sd", `${(-rand(0, 4)).toFixed(1)}s`);
      air.appendChild(f);
    }
    document.body.prepend(air);
  }

  /* 8. TEST DE FLUIDITÉ (une seule fois par appareil) -------------------------
     On mesure le temps entre les images pendant ~1 s, une fois la page calme.
     Si l'appareil n'arrive pas à tenir environ 40 images/seconde sur une page
     presque immobile, les transitions passent en version allégée (data-perf="low").
     Le résultat est mémorisé : le test ne se refait pas à chaque page. */
  let perfKnown = false;
  try { perfKnown = Boolean(localStorage.getItem("morioh-perf") || localStorage.getItem("morioh-perf-auto")); } catch (e) { /* rien */ }
  if (!perfKnown && root.dataset.perf !== "low") {
    window.addEventListener("load", () => {
      setTimeout(() => {
        const gaps = [];
        let last = performance.now();
        const tick = (now) => {
          gaps.push(now - last);
          last = now;
          if (gaps.length < 60) requestAnimationFrame(tick);
          else {
            gaps.sort((a, b) => a - b);
            const median = gaps[Math.floor(gaps.length / 2)];
            const verdict = median > 25 ? "low" : "ok";
            try { localStorage.setItem("morioh-perf-auto", verdict); } catch (e) { /* rien */ }
            if (verdict === "low") root.dataset.perf = "low";
          }
        };
        requestAnimationFrame(tick);
      }, 1500);
    }, { once: true });
  }

  /* 5. FORMULAIRE (démo) ------------------------------------------------------
     Un site statique n'a pas de serveur pour recevoir les messages.
     Pour un vrai envoi : Formspree, Netlify Forms, EmailJS… (voir README). */
  const form = document.querySelector("#contact-form");
  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const status = form.querySelector(".form__status");
      if (!form.checkValidity()) {        // validation HTML native (required, type=email)
        form.reportValidity();
        return;
      }
      const name = form.elements.name.value.trim();
      status.textContent = `ゴゴゴ… Message reçu, ${name} ! (démo : aucun envoi réel)`;
      form.reset();
    });
  }
})();
