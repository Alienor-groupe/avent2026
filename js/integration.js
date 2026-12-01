/* =====================================================================
   INTERFACE D'INTÉGRATION AGORA
   ---------------------------------------------------------------------
   Le calendrier ne parle JAMAIS directement à AGORA : il passe par
   l'objet window.AgoraAvent défini ici.

   Cette version est une implémentation de DÉMONSTRATION :
   - date = horloge du poste (contournable !)
   - cases ouvertes et participations = stockage local du navigateur

   En production, remplacez ces méthodes (voir docs/INTEGRATION.md) par
   des appels à votre back-end (liste SharePoint, Power Automate,
   API interne…) qui contrôle la date et enregistre les participations.
   Pour cela, définissez window.AgoraAventAdapter AVANT ce script :
   ses méthodes remplacent celles ci-dessous.
   ===================================================================== */
(function () {
  "use strict";
  const cfg = window.AVENT_CONFIG;
  const CLE = cfg.cleStockage;

  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || "{}"); } catch (e) { return {}; } };
  const ecrire = (o) => { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* stockage indisponible : on continue sans mémoriser */ } };

  const parDefaut = {
    /** Utilisateur connecté : { id, nom, email, entite } ou null. */
    async utilisateur() { return null; },

    /** Date de référence. PRODUCTION : renvoyer la date du serveur. */
    async maintenant() { return new Date(); },

    /** Numéros des cases déjà ouvertes par l'utilisateur. */
    async casesOuvertes() { return lire().ouvertes || []; },

    /** Enregistre l'ouverture d'une case. */
    async marquerOuverte(numero) {
      const d = lire(); d.ouvertes = Array.from(new Set([...(d.ouvertes || []), numero])); ecrire(d);
    },

    /** Autorisation d'ouverture. PRODUCTION : contrôle côté serveur
        (date serveur >= date de la case). Renvoie true/false. */
    async peutOuvrir(numero, dateCase, dateReference) { return dateReference >= dateCase; },

    /** Participation à un concours / quiz / formulaire.
        PRODUCTION : POST vers le serveur, unicité par utilisateur.
        Renvoie { ok: boolean, message: string } */
    async participer(numero, donnees) {
      const d = lire(); d.participations = d.participations || {};
      if (d.participations[numero]) return { ok: false, message: "Vous avez déjà participé pour cette case." };
      d.participations[numero] = { donnees, le: new Date().toISOString() }; ecrire(d);
      return { ok: true, message: "Participation enregistrée (démonstration : stockée uniquement sur ce poste)." };
    },

    /** Mesure d'audience, anonyme (aucun e-mail) : une « visite » par navigateur et par jour,
        une « ouverture » par case et par navigateur. Envoyée au même script Google que les
        participations, qui la range dans l'onglet « Visites ». Désactivable : mesureAudience: false. */
    suivi(evenement, donnees) {
      if (!cfg.envoiDirect || cfg.mesureAudience === false) return;
      if (evenement !== "visite" && evenement !== "ouverture") return;
      if (location.protocol === "file:" || modeTest()) return;   // pas de comptage pendant les tests
      const url = cfg.envoiDirect + (cfg.envoiDirect.includes("?") ? "&" : "?") +
        new URLSearchParams({ type: evenement, case: String((donnees && donnees.numero) || ""), date: new Date().toISOString() });
      try { fetch(url, { method: "POST", mode: "no-cors", keepalive: true }).catch(() => {}); } catch (e) { /* hors ligne : tant pis */ }
    },

    /** Réinitialisation (mode démo uniquement). */
    async reinitialiser() { ecrire({}); }
  };

  // mode admin / démo / date simulée : on ne compte rien
  function modeTest() {
    const q = new URLSearchParams(location.search);
    let admin = false; try { admin = sessionStorage.getItem("avent-admin") === "1"; } catch (e) { }
    return admin || document.documentElement.classList.contains("admin") || (cfg.demo && (cfg.demo.admin || cfg.demo.actifParDefaut)) ||
      q.has("demo") || q.has("admin") || q.has("jour") || /^#(demo|admin)$/.test(location.hash);
  }

  window.AgoraAvent = Object.assign({}, parDefaut, window.AgoraAventAdapter || {});

  // une visite par navigateur et par jour (envoyée après le chargement, quand le mode admin est connu)
  setTimeout(() => {
    const jour = new Date().toLocaleDateString("fr-CA");   // AAAA-MM-JJ
    try {
      if (localStorage.getItem("avent-visite") === jour) return;
      if (!modeTest()) localStorage.setItem("avent-visite", jour);
    } catch (e) { return; }
    window.AgoraAvent.suivi("visite", {});
  }, 1500);
})();
