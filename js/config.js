/* =====================================================================
   CALENDRIER DE L'AVENT AGORA — FICHIER DE CONFIGURATION
   ---------------------------------------------------------------------
   C'est le SEUL fichier à modifier pour administrer le calendrier.
   Toutes les coordonnées sont exprimées en pixels de l'illustration
   de référence (1536 × 1024), quelle que soit la taille d'affichage.

   Pour trouver les coordonnées d'une porte ou d'une fenêtre :
   ouvrez la page avec ?reperes=1 : un clic dans le village affiche
   les coordonnées en pixels de l'illustration.
   ===================================================================== */

window.AVENT_CONFIG = {

  /* ---------- Général ---------- */
  titre: "Calendrier de l'Avent d'Aliénor",
  titreCourt: "L'Avent d'Aliénor",   // affiché sur téléphone
  sousTitre: "24 surprises… et des cadeaux à gagner !",
  annee: 2026,
  cleStockage: "agora-avent-2026",      // clé du stockage local (démo)
  bandeauAgora: true,                   // false si la page est déjà intégrée dans AGORA
  lienAgora: "https://alienoring.sharepoint.com/sites/Agora",

  /* ---------- Mode démonstration ---------- */
  demo: {
    bouton: false,         // (le bouton « Démo » n'apparaît qu'en mode administrateur : ?demo=1 ou triple-clic sur le titre)
    admin: false,          // true = version de test : outils admin et bouton « Démo » toujours visibles
    actifParDefaut: false  // ou ajouter ?demo=1 à l'adresse
  },

  /* ---------- Illustration ---------- */
  decor: {
    fond: "assets/decor/fond.jpg",   // illustration du village (vide de personnages)
    largeur: 1672,
    hauteur: 941
  },

  /* ---------- Participation ----------
     Lien du Microsoft Forms « Calendrier de l'Avent d'Aliénor – Je tente ma chance » (une seule question : Case ;
     nom et e-mail enregistrés automatiquement par Forms).
     Laissez vide tant que le formulaire n'est pas créé. */
  formsUnique: "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=jNtNrqaby0uXjV38fCnxZVzhBjJZpE9AniH319EVflBURFAxMkRSVjMwUTBSUDdHTEJMTVkyQkpOOS4u",
  /* Identifiant de la question « Numéro de la case » dans le Forms, pour le préremplissage.
     Dans Forms : « … » › « Obtenir l'URL préremplie », saisir 1 dans la question Case,
     copier le lien : la partie « rXXXXXXXX=1 » donne l'identifiant (ici « rXXXXXXXX »). */
  formsChampCase: "",
  /* Envoi direct SANS ouvrir Forms (astuce Power Automate, gratuite avec Microsoft 365) :
     coller ici l'adresse du déclencheur « Lorsqu'une demande de webhook Teams est reçue »
     (réglé sur « Tout le monde peut déclencher »). Si cette adresse est renseignée,
     le bouton « Je tente ma chance » affiche un petit champ e-mail dans la case
     et envoie la participation sans quitter le calendrier. Sinon, c'est le Forms qui s'ouvre. */
  envoiDirect: "https://script.google.com/macros/s/AKfycbyk5jcWd5ZgUUJNziYTM8swfjJNKVuz0pxldoKR1doRQdJt2A12W6KSdENUEzY5i5Tf/exec",
  // adresses acceptées pour participer (vide = toutes ; le tri se fait dans le tableau de bord)
  domainesAutorises: [],
  // Tirage au sort : toutes les cases donnent droit à une participation (1 par case et par personne)
  tirage: {
    toutesLesCases: true,
    finirLeJeu: false,                   // true = « Je tente ma chance » ne s'active qu'une fois le jeu terminé
    titre: "Grand jeu de Noël",
    accroche: "Une participation par jour : ouvrez la case, cliquez, c'est tout !",
    cloture: "2027-01-04T12:00:00",      // après cette date, le bouton « Je tente ma chance » est désactivé (les textes annoncent le 31 décembre ; marge réelle jusqu'au lundi 4 janvier midi)
    date: "2027-01-04",                  // tirage au sort
    // texte affiché en cliquant sur le petit « i » (une ligne vide = un nouveau paragraphe)
    conditions: "Comment ça marche ?\n\nChaque jour, ouvrez la case et cliquez sur « Je tente ma chance » : c'est votre participation du jour. Le jeu est là pour le plaisir, inutile de le terminer ou d'y rejouer : une seule participation compte par case et par personne.\n\nVous avez oublié un jour ? Vous pouvez rattraper les cases jusqu'au 31 décembre.\n\nTirage au sort le lundi 4 janvier 2027, gagnants annoncés sur Agora. Jeu gratuit, réservé aux collaborateurs du groupe Aliénor.",
    lots: "", reglement: ""
  },

  /* ---------- Écran d'accueil (première visite) ---------- */
  accueil: {
    titre: "Bienvenue au village d'Aliénor !",
    intro: "Du 1er au 24 décembre, une fenêtre du village s'ouvre chaque jour.",
    jeuTitre: "Chaque jour : une surprise + une chance de gagner !",
    jeuTexte: "Derrière chaque fenêtre, une surprise vous attend (un jeu, une recette, une anecdote…) et une participation au grand tirage au sort du Grand jeu de Noël, avec de nombreux cadeaux à gagner. Plus vous venez, plus vous avez de chances !",
    etapes: ["Ouvrez la case du jour", "Découvrez votre surprise", "Cliquez sur « Je tente ma chance »"],
    note: "Oublié un jour ? Rattrapage possible jusqu'au 31 décembre.\nTirage au sort le lundi 4 janvier 2027.",
    bouton: "🎄 Ouvrir la case du jour",
    boutonSansCase: "🎄 Découvrir le village"
  },


  /* ---------- Message du grand final et bandeaux en haut du village ----------
     messageFinal : affiché en grand pendant l'animation de l'étoile (case 24).
     bandeaux     : affichés selon la date du jour (du / au inclus, format AAAA-MM-JJ). */
  messageFinal: { texte: "Joyeuses fêtes et belle année 2027 !", sous: "Résultats du Grand jeu de Noël le lundi 4 janvier sur Agora" },
  bandeaux: [
    { du: "2026-12-24", au: "2026-12-24", texte: "Joyeuses fêtes et belle année 2027 !", sous: "Résultats du Grand jeu de Noël le lundi 4 janvier sur Agora" },
    { du: "2026-12-25", au: "2027-01-03", texte: "🎁 Résultats du Grand jeu de Noël le lundi 4 janvier sur Agora" },
    // le 4 janvier : coller le lien de l'article Agora des résultats dans « lien »
    { du: "2027-01-04", texte: "🎉 Les résultats du Grand jeu de Noël sont en ligne !", sous: "Découvrir les gagnants sur Agora", lien: "" }
  ],

  /* ---------- Les 24 cases (numéro = jour de décembre) ----------
     numero       : numéro affiché = jour de décembre (1 à 24)
     date         : date de déblocage (AAAA-MM-JJ), non nécessairement consécutive
     ouverture    : type "porte" (un battant) ou "fenetre" (deux volets)
                    x, y = coin haut-gauche ; l, h = largeur, hauteur (px de l'illustration)
                    charniere : "gauche" ou "droite" (portes uniquement)
     personnage   : PNG transparent qui apparaît dans l'ouverture une fois ouverte
     personnage2  : 2e pose facultative (alternance → petit « coucou »)
     contenu      :
       type        : "texte" | "image" | "video" | "quiz" | "concours" | "formulaire" | "lien"
       rubrique    : étiquette affichée (Quiz, Défi, Devinette…)
       titre, description
       (en tête : gros plan automatique de la fenêtre ouverte avec son habitant)
       imageJeu    : image ou GIF nécessaire au jeu (photo mystère…), affiché sous le texte
       reponseVeille : réponse du jeu de la veille, affichée en encadré
       participation : true → bouton « Je participe » vers le Forms unique
       lien        : URL (lien, vidéo, règlement…)
       + champs propres au type (questions du quiz…)
     Les passages entre crochets [ ] sont à compléter. */
  cases: [
    { numero: 1, date: "2026-12-01", ouverture: {type: "fenetre",x: 60,y: 362,l: 45,h: 43},
      personnage: "assets/personnages/fillette.png",
      contenu: {
        type: "estimation",
        rubrique: "Estimation à la louche",
        titre: "À la louche !",
        description: "Bienvenue au village !",
        consigne: "Réglez le curseur, puis validez votre estimation.",
        question: "Combien de collaborateurs compte le groupe Aliénor ?",
        min: 0, max: 400, pas: 1, valeur: 152, tolerance: 0.15, unite: "collaborateurs",
        explication: "Le groupe compte exactement 152 collaborateurs, répartis dans 13 villes en France."
      } },
    { numero: 2, date: "2026-12-02", ouverture: {type: "porte",x: 1465,y: 382,l: 35,h: 58,charniere: "gauche"},
      personnage: "assets/personnages/lutin.png",
      contenu: {
        type: "memory",
        rubrique: "Mini-jeu",
        titre: "Le memory des agences",
        description: "Les entités du groupe se cachent derrière ces cartes.",
        consigne: "Retrouvez les 8 paires de logos.",
        paires: 8,
        logos: [
          { img: "assets/logos/alienor_na.webp", nom: "Aliénor Ingénierie", info: "Pessac, Puteaux, Lyon, Toulouse · ingénierie BTP tous corps d'état" },
          { img: "assets/logos/aqciom.webp", nom: "Aqciom", info: "Genilac, Pessac, Paris, Le Tholonet · surfaces commerciales" },
          { img: "assets/logos/aiv.webp", nom: "AIV", info: "Pessac · ingénierie vinicole" },
          { img: "assets/logos/vrd.webp", nom: "VRD Conception", info: "Annecy · VRD et aménagement urbain" },
          { img: "assets/logos/armacerce.webp", nom: "Armacerce", info: "Vierzon · béton armé, charpentes métallique et bois" },
          { img: "assets/logos/actif.webp", nom: "Actif", info: "Le Bourget-du-Lac · luxe et monuments historiques" },
          { img: "assets/logos/ard.webp", nom: "ARD Ingénierie", info: "Le Tholonet · maîtrise d'œuvre et économie" },
          { img: "assets/logos/ceec.webp", nom: "CEEC", info: "Nice · maîtrise d'œuvre et économie" },
          { img: "assets/logos/sigma.webp", nom: "Sigma", info: "Le Tholonet · ingénierie tous corps d'état" }
        ]
      } },
    { numero: 3, date: "2026-12-03", ouverture: {type: "porte",x: 622,y: 445,l: 40,h: 70,charniere: "gauche"},
      personnage: "assets/personnages/mere-noel.png",
      contenu: {
        type: "quiz",
        rubrique: "Chants de Noël",
        titre: "Noël, version cahier des charges",
        description: "Les titres des chants de Noël ont été réécrits… en langage technique.",
        consigne: "Retrouvez le titre original de chacun d'entre eux.",
        depart: { emoji: "🎶", titre: "5 chants de Noël, version cahier des charges", texte: "Pour chaque titre réécrit en langage technique, choisissez le chant original parmi 4 propositions.", bouton: "🎶 C'est parti !" },
        questions: [
          { question: "« Nuit à faible émergence acoustique »", choix: ["Il est né le divin enfant", "Douce nuit", "Vive le vent", "Petit Papa Noël"], bonne: 1, explication: "Douce nuit : l'émergence acoustique, c'est le bruit qui dépasse le bruit ambiant. Ici, aucun." },
          { question: "« Mon résineux conforme »", choix: ["Mon beau sapin", "Les anges dans nos campagnes", "Jingle Bells", "Douce nuit"], bonne: 0, explication: "Mon beau sapin, roi des forêts… et conforme aux normes." },
          { question: "« Vive le flux d'air hivernal »", choix: ["Petit Papa Noël", "Mon beau sapin", "Vive le vent", "Le petit renne au nez rouge"], bonne: 2, explication: "Vive le vent d'hiver ! Débit non mesuré." },
          { question: "« Expression de besoin : vous »", choix: ["Last Christmas", "Let It Snow", "Jingle Bell Rock", "All I Want for Christmas Is You"], bonne: 3, explication: "All I Want for Christmas Is You : un cahier des charges très court." },
          { question: "« Petit ascendant au premier degré, version saisonnière »", choix: ["Petit Papa Noël", "Le petit renne au nez rouge", "Douce nuit", "Vive le vent"], bonne: 0, explication: "Petit Papa Noël : un ascendant au premier degré, c'est un parent." }
        ]
      } },
    { numero: 4, date: "2026-12-04", ouverture: {type: "fenetre",x: 1405,y: 550,l: 55,h: 62},
      personnage: "assets/objets/radio.webp", anim: "notes",
      contenu: {
        type: "fausseinfo",
        rubrique: "Flash info",
        titre: "Le flash info du Pôle Nord",
        description: "Radio Pôle Nord diffuse quatre nouvelles sur Noël dans le monde. Trois sont vraies.",
        consigne: "Cliquez sur la fausse info.",
        infos: [
          { texte: "Au Japon, beaucoup de familles commandent du poulet frit pour le repas de Noël.", vrai: true, detail: "Une tradition née d'une campagne publicitaire dans les années 1970." },
          { texte: "En Norvège, on cache les balais le soir du 24 décembre.", vrai: true, detail: "Pour que les sorcières ne puissent pas s'en servir !" },
          { texte: "Au Canada, la loi interdit d'éteindre ses guirlandes avant le 6 janvier.", vrai: false, detail: "Aucune loi de ce genre : vous pouvez éteindre quand vous voulez." },
          { texte: "En Islande, treize lutins viennent tour à tour pendant les nuits qui précèdent Noël.", vrai: true, detail: "Ce sont les « Jólasveinar », un peu farceurs." }
        ]
      } },
    { numero: 5, date: "2026-12-05", ouverture: {type: "fenetre",x: 395,y: 195,l: 33,h: 40},
      personnage: "assets/objets/chocolat.webp", anim: "vapeur",
      contenu: {
        type: "recette",
        rubrique: "Week-end gourmand",
        titre: "Le chocolat chaud du week-end",
        description: "C'est samedi : on ralentit avec un vrai chocolat chaud.",
        consigne: "Cochez les ingrédients au fur et à mesure, ou téléchargez la fiche.",
        recette: "Chocolat chaud à l'ancienne", image: "assets/objets/chocolat.webp", icone: "bougie",
        temps: "10 min", parts: "4 tasses",
        ingredients: ["1 litre de lait entier", "150 g de chocolat noir", "2 c. à soupe de sucre", "1 bâton de cannelle", "1 pincée de sel", "Crème fouettée (facultatif)"],
        etapes: ["Faire chauffer le lait avec la cannelle, sans bouillir.", "Hors du feu, ajouter le chocolat en morceaux et le sucre.", "Fouetter vivement jusqu'à ce que ce soit bien mousseux.", "Ajouter une pincée de sel et remettre 2 minutes sur feu doux.", "Servir bien chaud, avec de la crème fouettée."],
        pdf: "assets/recettes/chocolat-chaud.pdf"
      } },
    { numero: 6, date: "2026-12-06", ouverture: {type: "fenetre",x: 1167,y: 402,l: 45,h: 38},
      personnage: "assets/personnages/pere-noel.png",
      contenu: {
        type: "texte",
        rubrique: "Le saviez-vous ?",
        titre: "Bonne fête, saint Nicolas !",
        label: "Le saviez-vous ?",
        image: "assets/personnages/pere-noel-sourire.webp",
        description: "Saint Nicolas a vraiment existé : il était évêque de Myre, dans l'actuelle Turquie, au IVe siècle. Patron des écoliers et de la Lorraine, il passe dans la nuit du 5 au 6 décembre déposer pain d'épices et mandarines chez les enfants sages, dans l'Est de la France, en Belgique ou aux Pays-Bas… accompagné du Père Fouettard pour les autres !\n\nEt c'est son nom néerlandais, Sinterklaas, qui a donné « Santa Claus » : le Père Noël américain."
      } },
    { numero: 7, date: "2026-12-07", ouverture: {type: "fenetre",x: 292,y: 580,l: 46,h: 65},
      personnage: "assets/personnages/chien.png",
      contenu: {
        type: "zoom",
        rubrique: "Photo mystère",
        titre: "Les villes mystères",
        description: "Le groupe est présent dans 13 villes en France… et au Maroc ! Saurez-vous reconnaître nos villes en photo ?",
        consigne: "Trouvez la ville de chaque photo. Une bonne réponse du premier coup vaut 3 étoiles, chaque erreur en coûte une.",
        photos: true,
        niveaux: [1, 1, 1, 1],   // photos affichées en entier, sans zoom (sinon : [3.2, 2.2, 1.5, 1])
        manches: [   // x, y : point de départ du zoom (en % de la photo)
          { image: "assets/jeux/ville-pessac.webp", x: 56, y: 47, choix: ["Lyon", "Pessac", "Toulouse", "Puteaux"], bonne: 1,
            bravo: "C'est Pessac ! Ici travaillent Aliénor Ingénierie NA, AIV, Aliénor AMO et Aqciom." },
          { image: "assets/jeux/ville-montaigu.webp", x: 20, y: 44, choix: ["Vierzon", "Genilac", "Le Bourget-du-Lac", "Montaigu-Vendée"], bonne: 3,
            bravo: "C'est Montaigu-Vendée et ses remparts ! Kypseli y est installée." },
          { image: "assets/jeux/ville-casablanca.webp", x: 70, y: 66, choix: ["Casablanca", "Nice", "Lyon", "Le Tholonet"], bonne: 0,
            bravo: "C'est Casablanca et son tramway ! Aliénor Ingénierie Africa y est installée." },
          { image: "assets/jeux/ville-mystere.webp", x: 48, y: 42, choix: ["Le Bourget-du-Lac", "Lyon", "Annecy", "Genilac"], bonne: 2,
            bravo: "C'est Annecy ! VRD Conception, entité du groupe, y est installée." }
        ]
      } },
    { numero: 8, date: "2026-12-08", ouverture: {type: "fenetre",x: 1542,y: 310,l: 33,h: 47},
      personnage: "assets/objets/bocal.webp", anim: "eclat",
      contenu: {
        type: "quiz",
        rubrique: "Rébus",
        titre: "Les films de Noël en emojis",
        description: "Cinq films de Noël se cachent derrière ces emojis.",
        consigne: "Trouvez le titre de chaque film.",
        depart: { emoji: "🎬", titre: "5 films de Noël cachés derrière des emojis", texte: "Pour chaque rébus, choisissez le bon titre parmi 4 propositions.", bouton: "🎬 C'est parti !" },
        questions: [
          { rebus: true, question: "🏠👦✈️❌", choix: ["Le Pôle Express", "Maman, j'ai raté l'avion !", "Love Actually", "Elfe"], bonne: 1, explication: "Kevin, seul à la maison… depuis 1990." },
          { rebus: true, question: "🎅🗑️", choix: ["Le Père Noël est une ordure", "Le Grinch", "Miracle sur la 34e rue", "Les Bronzés font du ski"], bonne: 0, explication: "Le Splendid, 1982. « C'est fin, c'est très fin… »" },
          { rebus: true, question: "💚😠🎄", choix: ["Shrek", "Hulk", "Le Grinch", "Elfe"], bonne: 2, explication: "Le Grinch, celui qui voulait voler Noël." },
          { rebus: true, question: "🚂❄️🎅", choix: ["Le Crime de l'Orient-Express", "Le Pôle Express", "La Reine des neiges", "Polar Bear"], bonne: 1, explication: "Le Pôle Express, direction le pôle Nord." },
          { rebus: true, question: "❤️🇬🇧🎄", choix: ["The Holiday", "Coup de foudre à Notting Hill", "Love Actually", "Bridget Jones"], bonne: 2, explication: "Love Actually, le grand classique britannique." }
        ]
      } },
    { numero: 9, date: "2026-12-09", ouverture: {type: "porte",x: 180,y: 432,l: 40,h: 80,charniere: "gauche"},
      personnage: "assets/objets/sapin-eteint.webp", personnage2: "assets/objets/sapin-allume.webp", anim: "allume",
      contenu: {
        type: "frise",
        rubrique: "Histoire",
        titre: "La frise des inventions de Noël",
        description: "Quatre inventions qui ont fait Noël… mais dans quel ordre ?",
        consigne: "Rangez les cartes de la plus ancienne (en haut) à la plus récente, puis vérifiez.",
        items: [
          { icone: "💌", titre: "La première carte de vœux", image: "assets/jeux/frise-1.webp", annee: "1843", anecdote: "Commandée à Londres par Henry Cole, qui manquait de temps pour écrire à tous ses amis." },
          { icone: "🔔", titre: "La chanson « Jingle Bells »", image: "assets/jeux/frise-2.webp", annee: "1857", anecdote: "Elle s'appelait d'abord « One Horse Open Sleigh »… et a été écrite pour Thanksgiving." },
          { icone: "💡", titre: "La première guirlande électrique", image: "assets/jeux/frise-3.webp", annee: "1882", anecdote: "Edward Johnson, associé d'Edison, câble 80 ampoules rouges, blanches et bleues sur son sapin. Le premier lot « électricité » de Noël !" },
          { icone: "📅", titre: "Le premier calendrier de l'Avent imprimé", image: "assets/jeux/frise-4.webp", annee: "vers 1908", anecdote: "Imaginé en Allemagne par Gerhard Lang, en souvenir de celui que sa mère lui fabriquait." }
        ]
      } },
    { numero: 10, date: "2026-12-10", ouverture: {type: "fenetre",x: 700,y: 447,l: 35,h: 48},
      personnage: "assets/personnages/chat-2.png",
      contenu: {
        type: "erreurs",
        rubrique: "Jeu d'observation",
        titre: "Les 7 erreurs du village",
        description: "Un lutin farceur a modifié le village pendant la nuit.",
        consigne: "Cliquez sur les 7 différences, sur l'une ou l'autre image. Le chrono démarre au premier clic !",
        imageA: "assets/jeux/erreurs-a.webp", imageB: "assets/jeux/erreurs-b.webp", rayon: 6,
        differences: [
          { x: 53.4, y: 17 }, { x: 24, y: 56.2 }, { x: 40.4, y: 57 }, { x: 84, y: 20.8 },
          { x: 51.5, y: 49.4 }, { x: 81, y: 93.2 }, { x: 92.4, y: 64.2 }
        ]
      } },
    { numero: 11, date: "2026-12-11", ouverture: {type: "porte",x: 1295,y: 297,l: 25,h: 48,charniere: "droite"},
      personnage: "assets/personnages/garcon.png", personnage2: "assets/personnages/garcon-coucou.png",
      contenu: {
        type: "coffre",
        rubrique: "Énigme",
        titre: "Le coffre-fort du Père Noël",
        description: "Le Père Noël a oublié le code du coffre aux cadeaux ! Un lutin a pris des notes.",
        consigne: "Trouvez les 3 chiffres grâce aux indices, puis ouvrez le coffre.",
        depart: { emoji: "🔐", titre: "Le coffre-fort du Père Noël", texte: "Un lutin a noté 5 indices. Faites tourner les 3 molettes pour retrouver le code et ouvrir le coffre.", bouton: "🔐 Je relève le défi" },
        code: "278",
        indices: [
          { essai: "176", texte: "Un chiffre est bon et bien placé." },
          { essai: "754", texte: "Un chiffre est bon mais mal placé." },
          { essai: "820", texte: "Deux chiffres sont bons mais mal placés." },
          { essai: "065", texte: "Aucun chiffre n'est bon." },
          { essai: "791", texte: "Un chiffre est bon mais mal placé." }
        ],
        surprise: { image: "assets/jeux/coffre-lutins.webp", alt: "Dans le coffre ouvert, un lutin dort dans un carton et un autre, les joues pleines, tient une assiette de biscuits vide." },
        explication: "Le code était 278. Le 7 est le seul chiffre commun à 176, 754 et 791 : il est au milieu. 820 donne le 2 et le 8, qu'on place dans le seul ordre possible."
      } },
    { numero: 12, date: "2026-12-12", ouverture: {type: "fenetre",x: 440,y: 260,l: 33,h: 40},
      personnage: "assets/personnages/mere-noel.png",
      contenu: {
        type: "regions",
        rubrique: "Le saviez-vous ?",
        titre: "Noël dans nos régions",
        description: "Chaque région de nos agences a ses traditions de Noël.",
        consigne: "Retournez les cartes pour les découvrir.",
        cartes: [
          { emoji: "🕯️", lieu: "Lyon", agence: "Aliénor Ingénierie ARA", texte: "Le 8 décembre, les Lyonnais posent des lumignons (petites bougies) sur leurs fenêtres. C'est l'origine de la Fête des Lumières, née en 1852." },
          { emoji: "🍯", lieu: "Le Tholonet · Provence", agence: "ARD, Sigma, Aqciom, SEE", texte: "Après le « gros souper » du 24 décembre, on sert 13 desserts : fruits secs, nougats blanc et noir, pompe à l'huile… Ils restent sur la table trois jours !" },
          { emoji: "🦪", lieu: "Pessac · Gironde", agence: "Aliénor Ingénierie NA, AIV, Aliénor AMO, Aqciom", texte: "Sur le bassin d'Arcachon, tout proche, les ostréiculteurs vendent une grande partie de leurs huîtres pendant les fêtes." },
          { emoji: "🎡", lieu: "Nice · Côte d'Azur", agence: "CEEC", texte: "À Nice, on peut fêter Noël presque au bord de la mer ! Chaque hiver, un village de Noël s'installe en centre-ville, avec ses chalets et sa grande roue." },
          { emoji: "🛍️", lieu: "Paris · Puteaux", agence: "Aliénor Ingénierie IDF, CL Infra, Aqciom, SEE", texte: "Depuis la fin du XIXe siècle, les grands magasins parisiens dévoilent chaque année leurs vitrines animées de Noël." },
          { emoji: "🏔️", lieu: "Savoie · Haute-Savoie", agence: "Actif, VRD Conception", texte: "En montagne, Noël rime avec marchés au bord des lacs, chalets illuminés… et vin chaud pour se réchauffer après la descente." }
        ]
      } },
    { numero: 13, date: "2026-12-13", ouverture: {type: "fenetre",x: 1100,y: 495,l: 45,h: 50},
      personnage: "assets/objets/pain-epices.webp", anim: "balance",
      contenu: {
        type: "recette",
        rubrique: "Week-end gourmand",
        titre: "Les bonshommes en pain d'épices",
        description: "Un dimanche en cuisine : des biscuits à faire avec les enfants (ou pour le bureau lundi).",
        consigne: "Cochez les ingrédients au fur et à mesure, ou téléchargez la fiche.",
        recette: "Bonshommes en pain d'épices", image: "assets/objets/pain-epices.webp", icone: "etoile",
        temps: "30 min + 1 h de repos", parts: "20 biscuits",
        ingredients: ["350 g de farine", "100 g de beurre mou", "100 g de cassonade", "120 g de miel", "1 œuf", "2 c. à café d'épices à pain d'épices", "1 c. à café de levure", "Sucre glace et blanc d'œuf pour le glaçage"],
        etapes: ["Mélanger le beurre, la cassonade, le miel et l'œuf.", "Ajouter la farine, la levure et les épices, puis former une boule.", "Laisser reposer 1 heure au frais.", "Étaler sur 5 mm, découper les bonshommes et cuire 10 min à 180 °C.", "Une fois refroidis, décorer avec le glaçage."],
        pdf: "assets/recettes/pain-epices.pdf"
      } },
    { numero: 14, date: "2026-12-14", ouverture: {type: "fenetre",x: 462,y: 480,l: 38,h: 45},
      personnage: "assets/personnages/chat.png",
      contenu: {
        type: "taquin",
        rubrique: "Mini-jeu",
        titre: "Le puzzle du village",
        description: "Notre village s'est mélangé !",
        consigne: "Cliquez sur une pièce voisine de la case vide pour la déplacer."
      } },
    { numero: 15, date: "2026-12-15", ouverture: {type: "fenetre",x: 567,y: 362,l: 35,h: 40},
      personnage: "assets/objets/plans.webp", entree: "cote",
      contenu: {
        type: "relier",
        rubrique: "Le Père Noël a des projets",
        titre: "Le Père Noël consulte le groupe",
        description: "Le Père Noël prépare ses projets de l'an prochain et consulte le groupe.",
        consigne: "Reliez chaque projet à la bonne entité.",
        paires: [
          { picto: "🍷", gauche: "Une cave pour son vin chaud", droite: "AIV", image: "assets/logos/aiv.webp" },
          { picto: "🖥️", gauche: "Un data center pour les listes de cadeaux", droite: "CL Infra", image: "assets/logos/cl_infra.webp" },
          { picto: "🏡", gauche: "La rénovation de son chalet classé", droite: "Actif", image: "assets/logos/actif.webp" },
          { picto: "🦌", gauche: "Le parking du traîneau et l'aire des rennes", droite: "VRD Conception", image: "assets/logos/vrd.webp" },
          { picto: "🏭", gauche: "La charpente métallique de la nouvelle usine à jouets", droite: "SEE", image: "assets/logos/see.webp" }
        ],
        bonus: { question: "Le Père Noël descend par la cheminée. Quel DTU concerne les conduits de fumée ?", choix: ["DTU 13.3", "DTU 24.1", "DTU 40.11", "DTU 65.12"], bonne: 1, explication: "Le DTU 24.1, « Travaux de fumisterie ». Le Père Noël n'est pas au-dessus des normes." }
      } },
    { numero: 16, date: "2026-12-16", ouverture: {type: "fenetre",x: 1445,y: 257,l: 32,h: 35},
      personnage: "assets/objets/pull.webp", entree: "descend", anim: "cintre",
      contenu: {
        type: "traineau",
        rubrique: "Casse-tête",
        titre: "Le chargement du traîneau",
        description: "Départ dans 8 jours : il reste 5 cadeaux à charger dans la soute du traîneau !",
        consigne: "1 minute pour remplir toute la soute. Le cadeau fragile 🔔 se pose tout en haut !",
        depart: { emoji: "🛷", titre: "Le chargement du traîneau", texte: "5 cadeaux, une soute à remplir entièrement… et 1 minute chrono ! Attention : la boule à neige 🔔 est fragile, elle doit voyager tout en haut. Recliquez sur un cadeau pour le pivoter.", bouton: "⏱ Top chrono !" },
        lignes: 4, colonnes: 4,
        chrono: 60,   // compte à rebours en secondes (0 = pas de chrono)
        pieces: [
          { nom: "Le train électrique", couleur: "#c0392b", forme: [[0,0],[1,0],[2,0],[2,1]] },
          { nom: "La luge", couleur: "#2f7fb8", forme: [[0,0],[0,1],[0,2]] },
          { nom: "Le nounours", couleur: "#16a085", forme: [[0,0],[1,0],[1,1]] },
          { nom: "Le coffret de jeux", couleur: "#e3a83c", forme: [[0,0],[0,1],[1,0],[1,1]] },
          { nom: "La boule à neige (fragile !)", couleur: "#8fd3f4", forme: [[0,0],[1,0]], fragile: true }
        ],
        bravo: "Traîneau chargé au millimètre : prêt au décollage !"
      } },
    { numero: 17, date: "2026-12-17", ouverture: {type: "fenetre",x: 190,y: 297,l: 30,h: 38},
      personnage: "assets/personnages/fillette-secret.webp",
      contenu: {
        type: "quisuisje",
        rubrique: "Qui suis-je ?",
        titre: "Qui suis-je ?",
        description: "Je suis une entité du groupe Aliénor.",
        consigne: "Trouvez-moi avec le moins d'indices possible : plus d'étoiles !",
        question: "Quelle entité suis-je ?",
        indices: ["Je fais de la maîtrise d'œuvre, du génie climatique et du génie électrique.", "Dans mon département, on part tous les quatre ans pour un tour du monde à la voile, en solitaire.", "Mon nom est aussi un mot grec, qui veut dire « ruche ».", "Je suis installée à Montaigu-Vendée, ville fortifiée."],
        choix: [
          { nom: "Actif", logo: "assets/logos/actif.webp" }, { nom: "Sigma", logo: "assets/logos/sigma.webp" }, { nom: "VRD Conception", logo: "assets/logos/vrd.webp" }, { nom: "Kypseli", logo: "assets/logos/kypseli.webp" },
          { nom: "Aqciom", logo: "assets/logos/aqciom.webp" }, { nom: "Aliénor Ingénierie", logo: "assets/logos/alienor_na.webp" }, { nom: "ARD Ingénierie", logo: "assets/logos/ard.webp" }, { nom: "Armacerce", logo: "assets/logos/armacerce.webp" }
        ],
        bonne: 3,
        explication: "C'est Kypseli, à Montaigu-Vendée, le département du Vendée Globe : maîtrise d'œuvre, génie climatique et génie électrique, pour des logements, des bureaux, des équipements publics et des établissements de santé. Son nom est le mot grec qui désigne la ruche. Les pièges : Actif, Sigma et Aliénor Ingénierie font les mêmes métiers, et Sigma est aussi un mot grec !"
      } },
    { numero: 18, date: "2026-12-18", ouverture: {type: "porte",x: 1482,y: 560,l: 60,h: 100,charniere: "gauche"},
      personnage: "assets/personnages/mere-noel-tricot.webp", entree: "coucou",
      contenu: {
        type: "atelier",
        rubrique: "Jour du pull moche",
        titre: "L'atelier de la Mère Noël",
        bandeau: "🧶 Aujourd'hui, c'est le jour du pull moche ! Sortez le vôtre.",
        description: "C'est le jour du pull moche : la Mère Noël en tricote à la chaîne !",
        consigne: "Cliquez le plus vite possible : 30 secondes pour tricoter un maximum de pulls.",
        depart: { emoji: "🧶", titre: "L'atelier de la Mère Noël", texte: "La Mère Noël a 30 secondes pour tricoter un maximum de pulls moches. Aidez-la : cliquez le plus vite possible sur l'atelier (ou appuyez sur la barre Espace) !", bouton: "🧶 À vos aiguilles !" },
        duree: 30, clicsParPull: 20,
        // Mère Noël « marionnette » : corps immobile, visages superposés, aiguilles et pelote animées
        mere: { normal: "assets/personnages/mere-tricot-base.webp", concentre: "assets/personnages/mere-tricot-concentre.webp", joie: "assets/personnages/mere-tricot-joie.webp",
                mains: "assets/personnages/mere-tricot-mains.webp", aiguille: "assets/jeux/aiguille.webp", pelote: "assets/jeux/pelote.webp" },
        gouttesApres: 6,   // secondes avant que les gouttes de sueur n'arrivent (ou dès qu'on clique très vite)
        pulls: [
          { image: "assets/jeux/pull-renne.webp", couleur: "#1f7a45" }, { image: "assets/jeux/pull-pain-epices.webp", couleur: "#c0392b" },
          { image: "assets/jeux/pull-pere-noel.webp", couleur: "#c0392b" }, { image: "assets/jeux/pull-sapin.webp", couleur: "#f3e6cf" }
        ],
        titres: [[0, "Apprentie lutine 🧝"], [4, "Tricoteuse confirmée 🧶"], [7, "Main d'or du Pôle Nord ✨"], [10, "Mère Noël en personne ! 🎅"]],
        bravo: "Bravo ! Grâce à vous, tout le Pôle Nord sera moche aujourd'hui."
      } },
    // la case 19 est la haute cheminée de la maison verte : le Père Noël y reste coincé
    { numero: 19, date: "2026-12-19", ouverture: {type: "cheminee",x: 299,y: 75,l: 56,h: 115, effet: "poudreuse", plaque: [327, 196]},
      contenu: {
        type: "regions",
        rubrique: "Le saviez-vous ?",
        titre: "Le Père Noël est coincé !",
        description: "Pendant qu'on décoince le Père Noël, découvrez six secrets à son sujet.",
        consigne: "Retournez les cartes.",
        cartes: [
          { emoji: "🔴", lieu: "Rouge grâce à un soda ?", agence: "", texte: "Pas tout à fait ! On le dessinait déjà en rouge au XIXe siècle. Une marque de soda a surtout popularisé cette image dans ses publicités des années 1930." },
          { emoji: "🏠", lieu: "Pourquoi la cheminée ?", agence: "", texte: "Elle vient d'un poème américain de 1823, « A Visit from St. Nicholas », qui invente aussi le traîneau tiré par huit rennes." },
          { emoji: "🦌", lieu: "Rudolph, un renne publicitaire ?", agence: "", texte: "Oui ! Le renne au nez rouge a été créé en 1939 pour une brochure distribuée par un grand magasin américain." },
          { emoji: "✉️", lieu: "Où écrire au Père Noël ?", agence: "", texte: "Son secrétariat, créé par La Poste en 1962, est installé à Libourne, en Gironde, tout près de notre agence de Pessac. Il reçoit plus d'un million de lettres chaque année." },
          { emoji: "📮", lieu: "Faut-il un timbre ?", agence: "", texte: "Non : il suffit d'écrire « Père Noël » sur l'enveloppe. Et chaque enfant qui donne son adresse reçoit une réponse." },
          { emoji: "📡", lieu: "Qui suit son traîneau ?", agence: "", texte: "Depuis 1955, la défense aérienne nord-américaine suit son trajet chaque 24 décembre. Tout a commencé par une erreur de numéro de téléphone dans une publicité !" }
        ]
      } },
    { numero: 20, date: "2026-12-20", ouverture: {type: "fenetre",x: 1032,y: 285,l: 20,h: 47},
      personnage: "assets/objets/couronne-eteinte.webp", personnage2: "assets/objets/couronne-allumee.webp", anim: "allume",
      contenu: {
        type: "recette",
        rubrique: "Dimanche gourmand",
        titre: "La bûche de Noël",
        description: "Quatrième bougie : on prépare la bûche !",
        consigne: "Cochez les ingrédients au fur et à mesure, ou téléchargez la fiche.",
        recette: "Bûche roulée au chocolat", image: "assets/objets/buche.webp", icone: "cadeau",
        temps: "40 min + 1 h de repos", parts: "8 parts",
        ingredients: ["4 œufs", "100 g de sucre", "100 g de farine", "1 sachet de sucre vanillé", "200 g de chocolat noir", "20 cl de crème liquide entière", "30 g de beurre", "Sucre glace et houx pour décorer"],
        etapes: ["Four à 200 °C. Fouetter les jaunes avec les sucres jusqu'à ce que le mélange blanchisse.", "Ajouter la farine, puis incorporer délicatement les blancs montés en neige ferme.", "Étaler sur une plaque couverte de papier cuisson et cuire 8 à 10 minutes.", "Retourner le biscuit sur un torchon humide, le rouler et laisser refroidir.", "Ganache : verser la crème chaude sur le chocolat, ajouter le beurre, mélanger et laisser épaissir.", "Garnir le biscuit d'un tiers de la ganache, rouler, napper le reste, strier à la fourchette et saupoudrer de sucre glace."],
        pdf: "assets/recettes/buche.pdf"
      } },
    { numero: 21, date: "2026-12-21", ouverture: {type: "porte",x: 395,y: 320,l: 35,h: 68,charniere: "droite"},
      personnage: "assets/personnages/lutin-loupe.webp",
      contenu: {
        type: "enquete",
        rubrique: "Enquête",
        titre: "L'enquête du lutin",
        description: "L'étoile du grand sapin a disparu cette nuit ! Quatre lutins étaient encore à l'atelier.",
        consigne: "Lisez leurs déclarations, puis accusez le coupable.",
        depart: { emoji: "🔎", titre: "L'enquête du lutin", texte: "L'étoile du sapin a disparu ! Lisez les déclarations des 4 suspects : un seul ment, et c'est lui le coupable.", bouton: "🔎 Mener l'enquête" },
        regle: "🔎 Un seul lutin ment… et c'est lui le coupable.",
        preuve: "🎀 Pièce à conviction : un morceau de ruban d'emballage doré, accroché à l'échelle.",
        avatar: "assets/personnages/lutin.png",
        suspects: [
          { nom: "Pépin", role: "Service emballage", teinte: 0, dit: "J'étais à l'emballage toute la soirée. Biscotte était avec moi, elle peut le confirmer." },
          { nom: "Flocon", role: "Mécanique du traîneau", teinte: 180, dit: "Je réparais le traîneau. J'ai vu Gaston passer avec une échelle, vers 22 h." },
          { nom: "Biscotte", role: "Cuisine", teinte: 300, dit: "Je n'ai pas vu Pépin de la soirée : j'étais en cuisine, sur les sablés." },
          { nom: "Gaston", role: "Atelier jouets", teinte: 60, dit: "L'échelle ? Je la rapportais à l'atelier, quelqu'un l'avait laissée près du sapin. Et Flocon n'a pas quitté le traîneau." }
        ],
        coupable: 0,
        indice: "Pépin et Biscotte ne peuvent pas dire vrai tous les deux.",
        explication: "Pépin dit que Biscotte était avec lui, Biscotte dit qu'elle ne l'a pas vu : l'un des deux ment. Si c'était Biscotte, elle aurait passé la soirée avec Pépin… et n'aurait pas pu prendre l'étoile. Le menteur, c'est donc Pépin, et le ruban d'emballage sur l'échelle le confirme !"
      } },
    { numero: 22, date: "2026-12-22", ouverture: {type: "porte",x: 1167,y: 495,l: 43,h: 83,charniere: "gauche"},
      personnage: "assets/objets/globe.webp", anim: "flotte",
      contenu: {
        type: "cherche",
        rubrique: "Cherche et trouve",
        titre: "Où est le lutin ?",
        description: "Un lutin s'est caché quelque part dans le village.",
        consigne: "Trouvez-le et cliquez dessus (agrandissez l'image si besoin).",
        sprite: "assets/personnages/lutin.png",
        x: 93.06, y: 40.05, taille: 2.4, tolerance: 3,
        bravo: "Trouvé ! Il préparait une surprise pour le 24…"
      } },
    { numero: 23, date: "2026-12-23", ouverture: {type: "porte",x: 472,y: 582,l: 48,h: 113,charniere: "droite"},
      personnage: "assets/objets/enveloppe.webp", entree: "cote",
      contenu: {
        type: "voeux",
        rubrique: "Avant les vacances",
        titre: "Le sapin des vœux",
        description: "Chaque vœu devient une étoile du sapin.",
        // les vœux proposés (le même ordre doit figurer dans le script Google : on n'envoie que le numéro du vœu)
        voeux: [
          "Je vous souhaite à tous de belles fêtes et une très belle année 2027 !",
          "Pour 2027, je souhaite à toute l'équipe santé, joie et réussite.",
          "Je vous souhaite de joyeuses fêtes, entourés de ceux que vous aimez.",
          "Je souhaite à mon agence une belle année pleine de réussites.",
          "Pour 2027, je souhaite au groupe Aliénor de beaux projets et de belles rencontres.",
          "Je souhaite à mes collègues une année douce et lumineuse.",
          "Je vous souhaite à tous une année 2027 pleine de bonheur et de sérénité.",
          "Je souhaite au groupe Aliénor de continuer à grandir, ensemble.",
          "Pour 2027, je vous souhaite santé, bonheur et beaucoup de belles surprises.",
          "Je souhaite à toutes et à tous de merveilleuses fêtes de fin d'année."
        ],
        signatureMax: 30
      } },
    // la dernière case est l'étoile du grand sapin
    { numero: 24, date: "2026-12-24", ouverture: {type: "etoile",x: 851,y: 257,l: 51,h: 50},
      contenu: {
        type: "final",
        rubrique: "Le grand final",
        titre: "Joyeuses fêtes !",
        images: ["assets/personnages/pere-noel-sourire.webp", "assets/personnages/pere-noel-clin.webp"],
        voeux: "Joyeuses fêtes et très belle année 2027 ! Rendez-vous l'année prochaine au village.",
        jeu: { titre: "Attrape-cadeaux", duree: 35, tailleObjets: 1.4,
               sprites: { hotte: "assets/jeux/hotte.webp" },
               // k : nom · pts : points · p : fréquence · texte : message au contact · temps : secondes en plus · rare : halo doré · taille : échelle
               objets: [
                 { k: "casque",   image: "assets/jeux/at-casque.webp",   pts: 2,  p: 0.14 },
                 { k: "plans",    image: "assets/jeux/at-plans.webp",    pts: 1,  p: 0.13 },
                 { k: "metre",    image: "assets/jeux/at-metre.webp",    pts: 1,  p: 0.12 },
                 { k: "brique",   image: "assets/jeux/at-brique.webp",   pts: 1,  p: 0.12 },
                 { k: "niveau",   image: "assets/jeux/at-niveau.webp",   pts: 2,  p: 0.11, taille: 1.15 },
                 { k: "reserve",  image: "assets/jeux/at-reserve.webp",  pts: -3, p: 0.26, texte: "Réserve !" },
                 { k: "etoile",   image: "assets/jeux/at-etoile.webp",   pts: 5,  p: 0.05, rare: true, texte: "Étoile !" },
                 { k: "sablier",  image: "assets/jeux/at-sablier.webp",  pts: 0,  p: 0.05, temps: 3, texte: "+3 s" }
               ],
               regle: "Attrapez les outils 🎁, évitez les réserves ❌", bonus: "⭐ +5 points · ⏳ +3 secondes" }
      } }
  ],

  /* ---------- Évolution du village ----------
     « seuil » = nombre de cases ouvertes nécessaires. */
  evolution: {
    lumieres: [],
    guirlandes: [],
    cadeaux: [],
    // grand sapin : quelques lumières supplémentaires au fil de la progression
    sapin: { sommet: [877, 300], base: 590, demiLargeurBase: 118, lumieresMin: 0, lumieresMax: 26 }
  },

  /* ---------- Animations ---------- */
  animations: {
    fumees: [[124, 210], [326, 140], [350, 395], [668, 267], [1350, 190], [1267, 338], [1559, 170], [1597, 382]],
    etoiles: 50,
    neige: { flocons: [60, 50, 30] },
    patinoire: { cx: 1300, cy: 765, rx: 300, ry: 60 },
    // chaque patineur a sa propre boucle : les deux boucles ne se chevauchent pas
    patineurs: [
      { sprite: ["assets/sprites/patineuse-1.webp", "assets/sprites/patineuse-2.webp", "assets/sprites/patineuse-3.webp", "assets/sprites/patineuse-4.webp"],
        regarde: 1, l: 86, h: 112, echelle: 0.8, periode: 18, phase: 0.10, sens: 1,
        piste: { cx: 1130, cy: 768, rx: 105, ry: 30 } },
      { sprite: ["assets/sprites/patineur-1.webp", "assets/sprites/patineur-2.webp", "assets/sprites/patineur-3.webp", "assets/sprites/patineur-4.webp"],
        regarde: -1, l: 90, h: 112, echelle: 0.8, periode: 20, phase: 0.60, sens: -1,
        piste: { cx: 1430, cy: 772, rx: 105, ry: 30 } }
    ],
    // la famille regarde le patinage (poses 2 et 4 = immobiles, 3 = petit sursaut)
    spectateurs: { sprite: ["assets/sprites/famille-1.webp", "assets/sprites/famille-2.webp", "assets/sprites/famille-3.webp", "assets/sprites/famille-4.webp"],
                   // 1 = calmes ; réactions : 2 = la fillette applaudit, 3 = le père montre la piste, 4 = la mère salue et la fillette sautille
                   x: 838, y: 744, l: 104, h: 110, echelle: 1.14, repos: 0, reactions: [1, 2, 3], sautille: 3,
                   buee: [[0.295, 0.15], [0.56, 0.48], [0.835, 0.21]] },
    luge: { sprite: "assets/sprites/enfant-luge.png", l: 166, h: 150,
            de: [-200, 470], a: [720, 1135], duree: 9.5, pauseMin: 10, pauseMax: 20 },   // attente avant le chien
    chien: { poses: ["assets/sprites/chien-galop-1.webp", "assets/sprites/chien-galop-2.webp", "assets/sprites/chien-galop-3.webp",
                     "assets/sprites/chien-galop-4.webp", "assets/sprites/chien-galop-5.webp", "assets/sprites/chien-galop-6.webp"],
             l: 126, h: 81, de: [-160, 915], a: [1840, 935], duree: 15, pauseMin: 12, pauseMax: 25, cadence: 0.09, rebond: 3,   // attente avant la luge
             traces: 7,   // secondes avant que les empreintes s'effacent
             // il s'assoit au milieu du chemin (a = position 0→1 sur le trajet), remue la queue, puis repart
             assis: { sprite: ["assets/sprites/chien-assis-1.webp", "assets/sprites/chien-assis-2.webp"], l: 115, h: 105, a: 0.42, duree: 3.2, cadence: 0.45 } },
    // habitants qui se montrent de temps en temps aux fenêtres (hors cases)
    habitants: { images: ["assets/personnages/garcon.png", "assets/personnages/fillette.png", "assets/personnages/lutin.png", "assets/personnages/chat.png",
                          "assets/personnages/chien.png", "assets/personnages/mere-noel.png", "assets/personnages/pere-noel.png", "assets/personnages/chat-2.png"],
                 fenetres: [ { x: 217, y: 357, l: 33, h: 45 }, { x: 345, y: 260, l: 33, h: 40 }, { x: 393, y: 260, l: 35, h: 40 }, { x: 442, y: 332, l: 31, h: 38 },
                             { x: 400, y: 585, l: 43, h: 65 }, { x: 700, y: 375, l: 32, h: 40 }, { x: 1420, y: 310, l: 30, h: 47 }, { x: 1472, y: 310, l: 30, h: 47 },
                             { x: 1565, y: 552, l: 55, h: 60 }, { x: 1515, y: 470, l: 40, h: 47 } ],
                 // objets posés sur les rebords (bûche, bougie, théière…) : ajouter ici les images quand elles existent
                 objets: ["assets/objets/buche.webp", "assets/objets/theiere.webp", { src: "assets/objets/chaussettes.webp", haut: true },
                          "assets/objets/biscuits.webp", "assets/objets/boule-neige.webp", "assets/objets/bonhomme.webp"],
                 intervalle: [5, 10], duree: 3 },
    // grand final (ouverture de l'étoile) : le Père Noël apparaît à droite du grand sapin
    pereNoelFinal: { x: 990, y: 618, l: 106, h: 175, images: ["assets/personnages/pere-noel-pied.webp", "assets/personnages/pere-noel-pied-clin.webp"],
      corps: "assets/personnages/pere-noel-pied-corps.webp", corpsClin: "assets/personnages/pere-noel-pied-clin-corps.webp", main: "assets/personnages/pere-noel-main.webp", pivot: "15.3% 34.4%" },
    // Traîneau : attelage animé (2 rennes au galop en 4 poses, rênes dessinées, traîneau qui tangue).
    // Positions en « unités traîneau » (largeur du traîneau = 1) dans un cadre largeur × hauteur.
    traineau: { sprite: ["assets/sprites/traineau-1.webp", "assets/sprites/traineau-2.webp", "assets/sprites/traineau-3.webp", "assets/sprites/traineau-4.webp"], cadence: 0.13, l: 380, h: 154, duree: 22, pauseMin: 40, pauseMax: 80, y: 120,
      attelage: { largeur: 1.8, hauteur: 0.73, cadence: 0.11, rebond: 0.014,
        poses: ["assets/sprites/renne-1.webp", "assets/sprites/renne-2.webp", "assets/sprites/renne-3.webp", "assets/sprites/renne-4.webp"], renneRatio: 1.113,
        traineau: { src: "assets/sprites/traineau-ciel.webp", x: 0.8, y: 0.03, l: 1 },
        rennes: [{ x: 0.42, y: 0.11, l: 0.5, phase: 2, harnais: [0.55, 0.53] }, { x: 0, y: 0.16, l: 0.5, phase: 0, harnais: [0.55, 0.53] }],
        attache: [0.95, 0.42] } },
    // le traîneau du grand final : plus grand et plus détaillé (le Père Noël tient les rênes)
    traineauFinal: { l: 560, h: 249,
      attelage: { largeur: 1.8, hauteur: 0.8, cadence: 0.1, rebond: 0.016,
        poses: ["assets/sprites/renne-1.webp", "assets/sprites/renne-2.webp", "assets/sprites/renne-3.webp", "assets/sprites/renne-4.webp"], renneRatio: 1.113,
        traineau: { src: "assets/sprites/traineau-final.webp", x: 0.8, y: 0.02, l: 1 },
        rennes: [{ x: 0.42, y: 0.22, l: 0.5, phase: 2, harnais: [0.55, 0.53] }, { x: 0, y: 0.28, l: 0.5, phase: 0, harnais: [0.55, 0.53] }],
        attache: [1.06, 0.37] } },
    vent: { pauseMin: 20, pauseMax: 40, dureeMin: 4, dureeMax: 7 },
    // lueurs « à la bougie » sur des fenêtres du décor [x, y, l, h]
    bougies: [[160,355,38,47],[217,357,33,45],[345,260,33,40],[393,260,35,40],[400,585,43,65],[627,362,35,40],[700,375,32,40],
              [1255,292,25,38],[1227,495,50,50],[1420,310,30,47],[1472,310,30,47],[1600,310,30,47],[1565,552,55,60],[1092,170,18,27]],
    lampadaires: [[642, 562], [773, 452], [1025, 462], [1355, 565], [898, 662]],
    evenements: {
      cheminees: [[668, 267, 30], [1350, 190, 28], [1559, 170, 32], [1267, 338, 30]],
      visiteurs: ["assets/personnages/lutin.png", "assets/personnages/pere-noel.png", "assets/personnages/chat.png"]
    }
  }
};
