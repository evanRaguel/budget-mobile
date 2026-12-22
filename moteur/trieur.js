'use strict';
/* Le trieur : devine à quoi correspond un paiement, dit pourquoi, et apprend de chaque réponse.
   Le même fichier sert à la page (navigateur) et aux robots (Node). Aucun réseau, aucune donnée ici.
   Il croise quatre preuves : l'enseigne, le prix au centime, les mots du libellé, et un petit dictionnaire de noms
   connus de tout le monde. Chaque preuve pèse d'autant plus qu'elle est nette et qu'elle est récente.

   TRIEUR.modele(opérations, règles) → T, qui sait :
     T.lire({libelle, montant, date}) → {cat, p, liste: [{cat, p}], indices: [{sorte, …}], marchand, ville}
     T.relire(opération déjà ajoutée) → la même chose, comme si elle n'avait jamais été classée
     T.ajouter({libelle, montant, date, categorie})   (une réponse : la lecture suivante en tient compte)
   TRIEUR.rejouer(opérations, règles) → sa note : chaque opération est devinée avec celles d'avant seulement
     {n, juste, parMois, courbe, sur: {seuil, n, ok}} ; « courbe » traduit sa confiance en vraie fréquence de réussite. */
(function (racine, fabrique) {
  const api = fabrique(racine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  racine.TRIEUR = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (racine) {
  let MA = racine.MARCHANDS || null;
  const INCONNU = 'À identifier';
  const nu = (s) =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
  const jour = (d) => Date.parse(String(d).slice(0, 10) + 'T12:00:00Z') / 864e5;

  /* ---------- ce que tout le monde sait : des noms et des mots de commerce, sans rien de personnel ---------- */
  const DICO = [
    [
      'Santé',
      'PHARMA\\w*|PHCIE|PHIE|DOCTEUR|DR|CABINET|DENTAIRE|DENTISTE|LABO\\w*|OPTIC\\w*|OPTIQUE|KINE\\w*|CLINIQUE|MEDICAL\\w*|SANTE|OSTEO\\w*|INFIRMIER\\w*'
    ],
    ['Tabac', 'TABAC\\w*|TIPARILLO|CIGAR\\w*|CIVETTE|VAPE|VAPOT\\w*'],
    ['Essence', 'STATION|VITO|TOTAL\\w*|RUBIS|SOL|ESSO|SHELL|AVIA|CARBURANT\\w*'],
    [
      'Courses',
      '\\w*MARKET|MARCHE|EPICERIE|SUPERETTE|SUPERMARCHE|HYPERMARCHE|EXPRESS|ALIMENT\\w*|BOULANG\\w*|BOUL|PAIN|FOURNIL|PRIMEUR|BOUCHERIE|FROMAGER\\w*|LIDL|ALDI|LEADER|CARREFOUR|AUCHAN|LECLERC|INTERMARCHE|MONOPRIX|FRANPRIX|CASINO|SPAR|VIVAL|NETTO|PICARD|GRAND FRAIS|BIO|BIOCOOP|SOFRESH|FRESH|PROXI|COCCI\\w*|ECOMAX|MATCH'
    ],
    [
      'Restauration rapide',
      'KEBAB|BURGER\\w*|PIZZA\\w*|TACOS|SNACK\\w*|POULET|CHICK\\w*|SUSHI|RESTO\\w*|FOOD\\w*|GRILL|BUFFET|SANDWICH\\w*|WOK|POKE|MCDONALD\\w*|MC DO|KFC|QUICK|SUBWAY|DOMINO\\w*|TRAITEUR|CREPE\\w*|BAGEL|RAMEN|THAI|DELIVEROO|SELECTA|CHINA'
    ],
    [
      'Sorties et loisirs',
      'BAR|PUB|BRASSERIE|CAFE|CLUB|CINEMA|CINE|UGC|PATHE|GAUMONT|LOUNGE|TAVERNE|PLAGE|BEACH|BOWLING|EVENT\\w*|CONCERT|RHUMERIE|MUSEE|ZOO|JARDIN|PARC|THEATRE|RESTAURANT|GLACIER|KARAOKE|DISCOTHEQUE'
    ],
    [
      'Coiffeur et vêtements',
      'COIFF\\w*|BARBER\\w*|BARBIER|HAIR|SALON|ZARA|CELIO|JULES|KIABI|PRIMARK|BERSHKA|FOOT LOCKER|FOOTLOCKER|JD|COURIR|SNIPES|JENNYFER|PULL'
    ],
    [
      'Shopping et équipement',
      'IKEA|ACTION|CASTORAMA|LEROY|BRICO\\w*|GIFI|DARTY|FNAC|BOULANGER|CULTURA|HEMA|FLYING TIGER|AMAZON|CDISCOUNT|VINTED|LA POSTE|LAPOSTE|COLISSIMO|PHOTOMATON|BAZAR|QUINCAILL\\w*'
    ],
    ['Sport', 'DECATHLON|INTERSPORT|GO SPORT|BASIC FIT|FITNESS\\w*|GYM|TENNIS|PADEL|FOOT\\w*|PISCINE|ESCALADE'],
    ['Entretien voiture', 'PNEU\\w*|GARAGE|AUTO|MOTO|CONTROLE TECH\\w*|LAVAGE|PIECES|NORAUTO|FEU VERT|MIDAS|SPEEDY|OSCARO'],
    ['Jeux vidéo', 'GAME\\w*|STEAM\\w*|NINTENDO|XBOX|PLAYSTATION|PSN|RIOT|EPIC|BLIZZARD|MICROMANIA'],
    [
      'Transports',
      'PARKING|PEAGE|TAXI|BUS|TRAIN|KARULIS|SNCF|TCL|RATP|UBER|BOLT|LIME|DOTT|VOI|NAVIGO|FLIXBUS|METRO|TRAM|VELO\\w*|INDIGO|EFFIA|FIL BLEU'
    ],
    ['Assurance auto', 'MAIF|MACIF|MATMUT|MAAF|GMF'],
    ['Abonnements et achats en ligne', 'NETFLIX|SPOTIFY|DISNEY|PRIME VIDEO|CANAL|GOOGLE|MICROSOFT|ADOBE|OPENAI|PAYPAL|DROPBOX|CHATGPT'],
    ['Logement et énergie', 'EDF|ENGIE|LOYER|CROUS|FONCIA|LAVERIE|WASH\\w*|LAVOMATIC|EAUX?'],
    ['Voyages', 'AIR FRANCE|CORSAIR|AIR CARAIBES|FRENCH BEE|HOTEL|BOOKING|AIRBNB|TRANSAVIA|EASYJET|RYANAIR'],
    ['Études', 'UNIVERSITE|CVEC|LIBRAIRIE|PAPETERIE|IMPRIM\\w*|COPY\\w*']
  ].map(([cat, m]) => [cat, new RegExp('(?:^|[^A-Z0-9])(' + m + ')(?=$|[^A-Z0-9])')]);

  /* ---------- ce que disent les lettres du lecteur de carte ---------- */
  const LECTEURS = [
    [/\bSUMUP\b/, 'SumUp', 'le petit lecteur de carte des artisans, des marchés et des food trucks'],
    [/\bZETTLE\b|\bIZETTLE\b/, 'Zettle', 'un petit lecteur de carte de commerçant indépendant'],
    [/\bCCV\b/, 'CCV', 'un lecteur de carte souvent posé sur une machine en libre-service'],
    [/\bSELECTA\b/, 'Selecta', "des distributeurs automatiques de boissons et d'en-cas"],
    [/\bPAYPLUG\b/, 'PayPlug', 'un paiement en ligne chez un commerçant'],
    [/\bLYF\b/, 'Lyf', 'une application de paiement'],
    [/^F /, 'F', 'un « F » en tête : des frais pris par ta banque']
  ];

  const PETITS = new Set(
    (
      'VIR INST WERO PRLV SEPA PAYLIB CARTE PAIEMENT PAIEMENTS SUMUP THE LES DES SAS SARL EURL SNC STE ' +
      'PSC FRANCE COM WEB SHOP ACHAT POUR AVEC CHEZ'
    ).split(' ')
  );
  let nomsVilles = new Set(),
    villesDe = null;
  function villes() {
    const V = MA && MA.villes ? MA.villes() : [];
    if (V !== villesDe) {
      villesDe = V;
      nomsVilles = new Set();
      V.forEach((v) =>
        nu(v.nom)
          .split(/[^A-Z0-9]+/)
          .forEach((w) => {
            if (w.length > 2) nomsVilles.add(w);
          })
      );
    }
    return nomsVilles;
  }
  const mots = (s) => {
    const V = villes();
    return [
      ...new Set(
        nu(s)
          .split(/[^A-Z0-9]+/)
          .filter((w) => w.length > 2 && !/^X*\d+$/.test(w) && !PETITS.has(w) && !V.has(w))
      )
    ];
  };
  const taille = (a) => (a < 3 ? 0 : a < 6 ? 1 : a < 10 ? 2 : a < 16 ? 3 : a < 25 ? 4 : a < 40 ? 5 : a < 80 ? 6 : a < 200 ? 7 : 8);
  const cents = (v) => Math.round(v * 100);
  const plus = (O, k, v) => {
    O[k] = (O[k] || 0) + v;
  };
  const somme = (O) => {
    let s = 0;
    for (const k in O) s += O[k];
    return s;
  };

  /* ---------- le modèle ---------- */
  // réglés en rejouant trois ans d'opérations dans l'ordre (voir rejouer) : la demi-vie en jours dit à quelle vitesse une habitude s'use
  const VIEUX = {ici: 900, prix: 100, mot: 900, fond: 290};
  const POIDS = {ici: 3, prix: 0.4, mot: 0.37, dico: 1, taille: 0.85, lieu: 0.15};
  function modele(ops, regles) {
    const T = {
      n: 0,
      fiches: new Map(),
      parM: new Map(),
      parPrix: new Map(),
      parMot: new Map(),
      taille: new Map(),
      lieu: new Map(),
      cats: {},
      regles: [],
      courbe: null,
      dernier: 0
    };
    const base = MA && MA.apprendre ? MA.apprendre([], regles || []) : {regles: []};
    T.regles = base.regles || [];
    T.ajouter = (o, cat) => ajouter(T, o, cat);
    T.lire = (o) => lire(T, o);
    // tu corriges un poste : toutes les preuves tirées de cette opération changent avec elle
    T.changer = (o, cat) => {
      const x = T.fiches.get(o);
      if (!x) {
        T.ajouter(o, cat);
        return;
      } // l'opération elle-même n'est jamais modifiée
      T.cats[x.cat]--;
      if (!T.cats[x.cat]) delete T.cats[x.cat];
      x.cat = cat;
      T.cats[cat] = (T.cats[cat] || 0) + 1;
    };
    T.oublier = (o) => {
      // la réponse est annulée : l'opération redevient inconnue
      const x = T.fiches.get(o);
      if (!x) return;
      T.fiches.delete(o);
      T.n--;
      T.cats[x.cat]--;
      if (!T.cats[x.cat]) delete T.cats[x.cat];
      [T.parM, T.parPrix, T.parMot, T.taille, T.lieu].forEach((M) =>
        M.forEach((L, k) => {
          const i = L.indexOf(x);
          if (i >= 0) {
            L.splice(i, 1);
            if (!L.length) M.delete(k);
          }
        })
      );
    };
    T.relire = (o) => {
      sauf = o;
      try {
        return lire(T, o);
      } finally {
        sauf = null;
      }
    }; // o doit être l'objet déjà ajouté
    (ops || []).forEach((o) => T.ajouter(o));
    return T;
  }
  const ranger = (M, k, x) => {
    const L = M.get(k);
    if (L) L.push(x);
    else M.set(k, [x]);
  };
  function decrire(o) {
    const v = +o.montant || 0,
      l = MA ? MA.lire(o.libelle) : {cle: nu(o.libelle), marchand: o.libelle, type: 'carte'};
    return {v, a: Math.abs(v), s: v < 0 ? '-' : '+', j: jour(o.date), l, W: mots(o.libelle)};
  }
  function ajouter(T, o, force) {
    const cat = force || o.categorie || o.cat;
    if (!cat || cat === INCONNU || cat === 'Autre') return;
    const d = decrire(o),
      x = {cat, a: d.a, j: d.j, o};
    T.fiches.set(o, x);
    if (d.l.cle) ranger(T.parM, d.s + d.l.cle, x);
    x.cle = d.l.cle;
    ranger(T.parPrix, d.s + cents(d.a), x);
    d.W.forEach((w) => ranger(T.parMot, d.s + w, x));
    ranger(T.taille, d.s + d.l.type + taille(d.a), x);
    if (d.l.zone) ranger(T.lieu, d.s + d.l.zone + taille(d.a), x);
    T.cats[cat] = (T.cats[cat] || 0) + 1;
    T.n++;
    if (d.j > T.dernier) T.dernier = d.j;
  }
  const age = (j, x, v) => Math.pow(0.5, Math.max(0, j - x) / v);
  // une preuve : combien de fois, dans quels postes, avec un poids qui baisse avec le temps
  let sauf = null; // une opération déjà classée se relit sans se regarder elle-même
  function compter(L, j, v, poids) {
    const S = {};
    let n = 0;
    (L || []).forEach((x) => {
      if (x.o === sauf) return;
      const p = age(j, x.j, v) * (poids ? poids(x) : 1);
      if (p > 1e-4) {
        plus(S, x.cat, p);
        n++;
      }
    });
    return {S, t: somme(S), n};
  }
  function lire(T, o) {
    const d = decrire(o),
      l = d.l,
      R = {marchand: l.marchand, ville: l.ville || null, indices: [], liste: []};
    const sur = (cat, sorte, plusloin) => {
      R.cat = cat;
      R.brut = R.p = 0.995;
      R.liste = [{cat, p: 0.995}];
      R.indices.push(Object.assign({sorte, cat}, plusloin || {}));
      return R;
    };
    for (const r of T.regles) {
      const vu = r.mots.length && r.mots.every((w) => d.W.includes(w) || String(l.cle).split(' ').includes(w));
      if (vu && r.cat !== INCONNU && (!r.m || ((r.m[0] == null || d.a >= r.m[0]) && (r.m[1] == null || d.a <= r.m[1]))))
        return sur(r.cat, 'regle', {mots: r.mots});
    }
    if (l.type === 'frais') return sur('Frais bancaires', 'frais');
    if (l.type === 'retrait') return sur("Retraits d'espèces", 'retrait');
    // le fond : ce que tu paies le plus souvent, sans rien savoir d'autre
    const cats = Object.keys(T.cats);
    if (!cats.length) {
      R.cat = INCONNU;
      R.p = R.brut = 0;
      return R;
    }
    const fond = {};
    cats.forEach((c) => {
      fond[c] = (T.cats[c] + 0.5) / (T.n + 0.5 * cats.length);
    });
    const score = {};
    cats.forEach((c) => {
      score[c] = Math.log(fond[c]) * 0.5;
    });
    // une preuve nette éloigne la note du fond ; k dit combien d'exemples il faut pour y croire
    const peser = (E, w, k) => {
      if (E.t > 0)
        cats.forEach((c) => {
          score[c] += w * Math.log(((E.S[c] || 0) + k * fond[c]) / (E.t + k) / fond[c]);
        });
    };
    const proche = (x) => {
      const e = Math.log((d.a + 0.5) / (x.a + 0.5));
      return Math.exp(-(e * e) / 0.18) + 0.03;
    };
    const nomme = l.cle && !/^COMMERCE SANS NOM/.test(l.cle); // « commerce sans nom » n'est pas une enseigne
    const ici = compter(nomme ? T.parM.get(d.s + l.cle) : null, d.j, VIEUX.ici, proche);
    peser(ici, POIDS.ici, 0.06);
    const P = T.parPrix.get(d.s + cents(d.a)) || [],
      ailleurs = P.filter((x) => x.cle !== l.cle),
      prix = compter(ailleurs, d.j, VIEUX.prix);
    peser(prix, POIDS.prix, 0.9);
    const vus = [];
    d.W.forEach((w) => {
      const E = compter(T.parMot.get(d.s + w), d.j, VIEUX.mot);
      if (!E.n) return;
      vus.push({w, E});
      if (!ici.n) peser(E, POIDS.mot, 0.35);
    });
    // le dictionnaire de tout le monde ne parle que des dépenses, et seulement des postes que tu utilises
    const D =
      d.v < 0 && l.type !== 'virement'
        ? DICO.map(([court, re]) => {
            const m = nu(o.libelle).match(re),
              c = m && (T.cats[court] ? court : Object.keys(T.cats).find((x) => x.startsWith(court + ' '))); // « Assurance auto » → son nom complet
            return c ? {cat: c, mot: m[1]} : null;
          }).filter(Boolean)
        : [];
    if (!ici.n)
      D.forEach((x) => {
        const S = {};
        S[x.cat] = 2 / D.length;
        peser({S, t: 2 / D.length, n: 1}, POIDS.dico, 0.12);
      });
    peser(compter(T.taille.get(d.s + l.type + taille(d.a)), d.j, VIEUX.fond), POIDS.taille, 6);
    if (l.zone) peser(compter(T.lieu.get(d.s + l.zone + taille(d.a)), d.j, VIEUX.fond), POIDS.lieu, 6);
    const mx = Math.max(...cats.map((c) => score[c]));
    let tot = 0;
    const L = cats.map((c) => {
      const p = Math.exp(score[c] - mx);
      tot += p;
      return {cat: c, p};
    });
    L.forEach((x) => {
      x.p /= tot;
    });
    L.sort((x, y) => y.p - x.p || (x.cat < y.cat ? -1 : 1));
    R.liste = L.slice(0, 6);
    R.cat = L[0].cat;
    R.brut = L[0].p;
    R.p = traduire(T.courbe, L[0].p);
    // un prix jamais vu à cet endroit pour ce poste : la réponse mérite moins de confiance qu'elle n'en a l'air
    R.prixConnu =
      !ici.n ||
      (T.parM.get(d.s + l.cle) || []).some((x) => x.o !== sauf && x.cat === R.cat && Math.abs(Math.log((d.a + 0.5) / (x.a + 0.5))) < 0.25);
    // de quoi l'expliquer en français, du plus fort au plus faible
    const tete = (E) => {
      const c = Object.keys(E).sort((x, y) => E[y] - E[x])[0];
      return {cat: c, n: E[c], sur: somme(E)};
    };
    const nb = (X) => {
      const S = {};
      X.forEach((x) => {
        if (x.o !== sauf) plus(S, x.cat, 1);
      });
      return tete(S);
    };
    if (ici.n) R.indices.push(Object.assign({sorte: 'ici', marchand: l.marchand}, nb(T.parM.get(d.s + l.cle))));
    if (prix.n) R.indices.push(Object.assign({sorte: 'prix', montant: d.a}, nb(ailleurs)));
    vus
      .sort((x, y) => tete(y.E.S).n / (y.E.t + 0.5) - tete(x.E.S).n / (x.E.t + 0.5))
      .slice(0, 2)
      .forEach((x) => {
        if (!ici.n) R.indices.push(Object.assign({sorte: 'mot', mot: x.w}, nb(T.parMot.get(d.s + x.w))));
      });
    if (!ici.n) D.forEach((x) => R.indices.push({sorte: 'dico', mot: x.mot, cat: x.cat}));
    const lec = LECTEURS.find((x) => x[0].test(nu(o.libelle)));
    if (lec) R.indices.push({sorte: 'lecteur', nom: lec[1], texte: lec[2]});
    return R;
  }

  /* ---------- sa note : rejouer l'histoire dans l'ordre ---------- */
  function rejouer(ops, regles, o) {
    const J = rejoueur(ops, regles, o);
    while (!J.pas(1e6));
    return J.R;
  }
  // la même chose par petits morceaux, pour ne pas bloquer l'écran : J.pas(n) relit n opérations et dit si c'est fini
  function rejoueur(ops, regles, o) {
    const O = (ops || [])
      .filter((x) => x.categorie || x.cat)
      .slice()
      .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    const T = modele([], regles),
      R = {n: 0, juste: 0, parMois: {}, paires: [], erreurs: []},
      depart = (o && o.depart) || 60;
    let i = 0;
    const une = (x) => {
      const vrai = x.categorie || x.cat;
      if (vrai === INCONNU || vrai === 'Autre') return;
      if (T.n >= depart) {
        const r = lire(T, x),
          ok = r.cat === vrai,
          m = String(x.date).slice(0, 7),
          g = (R.parMois[m] = R.parMois[m] || {n: 0, ok: 0});
        R.n++;
        g.n++;
        if (ok) {
          R.juste++;
          g.ok++;
        }
        R.paires.push([r.brut, ok ? 1 : 0]);
        if (!ok && o && o.erreurs) R.erreurs.push([x.date, x.libelle, x.montant, vrai, r.cat, +r.brut.toFixed(2)]);
      }
      ajouter(T, x);
    };
    const finir = () => {
      R.courbe = courbe(R.paires);
      R.justesse = R.n ? R.juste / R.n : 0;
      R.modele = T;
      T.courbe = R.courbe;
      const S = R.paires.filter((x) => traduire(R.courbe, x[0]) >= 0.9);
      R.sur = {n: S.length, ok: S.reduce((t, x) => t + x[1], 0)};
      if (!(o && o.paires)) delete R.paires;
    };
    return {
      R,
      pas(n) {
        for (let k = 0; k < n && i < O.length; k++) une(O[i++]);
        if (i >= O.length && !R.courbe && R.justesse == null) finir();
        return i >= O.length;
      },
      avance: () => (O.length ? i / O.length : 1)
    };
  }
  // la confiance annoncée devient une fréquence vraie : on range les anciennes réponses par confiance et on lisse (jamais décroissant)
  function courbe(L) {
    if (L.length < 40) return null;
    const P = L.slice().sort((x, y) => x[0] - y[0]),
      pas = Math.max(20, Math.round(P.length / 24)),
      G = [];
    for (let i = 0; i < P.length; i += pas) {
      const Q = P.slice(i, i + pas);
      if (Q.length < pas / 2 && G.length) {
        const g = G[G.length - 1];
        Q.forEach((q) => {
          g.x += q[0];
          g.y += q[1];
          g.n++;
        });
        continue;
      }
      G.push({x: Q.reduce((t, q) => t + q[0], 0), y: Q.reduce((t, q) => t + q[1], 0), n: Q.length});
    }
    const H = [];
    G.forEach((g) => {
      H.push({x: g.x, y: g.y, n: g.n});
      while (H.length > 1 && H[H.length - 2].y / H[H.length - 2].n > H[H.length - 1].y / H[H.length - 1].n) {
        const b = H.pop(),
          a = H[H.length - 1];
        a.x += b.x;
        a.y += b.y;
        a.n += b.n;
      }
    });
    return H.map((h) => [h.x / h.n, (h.y + 0.5) / (h.n + 1)]);
  }
  function traduire(C, p) {
    if (!C || !C.length) return p * 0.8;
    if (p <= C[0][0]) return C[0][1] * (C[0][0] > 0 ? p / C[0][0] : 1);
    for (let i = 1; i < C.length; i++)
      if (p <= C[i][0]) {
        const a = C[i - 1],
          b = C[i],
          k = (p - a[0]) / Math.max(1e-9, b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * k;
      }
    return C[C.length - 1][1];
  }
  return {
    modele,
    rejouer,
    rejoueur,
    traduire,
    mots,
    DICO,
    LECTEURS,
    INCONNU,
    POIDS,
    VIEUX,
    brancher: (m) => {
      MA = m;
      villesDe = null;
    }
  };
});
