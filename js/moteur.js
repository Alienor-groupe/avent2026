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
    if (!etat.pause && !document.hidden && !document.body.classList.contains("jeu-actif")) { tempsActif += dt; animateurs.forEach(a => a(tempsActif, dt)); }   // le village se met en pause pendant le jeu de la case 24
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
    const auSapin = /patineuse/.test(p.sprite[0]);   // la fillette : après le grand final, elle quitte la patinoire pour le pied du sapin
    let miroir = 1;
    const foulee = p.foulee || hasard(1.3, 1.9);
    const amp = 0.6 * foulee / p.periode;        // modulation de vitesse (toujours en avançant)
    animateurs.push((t) => {
      if (auSapin) {
        const partie = !!familleSapin;   // elle est désormais au pied du sapin
        if (partie !== (i.style.display === "none")) [i, rf, om].forEach(e => e.style.display = partie ? "none" : "");
        if (partie) return;
      }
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
      if (u === null || familleSapin) { iCh.style.opacity = 0; if (iAs) iAs.style.opacity = 0; omCh.style.opacity = 0; derniereTrace = null; return; }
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
      d.pos = placeEtoile(i); if (d.mien && voeux.mien) voeux.mien.pos = d.pos;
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
    /** les derniers vœux accrochés par les collègues (pour le mur des vœux de la case) */
    derniers: (n) => voeux.autres.filter(d => !(voeux.mien && d.id && d.id === voeux.mien.id)).slice(-(n || 12)).reverse()
      .map(d => ({ texte: LISTE_VOEUX[d.v] || "", s: d.s || "Un collègue" })),
    /** ferme la case et fait briller son étoile dans le sapin du village */
    voirMonEtoile() {
      fermer();
      setTimeout(() => {
        dessinerVoeux(true);
        const e = voeux.couche && voeux.couche.querySelector(".vx-etoile.mien"), d = voeux.mien;
        if (e && d && d.pos) setTimeout(() => bulleVoeu(e, d), 1400);
      }, 700);
    },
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
    if (grandFinal) ecranEtoile(() => finale(() => afficher(c)));   // grand écran de l'étoile, puis la cinématique ; la carte s'ouvre à la fin   // la carte s'ouvre à la fin de la cinématique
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

  /* ---------------- Son : plus de grelots dans le village ; seule la musique du film joue (toujours active) ---------------- */
  etat.son = false;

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
  $("#demo-raz").addEventListener("click", async () => { await API.reinitialiser(); etat.ouvertes.clear(); majCases(); majBandeau(); if (cadeauxFinal) { cadeauxFinal.forEach(e => e.remove()); cadeauxFinal = null; } if (familleSapin) { familleSapin.forEach(e => e.remove()); familleSapin = null; } if (constellation) { constellation.remove(); constellation = null; } notifier("Cases refermées."); });
  $("#demo-finale").addEventListener("click", () => ecranEtoile(finaleEtCarte));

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
    video: { partie1: "assets/video/final-1.mp4", partie2: "assets/video/final-2.mp4", attenteMax: 7,
             musique: "assets/video/musique.mp3", chevauchement: 1.6,   // bande originale, calée sur le film (partie 1 puis partie 2)
             // partie 1 : le Père Noël passe lentement ; dans son sillage, une poussière d'étoiles tombe et dessine le « A »,
             // sans traits, puis les étoiles partent en pluie. Repères en secondes dans la partie 1.
             sillage: { debut: 31.92, pluie: 40.01, eclat: 6.79, zoom: [0.07, 900, 170, 12.29], grelots: null, eclairage: "G3", nuages: "assets/video/masque-nuages.png",
               // une étoile par ligne : x, y (px de la vidéo 1280×720), rayon, période du scintillement, départ de la poussière,
               // hauteur du traîneau, allumage, retard de la pluie, durée de chute, dérive x, chute y (temps relatifs au début)
               etoiles: [[546.9,314.4,0.7,1.62,4.95,224.4,6.13,1.56,0.03,0.57,0,1.2,0.99,[2.08,1.1,0.4,1,4.8,5.3,1,5.6,14.8,1,2.5,28.1,1,-3.7,44.6,1,-10.9,63.5,1,-16.8,84.5,1,-19.9,113.0,0.81,-19.5,137.3,0.65,-18.6,162.7,0.48,-19.6,188.9,0.32,-23.9,215.8,0.15,-31.4,243.3,0]],[553.4,302.4,2.02,1.68,4.8,225.2,5.94,1.7,0.18,0.8,1,1.48,0.79,[2.38,-0.8,0.3,1,-2.8,5.7,1,-1.8,14.0,1,2.3,28.4,1,8.4,46.2,1,13.5,62.4,1,18.6,84.5,1.0,20.7,108.3,0.82,19.7,128.3,0.68,15.4,154.3,0.5,8.7,181.0,0.32,2.8,202.9,0.18,-3.6,230.7,0]],[557.6,292.7,0.57,2.23,4.94,225.8,6.19,1.85,0.21,0.58,1,0.01,0.88,[2.33,1.4,0.3,1,5.7,5.8,1,5.1,14.2,1,-0.5,28.7,1,-7.6,42.8,1,-17.0,63.0,1,-23.6,85.4,0.98,-25.4,104.5,0.83,-23.3,129.7,0.65,-19.4,150.6,0.51,-14.7,177.4,0.33,-13.2,199.5,0.18,-15.9,227.4,0]],[557.9,279.8,2.11,1.86,4.7,225.8,5.97,1.85,0.14,0.72,0,0.38,0.8,[2.62,-1.6,0.2,1,-3.6,4.8,1,4.5,13.8,1,18.0,29.3,1,22.1,45.1,1,16.6,62.9,1,7.8,82.2,1.0,4.7,102.7,0.84,11.7,124.2,0.68,24.4,146.4,0.51,34.2,173.7,0.32,31.7,197.0,0.16,23.4,220.5,0]],[562.7,271.9,0.55,1.75,4.79,226.5,6.05,1.96,-0.22,0.96,0,0.67,0.73,[2.04,0.2,0.3,1,-2.2,4.6,1,-7.7,12.9,1,-11.6,24.5,1,-10.4,38.7,1,-4.3,55.2,1,2.4,73.5,0.99,5.4,93.1,0.82,3.1,114.0,0.65,-1.7,135.9,0.48,-4.2,158.5,0.31,-1.3,181.8,0.14,5.8,205.5,0]],[563.9,258.6,1.49,3.05,4.77,226.6,5.76,1.85,-0.17,0.65,0,0.85,0.74,[2.54,-0.2,0.4,1,9.1,7.1,1,25.2,20.7,1,30.8,39.6,1,21.4,62.6,1,10.7,88.7,1,14.3,117.3,1.0,31.4,147.8,0.83,45.9,179.7,0.66,44.9,212.8,0.5,33.7,246.7,0.33,29.8,281.3,0.16,42.3,316.5,0]],[566.9,248.9,1.34,1.67,4.87,227.0,5.99,2.08,0.08,0.6,0,0.8,0.99,[1.92,0.9,0.2,1,8.6,2.9,1,19.2,8.1,1,25.6,13.3,1,28.6,21.9,1,24.9,31.9,1,19.6,40.2,1,13.5,52.1,0.84,13.0,64.9,0.66,20.0,78.3,0.48,32.1,92.2,0.3,41.3,103.0,0.17,49.5,117.7,0]],[571.0,239.1,2.56,1.99,4.79,227.5,5.75,1.44,0.13,0.77,1,1.46,0.91,[1.83,1.2,0.2,1,4.5,2.6,1,5.2,5.9,1,3.7,12.0,1,1.0,17.7,1,-4.1,26.4,1,-9.5,36.3,0.96,-12.9,44.3,0.81,-15.6,55.6,0.62,-15.8,64.5,0.48,-13.3,76.9,0.29,-9.6,86.4,0.15,-2.8,99.5,0]],[575.6,229.4,0.57,2.84,4.57,228.2,5.86,2.08,-0.06,0.73,1,0.94,0.8,[2.29,-0.0,0.3,1,2.1,4.7,1,8.3,15.9,1,14.9,32.2,1,17.8,48.0,1,17.5,65.9,1,13.4,90.6,1.0,8.6,117.2,0.81,6.8,139.7,0.67,8.4,162.9,0.52,14.5,192.9,0.33,22.3,223.7,0.15,27.1,248.8,0]],[577.9,215.1,0.96,2.39,4.57,228.5,5.81,2.17,-0.21,0.61,1,0.45,0.98,[2.04,2.0,0.4,1,15.1,5.4,1,26.4,15.3,1,25.6,29.1,1,14.7,46.0,1,6.1,65.6,1,10.0,87.2,1.0,24.8,110.6,0.83,38.2,135.4,0.67,39.5,161.4,0.5,30.1,188.2,0.33,22.0,215.9,0.17,26.1,244.1,0]],[581.7,205.1,0.55,1.7,4.52,229.0,5.7,2.16,-0.09,0.7,1,1.43,0.85,[1.71,0.5,0.4,1,5.3,3.6,1,14.5,12.2,1,17.9,21.4,1,15.6,32.5,1,5.7,49.9,1,-1.7,64.5,0.98,-4.8,80.4,0.83,-0.4,103.0,0.62,5.9,121.0,0.47,10.0,139.6,0.32,7.1,165.4,0.12,-0.6,185.3,0]],[585.9,216.1,2.3,1.67,4.59,229.5,5.39,1.78,-0.16,0.73,1,1.19,0.95,[2.38,1.3,0.3,1,8.6,4.9,1,13.8,12.0,1,16.7,24.2,1,14.1,39.4,1,8.1,53.2,1,-2.2,72.0,0.99,-12.3,92.4,0.81,-18.0,109.4,0.66,-20.6,131.5,0.48,-18.3,154.3,0.3,-14.5,173.0,0.16,-10.4,196.7,0]],[590.1,230.7,0.55,3.0,4.5,230.1,5.44,2.16,-0.18,0.8,0,1.01,0.83,[2.29,-0.6,0.3,1,-4.3,4.1,1,-9.1,14.0,1,-9.1,28.4,1,-4.1,42.4,1,3.6,58.1,1,12.6,79.9,0.99,16.4,103.4,0.81,15.7,123.2,0.66,13.9,143.7,0.51,14.9,170.1,0.32,22.1,197.3,0.13,31.1,219.4,0]],[592.5,240.1,0.55,2.74,4.64,230.4,5.5,1.37,-0.09,0.74,0,0.85,0.83,[1.83,-0.8,0.2,1,0.4,2.6,1,5.1,6.0,1,12.6,12.2,1,16.0,17.9,1,15.5,26.8,1,12.2,36.7,0.96,11.1,44.8,0.81,15.0,56.3,0.62,21.4,65.3,0.48,30.8,77.8,0.29,35.4,87.5,0.15,36.3,100.7,0]],[604.1,240.8,2.34,1.27,4.62,231.9,5.8,2.07,0.19,0.94,0,0.9,0.96,[2.38,1.2,0.3,1,7.7,5.6,1,11.8,13.7,1,13.4,27.7,1,11.7,45.1,1,9.9,60.8,1,10.1,82.4,1.0,15.2,105.7,0.82,22.4,125.2,0.67,32.8,150.5,0.5,41.0,176.6,0.32,44.5,198.0,0.17,45.2,225.1,0]],[616.6,241.0,2.3,2.0,4.34,233.6,5.32,1.7,-0.13,0.62,1,0.06,0.88,[1.83,1.9,0.4,1,10.3,5.8,1,15.7,13.2,1,19.0,27.0,1,17.5,39.6,1,10.9,59.2,1,1.9,81.2,0.97,-4.0,99.1,0.83,-7.7,124.4,0.65,-6.5,144.4,0.51,-0.7,172.1,0.32,5.3,193.5,0.18,12.1,222.7,0]],[631.0,239.0,1.68,2.05,4.24,233.7,5.35,0.97,0.13,0.69,1,0.49,0.92,[2.12,-1.3,0.3,1,-9.2,3.8,1,-14.5,10.7,1,-10.9,20.3,1,-0.6,35.3,1,1.5,49.4,1,-4.7,64.8,0.99,-11.8,81.4,0.82,-11.4,98.9,0.66,-1.2,121.8,0.46,4.0,140.9,0.3,0.5,160.4,0.14,-7.3,180.2,0]],[643.9,238.3,1.43,1.47,4.24,233.4,5.28,1.45,-0.2,0.98,1,0.85,0.87,[1.96,-1.7,0.4,1,-8.9,6.3,1,-14.9,17.6,1,-18.3,33.5,1,-18.7,47.9,1,-16.7,69.7,1,-13.3,94.1,1.0,-10.1,120.6,0.83,-9.2,148.9,0.65,-10.8,171.0,0.52,-16.3,201.4,0.35,-25.2,232.9,0.17,-36.0,265.1,0]],[653.5,238.1,1.48,2.24,4.19,233.1,5.37,1.45,0.08,0.71,0,1.29,0.73,[2.46,-0.7,0.3,1,-3.5,5.1,1,-4.1,14.9,1,-3.0,25.6,1,-0.5,41.6,1,2.0,60.0,1,3.0,80.2,0.99,1.3,101.9,0.81,-3.3,124.7,0.64,-10.1,148.4,0.46,-16.3,167.8,0.32,-23.6,192.6,0.15,-29.0,217.7,0]],[649.2,229.4,0.62,2.65,4.14,233.2,4.98,1.07,0.12,0.66,1,1.3,0.88,[2.58,-1.7,0.2,1,-5.0,4.2,1,1.3,12.1,1,12.3,23.0,1,19.3,36.4,1,17.2,51.6,1,9.1,68.2,1,3.3,89.6,0.82,8.5,108.3,0.65,20.2,127.7,0.49,29.8,147.5,0.32,30.8,167.7,0.16,24.2,188.2,0]],[648.3,220.6,2.42,2.56,4.35,233.2,5.51,1.8,0.14,0.88,1,0.52,0.98,[1.79,-1.6,0.3,1,-5.6,4.1,1,-5.1,9.4,1,-1.8,16.5,1,5.1,28.2,1,11.1,42.1,1,12.8,53.7,0.98,11.5,66.2,0.84,6.1,83.9,0.64,-0.1,102.7,0.45,-2.8,117.4,0.3,-2.6,132.5,0.16,2.2,153.2,0]],[640.8,206.1,0.56,1.42,4.13,233.4,5.03,1.68,-0.22,0.75,0,1.36,0.75,[2.62,0.9,0.3,1,-0.2,6.1,1,-7.8,17.8,1,-13.5,37.7,1,-10.0,58.0,1,-4.7,80.9,1,-6.2,105.8,0.98,-14.5,132.2,0.82,-21.6,159.8,0.66,-20.9,188.4,0.49,-15.0,223.6,0.3,-16.0,253.5,0.13,-24.4,283.8,0]],[638.1,198.2,0.65,2.11,4.43,233.5,5.42,1.88,-0.08,0.9,0,0.43,0.99,[2.17,0.0,0.3,1,-6.6,4.9,1,-16.3,13.7,1,-16.1,29.6,1,-4.6,45.4,1,5.7,63.5,1,3.8,88.5,0.97,-4.9,110.2,0.81,-7.2,133.0,0.65,1.9,156.7,0.5,15.3,181.1,0.34,20.5,212.5,0.14,13.6,238.2,0]],[633.9,185.4,1.99,3.15,4.2,233.6,5.11,1.63,-0.23,0.67,0,1.0,0.93,[2.42,0.6,0.3,1,5.7,5.5,1,12.8,16.1,1,18.1,27.6,1,22.1,44.8,1,21.5,64.7,1,17.5,82.0,1,9.2,105.1,0.83,-0.4,129.5,0.66,-8.6,154.9,0.48,-13.1,181.0,0.3,-13.2,202.3,0.16,-9.7,229.3,0]],[630.9,174.0,0.68,2.49,4.34,233.7,5.35,1.31,0.24,0.74,0,0.15,0.79,[1.88,1.9,0.4,1,6.5,6.2,1,5.1,14.2,1,-0.8,28.9,1,-3.9,47.4,1,-0.9,63.4,1,8.0,87.0,0.99,15.3,112.8,0.8,15.9,133.4,0.66,11.6,162.1,0.48,8.8,192.0,0.3,11.7,215.1,0.16,21.1,246.7,0]],[626.5,163.0,0.88,1.38,4.28,233.8,5.29,1.88,0.03,0.6,1,0.47,0.95,[2.21,-2.0,0.2,1,-14.5,2.8,1,-23.7,9.6,1,-17.5,17.3,1,-6.6,26.6,1,-5.3,39.9,1,-17.5,51.8,0.98,-30.3,64.4,0.83,-30.7,81.1,0.63,-20.7,95.1,0.48,-15.0,109.5,0.32,-25.3,128.0,0.12,-39.9,143.0,0]],[627.8,156.4,1.48,2.34,4.3,233.8,5.39,1.93,0.22,0.9,1,1.05,0.75,[1.75,3.2,0.5,1,9.0,4.3,1,5.1,14.5,1,-3.8,25.3,1,-12.7,43.3,1,-10.9,59.0,1,-1.6,76.3,1,14.7,101.5,0.82,21.9,121.8,0.67,19.6,150.3,0.48,12.0,172.5,0.33,5.2,203.3,0.13,8.6,227.0,0]],[622.8,145.0,1.7,2.97,4.48,233.9,5.76,1.2,0.1,0.79,1,1.1,0.73,[2.58,-1.1,0.4,1,3.3,7.2,1,17.3,20.8,1,22.7,39.7,1,12.3,62.7,1,-1.7,88.8,1,-2.6,117.5,1,12.5,154.2,0.81,18.8,186.5,0.65,9.0,219.8,0.48,-5.8,253.9,0.32,-8.2,288.7,0.15,3.5,324.0,0]],[617.7,131.6,0.77,2.97,4.48,233.7,5.38,1.78,0.19,0.55,0,0.07,0.72,[1.79,-1.0,0.2,1,3.6,3.4,1,13.6,7.8,1,23.4,13.6,1,27.9,23.2,1,20.7,34.7,1,12.9,44.2,0.99,8.9,54.5,0.84,14.9,69.1,0.65,30.1,84.6,0.46,40.2,96.7,0.31,44.2,109.1,0.17,38.8,126.1,0]],[616.4,121.1,2.44,2.8,4.46,233.5,5.7,1.74,0.09,0.96,0,0.29,0.93,[2.67,-0.5,0.3,1,0.3,5.5,1,6.0,16.0,1,13.4,33.8,1,14.9,52.0,1,11.5,72.5,1,5.9,99.5,0.97,5.3,123.4,0.81,10.2,148.3,0.65,17.7,174.1,0.48,23.0,200.4,0.32,22.4,232.6,0.13,17.9,259.9,0]],[613.2,111.4,1.56,2.07,4.41,233.1,5.66,2.16,0.21,0.86,0,0.47,0.83,[1.83,-1.8,0.3,1,-11.0,4.5,1,-17.2,10.2,1,-21.0,20.9,1,-19.7,30.7,1,-14.0,45.8,1,-8.4,62.8,0.96,-7.3,76.7,0.81,-12.0,96.3,0.62,-19.5,111.7,0.48,-31.3,133.1,0.29,-38.6,149.7,0.15,-43.0,172.3,0]],[622.6,113.4,2.27,1.43,4.33,233.9,5.32,2.01,-0.22,0.81,1,1.4,0.72,[2.67,1.4,0.3,1,5.6,5.2,1,4.4,15.1,1,-2.1,31.9,1,-6.8,49.2,1,-6.3,68.5,1,2.7,94.0,0.97,14.4,116.6,0.81,24.9,140.2,0.65,30.4,164.5,0.48,29.9,189.4,0.32,25.4,219.9,0.13,23.7,245.6,0]],[636.3,114.5,0.6,1.62,4.42,233.6,5.54,1.65,-0.02,0.99,0,0.07,0.89,[1.75,3.4,0.2,1,12.9,1.9,1,17.6,6.4,1,13.0,11.2,1,1.3,19.1,1,-5.2,26.0,1,-5.2,33.7,1,5.4,44.8,0.81,16.8,53.8,0.66,26.7,66.3,0.46,26.2,76.2,0.32,16.9,89.8,0.12,9.3,100.2,0]],[648.9,113.0,1.78,1.46,4.15,233.2,5.25,2.1,-0.15,0.91,0,0.24,0.82,[1.67,1.4,0.3,1,3.7,2.6,1,2.8,6.9,1,-2.5,15.3,1,-7.5,23.2,1,-11.4,32.4,1,-11.8,46.1,0.97,-7.9,57.4,0.82,-0.9,69.4,0.66,7.7,82.1,0.51,15.8,95.2,0.36,22.8,113.5,0.15,24.1,127.6,0]],[660.3,113.7,1.29,1.4,3.99,232.9,4.92,1.6,-0.05,0.76,1,1.34,0.91,[1.92,-3.5,0.2,1,-13.7,3.0,1,-11.8,8.5,1,-3.0,14.0,1,9.2,23.1,1,11.2,33.6,1,4.2,42.3,1,-9.3,54.8,0.82,-15.7,68.2,0.64,-9.1,82.3,0.46,4.0,97.0,0.28,10.2,108.3,0.14,6.9,123.8,0]],[663.7,124.3,2.01,1.68,4.23,232.8,5.42,1.96,0.04,0.67,1,1.01,0.89,[1.75,-2.1,0.4,1,-5.3,3.7,1,-0.2,12.6,1,7.7,22.0,1,15.0,37.7,1,14.2,51.4,1,9.3,66.5,1,4.0,88.5,0.81,6.0,106.1,0.66,16.4,130.9,0.46,24.9,150.4,0.31,29.1,177.2,0.11,26.0,197.8,0]],[668.3,132.7,2.46,2.2,4.17,232.7,5.33,1.34,-0.01,0.62,0,0.03,0.91,[2.08,2.4,0.3,1,8.6,4.7,1,4.9,13.2,1,-5.6,25.0,1,-13.2,39.6,1,-11.5,56.4,1,-4.4,75.1,1,-2.4,100.5,0.82,-11.5,122.1,0.65,-23.3,144.6,0.49,-28.2,167.9,0.33,-24.0,191.9,0.16,-18.3,216.3,0]],[672.3,144.3,1.67,1.51,3.93,232.6,4.77,1.38,0.22,0.76,0,0.35,0.93,[1.79,1.0,0.4,1,5.3,5.2,1,8.3,11.8,1,10.6,20.7,1,12.2,35.4,1,12.3,52.8,1,11.7,67.4,1.0,10.9,83.0,0.85,10.6,105.3,0.66,12.0,128.9,0.47,14.5,147.3,0.33,18.3,166.3,0.18,25.0,192.2,0]],[676.5,158.7,2.64,1.75,3.93,232.5,4.8,0.93,0.11,0.98,0,1.09,0.87,[2.54,-0.9,0.4,1,-2.3,8.5,1,1.7,24.8,1,8.4,47.3,1,13.6,74.7,1,14.0,105.9,1,9.4,140.1,0.99,3.0,176.5,0.82,-0.9,214.6,0.65,0.5,254.1,0.48,6.3,294.6,0.31,13.0,336.0,0.15,16.4,377.9,0]],[677.9,166.6,0.55,1.29,3.89,232.4,5.05,1.91,0.13,0.82,0,1.15,0.98,[2.0,1.1,0.3,1,1.8,4.7,1,-3.1,13.1,1,-10.8,24.9,1,-16.9,39.5,1,-18.2,56.2,1,-14.4,74.8,0.97,-10.0,89.8,0.84,-5.9,110.8,0.67,-6.7,132.8,0.5,-12.8,155.6,0.33,-21.5,179.2,0.16,-28.2,203.3,0]],[682.7,178.5,1.33,3.13,4.06,232.3,5.26,1.13,0.01,0.64,0,0.63,0.93,[2.58,0.7,0.4,1,7.1,7.7,1,13.8,22.3,1,14.8,42.6,1,8.9,67.3,1,1.1,95.4,1,-2.2,126.1,1,2.9,165.6,0.8,9.9,200.2,0.64,12.4,236.0,0.47,7.8,272.6,0.3,-0.4,310.0,0.14,-5.5,347.9,0]],[683.2,191.3,1.43,2.06,3.99,232.3,4.82,1.51,0.03,0.89,0,1.47,0.89,[1.83,2.3,0.4,1,6.6,5.2,1,3.7,12.0,1,-5.7,24.4,1,-12.7,35.8,1,-15.9,53.5,1,-9.3,73.4,0.95,-0.0,89.6,0.81,11.8,112.5,0.62,16.1,130.5,0.48,13.5,155.5,0.29,7.1,174.9,0.14,-1.0,201.3,0]],[688.4,200.5,0.62,2.48,3.83,232.2,5.06,1.26,-0.16,0.75,0,0.43,0.78,[2.0,-1.2,0.2,1,-5.0,2.7,1,-6.7,7.5,1,-5.7,14.2,1,-2.4,22.6,1,2.6,32.2,1,8.0,42.8,0.97,11.4,51.3,0.84,14.5,63.3,0.67,15.1,75.9,0.5,13.1,89.0,0.33,9.2,102.4,0.16,4.4,116.2,0]],[694.1,211.5,0.86,3.02,3.99,232.0,5.11,1.91,0.14,0.97,1,0.75,0.84,[1.71,0.5,0.3,1,3.2,3.3,1,8.8,11.2,1,13.8,19.6,1,19.0,29.7,1,25.3,45.6,1,28.9,59.0,0.98,31.2,73.5,0.83,32.0,94.2,0.62,31.0,110.6,0.47,28.8,127.7,0.32,24.9,151.3,0.11,21.8,169.5,0]],[694.2,221.9,1.79,2.71,3.82,232.0,4.85,1.85,0.13,0.64,0,1.49,0.99,[2.21,-0.7,0.3,1,0.0,4.6,1,8.3,15.5,1,17.4,27.8,1,24.6,42.7,1,27.1,64.1,1,24.0,83.1,1.0,19.0,103.4,0.85,15.7,130.3,0.65,18.6,152.7,0.5,26.6,175.9,0.34,40.0,205.5,0.15,48.8,229.7,0]],[699.0,236.6,2.24,2.56,3.87,231.5,5.05,1.7,-0.01,0.88,0,0.77,0.79,[2.62,2.6,0.2,1,9.3,4.0,1,-0.3,11.6,1,-13.5,24.5,1,-8.8,37.8,1,-1.3,52.7,1,-8.6,68.9,1.0,-24.2,86.1,0.84,-28.4,104.1,0.67,-20.7,122.6,0.51,-22.7,145.6,0.32,-38.7,165.0,0.16,-48.3,184.8,0]],[704.8,244.7,1.64,1.85,3.94,230.9,5.15,2.12,0.06,0.76,0,1.0,0.93,[2.5,-2.3,0.4,1,-11.7,7.6,1,-12.8,22.0,1,-5.8,42.1,1,2.3,66.4,1,2.9,94.2,1,-6.6,124.5,0.98,-18.3,150.3,0.84,-30.5,183.9,0.67,-33.8,218.8,0.5,-28.6,254.7,0.33,-22.3,291.3,0.16,-23.2,328.5,0]],[709.1,258.5,0.55,1.66,3.71,230.4,4.82,2.11,0.19,0.7,1,0.05,0.78,[2.38,-2.2,0.2,1,-9.5,3.6,1,-7.2,8.8,1,1.4,17.8,1,3.4,29.0,1,-4.1,39.1,1,-17.5,53.0,0.98,-22.9,68.0,0.8,-19.1,80.6,0.66,-13.3,96.8,0.47,-17.8,113.6,0.29,-28.8,127.4,0.15,-41.3,144.8,0]],[713.2,269.6,0.62,2.32,3.76,230.0,4.82,1.62,-0.05,0.89,1,0.45,0.99,[2.54,0.1,0.2,1,-2.2,4.0,1,-8.7,11.7,1,-17.5,22.3,1,-26.0,35.3,1,-31.7,50.0,1,-33.5,66.1,1.0,-31.8,83.3,0.83,-28.4,101.3,0.66,-25.6,119.9,0.5,-25.9,139.1,0.33,-30.3,158.6,0.16,-38.7,178.4,0]],[715.1,277.8,1.61,2.74,3.7,229.8,4.97,1.44,-0.0,0.68,1,1.39,0.72,[2.38,0.7,0.2,1,-2.3,4.8,1,-10.7,11.9,1,-21.1,24.0,1,-22.8,39.0,1,-16.1,52.6,1,-2.5,71.3,1.0,7.2,91.4,0.82,7.4,108.3,0.68,-1.0,130.2,0.5,-10.8,152.7,0.32,-13.1,171.2,0.18,-5.8,194.6,0]],[717.9,290.7,1.23,2.47,3.76,229.5,4.73,1.16,0.11,0.86,1,0.35,0.79,[2.25,-0.3,0.2,1,0.9,3.5,1,6.7,11.9,1,13.0,21.3,1,20.0,35.8,1,23.2,49.1,1,23.5,63.7,1,20.5,83.3,0.81,17.2,99.9,0.66,14.9,121.5,0.47,16.2,139.3,0.32,22.0,162.1,0.12,29.1,180.8,0]],[724.4,302.0,0.84,1.89,3.67,228.8,4.71,1.18,-0.15,0.78,0,1.29,0.98,[2.54,0.9,0.3,1,7.7,5.5,1,14.6,16.1,1,17.3,30.7,1,14.3,48.5,1,7.4,68.7,1,1.1,90.8,0.98,-0.5,114.4,0.81,3.6,139.2,0.64,11.0,164.8,0.47,17.3,191.1,0.31,18.6,217.9,0.14,14.2,245.1,0]],[724.2,313.0,0.86,2.11,3.58,228.8,4.44,1.95,0.1,0.92,1,1.37,0.76,[2.62,-1.9,0.2,1,-9.3,4.4,1,-10.9,12.7,1,-4.3,26.9,1,3.7,41.4,1,8.2,57.7,1,5.8,75.5,0.99,-2.9,94.4,0.83,-13.5,114.1,0.67,-20.3,134.5,0.51,-19.5,159.6,0.31,-12.9,180.9,0.15,-6.2,202.6,0]],[714.7,310.8,1.32,2.36,3.84,229.8,4.98,2.03,-0.18,0.72,0,0.15,0.84,[2.46,0.5,0.4,1,12.3,8.4,1,25.2,24.3,1,24.2,41.6,1,10.6,67.7,1,1.2,97.7,1,9.0,130.7,0.99,24.1,166.0,0.82,27.1,203.2,0.65,14.5,241.7,0.47,4.8,273.3,0.33,7.3,313.7,0.16,22.4,354.7,0]],[704.4,313.5,2.33,2.36,3.97,230.9,4.82,1.99,-0.23,0.98,0,0.5,0.92,[2.04,3.4,0.5,1,14.3,6.4,1,14.1,17.9,1,3.1,34.1,1,-8.0,54.0,1,-8.3,77.0,1,2.8,102.4,0.98,15.3,129.9,0.82,17.9,159.0,0.65,8.6,189.5,0.48,-3.2,221.0,0.31,-5.7,253.5,0.14,4.1,286.7,0]],[694.3,314.3,1.68,2.29,3.82,232.0,5.03,1.67,-0.09,0.91,1,0.12,0.94,[2.54,-1.5,0.4,1,-2.5,8.0,1,6.9,23.2,1,16.6,44.3,1,16.9,70.1,1,9.9,99.3,1,7.3,131.3,0.99,15.5,165.4,0.82,28.3,201.1,0.65,33.9,238.1,0.48,29.7,276.1,0.31,25.0,314.9,0.14,29.9,354.2,0]],[681.7,314.6,0.72,1.26,4.05,232.3,5.19,2.1,-0.14,1.0,0,0.16,0.99,[2.38,1.8,0.2,1,-0.7,3.8,1,-13.1,9.4,1,-24.8,18.9,1,-20.1,30.8,1,-11.0,41.6,1,-10.6,56.3,1.0,-26.5,72.2,0.82,-39.7,85.5,0.67,-41.9,102.8,0.5,-32.3,120.7,0.32,-29.9,135.3,0.17,-42.7,153.8,0]],[677.5,302.4,2.14,2.56,4.03,232.4,5.05,1.43,-0.18,0.58,0,0.33,0.83,[2.04,1.4,0.4,1,8.1,5.7,1,14.2,16.0,1,17.7,30.4,1,17.6,48.2,1,13.9,68.6,1,8.3,91.3,0.98,3.0,115.8,0.81,0.1,141.7,0.64,1.0,168.9,0.47,5.7,197.0,0.3,12.8,225.9,0.13,20.1,255.5,0]],[673.5,288.5,2.73,1.82,4.11,232.6,5.01,1.5,-0.2,0.68,1,0.91,0.81,[2.04,0.5,0.2,1,3.3,2.9,1,6.6,8.2,1,9.4,15.5,1,10.7,24.6,1,9.6,35.1,1,6.2,46.7,0.98,1.0,59.2,0.81,-5.1,72.5,0.64,-11.0,86.4,0.47,-15.5,100.7,0.3,-18.0,115.5,0.13,-18.5,130.7,0]],[666.7,275.0,0.55,2.34,4.17,232.7,5.28,1.88,0.04,0.72,1,1.07,0.99,[2.62,-2.8,0.3,1,-8.9,5.7,1,0.2,16.4,1,13.9,34.8,1,10.0,53.6,1,-6.8,74.7,1,-19.9,97.7,1.0,-17.4,122.1,0.84,-5.7,147.6,0.68,-2.0,174.0,0.51,-18.3,206.5,0.32,-35.4,234.1,0.16,-39.1,262.1,0]],[654.1,274.3,0.56,1.94,4.15,233.1,5.16,1.49,0.08,0.7,0,1.11,0.91,[2.58,2.1,0.4,1,16.9,6.8,1,23.2,19.8,1,14.3,37.8,1,5.9,59.7,1,13.7,84.7,1,31.4,112.0,1,38.8,147.0,0.82,29.9,177.8,0.65,26.1,209.5,0.49,39.1,242.1,0.32,57.1,275.2,0.16,61.6,308.9,0]],[645.2,277.6,0.97,2.86,4.37,233.3,5.2,2.1,-0.0,0.64,1,1.35,0.96,[2.21,-1.4,0.4,1,-6.0,5.4,1,-8.4,18.4,1,-7.2,33.0,1,-3.7,50.6,1,2.0,76.1,1,5.8,98.6,0.99,7.2,122.7,0.84,4.7,154.6,0.64,-0.5,181.2,0.49,-7.7,208.7,0.33,-17.0,243.8,0.14,-22.8,272.6,0]],[629.0,277.1,0.57,1.68,4.39,233.8,5.57,1.77,0.22,0.6,0,1.0,0.78,[2.5,3.4,0.3,1,17.6,5.7,1,14.0,16.5,1,-2.2,31.6,1,-8.0,49.9,1,5.2,70.7,1,19.6,93.5,0.97,18.2,112.8,0.84,3.0,138.0,0.67,-5.9,164.2,0.49,4.6,191.1,0.32,20.8,218.6,0.15,21.0,246.6,0]],[620.1,276.7,0.55,2.85,4.52,234.0,5.41,2.23,0.04,0.55,0,0.39,0.94,[2.17,1.0,0.2,1,5.5,2.7,1,10.4,7.7,1,14.9,16.5,1,16.4,25.4,1,15.9,35.5,1,13.4,49.5,0.97,11.1,61.5,0.81,9.9,74.3,0.66,10.8,87.5,0.5,14.0,101.2,0.34,20.9,118.7,0.14,27.6,133.0,0]],[610.0,275.3,0.69,2.25,4.57,232.7,5.42,2.18,0.09,0.94,1,0.13,0.98,[2.62,1.2,0.4,1,6.7,8.5,1,9.9,24.6,1,9.5,52.1,1,6.7,80.2,1,4.1,111.8,1,4.0,146.2,1.0,7.8,182.7,0.84,15.3,220.9,0.68,24.8,260.4,0.51,35.2,309.0,0.32,40.5,350.3,0.16,42.1,392.3,0]],[613.2,285.6,0.7,2.01,4.53,233.1,5.79,2.05,0.2,0.57,1,0.42,0.97,[1.71,1.2,0.3,1,5.2,2.9,1,10.5,9.8,1,13.7,17.1,1,15.7,25.9,1,15.9,39.8,1,14.0,51.5,0.99,10.2,64.1,0.84,3.0,82.2,0.63,-3.5,96.5,0.48,-10.4,111.4,0.33,-19.0,132.0,0.13,-24.3,147.9,0]],[617.0,301.1,0.59,2.98,4.32,233.6,5.35,2.13,-0.13,0.62,1,1.01,0.85,[2.5,-0.9,0.2,1,-5.5,4.2,1,-8.4,12.2,1,-7.8,23.4,1,-3.5,36.9,1,3.3,52.3,1,10.3,69.2,0.97,14.4,83.5,0.83,16.7,102.2,0.66,15.8,121.6,0.48,13.6,141.5,0.31,12.4,161.9,0.14,14.2,182.6,0]],[620.5,312.6,1.47,1.4,4.3,234.0,5.6,1.94,-0.06,0.77,0,0.66,0.97,[2.33,1.2,0.3,1,5.8,5.6,1,7.0,13.8,1,4.7,27.9,1,0.0,41.7,1,-8.7,61.4,1,-18.9,83.2,0.97,-26.9,101.8,0.83,-35.1,126.3,0.65,-39.4,146.7,0.5,-41.9,172.9,0.32,-42.0,194.3,0.17,-40.9,221.6,0]],[607.0,312.2,1.07,1.23,4.5,232.3,5.33,1.71,0.06,0.76,1,0.22,0.75,[2.38,-1.2,0.4,1,-5.6,8.1,1,-6.0,19.9,1,-2.1,40.3,1,6.0,65.5,1,14.1,88.4,1,23.8,119.8,0.99,30.8,153.6,0.81,33.6,182.0,0.66,34.1,218.7,0.48,32.9,256.7,0.3,32.5,287.7,0.16,34.8,327.1,0]],[596.7,310.5,2.09,1.24,4.68,230.9,5.82,1.59,-0.23,0.7,0,0.64,0.88,[1.92,1.9,0.3,1,8.3,3.9,1,9.9,11.0,1,7.1,18.2,1,0.0,29.9,1,-6.5,43.6,1,-8.4,54.9,1,-5.6,71.2,0.82,1.2,88.6,0.64,7.3,106.9,0.45,8.6,125.9,0.27,5.6,140.6,0.14,-1.6,160.6,0]],[584.0,313.2,0.98,1.2,4.52,229.3,5.38,2.0,-0.03,0.61,1,1.18,0.87,[2.25,-3.6,0.3,1,-17.3,4.4,1,-17.5,14.8,1,-4.2,26.6,1,6.0,44.7,1,-2.3,61.3,1,-17.4,79.5,1,-22.6,103.9,0.81,-11.3,124.6,0.66,1.7,151.5,0.46,-3.5,173.8,0.31,-22.1,202.3,0.12,-28.3,225.5,0]],[572.5,313.1,0.65,1.69,4.78,227.8,5.67,1.33,-0.07,0.66,0,0.13,0.74,[1.71,1.9,0.5,1,8.1,4.3,1,12.5,14.7,1,10.6,25.7,1,5.5,39.0,1,-0.3,59.8,1,-0.1,77.4,0.99,4.6,96.4,0.83,13.7,123.6,0.63,18.0,145.1,0.48,17.8,167.5,0.33,12.1,198.4,0.13,7.8,222.3,0]],[561.6,311.9,1.28,2.01,4.8,226.3,5.78,2.0,-0.25,0.71,0,0.19,0.95,[1.88,-1.2,0.3,1,-5.9,3.6,1,-8.4,8.3,1,-9.4,17.0,1,-8.0,27.8,1,-6.2,37.2,1,-4.3,51.1,1.0,-4.8,66.2,0.82,-7.3,78.3,0.68,-13.3,95.1,0.5,-20.9,112.7,0.32,-26.3,126.2,0.18,-31.7,144.8,0]]] },
             // partie 2 : les étoiles deviennent des cadeaux (tintements) ; la carte de vœux finale est dans la vidéo
             tintements: [],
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
  /** Après le grand final, la fillette et son chien (de dos) restent au pied du sapin, à côté des cadeaux. */
  let familleSapin = null;
  function poserFamilleSapin() {
    const V = FC.video || {};
    if (familleSapin || !V.fillette) return;
    const fille = placer(div("fn-fille famille-sapin", couches.sprites), S.sommet[0] - 50, S.base - 10, 27, 70);
    fille.style.backgroundImage = `url(${V.fillette})`; fille.style.zIndex = S.base + 60; familleSapin = [fille];
    if (V.chien) { const ch = placer(div("fn-fille famille-sapin", couches.sprites), S.sommet[0] - 21, S.base + 21, 28, 40); ch.style.backgroundImage = `url(${V.chien})`; ch.style.zIndex = S.base + 60; familleSapin.push(ch); }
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
    const NS = "http://www.w3.org/2000/svg", C = Object.assign({}, FC.constellation, cadre || {}), H = C.hauteur, PAS = C.pas || 0.2;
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
  /** Le « A » sans traits : chaque étoile naît d'une poussière tombée du traîneau, puis scintille doucement. */
  let etoilesSillage = [];
  function constellationSillage(cadre, SL, retard, T, anims) {
    if (constellation) constellation.remove();
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 1280 720"); svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "constellation sillage"); svg.setAttribute("aria-hidden", "true");
    // halo en dégradé (pas de filtre SVG : beaucoup plus fluide) ; chaque paillette quitte la traînée et monte se poser,
    // en grandissant et en s'allumant — exactement comme dans l'aperçu vidéo
    svg.innerHTML = `<defs><radialGradient id="sl-halo-g"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".55"/><stop offset=".35" stop-color="#ffcf7a" stop-opacity=".18"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>`;
    const gE = document.createElementNS(NS, "g"); svg.append(gE);
    etoilesSillage = [];
    const n = SL.etoiles.length;
    const XA = SL.etoiles.map(e => e[0]), YA = SL.etoiles.map(e => e[1]);
    const xa0 = Math.min(...XA), xa1 = Math.max(...XA), ya0 = Math.min(...YA), ya1 = Math.max(...YA);
    const E0 = (SL.pluie - SL.debut) - .9;   // début de l'illumination du logo (temps relatifs au début du ciel)
    SL.etoiles.forEach(([x, y, r, per, dep, ys, d, rd, gph, gint, pail, pt, pint, kf], k) => {
      const g = document.createElementNS(NS, "g"), b = r * 2.8;
      g.setAttribute("class", "sl-etoile");
      g.innerHTML = `<circle class="sl-halo" cx="${x}" cy="${y}" r="${(r * 3.8 + 2).toFixed(1)}" fill="url(#sl-halo-g)"/><circle class="sl-coeur" cx="${x}" cy="${y}" r="${r}"/><path d="M${x - b} ${y}H${x + b}M${x} ${y - b}V${y + b}"/>`;
      g.style.setProperty("--p", per + "s"); g.style.setProperty("--d", (d - retard).toFixed(2) + "s");
      gE.appendChild(g);
      // la montée : départ sur la traînée (ys), arrivée en douceur (sortie cubique), petit balancement, éclat qui grandit
      const sens = per > 2.2 ? 1 : -1, kfa = [];
      for (let i = 0; i <= 8; i++) {
        const v = i / 8, w = 1 - Math.pow(1 - v, 3);
        kfa.push({ offset: v, transform: `translate(${(Math.sin(v * Math.PI) * 6 * sens).toFixed(2)}px, ${((ys - y) * (1 - w)).toFixed(1)}px) scale(${(.8 + .2 * v).toFixed(3)})`, opacity: i === 0 ? 0 : (.55 + .45 * v).toFixed(3) });
      }
      g.style.transformBox = "fill-box"; g.style.transformOrigin = "center";
      anims.push(g.animate(kfa, { duration: Math.max(300, (d - dep) * 1000), delay: (dep - retard) * 1000, easing: "linear", fill: "both" }));
      etoilesSillage.push({ g, rd, kf });
      // illumination du logo, plus naturelle que la lumière qui « fait le tour » (même calcul que la vidéo)
      const c = g.querySelector(".sl-coeur"), h = g.querySelector(".sl-halo");
      [c, h].forEach(e => { e.style.transformBox = "fill-box"; e.style.transformOrigin = "center"; });
      const pulse = (t0, dur, amp) => {
        const o = { duration: dur * 1000, delay: (t0 - retard) * 1000, easing: "linear" }, ks = [], kh = [];
        if (t0 + dur < retard) return;
        for (let i = 0; i <= 8; i++) { const v = Math.sin(Math.PI * i / 8) ** 2 * amp; ks.push({ offset: i / 8, transform: `scale(${(1 + .55 * v).toFixed(3)})` }); kh.push({ offset: i / 8, transform: `scale(${(1 + .8 * v).toFixed(3)})` }); }
        anims.push(c.animate(ks, o)); anims.push(h.animate(kh, o));
      };
      const mode = SL.eclairage || "G1";
      if (mode === "G1") pulse(E0 + .3 + gph, 1.5, gint * .95);
      else if (mode === "G2") { const p = ((x - xa0) / (xa1 - xa0) + (ya1 - y) / (ya1 - ya0)) / 2; pulse(E0 + .2 + 1.5 * (p + .35) / 1.7 - .45, .9, .95); }
      else { if (pail) pulse(E0 + pt, .35, pint); pulse(E0 + 1.45, .6, .55); }
    });
    if (SL.nuages) { const u = `url(${avecVersion(SL.nuages)})`; svg.style.maskImage = u; svg.style.webkitMaskImage = u; svg.style.maskSize = svg.style.webkitMaskSize = "100% 100%"; svg.style.maskRepeat = svg.style.webkitMaskRepeat = "no-repeat"; }   // le A est derrière les nuages
    cadre.appendChild(svg);
    if (SL.zoom) {   // suit la lente avancée de caméra gravée dans la vidéo, pour que le A reste accroché au ciel
      const [za, zx, zy, zd] = SL.zoom, reste = Math.max(0, zd - retard);
      svg.style.transformOrigin = `${zx / 12.8}% ${zy / 7.2}%`;
      anims.push(svg.animate([{ transform: `scale(${1 + za * Math.min(1, retard / zd)})` }, { transform: `scale(${1 + za})` }],
        { duration: reste * 1000, easing: "linear", fill: "forwards" }));
    }
    requestAnimationFrame(() => svg.classList.add("allume"));
    constellation = svg;
  }
  /** Les étoiles du « A » partent en pluie. */
  function pluieEtoiles(retard, anims) {
    // flocons libres : chaque étoile tombe à sa façon (trajectoire calculée avec la vidéo : vitesse, poussée, balancement propres)
    etoilesSillage.forEach(({ g, rd, kf }) => {
      if (!kf) return;
      const vie = kf[0], keys = [];
      for (let i = 0; i <= 12; i++) keys.push({ offset: i / 12, transform: `translate(${kf[1 + i * 3]}px, ${kf[2 + i * 3]}px)`, opacity: kf[3 + i * 3] });
      anims.push(g.animate(keys, { duration: vie * 1000, delay: (rd - retard) * 1000, easing: "linear", fill: "forwards" }));
    });
  }
  /** Les traits s'effacent, puis les étoiles se détachent une à une et tombent vers la Terre. */
  function detacherConstellation(anims) {
    const c = constellation; if (!c) return;
    c.classList.add("detache");
    const ordre = etoilesCst.slice().sort(() => Math.random() - .5);
    ordre.forEach((s, k) => {
      const e = s.e, dx = hasard(-60, 60), dy = LH - s.y + hasard(60, 160), retard = 450 + k * 110 + hasard(0, 80);
      e.style.animation = "none"; e.style.opacity = "1";
      const a = e.animate([
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        { transform: `translate(${(dx * .25).toFixed(0)}px, ${(dy * .12).toFixed(0)}px) scale(1.15)`, opacity: 1, offset: .35 },
        { transform: `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) scale(.7)`, opacity: .2 }
      ], { duration: hasard(2000, 2600), delay: retard, easing: "cubic-bezier(.5, 0, .9, .55)", fill: "forwards" });
      if (anims) anims.push(a);
    });
  }
  /** « Ding » de célesta : la note monte d'une étoile à l'autre (gamme pentatonique). */
  const NOTES = [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520];
  function ding(k, fort, volume) {
    if (!etat.son) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime + 0.01, f = NOTES[k % NOTES.length] * (k >= NOTES.length ? 2 : 1) / (fort ? 2 : 1);
      [[1, .5, 1.4], [3, .08, .5], [4.2, .04, .3]].forEach(([m, v, duree]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "sine"; o.frequency.value = f * m;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (fort ? 0.16 : 0.1) * (volume || 1), t + 0.005);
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
  // numéro de version du film : il change à chaque nouvelle vidéo, pour que les navigateurs ne gardent pas l'ancienne en mémoire
  const VERSION_FILM = "46";
  const avecVersion = (u) => u + (u.includes("?") ? "&" : "?") + "v=" + VERSION_FILM;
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
    v.src = avecVersion(sourceFilm(src)); v.load();
    return v;
  }
  function prechargerFilm() {
    const V = FC.video; if (!V || filmsPrecharges) return;
    filmsPrecharges = [V.partie1, V.partie2].map(creerVideo);
    if (V.musique && !musiqueFilm) { musiqueFilm = new Audio(avecVersion(V.musique)); musiqueFilm.preload = "auto"; musiqueFilm.volume = .85; }
  }
  let musiqueFilm = null;
  /** Coupe la musique en douceur. */
  function arreterMusique(duree) {
    const a = musiqueFilm; if (!a || a.paused) return;
    const v0 = a.volume, t0 = performance.now(), d = (duree || .8) * 1000;
    const pas = () => { const k = Math.min(1, (performance.now() - t0) / d); a.volume = v0 * (1 - k); if (k < 1) requestAnimationFrame(pas); else { a.pause(); a.volume = .85; } };
    requestAnimationFrame(pas);
  }
  /** Au clic (geste de l'utilisateur), on « déverrouille » la lecture : indispensable sur iPhone et certains Android. */
  function deverrouillerFilm() {
    if (!FC.video || etat.pause || reduit.matches) return;
    prechargerFilm();
    filmsPrecharges.forEach(v => { try { const p = v.play(); if (p && p.then) p.then(() => { if (!v._enFilm) { v.pause(); v.currentTime = 0; } }).catch(() => {}); } catch (e) { } });
    if (musiqueFilm) { try { const p = musiqueFilm.play(); if (p && p.then) p.then(() => { if (!musiqueFilm._enFilm) { musiqueFilm.pause(); musiqueFilm.currentTime = 0; } }).catch(() => {}); } catch (e) { } }
  }
  /** Avant le film : un grand écran de nuit avec l'étoile. On clique sur l'étoile, elle s'embrase, et le film démarre
      (ce clic, juste avant la lecture, garantit le son et la vidéo sur tous les navigateurs ; le plein écran est déjà en place). */
  function ecranEtoile(lancer) {
    if (!FC.video || !FC.video.partie1 || etat.pause || reduit.matches) return lancer();
    prechargerFilm();
    // la caméra s'avance vers l'étoile du sapin et l'amène au centre ; le village s'assombrit autour ;
    // l'étoile (redessinée nette) grandit et rayonne. On clique dessus : elle s'embrase et le film démarre.
    const r = etoileSapin.getBoundingClientRect(), px = r.left + r.width / 2, py = r.top + r.height / 2;
    const cxv = innerWidth / 2, cyv = innerHeight / 2;
    let zoomAnim = null;
    if (monde.animate && !vue.classList.contains("defilante")) {
      const m = monde.getBoundingClientRect(), Z = 2.4;
      monde.style.transformOrigin = `${(px - m.left).toFixed(1)}px ${(py - m.top).toFixed(1)}px`;
      zoomAnim = monde.animate([{ transform: "translate(0px, 0px) scale(1)" }, { transform: `translate(${(cxv - px).toFixed(1)}px, ${(cyv - py).toFixed(1)}px) scale(${Z})` }],
        { duration: 2300, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" });
    }
    const e = document.createElement("div"); e.className = "ecran-etoile zoom";
    e.innerHTML = `<div class="ee-voile" aria-hidden="true"></div><div class="ee-lueur" aria-hidden="true"></div>
      <button type="button" class="ee-etoile" aria-label="Ouvrir l'étoile et lancer le film de Noël">
        <svg viewBox="-200 -200 400 400" aria-hidden="true"><defs>
          <radialGradient id="ee-g"><stop offset="0" stop-color="#fff3cf" stop-opacity=".9"/><stop offset=".25" stop-color="#ffc766" stop-opacity=".45"/><stop offset=".6" stop-color="#ff9a3c" stop-opacity=".12"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
          <linearGradient id="ee-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dc" stop-opacity=".95"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></linearGradient>
          <linearGradient id="ee-o" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#fff2c2"/><stop offset=".55" stop-color="#f3c35a"/><stop offset="1" stop-color="#d8952c"/></linearGradient></defs>
          <circle r="200" fill="url(#ee-g)"/>
          <g class="ee-rayons">${[...Array(16)].map((_, i) => `<path transform="rotate(${i * 22.5})" d="M-${i % 2 ? 2.2 : 4} 0 L0 -${i % 2 ? 120 : 190} L${i % 2 ? 2.2 : 4} 0 Z" fill="url(#ee-r)" opacity="${i % 2 ? .55 : .85}"/>`).join("")}</g>
          <path class="ee-corps" d="${[...Array(10)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 24 : 58; return (i ? "L" : "M") + (rr * Math.cos(a)).toFixed(1) + " " + (rr * Math.sin(a)).toFixed(1); }).join("")}Z" fill="url(#ee-o)" stroke="#fff4cf" stroke-width="1.5" stroke-linejoin="round"/>
          <circle r="9" fill="#fffaf0" opacity=".9"/>
        </svg>
      </button>
      <p class="ee-invite">Cliquez sur l'étoile</p><div class="ee-flash" aria-hidden="true"></div>`;
    document.body.appendChild(e);
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add("visible")));
    e._arreter = () => { if (zoomAnim) { try { zoomAnim.cancel(); } catch (er) { } } monde.style.transformOrigin = ""; };
    const etoile = e.querySelector(".ee-etoile");
    setTimeout(() => etoile.focus({ preventScroll: true }), 2200);
    etoile.addEventListener("click", (ev) => {
      ev.stopPropagation(); if (e.classList.contains("ouvre")) return;
      deverrouillerFilm();             // geste de l'utilisateur : la vidéo et la musique sont autorisées
      e.classList.add("ouvre");        // l'étoile s'embrase, la lumière envahit l'écran puis retombe dans le noir
      setTimeout(lancer, 1250);
    });
  }
  function retirerEcranEtoile() {
    document.querySelectorAll(".ecran-etoile").forEach(e => { e.classList.add("part"); setTimeout(() => { e._arreter && e._arreter(); e.remove(); }, 700); });
  }
  /** Sur ordinateur, le film passe en plein écran (au clic : geste de l'utilisateur), puis on en ressort au retour au village. */
  let pleinEcranFilm = false;
  function pleinEcran() {
    const d = document.documentElement;
    if (document.fullscreenElement || !d.requestFullscreen) return;
    try { d.requestFullscreen({ navigationUI: "hide" }).then(() => { pleinEcranFilm = true; }).catch(() => {}); } catch (e) { }
  }
  function quitterPleinEcran() {
    if (pleinEcranFilm && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    pleinEcranFilm = false;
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
    cine.classList.add("plein"); document.body.appendChild(cine);   // le film couvre tout l'écran (sans le bandeau Agora), sur ordinateur comme sur téléphone
    const cadre = document.createElement("div"); cadre.className = "cine-cadre"; cine.appendChild(cadre);
    const [v1, v2] = filmsPrecharges || [creerVideo(V.partie1), creerVideo(V.partie2)];
    filmsPrecharges = null;
    [v1, v2].forEach((v, i) => {
      v._enFilm = true; v.className = "cine-film" + (i ? " cine-film-2" : "");
      v.setAttribute("aria-hidden", "true"); cadre.appendChild(v);
    });
    cine.insertAdjacentHTML("beforeend", `<div class="cine-bande haut"></div><div class="cine-bande bas"></div><div class="cine-outils"><button type="button" class="cine-son-btn"></button><button type="button" class="cine-son-btn cine-pe-btn"></button><button type="button" class="cine-passer">Passer ⏭</button></div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => { cine.classList.add("ouvert"); document.querySelectorAll(".voile-film").forEach(e => e.remove()); setTimeout(retirerEcranEtoile, 300); }));
    // son : une simple icône à côté de « Passer » (haut-parleur actif / coupé)
    const btnSon = cine.querySelector(".cine-son-btn");
    const majSonFilm = () => {
      const actif = !!musiqueFilm && !musiqueFilm.paused && !musiqueFilm.muted;
      btnSon.innerHTML = actif ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      btnSon.setAttribute("aria-label", actif ? "Couper le son" : "Activer le son"); btnSon.title = btnSon.getAttribute("aria-label");
      btnSon.classList.toggle("coupe", !actif);
    };
    btnSon.addEventListener("click", (e) => {
      e.stopPropagation(); if (!musiqueFilm) return;
      if (musiqueFilm.paused) { musiqueFilm.muted = false; try { musiqueFilm.currentTime = fait.P2 ? (v1.duration - XC) + v2.currentTime : v1.currentTime; } catch (er) { } musiqueFilm.play().then(majSonFilm, majSonFilm); }
      else { musiqueFilm.muted = !musiqueFilm.muted; majSonFilm(); }
    });
    majSonFilm();
    // plein écran à la demande (icône à côté du son)
    const btnPE = cine.querySelector(".cine-pe-btn");
    if (!document.documentElement.requestFullscreen) btnPE.hidden = true;
    const majPE = () => { const pe = !!document.fullscreenElement; btnPE.innerHTML = pe ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      btnPE.setAttribute("aria-label", pe ? "Quitter le plein écran" : "Plein écran"); btnPE.title = btnPE.getAttribute("aria-label"); };
    btnPE.addEventListener("click", (e) => { e.stopPropagation(); if (document.fullscreenElement) quitterPleinEcran(); else pleinEcran(); });
    document.addEventListener("fullscreenchange", majPE); majPE();
    // repli : si le film ne démarre pas (réseau, navigateur), l'animation en code prend le relais
    let demarre = false;
    const repli = () => { if (demarre || fini) return; fini = true; spectacle = null; nettoyer(); quitterPleinEcran(); retirerEcranEtoile(); if (libere) etat.occupe = false; finaleCode(suite); };
    const secours = setTimeout(repli, (V.attenteMax || 7) * 1000);
    if (!musiqueFilm && V.musique) { musiqueFilm = new Audio(avecVersion(V.musique)); musiqueFilm.preload = "auto"; musiqueFilm.volume = .85; }
    v1.addEventListener("playing", () => {
      demarre = true; clearTimeout(secours); v1.classList.add("visible");
      if (musiqueFilm) {
        musiqueFilm._enFilm = true; musiqueFilm.volume = .85; musiqueFilm.muted = false;
        try { musiqueFilm.currentTime = v1.currentTime; const q = musiqueFilm.play(); if (q && q.then) q.then(majSonFilm, majSonFilm); } catch (e) { }
      }
    }, { once: true });
    v1.addEventListener("error", repli, { once: true });
    const p = v1.play(); if (p && p.catch) p.catch(() => { setTimeout(() => { if (!demarre && v1.paused) repli(); }, 1500); });
    // repères dans la partie 1
    const fait = {}, XC = V.chevauchement || 0.85;   // durée du fondu entre les deux parties du film
    const repere = (cle, t, fn) => { if (!fait[cle] && v1.currentTime >= t) { fait[cle] = true; fn(); } };
    let voeux = null;
    function ecrireVoeux() {
      const bloc = document.createElement("div"); bloc.className = "cine-voeux trois fin-film"; bloc.setAttribute("aria-live", "polite");
      let n = 0;
      (V.voeux || FC.voeux).forEach((ligne) => {
        const pl = document.createElement("p"); pl.className = "cv-ligne";
        [...ligne].forEach(ch => { const sp = document.createElement("span"); sp.textContent = ch; sp.style.animationDelay = (n++ * 0.035).toFixed(3) + "s"; pl.appendChild(sp); });
        bloc.appendChild(pl);
      });
      cadre.appendChild(bloc);
      if (etat.son) grelots();
      return bloc;
    }
    function suivre() {
      if (fini) return;
      if (musiqueFilm && musiqueFilm._enFilm && !musiqueFilm.paused && !fait.carte) {   // la musique reste calée sur l'image (puis continue librement sur la carte et les cadeaux)
        const cible = fait.P2 ? (v1.duration - XC) + v2.currentTime : v1.currentTime;
        if (Math.abs(musiqueFilm.currentTime - cible) > 0.35) musiqueFilm.currentTime = cible;
      }
      if (demarre && !v1.paused || v1.ended) {
        if (V.sillage) {
          repere("A", V.sillage.debut, () => constellationSillage(cadre, V.sillage, v1.currentTime - V.sillage.debut, T, anims));
          repere("R", V.sillage.pluie, () => pluieEtoiles(v1.currentTime - V.sillage.pluie, anims));
        }
        if (v1.duration && v1.currentTime >= v1.duration - XC) repere("P2", 0, () => {   // fondu vers la chute des cadeaux pendant que les étoiles tombent encore
          v2.currentTime = 0; const q = v2.play(); if (q && q.catch) q.catch(() => allerAuVillage());
          v2.style.transitionDuration = XC + "s"; v2.classList.add("visible"); setTimeout(() => v1.classList.remove("visible"), XC * 1000 + 100);
          if (constellation) { constellation.style.transition = `opacity ${XC}s ease`; constellation.style.opacity = "0"; }   // le A part avec le ciel
        });
        if (fait.P2) {
          (V.tintements || []).forEach((t, k) => { if (!fait["t" + k] && v2.currentTime >= t) { fait["t" + k] = true; ding(3 + k * 2); } });
        }
        // on reste quelques secondes sur la carte de vœux (pas de fondu au noir), puis retour au village
        if (fait.P2 && !village && !fait.carte && (v2.ended || (v2.duration && v2.currentTime >= v2.duration - 0.05))) { fait.carte = true; setTimeout(sortieDouce, 3000); }
      }
      boucle = requestAnimationFrame(suivre);
    }
    boucle = requestAnimationFrame(suivre);
    // fin : on revient au vrai village (de nuit, caméra serrée sur le sapin), il pleut des cadeaux, la caméra recule
    function sortieDouce() {
      if (village || fini) return;
      if (!pleinEcranFilm || !document.fullscreenElement) return allerAuVillage();
      cine.classList.add("au-noir");                        // le texte s'efface dans le noir…
      setTimeout(() => { quitterPleinEcran(); setTimeout(allerAuVillage, 700); }, 900);   // …on quitte le plein écran à l'abri du noir, puis le village apparaît
    }
    function allerAuVillage() {
      if (village || fini) return; village = true;
      if (mobile && vue.classList.contains("defilante")) vue.scrollTo({ left: scene.offsetWidth * (S.sommet[0] / LW) - vue.clientWidth / 2 });
      scene.style.setProperty("--duree-finale", "7.5s"); scene.classList.remove("cinema"); void scene.offsetWidth; scene.classList.add("cinema");
      const ox = S.sommet[0] / LW * 100, oy = (S.base - 60) / LH * 100;
      if (monde.animate && !vue.classList.contains("defilante")) {
        monde.style.transformOrigin = `${ox}% ${oy}%`;
        const cles = [{ offset: 0, s: 2.3 }, { offset: .2, s: 2.3 }, { offset: 1, s: 1 }], opts = { duration: 6200, easing: "linear", fill: "forwards" };
        anims.push(monde.animate(cles.map(k => ({ offset: k.offset, transform: `scale(${k.s})`, easing: "ease-in-out" })), opts));
      }
      poserFamilleSapin();   // la fillette et son chien, de dos, au pied du sapin (ils y restent)
      cine.classList.add("au-village");   // le film s'efface en fondu sur le village : les cadeaux sont déjà au pied du sapin
      poserCadeauxFinal(null);
      T(() => cine.classList.remove("ouvert"), 4.6);
      T(() => terminer(false), 5.8);
    }
    function nettoyer() {
      cancelAnimationFrame(boucle); clearTimeout(secours);
      minuteurs.forEach(clearTimeout); anims.forEach(a => { try { a.cancel(); } catch (e) { } });
      [v1, v2].forEach(v => { try { v.pause(); } catch (e) { } });
      if (musiqueFilm) { musiqueFilm._enFilm = false; arreterMusique(fait.carte ? 2.5 : .8); }   // fin naturelle : l'accord final s'éteint doucement
      effacerConstellation();
      cine.remove();
      couches.effets.querySelectorAll(".cadeau-pluie, .feu, .filante").forEach(e => e.remove());
      scene.classList.remove("finale", "cinema", "cinema-video"); scene.style.removeProperty("--duree-finale");
      document.body.classList.remove("en-cinema");
      monde.style.transform = "";
    }
    function terminer(saute) {
      if (fini) return; fini = true; spectacle = null;
      nettoyer(); quitterPleinEcran();
      if (saute || !cadeauxFinal) poserCadeauxFinal(null);
      poserFamilleSapin();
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
      poserFamilleSapin();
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
  document.addEventListener("avent:revoir-final", () => { fermer(); ecranEtoile(finaleEtCarte); });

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
    // la fillette, son chien et les cadeaux au pied du sapin n'apparaissent qu'après la cinématique : seulement si le 24 a été ouvert
    // ET que le 24 décembre est vraiment arrivé (une ouverture faite en test avant le 24 ne doit pas les afficher au rechargement)
    if (etat.ouvertes.has(CASES.length) && etat.maintenant >= dateCase(CASES[CASES.length - 1])) { poserCadeauxFinal(null); poserFamilleSapin(); }
    if (FC.video && disponible(CASES[CASES.length - 1])) {   // à partir du 24, le film se charge en arrière-plan : prêt au clic (ou pour le revoir)
      if (!etat.ouvertes.has(CASES.length)) prechargerFilm(); else setTimeout(() => { if (!spectacle) prechargerFilm(); }, 4000);
    }
    if (etat.demo) { curseur.value = curseur.max; curseur.dataset.init = 1; }
    dimensionner(); majPause(); majDemo();
    requestAnimationFrame((t) => { dernier = t; requestAnimationFrame(boucle); });
    document.documentElement.classList.add("pret");
    let dejaVu = false; try { dejaVu = localStorage.getItem("avent-accueil-vu") === "1"; } catch (e) { }
    if (!dejaVu && !params.has("sansaccueil")) setTimeout(ouvrirAccueil, 900);
  })();
})();
