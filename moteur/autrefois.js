'use strict';
/* « Et si tu avais… » : ton passé rejoué avec une autre règle, opération par opération, au centime.
   Tes opérations sont les vraies ; seule la règle bouge. Le compte rejoué d'un jour, c'est ton vrai solde
   de ce jour-là, plus tout ce que la règle a changé jusque-là. Aucune moyenne, aucun tirage au sort.

   Ce qui suit tout seul, sans rien inventer :
   - un frais de découvert disparaît si, ce jour-là, le compte rejoué est au-dessus de zéro. On ne touche
     qu'aux frais dont on a la preuve : ceux qui sont tombés un jour où le vrai compte était sous zéro ;
   - l'argent mis de côté va sur un livret A : taux de chaque période, règle des quinzaines, intérêts
     versés le 31 décembre. Quand le compte manque, l'autre toi reprend dedans.

   Aucun écran ici : ce fichier ne connaît que des jours, des centimes et des règles. */
(function () {
  const cts = (v) => Math.round(v * 100);

  /* Taux du livret A, relevés dans deux tableaux différents le 22/12/2026 (moneyvox.fr et selectra.info). */
  const TAUX = [
    ['2023-02-01', 0.03],
    ['2025-02-01', 0.024],
    ['2025-08-01', 0.017],
    ['2026-02-01', 0.015],
    ['2026-08-01', 0.017]
  ];
  function tauxDu(iso, table) {
    let t = 0;
    for (const [du, v] of table) if (du <= iso) t = v;
    return t;
  }

  /* Les frais qui n'existent que parce que le compte manquait. */
  const DECOUVERT =
    /COMM(?:ISSION)?S? (?:D )?INTERVENTION|FRAIS (?:PRLV|PRELEVEMENT|CHQ|CHEQUE|VIR)S? (?:IMP|REJ)|(?:INTERETS? DEBITEURS?|AGIOS)/i;
  const estDecouvert = (x) => x.v < 0 && DECOUVERT.test(x.lib || '');

  /* ---------- 1. préparer le passé ----------
   o : {A (solde de chaque jour, en euros), j0 (premier jour), auj, iso (jour vers date), L (opérations), taux} */
  function preparer(o) {
    const n = o.auj - o.j0 + 1,
      A = new Array(n),
      J = new Array(n),
      S = [];
    for (let k = 0; k < n; k++) {
      A[k] = cts(o.A[o.j0 + k]);
      J[k] = {iso: o.iso(o.j0 + k), L: [], f: [], fc: 0, reel: 0};
    }
    o.L.forEach((x) => {
      const y = {x, i: x.i, k: Math.min(n - 1, Math.max(0, x.j - o.j0)), c: cts(x.v)};
      y.f = estDecouvert(x);
      S.push(y);
      J[y.k].L.push(y);
    });
    let nf = 0,
      prouves = 0;
    J.forEach((j, k) => {
      j.f = j.L.filter((y) => y.f);
      if (!j.f.length) return;
      j.fc = -j.f.reduce((s, y) => s + y.c, 0);
      nf += j.f.length;
      if (A[k] + j.fc < 0) {
        j.reel = 1;
        prouves += j.f.length;
      } // sans ces frais, le compte était déjà sous zéro
    });
    return {
      n,
      A,
      J,
      S,
      j0: o.j0,
      auj: o.auj,
      taux: (o.taux || TAUX).slice().sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      frais: {n: nf, prouves}
    };
  }

  /* ---------- 2. les règles ----------
   Chacune dit ce qui change un jour donné. Toutes acceptent de / a (dates comprises) et S (opérations visées).
     moins   {pc}            chaque opération visée est réduite de pc %
     plafond {max, u}        pas plus de max € par mois (ou par semaine) sur les opérations visées
     ote     {v, u}          v € de moins par mois (ou par semaine) sur les opérations visées
     avance  {v}             v € de plus sur le compte, dès le premier jour
     une     {v, d}          v € en plus (ou en moins), une fois, le jour d
     gain    {v, u}          v € de plus chaque 1er du mois (ou chaque lundi, ou chaque jour)
     paye    {v}             une paye de v € chaque mois, à la place de celle qui est tombée
     cote    {par, v | pc, meme}  de l'argent mis de côté : v € par mois, par semaine, par jour, une fois (d),
                             pc % de chaque rentrée, ou l'arrondi de chaque paiement par carte
                             meme = en dépensant autant ; sinon ce qui est mis de côté n'est pas dépensé */
  const dans = (r, iso) => (!r.de || iso >= r.de) && (!r.a || iso <= r.a);
  const semaine = (P, k) => Math.floor((Date.parse(P.J[k].iso) / 864e5 + 3) / 7); // du lundi au dimanche

  function appliquer(P, regles) {
    // ce que valent les opérations une fois les règles passées
    const V = new Map(),
      touches = [];
    P.S.forEach((y) => V.set(y, y.c));
    regles.forEach((r) => {
      if (r.t === 'moins') {
        P.S.forEach((y) => {
          if (!r.S.has(y.i) || !dans(r, P.J[y.k].iso)) return;
          const c = V.get(y);
          V.set(y, c - Math.round((c * r.pc) / 100));
        });
      } else if (r.t === 'plafond' || r.t === 'ote') {
        const lim = cts(r.t === 'ote' ? r.v : r.max),
          cumul = {};
        const garde = r.t === 'ote' ? (c) => Math.max(0, c - lim) : (c) => Math.min(lim, c);
        P.S.forEach((y) => {
          // dans l'ordre du mois : seul ce qui dépasse le plafond n'est pas acheté
          if (!r.S.has(y.i) || !dans(r, P.J[y.k].iso)) return;
          const q = r.u === 'semaine' ? semaine(P, y.k) : y.x.mois,
            avant = cumul[q] || 0,
            apres = avant - V.get(y);
          cumul[q] = apres;
          V.set(y, garde(avant) - garde(apres));
        });
      }
    });
    P.S.forEach((y) => {
      const c = V.get(y);
      if (c !== y.c) touches.push({y, s: c - y.c});
    });
    return {V, touches};
  }

  function parJour(P, regles, V) {
    // l'argent qui arrive en plus (plus) et celui qui part de côté (cote, pris)
    const plus = new Array(P.n).fill(0),
      cote = new Array(P.n).fill(0),
      pris = new Array(P.n).fill(0);
    const premier = (iso) => iso.slice(8) === '01',
      lundi = (k) => k === 0 || semaine(P, k) !== semaine(P, k - 1);
    regles.forEach((r) => {
      if (r.t === 'avance') plus[0] += cts(r.v);
      if (r.t === 'une') {
        const k = P.J.findIndex((j) => j.iso >= r.d);
        if (k >= 0) plus[k] += cts(r.v);
      }
      if (r.t === 'gain') {
        P.J.forEach((j, k) => {
          if ((r.u === 'jour' || (r.u === 'semaine' ? lundi(k) : premier(j.iso))) && dans(r, j.iso)) plus[k] += cts(r.v);
        });
      }
      if (r.t === 'paye') {
        // mois comptable par mois comptable : la vraie paye est remplacée
        const M = {};
        P.J.forEach((j, k) => {
          if (premier(j.iso) && dans(r, j.iso)) M[j.iso.slice(0, 7)] = {k, recu: 0, jour: null};
        });
        P.S.forEach((y) => {
          const m = M[y.x.mois];
          if (m && r.S.has(y.i)) {
            m.recu += V.get(y);
            if (m.jour === null) m.jour = y.k;
          }
        });
        Object.keys(M).forEach((m) => {
          const q = M[m];
          plus[q.jour === null ? q.k : q.jour] += cts(r.v) - q.recu;
        });
      }
      if (r.t === 'cote') {
        const vers = (k, c) => {
          if (c > 0) {
            cote[k] += c;
            if (r.meme) pris[k] += c;
          }
        };
        if (r.par === 'une') {
          const k = P.J.findIndex((j) => j.iso >= r.d);
          if (k >= 0) vers(k, cts(r.v));
        } else if (r.par === 'semaine' || r.par === 'jour') {
          P.J.forEach((j, k) => {
            if ((r.par === 'jour' || lundi(k)) && dans(r, j.iso)) vers(k, cts(r.v));
          });
        } else if (r.par === 'mois') {
          // le jour de la plus grosse rentrée du mois ; le 1er s'il n'y en a pas
          const M = {};
          P.J.forEach((j, k) => {
            if (!dans(r, j.iso)) return;
            const m = j.iso.slice(0, 7),
              q = (M[m] = M[m] || {k, c: 0});
            j.L.forEach((y) => {
              if (y.x.k === 'revenu' && V.get(y) > q.c) {
                q.c = V.get(y);
                q.k = k;
              }
            });
          });
          Object.keys(M).forEach((m) => vers(M[m].k, cts(r.v)));
        } else {
          P.S.forEach((y) => {
            const c = V.get(y);
            if (!dans(r, P.J[y.k].iso)) return;
            if (r.par === 'entree' && c > 0 && (r.S ? r.S.has(y.i) : y.x.k === 'revenu')) vers(y.k, Math.round((c * r.pc) / 100));
            if (r.par === 'arrondi' && y.x.k === 'depense' && y.x.type === 'carte' && c < 0) vers(y.k, (100 + (c % 100)) % 100);
          });
        }
      }
    });
    return {plus, cote, pris};
  }

  /* ---------- 3. rejouer ---------- */
  function rejouer(P, regles, o) {
    o = o || {};
    const {V, touches} = appliquer(P, regles),
      F = parJour(P, regles, V);
    const C = new Array(P.n),
      T = new Array(P.n),
      livret = new Array(P.n);
    const frais = {n: 0, c: 0, L: []},
      reprises = {n: 0, c: 0},
      zero = {avant: 0, apres: 0};
    const bas = {avant: {c: Infinity, k: 0}, apres: {c: Infinity, k: 0}},
      sommet = {c: 0, k: 0};
    let d = 0,
      pot = 0,
      verse = 0,
      base = 0,
      retraits = 0,
      couru = 0,
      credites = 0;
    for (let k = 0; k < P.n; k++) {
      const j = P.J[k],
        jour = j.iso.slice(8);
      if (jour === '01' || jour === '16') {
        base = pot;
        retraits = 0;
      } // une quinzaine commence : les versements d'avant comptent
      let gagne = 0;
      j.L.forEach((y) => {
        gagne += V.get(y) - y.c;
      });
      d += F.plus[k] - F.pris[k];
      let depot = F.cote[k];
      if (o.livret && gagne > 0) depot += gagne;
      else d += gagne; // « et sur un livret ? » : ce qui n'est pas dépensé part de côté
      pot += depot;
      verse += depot;
      if (j.reel) {
        // les frais de découvert de ce jour, s'ils sont encore là
        const reste = -j.f.reduce((s, y) => s + V.get(y), 0);
        let c = P.A[k] + d + reste;
        if (c < 0 && pot > 0) {
          // il manque de quoi : l'autre toi reprend d'abord dans son livret
          const r = Math.min(pot, -c);
          pot -= r;
          retraits += r;
          d += r;
          c += r;
          reprises.n++;
          reprises.c += r;
        }
        if (c >= 0 && reste > 0) {
          d += reste;
          frais.n += j.f.length;
          frais.c += reste;
          frais.L.push(...j.f);
        }
      }
      let c = P.A[k] + d;
      if (c < 0 && pot > 0) {
        const r = Math.min(pot, -c);
        pot -= r;
        retraits += r;
        d += r;
        c += r;
        reprises.n++;
        reprises.c += r;
      }
      const fin = jour === '15' || !P.J[k + 1] || P.J[k + 1].iso.slice(8) === '01';
      if (fin && P.J[k + 1]) couru += (Math.max(0, base - retraits) * tauxDu(j.iso, P.taux)) / 24;
      if (j.iso.slice(5) === '12-31') {
        const i = Math.round(couru);
        pot += i;
        credites += i;
        couru = 0;
      }
      C[k] = c;
      livret[k] = pot;
      T[k] = c + pot;
      if (P.A[k] < 0) zero.avant++;
      if (c < 0) zero.apres++;
      if (P.A[k] < bas.avant.c) bas.avant = {c: P.A[k], k};
      if (c < bas.apres.c) bas.apres = {c, k};
      if (Math.abs(T[k] - P.A[k]) > Math.abs(sommet.c)) {
        sommet.c = T[k] - P.A[k];
        sommet.k = k;
      }
    }
    const z = P.n - 1;
    return {
      C,
      T,
      livret,
      touches,
      frais,
      reprises,
      zero,
      bas,
      sommet,
      verse,
      interets: {credites, aVenir: Math.round(couru)},
      compte: C[z],
      total: T[z],
      gain: T[z] - P.A[z],
      pot,
      plus: F.plus,
      cote: F.cote
    };
  }

  /* La même chose, règle par règle : ce que chacune ajoute à celles d'avant. La somme fait l'écart total. */
  function parRegle(P, regles) {
    let avant = 0;
    return regles.map((r, k) => {
      const g = rejouer(P, regles.slice(0, k + 1)).gain,
        d = g - avant;
      avant = g;
      return d;
    });
  }

  /* L'avance qui manquait : la plus petite somme de départ avec laquelle aucun frais de découvert n'existe. */
  function matelas(P) {
    let v = 0,
      tombes = 0,
      n = 0;
    P.J.forEach((j, k) => {
      if (!j.reel) return;
      v = Math.max(v, -(P.A[k] + j.fc) - tombes);
      tombes += j.fc;
      n += j.f.length;
    });
    return {c: v, frais: tombes, n};
  }

  window.AUTREFOIS = {TAUX, tauxDu, estDecouvert, preparer, rejouer, parRegle, matelas, centimes: cts};
})();
