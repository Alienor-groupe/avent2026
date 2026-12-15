/* =====================================================================
   CONTENUS DES CASES ET MINI-JEUX
   Principe « tout sur un écran » : chaque rendu fournit
     - gauche : le texte (consigne, compteur, réponse d'hier, boutons)
     - droite : le jeu, la citation ou la réponse (facultatif)
   La colonne de droite a une hauteur fixe : les jeux s'y adaptent
   (requêtes de conteneur CSS) au lieu de faire défiler la fenêtre.
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- Utilitaires ---------- */
  function el(tag, attrs, enfants) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "html") e.innerHTML = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    (Array.isArray(enfants) ? enfants : [enfants]).forEach(c => {
      if (c === undefined || c === null || c === false) return;
      e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }
  /* ---------- Participation au tirage ----------
     1) envoi direct (Power Automate) : champ e-mail dans la case, sans quitter le calendrier ;
     2) sinon : ouverture du Forms, prérempli avec le numéro de la case. */
  const memo = {
    lire(k, d) { try { const v = localStorage.getItem("avent-" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    ecrire(k, v) { try { localStorage.setItem("avent-" + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
  };
  /* Agrandir une zone de jeu : plein écran si le navigateur l'autorise, sinon calque sur toute la fenêtre.
     Un bouton « Réduire » permet toujours d'en sortir. */
  function agrandirZone(zone, apres) {
    const reduire = () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (zone.classList.contains("agrandi")) { zone.classList.remove("agrandi"); if (zone._place) { zone._place.replaceWith(zone); zone._place = null; } }
      setTimeout(() => apres && apres(), 120);
    };
    zone._reduire = reduire;
    if (!zone.querySelector(":scope > .z-reduire")) {
      const r = el("button", { type: "button", class: "z-reduire", "aria-label": "Réduire" }, "✕ Réduire");
      r.addEventListener("click", (e) => { e.stopPropagation(); reduire(); });
      zone.appendChild(r);
    }
    const p = zone.requestFullscreen ? zone.requestFullscreen() : Promise.reject();
    p.catch(() => {
      // la carte (flou d'arrière-plan) piège les éléments « fixed » : on déplace la zone à la racine le temps de l'agrandissement
      zone._place = document.createComment("zone"); zone.replaceWith(zone._place); document.body.appendChild(zone);
      zone.classList.add("agrandi");
    }).finally(() => setTimeout(() => apres && apres(), 120));
  }
  addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".agrandi").forEach(z => z._reduire ? z._reduire() : z.classList.remove("agrandi")); });

  /* Encadré « Grand jeu de Noël » : titre + accroche + ⓘ, et l'action (bouton rouge) en bas à gauche, dans l'encadré */
  function blocTirage(cas, cfg) {
    const T = cfg.tirage || {};
    const bulle = el("div", { class: "c-conditions", hidden: true, role: "note" }, paragraphes(T.conditions || ""));
    const info = el("button", { type: "button", class: "c-info", "aria-label": "Conditions du jeu", "aria-expanded": "false", title: "Conditions du jeu" }, "i");
    info.addEventListener("click", (e) => { e.stopPropagation(); bulle.hidden = !bulle.hidden; info.setAttribute("aria-expanded", String(!bulle.hidden)); });
    const action = el("div", { class: "c-jeu-action" });
    const aJouer = !!(cfg.tirage && cfg.tirage.finirLeJeu) && JEUX.has((cas.contenu || {}).type) && !new Set(memo.lire("finis", [])).has(cas.numero) && !new Set(memo.lire("tickets", [])).has(cas.numero);
    const accroche = el("span", {}, T.accroche || "Une participation par jour : ouvrez la case, cliquez, c'est tout !");
    const boite = el("div", { class: "c-tirage c-jeu" }, [
      el("div", { class: "c-jeu-tete" }, [
        el("span", { class: "c-jeu-cadeau", "aria-hidden": "true", html: `<svg viewBox="0 0 64 64"><rect x="10" y="27" width="44" height="29" rx="3" fill="#c0392b"/><rect x="7" y="19" width="50" height="10" rx="3" fill="#a52d22"/><rect x="28.5" y="19" width="7" height="37" fill="#f2c14e"/><path d="M32 19c-5-9-15-10-14-3 1 4 8 4 14 3zm0 0c5-9 15-10 14-3-1 4-8 4-14 3z" fill="#f2c14e"/></svg>` }),
        el("div", { class: "c-jeu-textes" }, [el("strong", {}, T.titre || "Grand jeu de Noël"), accroche]),
        info]),
      bulle, action]);
    if (aJouer) {
      // bouton verrouillé tant que le jeu n'est pas terminé
      const verrou = el("p", { class: "c-verrou" }, [el("span", { "aria-hidden": "true" }, "🔒"), " Terminez le jeu pour débloquer votre chance"]);
      action.hidden = true; boite.classList.add("verrouille"); boite.insertBefore(verrou, action);
      const ecoute = (e) => {
        if (e.detail.numero !== cas.numero) return;
        document.removeEventListener("avent:fini", ecoute);
        verrou.remove(); action.hidden = false; boite.classList.remove("verrouille"); boite.classList.add("debloque");
      };
      document.addEventListener("avent:fini", ecoute);
    }
    // coup de pouce : partie terminée (gagnée ou non) et pas encore participé →
    // une phrase de rappel s'affiche sous le résultat du jeu, et la barre du bas s'illumine (le bouton ne change pas)
    if (!aJouer) {
      const pouce = (e) => {
        if (e.detail.numero !== cas.numero) return;
        document.removeEventListener("avent:fini", pouce); document.removeEventListener("avent:essai", pouce);
        if (new Set(memo.lire("tickets", [])).has(cas.numero) || !action.querySelector(".c-rouge, .c-envoi")) return;
        let carte = boite; while (carte && !(carte.querySelector && carte.querySelector(".c-bloc"))) carte = carte.parentElement;
        if (carte && !carte.querySelector(".c-rappel-chance")) {
          const rappel = el("p", { class: "c-rappel-chance" }, "🎁 N'oubliez pas de tenter votre chance au Grand jeu, juste en dessous !");
          // écran de fin du quiz, sinon dernier message de résultat (jamais le compteur), dans le jeu de préférence
          const fin = carte.querySelector(".c-bloc .q-fin");
          const visibles = (sel) => [...carte.querySelectorAll(sel)].filter(z => z.textContent.trim() && !z.closest(".c-jeu") && !z.matches(".c-compteur, .q-points"));
          const dansJeu = visibles(".c-droite-in [aria-live]:not([aria-live=off]), .c-droite-in .c-bravo, .c-droite-in .c-retour");
          const ailleurs = visibles(".c-bloc [aria-live]:not([aria-live=off]), .c-bloc .c-bravo, .c-bloc .c-retour");
          const apres = dansJeu[dansJeu.length - 1] || ailleurs[ailleurs.length - 1];
          if (fin) fin.appendChild(rappel);
          else if (apres) { const conteneur = apres.parentElement && apres.parentElement.closest("[aria-live]:not([aria-live=off])"); (conteneur && carte.contains(conteneur) ? conteneur : apres).after(rappel); }
          else (carte.querySelector(".c-sous-jeu") || carte.querySelector(".c-bloc")).appendChild(rappel);
        }
        boite.classList.remove("coup-de-pouce"); void boite.offsetWidth; boite.classList.add("coup-de-pouce");
      };
      document.addEventListener("avent:fini", pouce); document.addEventListener("avent:essai", pouce);
    }
    // participations closes après la date de clôture
    if (T.cloture && new Date() > new Date(T.cloture)) {
      action.append(el("p", { class: "c-jeu-msg" }, "Les participations sont closes. Résultats du tirage le lundi 4 janvier sur Agora !"));
      return boite;
    }
    // garde-fou : une case pas encore ouverte « pour de vrai » (mode démo, admin) n'envoie jamais de participation
    const vraieDate = cas.date ? (([y, m, d]) => new Date(y, m - 1, d))(cas.date.split("-").map(Number)) : null;
    if (vraieDate && new Date() < vraieDate) {
      action.append(el("p", { class: "c-jeu-msg" }, `Mode test : la participation à cette case ouvrira le ${vraieDate.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`));
      return boite;
    }
    if (cfg.envoiDirect) {
      const tickets = new Set(memo.lire("tickets", []));
      const compteur = () => el("small", { class: "c-tickets" }, tickets.size > 1 ? `${tickets.size} jours de participation` : "");
      const fait = () => { action.replaceChildren(el("p", { class: "c-ticket-ok" }, "✓ Participation du jour enregistrée. Bonne chance !"), compteur()); };
      if (tickets.has(cas.numero)) { fait(); return boite; }
      const champ = el("input", { type: "email", class: "c-mail", placeholder: (cfg.domainesAutorises || []).length ? "prenom.nom@" + cfg.domainesAutorises[0] : "Votre e-mail pro", autocomplete: "email", "aria-label": "Votre adresse e-mail professionnelle", value: memo.lire("email", "") });
      const erreur = el("small", { class: "c-erreur", role: "alert" });
      const envoyer = el("button", { type: "submit", class: "c-bouton c-rouge" }, "Envoyer");
      const form = el("form", { class: "c-envoi", hidden: true, novalidate: true }, [champ, envoyer]);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const mail = champ.value.trim().toLowerCase(), doms = cfg.domainesAutorises || [];
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { erreur.textContent = "Adresse e-mail incomplète."; champ.focus(); return; }
        if (doms.length && !doms.some(d => mail.endsWith("@" + d) || mail.endsWith("." + d))) { erreur.textContent = "Utilisez votre adresse e-mail professionnelle du groupe."; champ.focus(); return; }
        erreur.textContent = ""; envoyer.disabled = true; envoyer.textContent = "Envoi…";
        const jour = new Date().toISOString();
        const url = cfg.envoiDirect + (cfg.envoiDirect.includes("?") ? "&" : "?") + new URLSearchParams({ email: mail, case: String(cas.numero), date: jour });
        try {
          // requête « simple » : passe sans autorisation particulière ; la réponse n'est pas lisible (mode no-cors)
          await fetch(url, { method: "POST", mode: "no-cors", body: JSON.stringify({ email: mail, case: cas.numero, date: jour }) });
          memo.ecrire("email", mail); tickets.add(cas.numero); memo.ecrire("tickets", [...tickets]);
          window.AgoraAvent && window.AgoraAvent.suivi("participation", { numero: cas.numero });
          fait();
          if (cas.numero === 24) setTimeout(finDeParcours, 1200);   // dernière participation : bravo + avis
        } catch (err) {
          erreur.textContent = "Envoi impossible pour le moment. Vérifiez votre connexion et réessayez.";
          envoyer.disabled = false; envoyer.textContent = "Envoyer";
        }
      });
      const ouvrir = el("button", { type: "button", class: "c-bouton c-rouge" }, "🎁 Je tente ma chance");
      ouvrir.addEventListener("click", () => { ouvrir.hidden = true; form.hidden = false; champ.focus(); });
      action.append(ouvrir, form, erreur, compteur());
      return boite;
    }
    let url = cfg.formsUnique;
    if (url && cfg.formsChampCase) url += (url.includes("?") ? "&" : "?") + cfg.formsChampCase + "=" + encodeURIComponent(String(cas.numero));
    action.append(url
      ? el("a", { class: "c-bouton c-rouge", href: url, target: "_blank", rel: "noopener", onclick: (e) => {
          window.AgoraAvent.suivi("participation", { numero: cas.numero });
          const a = e.currentTarget; setTimeout(() => { a.textContent = "↗ Formulaire ouvert : cliquez sur « Envoyer »"; a.classList.add("c-fait"); }, 400);
        } }, "🎁 Je tente ma chance")
      : note("Bouton « Je tente ma chance » : lien du Forms à renseigner (formsUnique dans config.js)."));
    return boite;
  }

  function paragraphes(t) {
    return String(t || "").split(/\n{2,}/).filter(Boolean).map(p => {
      const e = el("p"); p.split("\n").forEach((l, i) => { if (i) e.appendChild(el("br")); e.appendChild(document.createTextNode(l)); }); return e;
    });
  }
  const aCompleter = (t) => /\[[^\]]+\]/.test(t || "");
  const note = (t) => el("p", { class: "c-note" }, t);
  const bravo = (t) => el("p", { class: "c-bravo", role: "status" }, t);
  /* Chrono générique des jeux de semaine : compte le temps (sans limite), démarre à la première interaction.
     Créé par rendre() avant le jeu ; le jeu appelle tempsJeu() à la fin pour l'arrêter et lire le temps. */
  let chronoCourant = null;
  const duree = (s) => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
  function creerChrono(visible) {
    const e = el("p", { class: "er-chrono jeu-chrono", "aria-live": "off", hidden: !visible }, "⏱ 0:00");
    let debut = 0, fin = 0, tic = null;
    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    const lire = () => fin || (debut ? Math.max(1, Math.round((performance.now() - debut) / 1000)) : 0);
    const maj = () => { if (!e.isConnected && debut) { clearInterval(tic); return; } e.textContent = "⏱ " + mmss(fin || (debut ? (performance.now() - debut) / 1000 : 0)); };
    return {
      el: e,
      demarrer() { if (debut || fin) return; debut = performance.now(); tic = setInterval(maj, 250); },
      arreter() { if (!fin) { fin = lire() || 1; clearInterval(tic); maj(); e.classList.add("fini"); } return fin; }
    };
  }
  /** Arrête le chrono du jeu en cours et renvoie le temps (secondes). */
  const tempsJeu = () => chronoCourant ? chronoCourant.arreter() : 0;
  const plur = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

  /* Records anonymes : le meilleur score de tout le groupe (script Google), sinon le record personnel.
     sens = "max" (plus c'est haut, mieux c'est) ou "min" (temps : plus c'est court, mieux c'est). */
  /* Porte ronde de chambre forte posée sur l'ouverture de l'illustration (S.porte = [centreX %, centreY %, diamètre en % de la largeur]) */
  function coffreRond(S, molettes) {
    const [cx, cy, d] = S.porte || [54.7, 51, 88.5];
    const rivets = Array.from({ length: 16 }, (_, k) => { const a = k * Math.PI / 8; return `<circle cx="${(50 + 45.5 * Math.cos(a)).toFixed(2)}" cy="${(50 + 45.5 * Math.sin(a)).toFixed(2)}" r="1.5"/>`; }).join("");
    const deco = el("span", { class: "cfr-deco", "aria-hidden": "true", html: `<svg viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="49" fill="none" stroke="#b98a3e" stroke-width="2.4"/><circle cx="50" cy="50" r="42" fill="none" stroke="rgba(30,36,60,.35)" stroke-width="1"/>
      <g fill="#d9b25f" stroke="#7a5420" stroke-width=".35">${rivets}</g>
      <circle cx="50" cy="50" r="30" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/>
      <rect x="1.5" y="34" width="5" height="9" rx="1.5" fill="#c99b45"/><rect x="1.5" y="57" width="5" height="9" rx="1.5" fill="#c99b45"/></svg>` });
    const porte = el("div", { class: "cfr-porte", style: `left:${cx - d / 2}%;width:${d}%;top:calc(${cy}% - ${d / 2 * 1.5}%)` },
      [deco, el("div", { class: "cfr-face" }, [el("span", { class: "cf-volant", "aria-hidden": "true" }), molettes])]);
    return el("div", { class: "cf-coffre cf-rond" }, [el("img", { class: "cfr-scene", src: S.image, alt: S.alt || "", draggable: "false" }), porte]);
  }

  const records = {
    groupe: null, promesse: null,
    test() { const q = location.search; return document.documentElement.classList.contains("admin") || /[?&](admin|demo|jour)\b/.test(q) || /^#(demo|admin)$/.test(location.hash); },
    url(params) { const u = window.AVENT_CONFIG.envoiDirect; return u ? u + (u.includes("?") ? "&" : "?") + new URLSearchParams(params) : ""; },
    lire() {
      if (!this.promesse) this.promesse = (async () => {
        const u = this.url({ action: "records" }); if (!u || location.protocol === "file:") return {};
        try { const r = await fetch(u, { cache: "no-store" }); const j = await r.json(); return (j && j.records) || {}; } catch (e) { return {}; }
      })();
      return this.promesse;
    },
    /** Affiche le record à battre sans enregistrer de score (partie pas parfaite). */
    aBattre(numero, sens, format, message) {
      const p = el("p", { class: "c-record" }, message || "");
      const perso = Number(memo.lire("rec-" + numero, 0)) || 0;
      const ecrire = (ref) => { p.textContent = (message ? message + " " : "") + (ref ? `🏆 Record à battre : ${format(ref)}` : ""); };
      ecrire(perso);
      this.lire().then(g => { const v = Number(g[String(numero)]); const ref = isFinite(v) && v > 0 ? (perso ? (sens === "min" ? Math.min(v, perso) : Math.max(v, perso)) : v) : perso; ecrire(ref); });
      return p;
    },
    /** Enregistre le score et renvoie la ligne à afficher : « Nouveau record ! » ou « Record à battre : … ». */
    ligne(numero, valeur, sens, format) {
      const p = el("p", { class: "c-record" }, "");
      const mieux = (a, b) => sens === "min" ? a < b : a > b;
      const perso = Number(memo.lire("rec-" + numero, 0)) || 0;
      if (!perso || mieux(valeur, perso)) memo.ecrire("rec-" + numero, valeur);
      const u = this.url({ action: "score", case: String(numero), valeur: String(valeur), sens });
      if (u && !this.test() && location.protocol !== "file:") { try { fetch(u, { mode: "no-cors", keepalive: true }).catch(() => {}); } catch (e) { } }
      const montrer = (ref) => { p.textContent = (!ref || mieux(valeur, ref) || valeur === ref && !perso) ? "🎉 Nouveau record !" : `🏆 Record à battre : ${format(ref)}`; };
      montrer(perso || 0);
      this.lire().then(g => { const v = Number(g[String(numero)]); const ref = isFinite(v) && v > 0 ? (perso ? (mieux(v, perso) ? v : perso) : v) : perso; montrer(ref); });
      return p;
    }
  };
  function alea(graine) { let s = graine >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function melanger(tab, r) { for (let i = tab.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [tab[i], tab[j]] = [tab[j], tab[i]]; } return tab; }
  // jeux à terminer pour débloquer « Je tente ma chance » (les cases sans jeu : bouton actif tout de suite)
  const JEUX = new Set(["atelier", "traineau", "zoom", "enquete", "quiz", "memory", "motsmeles", "taquin", "estimation", "fausseinfo", "frise", "erreurs", "code", "coffre", "relier", "bingo", "quisuisje", "tricot", "cherche", "final"]);
  const participer = (numero, d) => {
    const finis = new Set(memo.lire("finis", []));
    if (!finis.has(numero)) { finis.add(numero); memo.ecrire("finis", [...finis]); }
    document.dispatchEvent(new CustomEvent("avent:fini", { detail: { numero } }));
    return window.AgoraAvent.participer(numero, d).catch(() => {});
  };

  /* Question bonus (une seule question à choix) */
  function bonus(q) {
    const retour = el("p", { class: "c-retour", "aria-live": "polite" });
    const choix = el("div", { class: "q-choix" }, q.choix.map((t, k) => el("button", { type: "button", class: "c-choix", onclick: (ev) => {
      choix.querySelectorAll("button").forEach((b, n) => { b.disabled = true; if (n === q.bonne) b.classList.add("bon"); });
      if (k !== q.bonne) ev.currentTarget.classList.add("faux");
      retour.textContent = (k === q.bonne ? "Exact ! " : "Raté ! ") + (q.explication || "");
    } }, t)));
    return el("div", { class: "c-bonus" }, [el("p", { class: "q-question" }, "Question bonus : " + q.question), choix, retour]);
  }

  /* Mini-jeu « Attrape-cadeaux » (canvas) : on déplace la hotte, on attrape casques, cadeaux et
     sucres d'orge, on évite le charbon (« réserve à la réception »). 30 secondes. */
  /** Le Père Noël dans son fauteuil : { normal, ferme, clin } superposés (il cligne des yeux, puis fait un clin d'œil). */
  function pereFauteuil(P, cls) {
    return el("div", { class: "fn-pere fauteuil " + (cls || "") }, [el("img", { src: P.normal, alt: "Le Père Noël dans son fauteuil, une tasse de chocolat à la main" }),
      P.ferme && el("img", { src: P.ferme, alt: "", class: "fn-ferme" }), P.clin && el("img", { src: P.clin, alt: "", class: "fn-clin2" })]);
  }
  /* Fin de parcours (dernière participation ou fin du jeu de la case 24) : bravo, rendez-vous le 4 janvier, avis en étoiles */
  function finDeParcours() {
    if (memo.lire("avis-vu", false) || document.querySelector(".fp-voile")) return;
    memo.ecrire("avis-vu", true);
    const fermer = () => { voile.classList.add("sort"); setTimeout(() => voile.remove(), 300); document.removeEventListener("keydown", echap); };
    const echap = (e) => { if (e.key === "Escape") fermer(); };
    const merci = el("p", { class: "fp-merci", "aria-live": "polite" });
    const etoiles = el("div", { class: "fp-etoiles", role: "radiogroup", "aria-label": "Votre note, de 1 à 5 étoiles" });
    const boutons = [1, 2, 3, 4, 5].map(n => {
      const b = el("button", { type: "button", class: "fp-etoile", role: "radio", "aria-checked": "false", "aria-label": `${n} étoile${n > 1 ? "s" : ""} sur 5` }, "★");
      b.addEventListener("mouseenter", () => boutons.forEach((x, i) => x.classList.toggle("survol", i < n)));
      b.addEventListener("click", () => noter(n));
      return b;
    });
    etoiles.addEventListener("mouseleave", () => boutons.forEach(x => x.classList.remove("survol")));
    etoiles.append(...boutons);
    function noter(n) {
      boutons.forEach((x, i) => { x.classList.toggle("choisie", i < n); x.setAttribute("aria-checked", String(i === n - 1)); x.disabled = true; });
      memo.ecrire("avis", n);
      const cfg = window.AVENT_CONFIG || {}, test = document.documentElement.classList.contains("admin") || /[?&](admin|demo|jour)\b/.test(location.search);
      if (cfg.envoiDirect && !test) {
        let id = memo.lire("avis-id", ""); if (!id) { id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); memo.ecrire("avis-id", id); }
        const url = cfg.envoiDirect + (cfg.envoiDirect.includes("?") ? "&" : "?") + new URLSearchParams({ action: "avis", n: String(n), id });
        try { fetch(url, { method: "GET", mode: "no-cors", keepalive: true }).catch(() => {}); } catch (e) { }
      }
      merci.textContent = n >= 4 ? "Merci, ça nous fait très plaisir ! ✨" : "Merci pour votre avis, il nous aide à faire mieux l'an prochain.";
      fin.textContent = "Fermer"; fin.focus();
    }
    const fin = el("button", { type: "button", class: "fp-plus-tard" }, "Plus tard");
    fin.addEventListener("click", fermer);
    const carte = el("div", { class: "fp-carte" }, [
      el("button", { type: "button", class: "fp-fermer", "aria-label": "Fermer" }, "×"),
      el("div", { class: "fp-icone", "aria-hidden": "true" }, "🎉"),
      el("h2", { class: "fp-titre", id: "fp-titre" }, "Bravo, vous avez terminé le calendrier !"),
      el("p", { class: "fp-rdv" }, ["Résultats du Grand jeu de Noël", el("strong", {}, "lundi 4 janvier sur Agora")]),
      el("div", { class: "fp-avis" }, [el("p", { class: "fp-question" }, "En attendant, ce calendrier vous a plu ?"), etoiles, el("p", { class: "fp-aide" }, "Un clic suffit, c'est anonyme."), merci]),
      fin]);
    carte.querySelector(".fp-fermer").addEventListener("click", fermer);
    const voile = el("div", { class: "fp-voile", role: "dialog", "aria-modal": "true", "aria-labelledby": "fp-titre" }, carte);
    voile.addEventListener("click", (e) => { if (e.target === voile) fermer(); });
    document.addEventListener("keydown", echap);
    (document.fullscreenElement || document.body).appendChild(voile);
    requestAnimationFrame(() => boutons[0].focus({ preventScroll: true }));
  }

  function attrape(J, numero) {
    const DUREE = J.duree || 30;
    const zone = el("div", { class: "c-attrape" });
    const toile = el("canvas", { class: "at-toile", "aria-label": "Jeu Attrape-cadeaux" });
    const hud = el("div", { class: "at-hud" }, [el("span", { class: "at-score" }, "Score : 0"), el("span", { class: "at-temps" }, DUREE + " s")]);
    const accueil = el("div", { class: "at-accueil" }, [
      el("p", { class: "at-titre" }, J.titre || "Attrape-cadeaux"),
      el("p", { class: "at-regle" }, J.regle || "Attrapez casques, cadeaux et sucres d'orge avec la hotte. Évitez le charbon : c'est une réserve à la réception !"),
      J.bonus ? el("p", { class: "at-bonus" }, J.bonus) : null,
      el("div", { class: "c-actions" }, [el("button", { type: "button", class: "c-bouton at-jouer", onclick: () => demarrer() }, "Jouer")])
    ].filter(Boolean));
    const ecran = el("button", { type: "button", class: "at-plein", "aria-label": "Plein écran", title: "Plein écran", onclick: () => plein() }, "⛶");
    zone.append(toile, hud, accueil, ecran);
    const ctx = toile.getContext("2d");
    const imgs = {}; (J.sprites ? Object.entries(J.sprites) : []).forEach(([k, src]) => { const i = new Image(); i.onload = () => { if (!enJeu && W) image(performance.now()); }; i.src = src; imgs[k] = i; });
    // J.objets (facultatif) : [{ k, image, pts, p (probabilité), texte (message au contact), temps (secondes en plus), rare (halo doré) }]
    (J.objets || []).forEach(o => { if (o.image) { const i = new Image(); i.src = o.image; imgs[o.k] = i; } });
    let W = 0, H = 0, hotteX = 0.5, objets = [], score = 0, t0 = 0, dernier = 0, enJeu = false, prochain = 0, meilleur = 0, bonusTemps = 0;
    function taille() { const r = zone.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; toile.width = W * d; toile.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
    function plein() { agrandirZone(zone, taille); }
    if (window.ResizeObserver) new ResizeObserver(() => { if (!zone.isConnected) return; taille(); if (!enJeu) image(performance.now()); }).observe(zone);   // rotation, fenêtre redimensionnée : jamais d'image déformée
    const TYPES = (J.objets && J.objets.length) ? J.objets : [{ k: "casque", pts: 2, p: 0.3 }, { k: "cadeau", pts: 1, p: 0.3 }, { k: "sucre", pts: 1, p: 0.22 }, { k: "charbon", pts: -3, p: 0.18 }];
    const SOMME = TYPES.reduce((a, t) => a + (t.p || 0), 0) || 1;
    function tirerType() { let x = Math.random() * SOMME; for (const t of TYPES) { if ((x -= (t.p || 0)) <= 0) return t; } return TYPES[0]; }
    function dessinerObjet(o) {
      const s = o.s; ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.r);
      const im = imgs[o.t.k];
      if (im && im.complete && im.naturalWidth) {
        const k = 2 * s / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
        if (o.t.rare) { const rg = s * (1.7 + .25 * Math.sin(performance.now() / 120)), gl = ctx.createRadialGradient(0, 0, s * .3, 0, 0, rg); gl.addColorStop(0, "rgba(255, 214, 102, .75)"); gl.addColorStop(1, "rgba(255, 214, 102, 0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, rg, 0, 7); ctx.fill(); }
        ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); return;
      }
      if (o.t.k === "casque") { ctx.fillStyle = "#f7f4ec"; ctx.beginPath(); ctx.arc(0, s * 0.2, s * 0.8, Math.PI, 0); ctx.fill(); ctx.fillRect(-s, s * 0.15, s * 2, s * 0.28); ctx.fillStyle = "#d9d2c2"; ctx.fillRect(-s * 0.12, -s * 0.6, s * 0.24, s * 0.8); ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(s * 0.45, -s * 0.35, s * 0.18, 0, 7); ctx.fill(); }
      else if (o.t.k === "cadeau") { ctx.fillStyle = "#c0392b"; ctx.fillRect(-s * 0.8, -s * 0.5, s * 1.6, s * 1.2); ctx.fillStyle = "#f2c14e"; ctx.fillRect(-s * 0.14, -s * 0.5, s * 0.28, s * 1.2); ctx.fillRect(-s * 0.8, -s * 0.05, s * 1.6, s * 0.22); ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.62, s * 0.3, s * 0.16, -0.4, 0, 7); ctx.ellipse(s * 0.3, -s * 0.62, s * 0.3, s * 0.16, 0.4, 0, 7); ctx.fill(); }
      else if (o.t.k === "sucre") { ctx.lineCap = "round"; ctx.lineWidth = s * 0.38; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.moveTo(s * 0.3, s); ctx.lineTo(s * 0.3, -s * 0.2); ctx.arc(-s * 0.1, -s * 0.2, s * 0.4, 0, Math.PI, true); ctx.stroke(); ctx.strokeStyle = "#d62839"; ctx.setLineDash([s * 0.25, s * 0.3]); ctx.stroke(); ctx.setLineDash([]); }
      else { ctx.fillStyle = "#2b2626"; ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(-s * 0.4, -s * 0.7); ctx.lineTo(s * 0.5, -s * 0.6); ctx.lineTo(s * 0.85, s * 0.1); ctx.lineTo(s * 0.3, s * 0.7); ctx.lineTo(-s * 0.6, s * 0.55); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-s * 0.22, -s * 0.1, s * 0.13, 0, 7); ctx.arc(s * 0.22, -s * 0.1, s * 0.13, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, s * 0.35, s * 0.18, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      ctx.restore();
    }
    let hotteAff = 0.5, fond = null;
    function dessinerHotte() {
      const w = Math.min(120, W * 0.2), h = w * 0.55, x = hotteAff * W, y = H - h * 0.6 - 8;
      if (imgs.hotte && imgs.hotte.complete && imgs.hotte.naturalWidth) { const hh = w * imgs.hotte.naturalHeight / imgs.hotte.naturalWidth; ctx.drawImage(imgs.hotte, x - w / 2, H - hh - 6, w, hh); return { x, y: H - hh * 0.82, w: w * 0.8 }; }
      if (imgs.hotte && !imgs.hotte.complete) return { x, y, w };
      ctx.fillStyle = "#9a6a3a"; ctx.beginPath(); ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x + w / 2, y - h / 2); ctx.lineTo(x + w * 0.4, y + h / 2); ctx.lineTo(x - w * 0.4, y + h / 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7a4f28"; ctx.lineWidth = 2; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - w / 2 + i * w / 4, y - h / 2); ctx.lineTo(x - w * 0.4 + i * w * 0.2, y + h / 2); ctx.stroke(); }
      ctx.fillStyle = "#c0392b"; ctx.fillRect(x - w / 2 - 3, y - h / 2 - 6, w + 6, 9);
      return { x, y, w };
    }
    let hudScore = "", hudTemps = "";
    function image(t) {
      if (!zone.isConnected) { enJeu = false; document.body.classList.remove("jeu-actif"); return; }
      ctx.clearRect(0, 0, W, H);
      if (!fond || fond.H !== H) { fond = ctx.createLinearGradient(0, 0, 0, H); fond.addColorStop(0, "#14305a"); fond.addColorStop(1, "#2c5a8c"); fond.H = H; }
      ctx.fillStyle = fond; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#eef4fb"; ctx.beginPath(); ctx.ellipse(W / 2, H + H * 0.05, W * 0.75, H * 0.12, 0, 0, 7); ctx.fill();
      const dt = Math.min(0.05, (t - dernier) / 1000); dernier = t;
      const ecoule = (t - t0) / 1000, reste = Math.max(0, DUREE + bonusTemps - ecoule);
      if (enJeu && t > prochain) { const ty = tirerType(), s = Math.max(14, Math.min(21, W * 0.035)) * (ty.taille || 1) * (J.tailleObjets || 1); const pr = Math.min(1, ecoule / DUREE), rythme = 1 + 0.95 * Math.pow(pr, 1.7); objets.push({ t: ty, x: s + Math.random() * (W - 2 * s), y: -s, v: H * (0.30 + Math.random() * 0.12) * rythme, g: H * 0.40 * rythme, s, r: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 2.4 }); prochain = t + (560 - 320 * Math.pow(pr, 1.3)) * (0.8 + Math.random() * 0.4); }   // départ tranquille, accélération surtout sur la fin
      hotteAff += (hotteX - hotteAff) * (1 - Math.exp(-dt * 28));   // la hotte glisse, sans à-coups
      const h = dessinerHotte();
      objets = objets.filter(o => {
        const y0 = o.y; o.v += (o.g || 0) * dt; o.y += o.v * dt; o.r += o.vr * dt; dessinerObjet(o);   // chute accélérée, comme un vrai objet qui tombe
        if (o.y > h.y - 10 && y0 < h.y + 20 && Math.abs(o.x - h.x) < h.w / 2) { score = Math.max(0, score + (o.t.pts || 0)); if (o.t.temps) bonusTemps += o.t.temps; flash(o); return false; }
        return o.y < H + 40;
      });
      eclats.forEach(e => { e.a -= dt * 1.6; ctx.globalAlpha = Math.max(0, e.a); ctx.fillStyle = e.c; ctx.font = "700 16px Open Sans, sans-serif"; ctx.textAlign = "center"; ctx.fillText(e.txt, e.x, e.y - (1 - e.a) * 30); ctx.globalAlpha = 1; });
      eclats = eclats.filter(e => e.a > 0);
      const sc = "Score : " + score, tp = (enJeu ? Math.ceil(reste) : DUREE) + " s";
      if (sc !== hudScore) { hudScore = sc; hud.querySelector(".at-score").textContent = sc; }
      if (tp !== hudTemps) { hudTemps = tp; hud.querySelector(".at-temps").textContent = tp; }
      if (enJeu && reste <= 0) terminer();
      if (enJeu || eclats.length) requestAnimationFrame(image);
    }
    let eclats = [];
    function flash(o) {
      const t = o.t, pts = t.pts || 0;
      const txt = t.temps ? (t.texte || "+" + t.temps + " s") : pts > 0 ? (t.texte ? t.texte + " +" + pts : "+" + pts) : (t.texte || J.malus || "Réserve ! ") + " " + pts;
      eclats.push({ x: o.x, y: o.y, a: 1, txt: txt.replace(/\s+/g, " "), c: t.temps ? "#9fe3ff" : pts > 0 ? "#ffe08a" : "#ff8a7a" });
    }
    function demarrer() { taille(); zone.classList.remove("fini"); document.body.classList.add("jeu-actif"); accueil.hidden = true; objets = []; score = 0; eclats = []; bonusTemps = 0; enJeu = true; t0 = dernier = performance.now(); prochain = t0; requestAnimationFrame(image); }
    function terminer() {
      enJeu = false; document.body.classList.remove("jeu-actif"); meilleur = Math.max(meilleur, score); objets = []; zone.classList.add("fini"); requestAnimationFrame(image);   // fond propre, sans objets figés
      const resultat = [el("p", { class: "at-titre" }, `Score : ${score}`), el("p", {}, score >= 30 ? "Livraison réceptionnée sans réserve. Bravo !" : score >= 15 ? "Belle tournée ! Encore un effort pour battre le Père Noël." : "Le traîneau a eu un peu de retard… On rejoue ?"),
        score > 0 ? records.ligne(numero, score, "max", n => String(n)) : el("p", { class: "c-petit" }, `Meilleur score : ${meilleur}`),
        el("div", { class: "c-actions" }, [el("button", { type: "button", class: "c-bouton at-jouer", onclick: () => demarrer() }, "Rejouer")])];
      // fin de partie du grand final : le Père Noël et ses vœux
      if (J.fin && (J.fin.pere || J.fin.voeux)) {
        if (J.fin.voeux) resultat.splice(2, 0, el("p", { class: "at-voeux" }, J.fin.voeux));
        accueil.replaceChildren(el("div", { class: "at-fin" }, [J.fin.pere ? pereFauteuil(J.fin.pere, "at-pere") : null, el("div", { class: "at-fin-txt" }, resultat)]));
      } else accueil.replaceChildren(...resultat);
      accueil.hidden = false; participer(numero, { type: "attrape", score });
      if (numero === 24) setTimeout(finDeParcours, 2200);   // fin du calendrier : bravo + avis
      if (document.fullscreenElement) { /* on reste en plein écran pour rejouer */ }
    }
    const deplacer = (clientX) => { const r = toile.getBoundingClientRect(); hotteX = Math.max(0.06, Math.min(0.94, (clientX - r.left) / r.width)); };
    toile.addEventListener("pointermove", (e) => deplacer(e.clientX));
    toile.addEventListener("pointerdown", (e) => deplacer(e.clientX));
    zone.tabIndex = 0;
    zone.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") hotteX = Math.max(0.06, hotteX - 0.05); if (e.key === "ArrowRight") hotteX = Math.min(0.94, hotteX + 0.05); });
    document.addEventListener("fullscreenchange", () => setTimeout(taille, 80));
    requestAnimationFrame(() => { taille(); image(performance.now()); });
    return zone;
  }

  /* ---------- Icônes (memory) ---------- */
  const ICONES = {
    sapin: '<path d="M32 6 46 26H40l10 14H42l10 14H12l10-14h-8l10-14h-6z" fill="#1f6b45"/><rect x="28" y="54" width="8" height="6" fill="#7a4a24"/><circle cx="32" cy="7" r="3.5" fill="#f2c14e"/>',
    etoile: '<path d="M32 6l7.6 16.5 18 2-13.4 12.3 3.7 17.8L32 45.6 16.1 54.6l3.7-17.8L6.4 24.5l18-2z" fill="#f2c14e"/>',
    cadeau: '<rect x="10" y="26" width="44" height="30" rx="3" fill="#c0392b"/><rect x="7" y="18" width="50" height="10" rx="3" fill="#a52d22"/><rect x="28" y="18" width="8" height="38" fill="#f2c14e"/><path d="M32 18c-6-10-16-10-14-3 2 4 9 4 14 3zm0 0c6-10 16-10 14-3-2 4-9 4-14 3z" fill="#f2c14e"/>',
    boule: '<path d="M32 10v6" stroke="#c9a14a" stroke-width="2"/><rect x="27" y="14" width="10" height="6" rx="1.5" fill="#c9a14a"/><circle cx="32" cy="38" r="19" fill="#008bba"/><circle cx="25" cy="31" r="5" fill="#fff" opacity=".45"/><path d="M14 40c6 4 30 4 36 0" stroke="#fff" stroke-width="2.4" fill="none" opacity=".7"/>',
    flocon: '<g stroke="#5aa9d6" stroke-width="3.5" stroke-linecap="round"><path d="M32 8v48M11 20l42 24M11 44l42-24"/><path d="M26 12l6 6 6-6M26 52l6-6 6 6M12 28l8-2-2-8M52 36l-8 2 2 8M12 36l8 2-2 8M52 28l-8-2 2-8" fill="none"/></g>',
    bonnet: '<path d="M14 44c0-18 8-30 22-30 8 0 14 6 14 14v16z" fill="#c0392b"/><rect x="10" y="42" width="44" height="10" rx="5" fill="#fff"/><circle cx="50" cy="16" r="6" fill="#fff"/>',
    sucre: '<path d="M38 56V22a10 10 0 1 0-20 0" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M38 56V22a10 10 0 1 0-20 0" stroke="#d62839" stroke-width="9" fill="none" stroke-dasharray="5 6"/>',
    bougie: '<rect x="24" y="26" width="16" height="30" rx="2" fill="#fff6e0"/><path d="M32 8c5 6 5 10 0 14-5-4-5-8 0-14z" fill="#f2a93b"/><path d="M32 13c2 3 2 5 0 7-2-2-2-4 0-7z" fill="#ffe58a"/><path d="M18 56h28" stroke="#c9a14a" stroke-width="4" stroke-linecap="round"/>',
    renne: '<path d="M22 12c-4 6-2 10 4 12M42 12c4 6 2 10-4 12M20 16l-6-2M44 16l6-2" stroke="#7a4a24" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="36" rx="13" ry="16" fill="#b07a46"/><ellipse cx="32" cy="46" rx="8" ry="6" fill="#d8b48a"/><circle cx="32" cy="44" r="4.5" fill="#d62839"/><circle cx="26" cy="32" r="2.2" fill="#2b2b2b"/><circle cx="38" cy="32" r="2.2" fill="#2b2b2b"/>'
  };
  const NOMS = { sapin: "sapin", etoile: "étoile", cadeau: "cadeau", boule: "boule", flocon: "flocon", bonnet: "bonnet", sucre: "sucre d'orge", bougie: "bougie", renne: "renne" };
  const icone = (n) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ICONES[n]}</svg>`;

  /* ---------- Rendus : renvoient { gauche: [nœuds], droite: nœud | null, ratio } ---------- */
  const RENDUS = {

    /* Le saviez-vous : une carte lisible, un paragraphe, une illustration facultative */
    texte(c) {
      const carte = el("div", { class: "c-savoir" + (c.image ? " avec-image" : "") }, [
        c.image ? el("img", { class: "sv-image", src: c.image, alt: "" }) : null,
        el("div", { class: "sv-texte" }, [el("p", { class: "sv-label" }, c.label || "Le saviez-vous ?"), ...paragraphes(c.description)])]);
      return { gauche: [], droite: carte };
    },

    citation(c) {
      return { gauche: paragraphes(c.description), droite: el("figure", { class: "c-citation" }, [
        el("blockquote", {}, el("p", {}, `« ${c.citation} »`)),
        el("figcaption", {}, [el("strong", {}, c.auteur), c.source ? `, ${c.source}` : ""])
      ]) };
    },

    devinette(c) {
      const rep = el("p", { class: "c-reponse", tabindex: "-1" }, c.reponse);
      const zone = el("div", { class: "c-devinette" }, [
        el("div", { class: "c-point", "aria-hidden": "true" }, "?"),
        el("button", { type: "button", class: "c-bouton", onclick: (ev) => { zone.classList.add("revele"); ev.currentTarget.remove(); rep.focus(); } }, "Voir la réponse"),
        rep
      ]);
      return { gauche: paragraphes(c.description), droite: zone };
    },

    /* Quiz : une question à la fois */
    quiz(c, numero) {
      const Q = c.questions || [], total = Q.length;
      let i = 0, score = 0;
      const unique = total === 1;
      const points = el("div", { class: "q-points", "aria-hidden": "true", hidden: unique }, Q.map(() => el("span")));
      const zone = el("div", { class: "c-quiz" });
      const info = el("p", { class: "c-compteur", "aria-live": "polite" });
      function afficherQuestion() {
        zone.innerHTML = "";
        points.querySelectorAll("span").forEach((s, k) => { s.className = k < i ? "fait" : k === i ? "actuel" : ""; });
        if (i >= total) {
          zone.appendChild(el("div", { class: "q-fin" }, [
            el("p", { class: "q-score" }, `${score} / ${total}`),
            el("p", {}, score === total ? "Sans faute, bravo !" : score >= total / 2 ? "Bien joué !" : "Merci d'avoir joué !")
          ]));
          info.textContent = ""; participer(numero, { type: "quiz", score, total });
          if (chronoCourant) { const t = tempsJeu();   // record : uniquement les sans-faute, classés au temps
            zone.firstChild.appendChild(score === total ? records.ligne(numero, t, "min", v => `sans faute en ${duree(v)}`) : records.aBattre(numero, "min", v => `sans faute en ${duree(v)}`, "Faites un sans-faute pour tenter le record !")); }
          return;
        }
        const q = Q[i];
        info.textContent = unique ? "" : `Question ${i + 1} sur ${total}`;
        const retour = el("p", { class: "c-retour", "aria-live": "polite" });
        const suivant = el("button", { type: "button", class: "c-bouton", hidden: true, onclick: () => { i++; afficherQuestion(); zone.querySelector("button")?.focus(); } },
          i + 1 < total ? "Question suivante" : "Voir mon score");
        const choix = el("div", { class: "q-choix" }, q.choix.map((t, k) => el("button", { type: "button", class: "c-choix", onclick: (ev) => {
          choix.querySelectorAll("button").forEach((b, n) => { b.disabled = true; if (n === q.bonne) b.classList.add("bon"); });
          const bon = k === q.bonne; if (bon) score++; else ev.currentTarget.classList.add("faux");
          retour.textContent = (bon ? "Bonne réponse ! " : "Ce n'est pas ça. ") + (q.explication || "");
          if (unique) { participer(numero, { type: "quiz", score, total }); return; }
          suivant.hidden = false; suivant.focus();
        } }, t)));
        if (q.image) zone.append(el("img", { class: "q-image", src: q.image, alt: q.alt || "", onerror: (e) => e.currentTarget.replaceWith(el("div", { class: "q-image q-image-vide" }, "Photo à venir")) }));
        zone.append(...[el("p", { class: "q-question" + (q.rebus ? " q-rebus" : "") }, q.question), q.indice ? el("p", { class: "q-indice" }, q.indice) : null, choix, retour, suivant].filter(Boolean));
      }
      if (c.depart) {
        // écran de départ : la consigne seule, puis un bouton pour commencer (moins d'informations à la fois)
        points.hidden = true;
        const go = el("button", { type: "button", class: "c-bouton q-go" }, c.depart.bouton || "C'est parti !");
        go.addEventListener("click", () => { points.hidden = unique; afficherQuestion(); zone.querySelector("button")?.focus(); });
        zone.replaceChildren(el("div", { class: "q-depart" }, [
          c.depart.emoji ? el("div", { class: "q-depart-emoji", "aria-hidden": "true" }, c.depart.emoji) : null,
          el("p", { class: "q-depart-titre" }, c.depart.titre || ""),
          c.depart.texte ? el("p", { class: "q-depart-texte" }, c.depart.texte) : null, go].filter(Boolean)));
      } else afficherQuestion();
      return { gauche: [...paragraphes(c.description), points, info], droite: zone };
    },

    memory(c, numero) {
      const n = Math.max(4, Math.min(8, c.paires || 6)), cols = 4, lignes = (2 * n) / cols;
      const LOGOS = c.logos || null;
      const choisies = LOGOS ? LOGOS.slice(0, n).map((x, k) => "logo" + k) : melanger(Object.keys(ICONES), alea(numero * 97 + n)).slice(0, n);
      const recto = (nom) => LOGOS ? `<img src="${LOGOS[+nom.slice(4)].img}" alt="">` : icone(nom);
      const nomDe = (nom) => LOGOS ? LOGOS[+nom.slice(4)].nom : NOMS[nom];
      const cartes = melanger([...choisies, ...choisies], alea(Date.now() % 100000));
      let ret = [], trouvees = 0, coups = 0, verrou = false;
      const compteur = el("p", { class: "c-compteur", "aria-live": "polite" }, "Coups : 0");
      const fin = el("div", { "aria-live": "polite" });
      const infoLogo = el("p", { class: "c-petit m-info", "aria-live": "polite" });
      const grille = el("div", { class: "c-memory", style: `--cols:${cols};--lignes:${lignes}` });
      cartes.forEach((nom) => {
        const carte = el("button", { type: "button", class: "m-carte", "aria-label": "Carte cachée" }, [
          el("span", { class: "m-face m-dos", "aria-hidden": "true", html: '<svg viewBox="0 0 64 64"><path d="M32 8l6 13 14 1.6-10.5 9.6 3 14L32 39l-12.5 7.2 3-14L12 22.6 26 21z" fill="#fff" opacity=".85"/></svg>' }),
          el("span", { class: "m-face m-recto" + (LOGOS ? " m-logo" : ""), "aria-hidden": "true", html: recto(nom) })
        ]);
        carte.addEventListener("click", () => {
          if (verrou || carte.classList.contains("visible")) return;
          carte.classList.add("visible"); carte.setAttribute("aria-label", nomDe(nom));
          ret.push({ carte, nom }); if (ret.length < 2) return;
          coups++; compteur.textContent = `Coups : ${coups}`;
          const [a, b] = ret; ret = [];
          if (a.nom === b.nom) {
            a.carte.classList.add("trouvee"); b.carte.classList.add("trouvee"); a.carte.disabled = b.carte.disabled = true;
            if (LOGOS && LOGOS[+a.nom.slice(4)].info) infoLogo.textContent = `${LOGOS[+a.nom.slice(4)].nom} : ${LOGOS[+a.nom.slice(4)].info}`;
            if (++trouvees === n) { const t = tempsJeu(); fin.appendChild(bravo(`Bravo ! Toutes les paires en ${coups} coups${t ? " et " + duree(t) : ""}.`)); participer(numero, { type: "memory", coups });
              if (t) fin.appendChild(records.ligne(numero, t * 1000 + coups, "min", v => `${duree(Math.floor(v / 1000))} (${plur(v % 1000, "coup")})`)); }
          } else {
            verrou = true;
            setTimeout(() => { [a, b].forEach(x => { x.carte.classList.remove("visible"); x.carte.setAttribute("aria-label", "Carte cachée"); }); verrou = false; }, 850);
          }
        });
        grille.appendChild(carte);
      });
      return { gauche: [...paragraphes(c.description), compteur, infoLogo, fin], droite: grille };
    },

    motsmeles(c, numero) {
      const N = c.taille || 10, mots = (c.mots || []).map(m => m.toUpperCase());
      let grille, places;
      for (let essai = 0; essai < 200; essai++) {
        const r = alea(numero * 1000 + essai + 7);
        grille = Array.from({ length: N }, () => Array(N).fill("")); places = [];
        const dirs = [[0, 1], [1, 0], [1, 1]]; let ok = true;
        for (const m of [...mots].sort((a, b) => b.length - a.length)) {
          let pose = false;
          for (let t = 0; t < 300 && !pose; t++) {
            const [dl, dc] = dirs[Math.floor(r() * dirs.length)];
            const l0 = Math.floor(r() * (N - dl * (m.length - 1))), c0 = Math.floor(r() * (N - dc * (m.length - 1)));
            if ([...m].every((ch, i) => { const v = grille[l0 + dl * i][c0 + dc * i]; return v === "" || v === ch; })) {
              [...m].forEach((ch, i) => { grille[l0 + dl * i][c0 + dc * i] = ch; }); places.push({ mot: m, l0, c0, dl, dc }); pose = true;
            }
          }
          if (!pose) { ok = false; break; }
        }
        if (ok) { const rr = alea(numero + 3), A = "ABCDEFGHIJLMNOPRSTUV"; grille.forEach(l => l.forEach((v, j) => { if (!v) l[j] = A[Math.floor(rr() * A.length)]; })); break; }
      }
      const trouves = new Set();
      const liste = el("ul", { class: "mm-liste" }, mots.map(m => el("li", { "data-mot": m }, m)));
      const info = el("p", { class: "c-compteur", "aria-live": "polite" }, `0 / ${mots.length} mot trouvé`);
      const fin = el("div", { "aria-live": "polite" });
      const table = el("div", { class: "mm-grille", style: `--n:${N}`, "aria-label": "Grille de mots mêlés" });
      const cases = []; let debut = null;
      grille.forEach((ligne, l) => ligne.forEach((ch, col) => {
        const b = el("button", { type: "button", class: "mm-case", "aria-label": `Ligne ${l + 1}, colonne ${col + 1} : ${ch}` }, ch);
        b.addEventListener("click", () => choisir(l, col)); cases.push(b); table.appendChild(b);
      }));
      const ce = (l, col) => cases[l * N + col];
      function choisir(l, col) {
        if (!debut) { debut = [l, col]; ce(l, col).classList.add("debut"); return; }
        const [l0, c0] = debut; ce(l0, c0).classList.remove("debut"); debut = null;
        const fin_ = (p) => [p.l0 + p.dl * (p.mot.length - 1), p.c0 + p.dc * (p.mot.length - 1)];
        const p = places.find(p => { const [lf, cf] = fin_(p); return !trouves.has(p.mot) && ((p.l0 === l0 && p.c0 === c0 && lf === l && cf === col) || (p.l0 === l && p.c0 === col && lf === l0 && cf === c0)); });
        if (!p) { [ce(l0, c0), ce(l, col)].forEach(b => { b.classList.remove("erreur"); void b.offsetWidth; b.classList.add("erreur"); }); return; }
        trouves.add(p.mot);
        for (let i = 0; i < p.mot.length; i++) ce(p.l0 + p.dl * i, p.c0 + p.dc * i).classList.add("trouve", "t" + (trouves.size % 4));
        liste.querySelector(`[data-mot="${p.mot}"]`).classList.add("barre");
        info.textContent = `${trouves.size} / ${mots.length} mot${trouves.size > 1 ? "s" : ""} trouvé${trouves.size > 1 ? "s" : ""}`;
        if (trouves.size === mots.length) { fin.appendChild(bravo("Bravo, tous les mots sont trouvés !")); participer(numero, { type: "motsmeles" }); }
      }
      return { gauche: [...paragraphes(c.description), liste, info, fin], droite: table };
    },

    taquin(c, numero) {
      const N = 3, image = window.AventSapin.illustrationTaquin();
      const etat = [...Array(N * N).keys()]; const r = alea(numero * 31 + 5); let vide = N * N - 1, prec = -1;
      const voisins = (i) => { const l = Math.floor(i / N), col = i % N, v = []; if (l > 0) v.push(i - N); if (l < N - 1) v.push(i + N); if (col > 0) v.push(i - 1); if (col < N - 1) v.push(i + 1); return v; };
      for (let k = 0; k < 120; k++) { const vs = voisins(vide).filter(v => v !== prec), v = vs[Math.floor(r() * vs.length)]; [etat[vide], etat[v]] = [etat[v], etat[vide]]; prec = vide; vide = v; }
      let coups = 0, fini = false;
      const plateau = el("div", { class: "tq", style: `--n:${N}` });
      const info = el("p", { class: "c-compteur", "aria-live": "polite" }, "Coups : 0");
      const fin = el("div", { "aria-live": "polite" });
      function dessiner() {
        plateau.innerHTML = "";
        const v = etat.indexOf(N * N - 1);
        etat.forEach((t, i) => {
          if (t === N * N - 1 && !fini) { plateau.appendChild(el("span", { class: "tq-vide" })); return; }
          const mobile = voisins(i).includes(v);
          const b = el("button", { type: "button", class: "tq-piece" + (mobile && !fini ? " mobile" : ""), "aria-label": `Pièce ${t + 1}`, html: image(t % N, Math.floor(t / N), 1, 1) + `<span class="tq-n" aria-hidden="true">${t + 1}</span>` });
          b.disabled = fini || !mobile;
          b.addEventListener("click", () => {
            const v2 = etat.indexOf(N * N - 1); if (!voisins(i).includes(v2)) return;
            [etat[i], etat[v2]] = [etat[v2], etat[i]]; coups++; info.textContent = `Coups : ${coups}`;
            if (etat.every((x, k) => x === k)) { fini = true; const t = tempsJeu(); fin.appendChild(bravo(`Bravo ! Puzzle reconstitué en ${coups} coups${t ? " et " + duree(t) : ""}.`)); participer(numero, { type: "taquin", coups });
              if (t) fin.appendChild(records.ligne(numero, t, "min", duree)); }
            dessiner(); plateau.querySelector(".tq-piece.mobile")?.focus();
          });
          plateau.appendChild(b);
        });
      }
      dessiner();
      // le modèle : vignette cliquable qui s'affiche en grand par-dessus le puzzle (c'est l'indice)
      const grand = el("button", { type: "button", class: "tq-grand", hidden: true, "aria-label": "Fermer le modèle", html: image(0, 0, N, N) + `<span class="tq-grand-txt">Cliquez pour revenir au puzzle</span>` });
      const modele = el("button", { type: "button", class: "tq-modele tq-modele-btn", "aria-label": "Voir le modèle en grand", html: image(0, 0, N, N) + `<span class="tq-loupe">🔍 Voir en grand</span>` });
      modele.addEventListener("click", () => { grand.hidden = false; grand.focus(); });
      grand.addEventListener("click", () => { grand.hidden = true; });
      return { gauche: [...paragraphes(c.description), el("p", { class: "tq-titre-modele" }, "Le modèle"), modele, el("p", { class: "c-petit tq-aide" }, "Besoin d'aide ? Cliquez sur le modèle pour l'agrandir."), info, fin],
               droite: el("div", { class: "tq-zone" }, [plateau, grand]) };
    },

    carte(c) {
      const champ = el("textarea", { id: "carte-texte", "aria-label": "Votre message" });
      champ.value = (c.modeles || [""])[0];
      const choix = el("div", { class: "carte-modeles", role: "radiogroup", "aria-label": "Modèles de message" },
        (c.modeles || []).map((m, i) => el("button", { type: "button", class: "carte-modele" + (i === 0 ? " actif" : ""), role: "radio", "aria-checked": i === 0 ? "true" : "false",
          onclick: (ev) => { champ.value = m; choix.querySelectorAll(".carte-modele").forEach(b => { b.classList.remove("actif"); b.setAttribute("aria-checked", "false"); }); ev.currentTarget.classList.add("actif"); ev.currentTarget.setAttribute("aria-checked", "true"); } }, `Message ${i + 1}`)));
      const retour = el("p", { class: "c-retour", "aria-live": "polite" });
      const copier = el("button", { type: "button", class: "c-bouton", onclick: async () => {
        try { await navigator.clipboard.writeText(champ.value); retour.textContent = "Message copié : collez-le dans Teams ou dans un e-mail."; }
        catch (e) { champ.select(); retour.textContent = "Sélectionnez le texte puis copiez-le (Ctrl + C)."; }
      } }, "Copier");
      const mail = el("a", { class: "c-bouton secondaire", href: "#", onclick: (ev) => { ev.currentTarget.href = "mailto:?subject=" + encodeURIComponent("Joyeuses fêtes !") + "&body=" + encodeURIComponent(champ.value); } }, "Envoyer par e-mail");
      return { gauche: [...paragraphes(c.description), choix], droite: el("div", { class: "c-carte-voeux" }, [champ, el("div", { class: "c-actions" }, [copier, mail]), retour]) };
    },

    /* ---------- Quiz illustré : chaque question peut avoir une image ou un rébus ---------- */

    /* Estimation à la louche : un curseur, une tolérance */
    estimation(c, numero) {
      const min = c.min ?? 0, max = c.max ?? 100, pas = c.pas ?? 1;
      let val = Math.round((min + max) / 2 / pas) * pas;
      const affiche = el("output", { class: "es-valeur" }, String(val));
      const curseur = el("input", { type: "range", min, max, step: pas, value: val, class: "es-curseur", "aria-label": c.question || "Votre estimation" });
      const moins = el("button", { type: "button", class: "es-pas", "aria-label": "Moins" }, "−");
      const plus = el("button", { type: "button", class: "es-pas", "aria-label": "Plus" }, "+");
      const maj = (v) => { val = Math.max(min, Math.min(max, v)); curseur.value = val; affiche.textContent = String(val); };
      curseur.addEventListener("input", () => maj(+curseur.value));
      moins.addEventListener("click", () => maj(val - pas)); plus.addEventListener("click", () => maj(val + pas));
      const retour = el("div", { class: "es-retour", "aria-live": "polite" });
      const valider = el("button", { type: "button", class: "c-bouton" }, "Valider mon estimation");
      valider.addEventListener("click", () => {
        const ecart = Math.abs(val - c.valeur) / c.valeur, bon = ecart <= (c.tolerance ?? 0.1);
        [curseur, moins, plus, valider].forEach(b => b.disabled = true);
        retour.replaceChildren(
          el("p", { class: "es-verdict " + (bon ? "bon" : "loin") }, val === c.valeur ? `Pile ${c.valeur} ! Précision d'ingénieur, chapeau.` : bon ? "Très proche, bravo !" : ecart < 0.4 ? "Pas loin ! Le métré était presque bon." : "Raté… il faudra revoir la note de calcul."),
          ...(val === c.valeur ? [] : [el("p", { class: "es-compare" }, `Votre estimation : ${val} · La bonne réponse : ${c.valeur}${c.unite ? " " + c.unite : ""}`)]),
          el("p", {}, c.explication || ""));
        participer(numero, { type: "estimation", valeur: val });
        retour.appendChild(records.ligne(numero, Math.round(Math.abs(val - c.valeur) * 100), "min", v => v === 0 ? "pile la bonne réponse" : `à ${String(v / 100).replace(".", ",")} près`));
      });
      const zone = el("div", { class: "c-estimation" }, [
        el("p", { class: "q-question" }, c.question),
        el("div", { class: "es-ligne" }, [moins, affiche, plus]),
        el("p", { class: "es-unite" }, c.unite || ""),
        curseur, valider, retour
      ]);
      return { gauche: paragraphes(c.description), droite: zone };
    },

    /* Flash info : trouver la fausse nouvelle */
    fausseinfo(c, numero) {
      const infos = c.infos || [], retour = el("div", { class: "fi-retour", "aria-live": "polite" });
      const liste = el("div", { class: "c-flash" });
      infos.forEach((inf, k) => {
        const b = el("button", { type: "button", class: "fi-carte" }, [el("span", { class: "fi-num" }, `Flash n°${k + 1}`), el("span", { class: "fi-txt" }, inf.texte)]);
        b.addEventListener("click", () => {
          liste.querySelectorAll(".fi-carte").forEach((x, n) => {
            x.disabled = true; x.classList.add(infos[n].vrai ? "vrai" : "faux");
            x.appendChild(el("span", { class: "fi-detail" }, (infos[n].vrai ? "✓ Vrai. " : "✗ Fausse info ! ") + (infos[n].detail || "")));
          });
          retour.replaceChildren(bravo(inf.vrai ? "Raté, celle-ci était vraie ! La fausse info est surlignée." : "Bien vu, c'était la fausse info !"));
          participer(numero, { type: "fausseinfo", bon: !inf.vrai });
        });
        liste.appendChild(b);
      });
      return { gauche: [...paragraphes(c.description), retour], droite: liste };
    },

    /* Fiche recette : ingrédients à cocher, étapes, PDF à télécharger */
    recette(c) {
      // fiche en 3 colonnes : visuel (grande illustration, temps, parts, PDF) · ingrédients · préparation
      const illu = c.image ? el("img", { class: "rc-image", src: c.image, alt: "", onerror: (e) => { e.currentTarget.replaceWith(el("div", { class: "rc-image rc-icone", html: icone(c.icone || "cadeau") })); } })
                           : el("div", { class: "rc-image rc-icone", html: icone(c.icone || "cadeau") });
      // le PDF s'ouvre dans un nouvel onglet : on peut l'enregistrer ou l'imprimer, même quand le navigateur bloque les téléchargements directs
      const pdf = c.pdf ? el("a", { class: "c-bouton rc-pdf", href: c.pdf, target: "_blank", rel: "noopener" }, "⬇ Télécharger la recette (PDF)") : null;
      const fiche = el("div", { class: "c-recette rc-v2" }, [
        el("div", { class: "rc-visuel" }, [illu, el("p", { class: "rc-nom" }, c.recette || c.titre),
          el("p", { class: "rc-meta" }, [c.temps ? el("span", {}, "⏱ " + c.temps) : null, c.parts ? el("span", {}, "🍽 " + c.parts) : null]), pdf]),
        el("div", { class: "rc-col" }, [el("p", { class: "rc-titre-ing" }, "Ingrédients"),
          el("ul", { class: "rc-ingredients" }, (c.ingredients || []).map(t => el("li", {}, el("label", {}, [el("input", { type: "checkbox" }), el("span", {}, t)]))))]),
        el("div", { class: "rc-col" }, [el("p", { class: "rc-titre-ing" }, "Préparation"), el("ol", { class: "rc-etapes" }, (c.etapes || []).map(t => el("li", {}, t)))])
      ]);
      const gauche = [];
      if (c.citation) gauche.push(el("figure", { class: "c-citation-mini" }, [el("blockquote", {}, `« ${c.citation} »`), el("figcaption", {}, [el("strong", {}, c.auteur), c.source ? `, ${c.source}` : ""])]));
      gauche.push(...paragraphes(c.description));
      return { gauche, droite: fiche };
    },

    /* Frise chronologique : remettre les cartes dans l'ordre */
    frise(c, numero) {
      const items = (c.items || []).map((it, k) => ({ ...it, k }));
      let ordre = melanger([...items], alea(numero * 13 + 1));
      if (ordre.every((it, i) => it.k === i)) ordre.reverse();
      let essais = 0, fini = false;
      const liste = el("ol", { class: "c-frise" });
      const retour = el("div", { "aria-live": "polite" });
      function dessiner(marquer) {
        liste.replaceChildren(...ordre.map((it, i) => {
          const li = el("li", { class: "fr-carte" + (marquer ? (it.k === i ? " bon" : " faux") : "") + (fini ? " fini" : ""), draggable: fini ? "false" : "true" }, [
            it.image ? el("img", { class: "fr-img", src: it.image, alt: "" }) : el("span", { class: "fr-icone", "aria-hidden": "true" }, it.icone || "★"),
            el("span", { class: "fr-titre" }, [it.titre, fini ? el("small", { class: "fr-anecdote" }, it.anecdote) : null]),
            fini ? el("span", { class: "fr-annee" }, it.annee) : null,
            fini ? null : el("span", { class: "fr-fleches" }, [
              el("button", { type: "button", "aria-label": "Monter", disabled: i === 0, onclick: () => { [ordre[i - 1], ordre[i]] = [ordre[i], ordre[i - 1]]; dessiner(); } }, "▲"),
              el("button", { type: "button", "aria-label": "Descendre", disabled: i === ordre.length - 1, onclick: () => { [ordre[i + 1], ordre[i]] = [ordre[i], ordre[i + 1]]; dessiner(); } }, "▼")])
          ]);
          li.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", String(i)); li.classList.add("glisse"); });
          li.addEventListener("dragend", () => li.classList.remove("glisse"));
          li.addEventListener("dragover", (e) => e.preventDefault());
          li.addEventListener("drop", (e) => { e.preventDefault(); const j = +e.dataTransfer.getData("text/plain"); const [x] = ordre.splice(j, 1); ordre.splice(i, 0, x); dessiner(); });
          return li;
        }));
      }
      const verifier = el("button", { type: "button", class: "c-bouton" }, "Vérifier");
      verifier.addEventListener("click", () => {
        essais++;
        if (ordre.every((it, i) => it.k === i)) {
          fini = true; verifier.remove(); dessiner();
          retour.replaceChildren(bravo("Bravo, l'histoire de Noël est dans l'ordre !"));
          participer(numero, { type: "frise", essais });
          if (chronoCourant) { const t = tempsJeu(); retour.appendChild(records.ligne(numero, essais * 10000 + t, "min", v => `${plur(Math.floor(v / 10000), "essai")} en ${duree(v % 10000)}`)); }
        } else {
          dessiner(true);
          retour.replaceChildren(el("p", { class: "c-retour" }, essais >= 2 ? `Indice : la plus ancienne est « ${items[0].titre} ».` : "Pas encore… les cartes en vert sont à la bonne place."));
        }
      });
      dessiner();
      return { gauche: [...paragraphes(c.description), verifier, retour], droite: liste };
    },

    /* Les 7 erreurs : deux images, on clique sur les différences */
    erreurs(c, numero) {
      const D = c.differences || [], trouvees = new Set(), R = c.rayon || 6, PENALITE = c.penaliteIndice ?? 10;
      const info = el("p", { class: "c-compteur", "aria-live": "polite" }, `0 / ${D.length} différence trouvée`);
      // chronomètre : démarre au premier clic sur une image, sans limite de temps ; chaque indice ajoute quelques secondes
      const chrono = el("p", { class: "er-chrono", "aria-live": "off" }, "⏱ 0:00");
      let debut = 0, bonus = 0, tic = null, finale = 0;
      const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
      const duree = (s) => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
      const ecoule = () => debut ? (performance.now() - debut) / 1000 + bonus : bonus;
      const majChrono = () => { if (!chrono.isConnected && debut) { clearInterval(tic); return; } chrono.textContent = "⏱ " + mmss(finale || ecoule()); };
      const demarrer = () => { if (debut || finale) return; debut = performance.now(); tic = setInterval(majChrono, 250); };
      const fin = el("div", { "aria-live": "polite" });
      const marques = [[], []];
      const image = (src, n) => {
        const cadre = el("div", { class: "er-image" }, el("img", { src, alt: n ? "Image modifiée" : "Image originale", draggable: "false" }));
        D.forEach((d, k) => { const m = el("span", { class: "er-marque", style: `left:${d.x}%;top:${d.y}%` }); cadre.appendChild(m); marques[n][k] = m; });
        cadre.addEventListener("click", (e) => {
          if (finale) return; demarrer();
          const r = cadre.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
          const k = D.findIndex((d, i) => !trouvees.has(i) && Math.hypot(d.x - x, (d.y - y) * r.height / r.width) < R);
          if (k < 0) { cadre.classList.remove("rate"); void cadre.offsetWidth; cadre.classList.add("rate"); return; }
          trouvees.add(k); marques.forEach(m => m[k].classList.add("vu"));
          info.textContent = `${trouvees.size} / ${D.length} différence${trouvees.size > 1 ? "s" : ""} trouvée${trouvees.size > 1 ? "s" : ""}`;
          if (trouvees.size === D.length) {
            finale = Math.max(1, Math.round(ecoule())); clearInterval(tic); majChrono(); chrono.classList.add("fini");
            fin.replaceChildren(bravo(`Bravo, œil de lynx ! Les 7 erreurs trouvées en ${duree(finale)}.`), records.ligne(numero, finale, "min", duree));
            participer(numero, { type: "erreurs", secondes: finale });
          }
        });
        return cadre;
      };
      const indice = el("button", { type: "button", class: "c-bouton secondaire", title: `Chaque indice ajoute ${PENALITE} secondes au chrono` }, `Un indice (+${PENALITE} s)`);
      const donnerIndice = () => { const k = D.findIndex((d, i) => !trouvees.has(i)); if (k < 0 || finale) return; demarrer(); bonus += PENALITE; majChrono(); marques.forEach(m => { m[k].classList.remove("indice"); void m[k].offsetWidth; m[k].classList.add("indice"); }); };
      indice.addEventListener("click", donnerIndice);
      // en mode agrandi, une petite barre reprend le chrono, le compteur et le bouton indice
      const chronoGrand = el("span", { class: "er-chrono" }, "⏱ 0:00"), compteGrand = el("span", { class: "er-compte" });
      const indiceGrand = el("button", { type: "button", class: "c-bouton secondaire" }, `Un indice (+${PENALITE} s)`);
      indiceGrand.addEventListener("click", (e) => { e.stopPropagation(); donnerIndice(); });
      const barre = el("div", { class: "er-barre" }, [chronoGrand, compteGrand, indiceGrand]);
      new MutationObserver(() => { chronoGrand.textContent = chrono.textContent; compteGrand.textContent = info.textContent; }).observe(chrono, { childList: true, characterData: true, subtree: true });
      new MutationObserver(() => { compteGrand.textContent = info.textContent; }).observe(info, { childList: true, characterData: true, subtree: true });
      compteGrand.textContent = info.textContent;
      const zone = el("div", { class: "c-erreurs" }, [image(c.imageA, 0), image(c.imageB, 1), barre]);
      const agrandir = el("button", { type: "button", class: "c-bouton secondaire" }, "⛶ Agrandir");
      agrandir.addEventListener("click", () => agrandirZone(zone));
      return { gauche: [...paragraphes(c.description), chrono, info, el("div", { class: "c-actions" }, [agrandir, indice]), fin], droite: zone };
    },

    /* Message codé : roue de César */
    code(c, numero) {
      const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      let dec = 0, fini = false;
      const dechiffre = (s, d) => s.replace(/[A-Z]/g, ch => A[(A.indexOf(ch) - d + 26) % 26]);
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", "-110 -110 220 220"); svg.setAttribute("class", "cd-roue"); svg.setAttribute("aria-hidden", "true");
      const anneau = (r1, r2, cls) => { const g = document.createElementNS(ns, "g"); g.setAttribute("class", cls);
        const fond = document.createElementNS(ns, "circle"); fond.setAttribute("r", r2); fond.setAttribute("class", "cd-fond"); g.appendChild(fond);
        A.split("").forEach((ch, i) => { const t = document.createElementNS(ns, "text"), a = (i / 26) * 2 * Math.PI - Math.PI / 2, r = (r1 + r2) / 2;
          t.setAttribute("x", (Math.cos(a) * r).toFixed(1)); t.setAttribute("y", (Math.sin(a) * r).toFixed(1)); t.setAttribute("transform", `rotate(${(i / 26) * 360} ${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)})`);
          t.textContent = ch; g.appendChild(t); });
        return g; };
      const ext = anneau(80, 104, "cd-ext"), int = anneau(52, 78, "cd-int");
      const repere = document.createElementNS(ns, "path"); repere.setAttribute("d", "M-8 -108 L8 -108 L0 -94 Z"); repere.setAttribute("class", "cd-repere");
      svg.append(ext, int, repere);
      const sortie = el("p", { class: "cd-sortie", "aria-live": "polite" });
      const etat = el("p", { class: "cd-etat" });
      const fin = el("div", { "aria-live": "polite" });
      function maj() {
        int.setAttribute("transform", `rotate(${-dec * 360 / 26})`);
        sortie.textContent = dechiffre(c.chiffre, dec);
        etat.textContent = `Décalage : ${dec}`;
        if (dec === c.decalage && !fini) { fini = true; sortie.classList.add("trouve"); fin.replaceChildren(bravo(`Message décodé : « ${c.clair} »`)); participer(numero, { type: "code" }); }
      }
      const tourner = (d) => { if (fini) return; dec = (dec + d + 26) % 26; maj(); };
      const g = el("button", { type: "button", class: "es-pas", "aria-label": "Tourner à gauche" }, "◀"), dr = el("button", { type: "button", class: "es-pas", "aria-label": "Tourner à droite" }, "▶");
      g.addEventListener("click", () => tourner(-1)); dr.addEventListener("click", () => tourner(1));
      maj();
      return { gauche: [...paragraphes(c.description), el("p", { class: "cd-chiffre" }, c.chiffre), el("p", { class: "c-petit" }, c.indice || ""), fin],
               droite: el("div", { class: "c-code" }, [svg, el("div", { class: "es-ligne" }, [g, etat, dr]), sortie]) };
    },

    /* Relier : associer chaque élément à son partenaire, + question bonus */
    relier(c, numero) {
      // On relie un projet à une entité : en glissant d'un point à l'autre (trait en pointillés qui suit), ou en cliquant l'un puis l'autre.
      const P = c.paires || [], r = alea(numero * 7 + 3);
      const gauches = P.map((p, k) => ({ t: p.gauche, k, picto: p.picto })), droites = melanger(P.map((p, k) => ({ t: p.droite, k, img: p.image })), r);
      let sel = null, faits = 0, erreurs = 0, glisse = null, ignorerClic = false;
      const fin = el("div", { "aria-live": "polite" });
      const colG = el("div", { class: "rl-col rl-col-g" }), colD = el("div", { class: "rl-col rl-col-d" });
      const point = () => el("span", { class: "rl-point", "aria-hidden": "true" });
      const bG = gauches.map(x => el("button", { type: "button", class: "rl-item rl-fiche" }, [x.picto ? el("span", { class: "rl-picto", "aria-hidden": "true" }, x.picto) : null, el("span", { class: "rl-texte" }, x.t), point()].filter(Boolean)));
      const bD = droites.map(x => el("button", { type: "button", class: "rl-item rl-droite" }, [point(), x.img ? el("img", { src: x.img, alt: x.t }) : el("span", {}, x.t)]));
      const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "rl-fils"); svg.setAttribute("aria-hidden", "true");
      const liens = [];   // [indice gauche, indice droite] des bonnes paires
      const zoneRelier = el("div", { class: "c-relier plan relie" }, [colG, el("div", { class: "rl-gouttiere" }), colD]);
      zoneRelier.appendChild(svg);
      const ancre = (b) => { const z = zoneRelier.getBoundingClientRect(), q = b.querySelector(".rl-point").getBoundingClientRect(); return [q.left + q.width / 2 - z.left, q.top + q.height / 2 - z.top]; };
      const courbe = ([x1, y1], [x2, y2]) => { const d = Math.max(30, Math.abs(x2 - x1) * .45); return `M${x1} ${y1} C${x1 + (x2 > x1 ? d : -d)} ${y1} ${x2 + (x2 > x1 ? -d : d)} ${y2} ${x2} ${y2}`; };
      const trait = (cl, dd) => { const pth = document.createElementNS(NS, "path"); pth.setAttribute("class", cl); pth.setAttribute("d", dd); svg.appendChild(pth); return pth; };
      let suiveur = null;
      function redessiner() {
        const z = zoneRelier.getBoundingClientRect(); svg.setAttribute("viewBox", `0 0 ${z.width} ${z.height}`); svg.setAttribute("width", z.width); svg.setAttribute("height", z.height);
        svg.querySelectorAll(".rl-fil-bon").forEach(x => x.remove());
        liens.forEach(([i, j]) => trait("rl-fil-bon", courbe(ancre(bG[i]), ancre(bD[j]))));
      }
      if (window.ResizeObserver) new ResizeObserver(() => zoneRelier.isConnected && redessiner()).observe(zoneRelier);
      const bouton = (side, i) => (side === "g" ? bG : bD)[i];
      function choisir(side, i) {
        bG.concat(bD).forEach(x => x.classList.remove("choisi"));
        sel = { side, i }; bouton(side, i).classList.add("choisi");
      }
      function suivre(x, y) {
        if (!sel) return;
        const z = zoneRelier.getBoundingClientRect(), dep = ancre(bouton(sel.side, sel.i));
        if (!suiveur) suiveur = trait("rl-fil-suit", "");
        suiveur.setAttribute("d", courbe(dep, [x - z.left, y - z.top]));
      }
      function effacerSuiveur() { if (suiveur) { suiveur.remove(); suiveur = null; } }
      function tenter(i, j) {   // i : projet (gauche), j : entité (droite)
        const bg = bG[i], bd = bD[j]; effacerSuiveur();
        bG.concat(bD).forEach(x => x.classList.remove("choisi")); sel = null;
        if (gauches[i].k === droites[j].k) {
          bg.classList.add("bon", "c" + (faits % 4)); bd.classList.add("bon", "c" + (faits % 4)); bg.disabled = bd.disabled = true;
          liens.push([i, j]); redessiner();
          const dernier = svg.querySelector(".rl-fil-bon:last-of-type"); if (dernier) dernier.classList.add("nouveau");
          if (++faits === P.length) {
            fin.replaceChildren(bravo(erreurs ? `Bravo ! (${erreurs} erreur${erreurs > 1 ? "s" : ""} en route)` : "Sans faute, bravo !"));
            if (c.bonus) setTimeout(() => (zoneRelier.closest(".c-droite-in") || zoneRelier).appendChild(el("div", { class: "rl-bonus" }, bonus(c.bonus))), 900);
            participer(numero, { type: "relier", erreurs });
            if (chronoCourant) { const t = tempsJeu(); fin.appendChild(records.ligne(numero, erreurs * 10000 + t, "min", v => `${Math.floor(v / 10000) ? plur(Math.floor(v / 10000), "erreur") : "sans faute"} en ${duree(v % 10000)}`)); }
          }
        } else {
          erreurs++;
          const faux = trait("rl-fil-faux", courbe(ancre(bg), ancre(bd))); setTimeout(() => faux.remove(), 650);
          [bg, bd].forEach(x => { x.classList.remove("refus"); void x.offsetWidth; x.classList.add("refus"); });
        }
      }
      function clic(side, i) {
        if (ignorerClic) { ignorerClic = false; return; }
        if (!sel || sel.side === side) { choisir(side, i); return; }
        side === "d" ? tenter(sel.i, i) : tenter(i, sel.i);
      }
      bG.forEach((b, i) => b.addEventListener("click", () => clic("g", i)));
      bD.forEach((b, j) => b.addEventListener("click", () => clic("d", j)));
      // glisser d'un point à l'autre
      bG.concat(bD).forEach((b, n) => b.addEventListener("pointerdown", (e) => {
        if (b.disabled || e.button > 0) return;
        const side = n < bG.length ? "g" : "d", i = side === "g" ? n : n - bG.length;
        if (sel && sel.side !== side) { glisse = null; return; }   // une sélection en cours de l'autre côté : le clic fera la liaison
        glisse = { side, i, x: e.clientX, y: e.clientY, bouge: false };
        choisir(side, i);
      }));
      zoneRelier.addEventListener("pointermove", (e) => {
        if (glisse) { if (Math.hypot(e.clientX - glisse.x, e.clientY - glisse.y) > 8) glisse.bouge = true; if (glisse.bouge) suivre(e.clientX, e.clientY); }
        else if (sel && e.pointerType === "mouse") suivre(e.clientX, e.clientY);   // après un clic, le trait suit la souris
      });
      document.addEventListener("pointerup", (e) => {
        if (!glisse || !zoneRelier.isConnected) { glisse = null; return; }
        const g = glisse; glisse = null;
        if (!g.bouge) return;   // simple clic : géré par « click »
        ignorerClic = true; setTimeout(() => { ignorerClic = false; }, 0);
        const cible = document.elementFromPoint(e.clientX, e.clientY), bt = cible && cible.closest && cible.closest(".rl-item");
        const iG = bG.indexOf(bt), iD = bD.indexOf(bt);
        if (g.side === "g" && iD >= 0 && !bt.disabled) tenter(g.i, iD);
        else if (g.side === "d" && iG >= 0 && !bt.disabled) tenter(iG, g.i);
        else effacerSuiveur();   // relâché à côté : le projet reste sélectionné, on peut cliquer la cible
      });
      zoneRelier.addEventListener("pointerleave", () => { if (!glisse) effacerSuiveur(); });
      colG.append(...bG); colD.append(...bD);
      requestAnimationFrame(redessiner);
      return { gauche: [...paragraphes(c.description), fin], droite: zoneRelier };
    },

    /* Bingo du repas de famille : on coche, une ligne complète = BINGO */
    bingo(c, numero) {
      const T = c.cases || [], n = 3, coche = new Set();
      const statut = el("p", { class: "bg-statut", "aria-live": "polite" });
      const lignes = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
      const grille = el("div", { class: "c-bingo", style: `--n:${n}` }, T.slice(0, 9).map((t, i) => {
        const b = el("button", { type: "button", class: "bg-case", "aria-pressed": "false" }, t);
        b.addEventListener("click", () => {
          coche.has(i) ? coche.delete(i) : coche.add(i);
          b.classList.toggle("coche", coche.has(i)); b.setAttribute("aria-pressed", String(coche.has(i)));
          const gagne = lignes.filter(l => l.every(x => coche.has(x)));
          grille.querySelectorAll(".bg-case").forEach((x, k) => x.classList.toggle("ligne", gagne.some(l => l.includes(k))));
          statut.textContent = gagne.length ? "BINGO ! Rendez-vous au réveillon pour vérifier…" : "";
          if (gagne.length) participer(numero, { type: "bingo" });
        });
        return b;
      }));
      const g = [...paragraphes(c.description)];
      if (c.pdf) g.push(el("a", { class: "c-bouton secondaire", href: c.pdf, download: "", target: "_blank", rel: "noopener" }, "⬇ Télécharger la grille à imprimer"));
      if (c.rappel) g.push(el("p", { class: "c-rappel" }, c.rappel));
      g.push(statut);
      return { gauche: g, droite: grille };
    },

    /* Qui suis-je ? Indices progressifs, étoiles */
    quisuisje(c, numero) {
      const I = c.indices || []; let vus = 1, fini = false;
      const liste = el("ol", { class: "qs-indices" });
      const autre = el("button", { type: "button", class: "c-bouton secondaire c-garder" }, "Un autre indice");
      const majIndices = () => { liste.replaceChildren(...I.map((t, k) => el("li", { class: k < vus ? "vu" : "cache" }, k < vus ? t : "Indice verrouillé"))); autre.hidden = vus >= I.length || fini; };
      autre.addEventListener("click", () => { vus++; majIndices(); });
      const retour = el("div", { "aria-live": "polite" });
      const choix = el("div", { class: "qs-choix" }, (c.choix || []).map((ch, k) => {
        const b = el("button", { type: "button", class: "qs-option" }, ch.logo ? el("img", { src: ch.logo, alt: ch.nom, onerror: (e) => e.currentTarget.replaceWith(el("span", { class: "qs-nom" }, ch.nom)) }) : el("span", { class: "qs-nom" }, ch.nom));
        b.addEventListener("click", () => {
          if (fini) return;
          if (k === c.bonne) {
            fini = true; b.classList.add("bon"); choix.querySelectorAll("button").forEach(x => x.disabled = true);
            const etoiles = Math.max(1, I.length + 1 - vus);
            retour.replaceChildren(el("p", { class: "qs-etoiles", "aria-label": `${etoiles} étoiles` }, "★".repeat(etoiles) + "☆".repeat(Math.max(0, I.length - etoiles))), bravo(c.explication || "Bravo !"));
            majIndices(); participer(numero, { type: "quisuisje", indices: vus });
            if (!chronoCourant && /^\d{4}-\d{2}-\d{2}$/.test(String(window.AVENT_CONFIG.cases.find(x => x.numero === numero)?.date || ""))) {
              const [y, mo, d] = window.AVENT_CONFIG.cases.find(x => x.numero === numero).date.split("-").map(Number), j = new Date(y, mo - 1, d).getDay();
              if (j !== 0 && j !== 6) retour.appendChild(records.ligne(numero, vus, "min", v => plur(v, "indice")));
            }
          } else { b.classList.add("faux"); b.disabled = true; if (vus < I.length) { vus++; majIndices(); } }
        });
        return b;
      }));
      majIndices();
      return { gauche: [...paragraphes(c.description), liste, autre, retour], droite: el("div", { class: "c-quisuisje" }, [el("p", { class: "q-question" }, c.question || "Qui suis-je ?"), choix]) };
    },

    /* Grille de tricot : reproduire le motif en pixels */
    tricot(c, numero) {
      const M = c.motif || [], N = M.length, cible = M.map(l => [...l].map(ch => ch === "#"));
      const grille = Array.from({ length: N }, () => Array(N).fill(false));
      let peint = null, fini = false;
      const fin = el("div", { "aria-live": "polite" });
      const modele = el("div", { class: "tc-grille tc-modele", style: `--n:${N}`, "aria-hidden": "true" }, cible.flat().map(v => el("span", { class: v ? "plein" : "" })));
      const travail = el("div", { class: "tc-grille tc-travail", style: `--n:${N}`, role: "grid", "aria-label": "Grille de tricot" });
      const cellules = [];
      for (let l = 0; l < N; l++) for (let col = 0; col < N; col++) {
        const b = el("button", { type: "button", class: "tc-maille", "aria-label": `Maille ligne ${l + 1}, colonne ${col + 1}`, "aria-pressed": "false" });
        const poser = (v) => { grille[l][col] = v; b.classList.toggle("plein", v); b.setAttribute("aria-pressed", String(v)); };
        b.addEventListener("pointerdown", (e) => { if (fini) return; e.preventDefault(); peint = !grille[l][col]; poser(peint); });
        b.addEventListener("pointerenter", () => { if (peint !== null && !fini) poser(peint); });
        b.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !fini) { e.preventDefault(); poser(!grille[l][col]); } });
        cellules.push(b); travail.appendChild(b);
      }
      addEventListener("pointerup", () => { peint = null; });
      const retour = el("p", { class: "c-retour", "aria-live": "polite" });
      const verifier = el("button", { type: "button", class: "c-bouton" }, "Vérifier mon tricot");
      verifier.addEventListener("click", () => {
        let fautes = 0, premiere = -1;
        for (let l = 0; l < N; l++) for (let col = 0; col < N; col++) if (grille[l][col] !== cible[l][col]) { fautes++; if (premiere < 0) premiere = l; }
        if (!fautes) {
          fini = true; travail.classList.add("tricote"); verifier.remove(); retour.textContent = "";
          fin.replaceChildren(bravo(c.bravo || "Votre pull est prêt. Aujourd'hui, il se porte !")); participer(numero, { type: "tricot" });
        } else retour.textContent = `${fautes} maille${fautes > 1 ? "s" : ""} à reprendre (première erreur ligne ${premiere + 1}). Tolérance : 0 maille !`;
      });
      const g = [];
      if (c.bandeau) g.push(el("p", { class: "c-bandeau-pull" }, c.bandeau));
      g.push(...paragraphes(c.description), verifier, retour, fin);
      return { gauche: g, droite: el("div", { class: "c-tricot" }, [el("div", { class: "tc-carte-modele" }, [el("p", { class: "c-petit" }, c.titreModele || "Le modèle :"), modele]), travail]) };
    },

    /* Cherche et trouve : un petit personnage caché dans le village */
    cherche(c, numero) {
      const zone = el("div", { class: "c-cherche" });
      const cadre = el("div", { class: "ch-cadre" }, el("img", { src: c.image || window.AVENT_CONFIG.decor.fond, alt: "Le village", draggable: "false" }));
      const cache = el("img", { class: "ch-cache", src: c.sprite, alt: "", style: `left:${c.x}%;top:${c.y}%;width:${c.taille || 2.5}%` });
      cadre.appendChild(cache);
      const fin = el("div", { "aria-live": "polite" });
      let trouve = false;
      cadre.addEventListener("click", (e) => {
        if (trouve) return;
        const r = cadre.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
        const cx = c.x + (c.taille || 2.5) / 2, cy = c.y + (c.taille || 2.5) * r.width / r.height * 0.6;
        if (Math.hypot(x - cx, (y - cy) * r.height / r.width) < (c.tolerance || 3)) {
          trouve = true; cadre.classList.add("trouve"); fin.replaceChildren(bravo(c.bravo || "Trouvé ! Bien joué.")); participer(numero, { type: "cherche" });
          if (chronoCourant) { const t = tempsJeu(); fin.appendChild(records.ligne(numero, t, "min", duree)); }
          setTimeout(() => { if (zone._reduire) zone._reduire(); }, 1600);
        } else { const p = el("span", { class: "ch-rate", style: `left:${x}%;top:${y}%` }); cadre.appendChild(p); setTimeout(() => p.remove(), 700); }
      });
      const plein = el("button", { type: "button", class: "c-bouton" }, "🔍 Agrandir l'image");
      plein.addEventListener("click", () => agrandirZone(zone));
      const indice = el("button", { type: "button", class: "c-bouton secondaire" }, "Un indice");
      indice.addEventListener("click", () => { cadre.style.setProperty("--ix", (c.x < 50 ? 25 : 75) + "%"); cadre.style.setProperty("--iy", (c.y < 50 ? 25 : 75) + "%"); cadre.classList.remove("indice"); void cadre.offsetWidth; cadre.classList.add("indice"); });
      zone.appendChild(cadre);
      return { gauche: [...paragraphes(c.description), el("div", { class: "c-actions" }, [plein, indice]), fin], droite: zone };
    },

    /* Générateur d'excuses : 3 morceaux tirés au hasard, partage Teams */
    excuses(c) {
      const [P1, P2, P3] = c.parties || [[], [], []];
      let num = 1 + Math.floor(Math.random() * 98);
      const tirer = (t) => t[Math.floor(Math.random() * t.length)];
      const ligne = [el("span"), el("span"), el("span")];
      const titre = el("p", { class: "ex-num" });
      const texte = () => `${ligne[0].textContent} ${ligne[1].textContent} ${ligne[2].textContent}`;
      function nouvelle(anim) {
        num++; titre.textContent = (c.entete || "Excuse officielle n°{n} · validée par le Pôle Nord").replace("{n}", num);
        const fin = [tirer(P1), tirer(P2), tirer(P3)];
        if (!anim) { ligne.forEach((s, k) => s.textContent = fin[k]); return; }
        ligne.forEach((s, k) => {
          let n = 0; const tab = [P1, P2, P3][k];
          const roule = setInterval(() => { s.textContent = tirer(tab); if (++n > 6 + k * 4) { clearInterval(roule); s.textContent = fin[k]; } }, 70);
        });
      }
      nouvelle(false);
      const retour = el("p", { class: "c-retour", "aria-live": "polite" });
      const encore = el("button", { type: "button", class: "c-bouton" }, c.bouton || "🎲 Une autre excuse");
      encore.addEventListener("click", () => nouvelle(true));
      const teams = el("a", { class: "c-bouton secondaire", target: "_blank", rel: "noopener", href: "#" }, "Partager sur Teams");
      teams.addEventListener("click", (e) => { e.currentTarget.href = "https://teams.microsoft.com/share?href=" + encodeURIComponent(location.href.split("#")[0]) + "&msgText=" + encodeURIComponent(texte() + " 🎄"); });
      const copier = el("button", { type: "button", class: "c-bouton secondaire" }, "Copier");
      copier.addEventListener("click", async () => { try { await navigator.clipboard.writeText(texte()); retour.textContent = "Copié ! Il n'y a plus qu'à l'envoyer."; } catch (e) { retour.textContent = "Sélectionnez le texte pour le copier."; } });
      const bloc = el("div", { class: "c-excuse" }, [titre, el("p", { class: "ex-texte" }, [ligne[0], " ", ligne[1], " ", ligne[2]])]);
      return { gauche: [...paragraphes(c.description), el("div", { class: "c-actions" }, [encore, teams, copier]), retour], droite: bloc };
    },

    /* Grand final : le Père Noël, les vœux, et le jeu « Attrape-cadeaux » */
    final(c, numero) {
      // le jeu prend toute la largeur, avec un ruban doré au-dessus (les vœux s'écrivent dans le ciel à la fin de la cinématique)

      const jeu = attrape(c.jeu || {}, numero);   // fin de partie sobre : score + Rejouer (les vœux sont dans la cinématique)
      const revoir = el("button", { type: "button", class: "c-bouton fn-revoir", onclick: () => document.dispatchEvent(new CustomEvent("avent:revoir-final")) }, "▶ Revoir le film de Noël");
      return { gauche: [el("div", { class: "c-actions fn-revoir-boite" }, revoir)], droite: el("div", { class: "fn-zone" }, [jeu]) };
    },

    /* Sapin des vœux : une seule étiquette épurée au centre (le vœu, le dé, la signature, un bouton) et une ligne discrète des vœux des collègues */
    voeux(c, numero) {
      const V = c.voeux || [], MAX = c.signatureMax || 30;
      const S = window.AventVoeux;   // fourni par moteur.js (étoiles du sapin, envoi au Google Sheet)
      const deja = S ? S.monVoeu() : null;
      let k = deja ? deja.v : Math.floor(Math.random() * V.length);
      const texte = el("p", { class: "vx-texte", "aria-live": "polite" });
      const afficherVoeu = (anime) => { texte.textContent = `« ${V[k]} »`; if (anime) { texte.classList.remove("tire"); void texte.offsetWidth; texte.classList.add("tire"); } };
      afficherVoeu(false);
      // le dé : un vrai petit dé en 3D qui roule, pendant que les vœux défilent puis ralentissent jusqu'au tirage
      const POINTS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
      const ANGLES = { 1: [0, 0], 2: [0, -90], 3: [0, 180], 4: [0, 90], 5: [-90, 0], 6: [90, 0] };
      const cube = el("span", { class: "vx-cube" }, [1, 2, 3, 4, 5, 6].map(n => el("span", { class: "vx-f vx-f" + n },
        POINTS[n].map(c => el("i", { style: `grid-area:${Math.ceil(c / 3)}/${(c - 1) % 3 + 1}` })))));
      let faceDe = 1 + Math.floor(Math.random() * 6), rx = ANGLES[faceDe][0], ry = ANGLES[faceDe][1];
      const poserDe = () => { cube.style.transform = `rotateX(-16deg) rotateY(24deg) rotateX(${rx}deg) rotateY(${ry}deg)`; };
      poserDe();
      const de = el("button", { type: "button", class: "vx-de", "aria-label": "Tirer un autre vœu au dé" },
        [el("span", { class: "vx-cube-boite", "aria-hidden": "true" }, cube), el("span", {}, "Un autre")]);
      const vers = (a, cible, tours) => { const b = a + tours * 360; return b + (((cible - b) % 360) + 360) % 360; };
      de.addEventListener("click", () => {
        if (V.length < 2 || de.classList.contains("roule")) return;
        let n; do { n = Math.floor(Math.random() * V.length); } while (n === k);
        const reduit = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
        let f; do { f = 1 + Math.floor(Math.random() * 6); } while (f === faceDe); faceDe = f;
        rx = vers(rx, ANGLES[f][0], 2); ry = vers(ry, ANGLES[f][1], 1); poserDe();
        if (reduit) { k = n; afficherVoeu(true); return; }
        de.classList.add("roule"); texte.classList.add("melange");
        // les vœux défilent de plus en plus lentement, puis s'arrêtent sur le vœu tiré
        const pas = [55, 60, 65, 75, 85, 100, 120, 150, 190];
        let i = 0, j = k;
        const suivant = () => {
          if (i < pas.length) { do { j = (j + 1 + Math.floor(Math.random() * (V.length - 1))) % V.length; } while (j === n && V.length > 2); texte.textContent = `« ${V[j]} »`; setTimeout(suivant, pas[i++]); return; }
          k = n; texte.classList.remove("melange"); afficherVoeu(true);
          texte.classList.remove("eclat"); void texte.offsetWidth; texte.classList.add("eclat");
          setTimeout(() => de.classList.remove("roule"), 200);
        };
        suivant();
      });
      const signature = el("input", { type: "text", class: "vx-signature", maxlength: String(MAX), placeholder: "Prénom, agence (facultatif)", "aria-label": "Votre signature : prénom et agence (facultatif)", autocomplete: "off", value: deja ? deja.s : "" });
      const accrocher = el("button", { type: "button", class: "c-bouton vx-accrocher" }, deja ? "⭐ Mettre à jour mon vœu" : "⭐ Accrocher mon vœu");
      const retour = el("p", { class: "c-retour vx-retour", "aria-live": "polite" });
      const etiquette = el("div", { class: "vx-etiquette" }, [el("span", { class: "vx-ruban", "aria-hidden": "true" }), el("div", { class: "vx-carton" }, [
        el("span", { class: "vx-trou", "aria-hidden": "true" }),
        texte, de, signature, accrocher, retour])]);
      // après l'accrochage : l'étiquette est devenue une étoile
      const voir = el("button", { type: "button", class: "c-bouton vx-voir" }, "⭐ Voir mon étoile");
      voir.addEventListener("click", () => S && S.voirMonEtoile());
      const modifier = el("button", { type: "button", class: "vx-modifier" }, "Modifier mon vœu");
      const fait = el("div", { class: "vx-fait", hidden: "" }, [
        el("span", { class: "vx-grande-etoile", "aria-hidden": "true" }, "⭐"),
        el("p", { class: "vx-fait-titre" }, "Votre vœu brille dans le sapin !"),
        el("p", { class: "vx-fait-voeu" }), voir, modifier]);
      // une ligne discrète : le nombre de vœux, puis un vœu de collègue à la fois, en fondu
      const nb = el("span", { class: "vx-nb" }), un = el("span", { class: "vx-un" });
      const ligne = el("p", { class: "vx-ligne", "aria-live": "off" }, [nb]);
      let L = [], iL = 0, minuteur = null;
      function majLigne() {
        const n = S ? S.nombre() : 0; L = S ? S.derniers(12) : [];
        nb.textContent = n ? `⭐ ${n} vœu${n > 1 ? "x" : ""} dans le sapin` : "⭐ Soyez le premier !";
        montrerUn(); ligne.hidden = false;
      }
      function montrerUn() {
        if (!L.length) { un.textContent = ""; return; }
        const d = L[iL % L.length]; iL++;
        un.classList.remove("apparait"); void un.offsetWidth;
        un.textContent = `${d.s} : « ${d.texte} »`; un.classList.add("apparait");
      }
      
      majLigne();
      const scene = el("div", { class: "c-voeux" }, [etiquette, fait, ligne]);
      // le cadre ne bouge jamais : la zone du vœu prend d'avance la hauteur du vœu le plus long
      const caler = () => {
        if (!texte.isConnected || !texte.offsetWidth) return;
        const garde = texte.textContent; texte.style.minHeight = "0"; let h = 0;
        V.forEach(v => { texte.textContent = `« ${v} »`; h = Math.max(h, texte.offsetHeight); });
        texte.textContent = garde; texte.style.minHeight = h + "px";
      };
      requestAnimationFrame(() => requestAnimationFrame(caler));
      window.addEventListener("resize", () => { if (!texte.isConnected) return; requestAnimationFrame(caler); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(caler));
      const montrerFait = () => {
        fait.querySelector(".vx-fait-voeu").textContent = `« ${V[k]} »` + (signature.value ? ` — ${signature.value}` : "");
        etiquette.hidden = true; ligne.hidden = true; fait.hidden = false; fait.classList.remove("apparait"); void fait.offsetWidth; fait.classList.add("apparait");
      };
      modifier.addEventListener("click", () => { fait.hidden = true; etiquette.hidden = false; ligne.hidden = false; etiquette.classList.remove("envol"); retour.textContent = ""; });
      accrocher.addEventListener("click", () => {
        const sig = S ? S.nettoyer(signature.value, MAX) : signature.value.trim().slice(0, MAX);
        if (sig === null) { retour.textContent = "Cette signature n'est pas acceptée : indiquez simplement votre prénom et votre agence."; signature.focus(); return; }
        signature.value = sig; retour.textContent = "";
        if (S) S.accrocher({ v: k, s: sig, texte: V[k] }, accrocher);
        accrocher.textContent = "⭐ Mettre à jour mon vœu";
        participer(numero, { type: "voeux" });
        majLigne();
        const reduit = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduit) montrerFait(); else { etiquette.classList.add("envol"); setTimeout(montrerFait, 900); }
      });
      if (deja) setTimeout(montrerFait, 0);
      return { gauche: [...paragraphes(c.description)], droite: scene };
    },

    /* Coffre-fort : 3 chiffres à trouver grâce aux indices (déduction) */
    coffre(c, numero) {
      const N = String(c.code).length, val = Array(N).fill(0);
      let essais = 0, fini = false;
      const indices = el("ul", { class: "cf-indices" }, (c.indices || []).map(i => el("li", {}, [
        el("span", { class: "cf-essai" }, [...i.essai].map(ch => el("b", {}, ch))), el("span", { class: "cf-txt" }, i.texte)])));
      const molettes = el("div", { class: "cf-molettes" });
      const chiffres = [];
      for (let k = 0; k < N; k++) {
        const aff = el("output", { class: "cf-chiffre" }, "0");
        const maj = (d) => { if (fini) return; val[k] = (val[k] + d + 10) % 10; aff.textContent = String(val[k]); aff.classList.remove("tourne"); void aff.offsetWidth; aff.classList.add("tourne"); };
        const haut = el("button", { type: "button", class: "cf-fleche", "aria-label": `Chiffre ${k + 1} : plus` }, "▲");
        const bas = el("button", { type: "button", class: "cf-fleche", "aria-label": `Chiffre ${k + 1} : moins` }, "▼");
        haut.addEventListener("click", () => maj(1)); bas.addEventListener("click", () => maj(-1));
        aff.tabIndex = 0;
        aff.addEventListener("keydown", (e) => { if (e.key === "ArrowUp") { e.preventDefault(); maj(1); } if (e.key === "ArrowDown") { e.preventDefault(); maj(-1); } if (/^\d$/.test(e.key)) { val[k] = +e.key; aff.textContent = e.key; } });
        aff.addEventListener("wheel", (e) => { e.preventDefault(); maj(e.deltaY < 0 ? 1 : -1); }, { passive: false });
        chiffres.push(aff);
        molettes.appendChild(el("div", { class: "cf-molette" }, [haut, aff, bas]));
      }
      const S = c.surprise;
      const porte = S ? coffreRond(S, molettes) : el("div", { class: "cf-coffre" }, [
        el("div", { class: "cf-interieur", html: `<svg viewBox="0 0 120 100" aria-hidden="true">
          <g class="cf-etincelles" fill="#fff6c8"><path d="M14 18l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M104 14l1.6 4.8 4.8 1.6-4.8 1.6-1.6 4.8-1.6-4.8-4.8-1.6 4.8-1.6z"/><path d="M96 52l1.2 3.6 3.6 1.2-3.6 1.2-1.2 3.6-1.2-3.6-3.6-1.2 3.6-1.2z"/></g>
          <rect x="20" y="52" width="44" height="38" rx="3" fill="#c0392b"/><rect x="17" y="44" width="50" height="11" rx="3" fill="#a52d22"/>
          <rect x="38" y="44" width="8" height="46" fill="#f2c14e"/><path d="M42 44c-6-11-18-12-16-4 2 5 10 5 16 4zm0 0c6-11 18-12 16-4-2 5-10 5-16 4z" fill="#f2c14e"/>
          <rect x="66" y="62" width="34" height="28" rx="3" fill="#1f6b45"/><rect x="64" y="56" width="38" height="9" rx="2.5" fill="#185a3a"/>
          <rect x="80" y="56" width="6" height="34" fill="#fbf3e4"/><path d="M83 56c-4-8-13-9-12-3 1 4 7 4 12 3zm0 0c4-8 13-9 12-3-1 4-7 4-12 3z" fill="#fbf3e4"/>
          <rect x="48" y="74" width="22" height="16" rx="2" fill="#2f7fb8"/><rect x="57" y="74" width="4" height="16" fill="#f2c14e"/></svg>` }),
        el("div", { class: "cf-porte" }, [el("span", { class: "cf-volant", "aria-hidden": "true" }), molettes])]);
      const retour = el("p", { class: "c-retour", "aria-live": "polite" });
      const fin = el("div", { "aria-live": "polite" });
      const ouvrir = el("button", { type: "button", class: "c-bouton" }, "Ouvrir le coffre");
      ouvrir.addEventListener("click", () => {
        if (fini) return;
        if (val.join("") === String(c.code)) {
          fini = true; porte.classList.add("ouvert"); ouvrir.remove(); retour.textContent = "";
          fin.replaceChildren(bravo("Clic ! Le coffre s'ouvre. Bravo, les cadeaux sont sauvés !"), el("p", { class: "c-petit" }, c.explication || ""));
          participer(numero, { type: "coffre", essais: essais + 1 });
          if (chronoCourant) { const t = tempsJeu(); fin.appendChild(records.ligne(numero, t, "min", duree)); }
          if (S) setTimeout(() => { boite.classList.add("revele"); porte.classList.add("revele"); }, 1350);
        } else {
          essais++; porte.classList.remove("refus"); void porte.offsetWidth; porte.classList.add("refus");
          retour.textContent = essais >= 3 ? `Toujours fermé… Indice : le premier chiffre est ${String(c.code)[0]}.` : "Le coffre reste fermé. Relisez bien les indices !";
        }
      });
      const boite = el("div", { class: "c-coffre" + (S ? " rond" : "") });
      return { gauche: [...paragraphes(c.description), fin],
               droite: boite.replaceChildren(...[el("div", { class: "cf-col" }, [el("p", { class: "cf-titre" }, "Les notes du lutin"), indices]), el("div", { class: "cf-col cf-droite" }, [porte, ouvrir, retour])]) || boite };
    },

    /* Cartes à retourner : « Noël dans nos régions » */
    regions(c) {
      const cartes = el("div", { class: "c-regions" }, (c.cartes || []).map(k => {
        const b = el("button", { type: "button", class: "rg-carte", "aria-expanded": "false" }, [
          el("span", { class: "rg-face rg-recto" }, [el("span", { class: "rg-emoji", "aria-hidden": "true" }, k.emoji), el("strong", {}, k.lieu), k.agence ? el("small", {}, k.agence) : null, el("em", {}, "Retournez-moi")]),
          el("span", { class: "rg-face rg-verso" }, [el("strong", {}, k.lieu), el("span", {}, k.texte)])]);
        b.addEventListener("click", () => { b.classList.toggle("retournee"); b.setAttribute("aria-expanded", String(b.classList.contains("retournee"))); });
        return b;
      }));
      return { gauche: paragraphes(c.description), droite: cartes };
    },

    /* Zoom mystère : une image très zoomée qui se dézoome à chaque erreur */
    zoom(c, numero) {
      const M = c.manches || [], NIV = c.niveaux || [6, 3.6, 2.2, 1];
      let m = 0, niv = 0, etoiles = 0;
      const img = el("img", { class: "zm-img", alt: "", draggable: "false" });
      const cadre = el("div", { class: "zm-cadre" + (c.photos ? " photo" : "") }, img);
      const choix = el("div", { class: "q-choix zm-choix" });
      const retour = el("p", { class: "c-retour", "aria-live": "polite" });
      const suivant = el("button", { type: "button", class: "c-bouton", hidden: true });
      const info = el("p", { class: "c-compteur", "aria-live": "polite" });
      const fin = el("div", { "aria-live": "polite" });
      const zone = el("div", { class: "c-zoom" }, [cadre, choix, retour, suivant]);
      const zoomer = () => { const z = M[m]; img.style.transformOrigin = `${z.x}% ${z.y}%`; img.style.transform = `scale(${NIV[niv]})`; };
      function manche() {
        const z = M[m]; niv = 0; retour.textContent = ""; suivant.hidden = true;
        info.textContent = `Image ${m + 1} sur ${M.length} · ${"★".repeat(etoiles)}`;
        if (c.photos) img.onload = () => { cadre.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; };   // le cadre prend la forme de la photo
        img.style.transition = "none"; img.src = z.image; zoomer(); void img.offsetWidth; img.style.transition = "";
        choix.replaceChildren(...z.choix.map((t, k) => {
          const b = el("button", { type: "button", class: "c-choix" }, t);
          b.addEventListener("click", () => {
            if (k === z.bonne) {
              const gagnees = Math.max(1, 3 - niv); etoiles += gagnees;
              choix.querySelectorAll("button").forEach(x => x.disabled = true); b.classList.add("bon");
              niv = NIV.length - 1; zoomer();
              retour.textContent = `Bravo ! ${"★".repeat(gagnees)} ${z.bravo || ""}`;
              if (m + 1 < M.length) { suivant.textContent = "Image suivante"; suivant.hidden = false; suivant.focus(); }
              else { info.textContent = `Terminé ! ${etoiles} étoile${etoiles > 1 ? "s" : ""} sur ${M.length * 3}`; fin.replaceChildren(bravo(etoiles >= M.length * 2 ? "Œil de lynx ! Bravo." : "Bien joué !")); participer(numero, { type: "zoom", etoiles });
                if (chronoCourant) { const t = tempsJeu(), parfait = etoiles === M.length * 3;
                  fin.appendChild(parfait ? records.ligne(numero, t, "min", v => `sans faute en ${duree(v)}`) : records.aBattre(numero, "min", v => `sans faute en ${duree(v)}`, "Trouvez toutes les villes du premier coup pour tenter le record !")); } }
            } else {
              b.disabled = true; b.classList.add("faux");
              if (niv < NIV.length - 1) { niv++; zoomer(); retour.textContent = NIV[niv] < NIV[niv - 1] ? "Raté… on dézoome un peu !" : "Raté… essayez encore !"; }
            }
          });
          return b;
        }));
      }
      suivant.addEventListener("click", () => { m++; manche(); });
      manche();
      const g = [...paragraphes(c.description), info];
      if (c.rappel) g.push(el("p", { class: "c-rappel" }, c.rappel));
      g.push(fin);
      return { gauche: g, droite: zone };
    },

    /* Enquête : un seul suspect ment, c'est le coupable */
    enquete(c, numero) {
      let erreurs = 0, fini = false;
      const retour = el("div", { "aria-live": "polite" });
      const cartes = el("div", { class: "c-enquete" }, (c.suspects || []).map((s, k) => {
        const accuser = el("button", { type: "button", class: "c-bouton en-accuser" }, "Accuser");
        const carte = el("div", { class: "en-carte" }, [
          el("div", { class: "en-tete" }, [el("img", { class: "en-avatar", src: c.avatar, alt: "", style: `filter: hue-rotate(${s.teinte || 0}deg) saturate(1.1)` }),
            el("div", {}, [el("strong", {}, s.nom), el("small", {}, s.role)])]),
          el("p", { class: "en-dit" }, `« ${s.dit} »`), accuser]);
        accuser.addEventListener("click", () => {
          if (fini) return;
          if (k === c.coupable) {
            fini = true; carte.classList.add("coupable"); cartes.querySelectorAll(".en-accuser").forEach(b => b.disabled = true);
            retour.closest(".c-bloc")?.querySelectorAll(".en-regle, .en-preuve").forEach(x => x.remove());   // place pour l'explication
            retour.replaceChildren(bravo(`Démasqué ! C'était ${s.nom}.`), el("p", { class: "c-petit" }, c.explication || ""));
            participer(numero, { type: "enquete", erreurs });
            if (chronoCourant) { const t = tempsJeu(); retour.appendChild(records.ligne(numero, erreurs * 10000 + t, "min", v => `${Math.floor(v / 10000) ? plur(Math.floor(v / 10000), "erreur") : "du premier coup"} en ${duree(v % 10000)}`)); }
          } else {
            erreurs++; carte.classList.add("innocent"); accuser.disabled = true; accuser.textContent = "Innocent";
            retour.replaceChildren(el("p", { class: "c-retour" }, erreurs >= 2 ? `Pas ${s.nom}… Indice : ${c.indice}` : `Ce n'est pas ${s.nom}. Relisez bien les déclarations !`));
          }
        });
        return carte;
      }));
      return { gauche: [...paragraphes(c.description), c.regle ? el("p", { class: "en-regle" }, c.regle) : null, c.preuve ? el("p", { class: "en-preuve" }, c.preuve) : null, retour].filter(Boolean), droite: cartes };
    },

    /* Chargement du traîneau : remplir exactement la soute avec des cadeaux de formes différentes (façon Tetris) */
    /* L'atelier de la Mère Noël (jour du pull moche) : cliquer le plus vite possible pendant c.duree secondes.
       Tous les c.clicsParPull clics, un pull est terminé et rejoint la pile ; on passe au modèle suivant. */
    atelier(c, numero) {
      const D = c.duree || 30, K = c.clicsParPull || 20;
      const modeles = (c.pulls && c.pulls.length) ? c.pulls : [{ couleur: "#c0392b", motif: "🦌" }, { couleur: "#1f7a45", motif: "🎄" }, { couleur: "#2c4f8a", motif: "⛄" }, { couleur: "#8e2b3a", motif: "🎅" }];
      const titres = c.titres || [[0, "Apprentie lutine 🧝"], [4, "Tricoteuse confirmée 🧶"], [7, "Main d'or du Pôle Nord ✨"], [10, "Mère Noël en personne ! 🎅"]];
      const svgPull = (m) => {
        const d = "M30 8 L42 4 Q50 13 58 4 L70 8 L95 29 L85 44 L77 37 L77 86 L23 86 L23 37 L15 44 L5 29 Z";
        return `<svg viewBox="0 0 100 90" aria-hidden="true"><path d="${d}" fill="${m.couleur}" stroke="rgba(0,0,0,.18)" stroke-width="1.2"/>` +
          `<path d="M23 78 H77 V86 H23Z M42 4 Q50 13 58 4" fill="rgba(255,255,255,.18)"/>` +
          `<polyline points="23,30 29,25 35,30 41,25 47,30 53,25 59,30 65,25 71,30 77,25" fill="none" stroke="#fff8e6" stroke-width="2.2" stroke-linejoin="round"/>` +
          `<text x="50" y="62" text-anchor="middle" font-size="26">${m.motif || "❄️"}</text></svg>`;
      };
      const visuel = (m, cls) => m.image ? el("img", { class: cls, src: m.image, alt: "", draggable: "false" }) : el("span", { class: cls, html: svgPull(m) });
      // c.mere : une image, ou { normal, concentre, joie } (même cadrage) : concentrée quand on clique vite, ravie à chaque pull fini
      const M = typeof c.mere === "object" && c.mere ? c.mere : { normal: c.mere || "assets/personnages/mere-noel.png" };
      // « marionnette » : si c.mere.aiguille est fourni, le corps reste immobile et seules les aiguilles (et la pelote) bougent ;
      // visages superposés (concentre, joie), mains par-dessus les aiguilles, gouttes de sueur et étoiles dessinées
      const rig = !!M.aiguille;
      const img = (src, cls, alt) => el("img", { class: cls, src, alt: alt || "", draggable: "false" });
      const visages = rig ? [
        img(M.normal, "mt-mere-v v-base", "La Mère Noël tricote"),
        ...["concentre", "joie"].filter(k => M[k]).map(k => img(M[k], "mt-mere-v mt-visage v-" + k)),
        el("span", { class: "mt-aig mt-aig-d", style: `background-image:url(${M.aiguille})` }),
        el("span", { class: "mt-aig mt-aig-g", style: `background-image:url(${M.aiguille})` }),
        M.mains && img(M.mains, "mt-mere-v v-mains"),
        M.pelote && el("span", { class: "mt-fil", html: `<svg viewBox="0 0 901 1254" preserveAspectRatio="none"><path d="M548 812 Q 600 905 678 962"/></svg>` }),
        M.pelote && img(M.pelote, "mt-pelote-img"),
        el("span", { class: "mt-gouttes", html: `<svg viewBox="0 0 40 60"><path class="g1" d="M10 4 C14 12 18 17 18 22 a8 8 0 0 1 -16 0 C2 17 6 12 10 4Z"/><path class="g2" d="M30 18 C33 24 36 28 36 32 a6 6 0 0 1 -12 0 C24 28 27 24 30 18Z"/></svg>` }),
        el("span", { class: "mt-etoiles", html: `<svg viewBox="0 0 100 50">${[[8, 30, 6], [20, 8, 4.5], [82, 12, 5.5], [93, 34, 4]].map(([x, y, r], k) => `<path class="e${k}" style="transform-origin:${x}px ${y}px" d="M${x} ${y - r * 2}Q${x + r * .3} ${y - r * .3} ${x + r * 2} ${y}Q${x + r * .3} ${y + r * .3} ${x} ${y + r * 2}Q${x - r * .3} ${y + r * .3} ${x - r * 2} ${y}Q${x - r * .3} ${y - r * .3} ${x} ${y - r * 2}Z"/>`).join("")}</svg>` })
      ] : ["normal", "concentre", "joie"].filter(k => M[k]).map(k => img(M[k], "mt-mere-v v-" + k, k === "normal" ? "La Mère Noël tricote" : ""));
      const mere = el("div", { class: "mt-mere" }, visages);
      const pelote = el("span", { class: "mt-pelote", "aria-hidden": "true" }, "🧶");
      const scene = el("div", { class: "mt-scene" + (typeof c.mere === "object" && c.mere ? " illustree" : "") + (rig ? " rig" : "") }, [mere, pelote]);
      let derniersClics = [], finJoie = 0;
      const humeur = () => {
        const t = performance.now(); derniersClics = derniersClics.filter(x => t - x < 1000);
        if (rig) {   // concentrée dès qu'elle tricote, les gouttes arrivent ensuite, ravie à la fin
          scene.dataset.humeur = phase === "fini" ? "joie" : phase === "jeu" ? "concentre" : "normal";
          scene.toggleAttribute("data-gouttes", phase === "jeu" && (t - debut > (c.gouttesApres || 6) * 1000 || derniersClics.length >= (c.rythmeConcentre || 6)));
          return;
        }
        const etat = phase !== "jeu" ? "normal" : t < finJoie && M.joie ? "joie" : derniersClics.length >= (c.rythmeConcentre || 6) && M.concentre ? "concentre" : "normal";
        scene.dataset.humeur = etat;
      };
      const cadrePull = el("div", { class: "mt-pull" });
      const barre = el("span", { class: "mt-barre-in" }), progression = el("div", { class: "mt-barre", "aria-hidden": "true" }, barre);
      const temps = el("span", { class: "mt-temps" }), tempsBarre = el("span", { class: "mt-chrono-b" });
      const chrono = el("div", { class: "mt-chrono", role: "timer" }, [el("span", { "aria-hidden": "true" }, "⏱"), temps, el("span", { class: "mt-chrono-p" }, tempsBarre)]);
      const compteur = el("p", { class: "mt-compteur", "aria-live": "polite" });
      const pile = el("div", { class: "mt-pile", "aria-hidden": "true" });
      const ecran = el("div", { class: "mt-ecran", hidden: true });
      const zone = el("div", { class: "c-atelier", tabindex: "0", role: "button", "aria-label": "Tricoter : cliquez ou appuyez sur Espace le plus vite possible", "data-depart": "" },
        [scene, el("div", { class: "mt-cote" }, [chrono, cadrePull, progression, compteur]), pile, ecran]);
      const fin = el("div", { "aria-live": "polite" });
      let phase = "attente", clics = 0, pulls = 0, debut = 0, minuterie = null, tic = false, participe = false;
      const record = () => Number(memo.lire("atelier-record", 0)) || 0;
      function pullEnCours() {
        const m = modeles[pulls % modeles.length];
        cadrePull.replaceChildren(visuel(m, "mt-pull-fond"), visuel(m, "mt-pull-fait"));
        majPull();
      }
      function majPull() {
        const r = (clics % K) / K;
        const fait = cadrePull.querySelector(".mt-pull-fait"); if (fait) fait.style.clipPath = `inset(${(100 - r * 100).toFixed(1)}% 0 0 0)`;
        barre.style.width = (r * 100) + "%";
        compteur.textContent = `🧶 ${pulls} pull${pulls > 1 ? "s" : ""} tricoté${pulls > 1 ? "s" : ""}`;
      }
      function afficherTemps(reste) {
        temps.textContent = `0:${String(Math.ceil(Math.max(0, reste))).padStart(2, "0")}`;
        tempsBarre.style.width = (100 * Math.max(0, reste) / D) + "%";
        chrono.classList.toggle("urgent", reste <= 5 && reste > 0);
      }
      function tricoter() {
        if (phase !== "jeu") return;
        clics++; tic = !tic; derniersClics.push(performance.now());
        mere.classList.toggle("tic", tic); mere.classList.toggle("tac", !tic);
        pelote.style.transform = `rotate(${clics * 24}deg)`;
        if (clics % K === 0) {
          const m = modeles[pulls % modeles.length]; pulls++;
          const mini = visuel(m, "mt-mini"); pile.appendChild(mini);
          if (pile.children.length > 14) pile.firstElementChild.remove();
          cadrePull.classList.remove("pop"); void cadrePull.offsetWidth; cadrePull.classList.add("pop");
          finJoie = performance.now() + (c.dureeJoie || 650);
          pullEnCours();
        } else majPull();
        humeur();
      }
      function terminer() {
        clearInterval(minuterie); minuterie = null; phase = "fini"; afficherTemps(0); finJoie = 0; scene.dataset.humeur = M.joie ? "joie" : "normal"; scene.removeAttribute("data-gouttes");
        mere.classList.remove("tic", "tac");
        const meilleur = Math.max(record(), pulls); memo.ecrire("atelier-record", meilleur);
        const titre = titres.reduce((t, [min, nom]) => pulls >= min ? nom : t, titres[0][1]);
        const rejouer = el("button", { type: "button", class: "c-bouton" }, "↻ Rejouer");
        rejouer.addEventListener("click", (e) => { e.stopPropagation(); lancer(); });
        ecran.replaceChildren(el("div", { class: "mt-resultat" }, [
          el("p", { class: "mt-score" }, [el("strong", {}, String(pulls)), ` pull${pulls > 1 ? "s" : ""} en ${D} secondes`]),
          el("p", { class: "mt-titre" }, titre),
          pulls > 0 ? records.ligne(numero, pulls, "max", n => `${n} pull${n > 1 ? "s" : ""}`) : el("p", { class: "mt-record" }, `Votre record : ${meilleur} pulls`),
          rejouer]));
        ecran.classList.add("res"); ecran.hidden = false; rejouer.focus();   // la Mère Noël reste visible, ravie
        fin.replaceChildren(bravo(c.bravo || "Bravo ! La Mère Noël vous remercie."));
        if (!participe) { participe = true; participer(numero, { type: "atelier", pulls }); }
      }
      function lancer() {
        clearInterval(minuterie); clics = 0; pulls = 0; derniersClics = []; finJoie = 0; scene.dataset.humeur = "normal"; scene.removeAttribute("data-gouttes"); ecran.classList.remove("res"); pile.replaceChildren(); ecran.hidden = true; fin.replaceChildren();
        pullEnCours(); afficherTemps(D);
        // petit compte à rebours avant de tricoter
        phase = "decompte"; let n = 3;
        const decompte = el("div", { class: "mt-decompte" }, String(n)); ecran.replaceChildren(decompte); ecran.hidden = false;
        const t = setInterval(() => {
          if (!zone.isConnected) return clearInterval(t);
          n--; if (n > 0) { decompte.textContent = String(n); return; }
          clearInterval(t); ecran.hidden = true; phase = "jeu"; debut = performance.now(); zone.focus({ preventScroll: true });
          minuterie = setInterval(() => {
            if (!zone.isConnected) { clearInterval(minuterie); return; }
            const reste = D - (performance.now() - debut) / 1000; afficherTemps(reste); humeur();
            if (reste <= 0) terminer();
          }, 100);
        }, 650);
      }
      zone.addEventListener("pointerdown", (e) => { if (phase === "jeu") { e.preventDefault(); tricoter(); } else if (phase === "attente" && !c.depart) lancer(); });
      const clavier = (e) => {
        if (!zone.isConnected) { document.removeEventListener("keydown", clavier); return; }
        if ((e.code === "Space" || e.key === " ") && phase === "jeu") { e.preventDefault(); if (!e.repeat) tricoter(); }
      };
      document.addEventListener("keydown", clavier);
      zone.addEventListener("depart", lancer);
      pullEnCours(); afficherTemps(D);
      const g = [...paragraphes(c.description), fin];
      return { gauche: g, droite: zone };
    },

    traineau(c, numero) {
      const R = c.lignes || 4, C = c.colonnes || 6;
      const norm = (cs) => { const mr = Math.min(...cs.map(p => p[0])), mc = Math.min(...cs.map(p => p[1])); return cs.map(([r, q]) => [r - mr, q - mc]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); };
      const pivoter = (cs) => norm(cs.map(([r, q]) => [q, -r]));
      const pieces = (c.pieces || []).map((p, i) => ({ ...p, i, forme: norm(p.forme), pose: null }));
      const grille = Array(R * C).fill(null);
      let choisie = null, fini = false, survol = null, perdu = false;
      const plateau = el("div", { class: "tr-soute", style: `--c:${C};--r:${R}`, role: "grid", "aria-label": "Soute du traîneau" });
      const cases = [];
      for (let k = 0; k < R * C; k++) {
        const b = el("button", { type: "button", class: "tr-case", "aria-label": `Case ligne ${Math.floor(k / C) + 1}, colonne ${k % C + 1}` });
        b.addEventListener("mouseenter", () => { survol = k; apercu(); });
        b.addEventListener("mouseleave", () => { survol = null; apercu(); });
        b.addEventListener("click", () => cliquerCase(k));
        cases.push(b); plateau.appendChild(b);
      }
      const reserve = el("div", { class: "tr-reserve" });
      const pivot = el("button", { type: "button", class: "c-bouton secondaire tr-pivot" }, "↻ Pivoter");
      const info = el("p", { class: "c-compteur", "aria-live": "polite" });
      const fin = el("div", { "aria-live": "polite" });
      // la case visée reçoit la première case du cadeau (en haut à gauche de sa forme), jamais une case vide de la boîte
      const cellulesA = (p, k) => { const [ar, ac] = [Math.floor(k / C), k % C], [r0, q0] = p.forme[0]; return p.forme.map(([r, q]) => [ar + r - r0, ac + q - q0]); };
      const dansSoute = (cs) => cs.every(([r, q]) => r >= 0 && r < R && q >= 0 && q < C && grille[r * C + q] === null);
      const possible = (cs, p) => dansSoute(cs) && (!p || !p.fragile || cs.every(([r]) => r === 0));   // fragile : tout en haut
      function apercu() {
        cases.forEach(b => b.classList.remove("ok", "ko"));
        if (choisie === null || survol === null || fini) return;
        const cs = cellulesA(pieces[choisie], survol), ok = possible(cs, pieces[choisie]);
        cs.forEach(([r, q]) => { if (r >= 0 && r < R && q >= 0 && q < C) cases[r * C + q].classList.add(ok ? "ok" : "ko"); });
      }
      function dessiner() {
        cases.forEach((b, k) => {
          const id = grille[k]; b.className = "tr-case" + (id !== null ? " pleine" : "");
          b.style.setProperty("--coul", id !== null ? pieces[id].couleur : "transparent");
          b.classList.toggle("fragile", id !== null && !!pieces[id].fragile);
          // rubans : on dessine les bords des cadeaux
          if (id !== null) { const r = Math.floor(k / C), q = k % C, m = (rr, qq) => rr >= 0 && rr < R && qq >= 0 && qq < C && grille[rr * C + qq] === id;
            b.classList.toggle("bh", !m(r - 1, q)); b.classList.toggle("bb", !m(r + 1, q)); b.classList.toggle("bg", !m(r, q - 1)); b.classList.toggle("bd", !m(r, q + 1)); }
        });
        reserve.replaceChildren(...pieces.filter(p => !p.pose).map(p => {
          const h = Math.max(...p.forme.map(x => x[0])) + 1, w = Math.max(...p.forme.map(x => x[1])) + 1;
          const mini = el("button", { type: "button", class: "tr-piece" + (choisie === p.i ? " choisie" : "") + (p.fragile ? " fragile" : ""), style: `--w:${w};--h:${h};--coul:${p.couleur}`, "aria-label": p.nom, title: p.nom });
          p.forme.forEach(([r, q]) => mini.appendChild(el("span", { style: `grid-row:${r + 1};grid-column:${q + 1}` })));
          mini.addEventListener("click", () => { if (fini) return; if (choisie === p.i) { p.forme = pivoter(p.forme); } choisie = p.i; dessiner(); apercu(); });
          return mini;
        }));
        const restant = pieces.filter(p => !p.pose).length;
        info.textContent = fini ? "" : restant ? `${restant} cadeau${restant > 1 ? "x" : ""} à charger · ${choisie !== null ? "cliquez dans la soute pour le poser (recliquez sur le cadeau pour le pivoter)" : "choisissez un cadeau ci-dessous"}` : "";
        pivot.disabled = choisie === null || fini;
        recommencer.disabled = fini;
        reserve.classList.toggle("bloquee", fini);
      }
      function cliquerCase(k) {
        if (!lance && !c.depart) lancer();
        if (fini) return;
        if (grille[k] !== null) {   // retirer un cadeau déjà posé
          const id = grille[k]; pieces[id].pose = null; grille.forEach((v, j) => { if (v === id) grille[j] = null; });
          choisie = id; dessiner(); apercu(); return;
        }
        if (choisie === null) return;
        const p = pieces[choisie], cs = cellulesA(p, k);
        if (!possible(cs, p)) {
          plateau.classList.remove("refus"); void plateau.offsetWidth; plateau.classList.add("refus");
          if (p.fragile && dansSoute(cs)) info.textContent = "🔔 Fragile ! La boule à neige doit voyager tout en haut de la soute.";
          return;
        }
        cs.forEach(([r, q]) => { grille[r * C + q] = p.i; }); p.pose = cs; choisie = null;
        if (grille.every(v => v !== null)) {
          fini = true; choisie = null; arreter(); chrono.classList.add("gagne"); plateau.classList.add("charge");
          fin.replaceChildren(bravo(c.bravo || "Traîneau chargé, prêt au décollage !")); participer(numero, { type: "traineau" });
          if (chronoCourant) { const t = tempsJeu(); fin.appendChild(records.ligne(numero, t, "min", v => `chargé en ${duree(v)}`)); }
        }
        dessiner(); apercu();
      }
      pivot.addEventListener("click", () => { if (choisie === null) return; pieces[choisie].forme = pivoter(pieces[choisie].forme); dessiner(); apercu(); });
      plateau.addEventListener("keydown", (e) => { if (e.key === "r" || e.key === "R") { pivot.click(); e.preventDefault(); } });
      const recommencer = el("button", { type: "button", class: "c-bouton secondaire" }, "Tout décharger");
      const vider = () => { pieces.forEach(p => { p.pose = null; }); grille.fill(null); choisie = null; };
      recommencer.addEventListener("click", () => { if (fini) return; vider(); dessiner(); });
      // ---- compte à rebours (c.chrono secondes) : démarre à « C'est parti ! » (ou au premier clic s'il n'y a pas d'écran de départ)
      const duree = c.chrono || 0;
      const chrono = el("div", { class: "tr-chrono", role: "timer", "aria-live": "off" });
      const chronoTxt = el("span", { class: "tr-chrono-t" }), chronoBarre = el("span", { class: "tr-chrono-b" });
      chrono.append(el("span", { class: "tr-chrono-i", "aria-hidden": "true" }, "⏱"), chronoTxt, el("span", { class: "tr-chrono-p" }, chronoBarre));
      let reste = duree, minuterie = null, lance = false;
      const afficher = () => { chronoTxt.textContent = `0:${String(Math.max(0, reste)).padStart(2, "0")}`; chronoBarre.style.width = (100 * Math.max(0, reste) / duree) + "%"; chrono.classList.toggle("urgent", reste <= 10 && reste > 0); };
      const arreter = () => { clearInterval(minuterie); minuterie = null; };
      const lancer = () => {
        if (!duree || lance || fini) return; lance = true; reste = duree; afficher();
        minuterie = setInterval(() => {
          if (!racine.isConnected) return arreter();   // carte fermée
          reste--; afficher();
          if (reste <= 0) { arreter(); tempsEcoule(); }
        }, 1000);
      };
      function tempsEcoule() {
        if (fini) return;
        fini = true; perdu = true; choisie = null; chrono.classList.add("fini"); plateau.classList.add("perdu");
        const encore = el("button", { type: "button", class: "c-bouton" }, "↻ Réessayer");
        encore.addEventListener("click", () => { fini = false; perdu = false; lance = false; chrono.classList.remove("fini"); plateau.classList.remove("perdu"); fin.replaceChildren(); vider(); dessiner(); lancer(); });
        fin.replaceChildren(el("div", { class: "c-retour non tr-temps" }, [el("span", {}, "⏰ Temps écoulé ! Le traîneau n'est pas complet."), encore]));
        document.dispatchEvent(new CustomEvent("avent:essai", { detail: { numero } }));
        dessiner(); apercu();
      }
      if (duree) afficher();
      dessiner();
      const g = [...paragraphes(c.description), info];
      if (c.rappel) g.push(el("p", { class: "c-rappel" }, c.rappel));
      g.push(fin);
      const racine = el("div", { class: "c-traineau" + (duree ? " avec-chrono" : ""), "data-depart": "" }, [
        el("div", { class: "tr-cadre traineau-v2" }, [el("div", { class: "tr-deco", "aria-hidden": "true", html: `<svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><linearGradient id="tr-laque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8402b"/><stop offset=".55" stop-color="#a42d1d"/><stop offset="1" stop-color="#7a2015"/></linearGradient>
            <linearGradient id="tr-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8e"/><stop offset=".5" stop-color="#d9a640"/><stop offset="1" stop-color="#b9842a"/></linearGradient></defs>
          <path class="tr-dossier" d="M3 86 L3 4 C3 -6 10 -10 15 -6 C19 -3 18 3 14 3 C11 3 10 0 12 -1" />
          <path class="tr-corps" d="M3 86 L3 6 C3 2 6 1 9 1 L91 1 C95 1 97 4 97 8 L97 40 C97 62 93 78 86 86 Z" />
          <path class="tr-filet" d="M7 81 L7 7 C7 5.5 8 5 9.5 5 L90 5 C92 5 93 6 93 8 L93 40 C93 58 90 71 84 81 Z" />
          <path class="tr-volute" d="M3 4 C3 -6 10 -10 15 -6 C19 -3 18 3 14 3 C11 3 10 0 12 -1" />
          <g class="tr-patins"><path d="M14 86 L14 93 M48 86 L48 93 M80 86 L80 93" /><path d="M2 94 L84 94 C94 94 99 89 98 82 C97 77 92 76 90 80 C89 83 92 85 94 83" /></g>
        </svg>` }), plateau]),
        el("div", { class: "tr-cote" }, [duree ? chrono : null, reserve, el("div", { class: "tr-outils" }, [pivot, recommencer])].filter(Boolean))]);
      racine.addEventListener("depart", lancer);
      return { gauche: g, droite: racine };
    },

    lien(c) {
      return { gauche: [...paragraphes(c.description), c.lien ? el("a", { class: "c-bouton", href: c.lien, target: "_blank", rel: "noopener" }, c.libelleLien || "Ouvrir") : note("Lien à renseigner dans config.js.")], droite: null };
    }
  };

  /* ---------- Rendu complet ---------- */
  window.AventContenus = {
    rendre(cas) {
      const cfg = window.AVENT_CONFIG, c = cas.contenu || {};
      const AVEC_CHRONO = { memory: 1, quiz: 1, zoom: 1, frise: 1, coffre: 1, taquin: 1, relier: 1, enquete: 1, cherche: 1, traineau: 0 };   // 0 = chrono caché (le jeu a déjà le sien)
      const jourSemaine = (() => { const [y, m, d] = String(cas.date || "").split("-").map(Number); const j = new Date(y, (m || 1) - 1, d || 1).getDay(); return j !== 0 && j !== 6; })();
      chronoCourant = (c.type in AVEC_CHRONO) && jourSemaine && !(c.type === "quiz" && (c.questions || []).length < 2) ? creerChrono(!!AVEC_CHRONO[c.type]) : null;
      const chrono = chronoCourant;
      const R = (RENDUS[c.type] || RENDUS.texte)(c, cas.numero);
      if (chrono && R.droite) R.gauche = [chrono.el, ...R.gauche];
      // Une seule colonne : en-tête (consigne, gérée par moteur.js) → le jeu en grand → barre « Grand jeu de Noël » en bas.
      if (!R.droite) {
        // cases sans jeu (le saviez-vous en texte) : le contenu prend toute la place
        const bloc = el("div", { class: "c-bloc un type-" + (c.type || "texte") + ((c.description || "").length > 380 ? " long" : "") });
        const corps = el("div", { class: "c-gauche" }); R.gauche.forEach(n => n && corps.appendChild(n));
        bloc.appendChild(corps);
        if (c.participation || (cfg.tirage && cfg.tirage.toutesLesCases)) bloc.appendChild(blocTirage(cas, cfg));
        return bloc;
      }
      const extra = el("div", { class: "c-extra" }), sousJeu = el("div", { class: "c-sous-jeu" });
      const nbDesc = paragraphes(c.description).length;
      let vus = 0;
      R.gauche.forEach(n => {
        if (!n) return;
        // la description est déjà dans l'en-tête
        if (n.tagName === "P" && !n.className && vus < nbDesc) { vus++; return; }
        const versBas = n.matches && !n.matches(".c-garder") && (n.matches(".c-compteur, .c-retour, .q-points, .c-actions, [aria-live], a[download]") || n.matches(".c-bouton"));
        (versBas ? sousJeu : extra).appendChild(n);
      });
      if (c.reponseVeille) extra.prepend(el("div", { class: "c-veille" }, [el("strong", {}, "La réponse d'hier"), el("span", {}, c.reponseVeille)]));
      const panneau = el("div", { class: "c-panneau" + ([...extra.childNodes].some(n => n.textContent.trim() || n.querySelector?.("img")) ? " avec-extra" : "") }, [extra, el("div", { class: "c-droite-in" }, R.droite)]);
      const bloc = el("div", { class: "c-bloc deux type-" + (c.type || "texte") }, el("div", { class: "c-droite" }, [panneau, sousJeu]));
      if (chrono) { const go = () => chrono.demarrer(); panneau.addEventListener("pointerdown", go, true); panneau.addEventListener("keydown", go, true); }
      // écran de départ (jeux plus longs) : la règle seule, puis « C'est parti ! » dévoile le jeu
      if (c.depart && c.type !== "quiz") {
        const go = el("button", { type: "button", class: "c-bouton q-go" }, c.depart.bouton || "C'est parti !");
        const ecran = el("div", { class: "c-depart" }, el("div", { class: "q-depart" }, [
          c.depart.emoji ? el("div", { class: "q-depart-emoji", "aria-hidden": "true" }, c.depart.emoji) : null,
          el("p", { class: "q-depart-titre" }, c.depart.titre || ""),
          c.depart.texte ? el("p", { class: "q-depart-texte" }, c.depart.texte) : null, go].filter(Boolean)));
        bloc.classList.add("avant-depart"); panneau.appendChild(ecran);
        go.addEventListener("click", () => { ecran.classList.add("part"); bloc.classList.remove("avant-depart"); setTimeout(() => ecran.remove(), 350); panneau.querySelectorAll("[data-depart]").forEach(n => n.dispatchEvent(new Event("depart"))); panneau.querySelector(".c-droite-in button, .c-droite-in [tabindex]")?.focus(); });
      }
      if (c.participation || (cfg.tirage && cfg.tirage.toutesLesCases)) bloc.appendChild(blocTirage(cas, cfg));   // déplacé dans le pied de carte
      if ([c.titre, c.description, c.citation, c.reponse, c.reponseVeille].concat(c.modeles || []).some(aCompleter)) sousJeu.appendChild(note("Passages entre crochets à compléter dans config.js."));
      return bloc;
    },
    /** Texte de l'en-tête : la phrase d'ambiance (si le contenu est un jeu) et la consigne. */
    entete(cas) {
      const c = cas.contenu || {}, sansJeu = c.type === "texte" || c.type === "lien";
      return { ambiance: sansJeu ? "" : (c.description || "").replace(/\s*\n+\s*/g, " "), consigne: c.consigne || "" };
    },
    /** Pastille de type affichée dans l'en-tête de la carte. */
    pastille(c) {
      const t = (c.contenu || {}).type;
      if (c.contenu && c.contenu.pastille) return c.contenu.pastille;
      if (t === "final") return ["⭐", "Grand final", "p-final"];
      if (t === "recette") return ["🍪", "Recette", "p-recette"];
      if (t === "texte" || t === "regions") return ["💡", "Le saviez-vous ?", "p-savoir"];
      if (t === "citation") return ["✍️", "Pensée du jour", "p-savoir"];
      if (t === "excuses" || t === "carte") return ["💌", "À partager", "p-partage"];
      if (t === "voeux") return ["⭐", "Vœux 2027", "p-final"];
      if (t === "lien") return ["🎵", "À écouter", "p-partage"];
      return ["🎮", "Jeu", "p-jeu"];
    }
  };
})();
