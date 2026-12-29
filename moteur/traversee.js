'use strict';
/* La ligne 2034 : tes 96 prochains mois, joués une décision à la fois.
   Chaque route est calculée par le moteur des Futurs parallèles (NEO.futurs.calcul), jamais ici : l'arrivée est donc le même chiffre partout.
   Les décisions viennent de tes données : tes enveloppes, les pistes de ton agent, ton logement, ton embauche.
   Les bosses de la ligne sont tes vrais mois passés : ce que chacun t'a coûté de plus, ou de moins, que la moyenne de ses douze mois.
   Sur douze mois elles s'annulent toujours : elles changent le moment, jamais le total. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  // un hasard qui se rejoue : la même partie redonne la même ligne
  const hasard = (g) => () => {
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const MERS = [
    {id: 'calme', nom: 'Trafic fluide', dit: 'Aucune bosse : la prévision, telle quelle.'},
    {id: 'vraie', nom: 'Ton vrai trafic', dit: 'Tes vrais bons et mauvais mois reviennent.'},
    {id: 'tempete', nom: 'Trafic perturbé', dit: 'Tes vrais mois, et trois mois sans paye après ton embauche.'}
  ];

  /* ---------- 1. tes vrais mois, pour faire les bosses de la ligne ---------- */
  const variable = (o) => (o.k === 'depense' || o.k === 'rembachat') && B().groupOf(o.cat).nom !== 'Charges fixes';
  function passe(M) {
    const b = B(),
      dep = {},
      gros = {};
    M.ops.forEach((o) => {
      if (!variable(o)) return;
      dep[o.mois] = (dep[o.mois] || 0) - o.montant;
      if (o.montant < 0 && (!gros[o.mois] || o.montant < gros[o.mois].montant)) gros[o.mois] = o;
    });
    const j1 = M.ops.reduce((d, o) => (o.date < d ? o.date : d), M.today),
      debut = +j1.slice(8) > 5 ? b.nextM(j1.slice(0, 7)) : j1.slice(0, 7),
      der = b.prevM(M.cur),
      out = [];
    const fenetre = (fin, nom) => {
      const L = [];
      let m = fin;
      for (let i = 0; i < 12; i++) {
        L.unshift(m);
        m = b.prevM(m);
      }
      if (L[0] < debut || fin > der) return;
      const moy = b.sum(L, (x) => dep[x] || 0) / 12;
      out.push({nom, moy, mois: L.map((x) => ({m: x, v: b.r2(dep[x] || 0), d: b.r2(moy - (dep[x] || 0)), op: gros[x] || null}))});
    };
    if (der.slice(5) !== '12') fenetre(der, 'tes 12 derniers mois');
    for (let a = +der.slice(0, 4); a >= +debut.slice(0, 4); a--) fenetre(a + '-12', String(a));
    return out;
  }

  /* ---------- 2. les décisions ---------- */
  const rang = (T, m) => (m <= T.months[0] ? 0 : T.months.indexOf(m));
  const ajoute = (S, x) => (S.plus = (S.plus || []).concat(Array.isArray(x) ? x : [x]));
  const avance = (m, k) => {
    for (let i = 0; i < k; i++) m = B().nextM(m);
    return m;
  };
  const dizaine = (v) => Math.round(v / 10) * 10,
    sous = (v) => (B().r2(v) % 1 ? B().eur(v) : B().eur0(v));

  function bouees(M, g, mer) {
    const b = B(),
      T = M.traj,
      m0 = T.months[0],
      S0 = b.simDefaut(M),
      L = [],
      eur = (v) => b.eur0(v);
    // a. la vie de tous les jours
    const bud = M.proj.budVar,
      reel = M.proj.reel,
      choix = [{id: 'env', nom: 'Tes enveloppes', v: bud, regle: () => {}}];
    if (reel > bud * 1.12) {
      const mi = dizaine((bud + reel) / 2);
      choix.push({id: 'mi', nom: 'À mi-chemin', v: mi, regle: (S) => (S.vie = mi)});
    }
    if (Math.abs(reel - bud) > bud * 0.04) choix.push({id: 'reel', nom: "Ton rythme d'aujourd'hui", v: reel, regle: (S) => (S.vie = null)});
    L.push({
      id: 'rythme',
      m: m0,
      titre: 'Ta vie de tous les jours',
      question: 'Combien par mois pour vivre\u00a0?',
      dit: 'Courses, sorties, essence, tabac, tout ce qui varie. Ton loyer et tes abonnements sont comptés à part.',
      choix: choix.map((c) => Object.assign(c, {prix: eur(c.v) + ' par mois'})),
      agent: () => 'env'
    });
    // b. les pistes de ton agent : les plus grosses, une chance chacune
    const finC = (M.profil && M.profil.contrat && String(M.profil.contrat.fin || '').slice(0, 7)) || null;
    const pistes = (window.PISTES ? window.PISTES.liste(M) : [])
      .filter((p) => !p.fait && !/^(?:fait|plustard)$/.test(p.statut) && (p.mois >= 10 || p.unique >= 80) && p.cert > 0)
      .map((p) => {
        const du = String(p.gainDu || '').slice(0, 7),
          m = du && du > m0 ? du : m0,
          // un gain de paye s'arrête avec le contrat, une habitude avec l'embauche ; un forfait changé reste changé
          fin =
            p.fin && !p.mois // la fin d'une offre n'arrête pas ce qu'elle rapporte ensuite chaque mois
              ? String(p.fin).slice(0, 7)
              : p.groupe === 'rh' && finC
                ? finC
                : /^(?:telephone|abonnement)$/.test(p.groupe) || !T.hireM
                  ? T.months[T.months.length - 1]
                  : b.prevM(T.hireM),
          i = T.months.indexOf(m),
          z = T.months.indexOf(fin) < 0 ? T.months.length - 1 : T.months.indexOf(fin),
          n = Math.max(0, z - i + 1);
        return {p, m, i, au: T.months[z], n, tot: (p.unique || 0) + (p.mois > 0 ? n * p.mois : 0)};
      })
      .filter((x) => x.i >= 0 && x.i < 24 && x.n > 0 && x.tot > 150)
      .sort((x, y) => y.tot * y.p.cert - x.tot * x.p.cert);
    const vus = new Set(),
      gardees = pistes.filter((x) => !vus.has(x.p.groupe) && vus.add(x.p.groupe)).slice(0, 3);
    gardees.forEach((x) => {
      const p = x.p,
        ok = g() < p.cert,
        regle = (S, P) => {
          // avant de choisir, la voie montre ce que ça donnerait si ça marchait ; après, ce qui s'est vraiment passé
          if (!ok && P.espoir !== 'piste-' + p.id) return;
          if (p.mois > 0) ajoute(S, {du: x.m, au: x.au, v: p.mois, de: p.groupe === 'rh' ? 'paye' : 'piste', nom: p.nom});
          if (p.unique) ajoute(S, {du: x.m, au: x.m, v: p.unique, de: 'piste', nom: p.nom});
        };
      L.push({
        id: 'piste-' + p.id,
        piste: p.id,
        m: x.m,
        titre: p.nom,
        question: 'Tu tentes le coup\u00a0?',
        dit: p.titre,
        cert: p.cert,
        gagne: ok,
        gain: {mois: p.mois > 0 ? p.mois : 0, unique: p.unique || 0, au: x.au},
        choix: [
          {
            id: 'oui',
            nom: 'Je tente',
            prix: (p.mois > 0 ? sous(p.mois) + ' par mois' : sous(p.unique)) + (p.cert < 0.95 ? ', ' + b.chances(p.cert) : ''),
            regle
          },
          {id: 'non', nom: 'Je laisse passer', prix: 'rien ne change', regle: () => {}}
        ],
        agent: () => 'oui'
      });
    });
    // c. ton logement
    const h = T.hireM,
      d0 = S0.depart,
      dates = [d0, avance(d0, 3), avance(d0, 12), h && h > avance(d0, 13) ? h : null].filter(
        (m, i, A) => m && A.indexOf(m) === i && T.months.includes(m)
      );
    if (d0 !== 'jamais' && T.months.includes(d0) && S0.loyer > 0)
      L.push({
        id: 'logement',
        m: rang(T, d0) > 0 ? b.prevM(d0) : d0,
        titre: 'Ton logement',
        question: "Tu t'installes quand\u00a0?",
        dit: 'Ta part de loyer\u00a0: ' + eur(S0.loyer) + ' par mois, comme dans ta prévision.',
        choix: dates.map((m) => ({
          id: m,
          nom: 'En ' + b.fml(m),
          prix: m === d0 ? 'ce que ta prévision compte' : ecart(d0, m) + ' plus tard',
          regle: (S) => {
            if (m !== d0) S.depart = m;
          }
        })),
        agent: (P, C) => meilleureDate(P, C, dates, d0)
      });
    // d. la voiture : personne ne sait quand elle lâchera, le hasard choisit
    const voit = M.D.modele && M.D.modele.voiture ? M.D.modele.voiture : B().PERSO && B().PERSO.voiture;
    if (voit || M.ops.some((o) => o.cat === 'Entretien voiture')) {
      const i = 13 + Math.floor(g() * 24);
      L.push({
        id: 'voiture',
        m: T.months[i],
        titre: 'Ta voiture lâche',
        question: 'Tu remets combien dedans\u00a0?',
        dit: "La date est tirée au sort\u00a0: personne ne la connaît. Le prix, c'est toi.",
        choix: [2500, 5000, 8000].map((v) => ({
          id: String(v),
          nom: v === 2500 ? 'Une petite occasion' : v === 5000 ? 'Une occasion plus récente' : 'Une presque neuve',
          prix: eur(v) + " d'un coup",
          regle: (S, P) => ajoute(S, {du: P.date('voiture'), au: P.date('voiture'), v: -v, de: 'voiture'})
        })),
        agent: (P, C) => C.voiture || '2500'
      });
    }
    // e. l'embauche et ce qu'elle change
    if (h) {
      const r = ((M.profil && M.profil.revenus) || []).find((x) => b.n(x.net) >= 1500) || {},
        net = b.n(r.net) || S0.embauche,
        V = [b.n(r.bas), net, b.n(r.haut)].filter((v, i, A) => v > 0 && A.indexOf(v) === i);
      if (V.length > 1)
        L.push({
          id: 'embauche',
          m: h,
          titre: 'Ta première vraie paye',
          question: 'Tu vises combien\u00a0?',
          dit: 'Les trois montants que ta prévision surveille. Le vrai dépendra de ta négociation et du marché.',
          choix: V.map((v) => ({
            id: String(v),
            nom: v === net ? 'Le milieu' : v < net ? 'Le bas' : 'Le haut',
            prix: eur(v) + ' net par mois',
            regle: (S) => {
              if (v !== S0.embauche) S.embauche = v;
            }
          })),
          agent: (P, C) => C.embauche || String(net)
        });
      const t0 = S0.hausse,
        H = [0, t0 || 30, 2 * (t0 || 30)];
      L.push({
        id: 'train',
        m: b.nextM(h),
        titre: 'Ta paye vient de grimper',
        question: 'Et ta vie, elle augmente de combien\u00a0?',
        dit: 'Ta prévision compte +' + t0 + " % à partir de l'embauche.",
        choix: H.map((v) => ({
          id: String(v),
          nom: v === 0 ? 'Rien ne change' : v === t0 ? 'Un peu mieux' : 'Tu te lâches',
          prix: v ? '+' + v + ' % par mois' : 'le même train de vie',
          regle: (S) => {
            if (v !== t0) S.hausse = v;
          }
        })),
        agent: () => String(t0)
      });
      // f. se faire plaisir, avec une part de ce que tu as ce jour-là
      const i = Math.min(T.months.length - 30, rang(T, h) + 20);
      L.push({
        id: 'plaisir',
        m: T.months[i],
        titre: "Tu as de l'argent devant toi",
        question: 'Tu te fais plaisir\u00a0?',
        dit: 'Un voyage, un gros achat, ce que tu veux. Une part de ce que tu as ce jour-là.',
        parts: 1,
        choix: [0, 10, 30].map((v) => ({
          id: String(v),
          part: v,
          nom: v === 0 ? 'Pas cette fois' : v === 10 ? 'Raisonnable' : 'En grand',
          regle: (S, P) => {
            const x = P.sommes.plaisir;
            if (v && x) ajoute(S, {du: P.date('plaisir'), au: P.date('plaisir'), v: -x, de: 'plaisir'});
          }
        })),
        agent: (P, C) => C.plaisir || '0'
      });
      // g. le temps : des mois sans travailler, payés par ce que tu as mis de côté
      const j = Math.min(T.months.length - 13, rang(T, h) + 42);
      L.push({
        id: 'pause',
        m: T.months[j],
        titre: "Et si tu t'arrêtais un peu\u00a0?",
        question: 'Des mois à toi, sans paye\u00a0?',
        dit: "Le vrai luxe, c'est le temps. Le prix\u00a0: ta paye de ces mois-là.",
        choix: [0, 3, 6].map((v) => ({
          id: String(v),
          nom: v ? v + ' mois pour toi' : 'Tu continues',
          pause: v,
          regle: (S) => {
            if (v) ajoute(S, {du: T.months[j], au: T.months[j + v - 1], v: -(S.embauche || S0.embauche), de: 'pause', n: v});
          }
        })),
        agent: (P, C) => C.pause || '0'
      });
    }
    // le trafic perturbé : trois mois sans paye, quelque part après l'embauche, pour les deux trains
    let orage = null;
    const tire = g();
    if (mer === 'tempete' && h) {
      const a = rang(T, h) + 6 + Math.floor(tire * 11);
      orage = {du: T.months[a], au: T.months[a + 2], i: a};
    }
    return {L: L.sort((x, y) => (x.m < y.m ? -1 : x.m > y.m ? 1 : 0)), orage};
  }
  function ecart(a, z) {
    const n = (+z.slice(0, 4) - +a.slice(0, 4)) * 12 + (+z.slice(5) - +a.slice(5));
    return n % 12 === 0 ? B().plural(n / 12, 'an', 'ans') : n + ' mois';
  }

  /* ---------- 3. la partie ---------- */
  function partie(M, o) {
    o = o || {};
    const b = B(),
      T = M.traj,
      N = T.months.length,
      n = o.n || 1,
      mer = MERS.some((x) => x.id === o.mer) ? o.mer : 'vraie',
      g = hasard(n * 7919 + 13),
      An = passe(M);
    const P = {M, n, mer, mois: T.months, N, sommes: {}, annees: [], vagues: new Array(N).fill(0), mvt: new Array(N).fill(null)};
    // chaque année de la traversée rejoue une de tes vraies années, tirée au sort, jamais deux fois de suite
    let av = -1;
    const nbA = Math.ceil(N / 12);
    for (let a = 0; a < nbA; a++) {
      let k = An.length ? Math.floor(g() * An.length) : -1;
      if (An.length > 1 && k === av) k = (k + 1) % An.length;
      av = k;
      P.annees.push(k < 0 ? null : An[k].nom);
      if (k < 0 || mer === 'calme') continue;
      let s = 0;
      for (let q = 0; q < 12; q++) {
        const i = P.mois.findIndex((m) => m === +P.mois[0].slice(0, 4) + a + '-' + String(q + 1).padStart(2, '0'));
        if (i < 0) continue;
        const x = An[k].mois.find((y) => +y.m.slice(5) === q + 1);
        s = b.r2(s + x.d);
        // au bout de l'année, il ne reste rien : l'arrondi non plus
        P.vagues[i] = q === 11 ? 0 : s;
        P.mvt[i] = Object.assign({}, x, {annee: An[k].nom});
      }
    }
    const R = bouees(M, g, mer);
    P.bouees = R.L;
    P.orage = R.orage;
    P.bouees.forEach((x) => {
      x.i = Math.max(0, P.mois.indexOf(x.m));
    });
    P.date = (id) => P.bouees.find((x) => x.id === id).m;
    return P;
  }
  function reglages(P, C) {
    const S = {};
    P.bouees.forEach((x) => {
      const c = C[x.id] != null && x.choix.find((y) => y.id === C[x.id]);
      if (c) c.regle(S, P);
    });
    if (P.orage) ajoute(S, {du: P.orage.du, au: P.orage.au, v: -(S.embauche || B().simDefaut(P.M).embauche), de: 'orage'});
    return S;
  }
  // le point le plus bas d'une suite de fins de mois, et combien sont sous zéro
  const creux = (L) => {
    let bas = 0;
    L.forEach((v, i) => {
      if (v < L[bas]) bas = i;
    });
    return {bas, v: L[bas], sous: L.filter((v) => v < 0).length};
  };
  // une route : les fins de mois du moteur, et les mêmes avec les bosses ; `plat` : sans elles, le point bas que montre l'espace Futur
  function route(P, C) {
    const S = reglages(P, C),
      k = NEO.futurs.calcul({S}),
      D = k.V.map((v, i) => B().r2(v + P.vagues[i])),
      c = creux(D);
    return {S, V: k.V, D, T: k.T, fin: k.V[P.N - 1], sous: c.sous, bas: c.bas, plat: creux(k.V)};
  }
  // l'argent au moment t (0 : aujourd'hui ; i + 1 : la fin du mois i)
  const argent = (P, r, t) => {
    const v = (k) => (k <= 0 ? P.M.solde : r.D[Math.min(P.N, k) - 1]),
      a = Math.floor(t);
    return v(a) + (v(a + 1) - v(a)) * (t - a);
  };
  // la part d'argent d'un plaisir : arrondie à la centaine, jamais plus que ce que tu as
  const part = (P, r, i, pc) => Math.max(0, Math.floor((Math.max(0, argent(P, r, i)) * pc) / 100 / 100) * 100);

  /* ---------- 4. le train de ton agent ---------- */
  function meilleureDate(P, C, dates, d0) {
    // il s'installe au premier mois après lequel son compte ne repasse plus sous zéro, essayé mois par mois
    const T = P.mois,
      z = T.indexOf(P.M.traj.hireM || T[Math.min(47, T.length - 1)]),
      a = T.indexOf(d0);
    let mieux = null;
    for (let i = a; i <= z; i++) {
      const S = reglages(P, Object.assign({}, C, {logement: null}));
      if (T[i] !== d0) S.depart = T[i];
      const V = NEO.futurs.calcul({S}).V,
        n = V.filter((v, k) => k >= i && v < 0).length;
      if (!mieux || n < mieux.n) mieux = {m: T[i], n};
      if (!n) break;
    }
    return mieux ? mieux.m : d0;
  }
  // ce que ton agent aurait choisi : les mêmes coups du sort, les mêmes plaisirs que toi, mieux placés
  function agent(P, C) {
    const A = {};
    P.bouees.forEach((x) => {
      A[x.id] = x.agent(P, Object.assign({}, C, A));
    });
    // une date qu'il a trouvée hors de tes trois choix devient un choix à part entière ; ses anciennes dates s'en vont
    const l = P.bouees.find((x) => x.id === 'logement');
    if (l) {
      const m = A.logement;
      l.choix = l.choix.filter((c) => !c.agent || c.id === m || c.id === C.logement);
      if (!l.choix.some((c) => c.id === m)) {
        l.choix.push({id: m, nom: 'En ' + B().fml(m), prix: 'le premier mois qui tient', agent: 1, regle: (S) => (S.depart = m)});
        l.choix.sort((x, y) => (x.id < y.id ? -1 : 1));
      }
    }
    return A;
  }
  /* ---------- 5. d'où vient l'écart : une décision à la fois, dans l'ordre ; la somme fait exactement l'écart ---------- */
  function expliquer(P, C, A) {
    const L = [],
      K = Object.assign({}, C);
    let av = route(P, K).fin;
    P.bouees.forEach((x) => {
      if (K[x.id] === A[x.id]) return;
      const de = K[x.id];
      K[x.id] = A[x.id];
      const v = route(P, K).fin;
      L.push({b: x, de, a: A[x.id], v: B().r2(v - av)});
      av = v;
    });
    return L;
  }

  /* ---------- 6. ce qui arrive en route : rien n'est écrit d'avance, tout se lit dans la partie ---------- */
  const PALIERS = [1000, 2000, 5000, 10000, 20000, 50000, 100000];
  function evenements(P, r) {
    const b = B(),
      M = P.M,
      S0 = b.simDefaut(M),
      L = [],
      rang2 = (m) => P.mois.indexOf(m);
    // tes vraies bosses, les plus fortes seulement
    P.mvt.forEach((x, i) => {
      if (x && Math.abs(x.d) >= 120) L.push({i, t: 'vague', v: x.d, m: x.m, op: x.op, poids: Math.abs(x.d) / 100});
    });
    // la première fois que tu dépasses une somme ronde
    let haut = M.solde;
    r.D.forEach((v, i) => {
      PALIERS.forEach((p) => {
        if (v >= p && haut < p) L.push({i, t: 'palier', v: p, poids: 6});
      });
      haut = Math.max(haut, v);
      // sous terre : le mois où tu y passes, celui où tu en ressors
      const av = i ? r.D[i - 1] : M.solde;
      if (v < 0 && av >= 0) L.push({i, t: 'recif', v, poids: 9});
      if (v >= 0 && av < 0) L.push({i, t: 'sorti', v, poids: 7});
    });
    // une dette finie : le mois de son dernier versement
    ((M.dettes && M.dettes.list) || []).forEach((d) => {
      const z = (d.prochaines || [])
        .map((x) => String(x.date || '').slice(0, 7))
        .sort()
        .pop();
      if (!z) return;
      const i = z < P.mois[0] ? 0 : rang2(z);
      if (i >= 0) L.push({i, t: 'dette', nom: d.nom, v: b.n(d.reste), poids: 8});
    });
    // chaque changement de paye : la paye seule, sans l'achat, la pause ou le trafic perturbé que le moteur range dans la même case
    const autres = (r.S.plus || []).filter((x) => x.de !== 'paye'),
      paye = r.T.S.map((v, i) => b.r2(v - b.sum(autres, (x) => (P.mois[i] >= x.du && P.mois[i] <= (x.au || '9999-12') ? x.v : 0))));
    paye.forEach((v, i) => {
      const av = i ? paye[i - 1] : v;
      if (Math.abs(v - av) >= 40) L.push({i, t: 'paye', de: av, v, poids: 7});
    });
    // ce que tu as choisi toi-même : écrit dans le journal de bord, jamais annoncé en route
    autres.forEach((x) => {
      const i = rang2(x.du);
      if (i >= 0 && x.de && x.de !== 'orage') L.push({i, t: x.de, v: x.v, n: x.n, nom: x.nom, mois: x.au !== x.du, poids: 5, muet: 1});
    });
    // ton chez-toi
    const dep = r.S.depart || S0.depart,
      k = rang2(dep);
    if (k >= 0) L.push({i: k, t: 'chez', v: r.S.loyer == null ? S0.loyer : r.S.loyer, poids: 8});
    if (P.orage) {
      L.push({i: P.orage.i, t: 'orage', poids: 10});
      if (P.orage.i + 3 < P.N) L.push({i: P.orage.i + 3, t: 'eclaircie', poids: 7});
    }
    return L.sort((x, y) => x.i - y.i || y.poids - x.poids);
  }
  // année par année : où tu en es fin décembre, le plus bas, et ce qui s'est passé
  function journal(P, r, L) {
    const J = {};
    P.mois.forEach((m, i) => {
      const a = m.slice(0, 4),
        j = (J[a] = J[a] || {an: a, bas: i, L: []});
      j.fin = r.D[i];
      if (r.D[i] < r.D[j.bas]) j.bas = i;
    });
    (L || evenements(P, r)).forEach((x) => J[P.mois[x.i].slice(0, 4)].L.push(x));
    return Object.keys(J)
      .sort()
      .map((a) => Object.assign(J[a], {vbas: r.D[J[a].bas]}));
  }

  window.TRAVERSEE = {MERS, partie, route, reglages, argent, part, agent, expliquer, evenements, journal, passe, hasard, bor};
})();
