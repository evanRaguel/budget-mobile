'use strict';
/* Les époques : la page lit tes opérations semaine par semaine et cherche seule les dates où ta vie a vraiment changé.
   Trois choses comptent : les villes où tu paies, d'où vient ton argent, et ce que tu achètes. Une coupure est gardée si elle est plus nette
   que ce que donnerait le hasard : je mélange les semaines des deux époques et je recoupe, 60 fois.
   EPOQUES.liste(M, nb) → chapitres ; nb absent : le nombre que les données justifient. Aucun réseau, aucun affichage ici. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET;
  const POIDS = {lieux: 1, postes: 0.35, sources: 1.5};
  const MIN = 8; // une époque dure au moins huit semaines
  const MAXI = 12; // jamais plus de douze chapitres
  const TIRAGES = 60; // mélanges faits pour mesurer le hasard
  const TENUE = 0.85; // une coupure tient si elle vaut au moins 85 % de ce que le hasard dépasse une fois sur vingt
  const xl = (v) => (v > 0 ? v * Math.log(v) : 0);
  const surPlace = (x) => !!x.zone && !x.enLigne;
  const achat = (x) => x.v < 0 && x.k !== 'epargne_out' && x.k !== 'epargne_in';
  const entree = (x) => x.v > 0 && /^(revenu|pret|epargne_in)$/.test(x.k);

  /* ---------- la matière : une ligne par semaine ---------- */
  function matiere(M) {
    const X = NEO.base(M);
    if (X.epoques) return X.epoques;
    const L = X.L.slice().sort((p, q) => p.j - q.j || p.i - q.i),
      j0 = L[0].j,
      j1 = window.TEMPS.num(M.connuLe),
      nb = Math.floor((j1 - j0) / 7) + 1;
    const noms = {
      lieux: Object.keys(X.zones).sort(),
      postes: Array.from(new Set(L.filter(achat).map((x) => x.cat))).sort(),
      sources: Array.from(new Set(L.filter(entree).map(NEO.sourceDe))).sort()
    };
    const blocs = [];
    let dec = 0;
    ['lieux', 'postes', 'sources'].forEach((k) => {
      blocs.push({k, a: dec, b: dec + noms[k].length, p: POIDS[k], noms: noms[k]});
      dec += noms[k].length;
    });
    const rang = {};
    blocs.forEach((b) =>
      b.noms.forEach((n, i) => {
        rang[b.k + '|' + n] = b.a + i;
      })
    );
    // ce qu'une opération pèse : [colonne, quantité]
    const traits = (x) => {
      const T = [];
      if (surPlace(x)) T.push([rang['lieux|' + x.zone], 1]);
      if (achat(x)) T.push([rang['postes|' + x.cat], 1]);
      if (entree(x)) T.push([rang['sources|' + NEO.sourceDe(x)], x.v / 100]);
      return T;
    };
    const R = Array.from({length: nb}, () => new Float64Array(dec));
    L.forEach((x) => {
      const s = Math.min(nb - 1, Math.floor((x.j - j0) / 7));
      traits(x).forEach((t) => {
        R[s][t[0]] += t[1];
      });
    });
    const cumul = [new Float64Array(dec)];
    R.forEach((r) => {
      const c = cumul[cumul.length - 1].slice();
      for (let i = 0; i < dec; i++) c[i] += r[i];
      cumul.push(c);
    });
    return (X.epoques = {M, X, L, j0, j1, nb, blocs, dec, R, cumul, traits, plans: {}, forces: {}, listes: {}});
  }
  // à quel point une période est mélangée : 0 si tout s'y passe toujours pareil
  function melange(E, v, bloc) {
    let t = 0;
    E.blocs.forEach((b) => {
      if (bloc && b.k !== bloc) return;
      let n = 0,
        s = 0;
      for (let i = b.a; i < b.b; i++) {
        n += v[i];
        s += xl(v[i]);
      }
      t += b.p * (xl(n) - s);
    });
    return t;
  }
  const entre = (E, a, b) => {
    const v = new Float64Array(E.dec),
      p = E.cumul[a],
      q = E.cumul[b];
    for (let i = 0; i < E.dec; i++) v[i] = q[i] - p[i];
    return v;
  };

  /* ---------- le meilleur découpage en 1, 2, 3… époques ---------- */
  function programmer(E) {
    if (E.G) return E;
    const n = E.nb,
      W = n + 1,
      C = new Float64Array(W * W),
      K = Math.min(MAXI, Math.floor(n / MIN));
    for (let a = 0; a < n; a++) for (let b = a + MIN; b <= n; b++) C[a * W + b] = melange(E, entre(E, a, b));
    const F = [new Float64Array(W).fill(Infinity)],
      G = [new Int16Array(W)];
    F[0][0] = 0;
    for (let k = 1; k <= K; k++) {
      const f = new Float64Array(W).fill(Infinity),
        g = new Int16Array(W);
      for (let b = MIN; b <= n; b++)
        for (let a = 0; a <= b - MIN; a++) {
          const c = F[k - 1][a] + C[a * W + b];
          if (c < f[b]) {
            f[b] = c;
            g[b] = a;
          }
        }
      F.push(f);
      G.push(g);
    }
    return Object.assign(E, {C, W, F, G, K});
  }
  function coupes(E, k) {
    // semaines où commence chaque époque, puis la fin
    if (E.plans[k]) return E.plans[k];
    programmer(E);
    const c = [E.nb];
    let b = E.nb;
    for (let i = k; i > 0; i--) {
      b = E.G[i][b];
      c.unshift(b);
    }
    return (E.plans[k] = c);
  }
  /* La netteté d'une coupure : ce qu'elle apporte, divisé par ce que le hasard apporte.
   On mélange les semaines entre a et b, on cherche la meilleure coupure, et on recommence : 1 = plus nette que 95 % des hasards. */
  function force(E, a, c, b) {
    const cle = a + '|' + c + '|' + b;
    if (E.forces[cle] != null) return E.forces[cle];
    programmer(E);
    const g = E.C[a * E.W + b] - E.C[a * E.W + c] - E.C[c * E.W + b],
      n = b - a,
      tout = entre(E, a, b),
      entier = melange(E, tout),
      S = Array.from({length: n}, (_, i) => a + i),
      H = [];
    const bloc = new Uint8Array(E.dec),
      total = E.blocs.map((q) => {
        let s = 0;
        for (let i = q.a; i < q.b; i++) s += tout[i];
        return s;
      });
    E.blocs.forEach((q, k) => {
      for (let i = q.a; i < q.b; i++) bloc[i] = k;
    });
    const plein = (E.lignes =
      E.lignes ||
      E.R.map((r) => {
        const T = [];
        for (let i = 0; i < E.dec; i++) if (r[i]) T.push([i, r[i]]);
        return T;
      }));
    let graine = 977 + a * 31 + b * 7;
    const alea = () => {
      graine = (graine * 1664525 + 1013904223) >>> 0;
      return graine / 4294967296;
    };
    for (let t = 0; t < TIRAGES; t++) {
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(alea() * (i + 1)),
          z = S[i];
        S[i] = S[j];
        S[j] = z;
      }
      const g1 = new Float64Array(E.dec),
        n1 = [0, 0, 0],
        s1 = [0, 0, 0],
        s2 = E.blocs.map((q) => {
          let s = 0;
          for (let i = q.a; i < q.b; i++) s += xl(tout[i]);
          return s;
        });
      let mieux = 0;
      for (let i = 0; i < n - MIN; i++) {
        plein[S[i]].forEach((p) => {
          const k = bloc[p[0]],
            u = g1[p[0]],
            v = tout[p[0]] - u;
          s1[k] += xl(u + p[1]) - xl(u);
          s2[k] += xl(Math.max(0, v - p[1])) - xl(v);
          g1[p[0]] = u + p[1];
          n1[k] += p[1];
        });
        if (i + 1 < MIN) continue;
        let m = 0;
        for (let k = 0; k < 3; k++) m += E.blocs[k].p * (xl(n1[k]) - s1[k] + xl(Math.max(0, total[k] - n1[k])) - s2[k]);
        mieux = Math.max(mieux, entier - m);
      }
      H.push(mieux);
    }
    H.sort((p, q) => p - q);
    return (E.forces[cle] = g / Math.max(1e-9, H[Math.floor(TIRAGES * 0.95)]));
  }
  const forces = (E, k) => {
    const c = coupes(E, k);
    return c.slice(1, -1).map((s, i) => force(E, c[i], s, c[i + 2]));
  };
  // le plus grand nombre d'époques où chaque coupure tient
  function justifie(E) {
    if (E.auto) return E.auto;
    programmer(E);
    for (let k = E.K; k > 1; k--) if (forces(E, k).every((f) => f >= TENUE)) return (E.auto = k);
    return (E.auto = 1);
  }
  /* La semaine est trouvée ; reste le jour. Parmi les jours où tu as payé, à deux semaines près, celui qui sépare le mieux les deux époques. */
  function jourExact(E, a, c, b) {
    const jc = E.j0 + c * 7,
      da = E.j0 + a * 7,
      db = E.j0 + b * 7,
      L = E.L.filter((x) => x.j >= da && x.j < db),
      t = new Float64Array(E.dec),
      g = new Float64Array(E.dec);
    L.forEach((x) =>
      E.traits(x).forEach((q) => {
        t[q[0]] += q[1];
      })
    );
    let mieux = Infinity,
      jour = jc,
      k = 0;
    while (k < L.length) {
      const j = L[k].j;
      if (Math.abs(j - jc) <= 14) {
        const d = t.map((v, i) => Math.max(0, v - g[i])),
          m = melange(E, g) + melange(E, d);
        if (m < mieux - 1e-9) {
          mieux = m;
          jour = j;
        }
      }
      while (k < L.length && L[k].j === j) {
        E.traits(L[k]).forEach((q) => {
          g[q[0]] += q[1];
        });
        k++;
      }
    }
    return jour;
  }

  /* ---------- ce que raconte une époque ---------- */
  const part = (O, n) => {
    const s = Object.values(O).reduce((p, v) => p + v, 0);
    return Object.keys(O)
      .map((k) => ({cle: k, v: O[k], p: s ? O[k] / s : 0}))
      .sort((p, q) => q.v - p.v)
      .slice(0, n || 99);
  };
  function faits(E, ja, jb, i, n) {
    // de ja (compris) à jb (non compris)
    const b = B(),
      M = E.M,
      T = NEO.T && NEO.T.M === M ? NEO.T : window.TEMPS.construire(M),
      iso = window.TEMPS.iso,
      L = E.L.filter((x) => x.j >= ja && x.j < jb),
      jours = jb - ja,
      mois = jours / 30.4375,
      c = NEO.bilan(L),
      G = NEO.livre(M);
    const lieux = {},
      src = {},
      recu = {},
      zones = (E.X.rep && E.X.rep.zones) || {};
    L.forEach((x) => {
      if (surPlace(x)) lieux[x.zone] = (lieux[x.zone] || 0) + 1;
      if (entree(x)) {
        const s = NEO.sourceDe(x);
        recu[s] = (recu[s] || 0) + x.v;
      }
      if (achat(x))
        (G.parts[x.i] || []).forEach((q) => {
          if (q.c > 0 && q.s !== 'annule') src[q.s] = (src[q.s] || 0) + q.c / 100;
        });
    });
    const Z = part(lieux).map((z) => Object.assign(z, {nom: (zones[z.cle] || {}).nom || 'à ' + z.cle, ici: !!(zones[z.cle] || {}).ici}));
    // le solde, jour par jour
    let bas = null,
      haut = null,
      sous = 0;
    for (let j = ja; j < jb; j++) {
      const k = j - T.d0;
      if (k < 0 || k > T.auj) continue;
      const v = T.A[k];
      if (bas == null || v < T.A[bas]) bas = k;
      if (haut == null || v > T.A[haut]) haut = k;
      if (v < 0) sous++;
    }
    // les séjours : combien de fois tu as changé de région
    const S = NEO.sejours(M).filter((s) => s.jb >= ja && s.ja < jb),
      gros = L.filter((x) => achat(x) && !x.rendu).sort((p, q) => p.v - q.v)[0] || null;
    return {
      i,
      n,
      ja,
      jb,
      a: iso(ja),
      b: iso(jb - 1),
      jours,
      mois,
      L,
      nb: L.length,
      bilan: c,
      dep: c.dep,
      parMois: b.r2(c.dep / Math.max(0.25, mois)),
      age: b.ageAt(M, iso(ja).slice(0, 7)),
      derniere: i === n - 1,
      lieux: Z,
      lieu: Z[0] && Z[0].p >= 0.5 && Z[0].v >= 4 ? Z[0] : null,
      changements: Math.max(0, S.length - 1),
      sejours: S,
      qui: part(src),
      recu: part(recu),
      postes: NEO.grouper(
        L.filter((x) => x.k !== 'epargne_out' && x.k !== 'epargne_in' && x.k !== 'revenu' && x.k !== 'pret'),
        (x) => x.cat
      ).filter((g) => g.v > 0),
      bas: bas == null ? null : {date: T.date(bas), v: T.A[bas]},
      haut: haut == null ? null : {date: T.date(haut), v: T.A[haut]},
      sousZero: sous,
      gros,
      enseignes: [],
      commence: [],
      finit: []
    };
  }
  // les adresses propres à une époque, celles qui commencent et celles où tu n'es plus jamais retourné
  function adresses(E, C) {
    const hier = E.j1 - 120,
      Q = Object.values(E.X.marchands).filter((g) => g.nb >= 3 && !g.L.every((x) => /^(virement|frais|retrait|prelevement)$/.test(x.type)));
    C.forEach((c) => {
      const N = Math.max(1, c.L.filter(achat).length),
        T = Math.max(1, E.L.filter(achat).length - N);
      c.enseignes = Q.map((g) => {
        const D = g.L.filter((x) => x.v < 0 && x.j >= c.ja && x.j < c.jb),
          h = g.nb - D.length;
        return {
          cle: g.cle,
          nom: g.nom,
          nb: D.length,
          v: NEO.coute(g.L.filter((x) => x.j >= c.ja && x.j < c.jb)),
          g,
          score: D.length * Math.log((D.length + 0.5) / N / ((h + 0.5) / T))
        };
      })
        .filter((x) => x.nb >= 3 && x.score > 0)
        .sort((p, q) => q.score - p.score)
        .slice(0, 6);
      const dans = (j) => j >= c.ja && j < c.jb,
        num = window.TEMPS.num;
      c.commence = c.i
        ? Q.filter((g) => dans(num(g.prem)) && num(g.der) >= hier && g.nb >= 5)
            .sort((p, q) => q.nb - p.nb)
            .slice(0, 4)
            .map((g) => ({cle: g.cle, nom: g.nom, date: g.prem, nb: g.nb}))
        : [];
      c.finit = c.derniere
        ? []
        : Q.filter((g) => dans(num(g.der)) && num(g.der) < hier && g.nb >= 4)
            .sort((p, q) => q.nb - p.nb)
            .slice(0, 4)
            .map((g) => ({cle: g.cle, nom: g.nom, date: g.der, nb: g.nb}));
    });
  }

  /* ---------- pourquoi couper ici ---------- */
  const QUOI = {lieux: 'Les lieux', sources: "L'argent qui arrive", postes: 'Ce que tu achètes'};
  const SOUS = {lieux: 'part de tes achats sur place', sources: "part de l'argent reçu", postes: 'part de tes paiements'};
  function raisons(E, a, c, b) {
    // semaines
    const g = entre(E, a, c),
      d = entre(E, c, b),
      t = entre(E, a, b),
      R = E.blocs.map((q) => {
        const v = melange(E, t, q.k) - melange(E, g, q.k) - melange(E, d, q.k),
          somme = (w) => {
            let s = 0;
            for (let i = q.a; i < q.b; i++) s += w[i];
            return s;
          },
          sg = somme(g),
          sd = somme(d);
        const D = q.noms
          .map((n, i) => ({
            cle: n,
            nom: q.k === 'sources' ? (NEO.SOURCES[n] || [n])[0] : n,
            avant: sg ? g[q.a + i] / sg : 0,
            apres: sd ? d[q.a + i] / sd : 0
          }))
          .sort((x, y) => Math.abs(y.apres - y.avant) - Math.abs(x.apres - x.avant));
        return {
          k: q.k,
          titre: QUOI[q.k],
          sous: SOUS[q.k],
          v,
          D: D.filter((x) => Math.abs(x.apres - x.avant) >= 0.03).slice(0, 3),
          vide: !sg || !sd
        };
      }),
      tot = R.reduce((s, r) => s + Math.max(0, r.v), 0) || 1;
    return R.map((r) => Object.assign(r, {poids: Math.max(0, r.v) / tot}))
      .filter((r) => r.poids >= 0.12 && r.D.length && !r.vide)
      .sort((x, y) => y.poids - x.poids);
  }

  /* ---------- les titres : ce que chaque époque a de propre ---------- */
  const MOISETE = (d) => {
    const m = +d.slice(5, 7);
    return m >= 5 && m <= 9;
  };
  function titrer(C) {
    const b = B(),
      pris = new Set(),
      lieuDe = (c) => c && c.lieu,
      vu = (z, a, q) => C.slice(a, q).some((c) => c.lieu && c.lieu.cle === z.cle);
    C.forEach((c, i) => {
      const z = lieuDe(c),
        av = C.slice(0, i).reverse().map(lieuDe).find(Boolean) || null,
        ap =
          C.slice(i + 1)
            .map(lieuDe)
            .find(Boolean) || null,
        T = [],
        paye = (q) => (q.recu.find((r) => r.cle === 'paye') || {p: 0}).p,
        an = c.a.slice(0, 4);
      const milieu = window.TEMPS.iso(Math.round((c.ja + c.jb) / 2));
      const ct = (NEO.M && NEO.M.profil && NEO.M.profil.contrat) || {},
        jc = ct.debut ? window.TEMPS.num(String(ct.debut).slice(0, 10)) : null;
      if (i && jc != null && paye(c) >= 0.35 && Math.abs(c.ja - jc) <= 45)
        T.push([/apprenti/i.test(ct.type || '') ? "La vie d'apprenti" : 'Le nouveau travail', 'contrat']);
      if (i && paye(c) >= 0.35 && !C.slice(0, i).some((q) => paye(q) >= 0.35)) T.push(['Les premières payes', 'paye']);
      if (c.changements / Math.max(1, c.mois) >= 2 && c.lieux.length >= 3)
        T.push([c.postes.some((p) => /transport/i.test(p.cle)) ? 'Toujours entre deux trains' : 'Sans cesse en route', 'route']);
      if (z && z.ici && !c.derniere && c.jours < 160 && MOISETE(milieu) && ap && !ap.ici) T.push(["L'été " + an + ' ' + z.nom, 'ete']);
      if (!i) T.push([z ? 'Les débuts ' + z.nom : 'Les débuts', 'debut']);
      if (z && z.ici && av && !av.ici) T.push(['Le retour ' + z.nom, 'retour']);
      if (z && !vu(z, 0, i)) T.push(["L'installation " + z.nom, 'installation']);
      if (z && !z.ici && vu(z, 0, i) && !vu(z, i + 1) && !c.derniere) T.push(['Les derniers mois ' + z.nom, 'derniers']);
      if (z && av && av.cle !== z.cle) T.push(['Retour ' + z.nom, 'retour']);
      const p = c.postes
        .map((q) => {
          const autres =
            C.filter((o) => o !== c).reduce((s, o) => s + (o.postes.find((y) => y.cle === q.cle) || {v: 0}).v, 0) /
            Math.max(
              1,
              C.filter((o) => o !== c).reduce((s, o) => s + o.mois, 0)
            );
          return {cle: q.cle, v: q.v, x: q.v / Math.max(0.25, c.mois) / Math.max(1, autres)};
        })
        .filter((q) => q.x >= 3 && q.v >= 60)
        .sort((x, y) => y.x - x.x)[0];
      // « La période tabac », mais « Le temps de l'assurance auto » ne veut rien dire : une facture ne nomme pas une époque
      if (p && !/assurance|frais|\(/i.test(p.cle)) T.push(['La période ' + p.cle.toLowerCase(), 'poste']);
      if (z) T.push([(i ? 'La suite ' : 'La vie ') + z.nom, 'suite']);
      T.push(['De ' + b.fml(c.a.slice(0, 7)) + ' à ' + (c.derniere ? "aujourd'hui" : b.fml(c.b.slice(0, 7))), 'dates']);
      const t = T.find((x) => !pris.has(x[0])) || T[T.length - 1];
      pris.add(t[0]);
      c.auto = t[0];
      c.genre = t[1];
      const mien = nomChoisi(c.a);
      c.titre = mien || c.auto;
      c.renomme = !!mien;
    });
  }
  // un titre que tu as donné reste attaché à son époque, même si la date de départ bouge de quelques jours
  const REG = () => (window.BUDGET_PLUS_API || {}).REG;
  function nomChoisi(a) {
    const R = REG(),
      O = (R && R.get('chapitres', {})) || {},
      n = window.TEMPS.num(a),
      k = Object.keys(O).find((d) => Math.abs(window.TEMPS.num(d) - n) <= 20);
    return k ? O[k] : '';
  }
  function renommer(M, c, nom) {
    const R = REG();
    if (!R) return false;
    const O = Object.assign({}, R.get('chapitres', {})),
      n = window.TEMPS.num(c.a);
    Object.keys(O).forEach((d) => {
      if (Math.abs(window.TEMPS.num(d) - n) <= 20) delete O[d];
    });
    const t = String(nom || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
    if (t && t !== c.auto) O[c.a] = t;
    R.set('chapitres', O);
    matiere(M).listes = {};
    return true;
  }

  /* ---------- la liste ---------- */
  function liste(M, nb) {
    M = M || NEO.M;
    if (!M || !M.ops.length || M.months.length < 5) return [];
    const E = programmer(matiere(M)),
      k = Math.max(1, Math.min(E.K, nb || justifie(E))),
      R = REG(),
      cle = k + JSON.stringify((R && R.get('chapitres', {})) || {});
    if (E.listes[cle]) return E.listes[cle];
    const c = coupes(E, k),
      J = c.map((s, i) => (i === 0 ? E.j0 : i === c.length - 1 ? E.j1 + 1 : jourExact(E, c[i - 1], s, c[i + 1]))),
      C = [];
    for (let i = 0; i < k; i++) C.push(faits(E, J[i], J[i + 1], i, k));
    adresses(E, C);
    C.forEach((x, i) => {
      if (i) {
        x.force = force(E, c[i - 1], c[i], c[i + 1]);
        x.nette = x.force >= 1.15 ? 'nette' : x.force >= TENUE ? 'probable' : 'fragile';
        x.raisons = raisons(E, c[i - 1], c[i], c[i + 1]);
      } else x.raisons = [];
    });
    titrer(C);
    return (E.listes[cle] = C);
  }
  const nombre = (M) => {
    M = M || NEO.M;
    if (!M || M.months.length < 5) return {auto: 1, min: 1, max: 1};
    const E = programmer(matiere(M));
    return {auto: justifie(E), min: 2, max: E.K};
  };
  const de = (M, date, nb) => {
    const j = window.TEMPS.num(date);
    return liste(M, nb).find((c) => j >= c.ja && j < c.jb) || null;
  };

  window.EPOQUES = {liste, nombre, de, renommer, MIN, TIRAGES, _: {matiere, coupes, forces, melange, entre, programmer}};
})();
