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

    /** Mesure d'audience (facultatif). */
    suivi(evenement, donnees) { /* ex. : envoyer à votre outil de statistiques */ },

    /** Réinitialisation (mode démo uniquement). */
    async reinitialiser() { ecrire({}); }
  };

  window.AgoraAvent = Object.assign({}, parDefaut, window.AgoraAventAdapter || {});
})();
