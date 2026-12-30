'use strict';
/* Aller partout, vite.
   Un seul champ (« Demande-moi tout ») répond à tes questions et mène aussi à tout ce qui porte un nom : écrans, postes, enseignes,
   villes, mois, échéances, dettes, abonnements, pistes, chiffres du dehors, opérations, gestes. Une faute de frappe ne l'arrête pas.
   Sur ordinateur, chaque geste a sa touche : « ? » montre le plan, « f » pose une lettre sur tout ce qui se touche. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    plat = (s) => NEO.plat(s),
    P0 = (v) => P(v, {rond: 1});
  const souris = () => !!(window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches);

  /* ---------- les écrans ---------- */
  const ESP = {
    maintenant: ['Maintenant', 'ville tours mer accueil solde aujourd hui debut', 'La ville de ton compte : une tour par soir.'],
    explorer: ['Explorer', 'instruments cadrans analyser fouiller', 'Tes trois ans, avec un instrument pour chaque question.'],
    futur: ['Futur', 'ville ile avenir prevision 2034', "La ville que ton argent construit jusqu'en 2034."],
    gagner: [
      'Gagner',
      'rue des gains enseignes carte au tresor argent en plus revenus',
      'Ce que tu peux toucher ou économiser, avec la preuve.'
    ],
    agent: ['Agent', 'terre globe claude surveille', 'Ce que je lis, ce que je surveille, et nos échanges.']
  };
  // nom, mots pour le trouver, espace, bloc, ce qu'on y voit
  const BLOCS = [
    [
      'À savoir maintenant',
      'alertes important urgent notifications',
      'maintenant',
      'vigie',
      "Ce qui compte aujourd'hui, du plus pressé au moins pressé."
    ],
    [
      'La météo de ton argent',
      'prevision risque semaine orage temps',
      'maintenant',
      'meteo',
      'Les prochains jours, avec la vraie chance de passer sous zéro.'
    ],
    [
      "Je peux me l'acheter ?",
      'je le prends achat acheter verdict prix envie craquer',
      'maintenant',
      'achat',
      "Un prix, et je te dis si c'est possible, et quand."
    ],
    [
      "D'où vient ton chiffre par jour",
      'recette calcul reste par jour et demain si je depense aujourd hui',
      'maintenant',
      'recette',
      'Le calcul, étape par étape.'
    ],
    ["Jusqu'à la paye", 'echeances prelevements a venir', 'maintenant', 'avant', 'Tout ce qui doit encore sortir avant la paye.'],
    ['Tes enveloppes', 'budget plafond budgets', 'maintenant', 'enveloppes', 'Ce qui reste dans chaque enveloppe ce mois-ci.'],
    ['Ce que tu dois', 'dettes rembourser remboursement', 'maintenant', 'dettes', 'À qui, combien, et la date de la fin.'],
    ['Les chapitres de ta vie', 'epoques periodes histoire', 'explorer', 'chapitres', 'Tes époques, trouvées dans tes paiements.'],
    [
      'Tout en détail',
      'croiser filtrer barres graphique depenses',
      'explorer',
      'croise',
      'Postes, enseignes, lieux, montants : tout se filtre ensemble.'
    ],
    ['Trois ans sur une page', 'calendrier jour par jour annee', 'explorer', 'calendrier', 'Une case par jour depuis décembre 2023.'],
    ['La carte de ta vie', 'lieux villes voyages deplacements', 'explorer', 'carte', 'Où tu étais, prouvé par tes paiements.'],
    [
      'Duel de périodes',
      'comparer comparaison versus contre mois annees',
      'explorer',
      'duel',
      "Deux périodes face à face, et ce qui explique l'écart."
    ],
    ['Le fleuve', 'flux sankey ou va l argent', 'explorer', 'fleuve', "D'où vient ton argent et où il part."],
    ["L'orbite de tes abonnements", 'abonnements planetes prelevements', 'explorer', 'orbite', 'Ce qui revient tout seul chaque mois.'],
    ["L'effet paye", 'salaire debut de mois apres la paye', 'explorer', 'paye', 'Ce que tu dépenses juste après avoir été payé.'],
    ['Ton inflation à toi', 'prix hausse vie chere', 'explorer', 'inflation', 'La hausse des prix sur ce que tu achètes vraiment.'],
    ['Tes enseignes', 'magasins boutiques marchands commerces', 'explorer', 'enseignes', 'Tous les endroits où tu as payé.'],
    ['Les paliers de ta ville', 'etapes ile 1000 10000', 'futur', 'paliers', 'Quand tu passes chaque palier.'],
    ['Futurs parallèles', 'scenarios et si simulation', 'futur', 'futurs', "Plusieurs vies possibles, comparées jusqu'en 2034."],
    ['Ma prévision, notée', 'justesse fiable erreurs', 'futur', 'note', 'Mes prévisions passées, face à ce qui est arrivé.'],
    ["Plan d'attaque", 'missions temps libre minutes', 'gagner', 'attaque', 'Tu as 5, 15 ou 60 minutes : quoi faire.'],
    ['Tes papiers', 'identite domicile justificatif rib dossier banque', 'gagner', 'papiers', 'Préparés une fois, pour toutes tes pistes.'],
    ["Le simulateur d'appel", 'telephone telephoner negocier operateur', 'gagner', 'appel', "T'entraîner avant d'appeler."],
    ['Ta semaine de travail', 'heures de vie temps', 'gagner', 'heures', 'Tes dépenses en heures de travail.'],
    ['Le levier salaire', 'augmentation salaire negociation', 'gagner', 'levier', 'Ce que change un salaire plus haut.'],
    ['Vérifié, pas pour toi', 'ecartees refuse', 'gagner', 'ecartees', "Ce que j'ai vérifié et écarté, avec la raison."],
    [
      'Notre discussion',
      'claude ecrire message parler conversation discuter question photo',
      'agent',
      'conversation',
      'Tu écris à Claude ici, et sa réponse arrive au même endroit.'
    ],
    [
      'Et si tu avais…',
      'passe rejouer autrefois regle regret matelas avance decouvert avais',
      'explorer',
      'autrefois',
      'Tes 3 ans rejoués avec une autre règle, au centime.'
    ],
    [
      'Ton argent en musique',
      'son musique ecouter morceau melodie vent bruit audio note partition harpe',
      'explorer',
      'son',
      'Chaque paiement est une goutte, chaque paye une harpe.'
    ],
    [
      'Emporter, montrer, cacher',
      'exporter export excel csv pdf fichier affiche image partager lampe bus discret',
      'agent',
      'valise',
      "La valise, l'affiche à montrer, la lampe pour le bus."
    ],
    [
      'Deux moteurs, un verdict',
      'mur des chiffres verifier fiable juste controle erreur bug',
      'agent',
      'juge',
      'Chaque chiffre de la page, calculé deux fois, de deux façons.'
    ],
    [
      'Les chiffres du dehors',
      'smic inflation taux dollar gazole livret',
      'agent',
      'chiffres',
      'Ce qui bouge dehors et touche ton compte.'
    ],
    ['Le fil qui te concerne', 'nouvelles actualites infos news', 'agent', 'fil', 'Les nouvelles triées pour toi.'],
    [
      'La une de ce matin',
      'presse journaux titres journal articles robot',
      'agent',
      'une',
      'Ce que la presse écrit, et ce que ça change chez toi.'
    ],
    [
      'La tournée de ton robot',
      'pages sources lues robot sites pannes muettes',
      'agent',
      'journal',
      'Chaque page lue ce matin, à la seconde près.'
    ],
    ['Ce que je surveille', 'veilleurs alertes regles', 'agent', 'veilleurs', "Chaque veilleur, et s'il a eu raison jusqu'ici."],
    [
      'Le chantier',
      'fait reste a faire avancement notes defauts bugs idees audit versions',
      'agent',
      'chantier',
      'Ce qui est fait, ce qui reste, et la note de chaque partie.'
    ]
  ];
  // les cartes rangées dans les dossiers : nom, mots pour les trouver, dossier, ancre, ce qu'on y voit
  const CARTES = [
    [
      'Ton iPhone : widget et Siri',
      'widget scriptable siri ecran verrouille briefing notifications',
      'agent',
      'p5-iphone',
      "Tes chiffres sur l'écran d'accueil, et la voix."
    ],
    ['Ta banque en direct', 'relier connecter connexion banque', 'agent', 'p6-banque', 'Relier la banque pour que tout arrive tout seul.'],
    [
      "L'accès à tes données",
      'jeton cle github depot qr code autre appareil',
      'agent',
      'p4-acces',
      'Le jeton, le lien pour un autre appareil, le dépôt privé.'
    ],
    ['Réglages de la page', 'parametres options preferences', 'agent', 'p-reg', 'Ce qui se règle, au même endroit.'],
    ["Tout ce que ton agent t'a dit", 'historique conseils passes', 'agent', 'p4-histo', 'Chaque alerte et chaque conseil, avec sa date.'],
    [
      'Journal de ton agent',
      'traces corrections modifications qui a change',
      'agent',
      'p4-journal',
      'Ce que mes tâches ont changé, quand et pourquoi.'
    ],
    ['Les règles de ton agent', 'consignes securite interdits', 'agent', 'p4-regles', 'Ce que je fais, et ce que je ne ferai jamais.'],
    ['Simulateur de déménagement', 'demenager loyer appartement logement', 'cap', 'p-dem', 'Ce que change un loyer.'],
    [
      'Ce que ta voiture te coûte vraiment',
      'auto entretien carburant assurance',
      'cap',
      'p-voiture',
      'Essence, assurance, entretien : le total.'
    ],
    ["Ta liste d'envies", 'souhaits wishlist acheter plus tard', 'cap', 'p-env', "Ce que tu veux t'offrir, et quand ça passe."],
    ['Tes coffres', 'tirelire epargne projet mettre de cote', 'cap', 'p-coffres', "De l'argent mis de côté pour un but."],
    ["Ta trajectoire jusqu'en 2034", 'courbe avenir long terme', 'cap', 'traj', "Ton compte, mois après mois, jusqu'en 2034."],
    ['Ta trajectoire en vrai', 'inflation impot interets reel', 'cap', 'p-vrai', "La même, avec l'inflation, l'impôt et les intérêts."],
    [
      'Ton relevé de la banque',
      'csv importer fichier comparer ligne par ligne',
      'ops',
      'p4-releve',
      'Dépose ton fichier : chaque ligne est comparée aux miennes.'
    ],
    ['Tes tickets de caisse', 'photo photographier scanner', 'ops', 'p4-tickets', 'Une photo, et je lis ce que tu as acheté.'],
    ['À vérifier avec toi', 'questions identifier', 'ops', 'verifcard', "Ce que je n'ai pas pu classer seul."],
    ['Tes 12 prochains mois', 'annee prochaine', 'avenir', 'p-12m', "Un an d'avance, mois par mois."],
    ['Toutes tes dates à ne pas rater', 'rappels delais', 'avenir', 'p4-dates', "Chaque date limite, dans l'ordre."],
    [
      'Ton budget dans ton agenda',
      'ics google apple calendrier exporter',
      'avenir',
      'p6-agenda',
      "Tes échéances dans l'agenda de ton téléphone."
    ],
    ['Budget à deux', 'couple commun partage', 'avenir', 'p6-deux', 'Partager une dépense sans se tromper.'],
    ['Tes moments à risque', 'craquer heure soir', 'analyse', 'p-risk', 'Les jours où tu dépenses le plus.'],
    ['Tes abonnements surveillés', 'doublons hausse resilier', 'analyse', 'p4-abos', 'Ce qui augmente, ce qui est en double.'],
    ["L'argent à aller chercher", 'opportunites aides', 'conseil', 'p-opps', 'Classé par gain et par effort.'],
    ['Tes fiches de paie', 'bulletin fiche salaire verifier cotisations', 'conseil', 'p6-fiches', 'Vérifiées ligne par ligne.'],
    ['Tes lettres prêtes', 'courrier modele reclamation resiliation mail', 'conseil', 'p-lettres', 'À relire et à envoyer toi-même.'],
    ["Tes scripts d'appel", 'quoi dire au telephone', 'conseil', 'p-scripts', 'Quoi dire, mot pour mot.'],
    [
      'Tes frais bancaires',
      'agios commissions rejets rembourser',
      'conseil',
      'p4-frais',
      "Ce que ta banque t'a pris, et ce qui se réclame."
    ],
    ["Ton dossier d'embauche", 'cdi embauche entretien negocier', 'conseil', 'p-dossier', 'Les arguments pour ton salaire.'],
    ["Ta déclaration d'impôt", 'impots declarer revenus', 'conseil', 'p-decl', 'Quoi déclarer, et quand.'],
    ['Le Bouclier qualité prix', 'bqp panier courses moins cher', 'conseil', 'p-bqp', 'Les prix plafonnés, près de chez toi.'],
    ['Toi et les autres', 'moyenne jeunes comparer', 'conseil', 'p-jeunes', 'Tes dépenses face à celles des gens de ton âge.'],
    [
      'Ton bilan du mois en PDF',
      'pdf exporter imprimer telecharger document',
      'bilans',
      'p4-pdf',
      'Un document propre, à garder ou à montrer.'
    ],
    ['Ton année en chiffres', 'retrospective annuel', 'bilans', 'p4-annee', "Tout ce que l'année a donné."],
    ['Tes plafonds de la semaine', 'limite plafond', 'accueil', 'p-plaf', 'Une limite par poste, et je te préviens avant.'],
    ['Ton solde vérifié au centime', 'audit controle verification', 'accueil', 'p4-audit', 'La chaîne complète, depuis le premier jour.']
  ];
  const DOS = {
    ops: ['releve liste paiements', 'Chaque opération depuis décembre 2023.'],
    mois: ['bilan du mois', 'Un mois, poste par poste.'],
    cap: ['objectifs but', 'Tes objectifs et ton avancement.'],
    avenir: ['agenda calendrier', 'Tout ce qui est prévu.'],
    analyse: ['tendances', 'Tendances et comparaisons.'],
    conseil: ['demarches a faire conseils', 'Tes démarches, pas à pas.'],
    veille: ['actualites offres', "Tout ce que j'ai lu pour toi."],
    bilans: ['rapports', "Les bilans que je t'écris."],
    agent: ['jeton cle parametres banque exporter', 'Réglages, banque, jeton, export.'],
    accueil: ['solde banque saisir', 'Ton solde et ta journée, en détail.']
  };

  /* ---------- les gestes : nom, mots, touche, ce que ça fait, l'action, sa famille, clavier seulement, nom court ---------- */
  const acte = (n, d) => () => NEO.fermer(() => NEO.ACTES[n]({dataset: d || {}}));
  const aller = (esp, id) => () =>
    NEO.fermer(() =>
      NEO.fermerDossier(() => {
        if (NEO.espace !== esp) NEO.aller(esp);
        else if (!id) NEO.glisser(0);
        if (id) setTimeout(() => NEO.sommaire.aller(id), 90);
      })
    );
  const GESTES = [
    [
      'Noter une dépense',
      'ajouter saisir payer depense',
      'n',
      "Écris « 12,50 tabac hier » et c'est noté.",
      () => NEO.fermer(() => NEO.phrase.ouvrir()),
      'faire',
      0,
      'Noter'
    ],
    [
      'Trier mes tickets',
      'ranger classer identifier tri',
      't',
      'Les paiements sans nom, à lancer à droite ou à gauche.',
      () => NEO.fermer(() => NEO.tri.ouvrir()),
      'faire',
      0,
      'Trier'
    ],
    [
      'Le point du jour',
      'briefing matin resume ecouter voix',
      'p',
      'Ta journée en une minute, lue à voix haute si tu veux.',
      acte('point'),
      'voir',
      0,
      'Point du jour'
    ],
    [
      'Le mode bureau',
      'bureau plein ecran horloge heure veille ecran de veille phare ville ambiance pc',
      'z',
      "Ta ville en plein écran : ses fenêtres allumées écrivent l'heure, puis ton chiffre.",
      acte('bureau'),
      'voir',
      0,
      'Mode bureau'
    ],
    [
      'Le film de ta vie',
      'ville 3d immeubles video',
      'v',
      'Trois ans de paiements, une ville qui pousse.',
      acte('film'),
      'voir',
      0,
      'Le film'
    ],
    [
      'La ligne 2034',
      'jeu jouer simulateur avenir futur metro train ligne station terminus viaduc traversee bateau mer bouee',
      'y',
      'Tes 8 prochaines années en métro aérien, une décision à chaque station.',
      acte('traversee'),
      'voir',
      0,
      'La ligne 2034'
    ],
    ['Ton histoire', 'recit story annee', 'g', 'Trois ans racontés, carte après carte.', acte('recit'), 'voir', 0, 'Histoire'],
    ['Comparer deux périodes', 'duel face', 'c', 'Deux mois, deux années, deux époques.', aller('explorer', 'duel'), 'voir', 0, 'Comparer'],
    [
      'Toutes les opérations',
      'releve liste',
      'o',
      'La liste complète, avec sa recherche.',
      () => NEO.dossier('ops'),
      'voir',
      0,
      'Opérations'
    ],
    [
      () => (NEO.pref.discret ? 'Montrer les montants' : 'Cacher les montants'),
      'discret mode flouter masquer',
      'd',
      'Les montants deviennent flous, partout.',
      () => $('n-oeil').click(),
      'faire',
      0,
      'Discret'
    ],
    [
      () => (NEO.heures.actif() ? 'Revenir aux euros' : 'Tout voir en heures de travail'),
      'euros temps prix de la vie',
      'h',
      'Chaque prix devient du temps de travail.',
      () => NEO.ACTES['hr-bascule']({dataset: {}}),
      'faire',
      0,
      'Heures'
    ],
    [
      () => (NEO.son && NEO.son.on() ? 'Couper le son' : 'Allumer le son'),
      'bruit vent musique audio volume muet silence ecouter',
      's',
      'Un vent calculé sur ton compte, et une note par paiement.',
      () => {
        if (NEO.son.on()) NEO.son.couper();
        else NEO.ACTES['son-etat']({dataset: {v: 'on'}});
      },
      'faire',
      0,
      'Le son'
    ],
    [
      'Ouvrir ma page sur un autre appareil',
      'qr code iphone telephone pc ordinateur tablette jeton installer ecran accueil lien',
      'q',
      'Un code à viser avec ton iPhone, ou un jeton pour un ordinateur.',
      acte('acces'),
      'faire',
      0,
      'Autre appareil'
    ],
    [
      'Relire mes données',
      'actualiser recharger rafraichir verifier',
      'a',
      "Je vais voir s'il y a du nouveau.",
      () => {
        B().toast("Je regarde s'il y a du nouveau.");
        B().start();
      },
      'faire',
      0,
      'Relire'
    ],
    ['Le plan du clavier', 'raccourcis touches aide', '?', 'Toutes les touches, sur un vrai clavier.', () => plan(), 'aide', 1, 'Ce plan'],
    [
      'Une lettre sur tout',
      'raccourcis lettres sans souris',
      'f',
      "Tape la lettre affichée : c'est comme un clic.",
      () => NEO.fermer(() => setTimeout(lettres, 320)),
      'aide',
      1,
      'Lettres'
    ]
  ];
  const titre = (g) => (typeof g[0] === 'function' ? g[0]() : g[0]);

  /* ---------- l'index : tout ce qui porte un nom ---------- */
  const IC = {
    geste: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    ecran: '<rect x="3.500" y="5" width="17" height="12" rx="2"/><path d="M9 20.500h6"/>',
    poste: '<path d="M4 12l8-8h7v7l-8 8z"/><circle cx="15.500" cy="8.500" r="1"/>',
    enseigne:
      '<path d="M4 10l1.500-5h13L20 10M4 10a2.700 2.700 0 005.300 0 2.700 2.700 0 005.400 0A2.700 2.700 0 0020 10M5.500 12.500V20h13v-7.500"/>',
    ville: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0113 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
    mois: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
    due: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    dette: '<path d="M9 6L4 11l5 5M4 11h10a6 6 0 016 6v1"/>',
    abo: '<path d="M19.500 9A8 8 0 005 8.500M4.500 15A8 8 0 0019 15.500M19.500 4v5h-5M4.500 20v-5h5"/>',
    piste: '<path d="M12 3l8 8.500L12 21l-8-9.500z"/><path d="M4 11.500h16"/>',
    chiffre: '<path d="M4 19V5M4 19h16M8 15l3.500-4 3 2.500L20 7"/>',
    fil: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9.500h8M8 13h8M8 16h4"/>',
    op: '<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.500 9h5M9.500 13h5"/>',
    epoque: '<path d="M5 20.500V4h12l-2.500 4L17 12H5"/>',
    mot: '<path d="M5 4.500h10a3 3 0 013 3V20H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10M9 8h5"/>',
    source: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17"/>'
  };
  let IX = null,
    IXM = null;
  NEO.trouvables = []; // d'autres modules y ajoutent ce qu'ils savent ouvrir (épingles, repères de vie)
  const dansJours = (d) => {
    const n = B().diffDays(NEO.M.today, d);
    return n < 0 ? 'il y a ' + B().plural(-n, 'jour') : n === 0 ? "aujourd'hui" : n === 1 ? 'demain' : 'dans ' + n + ' jours';
  };
  function index() {
    const M = NEO.M;
    if (IX && IXM === M) return IX;
    const b = B(),
      X = NEO.base(M),
      T = NEO.T,
      L = [];
    // k : famille ; n : nom ; m : mots en plus ; s : ce que c'est ; v : valeur, calculée si on l'affiche ; q : question pour l'aperçu ; w : poids
    const plus = (k, n, s, go, o) => {
      if (n) L.push(Object.assign({k, n: String(n), s, go, w: 0}, o || {}));
    };
    GESTES.forEach((g) => {
      if (!g[6] || souris()) plus('geste', titre(g), 'Geste', g[4], {m: g[1], d: g[3], touche: souris() ? g[2] : null, court: g[7], w: 12});
    });
    Object.keys(ESP).forEach((k) => plus('ecran', ESP[k][0], 'Écran', aller(k), {m: ESP[k][1], d: ESP[k][2], w: 11}));
    BLOCS.forEach((x) => plus('ecran', x[0], 'Dans ' + ESP[x[2]][0], aller(x[2], x[3]), {m: x[1], d: x[4], w: 9}));
    Object.keys(NEO.NOMV).forEach((v) =>
      plus('ecran', NEO.NOMV[v], 'Dossier', () => NEO.dossier(v), {m: (DOS[v] || [''])[0], d: (DOS[v] || ['', ''])[1], w: 7})
    );
    CARTES.forEach((x) =>
      plus('ecran', x[0], 'Dans ' + NEO.NOMV[x[2]], () => NEO.fermer(() => NEO.dossier(x[2], x[3])), {m: x[1], d: x[4], w: 8})
    );
    const nb = (n) => b.plural(n, 'paiement'),
      // le même total que dans sa fiche : remboursements déduits ; rien payé, c'est ce que tu y as reçu
      prix = (g, env) => {
        const v = g.nb ? NEO.coute(g.L, env) : 0;
        return v > 0 ? v : g.recu;
      };
    Object.values(X.cats).forEach((g) =>
      plus('poste', g.nom, 'Poste, ' + nb(g.nb), () => NEO.fichePoste(g.cle), {
        id: 'cat:' + g.cle,
        v: () => P0(prix(g, false)),
        q: g.nom,
        w: 8 + Math.min(4, Math.log(1 + g.nb)),
        teinte: window.HORIZON.TEINTE[(b.groupOf(g.cle) || {}).nom]
      })
    );
    Object.values(X.marchands).forEach((g) => {
      if (g.nom)
        plus('enseigne', g.nom, nb(g.nb) + ', le dernier ' + dansJours(g.der), () => NEO.ficheMarchand(g.cle), {
          id: 'march:' + g.cle,
          v: () => P0(prix(g, NEO.envois(g.L))),
          q: g.nom,
          w: Math.min(6, Math.log(1 + g.nb) * 1.4)
        });
    });
    Object.values(X.villes).forEach((g) => plus('ville', g.nom, 'Ville, ' + nb(g.nb), null, {v: () => P0(prix(g, false)), q: g.nom, w: 3}));
    M.months.forEach((m) => plus('mois', b.fml(m), 'Mois', null, {v: () => P0((M.stat[m] || {dep: 0}).dep), q: 'bilan ' + b.deM(m), w: 4}));
    M.months
      .map((m) => m.slice(0, 4))
      .filter((y, i, A) => A.indexOf(y) === i)
      .forEach((y) => plus('mois', y, 'Année', null, {m: 'annee', q: 'bilan de ' + y, w: 5}));
    if (NEO.chapitres)
      NEO.chapitres
        .liste()
        .forEach((x, k) =>
          plus(
            'epoque',
            x.titre,
            'Chapitre ' + (k + 1) + ', ' + b.plural(Math.round(x.jours / 30.4) || 1, 'mois', 'mois'),
            () => NEO.ACTES.chapitre({dataset: {k}}),
            {m: 'chapitre epoque', v: () => P0(x.dep), w: 4}
          )
        );
    b.dues(M).forEach((u) => {
      const x = u.e,
        i = T.idx(u.d);
      if (i == null) return;
      const o = (T.obl[i] || []).find((y) => y.e === x) || (T.obl[i] || []).find((y) => Math.abs(y.montant - u.v) < 0.005);
      plus(
        'due',
        x.objet || x.beneficiaire,
        u.retard ? b.quandDu(M, x).replace(/^./, (c) => c.toUpperCase()) : 'Le ' + b.fj(u.d) + ', ' + dansJours(u.d),
        o ? () => NEO.ficheEcheance(o, i) : () => NEO.ACTES.jour({dataset: {j: u.d}}),
        {m: 'echeance ' + (x.beneficiaire || ''), v: () => P(u.v), w: 5}
      );
    });
    M.dettes.list.forEach((x, k) =>
      plus('dette', x.nom, x.reste > 0 ? 'À rendre' : 'Dette soldée', () => NEO.ficheDette(k), {
        m: 'dette rembourser',
        v: () => (x.reste > 0 ? P(x.reste) : ''),
        w: 5
      })
    );
    M.fixes.forEach((r) =>
      plus('abo', r.libelle, 'Abonnement, ' + b.quandRec(r, 1), () => NEO.ficheAbonnement(r), {
        m: 'abonnement ' + r.cat,
        v: () => P(r.montant),
        w: 5
      })
    );
    if (window.PISTES)
      window.PISTES.liste(M, T).forEach((p) =>
        plus('piste', p.nom || p.titre, 'Piste pour gagner', () => NEO.fichePiste(p.id), {
          m: 'piste gagner ' + (p.titre || ''),
          v: () => (p.gainDu > 0 ? '+' + P0(p.gainDu) : ''),
          d: p.resume,
          w: 4
        })
      );
    (M.D.mesures || []).forEach((x) =>
      plus('chiffre', x.nom, 'Chiffre du dehors', () => NEO.chiffres.fiche(x.id), {id: 'mesure:' + x.id, m: x.groupe, d: x.explique, w: 4})
    );
    if (window.FIL)
      window.FIL.liste(M).forEach((x) =>
        plus('fil', x.titre, 'Nouvelle du ' + b.fj(x.date), () => NEO.ACTES['fi-ouvrir']({dataset: {id: x.id}}), {d: x.resume, w: 1})
      );
    (M.D.actions || []).forEach((a) => {
      if (!a.fait)
        plus(
          'dette',
          b.enTitre(
            NEO.choseCourte(a.texte)[0].replace(/^./, (x) => x.toUpperCase()),
            90
          ),
          'À faire' + (a.echeance ? ' au plus tard le ' + b.fj(String(a.echeance).slice(0, 10)) : ''),
          () => NEO.dossier('accueil', 'actions'),
          {m: 'demarche', d: a.texte, w: 2}
        );
    });
    if (NEO.monde)
      NEO.monde
        .sources()
        .forEach((s) =>
          plus('source', s.nom, 'Source que je lis', () => NEO.monde.ficheSource(s.id), {m: 'source ' + (s.lieu || ''), w: 0})
        );
    NEO.trouvables.forEach((f) => {
      try {
        f(M, plus);
      } catch (x) {
        console.error(x);
      }
    });
    L.forEach((x) => {
      x.p = plat(x.n);
      x.W = x.p.split(' ');
      x.K = plat(x.m || '')
        .split(' ')
        .filter(Boolean);
    });
    IX = L;
    IXM = M;
    return L;
  }
  NEO.apres.push(() => {
    IX = null;
  });

  /* ---------- chercher, même avec une faute ---------- */
  // nombre de fautes entre deux mots (une lettre changée, oubliée, en trop, ou deux lettres inversées), arrêté à max
  function fautes(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 9;
    let p2 = null,
      p = [],
      i,
      j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      const c = [i];
      let mn = i;
      for (j = 1; j <= b.length; j++) {
        const d = a[i - 1] === b[j - 1] ? 0 : 1;
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + d);
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        mn = Math.min(mn, c[j]);
      }
      if (mn > max) return 9;
      p2 = p;
      p = c;
    }
    return p[b.length];
  }
  const recents = () => NEO.ls('pal-recents') || {},
    cleDe = (x) => x.k + ':' + x.p;
  function note(x, q, Q) {
    if (x.p === q) return 100;
    if (x.p.startsWith(q)) return 92 - Math.min(8, (x.p.length - q.length) / 6);
    let s = 0,
      ordre = -1,
      suite = true;
    for (const t of Q) {
      let i = x.W.findIndex((w) => w.startsWith(t));
      if (i >= 0) {
        s += 74 + (i === 0 ? 6 : 0) + (x.W.includes(t) ? 8 : 0);
        if (i <= ordre) suite = false;
        ordre = i;
        continue;
      }
      if (x.K.some((w) => w.startsWith(t))) {
        s += x.K.includes(t) ? 76 : 62;
        continue;
      }
      if (t.length > 3 && x.p.includes(t)) {
        s += 50;
        continue;
      }
      const max = t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0;
      const proche = (w) => fautes(t, w.slice(0, Math.max(t.length, w.length > t.length + 2 ? t.length : w.length)), max) <= max;
      if (max && x.W.some(proche)) {
        s += 50;
        continue;
      }
      if (max && x.K.some(proche)) {
        s += 36;
        continue;
      } // une faute dans le nom vaut mieux qu'une faute dans un mot voisin
      return 0;
    }
    return s / Q.length + (suite && Q.length > 1 ? 4 : 0);
  }
  const LIENS = new Set(
    'a au aux chez dans de des du en et l la le les ma mes mon par pour sa sur ta tes ton un une d ouvre ouvrir va aller voir montre affiche moi'.split(
      ' '
    )
  );
  function chercher(q, max) {
    const M = NEO.M;
    if (!M || !q || !q.trim()) return [];
    const p = plat(q),
      Q = p.split(' ').filter((w) => w && !LIENS.has(w)),
      b = B(),
      R = [];
    if (!Q.length || Q.length > 5) return [];
    // un prix exact : les paiements de ce montant
    const px = q.trim().match(/^(\d{1,5})(?:[.,](\d{1,2}))?\s*€?$/);
    if (px) {
      const v = +px[1] + (px[2] ? +px[2].padEnd(2, '0') / 100 : 0),
        L = NEO.base(M).L.filter((x) => Math.abs(Math.abs(x.v) - v) < 0.005);
      if (!L.length || (/^20[2-3]\d$/.test(px[1]) && !px[2])) return chercherNom(p, Q, max);
      L.slice(-(max || 6))
        .reverse()
        .forEach((x) =>
          R.push({
            k: 'op',
            n: x.nom || x.o.libelle,
            s: 'Opération du ' + b.fj(x.date) + ' ' + x.date.slice(0, 4),
            v: () => P(x.v),
            go: () => NEO.ficheOperation(x.o),
            note: 80
          })
        );
      return R;
    }
    return chercherNom(p, Q, max);
  }
  function surnom(p) {
    let c = null;
    try {
      c = C.comprendre(p);
    } catch (x) {
      return null;
    }
    if (!c || c.mots.length || (c.per || []).length) return null;
    if (c.m === 'mesure' && c.mesure) return 'mesure:' + c.mesure;
    const E = c.ents || [];
    return E.length === 1 && /^(cat|march)$/.test(E[0].t) && E[0].v.length === 1 ? E[0].t + ':' + E[0].v[0] : null;
  }
  function chercherNom(p, Q, max) {
    const H = recents(),
      q = Q.join(' ');
    let R = [];
    index().forEach((x) => {
      const s = Math.max(note(x, q, Q), p !== q && x.p === p ? 100 : 0);
      if (s < 46) return;
      const h = H[cleDe(x)];
      R.push([s + x.w + (h ? Math.min(8, 2 + h[0]) : 0), s, x]);
    });
    // un surnom que je connais (« macdo », « clopes », « gasoil ») : la même chose sous son vrai nom, en premier
    const s0 = surnom(p);
    if (s0) {
      const x = index().find((y) => y.id === s0),
        dj = R.find((r) => r[2] === x);
      if (x && !dj) R.push([99 + x.w, 99, x]);
    }
    R.sort((a, b) => b[0] - a[0]);
    const top = R.length ? R[0][1] : 0;
    R = R.filter((r) => r[1] >= top - 34 && (top < 60 || r[1] >= 50) && (Q.length < 2 || r[1] >= 60 || r[1] >= top));
    const vus = new Set();
    R = R.filter((r) => {
      const c = r[2].k + r[2].p;
      if (vus.has(c)) return false;
      vus.add(c);
      return true;
    });
    // rien ne porte ce nom : le texte brut de la banque, peut-être
    if (!R.length && q.length >= 3) {
      const b = B();
      return NEO.base(NEO.M)
        .L.filter((x) => plat(x.o.libelle).includes(q))
        .slice(-3)
        .reverse()
        .map((x) => ({
          k: 'op',
          n: x.nom || x.o.libelle,
          s: 'Opération du ' + b.fj(x.date) + ' ' + x.date.slice(0, 4),
          v: () => P(x.v),
          go: () => NEO.ficheOperation(x.o),
          note: 50
        }));
    }
    return R.slice(0, max || 6).map((r) => Object.assign({}, r[2], {note: r[1]}));
  }

  /* ---------- la liste ---------- */
  let L = [],
    sel = -1,
    mots = [];
  // les lettres tapées ressortent dans le nom
  function gras(n) {
    return n
      .split(/(\s+|['’(),-]+)/)
      .map((w) => {
        const p = plat(w),
          t = mots.find((m) => p && p.startsWith(m));
        return t && p.length === w.length ? '<b>' + e(w.slice(0, t.length)) + '</b>' + e(w.slice(t.length)) : e(w);
      })
      .join('');
  }
  const ligne = (x, k) =>
    '<button type="button" role="option" tabindex="-1" id="pl-' +
    k +
    '" class="pl-r" aria-selected="' +
    (k === sel) +
    '" data-act="pl-ouvrir" data-k="' +
    k +
    '"><span class="pl-ic"' +
    (x.teinte ? ' style="color:' + x.teinte + '"' : '') +
    '>' +
    NEO.svg(IC[x.k], 20) +
    '</span><span class="pl-n"><span>' +
    gras(x.n) +
    '</span><small>' +
    e(x.s) +
    '</small></span><span class="pl-v">' +
    (x.touche ? '<kbd>' + e(x.touche.toUpperCase()) + '</kbd>' : x.v ? x.v() : '') +
    '</span></button>';
  function lignes(R, q) {
    L = R;
    sel = -1;
    mots = plat(q || '')
      .split(' ')
      .filter((w) => w && !LIENS.has(w));
    return R.length ? '<div class="pl-liste" id="pl-liste" role="listbox" aria-label="Aller à">' + R.map(ligne).join('') + '</div>' : '';
  }
  // sans rien écrire : ce que tu ouvres souvent, puis les gestes
  function habituels(max) {
    const H = recents(),
      T = index()
        .filter((x) => H[cleDe(x)])
        .sort((a, b) => H[cleDe(b)][0] * 3 + H[cleDe(b)][1] / 864e5 - H[cleDe(a)][0] * 3 - H[cleDe(a)][1] / 864e5)
        .slice(0, 4);
    return T.concat(index().filter((x) => x.k === 'geste' && !T.includes(x))).slice(0, max || 8);
  }
  // la même liste, en pastilles, quand le champ est vide
  function puces(max) {
    L = habituels(max);
    sel = -1;
    mots = [];
    return (
      '<div class="pl-liste pl-puces" id="pl-liste" role="listbox" aria-label="Aller vite">' +
      L.map(
        (x, k) =>
          '<button type="button" role="option" tabindex="-1" id="pl-' +
          k +
          '" class="pl-r" aria-selected="false" data-act="pl-ouvrir" data-k="' +
          k +
          '">' +
          (x.touche ? '<kbd>' + e(x.touche.toUpperCase()) + '</kbd>' : '') +
          '<span>' +
          e(x.court || x.n) +
          '</span></button>'
      ).join('') +
      '</div>'
    );
  }
  function viser(k) {
    if (!L.length) return null;
    sel = k < 0 ? L.length - 1 : k >= L.length ? 0 : k;
    const c = $('d-q');
    document.querySelectorAll('#pl-liste .pl-r').forEach((b, i) => {
      b.setAttribute('aria-selected', String(i === sel));
      if (i === sel) b.scrollIntoView({block: 'nearest'});
    });
    if (c) c.setAttribute('aria-activedescendant', 'pl-' + sel);
    return L[sel];
  }
  function partir(x) {
    const H = recents(),
      c = cleDe(Object.assign({p: plat(x.n)}, x));
    if (x.k !== 'op') {
      H[c] = [(H[c] || [0])[0] + 1, Date.now()];
      const K = Object.keys(H).sort((a, b) => H[b][1] - H[a][1]);
      K.slice(40).forEach((k) => delete H[k]);
      NEO.ls('pal-recents', H);
    }
    if (x.go) x.go();
    else if (x.q) {
      const r = C.demander(x.q, null, {neuf: true});
      if (r && r.cadre) NEO.surCadre(r.cadre);
      else NEO.demander(x.q);
    }
  }
  NEO.ACTES['pl-ouvrir'] = (b) => {
    const x = L[+b.dataset.k];
    if (x) partir(x);
  };
  // l'aperçu d'un endroit qui n'est pas une question : ce que c'est, et comment y aller sans la souris
  const apercu = (x) =>
    '<article class="d-carte pl-ap"><p class="pl-apn">' +
    e(x.n) +
    '</p>' +
    (x.v && !x.touche ? '<p class="d-gros">' + x.v() + '</p>' : '') +
    '<p class="d-phrase">' +
    NEO.texte(x.d || x.s) +
    '</p>' +
    (x.touche ? '<p class="n-note">Sans ouvrir ce champ : la touche <kbd>' + e(x.touche.toUpperCase()) + '</kbd></p>' : '') +
    '</article>';

  /* ---------- le clavier ---------- */
  const couche = () => {
    const f = $('n-feuille'),
      c = $('classique');
    return f && f.classList.contains('on') ? f : c && c.classList.contains('on') ? c : null;
  };
  const cadre = (s) => {
    // la carte, ou le tiroir qui la porte ; sur ordinateur ce tiroir n'a pas de boîte
    const r = s._t && s._t.getBoundingClientRect();
    return r && r.height ? r : s.getBoundingClientRect();
  };
  const blocs = () => [...document.querySelectorAll('#m-' + NEO.espace + ' .n-bloc')].filter((s) => cadre(s).height > 20);
  // le bloc devant toi : celui qui occupe le haut de l'écran
  const devant = () => blocs().filter((s) => cadre(s).bottom > 130 && cadre(s).top < innerHeight * 0.6)[0] || null;
  let visee = null;
  function sauter(d) {
    const S = blocs().sort((a, b) => cadre(a).top - cadre(b).top || cadre(a).left - cadre(b).left);
    if (!S.length) return;
    // un bloc visé peut s'être vidé en se dessinant : on repart alors de l'endroit où l'écran se trouve
    const haut = (s) => cadre(s).top - 74,
      ici = (s) => Math.abs(haut(s)) < 60;
    let i;
    if (visee && S.includes(visee) && Math.abs(haut(visee)) < innerHeight) {
      i = S.indexOf(visee) + d;
      while (S[i] && ici(S[i]) && (d < 0 || S[i + 1])) i += d; // déjà devant toi : celui d'à côté
    } else {
      i = d > 0 ? S.findIndex((s) => haut(s) > 60) : S.filter((s) => haut(s) < -60).length - 1;
      if (d > 0 && i < 0) i = S.length - 1;
    }
    if (i < 0) {
      visee = null;
      NEO.glisser(0);
      return;
    }
    visee = S[Math.min(S.length - 1, i)];
    const id = visee.id.slice(2);
    setTimeout(() => NEO.sommaire.aller(id), 0);
  }
  const TOUCHES = [].concat(
    Object.keys(ESP).map((k, i) => ({k: String(i + 1), code: 'Digit' + (i + 1), n: ESP[k][0], d: ESP[k][2], f: aller(k), g: 'aller'})),
    [
      {k: 'j', n: 'Bloc suivant', court: 'Bloc suivant', d: "Descendre d'un bloc.", f: () => sauter(1), g: 'aller'},
      {k: 'k', n: 'Bloc précédent', court: "Bloc d'avant", d: "Remonter d'un bloc.", f: () => sauter(-1), g: 'aller'},
      {
        k: '/',
        n: 'Demande-moi tout',
        court: 'Demander',
        d: 'Une question, un magasin, un écran, un prix : tout part de là. Ctrl K marche aussi.',
        f: () => NEO.demander(),
        g: 'aller'
      }
    ],
    GESTES.map((x) => ({k: x[2], n: () => titre(x), d: x[3], f: x[4], g: x[5], court: x[7]}))
  );
  const AUTRES = [
    ['←→', '← →', 'Voyager dans le temps', 'Dans la ville, un jour à la fois. Avec Maj, une semaine.'],
    ['+-', '+ −', 'Approcher, reculer', 'De la semaine à toute ta vie.'],
    ['Home', 'Début', "Revenir à aujourd'hui", 'Où que tu sois dans la ville.'],
    ['Enter', 'Entrée', 'Prouver ce chiffre', 'Sur le grand chiffre : le calcul, ligne par ligne.'],
    ['Escape', 'Échap', 'Fermer, revenir', 'Un écran à la fois.']
  ];
  NEO.touches = TOUCHES; // les autres modules y ajoutent les leurs
  const laquelle = (ev) =>
    TOUCHES.find(
      (t) =>
        (t.code && ev.code === t.code && !ev.shiftKey) ||
        ev.key === t.k ||
        (t.k.length === 1 && /[a-z]/.test(t.k) && String(ev.key).toLowerCase() === t.k && !ev.shiftKey)
    );
  document.addEventListener('keydown', (ev) => {
    if (
      !NEO.M ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.altKey ||
      ev.defaultPrevented ||
      LT ||
      /INPUT|TEXTAREA|SELECT/.test((ev.target || {}).tagName) ||
      (ev.target || {}).isContentEditable
    )
      return;
    const c = couche(),
      t = laquelle(ev);
    if (!t || t.k === '/') return; // « / » est déjà écouté par « Demande-moi tout »
    if (c && !/^[f?]$/.test(t.k)) return; // une fiche est ouverte : seules l'aide et les lettres marchent, le reste est à elle
    if (c && document.querySelector('.n-pan .ti,.n-pan .pl-clavier')) return;
    ev.preventDefault();
    if (t.k === 'f') {
      lettres();
      return;
    }
    t.f();
  });

  /* ---------- « f » : une lettre sur tout ce qui se touche ---------- */
  let LT = null;
  const ALPHA = 'fjdkslgheiruoaznvmcpbtyxwq';
  function lettres() {
    if (LT) {
      ranger();
      return;
    }
    const z = couche() || document,
      H = innerHeight,
      W = innerWidth,
      T = [];
    z.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[tabindex="0"],[role=button]').forEach((x) => {
      if (x.disabled || (x.getAttribute('tabindex') === '-1' && !x.dataset.act)) return;
      const r = x.getBoundingClientRect();
      if (r.width < 6 || r.height < 6 || r.bottom < 4 || r.top > H - 4 || r.right < 4 || r.left > W - 4) return;
      const cx = Math.min(W - 2, Math.max(1, r.left + r.width / 2)),
        cy = Math.min(H - 2, Math.max(1, r.top + r.height / 2)),
        d = document.elementFromPoint(cx, cy);
      if (!d || !(x === d || x.contains(d) || (d.contains(x) && x.tagName !== 'BUTTON'))) return;
      T.push({x, r});
    });
    if (!T.length) {
      B().toast('Rien à toucher ici.');
      return;
    }
    const n = T.length,
      k = n <= ALPHA.length ? 1 : 2,
      base = k === 1 ? ALPHA.length : Math.max(8, Math.min(ALPHA.length, Math.ceil(Math.sqrt(n))));
    T.forEach((t, i) => {
      t.c = k === 1 ? ALPHA[i] : ALPHA[Math.floor(i / base)] + ALPHA[i % base];
    });
    const o = document.createElement('div');
    o.id = 'pl-lettres';
    o.setAttribute('aria-hidden', 'true');
    o.innerHTML = T.map((t) => {
      const g = t.r.width * t.r.height > W * H * 0.2,
        x = g ? Math.max(0, t.r.left) + t.r.width / 2 - 12 : t.r.left + Math.min(8, t.r.width / 3),
        y = g ? (Math.max(0, t.r.top) + Math.min(H, t.r.bottom)) / 2 : t.r.top - 6;
      return (
        '<b style="left:' +
        Math.max(2, Math.min(W - 34, x)).toFixed(0) +
        'px;top:' +
        Math.max(2, Math.min(H - 26, y)).toFixed(0) +
        'px">' +
        t.c.toUpperCase() +
        '</b>'
      );
    }).join('');
    document.body.appendChild(o);
    LT = {T, o, s: ''};
    ['scroll', 'resize', 'pointerdown', 'blur'].forEach((v) => addEventListener(v, ranger, {passive: true, capture: true, once: true}));
  }
  function ranger() {
    if (!LT) return;
    LT.o.remove();
    LT = null;
    ['scroll', 'resize', 'pointerdown', 'blur'].forEach((v) => removeEventListener(v, ranger, {capture: true}));
  }
  document.addEventListener(
    'keydown',
    (ev) => {
      if (!LT) return;
      if (/^(Shift|Control|Alt|Meta|CapsLock)$/.test(ev.key)) return;
      ev.preventDefault();
      ev.stopPropagation();
      const c = String(ev.key).toLowerCase();
      if (ev.key === 'Backspace') LT.s = LT.s.slice(0, -1);
      else if (c.length === 1 && ALPHA.includes(c)) LT.s += c;
      else {
        ranger();
        return;
      }
      const bons = LT.T.filter((t) => t.c.startsWith(LT.s));
      if (!bons.length) {
        ranger();
        return;
      }
      if (bons.length === 1 && bons[0].c === LT.s) {
        const x = bons[0].x;
        ranger();
        x.focus({preventScroll: true});
        if (!/INPUT|TEXTAREA|SELECT/.test(x.tagName) && !(x.getAttribute('tabindex') === '0' && !x.dataset.act && x.tagName !== 'BUTTON'))
          x.click();
        return;
      }
      [...LT.o.children].forEach((b, i) => {
        const t = LT.T[i],
          ok = t.c.startsWith(LT.s);
        b.hidden = !ok;
        if (ok) b.innerHTML = '<i>' + LT.s.toUpperCase() + '</i>' + t.c.slice(LT.s.length).toUpperCase();
      });
    },
    true
  );

  /* ---------- « ? » : le plan, sur un vrai clavier ---------- */
  const RANGS = {
    azerty: ['1234567890', 'azertyuiop', 'qsdfghjklm', 'wxcvbn?/'],
    qwerty: ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm?/']
  };
  let der = null,
    derT = 0;
  function plan() {
    const poser = (F) => {
      const fam = {aller: 'Aller', faire: 'Faire', voir: 'Regarder', aide: 'Aide'},
        de = (k) => TOUCHES.find((t) => t.k === k),
        nom = (t) => (typeof t.n === 'function' ? t.n() : t.n);
      const cle = (k) => {
        const t = de(k);
        return t
          ? '<button type="button" class="pl-t ' +
              t.g +
              '" data-act="pl-touche" data-k="' +
              e(k) +
              '" aria-label="' +
              e(k + ' : ' + nom(t)) +
              '"><b>' +
              e(k.toUpperCase()) +
              '</b><small>' +
              e(t.court || nom(t)) +
              '</small></button>'
          : '<span class="pl-t" aria-hidden="true"><b>' + e(k.toUpperCase()) + '</b></span>';
      };
      NEO.feuille({
        id: 'clavier',
        titre: 'Le plan du clavier',
        plein: true,
        classe: 'n-clavier',
        entete: '<h2 class="u-sr">Le plan du clavier</h2>',
        html:
          '<div class="pl-clavier"><p class="pl-dit" id="pl-dit" role="status"><b>Appuie sur une touche</b><span>Une fois pour voir, deux fois pour le faire.</span></p><div class="pl-tablette">' +
          RANGS[F].map((r, i) => '<div class="pl-rang r' + i + '">' + r.split('').map(cle).join('') + '</div>').join('') +
          '</div><div class="pl-autres">' +
          AUTRES.map(
            (a) =>
              '<button type="button" data-act="pl-touche" data-k="' + a[0] + '"><kbd>' + a[1] + '</kbd><span>' + a[2] + '</span></button>'
          ).join('') +
          '</div><p class="pl-fams">' +
          Object.keys(fam)
            .map((k) => '<span class="' + k + '"><i></i>' + fam[k] + '</span>')
            .join('') +
          '</p></div>',
        apres: () => {
          der = null;
          document.addEventListener('keydown', surPlan, true);
        },
        fermee: () => document.removeEventListener('keydown', surPlan, true)
      });
    };
    // le navigateur sait parfois si le clavier est français ; sinon, je suppose que oui
    const kb = navigator.keyboard;
    if (kb && kb.getLayoutMap)
      kb.getLayoutMap().then(
        (m) => poser(m.get('KeyQ') === 'q' ? 'qwerty' : 'azerty'),
        () => poser('azerty')
      );
    else poser('azerty');
  }
  function montrerTouche(k) {
    const t = TOUCHES.find((x) => x.k === k),
      a = AUTRES.find((x) => x[0] === k),
      d = $('pl-dit');
    if (!d || (!t && !a)) return;
    const deux = der === k && performance.now() - derT < 2600;
    der = k;
    derT = performance.now();
    const b = document.querySelector('.pl-clavier [data-k="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"]');
    if (b) {
      b.classList.remove('bas');
      void b.offsetWidth;
      b.classList.add('bas');
    }
    if (deux && t) {
      NEO.fermer(() => setTimeout(() => (t.k === 'f' ? lettres() : t.f()), 60));
      return;
    }
    d.innerHTML = '<b>' + e(t ? (typeof t.n === 'function' ? t.n() : t.n) : a[2]) + '</b><span>' + e(t ? t.d : a[3]) + '</span>';
  }
  NEO.ACTES['pl-touche'] = (b) => montrerTouche(b.dataset.k);
  function surPlan(ev) {
    if (
      ev.metaKey ||
      ev.ctrlKey ||
      ev.altKey ||
      /^(Escape|Tab|Shift)$/.test(ev.key) ||
      (/^(Enter| )$/.test(ev.key) && (ev.target || {}).tagName === 'BUTTON')
    )
      return;
    const t = laquelle(ev),
      k = t
        ? t.k
        : /^Arrow(Left|Right)$/.test(ev.key)
          ? '←→'
          : /^[+=-]$/.test(ev.key)
            ? '+-'
            : /^(Home|Enter)$/.test(ev.key)
              ? ev.key
              : null;
    if (k) {
      ev.preventDefault();
      ev.stopPropagation();
      montrerTouche(k);
    }
  }
  NEO.palette = {
    chercher,
    lignes,
    puces,
    habituels,
    viser,
    partir,
    apercu,
    index,
    fautes,
    lettres,
    ranger,
    plan,
    sauter,
    devant,
    souris,
    touches: TOUCHES,
    choix: () => (sel >= 0 ? L[sel] : null),
    liste: () => L
  };
})();
