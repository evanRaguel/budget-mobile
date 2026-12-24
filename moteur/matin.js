'use strict';
/* Le matin du robot : les pages qu'il a lues, dans l'ordre où il les a lues, et les titres qu'il a gardés pour toi.
   Rien n'est dessiné ici. On range, on compte, et on dit ce qu'un titre touche sur ton compte, avec tes vrais chiffres.
   Un titre n'est pas un fait : tant que ton agent ne l'a pas vérifié, la page le dit. */
(function () {
  const B = () => window.BUDGET,
    X = () => window.MESURES,
    NB = '\u00a0';
  const REG = () => (window.BUDGET_PLUS_API || {}).REG;
  const lire = (nom, neuf) => {
    try {
      return window.NEO && window.NEO.capteur ? window.NEO.capteur(nom, neuf) : null;
    } catch (e) {
      return null;
    }
  };
  const plat = (s) =>
    ' ' +
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9%€$]+/g, ' ')
      .trim() +
    ' ';
  // ces titres viennent du web : une adresse qui n'est pas celle d'un site n'entre pas dans la page
  const site = (x) => /^https?:\/\/[^\s"'<>]+$/.test(String((x && x.u) || ''));
  const eur = (v) => (Math.abs(v % 1) < 0.005 ? B().eur0(v) : B().eur(v));

  /* ---------- l'heure, comme on la dit ---------- */
  // demandée des centaines de fois par écran : les deux horloges se fabriquent une fois, et chaque minute ne s'écrit qu'une fois
  const DITES = new Map();
  let fuseau = '',
    heure = null,
    jour = null;
  function local(iso) {
    const d = new Date(iso),
      z = B().TZ || 'America/Guadeloupe',
      k = Math.floor(d / 6e4);
    if (z !== fuseau) {
      fuseau = z;
      heure = new Intl.DateTimeFormat('fr-FR', {hour: 'numeric', minute: '2-digit', hour12: false, timeZone: z});
      jour = new Intl.DateTimeFormat('en-CA', {timeZone: z});
      DITES.clear();
    }
    let r = DITES.get(k);
    if (!r) {
      const h = heure.format(d);
      r = {j: jour.format(d), h: h.replace(':', NB + 'h' + NB).replace(/^0(\d)/, '$1'), n: parseInt(h, 10)};
      if (DITES.size > 400) DITES.clear();
      DITES.set(k, r);
    }
    return r;
  }
  function moment(M, iso) {
    // « ce matin à 7 h 17 », « hier à 19 h 02 », « le 20 décembre à 7 h 17 »
    const x = local(iso),
      k = B().diffDays(x.j, M.today);
    const quand = k === 0 ? (x.n < 12 ? 'ce matin' : x.n < 18 ? 'cet après-midi' : 'ce soir') : k === 1 ? 'hier' : 'le ' + B().fj(x.j);
    return quand + ' à ' + x.h;
  }

  /* ---------- la tournée : page par page ---------- */
  const ETATS = {
    // [en un mot, couleur, est-ce que la page a parlé ?]
    ok: ['Même chiffre', '#46f0d2', 1],
    neuf: ['Nouveau chiffre', '#ffd36a', 1],
    change: ['Offre changée', '#ffd36a', 1],
    essai: ["À l'essai", '#8fceff', 1],
    retard: ['En retard', '#c9adff', 1],
    doute: ['À relire', '#c9adff', 1],
    muette: ['Chiffre introuvable', '#ff8d78', 0],
    panne: ['Ne répond pas', '#ff8d78', 0],
    titres: ['Page de titres', '#dcecf4', 1],
    plan: ['Cherche du neuf', '#8fceff', 1],
    absente: ['Page disparue', '#ff8d78', 0],
    ferme: ['Fermée aux robots', '#9db6c6', 0],
    ecartee: ['Écartée', '#9db6c6', 0],
    temps: ['Pas eu le temps', '#9db6c6', 0]
  };
  function passage(M, neuf) {
    const R = lire('mesures', neuf),
      P = R && R.passage;
    if (!P || !P.pages || !P.pages.some(site)) return null;
    const T = lire('titres', neuf),
      C = P.pages.filter(site).map((q, k) => {
        const o = X().organisme(q.u),
          m = X().trouver(M, q.id);
        return Object.assign({k, org: o.id, nom: o.nom, m, E: ETATS[q.etat] || ETATS.panne}, q);
      });
    // les pages de titres, quand elles sont du même matin et que le robot a noté leur heure
    const G = ((T && T.jour === R.jour && T.sources) || [])
      .filter((s) => s.t != null && site(s))
      .map((s, k) => {
        const etat = s.p ? 'panne' : 'titres';
        return {
          k: C.length + k,
          u: s.u,
          t: s.t,
          d: s.d,
          org: X().organisme(s.u).id,
          nom: s.n,
          m: null,
          etat,
          E: ETATS[etat],
          p: s.p,
          titres: s.titres || 0,
          gardes: s.gardes || 0
        };
      });
    // les plans de sites parcourus à la recherche de nouvelles pages
    const F = (P.recherches || [])
      .filter((s) => s.t != null && site(s))
      .map((s, k) => {
        const o = X().organisme(s.u);
        return {
          k: C.length + G.length + k,
          u: s.u,
          t: s.t,
          d: s.d,
          org: o.id,
          nom: o.nom,
          m: null,
          etat: 'plan',
          E: ETATS.plan,
          adresses: s.n || 0
        };
      });
    const L = C.concat(G, F).sort((a, c) => (a.t == null ? 1e9 : a.t) - (c.t == null ? 1e9 : c.t) || a.k - c.k);
    const n = (f) => L.filter(f).length;
    return {
      lu_le: R.lu_le,
      jour: R.jour,
      duree: Math.max(P.duree_s || 0, ...L.map((q) => (q.t || 0) + (q.d || 0))),
      L,
      n: L.length,
      lus: n((q) => q.E[2]),
      sites: new Set(L.map((q) => q.org)).size,
      neufs: L.filter((q) => q.etat === 'neuf' || q.etat === 'change'),
      essais: L.filter((q) => q.etat === 'essai'),
      muets: L.filter((q) => !q.E[2] && q.etat !== 'ecartee'),
      ecartees: L.filter((q) => q.etat === 'ecartee'),
      retards: L.filter((q) => q.etat === 'retard' || q.etat === 'doute'),
      plans: P.plans || 0,
      pistes: P.pistes || 0,
      jours: R.passages || []
    };
  }
  function bilan(P) {
    // la tournée en une phrase
    const b = B(),
      N = [...new Set(P.neufs.map((q) => (q.m ? q.m.nom : q.nom)))];
    const s = !N.length
      ? "Aucun chiffre n'a bougé."
      : N.length < 4
        ? (N.length > 1 ? 'Ont bougé : ' : 'A bougé : ') + N.join(', ') + '.'
        : b.plural(N.length, 'chiffre a', 'chiffres ont') + ' bougé.';
    return (
      s +
      (P.muets.length
        ? ' ' + b.plural(P.muets.length, 'page est restée muette', 'pages sont restées muettes') + '.'
        : ' Toutes les pages ont répondu.') +
      (P.ecartees.length
        ? ' ' + b.plural(P.ecartees.length, 'page nouvelle essayée, puis écartée', 'pages nouvelles essayées, toutes écartées') + '.'
        : '')
    );
  }

  /* ---------- ce qu'un titre touche chez toi ----------
   Du plus précis au plus large : le premier lien qui sait parler gagne. n dit à quel point ça te touche (3 : de l'argent à toi, −3 : rien à voir avec toi). */
  const fixe = (M, re) => (M.D.enveloppes || []).find((e) => e.type === 'fixe' && re.test(e.categorie) && B().n(e.budget) > 0);
  const mesure = (id, n, phrase) => (M) => {
    const m = X().trouver(M, id),
      i = m && X().impact(M, m),
      t = m && (phrase ? phrase(M, m, i) : i && i.t);
    return t ? {t, n, act: 'ms-ouvrir', id, bouton: m.nom} : null;
  };
  const depuisUnAn = (M, cat) =>
    B().r2(
      M.months
        .filter((m) => m <= M.cur)
        .slice(-12)
        .reduce((a, m) => a + (((M.stat[m] || {}).cat || {})[cat] || 0), 0)
    );
  const abonnement = (re, sujet, pluriel, n) => (M) => {
    const e = fixe(M, re);
    if (!e) return null;
    const plus = e.debut && String(e.debut).slice(0, 7) > M.cur;
    return {
      t:
        sujet +
        (plus ? ' te coûtera ' : pluriel ? ' te coûtent ' : ' te coûte ') +
        eur(B().n(e.budget)) +
        ' par mois' +
        (plus ? ' à partir ' + B().deM(String(e.debut).slice(0, 7)) : '') +
        '.',
      n: n == null ? 3 : n
    };
  };
  function livrets(M, m) {
    // ce que mille euros rapportent, aujourd'hui et au taux annoncé
    const p = m.prochain,
      le =
        p && p.v != null && p.le > M.today
          ? p.le.slice(0, 4) === M.today.slice(0, 4)
            ? 'le ' + B().fj(p.le)
            : 'en ' + B().fml(p.le.slice(0, 7))
          : '';
    return (
      '1' +
      NB +
      '000 € laissés un an sur un Livret A y gagnent ' +
      eur(10 * m.v) +
      (le ? ', et ' + eur(B().r2(10 * p.v)) + ' au taux attendu ' + le : '') +
      '.'
    );
  }
  const poste = (cat, sujet) => (M) => {
    const v = X().moisHabituel(M, cat);
    return v > 0 ? {t: sujet + ' : ' + eur(v) + ' par mois.', n: 2} : null;
  };
  const offre = (id) => (M) => {
    const m = X().trouver(M, id),
      p = m && m.param.piste && window.PISTES ? window.PISTES.trouver(M, m.param.piste) : null;
    if (!m || !p) return null;
    const j = m.fin ? B().diffDays(M.today, m.fin) : null,
      reste = j != null && j >= 0 ? ' Encore ' + B().plural(j, 'jour') + '.' : '';
    const t =
      p.statut === 'finie'
        ? "Tu l'as déjà prise."
        : p.statut === 'ecartee'
          ? 'Tu as écarté cette offre.'
          : p.gain > 0
            ? 'Dans tes pistes : ' + eur(Math.round(p.gain)) + ' pour toi en un an.' + reste
            : 'Elle est dans tes pistes.' + reste;
    return {t, n: p.statut === 'finie' || p.statut === 'ecartee' ? -1 : 3, act: 'mo-piste', id: p.id, bouton: 'Ouvrir la piste'};
  };
  function contrat(M) {
    const c = M.profil && M.profil.contrat;
    return c && c.fin
      ? {t: "Tu es en contrat d'apprentissage jusqu'au " + B().fj(c.fin) + ' ' + String(c.fin).slice(0, 4) + '.', n: 2}
      : null;
  }
  function paye(M) {
    const p = X().paye(M);
    return p && p.compte ? {t: 'Ta paye du moment : ' + eur(p.compte) + ' versés par mois.', n: 2} : null;
  }
  function age(M) {
    const n = M.profil && M.profil.ne_le;
    if (!n) return null;
    const a = B().ageAt(M, M.cur),
      fin = +String(n).slice(0, 4) + 26 + String(n).slice(4, 10);
    return a < 26 ? {t: 'Tu as ' + a + " ans : ces offres te vont jusqu'au " + B().fj(fin) + ' ' + fin.slice(0, 4) + '.', n: 2} : null;
  }
  function voiture(M) {
    // ce que la voiture prend sur un mois normal, assurance comprise
    const a = fixe(M, /assurance auto/i),
      v = X().moisHabituel(M, 'Essence') + X().moisHabituel(M, 'Entretien voiture') + (a ? B().n(a.budget) : 0);
    return v > 0 && M.profil && M.profil.voiture
      ? {t: 'Ta voiture : ' + eur(B().r2(v)) + " par mois avec le carburant, l'entretien et l'assurance.", n: 2}
      : null;
  }
  function echeance(re, sujet) {
    return (M) => {
      const x = B()
        .dues(M)
        .find((u) => re.test((u.e.objet || '') + ' ' + (u.e.beneficiaire || '')));
      return x ? {t: sujet + ' : ' + eur(Math.abs(x.v)) + ' à payer, ' + B().quandDu(M, x.e) + '.', n: 3} : null;
    };
  }
  const sans = (re, t) => (M) =>
    M.ops.some((o) => o.montant < 0 && re.test(o.libelle) && B().diffDays(o.date, M.today) < 100) ? null : {t, n: -3};
  const recu = (re, t) => (M) =>
    M.ops.some((o) => o.montant > 0 && re.test(o.libelle) && B().diffDays(o.date, M.today) < 100) ? null : {t, n: 0};
  const LIENS = [
    // [mots du titre, nom du sujet, ce que ça touche]
    [/ (?:apple music|deezer|spotify|icloud) /, 'Apple Music', abonnement(/apple/i, 'Apple Music et iCloud', true)],
    [/ (?:claude|anthropic) /, 'Claude', mesure('claude-max', 3)],
    [/ boursobank /, 'BoursoBank', offre('offre-boursobank')],
    [/ fortuneo /, 'Fortuneo', offre('offre-fortuneo')],
    [/ hello bank /, 'Hello bank', offre('offre-hello')],
    [/ bforbank /, 'BforBank', offre('offre-bforbank')],
    [/ monabanq /, 'Monabanq', offre('offre-monabanq')],
    [/ free caraibe /, 'Free Caraïbe', offre('free-150')],
    [
      / (?:frais bancaires|decouverts?|incidents? bancaires?|commissions? d intervention|rejets? de prelevement) /,
      'Frais bancaires',
      (M) => {
        const v = depuisUnAn(M, 'Frais bancaires');
        return v > 0 ? {t: 'Tu as payé ' + eur(v) + ' de frais bancaires en un an.', n: 3} : null;
      }
    ],
    [/ (?:livrets?|lep|ldds|epargne reglementee) /, 'Livrets', mesure('livret-a', 0.5, livrets)],
    [/ (?:bce|banque centrale|taux directeurs?) /, 'Banque centrale', mesure('bce', 0)],
    [/ (?:gazole|diesel|carburants?|essence|sans plomb|a la pompe) /, 'Carburant', mesure('gazole', 3)],
    [
      / (?:assurances? auto|assureurs? auto|maif|macif|matmut|maaf|gmf) /,
      'Assurance auto',
      abonnement(/assurance auto/i, 'Ton assurance auto')
    ],
    [
      / (?:controle technique|entretien auto|garagistes?|pneus?|pieces auto) /,
      'Entretien auto',
      poste('Entretien voiture', "Tu as prévu pour l'entretien de ta voiture")
    ],
    [/ (?:voitures?|automobilistes?|automobiles?|vehicules?|carte grise|malus|radars?|peages?|permis de conduire) /, 'Voiture', voiture],
    [/ syntec | minima conventionnels | convention collective /, 'Syntec', mesure('syntec-23', 3)],
    [/ (?:apprentie?s?|apprentissage|alternants?|alternantes?|alternance) /, 'Apprentis', contrat],
    [/ smic /, 'SMIC', mesure('smic', 3)],
    [/ (?:impots?|bareme|prelevement a la source|declaration de revenus) /, 'Impôts', mesure('bareme', 0)],
    [/ (?:cotisations?|csg|crds|salaires?|fiches? de paie|remunerations?|primes? de partage|13e mois|heures sup\w*) /, 'Salaires', paye],
    [
      / (?:developpeurs?|php|informaticiens?|esn|metiers? du numerique|chomage|recrute\w*|embauches?|emplois?) /,
      'Emploi',
      (M) => (M.traj && M.traj.hireM ? {t: 'Je compte sur une embauche en ' + B().fml(M.traj.hireM) + '.', n: 1} : null)
    ],
    [
      / (?:electricite|edf|engie|chauffage|facture d eau) /,
      'Énergie',
      sans(/edf|engie|energie|electric/i, "Tu n'as pas de facture d'électricité en ce moment.")
    ],
    [
      / (?:freebox|livebox|box internet|fibre|bbox) /,
      'Box internet',
      (M) => (fixe(M, /box|internet|fibre/i) ? null : {t: "Tu n'as pas de box dans tes factures du mois.", n: -3})
    ],
    [
      / (?:forfaits? mobiles?|forfaits?|operateurs?|orange|digicel|sfr|bouygues|free mobile|telephonie|roaming|itinerance) /,
      'Téléphone',
      abonnement(/^t[ée]l[ée]phone/i, 'Ton forfait')
    ],
    [
      / (?:apl|prime d activite|aides? au logement|cheques? energie|caf) /,
      'Aides',
      recu(/\bcaf\b|allocations familiales/i, "Tu ne touches pas d'aide de la CAF en ce moment.")
    ],
    [
      / (?:inflation|prix a la consommation|vie chere|pouvoir d achat|octroi de mer|bouclier qualite|bqp) /,
      'Vie chère',
      mesure('prix-guadeloupe', 2)
    ],
    [/ (?:tabac|cigarettes?) /, 'Tabac', poste('Tabac', 'Ton budget tabac')],
    [/ (?:courses|supermarches?|carrefour|leclerc|alimentaires?|alimentation) /, 'Courses', poste('Courses', 'Ton budget courses')],
    [/ croisieres? | costa | msc | royal caribbean /, 'Croisière', echeance(/croisi/i, 'Ta croisière')],
    [/ (?:loyers?|locataires?|bail|logements?) /, 'Logement', abonnement(/loyer/i, 'Ta part de loyer', false, 0)],
    [/ moins de 2[56] ans | jeunes /, 'Moins de 26 ans', age]
  ];
  // « que dit la presse sur le gazole ? » : le sujet nommé dans une phrase
  const sujetDit = (s) => (LIENS.find((x) => x[0].test(' ' + s.trim() + ' ')) || [])[1] || '';
  function touche(M, t) {
    const s = plat(t.t);
    for (const [re, nom, f] of LIENS) {
      if (!re.test(s)) continue;
      let r = null;
      try {
        r = f(M, t, s);
      } catch (e) {
        console.error(e);
      }
      if (r) return Object.assign({sujet: nom}, r);
    }
    return null;
  }

  /* ---------- ce que ton agent a déjà vérifié sur le même sujet ---------- */
  const VIDES = new Set(
    'avec dans pour plus sans sous vers chez cette comme encore entre leur leurs mais meme nous vous quoi quel quelle quels quelles sont etre avoir fait faire tout tous toute toutes votre notre apres avant depuis selon aussi alors janvier fevrier decembre euros france francais francaise francaises partir jusqu nouvelle nouvelles nouveau nouveaux aide aides prix 2026 2027 mois annee par les des une budget taxe taxes hausse hausses baisse baisses banque banques ligne compte comptes million millions outre guadeloupe attend attendre attendue attendues'.split(
      ' '
    )
  );
  const racines = (s) =>
    new Set(
      plat(s)
        .split(' ')
        .filter((w) => (w.length > 3 || /^\d+$/.test(w)) && !VIDES.has(w))
        .map((w) => w.slice(0, 5))
    );
  // « vérifié » : ton agent a lu cette page même. Rien d'autre ne mérite ce mot.
  function verifie(F, t) {
    const U = new Set([t.u].concat((t.autres || []).map((a) => a.u)));
    return F.find((f) => [f.source].concat(f.autres).some((s) => s && U.has(s.u))) || null;
  }
  // la même histoire, déjà vérifiée ailleurs : deux mots forts d'un titre à l'autre, et un tiers de ce que celui-ci raconte
  const FORTS = new WeakMap(); // les mots forts de chaque fiche, comparés à tous les titres du matin
  const forts = (f) => {
    let x = FORTS.get(f);
    if (!x) FORTS.set(f, (x = {A: racines(f.titre), T: racines(f.titre + ' ' + f.resume)}));
    return x;
  };
  function voisine(F, t) {
    const W = [...racines(t.t)];
    let r = null,
      n = 0.3;
    F.forEach((f) => {
      const {A, T} = forts(f),
        j = W.filter((w) => T.has(w)).length / Math.max(1, W.length);
      if (j >= n && W.filter((w) => A.has(w)).length > 1) {
        n = j;
        r = f;
      }
    });
    return r;
  }

  /* ---------- les titres, du plus proche de toi au plus lointain ---------- */
  const cle = (u) => 't' + B().hash(String(u)).toString(36);
  const avis = () => {
    const R = REG();
    return (R && R.get('titres', {})) || {};
  };
  function noter(t, a) {
    // retenu dans tes réglages ; le robot s'en sert le lendemain pour trier
    const R = REG();
    if (!R) return;
    const N = Object.assign({}, avis()),
      x = Object.assign({m: t.m, j: B().dt ? window.NEO.M.today : ''}, N[t.id] || {}, a);
    if (!x.a && !x.q) delete N[t.id];
    else N[t.id] = x;
    const L = Object.keys(N).sort((p, q) => String(N[q].j).localeCompare(String(N[p].j)));
    L.slice(150).forEach((k) => {
      delete N[k];
    });
    R.set('titres', N);
  }
  let CLE = '',
    LISTE = null;
  function titres(M, neuf) {
    const T = lire('titres', neuf);
    if (!T || !T.L) return null;
    const N = avis(),
      c = [T.lu_le, M.today, M.D.generated_at, JSON.stringify(N)].join('|');
    if (c === CLE && LISTE && LISTE.M === M) return LISTE;
    const F = window.FIL ? window.FIL.liste(M) : [];
    const L = T.L.filter(site)
      .map((t) => {
        const x = Object.assign({id: cle(t.u)}, t, {autres: (t.autres || []).filter(site)}),
          h = touche(M, t),
          v = verifie(F, x),
          w = v ? null : voisine(F, x),
          a = N[x.id] || {};
        const vieux = Math.max(0, B().diffDays(t.d, T.jour));
        return Object.assign(x, {
          touche: h,
          verifie: v,
          voisine: w,
          avis: a.a || '',
          demande: a.q || '',
          age: vieux,
          poids: t.s + (h ? h.n * 2 : 0) + (v ? 3 : w ? 1.5 : 0) - vieux * 0.7
        });
      })
      .sort((p, q) => q.poids - p.poids || q.d.localeCompare(p.d));
    CLE = c;
    LISTE = {
      M,
      L,
      jour: T.jour,
      lu_le: T.lu_le,
      sites: (T.sources || []).filter(site),
      jours: [...new Set(L.map((x) => x.vu || x.d))].sort().reverse()
    };
    return LISTE;
  }
  /* ---------- les sujets : dix titres sur le Livret A font une seule histoire ---------- */
  function sujets(M, o) {
    // o : {theme, jour}
    o = o || {};
    const T = titres(M),
      G = new Map();
    if (!T) return null;
    T.L.filter((t) => !o.jour || (t.vu || t.d) === o.jour).forEach((t) => {
      const f = t.verifie || t.voisine,
        k = t.touche ? 's:' + t.touche.sujet : f ? 'f:' + f.id : t.id;
      if (!G.has(k)) G.set(k, {id: t.id, cle: k, nom: t.touche ? t.touche.sujet : '', th: t.th, L: [], touche: t.touche});
      G.get(k).L.push(t);
    });
    const R = [...G.values()].map((g) => {
      const mis = g.L.filter((t) => t.avis === 'non').length,
        n = {};
      g.L.forEach((t) => {
        n[t.th] = (n[t.th] || 0) + 1;
      });
      g.th = Object.keys(n).sort((a, c) => n[c] - n[a])[0]; // un sujet n'a qu'un thème : celui de la plupart de ses titres
      // un sujet (« Assurance auto ») mêle plusieurs histoires : seul le titre montré peut porter la vérification ; une histoire suivie la partage
      const une = g.L[0],
        lues = g.L.map((t) => t.verifie).find(Boolean) || null,
        v = une.verifie || (g.cle.slice(0, 2) === 'f:' ? lues : null);
      return Object.assign(g, {
        une,
        verifie: v,
        voisine: v ? null : une.voisine || lues,
        ecarte: mis === g.L.length,
        demande: g.L.map((t) => t.demande).find(Boolean) || '',
        poids: g.L[0].poids + Math.min(2, Math.log2(g.L.length))
      });
    });
    return R.filter((g) => !o.theme || g.th === o.theme).sort((p, q) => p.ecarte - q.ecarte || q.poids - p.poids);
  }
  const sujetDe = (M, id) => (sujets(M) || []).find((g) => g.L.some((t) => t.id === id)) || null;

  /* ---------- les sites où il cherche ses titres ---------- */
  function sites(M) {
    const T = titres(M),
      G = new Map();
    if (!T) return [];
    T.sites.forEach((s) => {
      const o = X().organisme(s.u);
      if (!G.has(o.id)) G.set(o.id, {id: o.id, nom: o.nom, u: s.u, titres: 0, gardes: 0, muet: '', L: []});
      const g = G.get(o.id);
      g.titres += s.titres || 0;
      g.gardes += s.gardes || 0;
      if (s.p && !g.titres) g.muet = s.p;
      else g.muet = '';
    });
    T.L.forEach((t) =>
      [t].concat(t.autres).forEach((a) => {
        const g = G.get(X().organisme(a.u).id);
        if (g && !g.L.includes(t)) g.L.push(t);
      })
    );
    G.forEach((g) => {
      const n = {};
      g.L.forEach((t) => {
        n[t.th] = (n[t.th] || 0) + 1;
      });
      g.th = Object.keys(n).sort((a, c) => n[c] - n[a])[0] || null;
    });
    return [...G.values()].sort((a, c) => c.L.length - a.L.length || c.titres - a.titres || a.nom.localeCompare(c.nom));
  }
  window.MATIN = {passage, bilan, titres, sujets, sujetDe, sujetDit, sites, touche, verifie, voisine, noter, moment, local, ETATS, plat};
})();
