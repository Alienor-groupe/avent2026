/* =====================================================================
   MOTEUR DU VILLAGE
   - construction de la scène (décor, cases, sprites)
   - horloge d'animation unique (requestAnimationFrame) : chaque animation
     calcule sa position à partir du temps écoulé → aucune remise à zéro
     visible, aucune synchronisation artificielle
   - états des cases, évolution du village, fenêtre de contenu, démo
   ===================================================================== */
(function () {
  "use strict";
  const CFG = window.AVENT_CONFIG;
  const API = window.AgoraAvent;
  const LW = CFG.decor.largeur, LH = CFG.decor.hauteur;
  const $ = (s, r = document) => r.querySelector(s);
  const pctX = (v) => (v / LW * 100) + "%";
  const pctY = (v) => (v / LH * 100) + "%";
  const hasard = (a, b) => a + Math.random() * (b - a);
  const reduit = matchMedia("(prefers-reduced-motion: reduce)");
  const params = new URLSearchParams(location.search);

  /* ---------------- État ---------------- */
  const etat = {
    ouvertes: new Set(),
    maintenant: new Date(),
    demo: CFG.demo.actifParDefaut || params.has("demo") || location.hash === "#demo",
    demoDate: null,        // date simulée en démo
    demoToutOuvrir: false,
    pause: reduit.matches,
    caseActive: null
  };
  const CASES = [...CFG.cases].sort((a, b) => a.numero - b.numero);
  const dateCase = (c) => { const [y, m, d] = c.date.split("-").map(Number); return new Date(y, m - 1, d); };
  // ?demo&jour=2026-12-26 : simule une date (pour vérifier les bandeaux après le 24)
  const jourForce = params.get("jour") ? new Date(params.get("jour") + "T12:00:00") : null;
  const reference = () => etat.demo && jourForce && !isNaN(jourForce) ? jourForce : etat.demo && etat.demoDate ? etat.demoDate : etat.maintenant;
  const disponible = (c) => (etat.demo && etat.demoToutOuvrir) || reference() >= dateCase(c);
  const formatDate = (c) => dateCase(c).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  /* ---------------- Construction de la scène ---------------- */
  const vue = $("#vue"), monde = $("#monde"), scene = $("#scene");
  scene.style.aspectRatio = `${LW} / ${LH}`;   // proportions réelles de l'illustration
  const couches = {};
  ["decor", "lumieres", "sprites", "cases", "effets"].forEach(n => { couches[n] = $(`.couche-${n}`, scene); });
  // le bandeau du jour (« Joyeuses fêtes »…) se place au-dessus du calendrier, entre Agora et le village
  const BANDEAU = $("#message-final");
  if (BANDEAU) { BANDEAU.classList.add("hors-scene"); $(".entete").insertBefore(BANDEAU, $(".barre")); }
  const PL = CFG.decor.plans;
  $("#fond").src = PL ? PL.village : CFG.decor.fond;
  if (PL) { $("#plan-ciel").src = PL.ciel; $("#plan-avant").src = PL.avant; }
  else { $("#z-ciel").remove(); $("#z-avant").remove(); }

  function placer(e, x, y, l, h) {
    e.style.left = pctX(x); e.style.top = pctY(y);
    if (l !== undefined) e.style.width = pctX(l);
    if (h !== undefined) e.style.height = pctY(h);
    return e;
  }
  function div(classe, parent) { const d = document.createElement("div"); d.className = classe; (parent || scene).appendChild(d); return d; }
  /** Fragment du décor (pour les battants des portes/fenêtres). */
  function fragmentDecor(e, x, y, l, h) {
    e.style.backgroundImage = `url(${CFG.decor.fond})`;
    e.style.backgroundSize = `${LW / l * 100}% ${LH / h * 100}%`;
    e.style.backgroundPosition = `${x / (LW - l) * 100}% ${y / (LH - h) * 100}%`;
  }

  /* --- Position des médaillons : coin haut-droit de l'ouverture, puis écartement automatique
         des médaillons trop proches (aucun chevauchement) --- */
  const MED = new Map();
  (function () {
    const D = 38;                                   // distance minimale entre centres (px de l'illustration)
    // position du numéro : en haut à droite de l'ouverture, ou position imposée (ouverture.plaque = [x, y])
    const pos = (c) => c.ouverture.plaque || [c.ouverture.x + c.ouverture.l, c.ouverture.y - 4];
    const pts = CASES.map(c => { const [x, y] = pos(c); return { c, x, y, x0: x, y0: y, fixe: !!c.ouverture.plaque }; });
    for (let it = 0; it < 120; it++) {
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < D) { const k = (D - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
      }
      pts.forEach(p => { if (p.fixe) { p.x = p.x0; p.y = p.y0; return; } p.x += (p.x0 - p.x) * 0.02; p.y += (p.y0 - p.y) * 0.02; });   // rappel vers la position idéale
    }
    pts.forEach(p => MED.set(p.c.numero, [p.x, p.y]));
  })();

  /* --- Les cases : portes et fenêtres réelles du décor --- */
  const ENTREES = ["monte", "pop", "cote", "coucou", "lent"];
  const EFFETS = ["paillettes", "poudreuse", "etincelles", "onde"];
  const SVG_JAMBES = `<defs>
        <linearGradient id="cj-rouge" x1="0" x2="1"><stop offset="0" stop-color="#9e1f1f"/><stop offset=".45" stop-color="#d23a32"/><stop offset="1" stop-color="#8a1a1a"/></linearGradient>
        <linearGradient id="cj-botte" x1="0" x2="1"><stop offset="0" stop-color="#2a2222"/><stop offset=".45" stop-color="#5a4a48"/><stop offset="1" stop-color="#201a1a"/></linearGradient>
      </defs>
      <g class="jambe j-g">
        <path d="M14 92 L17 44 L30 44 L29 92 Z" fill="url(#cj-rouge)"/>
        <rect x="14" y="38" width="18" height="9" rx="4.5" fill="#fbf7ef" stroke="#e3dccd" stroke-width=".8"/>
        <path d="M16 39 L16 20 Q16 15 11 14 L4 13 Q1 12.5 1.5 9 L2 6 L30 6 L30 39 Z" fill="url(#cj-botte)"/>
        <rect x="1" y="3" width="30" height="4.5" rx="2" fill="#5a3b26"/>
        <rect x="19" y="24" width="8" height="6" rx="1" fill="none" stroke="#e8c36a" stroke-width="1.6"/>
      </g>
      <g class="jambe j-d">
        <path d="M31 92 L30 44 L43 44 L46 92 Z" fill="url(#cj-rouge)"/>
        <rect x="28" y="38" width="18" height="9" rx="4.5" fill="#fbf7ef" stroke="#e3dccd" stroke-width=".8"/>
        <path d="M44 39 L44 20 Q44 15 49 14 L56 13 Q59 12.5 58.5 9 L58 6 L30 6 L30 39 Z" fill="url(#cj-botte)"/>
        <rect x="29" y="3" width="30" height="4.5" rx="2" fill="#5a3b26"/>
        <rect x="33" y="24" width="8" height="6" rx="1" fill="none" stroke="#e8c36a" stroke-width="1.6"/>
      </g>`;
  const BOUTONS = new Map();
  CASES.forEach(c => {
    const o = c.ouverture;
    const b = document.createElement("button");
    b.type = "button";
    b.className = `case case-${o.type} charniere-${o.charniere || "gauche"}`;
    placer(b, o.x, o.y, o.l, o.h);
    b.innerHTML = `<span class="etiquette-jour" aria-hidden="true">Aujourd'hui</span><span class="interieur"></span>` +
      (c.personnage ? `<span class="perso${c.personnage2 ? (c.anim === "allume" ? " allume" : " double") : ""}"><img class="p1" src="${c.personnage}" alt="" decoding="async">${c.personnage2 ? `<img class="p2" src="${c.personnage2}" alt="" decoding="async">` : ""}</span>` : "") +
      (o.type === "etoile"
        ? `<span class="rayons"></span><span class="eclat-etoile"></span>`
        : o.type === "cheminee"
        ? `<span class="coince"><svg class="jambes" viewBox="-12 0 84 90" aria-hidden="true">${SVG_JAMBES}</svg></span><span class="coince-neige"></span>`
        : o.type === "porte"
        ? `<span class="battant b-unique"></span>`
        : `<span class="battant b-gauche"></span><span class="battant b-droite"></span>`) +
      (["notes", "vapeur", "eclat"].includes(c.anim) ? `<span class="fx-objet" aria-hidden="true"><i></i><i></i><i></i><i></i></span>` : "") +
      `<span class="plaque" aria-hidden="true"><b>${c.numero}</b></span>`;
    const [mx, my] = MED.get(c.numero), pl = $(".plaque", b);
    pl.style.left = ((mx - o.x) / o.l * 100) + "%"; pl.style.top = ((my - o.y) / o.h * 100) + "%";
    // une entrée différente d'un jour à l'autre (jamais deux fois la même de suite)
    const entree = c.entree || (c.personnage2 && ENTREES[(c.numero - 1) % ENTREES.length] === "coucou" ? "monte" : ENTREES[(c.numero - 1) % ENTREES.length]);
    b.classList.add("entree-" + entree);
    if (c.anim) b.classList.add("anim-" + c.anim);
    if (o.type === "etoile") { /* pas de battants : l'étoile s'illumine */ }
    else if (o.type === "cheminee") {
      // jambes du Père Noël : sortent au survol (aperçu), restent dehors une fois la case ouverte
      const haut = (143 - o.y) / o.h * 100;
      $(".coince", b).style.cssText = `left:0;top:0;width:100%;height:${haut}%`;
      $(".coince-neige", b).style.cssText = `left:22%;width:56%;top:${haut - 3.5}%;height:6%`;
      // la fumée de cette cheminée s'arrête quand il est coincé (les fumées sont créées plus loin : recherche différée)
      let fx = null;
      const fumee = () => fx || (fx = cheminees[CFG.animations.fumees.reduce((m, f, i, t) => Math.hypot(f[0] - o.x - o.l / 2, f[1] - 143) < Math.hypot(t[m][0] - o.x - o.l / 2, t[m][1] - 143) ? i : m, 0)]);
      let minuteur = null;
      const sortir = () => { clearTimeout(minuteur); b.classList.add("sorti"); fumee()?.classList.add("bouchee"); };
      const rentrer = (d) => { clearTimeout(minuteur); minuteur = setTimeout(() => { b.classList.remove("sorti"); if (!b.classList.contains("ouverte")) fumee()?.classList.remove("bouchee"); }, d); };
      b.addEventListener("mouseenter", sortir); b.addEventListener("mouseleave", () => rentrer(700));
      b.addEventListener("touchstart", () => { sortir(); rentrer(3000); }, { passive: true });
      b._fumee = fumee;
    }
    else if (o.type === "porte") fragmentDecor($(".b-unique", b), o.x, o.y, o.l, o.h);
    else {
      const demi = o.l / 2;
      fragmentDecor($(".b-gauche", b), o.x, o.y, demi, o.h);
      fragmentDecor($(".b-droite", b), o.x + demi, o.y, demi, o.h);
    }
    b.addEventListener("click", () => cliquer(c));
    couches.cases.appendChild(b);   // ordre DOM = ordre des numéros (navigation clavier)
    BOUTONS.set(c.numero, b);
  });

  /** Case du jour : la plus récente case disponible. */
  function caseDuJour() { return [...CASES].filter(disponible).sort((a, b) => dateCase(b) - dateCase(a))[0]; }

  /* Lumière qui se répand devant chaque ouverture */
  const LUMIERES_SOL = new Map();
  CASES.forEach(c => {
    const o = c.ouverture, l = Math.max(o.l * 2.8, 70);
    if (o.type === "cheminee") { LUMIERES_SOL.set(c.numero, div("lumiere-sol")); return; }
    const e = placer(div("lumiere-sol", couches.lumieres), o.x + o.l / 2 - l / 2, o.y + o.h - l * 0.12, l, l * 0.36);
    LUMIERES_SOL.set(c.numero, e);
  });

  function majCases() {
    let nbDispo = 0;
    CASES.forEach(c => {
      const b = BOUTONS.get(c.numero), dispo = disponible(c), ouverte = etat.ouvertes.has(c.numero) && dispo;
      if (dispo) nbDispo++;
      b.classList.toggle("fermee", !dispo);
      b.classList.toggle("disponible", dispo && !ouverte);
      b.classList.toggle("ouverte", ouverte);
      LUMIERES_SOL.get(c.numero).classList.toggle("visible", ouverte);
      if (c.ouverture.type === "cheminee" && b._fumee) { try { b._fumee()?.classList.toggle("bouchee", ouverte); } catch (e) { /* fumées pas encore créées */ } }
      b.classList.toggle("du-jour", dispo && !ouverte && c === caseDuJour());
      // étiquette « Aujourd'hui » : recalée si la case est près d'un bord de l'illustration
      const cx = c.ouverture.x + c.ouverture.l / 2, et = b.querySelector(".etiquette-jour");
      et.style.removeProperty("--decal"); et.style.removeProperty("--fleche");
      // un autre médaillon juste au-dessus ? → étiquette sous l'ouverture
      const o = c.ouverture;
      et.classList.toggle("dessous", CASES.some(d => d !== c && Math.abs((d.ouverture.x + d.ouverture.l / 2) - cx) < 70 && d.ouverture.y + d.ouverture.h < o.y + 10 && o.y - (d.ouverture.y + d.ouverture.h) < 90));
      if (cx < 110) { et.style.setProperty("--decal", "-12%"); et.style.setProperty("--fleche", "12%"); }
      else if (cx > LW - 110) { et.style.setProperty("--decal", "-88%"); et.style.setProperty("--fleche", "88%"); }
      b.setAttribute("aria-label", `Case ${c.numero} : ${ouverte ? "ouverte, revoir le contenu" : dispo ? "disponible, ouvrir" : "fermée jusqu'au " + formatDate(c)}`);
    });
    const nbOuvertes = [...etat.ouvertes].filter(n => { const c = CASES.find(x => x.numero === n); return c && disponible(c); }).length;
    const premiere = Math.min(...CASES.map(c => dateCase(c).getTime())), ref = reference();
    const jRestant = Math.ceil((premiere - new Date(ref.getFullYear(), ref.getMonth(), ref.getDate())) / 864e5);
    $("#progression-texte").textContent = nbDispo === 0 && jRestant > 0
      ? (innerWidth < 640 ? `J-${jRestant}` : `J-${jRestant} avant la première case`) : `${nbOuvertes} / ${CASES.length}`;
    $("#progression-barre").style.width = (nbOuvertes / CASES.length * 100) + "%";
    $("#progression").setAttribute("aria-label", `${nbOuvertes} cases ouvertes sur ${CASES.length}, ${nbDispo} disponibles`);
    evolution(nbOuvertes);
    majBandeau();
    majListe();
    if (window.AventVoeux) { if (voeuxVisibles()) { if (!voeux.charge) chargerVoeux(); else dessinerVoeux(false); } else if (voeux.couche) voeux.couche.hidden = true; }
  }

  /* ---------------- Évolution du village ---------------- */
  const EVO = CFG.evolution;
  const lumieres = EVO.lumieres.map(L => { const e = placer(div("eteinte" + (L.arc ? " arc" : ""), couches.lumieres), L.x, L.y, L.l, L.h); fragmentDecor(e, L.x, L.y, L.l, L.h); return { L, e }; });
  const guirlandes = EVO.guirlandes.map((G, ig) => {
    const g = div("guirlande", couches.lumieres);
    for (let i = 0; i < G.points; i++) {
      const t = i / (G.points - 1);
      const x = G.de[0] + (G.a[0] - G.de[0]) * t, y = G.de[1] + (G.a[1] - G.de[1]) * t + Math.sin(t * Math.PI * (G.points / 6)) * 3;
      const p = placer(div("ampoule", g), x, y);
      p.style.setProperty("--c", ["#ffd166", "#ff6b6b", "#8fe3ff", "#fff4c2"][(i + ig) % 4]);
      // « guirlande qui court » : même durée, décalage régulier → une vague lumineuse se déplace
      p.style.animationName = "court";
      p.style.animationDuration = "2.2s";
      p.style.animationDelay = (-(G.points - i) * 0.11 - ig * 0.37).toFixed(2) + "s";
    }
    return { G, g };
  });
  const cadeaux = EVO.cadeaux.map(K => {
    const i = document.createElement("img"); i.src = K.sprite; i.alt = ""; i.className = "cadeau";
    placer(i, K.x, K.y, K.l, K.h); couches.sprites.appendChild(i); return { K, i };
  });
  // lumières du sapin : positions fixes (pseudo-aléatoires reproductibles)
  const S = EVO.sapin, sapinLum = [];
  (function () {
    let graine = 7; const alea = () => (graine = (graine * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < S.lumieresMax; i++) {
      const t = 0.08 + alea() * 0.92, y = S.sommet[1] + (S.base - S.sommet[1]) * t, w = S.demiLargeurBase * t;
      const p = placer(div("lum-sapin", couches.lumieres), S.sommet[0] + (alea() * 2 - 1) * w * 0.85, y);
      p.style.setProperty("--c", ["#ffd166", "#ff5d5d", "#ffffff", "#7fd8ff", "#ffb347"][i % 5]);
      p.style.animationDuration = (0.9 + alea() * 2.2).toFixed(2) + "s";
      p.style.animationDelay = (-alea() * 3).toFixed(2) + "s";
      sapinLum.push(p);
    }
  })();
  const etoileSapin = placer(div("etoile-sapin", couches.lumieres), S.sommet[0], S.sommet[1]);

  function evolution(n) {
    const prog = n / CASES.length;
    lumieres.forEach(({ L, e }) => e.classList.toggle("allumee", n >= L.seuil));
    guirlandes.forEach(({ G, g }) => g.classList.toggle("visible", n >= G.seuil));
    cadeaux.forEach(({ K, i }) => i.classList.toggle("visible", n >= K.seuil));
    const nbLum = Math.round(S.lumieresMin + (S.lumieresMax - S.lumieresMin) * prog);
    sapinLum.forEach((p, i) => p.classList.toggle("visible", i < nbLum));
    etoileSapin.style.setProperty("--eclat", (0.25 + prog * 0.75).toFixed(2));
    etoileSapin.classList.toggle("finale", n === CASES.length);
  }

  /* ---------------- Animations permanentes ---------------- */
  const A = CFG.animations;

  // Fumées (CSS, durées et décalages différents → jamais synchronisées)
  const cheminees = A.fumees.map(([x, y]) => {
    const c = div("cheminee-fx", couches.effets);
    c.style.transformOrigin = `${pctX(x)} ${pctY(y)}`;
    for (let k = 0; k < 3; k++) {
      const f = placer(div("fumee", c), x, y);
      const d = hasard(5.5, 8.5);
      f.style.animationDuration = d.toFixed(2) + "s";
      f.style.animationDelay = (-(k / 3) * d - hasard(0, 1)).toFixed(2) + "s";
    }
    return c;
  });

  // Fenêtres « à la bougie » : lueurs chaudes qui vacillent irrégulièrement
  (A.bougies || []).forEach(([x, y, l, h]) => {
    const e = placer(div("bougie", couches.lumieres), x - l * 0.3, y - h * 0.3, l * 1.6, h * 1.6);
    e.style.animationDuration = hasard(2.3, 4.7).toFixed(2) + "s";
    e.style.animationDelay = (-hasard(0, 5)).toFixed(2) + "s";
    couches.lumieres.prepend(e);   // sous les fenêtres éteintes
  });
  // Lampadaires : halo qui respire
  (A.lampadaires || []).forEach(([x, y], i) => {
    const e = placer(div("lampe-halo", couches.lumieres), x, y);
    e.style.animationDuration = hasard(2.6, 4).toFixed(2) + "s";
    e.style.animationDelay = (-i * 0.9).toFixed(2) + "s";
  });
  // Étoiles scintillantes irrégulières
  for (let i = 0; i < A.etoiles; i++) {
    const e = placer(div("etoile", couches.effets), hasard(0, LW), hasard(0, 230));
    const t = hasard(0.5, 1.6); e.style.width = e.style.height = t * 6 + "px";
    e.style.animationDuration = hasard(2.2, 7).toFixed(2) + "s";
    e.style.animationDelay = (-hasard(0, 7)).toFixed(2) + "s";
  }

  /* --- Horloge unique : chaque animateur reçoit le temps « actif » (hors pauses) --- */
  const animateurs = [];
  let tempsActif = 0, dernier = performance.now();
  function boucle(now) {
    const dt = Math.min(now - dernier, 100) / 1000; dernier = now;
    if (!etat.pause && !document.hidden) { tempsActif += dt; animateurs.forEach(a => a(tempsActif, dt)); }
    requestAnimationFrame(boucle);
  }

  /* --- Parallaxe : les plans se décalent selon la souris (ou dérivent doucement) --- */
  const PX = CFG.decor.parallaxe || { ciel: [0, 0], avant: [0, 0], branche: [0, 0] };
  let par = [0, 0], cible = [0, 0], dernierPointeur = -99;
  $("#vue").addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = scene.getBoundingClientRect();
    cible = [Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)), Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1))];
    dernierPointeur = tempsActif;
  });
  /** Décalage d'un plan en % de sa propre taille ; « unilateral » : ne s'éloigne jamais du coin haut-gauche (branche). */
  function decalage(nom, unilateral) {
    const [ax, ay] = PX[nom] || [0, 0];
    let dx = par[0] * ax, dy = par[1] * ay;
    if (unilateral) { dx = (par[0] - 1) * ax / 2; dy = (par[1] - 1) * ay / 2; }
    const ref = nom === "branche" && A.branche ? [A.branche.l, A.branche.h] : [LW, LH];
    return [(dx / ref[0] * 100).toFixed(3) + "%", (dy / ref[1] * 100).toFixed(3) + "%"];
  }
  const imgCiel = $("#plan-ciel"), imgAvant = $("#plan-avant");
  animateurs.push((t, dt) => {
    if (t - dernierPointeur > 4) cible = [0.55 * Math.sin(t * 0.11), 0.35 * Math.sin(t * 0.073 + 1)];   // dérive lente au repos
    const k = Math.min(1, dt * 2.2);
    par = [par[0] + (cible[0] - par[0]) * k, par[1] + (cible[1] - par[1]) * k];
    if (imgCiel) { const [x, y] = decalage("ciel"); imgCiel.style.transform = `translate(${x}, ${y}) scale(1.03)`; }
    if (imgAvant) {
      const [x] = decalage("avant"), y = ((par[1] + 1) / 2 * PX.avant[1] / LH * 100).toFixed(3) + "%";   // ne remonte jamais
      imgAvant.style.transform = `translate(${x}, ${y}) scale(1.045)`;
    }
  });

  /* --- Vent : rafales occasionnelles partagées par la neige, la branche et la fumée --- */
  let vent = 0;
  (function () {
    const V = A.vent || { pauseMin: 14, pauseMax: 32, dureeMin: 4, dureeMax: 7 };
    let debut = hasard(6, 12), duree = 5, force = 1;
    animateurs.push((t) => {
      if (t > debut + duree) { debut = t + hasard(V.pauseMin, V.pauseMax); duree = hasard(V.dureeMin, V.dureeMax); force = hasard(0.6, 1); }
      const u = (t - debut) / duree;
      vent = u > 0 && u < 1 ? Math.pow(Math.sin(Math.PI * u), 2) * force * (1 + 0.15 * Math.sin(t * 9)) : 0;
      cheminees.forEach(c => { c.style.transform = vent > 0.01 ? `rotate(${(vent * 38).toFixed(1)}deg)` : ""; });
    });
  })();

  /* --- Particules (gerbe de neige, paillettes, boule de neige), dessinées sur le canvas de la neige ---
         coordonnées en pixels de l'illustration */
  const particules = [];
  function emettre(x, y, n, o) {
    for (let k = 0; k < n; k++) particules.push({
      x: x + hasard(-o.dispersion || 0, o.dispersion || 0), y, age: 0,
      vx: hasard(o.vx[0], o.vx[1]), vy: hasard(o.vy[0], o.vy[1]),
      vie: hasard(o.vie[0], o.vie[1]), r: hasard(o.r[0], o.r[1]), g: o.gravite ?? 260,
      c: o.couleur || "#fff", eclat: !!o.eclat
    });
  }

  /* --- Ombre portée et reflet --- */
  function ombre() { const o = document.createElement("div"); o.className = "ombre"; couches.sprites.appendChild(o); return o; }
  function poserOmbre(o, x, y, larg, opacite = 1) {
    o.style.left = pctX(x - larg / 2); o.style.top = pctY(y - larg * 0.08);
    o.style.width = pctX(larg); o.style.height = pctY(larg * 0.16);
    o.style.opacity = opacite; o.style.zIndex = Math.round(y) - 1;
  }
  /** Sprite : une image fixe (src = chaîne) ou animé image par image (src = tableau de poses).
      Les poses sont empilées et une seule est visible : pas de rechargement, pas de clignotement. */
  function creerSprite(src, l, h, classe) {
    const poses = Array.isArray(src) ? src : [src];
    const e = document.createElement("div"); e.className = classe + (poses.length > 1 ? " anime" : "");
    poses.forEach((s, k) => { const i = document.createElement("img"); i.src = s; i.alt = ""; i.decoding = "async"; if (k === 0) i.className = "on"; e.appendChild(i); });
    e.style.width = pctX(l); e.style.height = pctY(h); couches.sprites.appendChild(e);
    e._poses = e.children; e._k = 0;
    return e;
  }
  /** Affiche la pose k (modulo le nombre de poses). */
  function pose(e, k) {
    const n = e._poses.length; if (n < 2) return; k = ((k % n) + n) % n;
    if (k === e._k) return; e._poses[e._k].classList.remove("on"); e._poses[k].classList.add("on"); e._k = k;
  }
  const reflet = (src, l, h) => creerSprite(src, l, h, "reflet");
  const sprite = (src, l, h, classe) => creerSprite(src, l, h, "sprite " + (classe || ""));
  /** Positionne un sprite par son point d'ancrage (bas-centre), avec échelle, miroir et rotation. */
  function poser(i, x, y, l, h, ech = 1, miroir = 1, rot = 0, opacite = 1) {
    i.style.left = pctX(x - l / 2); i.style.top = pctY(y - h);
    i.style.transform = `scale(${(ech * miroir).toFixed(3)}, ${ech.toFixed(3)}) rotate(${rot}deg)`;
    i.style.opacity = opacite;
    i.style.zIndex = Math.round(y);
  }

  // Patineurs : trajectoire elliptique fermée → boucle parfaite
  const P = A.patinoire;
  A.patineurs.forEach(p => {
    const i = sprite(p.sprite, p.l, p.h), rf = reflet(p.sprite, p.l, p.h), om = ombre();
    let miroir = 1;
    const foulee = p.foulee || hasard(1.3, 1.9);
    const amp = 0.6 * foulee / p.periode;        // modulation de vitesse (toujours en avançant)
    animateurs.push((t) => {
      // poussée puis glisse : la vitesse angulaire varie au rythme des foulées
      const f = t / p.periode + amp / (2 * Math.PI) * Math.sin(2 * Math.PI * t / foulee);
      const th = p.sens * f * Math.PI * 2 + p.phase * Math.PI * 2;
      const Q = p.piste || P;
      const x = Q.cx + Q.rx * Math.cos(th), y = Q.cy + Q.ry * Math.sin(th);
      const vx = -p.sens * Math.sin(th);                       // sens de déplacement horizontal
      // demi-tour net (pas d'écrasement) : on bascule le miroir quand le sens change,
      // avec une petite hystérésis pour éviter les clignotements au point de rebroussement
      if (vx > 0.08) miroir = 1; else if (vx < -0.08) miroir = -1;
      const prof = 0.9 + (y - (Q.cy - Q.ry)) / (2 * Q.ry) * 0.16; // plus grand au premier plan
      const ech = p.echelle * prof;
      // inclinaison vers l'intérieur du virage + balancement de la foulée
      const visuel = -7 * Math.cos(th) + 1.6 * Math.sin(2 * Math.PI * t / foulee);
      const ya = y + p.h * 0.02;
      const k = Math.floor(t / foulee * 2);                    // 4 poses = 2 foulées (poussée gauche, glisse, poussée droite, glisse)
      pose(i, k); pose(rf, k);
      const m = miroir * (p.regarde || 1);                       // regarde : sens naturel du dessin (1 = vers la droite)
      poser(i, x, ya, p.l, p.h, ech, m, (visuel * miroir).toFixed(2));
      // reflet sur la glace : copie inversée, écrasée et estompée
      rf.style.left = pctX(x - p.l / 2); rf.style.top = pctY(ya - p.h);
      rf.style.transform = `scale(${(ech * m).toFixed(3)}, ${(-ech * 0.72).toFixed(3)}) rotate(${(-visuel * miroir).toFixed(2)}deg)`;
      rf.style.zIndex = 1; rf.style.opacity = 0.26;
      poserOmbre(om, x, ya, p.l * ech * 0.62, 0.55);
    });
  });

  /** Fabrique un animateur « aller simple hors champ + pause aléatoire ». */
  function traversee(duree, pauseMin, pauseMax, premierDelai, dessiner) {
    let debut = premierDelai, fin = premierDelai + duree;
    return (t) => {
      if (t > fin) { debut = t + hasard(pauseMin, pauseMax); fin = debut + duree; }
      const u = (t - debut) / duree;
      dessiner(u >= 0 && u <= 1 ? u : null);
    };
  }
  function chemin(points, u) { // interpolation le long d'une polyligne
    const seg = points.length - 1, s = Math.min(seg - 1e-6, u * seg), k = Math.floor(s), f = s - k;
    return [points[k][0] + (points[k + 1][0] - points[k][0]) * f, points[k][1] + (points[k + 1][1] - points[k][1]) * f];
  }
  const doux = (u) => u * u * (3 - 2 * u);

  // Spectateurs : la famille regarde le patinage depuis le bord de la patinoire.
  // La famille regarde le patinage : calme la plupart du temps, puis une réaction de temps en temps
  // (applaudir, montrer la piste, saluer), jamais deux fois la même à la suite. Petits nuages de buée.
  const Sp = A.spectateurs;
  if (Sp) {
    const iSp = sprite(Sp.sprite, Sp.l, Sp.h, "spectateurs"), omSp = ombre();
    const R = Sp.reactions || [];
    let prochaine = hasard(4, 7), fin = -1, reaction = -1, derniere = -1, prochaineBuee = 1;
    animateurs.push((t) => {
      if (reaction < 0 && R.length && t > prochaine) {
        do { reaction = R[Math.floor(Math.random() * R.length)]; } while (R.length > 1 && reaction === derniere);
        derniere = reaction; fin = t + hasard(1.8, 2.8);
      }
      if (reaction >= 0 && t > fin) { reaction = -1; prochaine = t + hasard(5, 10); }
      const saut = reaction === Sp.sautille ? Math.abs(Math.sin(t * 6.5)) * 3 : 0;
      if (Sp.buee && t > prochaineBuee) {
        prochaineBuee = t + hasard(1.4, 3.2);
        const [fx, fy] = Sp.buee[Math.floor(Math.random() * Sp.buee.length)], ech = Sp.echelle || 1;
        const bx = Sp.x - Sp.l * ech / 2 + fx * Sp.l * ech, by = Sp.y - Sp.h * ech + fy * Sp.h * ech;
        const e = placer(div("buee", couches.effets), bx, by, 10, 8);
        setTimeout(() => e.remove(), 2600);
      }
      pose(iSp, reaction >= 0 ? reaction : (Sp.repos || 0));
      poser(iSp, Sp.x, Sp.y - saut, Sp.l, Sp.h, Sp.echelle || 1, 1, (Math.sin(t * 0.9) * 0.4).toFixed(2));
      poserOmbre(omSp, Sp.x, Sp.y, Sp.l * (Sp.echelle || 1) * 0.85, 0.7);
    });
  }

  // Luge : entre hors champ à gauche, sort hors champ en bas
  /* Luge et chien partagent le bas du village : ils passent à tour de rôle, jamais en même temps */
  let pisteLibre = 0, tourChien = false;
  /* Pendant l'ouverture d'une case (zoom, carte, final), personne ne passe : un passage en cours
     s'interrompt sans changer de tour (le même repartira du début), et la piste reste libre
     encore quelques secondes après la fermeture. */
  const sceneOccupee = () => !!etat.occupe || !!etat.caseActive || !!document.querySelector("#dialogue.ouvert");
  function tourDe(qui, duree, pauseMin, pauseMax, dessiner) {
    let debut = -1;
    return (t) => {
      if (sceneOccupee()) { debut = -1; pisteLibre = Math.max(pisteLibre, t + 4); dessiner(null); return; }
      if (debut < 0 && t >= pisteLibre && tourChien === (qui === "chien")) { debut = t; }
      if (debut < 0) { dessiner(null); return; }
      const u = (t - debut) / duree;
      if (u > 1) { debut = -1; pisteLibre = t + hasard(pauseMin, pauseMax); tourChien = !tourChien; dessiner(null); return; }
      dessiner(u);
    };
  }
  pisteLibre = 8;
  const Lu = A.luge, iLu = sprite(Lu.sprite, Lu.l, Lu.h, "luge"), omLu = ombre();
  animateurs.push(tourDe("luge", Lu.duree, Lu.pauseMin, Lu.pauseMax, (u) => {
    if (u === null) { iLu.style.opacity = 0; omLu.style.opacity = 0; return; }
    const v = u * u * 0.6 + u * 0.4; // accélère dans la pente
    const x = Lu.de[0] + (Lu.a[0] - Lu.de[0]) * v, y = Lu.de[1] + (Lu.a[1] - Lu.de[1]) * v;
    const ech = 0.8 + v * 0.35;
    const cahot = Math.abs(Math.sin(u * 47)) * 5 + Math.abs(Math.sin(u * 19 + 1)) * 3;   // petites bosses
    poser(iLu, x, y - cahot * ech, Lu.l, Lu.h, ech, 1, (8 + Math.sin(u * 47) * 2.2).toFixed(2));
    poserOmbre(omLu, x, y, Lu.l * ech * 0.8, 0.7 - cahot * 0.04);
    // gerbe de neige soulevée par les patins (plus forte quand ça va vite)
    if (Math.random() < 0.85) emettre(x - Lu.l * ech * 0.38, y - 4, 1 + Math.round(v * 2), { vx: [-140, -40], vy: [-120, -30], vie: [0.4, 0.9], r: [1.2, 3.2], dispersion: 8, gravite: 320 });
  }));

  // Traîneau : traverse occasionnellement le ciel, de droite à gauche
  /** Attelage animé : rennes au galop (poses décalées), rênes redessinées à chaque image, traîneau qui tangue. */
  function creerAttelage(c, l, h, classe) {
    const e = document.createElement("div"); e.className = "sprite attelage " + (classe || "");
    e.style.width = pctX(l); e.style.height = pctY(h);
    const TW = c.largeur, TH = c.hauteur, pc = (v, tot) => (v / tot * 100).toFixed(3) + "%";
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${TW * 1000} ${TH * 1000}`); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("class", "at-renes");
    const rennes = c.rennes.map(R => {
      const d = document.createElement("div"); d.className = "at-renne";
      Object.assign(d.style, { left: pc(R.x, TW), top: pc(R.y, TH), width: pc(R.l, TW), height: pc(R.l / c.renneRatio, TH) });
      c.poses.forEach((src, k) => { const i = document.createElement("img"); i.src = src; i.alt = ""; i.decoding = "async"; if (!k) i.className = "on"; d.appendChild(i); });
      d._poses = d.children; d._k = 0; e.appendChild(d);
      return { R, d, dy: 0, rene: null };
    });
    rennes.forEach(r => { r.rene = document.createElementNS(NS, "path"); svg.appendChild(r.rene); });
    e.appendChild(svg);
    const T = c.traineau, tr = document.createElement("img"); tr.src = T.src; tr.alt = ""; tr.className = "at-traineau on";
    Object.assign(tr.style, { left: pc(T.x, TW), top: pc(T.y, TH), width: pc(T.l, TW) });
    e.appendChild(tr);
    e._maj = (t) => {
      const cad = c.cadence || 0.12, k = Math.floor(t / cad), cycle = cad * 4;
      rennes.forEach(r => {
        const R = r.R; pose(r.d, k + (R.phase || 0));
        r.dy = Math.sin((t / cycle + (R.phase || 0) / 4) * 2 * Math.PI) * (c.rebond || 0.012);
        r.d.style.transform = `translateY(${(r.dy / (R.l / c.renneRatio) * 100).toFixed(2)}%)`;
      });
      const dyT = Math.sin(t * 2.4) * 0.008, rot = Math.sin(t * 1.9) * 1.1;
      tr.style.transform = `translateY(${(dyT * 100).toFixed(2)}%) rotate(${rot.toFixed(2)}deg)`;
      const [ax, ay] = c.attache, a = [ax * 1000, (ay + dyT) * 1000];
      rennes.forEach(r => {
        const R = r.R, b = [(R.x + R.harnais[0] * R.l) * 1000, (R.y + R.harnais[1] * R.l / c.renneRatio + r.dy) * 1000];
        r.rene.setAttribute("d", `M${a[0].toFixed(0)} ${a[1].toFixed(0)} Q${((a[0] + b[0]) / 2).toFixed(0)} ${(Math.max(a[1], b[1]) + 45).toFixed(0)} ${b[0].toFixed(0)} ${b[1].toFixed(0)}`);
      });
    };
    couches.sprites.appendChild(e);
    return e;
  }
  const Tr = A.traineau, iTr = Tr.attelage ? creerAttelage(Tr.attelage, Tr.l, Tr.h, "traineau") : sprite(Tr.sprite, Tr.l, Tr.h, "traineau");
  couches.effets.appendChild(iTr);   // dans le ciel, toujours devant les maisons et les fenêtres des cases
  const poussiere = div("poussiere", couches.effets);
  function lancerTraineau() { trTrav = traversee(Tr.duree, Tr.pauseMin, Tr.pauseMax, tempsActif + 0.5, dessinerTraineau); }
  function dessinerTraineau(u) {
    if (u === null) { iTr.style.opacity = 0; poussiere.style.opacity = 0; return; }
    const x = LW + Tr.l - u * (LW + Tr.l * 2), y = Tr.y + 40 + Math.sin(u * Math.PI) * -50 + Math.sin(u * 30) * 4;
    if (iTr._maj) iTr._maj(tempsActif); else pose(iTr, Math.floor(tempsActif / (Tr.cadence || 0.14)));
    poser(iTr, x, y, Tr.l, Tr.h, 0.85, 1, Math.sin(u * 30) * 1.2);
    iTr.style.zIndex = 5;
    placer(poussiere, x + Tr.l * 0.38, y - Tr.h * 0.45); poussiere.style.opacity = 1;
  }
  let trTrav = traversee(Tr.duree, Tr.pauseMin, Tr.pauseMax, 4, dessinerTraineau);
  animateurs.push((t, dt) => trTrav(t, dt));
  for (let k = 0; k < 14; k++) { const s = div("grain-or", poussiere); s.style.left = hasard(0, 100) + "%"; s.style.top = hasard(0, 100) + "%"; s.style.animationDelay = (-hasard(0, 1.6)).toFixed(2) + "s"; }

  // Chien qui court au premier plan : cycle de course (2 à 6 images), traces de pattes,
  // et, si une image « assis » est fournie, une petite pause au milieu (il s'assoit puis repart)
  const Ch = A.chien;
  if (Ch) {
    const iCh = sprite(Ch.poses, Ch.l, Ch.h, "chien"), omCh = ombre();
    const As = Ch.assis && Ch.assis.sprite && Ch.assis.sprite.length ? Ch.assis : null;
    const iAs = As ? sprite(As.sprite, As.l || Ch.l, As.h || Ch.h, "chien") : null;
    const tAssis = As ? As.duree : 0, total = Ch.duree + tAssis;
    let derniereTrace = null, pied = 0;
    function trace(x, y) {
      const e = placer(div("trace-patte", couches.sprites), x - 7, y - 4, 14, 8);
      e.style.zIndex = Math.round(y) - 2;
      e.style.transform = `translateY(${pied ? -3 : 3}px)`; pied = 1 - pied;
      setTimeout(() => e.classList.add("efface"), 60);
      setTimeout(() => e.remove(), (Ch.traces || 7) * 1000 + 200);
    }
    animateurs.push(tourDe("chien", total, Ch.pauseMin, Ch.pauseMax, (u) => {
      if (u === null) { iCh.style.opacity = 0; if (iAs) iAs.style.opacity = 0; omCh.style.opacity = 0; derniereTrace = null; return; }
      const tt = u * total, debutAssis = As ? Ch.duree * As.a : Infinity;
      const assis = tt >= debutAssis && tt < debutAssis + tAssis;
      const v = tt < debutAssis ? tt / Ch.duree : assis ? As.a : (tt - tAssis) / Ch.duree;
      const sol = Ch.de[1] + (Ch.a[1] - Ch.de[1]) * v;
      const x = Ch.de[0] + (Ch.a[0] - Ch.de[0]) * v;
      if (assis) {
        iCh.style.opacity = 0;
        pose(iAs, Math.floor((tt - debutAssis) / (As.cadence || 0.45)));   // il remue la queue
        poser(iAs, x, sol, As.l || Ch.l, As.h || Ch.h, 1, 1, 0, 1);
        poserOmbre(omCh, x, sol, (As.l || Ch.l) * 0.6, 0.6);
        return;
      }
      if (iAs) iAs.style.opacity = 0;
      const k = Math.floor((v * Ch.duree) / Ch.cadence);
      const saut = Math.abs(Math.sin(k / Ch.poses.length * Math.PI)) * (Ch.rebond ?? 6), y = sol - saut;   // petit rebond calé sur la foulée
      pose(iCh, k);
      poser(iCh, x, y, Ch.l, Ch.h, 1, 1, 0, 1);
      poserOmbre(omCh, x, sol, Ch.l * (0.7 - saut * 0.02), 0.6);
      if (saut < 1 && Math.random() < 0.5) emettre(x - Ch.l * 0.3, sol - 2, 2, { vx: [-60, -10], vy: [-70, -20], vie: [0.3, 0.6], r: [1, 2.2], dispersion: 6 });
      // traces de pattes : une empreinte tous les ~26 px, à l'arrière du chien
      const px = x - Ch.l * 0.18;
      if (px > 0 && px < LW && (derniereTrace === null || px - derniereTrace > 26)) { trace(px, sol - 1); derniereTrace = px; }
    }));
  }

  // Habitants qui se montrent aux fenêtres allumées (hors cases), à intervalles irréguliers
  const Hb = A.habitants;
  if (Hb) {
    const fenetres = [...(Hb.fenetres || []).map(F => ({ L: F, allumee: () => true })),
                      ...lumieres.map(({ L, e }) => ({ L, allumee: () => e.classList.contains("allumee") }))];
    fenetres.forEach(f => { f.e = placer(div("habitant", couches.lumieres), f.L.x, f.L.y, f.L.l, f.L.h); f.img = document.createElement("img"); f.img.alt = ""; f.e.appendChild(f.img); });
    // Trois familles d'apparitions, jamais deux fois la même de suite :
    // personnages, objets (si des images sont fournies) et petites scènes de lumière faites en code.
    const SCENES = ["perso", "perso", "lumiere", "rideaux", "ombre", "guirlande", "bougie"].concat((Hb.objets || []).length ? ["objet", "objet"] : []);
    const DUREES = { perso: Hb.duree, objet: Hb.duree + 1, lumiere: 3.2, rideaux: 4, ombre: 5, guirlande: 4.5, bougie: 5 };
    let prochain = 2, derniere = "";
    animateurs.push((t) => {
      if (t < prochain) return;
      prochain = t + hasard(Hb.intervalle[0], Hb.intervalle[1]);
      const libres = fenetres.filter(f => f.allumee() && !f.e.classList.contains("visible") && !f.occupee);
      if (!libres.length) return;
      const f = libres[Math.floor(Math.random() * libres.length)];
      let type; do { type = SCENES[Math.floor(Math.random() * SCENES.length)]; } while (type === derniere);
      derniere = type;
      const scene = document.createElement("span"); scene.className = "scene-fenetre scene-" + type;
      if (type === "perso" || type === "objet") {
        const liste = type === "perso" ? Hb.images : Hb.objets, choix = liste[Math.floor(Math.random() * liste.length)];
        f.img.src = typeof choix === "string" ? choix : choix.src;
        f.e.classList.toggle("est-objet", type === "objet");
        f.e.classList.toggle("en-haut", type === "objet" && typeof choix === "object" && !!choix.haut);
      } else if (type === "lumiere") scene.innerHTML = `<i class="sombre"></i>`;
      else if (type === "rideaux") scene.innerHTML = `<i class="rideau r-g"></i><i class="rideau r-d"></i>`;
      else if (type === "ombre") scene.innerHTML = `<i class="voile"></i><img class="silhouette" alt="" src="${Hb.images[Math.floor(Math.random() * Hb.images.length)]}">`;
      else if (type === "guirlande") scene.innerHTML = Array.from({ length: 6 }, (_, k) => `<i class="ampoule-f" style="left:${8 + k * 17}%;top:${10 + (k % 2) * 7}%;--c:${["#ffd166", "#ff6b6b", "#8fe3ff", "#fff4c2"][k % 4]};animation-delay:${(k * 0.18).toFixed(2)}s"></i>`).join("");
      else if (type === "bougie") scene.innerHTML = `<i class="halo-b"></i><i class="cierge"></i><i class="flamme"></i>`;
      if (type !== "perso" && type !== "objet") { f.img.style.visibility = "hidden"; f.e.appendChild(scene); }
      f.occupee = true;
      requestAnimationFrame(() => requestAnimationFrame(() => { f.e.classList.add("visible"); scene.classList.add("on"); }));
      setTimeout(() => { f.e.classList.remove("visible"); scene.classList.remove("on"); }, DUREES[type] * 1000);
      setTimeout(() => { scene.remove(); f.img.style.visibility = ""; f.occupee = false; }, DUREES[type] * 1000 + 1400);
    });
  }

  // Branche enneigée : léger balancement continu (somme de sinus → irrégulier)
  // (facultatif : seulement si une branche de premier plan est fournie dans config.js)
  const Br = A.branche, zBranche = Br ? div("plan-zoom", couches.effets) : null;
  if (Br) {
  const iBr = document.createElement("img");
  iBr.src = Br.sprite; iBr.alt = ""; iBr.className = "branche"; placer(iBr, Br.x, Br.y, Br.l, Br.h);
  zBranche.appendChild(iBr);
  animateurs.push((t) => {
    const a = Math.sin(t * 0.55) * 0.55 + Math.sin(t * 1.37 + 1) * 0.25 + vent * (1.8 + 0.6 * Math.sin(t * 6.3));
    const [bx, by] = decalage("branche", true);
    iBr.style.transform = `translate(${bx}, ${by}) rotate(${a.toFixed(3)}deg) skewX(${(a * 0.4).toFixed(3)}deg)`;
  });
  }

  /* --- Petits événements rares (étoile filante, visiteur dans une cheminée, boule de neige) --- */
  const EV = A.evenements || {};
  function planifier(min, max, premier, action) {
    let prochain = premier;
    animateurs.push((t) => { if (t >= prochain) { prochain = t + hasard(min, max); action(t); } });
  }
  // étoile filante
  planifier(25, 50, 15, () => {
    const e = placer(div("filante", couches.effets), hasard(300, LW - 100), hasard(20, 170));
    e.style.setProperty("--angle", hasard(18, 32).toFixed(0) + "deg");
    setTimeout(() => e.remove(), 1400);
  });
  // Père Noël coincé : au survol de la cheminée, ses jambes dépassent et gigotent
  if (A.coince) {
    const K = A.coince;
    const fx = cheminees[A.fumees.reduce((b, f, i, t) => Math.hypot(f[0] - K.x, f[1] - K.y) < Math.hypot(t[b][0] - K.x, t[b][1] - K.y) ? i : b, 0)];
    const boite = placer(div("coince", couches.sprites), K.x - K.l / 2, K.y - K.h, K.l, K.h);
    boite.style.zIndex = Math.round(K.y);
    boite.innerHTML = `<svg class="jambes" viewBox="-12 0 84 90" aria-hidden="true">
      <defs>
        <linearGradient id="cj-rouge" x1="0" x2="1"><stop offset="0" stop-color="#9e1f1f"/><stop offset=".45" stop-color="#d23a32"/><stop offset="1" stop-color="#8a1a1a"/></linearGradient>
        <linearGradient id="cj-botte" x1="0" x2="1"><stop offset="0" stop-color="#2a2222"/><stop offset=".45" stop-color="#5a4a48"/><stop offset="1" stop-color="#201a1a"/></linearGradient>
      </defs>
      <g class="jambe j-g">
        <path d="M14 92 L17 44 L30 44 L29 92 Z" fill="url(#cj-rouge)"/>
        <rect x="14" y="38" width="18" height="9" rx="4.5" fill="#fbf7ef" stroke="#e3dccd" stroke-width=".8"/>
        <path d="M16 39 L16 20 Q16 15 11 14 L4 13 Q1 12.5 1.5 9 L2 6 L30 6 L30 39 Z" fill="url(#cj-botte)"/>
        <rect x="1" y="3" width="30" height="4.5" rx="2" fill="#5a3b26"/>
        <rect x="19" y="24" width="8" height="6" rx="1" fill="none" stroke="#e8c36a" stroke-width="1.6"/>
      </g>
      <g class="jambe j-d">
        <path d="M31 92 L30 44 L43 44 L46 92 Z" fill="url(#cj-rouge)"/>
        <rect x="28" y="38" width="18" height="9" rx="4.5" fill="#fbf7ef" stroke="#e3dccd" stroke-width=".8"/>
        <path d="M44 39 L44 20 Q44 15 49 14 L56 13 Q59 12.5 58.5 9 L58 6 L30 6 L30 39 Z" fill="url(#cj-botte)"/>
        <rect x="29" y="3" width="30" height="4.5" rx="2" fill="#5a3b26"/>
        <rect x="33" y="24" width="8" height="6" rx="1" fill="none" stroke="#e8c36a" stroke-width="1.6"/>
      </g>
    </svg>`;
    const cw = K.col || K.l, col = placer(div("coince-neige", couches.sprites), K.x - cw / 2, K.y - 6, cw, 11);
    col.style.zIndex = Math.round(K.y) + 1;
    const zone = placer(div("coince-zone", couches.cases), K.zone[0], K.zone[1], K.zone[2], K.zone[3]);
    zone.setAttribute("aria-hidden", "true");
    let minuteur = null, sorti = false;
    const sortir = () => {
      clearTimeout(minuteur);
      if (sorti) return; sorti = true;
      boite.classList.add("sorti"); col.classList.add("sorti"); if (fx) fx.classList.add("bouchee");
      emettre(K.x, K.y - 4, 18, { vx: [-90, 90], vy: [-160, -50], vie: [0.4, 0.9], r: [1.2, 3], dispersion: 10, gravite: 380 });
    };
    const rentrer = (delai) => {
      clearTimeout(minuteur);
      minuteur = setTimeout(() => { sorti = false; boite.classList.remove("sorti"); col.classList.remove("sorti"); if (fx) fx.classList.remove("bouchee"); }, delai);
    };
    zone.addEventListener("mouseenter", sortir);
    zone.addEventListener("mouseleave", () => rentrer(700));
    zone.addEventListener("click", () => { sortir(); rentrer(3200); });   // écrans tactiles
  }
  // un visiteur sort d'une cheminée, fait coucou et redescend
  if (EV.cheminees && EV.visiteurs) planifier(35, 70, 20, () => {
    const [x, y, l] = EV.cheminees[Math.floor(Math.random() * EV.cheminees.length)];
    const h = l * 1.15, c = placer(div("visiteur", couches.sprites), x - l / 2, y - h, l, h);
    c.style.zIndex = Math.round(y);
    const i = document.createElement("img"); i.alt = ""; i.src = EV.visiteurs[Math.floor(Math.random() * EV.visiteurs.length)]; c.appendChild(i);
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add("monte")));
    setTimeout(() => c.classList.remove("monte"), 2900);
    setTimeout(() => c.remove(), 3800);
  });
  // le bonhomme de neige reçoit une boule de neige
  if (EV.bouleDeNeige) planifier(20, 40, 18, () => {
    const B = EV.bouleDeNeige, duree = 0.9;
    let d = 0;
    const boule = div("boule-neige", couches.effets);
    const anim = (t, dt) => {
      d += dt; const u = Math.min(1, d / duree);
      const x = B.de[0] + (B.a[0] - B.de[0]) * u, y = B.de[1] + (B.a[1] - B.de[1]) * u - Math.sin(Math.PI * u) * B.hauteur;
      placer(boule, x, y);
      if (u >= 1) {
        boule.remove(); animateurs.splice(animateurs.indexOf(anim), 1);
        emettre(B.a[0], B.a[1], 26, { vx: [-160, 160], vy: [-220, -40], vie: [0.4, 0.9], r: [1.5, 3.5], dispersion: 4, gravite: 520 });
      }
    };
    animateurs.push(anim);
  });

  /* --- Neige à trois profondeurs (canvas) --- */
  const cv = $("#neige"), ctx = cv.getContext("2d");
  let flocons = [];
  function initNeige() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ech = r.width / LW;
    flocons = [];
    A.neige.flocons.forEach((n, prof) => {
      for (let i = 0; i < n; i++) flocons.push({
        prof, x: Math.random() * r.width, y: Math.random() * r.height,
        r: (1.1 + prof * 1.3 + Math.random() * 1.0) * Math.max(ech, 0.6),
        v: (10 + prof * 16 + Math.random() * 8) * Math.max(ech, 0.5),
        o: Math.random() * 6.28, a: 0.45 + prof * 0.2
      });
    });
  }
  animateurs.push((t, dt) => {
    const w = cv.clientWidth, h = cv.clientHeight; ctx.clearRect(0, 0, w, h);
    for (const f of flocons) {
      f.y += f.v * dt * (1 + vent * 0.3);
      f.x += (Math.sin(t * (0.6 + f.prof * 0.2) + f.o) * (6 + f.prof * 6) + vent * (45 + f.prof * 55) * Math.max(w / LW, 0.5)) * dt;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }   // ré-entrée hors champ
      if (f.x > w + 5) f.x = -5; if (f.x < -5) f.x = w + 5;
      ctx.globalAlpha = f.a; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    // particules
    const k = w / LW;
    for (let n = particules.length - 1; n >= 0; n--) {
      const q = particules[n]; q.age += dt;
      if (q.age > q.vie) { particules.splice(n, 1); continue; }
      q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const vieRel = 1 - q.age / q.vie;
      ctx.globalAlpha = Math.min(1, vieRel * 1.4) * 0.9;
      ctx.fillStyle = q.c;
      const r = q.r * Math.max(k, 0.5) * (q.eclat ? (0.7 + 0.5 * Math.sin(q.age * 30)) : 1);
      if (q.eclat) { ctx.beginPath(); ctx.moveTo(q.x * k, q.y * k - r * 2.2); ctx.lineTo(q.x * k + r * 0.6, q.y * k); ctx.lineTo(q.x * k, q.y * k + r * 2.2); ctx.lineTo(q.x * k - r * 0.6, q.y * k); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(q.x * k - r * 2.2, q.y * k); ctx.lineTo(q.x * k, q.y * k + r * 0.6); ctx.lineTo(q.x * k + r * 2.2, q.y * k); ctx.lineTo(q.x * k, q.y * k - r * 0.6); ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(q.x * k, q.y * k, r, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  });

  /* Illustration du puzzle (taquin des mini-jeux) : carré central du village */
  window.AventSapin = {
    illustrationTaquin() {
      const c = Math.min(LW, LH), x0 = (LW - c) / 2 + 60, y0 = 0;
      return (col, lig, l, h) => `<svg viewBox="${col * 200} ${lig * 200} ${l * 200} ${h * 200}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <image href="${CFG.decor.fond}" x="${-x0 * 600 / c}" y="${-y0 * 600 / c}" width="${LW * 600 / c}" height="${LH * 600 / c}"/></svg>`;
    }
  };

  /* ---------------- Sapin des vœux (case du type « voeux ») ----------------
     Chaque vœu devient une petite étoile dans le grand sapin ; on le lit au survol (ou en touchant l'étoile).
     Les vœux du groupe viennent du script Google (envoiDirect ?action=voeux) ; à défaut, seul le sien s'affiche.
     On n'envoie que le NUMÉRO du vœu (liste fixe) et une signature courte, nettoyée : pas de texte libre. */
  const CASE_VOEUX = CASES.find(c => c.contenu && c.contenu.type === "voeux");
  const LISTE_VOEUX = CASE_VOEUX ? (CASE_VOEUX.contenu.voeux || []) : [];
  const voeux = { autres: [], mien: null, couche: null, bulle: null, charge: false };
  try { voeux.mien = JSON.parse(localStorage.getItem(CFG.cleStockage + "-voeu") || "null"); } catch (e) { }
  const MOTS_INTERDITS = ["con", "conne", "connard", "connasse", "merde", "putain", "pute", "salope", "encule", "enculé", "bite", "chier", "nique", "batard", "bâtard", "fdp", "ntm", "pd", "salaud", "abruti", "debile", "débile", "idiot", "nul", "nulle"];
  function nettoyerSignature(t, max) {
    t = String(t || "").normalize("NFC").replace(/[^\p{L}\s'’,.\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, max || 30);
    const mots = t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[\s,.'’\-]+/);
    if (mots.some(m => MOTS_INTERDITS.map(x => x.normalize("NFD").replace(/[̀-ͯ]/g, "")).includes(m))) return null;
    return t;
  }
  const voeuxVisibles = () => !!CASE_VOEUX && disponible(CASE_VOEUX);
  /** Place d'une étoile dans le sapin : répartition régulière (suite de Fibonacci) dans le triangle du sapin, puis dans le ciel autour. */
  function placeEtoile(i) {
    const PLACES = 110, top = S.sommet[1] + 44, bas = S.base - 30;
    if (i < PLACES) {
      const a = ((i * 0.6180339887) % 1), b = ((i * 0.7548776662 + 0.31) % 1);
      const y = top + (bas - top) * Math.sqrt(a), demi = S.demiLargeurBase * 1.3 * (y - S.sommet[1]) / (S.base - S.sommet[1]);
      return [S.sommet[0] + (b * 2 - 1) * demi, y];
    }
    const j = i - PLACES, ang = j * 2.39996, r = 120 + 9 * Math.sqrt(j) * 6;
    return [S.sommet[0] + Math.cos(ang) * r * 1.4, Math.max(40, S.sommet[1] - 20 + Math.sin(ang) * r * 0.6)];
  }
  function bulleVoeu(e, d) {
    if (!voeux.bulle) { voeux.bulle = div("vx-bulle", couches.effets); voeux.bulle.setAttribute("role", "tooltip"); }
    const b = voeux.bulle, t = LISTE_VOEUX[d.v] || "";
    b.replaceChildren(Object.assign(document.createElement("p"), { textContent: `« ${t} »` }), Object.assign(document.createElement("span"), { textContent: "— " + (d.s || "Un collègue") }));
    const [x, y] = d.pos; placer(b, x, y - 16);
    b.classList.toggle("gauche", x > LW * 0.62); b.classList.add("visible");
  }
  const cacherBulle = () => voeux.bulle && voeux.bulle.classList.remove("visible");
  function dessinerVoeux(nouveau) {
    if (!voeuxVisibles()) { if (voeux.couche) voeux.couche.hidden = true; return; }
    if (!voeux.couche) { voeux.couche = div("vx-couche", couches.cases); document.addEventListener("click", (ev) => { if (!ev.target.closest || !ev.target.closest(".vx-etoile")) cacherBulle(); }); }
    voeux.couche.hidden = false; voeux.couche.replaceChildren();
    const liste = voeux.autres.filter(d => !(voeux.mien && d.id && d.id === voeux.mien.id)).slice(-200);
    if (voeux.mien) liste.push(Object.assign({ mien: true }, voeux.mien));
    liste.forEach((d, i) => {
      d.pos = placeEtoile(i);
      const e = document.createElement("button"); e.type = "button"; e.className = "vx-etoile" + (d.mien ? " mien" : "") + (d.mien && nouveau ? " nouveau" : "");
      e.setAttribute("aria-label", `Vœu : ${LISTE_VOEUX[d.v] || ""} — ${d.s || "Un collègue"}`);
      e.style.animationDelay = (-((i * 0.37) % 3)).toFixed(2) + "s";
      placer(e, d.pos[0], d.pos[1]);
      e.addEventListener("mouseenter", () => bulleVoeu(e, d)); e.addEventListener("focus", () => bulleVoeu(e, d));
      e.addEventListener("mouseleave", cacherBulle); e.addEventListener("blur", cacherBulle);
      e.addEventListener("click", (ev) => { ev.stopPropagation(); bulleVoeu(e, d); });
      voeux.couche.appendChild(e);
    });
  }
  async function chargerVoeux() {
    if (!CASE_VOEUX || voeux.charge) return; voeux.charge = true;
    if (etat.demo && !voeux.autres.length) {   // aperçu en mode démo : quelques vœux fictifs
      const sig = ["Julie, Pessac", "Marc, Lyon", "", "Sofia, Puteaux", "Karim, Casablanca", "Léa, Annecy", "", "Thomas, Nice", "Inès, Vierzon", "Paul, Montaigu"];
      voeux.autres = Array.from({ length: 46 }, (_, i) => ({ v: (i * 7) % LISTE_VOEUX.length, s: sig[i % sig.length], demo: true }));
    }
    if (CFG.envoiDirect && location.protocol !== "file:") {
      try {
        const r = await fetch(CFG.envoiDirect + (CFG.envoiDirect.includes("?") ? "&" : "?") + "action=voeux", { cache: "no-store" });
        const j = await r.json();
        if (j && Array.isArray(j.voeux)) voeux.autres = j.voeux.filter(d => Number.isInteger(d.v) && LISTE_VOEUX[d.v]).map(d => ({ v: d.v, s: String(d.s || "").slice(0, 40), id: d.id }));
      } catch (e) { /* script pas encore à jour ou hors ligne : on garde ce qu'on a */ }
    }
    dessinerVoeux(false);
  }
  window.AventVoeux = {
    monVoeu: () => voeux.mien,
    nombre: () => voeux.autres.filter(d => !(voeux.mien && d.id && d.id === voeux.mien.id)).length + (voeux.mien ? 1 : 0),
    nettoyer: nettoyerSignature,
    accrocher(d, bouton) {
      const id = (voeux.mien && voeux.mien.id) || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
      voeux.mien = { v: d.v, s: d.s, id };
      try { localStorage.setItem(CFG.cleStockage + "-voeu", JSON.stringify(voeux.mien)); } catch (e) { }
      // envoi au script Google (pas en mode test)
      const test = document.documentElement.classList.contains("admin") || etat.demo || /[?&](admin|demo|jour)\b/.test(location.search);
      if (CFG.envoiDirect && !test) {
        const url = CFG.envoiDirect + (CFG.envoiDirect.includes("?") ? "&" : "?") + new URLSearchParams({ action: "voeu", v: String(d.v), s: d.s, id });
        try { fetch(url, { method: "GET", mode: "no-cors", keepalive: true }).catch(() => {}); } catch (e) { }
      }
      // une étoile s'envole de la carte
      if (bouton && !reduit.matches) {
        const r = bouton.getBoundingClientRect(), f = document.createElement("div"); f.className = "vx-envol"; f.textContent = "⭐";
        Object.assign(f.style, { left: r.left + r.width / 2 + "px", top: r.top + "px" }); document.body.appendChild(f);
        setTimeout(() => f.remove(), 1600);
      }
      if (etat.son) grelots();
      dessinerVoeux(true);
    }
  };

  /* ---------------- Mise en page responsive ---------------- */
  function dimensionner() {
    // un seul bloc centré (en-tête + village à la même largeur), avec la même marge tout autour
    const racine = document.documentElement, ecran = racine.clientWidth;
    const marge = ecran >= 900 ? Math.round(Math.min(18, Math.max(10, ecran * 0.012))) : 0;
    racine.style.setProperty("--marge", marge + "px");
    const agora = (($(".bandeau-agora") && !$(".bandeau-agora").hidden) ? $(".bandeau-agora").offsetHeight : 0)
      + (BANDEAU && !BANDEAU.hidden ? BANDEAU.offsetHeight + 10 + Math.max(0, 14 - marge) : 0);   // + bandeau du jour, au-dessus du calendrier
    const barre = $(".barre").offsetHeight;
    const dispo = Math.max(320, innerHeight - agora - barre - 2 * marge);
    const w = ecran - 2 * marge;
    let largeur;
    if (w / dispo >= LW / LH) largeur = dispo * LW / LH;          // écran large : hauteur limitante
    else if (w >= 900) largeur = w;                               // écran moins large : la largeur limite
    else largeur = Math.min(dispo * LW / LH, 1300);               // mobile : défilement horizontal
    const cadre = Math.min(largeur, w);
    racine.style.setProperty("--largeur", Math.floor(cadre) + "px");
    // si l'écran est plus haut que le village, le bloc est centré verticalement (même espace en haut et en bas)
    const reste = marge ? Math.max(0, innerHeight - agora - barre - largeur * LH / LW - 2 * marge) : 0;
    racine.style.setProperty("--haut", Math.round(marge + reste / 2) + "px");
    monde.style.width = largeur + "px";
    vue.classList.toggle("defilante", largeur > w + 2);
    if (largeur > w + 2 && !vue.dataset.centre) { vue.scrollLeft = (largeur - w) / 2; vue.dataset.centre = "1"; }
    initNeige();
  }
  addEventListener("resize", dimensionner);

  /* ---------------- Ouverture d'une case ---------------- */
  const dialogue = $("#dialogue");
  const profondeur = div("profondeur", scene);   // flou de profondeur autour de la fenêtre pendant le zoom
  let focusAvant = null;

  async function cliquer(c) {
    const b = BOUTONS.get(c.numero);
    if (!disponible(c) || !(etat.demo || await API.peutOuvrir(c.numero, dateCase(c), reference()))) {
      b.classList.remove("refus"); void b.offsetWidth; b.classList.add("refus");
      notifier(`La case ${c.numero} s'ouvrira le ${formatDate(c)}.`);
      return;
    }
    const premiere = !etat.ouvertes.has(c.numero);
    focusAvant = b;
    etat.occupe = true;   // luge et chien s'effacent pendant l'ouverture
    if (premiere) {
      etat.ouvertes.add(c.numero);
      API.marquerOuverte(c.numero).catch(() => {});
      API.suivi("ouverture", { numero: c.numero });
    }
    // l'étoile (case 24) : à la première ouverture, l'animation finale se joue d'abord, la carte s'ouvre ensuite
    const grandFinal = premiere && c.ouverture.type === "etoile" && !etat.pause;
    if (!grandFinal) rapprocher(c, true);
    const t = etat.pause ? [0, 0] : grandFinal ? [200, 0] : [premiere ? 750 : 300, premiere ? 3700 : 1900];   // on profite de l'animation avant la carte
    if (grandFinal) { deverrouillerFilm(); setTimeout(() => finale(() => afficher(c)), 450); }   // la carte s'ouvre à la fin de la cinématique
    if (premiere) b.classList.add("attente");                // reste fermée pendant le zoom
    // on s'assure que l'habitant est chargé avant d'ouvrir (sinon la porte s'ouvre sur du vide)
    const pret = Promise.all([...b.querySelectorAll(".perso img")].map(i => (i.complete && i.naturalWidth) ? null : (i.decode ? i.decode() : new Promise(r => { i.onload = r; })).catch(() => {})));
    const attendre = (ms) => new Promise(r => setTimeout(r, ms));
    Promise.all([attendre(t[0]), Promise.race([pret, attendre(t[0] + 2500)])]).then(() => {
      b.classList.remove("attente"); majCases();
      if (premiere) magie(c);
    });
    if (!grandFinal) setTimeout(() => afficher(c), t[1]);
  }

  /** Effets d'ouverture : éclat de lumière au sol, paillettes, grelots. */
  function magie(c) {
    const o = c.ouverture, ls = LUMIERES_SOL.get(c.numero);
    ls.classList.remove("eclat"); void ls.offsetWidth; ls.classList.add("eclat");
    const effet = o.effet || c.effet || EFFETS[(c.numero - 1) % EFFETS.length];
    const cx = o.x + o.l / 2, cy = o.y + o.h * 0.5, B = BOUTONS.get(c.numero);
    if (o.type === "cheminee" && B._fumee) B._fumee()?.classList.add("bouchee");
    if (!etat.pause) {
      if (effet === "paillettes") emettre(cx, cy, 22, { vx: [-50, 50], vy: [-110, -30], vie: [1.0, 1.8], r: [1.1, 2.1], dispersion: o.l * 0.35, gravite: 40, couleur: "#ffe6a6", eclat: true });
      else if (effet === "poudreuse") emettre(cx, o.type === "cheminee" ? 143 : o.y + o.h, 30, { vx: [-90, 90], vy: [-170, -50], vie: [0.5, 1.1], r: [1.3, 3.2], dispersion: o.l * 0.4, gravite: 360 });
      else if (effet === "etincelles") emettre(cx, o.y + o.h * 0.3, 16, { vx: [-25, 25], vy: [-60, -20], vie: [1.6, 2.6], r: [0.9, 1.6], dispersion: o.l * 0.5, gravite: -25, couleur: "#fff3c4", eclat: true });
      else if (effet === "onde") {
        const d = Math.max(o.l, o.h) * 1.6, e = placer(div("onde-ouverture", couches.effets), cx - d / 2, cy - d / 2, d, d);
        setTimeout(() => e.remove(), 1600);
        emettre(cx, cy, 8, { vx: [-30, 30], vy: [-70, -20], vie: [0.9, 1.4], r: [1, 1.8], dispersion: o.l * 0.3, gravite: 30, couleur: "#ffe6a6", eclat: true });
      }
    }
    if (etat.son) grelots();
  }

  /* Grelots synthétisés (aucun fichier son), uniquement si l'utilisateur a activé le son */
  let audio = null;
  function grelots() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime + 0.02, sortie = audio.createGain(); sortie.gain.value = 0.12; sortie.connect(audio.destination);
      for (let i = 0; i < 9; i++) {
        const t = t0 + i * 0.085 + Math.random() * 0.03, base = [2093, 2349, 2637, 3136][i % 4] * hasard(0.99, 1.01);
        [1, 2.76, 5.4].forEach((m, j) => {
          const osc = audio.createOscillator(), g = audio.createGain();
          osc.type = "sine"; osc.frequency.value = base * m;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime([0.5, 0.18, 0.07][j], t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t + [0.55, 0.3, 0.15][j]);
          osc.connect(g).connect(sortie); osc.start(t); osc.stop(t + 0.6);
        });
      }
    } catch (e) { /* audio indisponible : on ignore */ }
  }

  function rapprocher(c, oui) {
    scene.classList.toggle("zoome", !!oui && !etat.pause);
    const plans = [["z-ciel", 0.55], ["z-avant", 1.18]].map(([id, f]) => [document.getElementById(id), f]).concat(zBranche ? [[zBranche, 1.3]] : []);
    if (etat.pause || !oui) { monde.style.transform = ""; plans.forEach(([e]) => { if (e) { e.style.transform = ""; e.style.opacity = ""; } }); return; }
    const o = c.ouverture, cx = (o.x + o.l / 2) / LW * 100, cy = (o.y + o.h / 2) / LH * 100;
    monde.style.transformOrigin = `${cx}% ${cy}%`;
    profondeur.style.setProperty("--cx", cx + "%"); profondeur.style.setProperty("--cy", cy + "%");
    // la fenêtre occupe environ 22 % de la largeur visible
    const zoom = Math.max(1.6, Math.min(4.5, 0.22 * LW / o.l, 0.30 * LH / o.h));
    monde.style.transform = `scale(${zoom.toFixed(2)})`;
    // profondeur : le ciel se rapproche moins vite, le premier plan plus vite (il « passe » devant la caméra)
    plans.forEach(([e, f]) => { if (!e) return;
      const total = 1 + (zoom - 1) * f, rel = total / zoom;
      e.style.transformOrigin = `${cx}% ${cy}%`; e.style.transform = `scale(${rel.toFixed(3)})`;
      if (f > 1) e.style.opacity = 0.35; });
  }

  function afficher(c) {
    etat.caseActive = c;
    $(".carte", dialogue).dataset.type = (c.contenu && c.contenu.type) || "";   // thème propre à certaines cartes (grand final)
    // en-tête : pastille de type + case et date (la rubrique ne répète plus le titre)
    const [ico, lib, cls] = window.AventContenus.pastille(c), jour = $("#d-jour");
    jour.replaceChildren();
    const pas = document.createElement("span"); pas.className = "pastille " + cls; pas.textContent = `${ico} ${lib}`;
    jour.append(pas, document.createTextNode(`Case ${c.numero} · ${formatDate(c)}`));
    $("#d-titre").textContent = c.contenu.titre || `Case ${c.numero}`;
    medaillon(c);
    // consigne dans l'en-tête : phrase d'ambiance en clair + consigne en gras
    const ent = window.AventContenus.entete(c), dc = $("#d-consigne");
    dc.replaceChildren();
    if (ent.ambiance) dc.append(document.createTextNode(ent.ambiance + " "));
    // avec un écran de départ, la consigne n'apparaît qu'une fois le jeu lancé (pas deux fois la même explication)
    const avecDepart = !!(c.contenu && c.contenu.depart);
    let st = null;
    if (ent.consigne) { st = document.createElement("strong"); st.textContent = "👉 " + ent.consigne; st.className = "d-rappel" + (avecDepart ? " cache" : ""); dc.append(st); }
    dc.hidden = !ent.ambiance && !ent.consigne;
    const corps = $("#d-corps"); corps.innerHTML = "";
    corps.appendChild(window.AventContenus.rendre(c));
    if (avecDepart && st) corps.querySelector(".q-go")?.addEventListener("click", () => st.classList.remove("cache"), { once: true });
    // la barre « Grand jeu de Noël » rejoint le pied de carte, à côté de « Retour au village »
    const pied = $(".carte-pied"); pied.querySelectorAll(".c-jeu").forEach(x => x.remove());
    const barre = corps.querySelector(".c-jeu"); if (barre) pied.prepend(barre);
    dialogue.classList.add("ouvert"); dialogue.setAttribute("aria-hidden", "false");
    document.body.classList.add("dialogue-ouvert");
    $("#d-fermer").focus();
  }
  /** Médaillon rond : la fenêtre ouverte avec son habitant, en petit. */
  function medaillon(c) {
    const o = c.ouverture, cote = Math.max(o.l, o.h) * 2.3 + 24;
    let x0 = o.x + o.l / 2 - cote / 2, y0 = o.y + o.h * 0.42 - cote / 2;
    x0 = Math.max(0, Math.min(LW - cote, x0)); y0 = Math.max(0, Math.min(LH - cote, y0));
    const m = $("#d-medaillon");
    m.dataset.num = c.numero;
    m.innerHTML = "";
    const v = document.createElement("div"); v.className = "d-medaillon-in";
    v.style.backgroundImage = `url(${CFG.decor.fond})`;
    v.style.backgroundSize = `${LW / cote * 100}% ${LH / cote * 100}%`;
    v.style.backgroundPosition = `${x0 / (LW - cote) * 100}% ${y0 / (LH - cote) * 100}%`;
    const b = BOUTONS.get(c.numero).cloneNode(true);
    b.querySelector(".plaque")?.remove(); b.querySelector(".etiquette-jour")?.remove();
    b.className = b.className.replace(/\b(disponible|fermee|du-jour|refus|attente)\b/g, "") + " medaillon-ouverture";
    b.classList.add("ouverte"); b.removeAttribute("aria-label"); b.tabIndex = -1; b.setAttribute("aria-hidden", "true");
    b.style.left = ((o.x - x0) / cote * 100) + "%"; b.style.top = ((o.y - y0) / cote * 100) + "%";
    b.style.width = (o.l / cote * 100) + "%"; b.style.height = (o.h / cote * 100) + "%";
    v.appendChild(b); m.appendChild(v);
  }
  /** Gros plan de la fenêtre ouverte : cadrage du décor + ouverture + habitant. */
  function vignette(c) {
    const o = c.ouverture, ratio = 16 / 8.5;
    let cw = Math.max(o.l * 3.2, o.h * 2.2 * ratio, 120), ch = cw / ratio;
    let cx0 = o.x + o.l / 2 - cw / 2, cy0 = o.y + o.h * 0.55 - ch / 2;
    cx0 = Math.max(0, Math.min(LW - cw, cx0)); cy0 = Math.max(0, Math.min(LH - ch, cy0));
    const v = document.createElement("div"); v.className = "c-vignette";
    v.style.backgroundImage = `url(${CFG.decor.fond})`;
    v.style.backgroundSize = `${LW / cw * 100}% auto`;
    v.style.backgroundPosition = `${cx0 / (LW - cw) * 100}% ${cy0 / (LH - ch) * 100}%`;
    const b = BOUTONS.get(c.numero).cloneNode(true);
    b.querySelector(".plaque")?.remove();
    b.className = b.className.replace(/\b(disponible|fermee|du-jour|refus|attente)\b/g, "") + " vignette-ouverture";
    b.classList.remove("ouverte"); b.removeAttribute("aria-label"); b.tabIndex = -1; b.setAttribute("aria-hidden", "true");
    b.style.left = ((o.x - cx0) / cw * 100) + "%"; b.style.top = ((o.y - cy0) / ch * 100) + "%";
    b.style.width = (o.l / cw * 100) + "%"; b.style.height = (o.h / ch * 100) + "%";
    v.appendChild(b);
    for (let i = 0; i < 26; i++) { const f = document.createElement("i"); f.style.left = hasard(0, 100) + "%"; f.style.animationDuration = hasard(4, 9).toFixed(1) + "s"; f.style.animationDelay = (-hasard(0, 9)).toFixed(1) + "s"; f.style.setProperty("--t", hasard(2, 5).toFixed(1) + "px"); v.appendChild(f); }
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add("ouverte")));
    return v;
  }

  function fermer() {
    if (!dialogue.classList.contains("ouvert")) return;
    document.querySelectorAll("body > .agrandi").forEach(z => z.remove());   // zone de jeu agrandie déplacée à la racine
    dialogue.classList.remove("ouvert"); dialogue.setAttribute("aria-hidden", "true");
    document.body.classList.remove("dialogue-ouvert");
    $("#d-corps").innerHTML = "";   // arrête vidéos / GIF
    document.querySelectorAll(".carte-pied .c-jeu").forEach(x => x.remove());
    if (etat.caseActive) rapprocher(etat.caseActive, false);
    etat.caseActive = null; etat.occupe = false;
    if (focusAvant) focusAvant.focus({ preventScroll: true });
  }
  $("#d-fermer").addEventListener("click", fermer);
  $("#d-retour").addEventListener("click", fermer);
  dialogue.addEventListener("click", (e) => { if (e.target === dialogue) fermer(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { fermer(); fermerPanneau(); }
    if (e.key === "Tab" && dialogue.classList.contains("ouvert")) {   // piège de focus
      const f = [...dialogue.querySelectorAll("button, a[href], input, textarea, select, iframe, video, [tabindex]:not([tabindex='-1'])")].filter(x => !x.disabled);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  // Au focus clavier d'une case : la rendre visible sur mobile
  couches.cases.addEventListener("focusin", (e) => { if (vue.classList.contains("defilante")) e.target.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); });

  /* ---------------- Liste « Mes cases » ---------------- */
  const panneau = $("#panneau");
  function majListe() {
    const ul = $("#liste-cases"); ul.innerHTML = "";
    CASES.forEach(c => {
      const dispo = disponible(c), ouverte = etat.ouvertes.has(c.numero) && dispo;
      const li = document.createElement("li");
      const b = document.createElement("button"); b.type = "button";
      b.className = "item " + (ouverte ? "ouverte" : dispo ? "disponible" : "fermee");
      b.innerHTML = `<span class="num">${c.numero}</span><span class="txt"><strong>${ouverte ? (c.contenu.titre || "Case " + c.numero) : dispo ? "Disponible" : "Fermée"}</strong><small>${formatDate(c)}</small></span>`;
      b.disabled = !dispo;
      b.addEventListener("click", () => { fermerPanneau(); cliquer(c); });
      li.appendChild(b); ul.appendChild(li);
    });
  }
  function ouvrirPanneau() { panneau.classList.add("ouvert"); panneau.setAttribute("aria-hidden", "false"); $("#btn-liste").setAttribute("aria-expanded", "true"); $("#p-fermer").focus(); }
  function fermerPanneau() { if (!panneau.classList.contains("ouvert")) return; panneau.classList.remove("ouvert"); panneau.setAttribute("aria-hidden", "true"); $("#btn-liste").setAttribute("aria-expanded", "false"); }
  $("#btn-liste").addEventListener("click", () => panneau.classList.contains("ouvert") ? fermerPanneau() : ouvrirPanneau());
  $("#p-fermer").addEventListener("click", fermerPanneau);

  /* ---------------- Pause des animations ---------------- */
  function majPause() {
    document.documentElement.classList.toggle("anim-pause", etat.pause);
    const b = $("#btn-pause");
    b.setAttribute("aria-pressed", etat.pause);
    b.setAttribute("aria-label", etat.pause ? "Relancer les animations" : "Suspendre les animations");
    b.title = b.getAttribute("aria-label");
    b.classList.toggle("en-pause", etat.pause);
    if (etat.pause) ctx.clearRect(0, 0, cv.width, cv.height);
  }
  $("#btn-pause").addEventListener("click", () => { etat.pause = !etat.pause; majPause(); });
  reduit.addEventListener?.("change", () => { etat.pause = reduit.matches; majPause(); });

  /* ---------------- Son (grelots), coupé par défaut ---------------- */
  etat.son = false;
  try { etat.son = localStorage.getItem(CFG.cleStockage + "-son") === "1"; } catch (e) { }
  function majSon() {
    const b = $("#btn-son"); b.setAttribute("aria-pressed", etat.son);
    b.setAttribute("aria-label", etat.son ? "Couper les grelots" : "Activer les grelots"); b.title = b.getAttribute("aria-label");
    b.classList.toggle("actif", etat.son);
  }
  $("#btn-son").addEventListener("click", () => {
    etat.son = !etat.son; majSon();
    try { localStorage.setItem(CFG.cleStockage + "-son", etat.son ? "1" : "0"); } catch (e) { }
    if (etat.son) grelots();
  });
  majSon();

  /* ---------------- Mode démonstration ---------------- */
  const btnDemo = $("#btn-demo"), panDemo = $("#demo");
  /* Mode administrateur : barre de progression, « Mes cases », son, pause et Démo ne sont visibles que pour l'admin.
     On l'active avec ?demo=1 (ou #demo) dans l'adresse, ou par un triple-clic sur le titre (mémorisé le temps de la session). */
  let admin = !!CFG.demo.admin || params.has("demo") || params.has("admin") || location.hash === "#demo" || location.hash === "#admin";
  try { if (sessionStorage.getItem("avent-admin") === "1") admin = true; } catch (e) { }
  const majAdmin = () => { document.documentElement.classList.toggle("admin", admin); btnDemo.hidden = !admin; };
  majAdmin();
  $("#titre").addEventListener("click", (e) => {
    if (e.detail !== 3) return;
    admin = !admin; try { sessionStorage.setItem("avent-admin", admin ? "1" : "0"); } catch (er) { }
    if (!admin && etat.demo) { etat.demo = false; majDemo(); }
    majAdmin(); notifier(admin ? "Mode administrateur activé." : "Mode administrateur désactivé.");
  });
  const jours = CASES.map(dateCase);
  const curseur = $("#demo-date");
  curseur.max = String(jours.length);   // 0 = avant la 1re case … n = dernière case
  function majDemo() {
    document.documentElement.classList.toggle("mode-demo", etat.demo);
    btnDemo.setAttribute("aria-pressed", etat.demo);
    panDemo.hidden = !etat.demo;
    const v = Number(curseur.value);
    etat.demoDate = v === 0 ? new Date(jours[0].getTime() - 864e5) : jours[v - 1];
    $("#demo-date-txt").textContent = v === 0 ? "Avant le début" : etat.demoDate.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" });
    etat.demoToutOuvrir = $("#demo-tout").checked;
    majCases();
  }
  btnDemo.addEventListener("click", () => { etat.demo = !etat.demo; if (etat.demo && !curseur.dataset.init) { curseur.value = curseur.max; curseur.dataset.init = 1; } majDemo(); });
  curseur.addEventListener("input", majDemo);
  $("#demo-tout").addEventListener("change", majDemo);
  $("#demo-raz").addEventListener("click", async () => { await API.reinitialiser(); etat.ouvertes.clear(); majCases(); majBandeau(); if (cadeauxFinal) { cadeauxFinal.forEach(e => e.remove()); cadeauxFinal = null; } if (constellation) { constellation.remove(); constellation = null; } notifier("Cases refermées."); });
  $("#demo-finale").addEventListener("click", () => finaleEtCarte());

  /* ---------------- Grand final : « conte de Noël » ----------------
     Cinématique de la case 24, au premier clic sur l'étoile (et via « Revoir le final ») :
     la nuit tombe, la caméra s'avance, le traîneau traverse le ciel en semant de la poussière d'étoiles
     et lâche les cadeaux au pied du sapin ; puis, une à une (ding, ding, ding…), des étoiles s'allument
     et dessinent le « A » d'Aliénor. Une étoile filante allume l'étoile du sapin, le Père Noël salue,
     feu d'artifice. Le « A » reste ensuite, discret, dans le ciel du village. */
  const FC = Object.assign({
    legendes: [],           // facultatif : [[début (s), fin (s), "texte"], …]
    voeux: ["Joyeuses fêtes", "et très belle année 2027 !"],   // écrits en lettres dorées dans le ciel, à la fin de la cinématique
    // cinématique en vidéo (dessin animé) : partie 1 = la fillette, le sapin, le traîneau ; partie 2 = la pluie de cadeaux.
    // Les repères sont en secondes dans la partie 1. Si la vidéo ne se lance pas, l'animation en code prend le relais.
    video: { partie1: "assets/video/final-1.mp4", partie2: "assets/video/final-2.mp4", etoiles: 21.0, message: 25.0, finMessage: 30.2, attenteMax: 7,
             constellation: { x: 686, y: 190, hauteur: 340 },   // le « A », en grand au milieu du ciel du film
             voeux: ["Le groupe Aliénor vous souhaite", "de joyeuses fêtes", "et une très belle année 2027 !"],
             fillette: "assets/personnages/fillette-dos.webp", chien: "assets/personnages/chien-dos.webp" },
    cadeaux: null,          // facultatif : 4 images détourées, ex. ["assets/objets/cadeau-1.webp", …]
    // le « A » en étoiles : contours en unités de hauteur (0 = haut, 1 = bas), dessinés dans l'ordre
    // (tracé d'après le « A » du logo Aliénor Ingénierie, au-dessus de l'étoile du sapin)
    constellation: { x: 810, y: 80, hauteur: 155, contours: [
      [[0, 1], [.076, .735], [.155, .469], [.223, .637], [.522, .637], [.416, .318], [.31, 0], [.55, 0], [.662, .333], [.773, .667], [.885, 1], [.66, 1], [.588, .815], [.291, .815], [.357, 1], [0, 1]]
    ] }
  }, (CFG.animations && CFG.animations.finaleConte) || {});

  /* --- Cadeaux au pied du sapin --- */
  const CADEAUX_FINAL = [[-124, 4, "#c0392b", "#f2c14e", "pois"], [-70, 16, "#1f7a45", "#f8f1e0", "rayures"], [-14, 20, "#2c4f8a", "#f2c14e", "etoiles"], [44, 12, "#e3a83c", "#c0392b", "pois"]];
  let cadeauxFinal = null, idCadeau = 0;
  function cadeauSVG(boite, ruban, motif) {
    const id = "cg" + (++idCadeau);
    const motifs = {
      pois: `<g fill="#fff" opacity=".28"><circle cx="10" cy="28" r="1.6"/><circle cx="16" cy="38" r="1.6"/><circle cx="33" cy="27" r="1.6"/><circle cx="38" cy="39" r="1.6"/><circle cx="11" cy="42" r="1.4"/><circle cx="35" cy="33" r="1.3"/></g>`,
      rayures: `<g stroke="#fff" stroke-width="2.2" opacity=".22"><path d="M5 30 L16 21 M5 40 L20 27 M10 46 L20 37 M28 46 L43 33 M28 36 L43 23 M34 46 L43 39"/></g>`,
      etoiles: `<g fill="#f8e7a8" opacity=".55"><path d="M11 29 l1 2.2 2.4.2-1.8 1.6.6 2.3-2.2-1.3-2.2 1.3.6-2.3-1.8-1.6 2.4-.2z"/><path d="M35 37 l1 2.2 2.4.2-1.8 1.6.6 2.3-2.2-1.3-2.2 1.3.6-2.3-1.8-1.6 2.4-.2z"/><path d="M14 40 l.7 1.5 1.6.1-1.2 1 .4 1.6-1.5-.9-1.5.9.4-1.6-1.2-1 1.6-.1z"/></g>`
    };
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs>` +
      `<linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="${boite}"/><stop offset=".7" stop-color="${boite}"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>` +
      `<linearGradient id="${id}r" x1="0" x2="1"><stop offset="0" stop-color="${ruban}"/><stop offset="1" stop-color="${ruban}" stop-opacity=".75"/></linearGradient></defs>` +
      `<rect x="5" y="20" width="38" height="26" rx="2.5" fill="url(#${id}b)"/>` +
      (motifs[motif] || "") +
      `<rect x="5" y="38" width="38" height="8" rx="2" fill="#000" opacity=".12"/>` +
      `<rect x="3" y="14" width="42" height="9" rx="2.5" fill="${boite}"/><rect x="3" y="14" width="42" height="9" rx="2.5" fill="url(#${id}b)" opacity=".6"/>` +
      `<rect x="3" y="21" width="42" height="2" fill="#000" opacity=".18"/>` +
      `<rect x="21" y="14" width="6" height="32" fill="url(#${id}r)"/><rect x="5" y="29" width="38" height="5" fill="url(#${id}r)" opacity=".95"/>` +
      `<path d="M24 14 C17 2 7 5 11 12 C13 15 19 15 24 14 Z" fill="${ruban}"/><path d="M24 14 C31 2 41 5 37 12 C35 15 29 15 24 14 Z" fill="${ruban}"/>` +
      `<path d="M23 13 C18 7 13 8 14 11 C15 13 19 13 23 13 Z" fill="#000" opacity=".2"/><path d="M25 13 C30 7 35 8 34 11 C33 13 29 13 25 13 Z" fill="#000" opacity=".2"/>` +
      `<path d="M23 15 L17 23 L20 22.5 L21 25 L24 15 Z M25 15 L31 23 L28 22.5 L27 25 L24 15 Z" fill="${ruban}" opacity=".9"/>` +
      `<ellipse cx="24" cy="14" rx="3.4" ry="2.8" fill="${ruban}"/><ellipse cx="23" cy="13" rx="1.4" ry=".9" fill="#fff" opacity=".5"/>` +
      `<path d="M6 16 H20" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".45"/><path d="M7 24 V37" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".25"/></svg>`;
  }
  function poserCadeauxFinal(depuis) {
    if (cadeauxFinal) cadeauxFinal.forEach(e => e.remove());
    const base = S.base + 8;
    cadeauxFinal = CADEAUX_FINAL.map(([dx, dy, boite, ruban, motif], k) => {
      const l = 32 + (k % 2) * 6, x = S.sommet[0] + dx, y = base + dy;
      const e = placer(div("cadeau-final", couches.sprites), x - l / 2, y - l, l, l);
      if (FC.cadeaux && FC.cadeaux[k]) { const i = document.createElement("img"); i.src = FC.cadeaux[k]; i.alt = ""; e.appendChild(i); }
      else e.innerHTML = cadeauSVG(boite, ruban, motif);
      e.style.zIndex = Math.round(y);
      if (depuis) {   // tombe depuis le traîneau
        const [sx, sy] = depuis(k);
        e.style.transform = `translate(${((sx - x) / l * 100).toFixed(0)}%, ${((sy - y) / l * 100).toFixed(0)}%) scale(.6) rotate(${k % 2 ? 25 : -20}deg)`;
        e.style.opacity = "0";
        setTimeout(() => { e.classList.add("tombe"); e.style.transform = ""; e.style.opacity = ""; }, 60 + k * 200);
        setTimeout(() => emettre(x, y, 8, { vx: [-60, 60], vy: [-80, -20], vie: [0.4, 0.8], r: [1.2, 2.6], dispersion: 10, gravite: 260 }), 1000 + k * 200);
      }
      return e;
    });
  }

  /* --- La constellation : une étoile par sommet, reliées dans l'ordre du tracé --- */
  let constellation = null, etoilesCst = [];
  function construireConstellation(instant, parent, cadre) {
    if (constellation) constellation.remove();
    const NS = "http://www.w3.org/2000/svg", C = Object.assign({}, FC.constellation, cadre || {}), H = C.hauteur, PAS = 0.2;
    let graine = 7; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;   // toujours la même constellation
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${LW} ${LH}`); svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "constellation" + (instant ? " souvenir" : "")); svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = `<defs><filter id="cst-halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
    const gT = document.createElementNS(NS, "g"), gE = document.createElementNS(NS, "g");
    gT.setAttribute("class", "cst-traits"); gE.setAttribute("class", "cst-etoiles"); gE.setAttribute("filter", "url(#cst-halo)");
    svg.append(gT, gE);
    const vus = new Map(); let temps = 0; etoilesCst = [];
    const pt = ([u, v]) => {
      const cle = u + "," + v;
      if (vus.has(cle)) return vus.get(cle);
      const p = [C.x + u * H + (alea() - .5) * H * .03, C.y + v * H + (alea() - .5) * H * .03];
      vus.set(cle, p);
      const r = 2.2 + alea() * 1.4, s = r * 3.4, [px, py] = p, d = instant ? -alea() * 3 : temps;
      const e = document.createElementNS(NS, "path");   // étoile à 4 branches
      e.setAttribute("d", `M${px} ${py - s}L${px + s * .2} ${py - s * .2}L${px + s} ${py}L${px + s * .2} ${py + s * .2}L${px} ${py + s}L${px - s * .2} ${py + s * .2}L${px - s} ${py}L${px - s * .2} ${py - s * .2}Z`);
      e.setAttribute("class", "cst-etoile");
      e.style.setProperty("--d", d.toFixed(2) + "s"); e.style.setProperty("--s", (1.6 + alea() * 2.4).toFixed(2) + "s");
      gE.appendChild(e);
      etoilesCst.push({ x: px, y: py, e, d: temps });
      temps += PAS;
      return p;
    };
    C.contours.forEach(contour => {
      for (let k = 0; k < contour.length - 1; k++) {
        const a = pt(contour[k]), b = pt(contour[k + 1]);
        const l = document.createElementNS(NS, "line");
        l.setAttribute("x1", a[0].toFixed(1)); l.setAttribute("y1", a[1].toFixed(1)); l.setAttribute("x2", b[0].toFixed(1)); l.setAttribute("y2", b[1].toFixed(1));
        l.setAttribute("pathLength", "1"); l.setAttribute("class", "cst-trait");
        l.style.setProperty("--d", (instant ? 0 : Math.max(0, temps - PAS)).toFixed(2) + "s");   // le trait part de l'étoile précédente
        gT.appendChild(l);
      }
    });
    if (parent) parent.appendChild(svg); else scene.insertBefore(svg, couches.sprites);
    constellation = svg;
    return temps;   // durée du tracé
  }
  function effacerConstellation() {
    const c = constellation; if (!c) return;
    constellation = null; c.classList.add("efface"); setTimeout(() => c.remove(), 2600);
  }
  /** « Ding » de célesta : la note monte d'une étoile à l'autre (gamme pentatonique). */
  const NOTES = [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520];
  function ding(k, fort) {
    if (!etat.son) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime + 0.01, f = NOTES[k % NOTES.length] * (k >= NOTES.length ? 2 : 1) / (fort ? 2 : 1);
      [[1, .5, 1.4], [3, .08, .5], [4.2, .04, .3]].forEach(([m, v, duree]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "sine"; o.frequency.value = f * m;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (fort ? 0.16 : 0.1), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duree * (fort ? 2 : 1));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + duree * 2 + 0.1);
      });
    } catch (e) { /* audio indisponible */ }
  }

  /* --- La cinématique --- */
  let spectacle = null;   // { passer() } pendant la cinématique
  function finale(apres) {
    const suite = typeof apres === "function" ? apres : () => {};
    if (spectacle) spectacle.passer();
    if (FC.video && FC.video.partie1 && !etat.pause && !reduit.matches) return finaleVideo(suite);
    return finaleCode(suite);
  }

  /** Pluie de cadeaux sur tout le village (n paquets, à partir de « debut » secondes). */
  function pluieDeCadeaux(T, anims, debut, n) {
    const COULEURS = [["#c0392b", "#f2c14e"], ["#1f7a45", "#f8f1e0"], ["#2c4f8a", "#f2c14e"], ["#e3a83c", "#c0392b"], ["#8e2b3a", "#f8f1e0"], ["#f3e6cf", "#c0392b"]];
    const MOTIFS = ["pois", "rayures", "etoiles", ""];
    for (let k = 0; k < n; k++) T(() => {
      const l = hasard(34, 62), x = hasard(30, LW - 30), [boite, ruban] = COULEURS[k % COULEURS.length];
      const e = placer(div("cadeau-pluie", couches.effets), x - l / 2, -l * 1.2, l, l);
      e.innerHTML = cadeauSVG(boite, ruban, MOTIFS[k % MOTIFS.length]);
      const r0 = hasard(-40, 40), r1 = r0 + hasard(-160, 160), fin = hasard(LH * 0.62, LH * 0.9), dx = hasard(-60, 60);
      const a = e.animate([
        { top: pctY(-l * 1.2), left: pctX(x - l / 2), transform: `rotate(${r0}deg)`, opacity: 1 },
        { top: pctY(fin - l), left: pctX(x - l / 2 + dx), transform: `rotate(${r1}deg)`, opacity: 1, offset: .85 },
        { top: pctY(fin - l * 0.8), left: pctX(x - l / 2 + dx), transform: `rotate(${r1}deg) scale(.8)`, opacity: 0 }
      ], { duration: hasard(2400, 3600), easing: "cubic-bezier(.4, 0, .8, .6)", fill: "forwards" });
      anims.push(a); a.onfinish = () => e.remove();
    }, debut + k * 0.06 + hasard(0, 0.15));
  }

  /* --- Cinématique en vidéo : le dessin animé, puis le A, le message, la pluie de cadeaux et le retour au village (en code) --- */
  let filmsPrecharges = null;
  /** MP4 (H.264) si le navigateur le lit, sinon WebM (VP9). */
  const sourceFilm = (src) => {
    const t = document.createElement("video");
    return (t.canPlayType && t.canPlayType('video/mp4; codecs="avc1.640028"')) ? src : src.replace(/\.mp4$/, ".webm");
  };
  /** Lecteur vidéo « intégré » : muet, lu dans la page (jamais en plein écran natif), sans commandes. */
  function creerVideo(src) {
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = "auto"; v.controls = false;
    ["muted", "playsinline", "webkit-playsinline", "disablepictureinpicture", "disableremoteplayback"].forEach(a => v.setAttribute(a, ""));
    v.setAttribute("controlslist", "nodownload nofullscreen noremoteplayback");
    v.src = sourceFilm(src); v.load();
    return v;
  }
  function prechargerFilm() {
    const V = FC.video; if (!V || filmsPrecharges) return;
    filmsPrecharges = [V.partie1, V.partie2].map(creerVideo);
  }
  /** Au clic (geste de l'utilisateur), on « déverrouille » la lecture : indispensable sur iPhone et certains Android. */
  function deverrouillerFilm() {
    if (!FC.video || etat.pause || reduit.matches) return;
    prechargerFilm();
    filmsPrecharges.forEach(v => { try { const p = v.play(); if (p && p.then) p.then(() => { if (!v._enFilm) { v.pause(); v.currentTime = 0; } }).catch(() => {}); } catch (e) { } });
  }
  function finaleVideo(suite) {
    const V = FC.video, C = FC.constellation;
    const minuteurs = [], T = (fn, s) => minuteurs.push(setTimeout(fn, s * 1000)), anims = [];
    let fini = false, boucle = 0, village = false;
    const libere = !etat.occupe; etat.occupe = true;
    if (cadeauxFinal) { cadeauxFinal.forEach(e => e.remove()); cadeauxFinal = null; }
    document.body.classList.add("en-cinema");
    scene.classList.add("finale", "cinema", "cinema-video");
    scene.style.setProperty("--duree-finale", "60s");
    trTrav = () => dessinerTraineau(null);
    const cine = div("cine film-mode", scene);
    // sur téléphone (village défilant ou écran étroit), le film s'affiche en entier, centré sur fond noir
    const mobile = vue.classList.contains("defilante") || innerWidth < 700;
    if (mobile) { cine.classList.add("plein"); document.body.appendChild(cine); }
    const cadre = document.createElement("div"); cadre.className = "cine-cadre"; cine.appendChild(cadre);
    const [v1, v2] = filmsPrecharges || [creerVideo(V.partie1), creerVideo(V.partie2)];
    filmsPrecharges = null;
    [v1, v2].forEach((v, i) => {
      v._enFilm = true; v.className = "cine-film" + (i ? " cine-film-2" : "");
      v.setAttribute("aria-hidden", "true"); cadre.appendChild(v);
    });
    cine.insertAdjacentHTML("beforeend", `<div class="cine-bande haut"></div><div class="cine-bande bas"></div><button type="button" class="cine-passer">Passer ⏭</button>`);
    requestAnimationFrame(() => requestAnimationFrame(() => cine.classList.add("ouvert")));
    // repli : si le film ne démarre pas (réseau, navigateur), l'animation en code prend le relais
    let demarre = false;
    const repli = () => { if (demarre || fini) return; fini = true; spectacle = null; nettoyer(); if (libere) etat.occupe = false; finaleCode(suite); };
    const secours = setTimeout(repli, (V.attenteMax || 7) * 1000);
    v1.addEventListener("playing", () => { demarre = true; clearTimeout(secours); v1.classList.add("visible"); }, { once: true });
    v1.addEventListener("error", repli, { once: true });
    const p = v1.play(); if (p && p.catch) p.catch(() => { setTimeout(() => { if (!demarre && v1.paused) repli(); }, 1500); });
    // repères dans la partie 1
    const fait = {};
    const repere = (cle, t, fn) => { if (!fait[cle] && v1.currentTime >= t) { fait[cle] = true; fn(); } };
    let voeux = null;
    function suivre() {
      if (fini) return;
      if (demarre && !v1.paused || v1.ended) {
        repere("A", V.etoiles, () => {
          const duree = construireConstellation(false, cadre, V.constellation);
          requestAnimationFrame(() => constellation && constellation.classList.add("allume"));
          etoilesCst.forEach((s, k) => T(() => ding(k), s.d + 0.1));
          T(() => { if (constellation) constellation.classList.add("complete"); ding(0, true); ding(4, true); }, duree + 0.35);
        });
        repere("M", V.message, () => effacerConstellation());
        repere("M2", V.message + 1.1, () => {
          voeux = document.createElement("div"); voeux.className = "cine-voeux trois"; voeux.setAttribute("aria-live", "polite");
          let n = 0;
          (V.voeux || FC.voeux).forEach((ligne) => {
            const pl = document.createElement("p"); pl.className = "cv-ligne";
            [...ligne].forEach(ch => { const sp = document.createElement("span"); sp.textContent = ch; sp.style.animationDelay = (n++ * 0.04).toFixed(3) + "s"; pl.appendChild(sp); });
            voeux.appendChild(pl);
          });
          cadre.appendChild(voeux);
          if (etat.son) grelots();
        });
        repere("F", V.finMessage, () => voeux && voeux.classList.add("part"));
        if (v1.duration && v1.currentTime >= v1.duration - 0.85) repere("P2", 0, () => {
          v2.currentTime = 0; const q = v2.play(); if (q && q.catch) q.catch(() => allerAuVillage());
          v2.classList.add("visible"); setTimeout(() => v1.classList.remove("visible"), 900);
        });
        if (fait.P2 && !village && (v2.ended || (v2.duration && v2.currentTime >= v2.duration - 0.8))) allerAuVillage();
      }
      boucle = requestAnimationFrame(suivre);
    }
    boucle = requestAnimationFrame(suivre);
    // fin : on revient au vrai village (de nuit, caméra serrée sur le sapin), il pleut des cadeaux, la caméra recule
    let fille = null, chien = null;
    function allerAuVillage() {
      if (village || fini) return; village = true;
      if (mobile && vue.classList.contains("defilante")) vue.scrollTo({ left: scene.offsetWidth * (S.sommet[0] / LW) - vue.clientWidth / 2 });
      scene.style.setProperty("--duree-finale", "7.5s"); scene.classList.remove("cinema"); void scene.offsetWidth; scene.classList.add("cinema");
      const ox = S.sommet[0] / LW * 100, oy = (S.base - 60) / LH * 100;
      if (monde.animate && !vue.classList.contains("defilante")) {
        monde.style.transformOrigin = `${ox}% ${oy}%`; cine.style.transformOrigin = `${ox}% ${oy}%`;
        const cles = [{ offset: 0, s: 2.3 }, { offset: .2, s: 2.3 }, { offset: 1, s: 1 }], opts = { duration: 6200, easing: "linear", fill: "forwards" };
        anims.push(monde.animate(cles.map(k => ({ offset: k.offset, transform: `scale(${k.s})`, easing: "ease-in-out" })), opts));
        anims.push(cine.animate(cles.map(k => ({ offset: k.offset, transform: `scale(${1 / k.s})`, easing: "ease-in-out" })), opts));
      }
      if (V.fillette) { fille = placer(div("fn-fille", couches.sprites), S.sommet[0] - 44, S.base + 8, 20, 52); fille.style.backgroundImage = `url(${V.fillette})`; fille.style.zIndex = S.base + 60; }
      if (V.chien) { chien = placer(div("fn-fille", couches.sprites), S.sommet[0] - 20, S.base + 30, 21, 30); chien.style.backgroundImage = `url(${V.chien})`; chien.style.zIndex = S.base + 60; }
      cine.classList.add("au-village");   // le film s'efface sur le village
      pluieDeCadeaux(T, anims, 0.2, 40);
      T(() => poserCadeauxFinal((k) => [S.sommet[0] - 120 + k * 70, -60]), 0.6);
      T(() => cine.classList.remove("ouvert"), 5.4);
      T(() => terminer(false), 6.8);
    }
    function nettoyer() {
      cancelAnimationFrame(boucle); clearTimeout(secours);
      minuteurs.forEach(clearTimeout); anims.forEach(a => { try { a.cancel(); } catch (e) { } });
      [v1, v2].forEach(v => { try { v.pause(); } catch (e) { } });
      effacerConstellation();
      cine.remove();
      [fille, chien].forEach(e => e && e.remove());
      couches.effets.querySelectorAll(".cadeau-pluie, .feu, .filante").forEach(e => e.remove());
      scene.classList.remove("finale", "cinema", "cinema-video"); scene.style.removeProperty("--duree-finale");
      document.body.classList.remove("en-cinema");
      monde.style.transform = "";
    }
    function terminer(saute) {
      if (fini) return; fini = true; spectacle = null;
      nettoyer();
      if (saute || !cadeauxFinal) poserCadeauxFinal(null);
      trTrav = traversee(Tr.duree, Tr.pauseMin, Tr.pauseMax, tempsActif + hasard(Tr.pauseMin, Tr.pauseMax), dessinerTraineau);
      if (libere) etat.occupe = false;
      majBandeau();
      setTimeout(suite, saute ? 250 : 400);
    }
    cine.querySelector(".cine-passer").addEventListener("click", (e) => { e.stopPropagation(); terminer(true); });
    spectacle = { passer: () => terminer(true) };
  }

  /* --- La cinématique en code (secours, ou si la vidéo est désactivée) --- */
  function finaleCode(apres) {
    const suite = typeof apres === "function" ? apres : () => {};
    if (spectacle) spectacle.passer();
    if (etat.son) { grelots(); setTimeout(grelots, 700); }
    if (etat.pause || reduit.matches) {   // version immobile : tout apparaît d'un coup
      construireConstellation(true); poserCadeauxFinal(null);
      etoileSapin.classList.add("embrase"); setTimeout(() => { etoileSapin.classList.remove("embrase"); effacerConstellation(); }, 2500);
      notifier("Joyeux Noël à toutes et à tous !");
      setTimeout(suite, 900); return;
    }
    const minuteurs = [], T = (fn, s) => minuteurs.push(setTimeout(fn, s * 1000));
    const anims = [];
    let fini = false;
    const libere = !etat.occupe; etat.occupe = true;   // luge et chien s'effacent
    if (cadeauxFinal) { cadeauxFinal.forEach(e => e.remove()); cadeauxFinal = null; }   // les cadeaux du sapin n'existent qu'après la cinématique
    document.body.classList.add("en-cinema");
    scene.classList.add("finale", "cinema");
    const C = FC.constellation;
    // bandes noires (et légendes facultatives)
    const cine = div("cine", scene);
    cine.innerHTML = `<div class="cine-bande haut"></div><div class="cine-bande bas"><p class="cine-legende" aria-live="polite"></p></div>` +
      `<button type="button" class="cine-passer">Passer ⏭</button>`;
    requestAnimationFrame(() => requestAnimationFrame(() => cine.classList.add("ouvert")));
    const legende = cine.querySelector(".cine-legende");
    (FC.legendes || []).forEach(([de, a, texte, style]) => {
      T(() => { legende.textContent = texte; legende.className = "cine-legende visible" + (style ? " " + style : ""); }, de);
      T(() => legende.classList.remove("visible"), a);
    });
    // durée totale (traîneau lent, tracé du « A », goutte de lumière, feu d'artifice)
    const nbEtoilesA = new Set(C.contours.flat().map(p => p.join())).size, LF = A.traineauFinal ? A.traineauFinal.l : Tr.l * 1.25, DUREE = 0.6 + ((LW + LF * 1.02 - (C.x + C.hauteur * 0.44)) / (LW + LF * 1.2)) * 8.5 + nbEtoilesA * 0.2 + 0.8 + 8.8;
    scene.style.setProperty("--duree-finale", DUREE.toFixed(1) + "s");
    // la caméra s'avance doucement (les bandes restent fixes : contre-zoom) ; sur mobile, on cadre entre le sapin et le « A »
    const cadreX = (S.sommet[0] + C.x + C.hauteur * 0.5) / 2;
    if (vue.classList.contains("defilante")) vue.scrollTo({ left: scene.offsetWidth * (cadreX / LW) - vue.clientWidth / 2, behavior: "smooth" });
    else if (monde.animate) {
      const ox = cadreX / LW * 100, oy = (C.y - 10) / LH * 100, Z = 1.09;
      monde.style.transformOrigin = `${ox}% ${oy}%`; cine.style.transformOrigin = `${ox}% ${oy}%`;
      const cles = [{ offset: 0, s: 1 }, { offset: .15, s: 1.02 }, { offset: .55, s: Z }, { offset: .85, s: Z }, { offset: 1, s: 1 }];
      const opts = { duration: DUREE * 1000, easing: "linear", fill: "none" };
      anims.push(monde.animate(cles.map(k => ({ offset: k.offset, transform: `scale(${k.s})`, easing: "ease-in-out" })), opts));
      anims.push(cine.animate(cles.map(k => ({ offset: k.offset, transform: `scale(${1 / k.s})`, easing: "ease-in-out" })), opts));
    }
    // la constellation est prête, invisible ; le traîneau va la semer
    const dureeTrace = construireConstellation(false);
    // le traîneau habituel se met de côté pendant le spectacle
    trTrav = () => dessinerTraineau(null);
    // le traîneau traverse le ciel (en passant dans le « A »), sème la poussière d'étoiles et lâche les cadeaux au-dessus du sapin
    const TF = A.traineauFinal, L = TF ? TF.l : Tr.l * 1.25, Hh = TF ? TF.h : L * Tr.h / Tr.l, D = 8.5, t0 = tempsActif + 0.6;
    const grand = TF && TF.attelage ? creerAttelage(TF.attelage, L, Hh, "traineau traineau-ciel") : sprite(Tr.sprite, L, Hh, "traineau traineau-ciel"); grand.style.opacity = 0;
    couches.effets.appendChild(grand);   // devant les fenêtres des cases
    let lache = false;
    const animGrand = (t) => {
      const u = (t - t0) / D;
      if (u < 0 || u > 1) { grand.style.opacity = 0; return; }
      const x = LW + L * 0.6 - u * (LW + L * 1.2), y = C.y + C.hauteur * 0.5 + 95 + 40 * Math.sin(u * Math.PI) - 40 * u;
      if (grand._maj) grand._maj(t); else pose(grand, Math.floor(t / (Tr.cadence || 0.14)));
      poser(grand, x, y, L, Hh, 1, 1, Math.sin(u * 26) * 1.2 + (u - 0.5) * 6);
      grand.style.zIndex = 1400;
      const xArr = x + L * 0.42, yArr = y - Hh * 0.4;
      emettre(xArr, yArr, 3, { vx: [10, 70], vy: [-25, 35], vie: [0.6, 1.3], r: [1.1, 2.8], dispersion: 12, gravite: 25, couleur: Math.random() < .5 ? "#ffd36b" : "#fff6d8", eclat: Math.random() < .4 });
      etoilesCst.forEach(s => { if (!s.seme && xArr < s.x) { s.seme = true; s.e.classList.add("seme"); } });   // la poussière effleure les étoiles
      const xSoute = x + L * 0.3;
      if (!lache && xSoute < S.sommet[0] + 90) { lache = true; poserCadeauxFinal((k) => [xSoute + 10 - k * 14, y - Hh * 0.55 + k * 6]); }
    };
    animateurs.push(animGrand);
    // puis, une à une, les étoiles s'allument (ding !) et dessinent le « A »
    // (les dings commencent quand la poussière du traîneau atteint le milieu du « A »)
    const xMilieuA = C.x + C.hauteur * 0.44, uA = (LW + L * 0.6 + L * 0.42 - xMilieuA) / (LW + L * 1.2), tA = 0.6 + uA * D;
    T(() => constellation && constellation.classList.add("allume"), tA);
    etoilesCst.forEach((s, k) => T(() => ding(k), tA + s.d + 0.1));
    T(() => { if (constellation) constellation.classList.add("complete"); ding(0, true); ding(4, true); }, tA + dureeTrace + 0.35);
    // une goutte de lumière tombe du « A » et allume l'étoile du sapin
    const tF = tA + dureeTrace + 0.8;
    T(() => {
      const x1 = C.x + C.hauteur * 0.44, y1 = C.y + C.hauteur * 0.86, x2 = S.sommet[0], y2 = S.sommet[1] - 12;   // du bas du « A » à l'étoile
      const f = div("filante", couches.effets), lg = 60;
      f.style.width = pctX(lg); f.style.transform = `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
      const de = { left: pctX(x1 - lg), top: pctY(y1) }, a = { left: pctX(x2 - lg), top: pctY(y2) };
      Object.assign(f.style, de);
      anims.push(f.animate([Object.assign({ opacity: 0 }, de), Object.assign({ opacity: 1, offset: .25 }, de), Object.assign({ opacity: 1 }, a)], { duration: 650, easing: "ease-in", fill: "forwards" }));
      T(() => {
        f.remove(); etoileSapin.classList.add("embrase");
        emettre(x2, y2, 40, { vx: [-160, 160], vy: [-170, 60], vie: [0.5, 1.2], r: [1.2, 3.2], dispersion: 6, gravite: 120, couleur: "#ffe08a", eclat: true });
        if (etat.son) grelots();
      }, 0.65);
    }, tF);
    // feu d'artifice
    const salve = (n, retard, cx, cy) => T(() => {
      const f = div("feu", couches.effets);
      for (let i = 0; i < n; i++) {
        const p = document.createElement("i"), a = Math.random() * 6.283, d = hasard(40, 240);
        p.style.setProperty("--dx", Math.cos(a) * d + "px"); p.style.setProperty("--dy", Math.sin(a) * d * 0.8 + "px");
        p.style.setProperty("--c", ["#ffd166", "#ffffff", "#ffe9a8", "#ff6b6b"][i % 4]);
        p.style.animationDelay = hasard(0, 0.4).toFixed(2) + "s"; f.appendChild(p);
      }
      placer(f, cx, cy);
      T(() => f.remove(), 3.2);
    }, retard);
    salve(70, tF + 0.9, S.sommet[0], S.sommet[1]); salve(45, tF + 1.5, S.sommet[0] - 320, 170); salve(45, tF + 2.1, S.sommet[0] + 330, 160);
    // et une pluie de cadeaux sur tout le village
    const COULEURS = [["#c0392b", "#f2c14e"], ["#1f7a45", "#f8f1e0"], ["#2c4f8a", "#f2c14e"], ["#e3a83c", "#c0392b"], ["#8e2b3a", "#f8f1e0"], ["#f3e6cf", "#c0392b"]];
    const MOTIFS = ["pois", "rayures", "etoiles", ""];
    for (let k = 0; k < 44; k++) T(() => {
      const l = hasard(34, 62), x = hasard(30, LW - 30), [boite, ruban] = COULEURS[k % COULEURS.length];
      const e = placer(div("cadeau-pluie", couches.effets), x - l / 2, -l * 1.2, l, l);
      e.innerHTML = cadeauSVG(boite, ruban, MOTIFS[k % MOTIFS.length]);
      const r0 = hasard(-40, 40), r1 = r0 + hasard(-160, 160), fin = hasard(LH * 0.62, LH * 0.9), dx = hasard(-60, 60);
      const a = e.animate([
        { top: pctY(-l * 1.2), left: pctX(x - l / 2), transform: `rotate(${r0}deg)`, opacity: 1 },
        { top: pctY(fin - l), left: pctX(x - l / 2 + dx), transform: `rotate(${r1}deg)`, opacity: 1, offset: .85 },
        { top: pctY(fin - l * 0.8), left: pctX(x - l / 2 + dx), transform: `rotate(${r1}deg) scale(.8)`, opacity: 0 }
      ], { duration: hasard(2400, 3600), easing: "cubic-bezier(.4, 0, .8, .6)", fill: "forwards" });
      anims.push(a); a.onfinish = () => e.remove();
    }, tF + 1.2 + k * 0.06 + hasard(0, 0.15));
    // pour finir : le « A » s'efface et les vœux s'écrivent en lettres dorées dans le ciel
    T(() => {
      effacerConstellation();
      const v = document.createElement("div"); v.className = "cine-voeux"; v.setAttribute("aria-live", "polite");
      let n = 0;
      (FC.voeux || []).forEach((ligne, i) => {
        const p = document.createElement("p"); p.className = "cv-ligne" + (i ? " cv-2" : "");
        [...ligne].forEach(ch => { const s = document.createElement("span"); s.textContent = ch; s.style.animationDelay = (n++ * 0.045).toFixed(3) + "s"; p.appendChild(s); });
        v.appendChild(p);
      });
      cine.appendChild(v);
      if (etat.son) grelots();
    }, tF + 4.4);
    const tFin = tF + 8.8;
    // fin (ou « Passer »)
    function terminer(saute) {
      if (fini) return; fini = true; spectacle = null;
      minuteurs.forEach(clearTimeout); anims.forEach(a => { try { a.cancel(); } catch (e) { } });
      const i = animateurs.indexOf(animGrand); if (i >= 0) animateurs.splice(i, 1);
      grand.remove();
      couches.effets.querySelectorAll(".filante, .feu, .cadeau-pluie").forEach(e => e.remove());
      if (saute) poserCadeauxFinal(null);
      effacerConstellation();   // le « A » s'efface : il ne reste pas dans le ciel
      cine.classList.remove("ouvert"); setTimeout(() => cine.remove(), 700);
      scene.classList.remove("finale", "cinema"); document.body.classList.remove("en-cinema");
      etoileSapin.classList.remove("embrase");
      trTrav = traversee(Tr.duree, Tr.pauseMin, Tr.pauseMax, tempsActif + hasard(Tr.pauseMin, Tr.pauseMax), dessinerTraineau);
      if (libere) etat.occupe = false;
      majBandeau();
      setTimeout(suite, saute ? 250 : 500);
    }
    cine.querySelector(".cine-passer").addEventListener("click", (e) => { e.stopPropagation(); terminer(true); });
    T(() => terminer(false), tFin);
    spectacle = { passer: () => terminer(true) };
  }
  document.addEventListener("keydown", (e) => { if (spectacle && e.key === "Escape") spectacle.passer(); });
  /** Rejoue la cinématique, puis ouvre la carte de la case 24 (bouton démo, « Revoir le final »). */
  function finaleEtCarte() {
    const c = CASES[CASES.length - 1];
    focusAvant = BOUTONS.get(c.numero) || focusAvant;
    etat.occupe = true;
    finale(() => afficher(c));
  }
  document.addEventListener("avent:revoir-final", () => { deverrouillerFilm(); fermer(); setTimeout(finaleEtCarte, 400); });

  /* ---------------- Écran d'accueil ----------------
     Affiché à la première visite (mémorisé dans le navigateur), puis via le bouton « Des cadeaux à gagner ! ». */
  const AC = CFG.accueil, accueil = $("#accueil");
  let focusAvantAccueil = null;
  function ouvrirAccueil() {
    if (!AC || !accueil) return;
    $("#ac-titre").textContent = AC.titre; $("#ac-intro").textContent = AC.intro;
    $("#ac-jeu-titre").textContent = AC.jeuTitre; $("#ac-jeu-texte").textContent = AC.jeuTexte;
    $("#ac-etapes").replaceChildren(...AC.etapes.map(t => { const li = document.createElement("li"); li.textContent = t; return li; }));
    $("#ac-note").textContent = AC.note;
    $("#ac-go").textContent = caseDuJour() ? AC.bouton : AC.boutonSansCase;
    focusAvantAccueil = document.activeElement;
    accueil.hidden = false; requestAnimationFrame(() => accueil.classList.add("ouvert"));
    $("#ac-go").focus();
  }
  function fermerAccueil() {
    if (!accueil || accueil.hidden) return;
    accueil.classList.remove("ouvert"); setTimeout(() => { accueil.hidden = true; }, 300);
    try { localStorage.setItem("avent-accueil-vu", "1"); } catch (e) { }
    if (focusAvantAccueil && focusAvantAccueil.focus) focusAvantAccueil.focus({ preventScroll: true });
  }
  if (accueil) {
    $("#ac-fermer").addEventListener("click", fermerAccueil);
    accueil.addEventListener("click", (e) => { if (e.target === accueil) fermerAccueil(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !accueil.hidden) fermerAccueil(); });
    $("#ac-go").addEventListener("click", () => { const c = caseDuJour(); fermerAccueil(); if (c) setTimeout(() => cliquer(c), 350); });
    $("#btn-jeu").addEventListener("click", ouvrirAccueil);
  } else { const bj = $("#btn-jeu"); if (bj) bj.hidden = true; }

  /* ---------------- Bandeau en haut du village, selon la date ----------------
     24 décembre : vœux ; 25 décembre → 3 janvier : annonce des résultats ; à partir du 4 janvier : lien vers les résultats. */
  function remplirBandeau(mf, texte, sous, lien) {
    mf.replaceChildren();
    const cible = lien ? Object.assign(document.createElement("a"), { href: lien, target: "_blank", rel: "noopener" }) : mf;
    cible.append(document.createTextNode(texte || ""));
    if (sous) { const sm = document.createElement("small"); sm.textContent = sous; cible.append(sm); }
    if (lien) mf.append(cible);
  }
  function majBandeau() {
    const mf = $("#message-final"); if (!mf || mf.classList.contains("en-cours")) return;
    const avant = mf.hidden;
    try { remplir(); } finally { if (mf.hidden !== avant) dimensionner(); }
    function remplir() {
      const d = reference(), j = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const b = (CFG.bandeaux || []).find(x => j >= x.du && (!x.au || j <= x.au));
      if (!b) { mf.hidden = true; return; }
      remplirBandeau(mf, b.texte, b.sous, b.lien);
      if (b.flash) { const f = document.createElement("span"); f.className = "flash-badge"; f.textContent = b.flash; mf.prepend(f); }
      mf.classList.toggle("style-pull", b.style === "pull");
      mf.classList.add("reste"); mf.hidden = false;
    }
  }

  /* ---------------- Notifications ---------------- */
  let tNotif;
  function notifier(m) { const n = $("#notif"); n.textContent = m; n.classList.add("visible"); clearTimeout(tNotif); tNotif = setTimeout(() => n.classList.remove("visible"), 3200); }

  /* ---------------- Repères (aide à la configuration) ---------------- */
  if (params.has("reperes") || location.hash === "#reperes") {
    scene.addEventListener("click", (e) => {
      const r = scene.getBoundingClientRect();
      notifier(`x: ${Math.round((e.clientX - r.left) / r.width * LW)}  y: ${Math.round((e.clientY - r.top) / r.height * LH)}`);
    }, true);
    document.documentElement.classList.add("reperes");
  }

  /* ---------------- Démarrage ---------------- */
  (async function demarrer() {
    const majTitre = () => { $("#titre").textContent = innerWidth < 640 && CFG.titreCourt ? CFG.titreCourt : CFG.titre; }; majTitre(); addEventListener("resize", majTitre); $("#sous-titre").textContent = CFG.sousTitre;
    document.querySelector(".bandeau-agora").hidden = !CFG.bandeauAgora;
    try { etat.maintenant = await API.maintenant(); } catch (e) { /* date locale par défaut */ }
    try { (await API.casesOuvertes()).forEach(n => etat.ouvertes.add(n)); } catch (e) { }
    if (etat.ouvertes.has(CASES.length)) poserCadeauxFinal(null);   // le « A » n'apparaît que pendant la cinématique
    if (FC.video && disponible(CASES[CASES.length - 1]) && !etat.ouvertes.has(CASES.length)) prechargerFilm();   // le film est prêt au clic sur l'étoile
    if (etat.demo) { curseur.value = curseur.max; curseur.dataset.init = 1; }
    dimensionner(); majPause(); majDemo();
    requestAnimationFrame((t) => { dernier = t; requestAnimationFrame(boucle); });
    document.documentElement.classList.add("pret");
    let dejaVu = false; try { dejaVu = localStorage.getItem("avent-accueil-vu") === "1"; } catch (e) { }
    if (!dejaVu && !params.has("sansaccueil")) setTimeout(ouvrirAccueil, 900);
  })();
})();
