'use strict';
/* L'avant et l'après d'un moment de ta vie : la même durée des deux côtés, poste par poste.
   Un écart n'est annoncé que s'il résiste au hasard : on mélange 2 000 fois tes semaines d'avant et d'après, et on
   compte combien de fois le mélange donne un écart aussi grand. Rien n'est lissé, rien n'est supposé.
   Aucun réseau, aucune donnée ici.

   AVANTAPRES.mesurer(L, jour, {auj, portee, fixes}) → L : les opérations de l'index ({j, v, cat, k, cle, nom, type}),
     jour : son numéro, fixes : les postes payés par abonnement
     {n, a0, a1, b0, b1, tot, postes, recu, nouveaux, partis, fantome, semaines, court}
   AVANTAPRES.bascules(L, {auj}) → les jours qui ont le plus changé tes dépenses, du plus net au moins net */
(function (racine, fabrique) {
  const api = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = api;
  racine.AVANTAPRES = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MOIS = 365.25 / 12,
    TIRAGES = 2000,
    r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
  const depense = (x) => x.k === 'depense' || x.k === 'rembachat';
  // un hasard toujours le même : le même calcul donne la même réponse partout
  function des(graine) {
    let g = graine >>> 0 || 1;
    return () => {
      g ^= g << 13;
      g >>>= 0;
      g ^= g >>> 17;
      g ^= g << 5;
      g >>>= 0;
      return g / 4294967296;
    };
  }

  /* Mélanger les semaines : quelle part des mélanges donne un écart au moins aussi grand ? */
  function hasard(A, B, graine, n) {
    const T = A.concat(B),
      na = A.length,
      nb = B.length,
      tot = T.reduce((s, v) => s + v, 0);
    if (na < 2 || nb < 2) return 1;
    const ecart = (s) => (tot - s) / nb - s / na,
      vu = Math.abs(ecart(A.reduce((s, v) => s + v, 0))) - 1e-9,
      al = des(graine);
    let plus = 1;
    n = n || TIRAGES;
    for (let t = 0; t < n; t++) {
      let s = 0;
      for (let i = 0; i < na; i++) {
        const k = i + Math.floor(al() * (T.length - i)),
          x = T[k];
        T[k] = T[i];
        T[i] = x;
        s += x;
      }
      if (Math.abs(ecart(s)) >= vu) plus++;
    }
    return plus / (n + 1);
  }
  // des semaines pleines, comptées à partir du moment : …, −2, −1 | 0, 1, 2…
  function semaines(L, jour, n, f) {
    const S = Math.floor(n / 7),
      A = new Array(S).fill(0),
      B = new Array(S).fill(0);
    L.forEach((x) => {
      const v = f(x);
      if (!v) return;
      const w = Math.floor((x.j - jour) / 7);
      if (w >= 0 && w < S) B[w] += v;
      else if (w < 0 && w >= -S) A[-w - 1] += v;
    });
    return [A, B];
  }
  /* Quand on regarde vingt postes à la fois, un ou deux bougent toujours par hasard : la barre monte avec le nombre de postes
   (règle de Benjamini et Hochberg, une fausse alerte sur dix au plus). */
  function trier(P, seuil) {
    const T = P.slice().sort((x, y) => x.p - y.p);
    let der = -1;
    T.forEach((x, i) => {
      if (x.p <= (seuil * (i + 1)) / T.length) der = i;
    });
    T.forEach((x, i) => {
      x.sur = i <= der;
    });
  }
  function mesurer(L, jour, o) {
    const auj = o.auj,
      prem = L.reduce((m, x) => Math.min(m, x.j), auj),
      apres = auj - jour + 1,
      avant = jour - prem;
    let n = Math.min(apres, avant, o.portee || 365);
    if (n < 1) return null;
    const a0 = jour - n,
      a1 = jour - 1,
      b0 = jour,
      b1 = jour + n - 1,
      IN = L.filter((x) => x.j >= a0 && x.j <= b1),
      mois = (v) => (v / n) * MOIS;
    const D = IN.filter(depense),
      R = {jour, n, a0, a1, b0, b1, semaines: Math.floor(n / 7), court: n < 28, limite: apres > n && avant <= n ? 'avant' : null};
    const G = {};
    D.forEach((x) => {
      const g = (G[x.cat] = G[x.cat] || {cat: x.cat, av: 0, ap: 0, nav: 0, nap: 0});
      if (x.j < jour) {
        g.av -= x.v;
        g.nav++;
      } else {
        g.ap -= x.v;
        g.nap++;
      }
    });
    R.postes = Object.values(G)
      .map((g) => {
        const z = {cat: g.cat, av: r2(mois(g.av)), ap: r2(mois(g.ap)), sav: r2(g.av), sap: r2(g.ap), nav: g.nav, nap: g.nap};
        z.d = r2(z.ap - z.av);
        const [A, B] = semaines(
          D.filter((x) => x.cat === g.cat),
          jour,
          n,
          (x) => -x.v
        );
        z.p = Math.abs(z.d) < 1 || R.semaines < 3 ? 1 : hasard(A, B, 97 + g.cat.length * 131 + g.nav * 7 + g.nap);
        return z;
      })
      .sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    // un abonnement tombe une fois par mois : le mélange des semaines ne le voit pas, mais son changement est un fait, pas un hasard
    const fixe = (z) => !!o.fixes && o.fixes.includes(z.cat) && Math.abs(z.d) >= 1;
    trier(
      R.postes.filter((z) => !fixe(z)),
      0.1
    );
    R.postes.forEach((z) => {
      z.verdict = R.court ? 'tot' : fixe(z) ? 'contrat' : z.sur ? 'net' : z.p <= 0.2 ? 'peut' : 'hasard';
    });
    const [TA, TB] = semaines(D, jour, n, (x) => -x.v),
      sa = -D.reduce((s, x) => s + (x.j < jour ? x.v : 0), 0),
      sb = -D.reduce((s, x) => s + (x.j >= jour ? x.v : 0), 0);
    R.tot = {av: r2(mois(sa)), ap: r2(mois(sb)), sav: r2(sa), sap: r2(sb), p: R.semaines < 3 ? 1 : hasard(TA, TB, 4242)};
    R.tot.d = r2(R.tot.ap - R.tot.av);
    R.tot.verdict = R.court ? 'tot' : R.tot.p <= 0.05 ? 'net' : R.tot.p <= 0.2 ? 'peut' : 'hasard';
    const recu = (x) => x.k === 'revenu',
      ra = IN.reduce((s, x) => s + (recu(x) && x.j < jour ? x.v : 0), 0),
      rb = IN.reduce((s, x) => s + (recu(x) && x.j >= jour ? x.v : 0), 0);
    R.recu = {av: r2(mois(ra)), ap: r2(mois(rb)), sav: r2(ra), sap: r2(rb)};
    R.recu.d = r2(R.recu.ap - R.recu.av);
    // les enseignes qui arrivent et celles qui disparaissent : au moins trois passages d'un côté, aucun de l'autre
    const E = {};
    D.forEach((x) => {
      if (!x.cle || x.v >= 0 || /^(virement|frais)$/.test(x.type)) return;
      const g = (E[x.cle] = E[x.cle] || {cle: x.cle, nom: x.nom, av: 0, ap: 0, v: 0});
      if (x.j < jour) g.av++;
      else g.ap++;
      g.v -= x.v;
    });
    const LE = Object.values(E);
    R.nouveaux = LE.filter((g) => g.ap >= 3 && !g.av)
      .sort((x, y) => y.ap - x.ap || y.v - x.v)
      .slice(0, 8);
    R.partis = LE.filter((g) => g.av >= 3 && !g.ap)
      .sort((x, y) => y.av - x.av || y.v - x.v)
      .slice(0, 8);
    R.fantome = fantome(D, TA, jour, n);
    return R;
  }
  /* Le fantôme : ce que tu aurais dépensé si rien n'avait changé. On rejoue 400 futurs en tirant au sort tes semaines d'avant. */
  function fantome(D, TA, jour, n) {
    const S = Math.floor(n / 7),
      F = {reel: [], bas: [], milieu: [], haut: [], tirages: 400};
    if (S < 3) return null;
    const c = new Array(S * 7 + 1).fill(0);
    D.forEach((x) => {
      const i = x.j - jour;
      if (i >= 0 && i < S * 7) c[i + 1] -= x.v;
    });
    for (let i = 1; i < c.length; i++) c[i] += c[i - 1];
    F.reel = c.map(r2);
    const al = des(7777),
      X = [];
    for (let t = 0; t < F.tirages; t++) {
      let s = 0;
      const V = [0];
      for (let w = 0; w < S; w++) {
        s += TA[Math.floor(al() * TA.length)];
        V.push(s);
      }
      X.push(V);
    }
    const q = (w, k) => {
      const V = X.map((x) => x[w]).sort((a, b) => a - b);
      return V[Math.min(V.length - 1, Math.floor(k * V.length))];
    };
    for (let w = 0; w <= S; w++) {
      F.bas.push(r2(q(w, 0.1)));
      F.milieu.push(r2(q(w, 0.5)));
      F.haut.push(r2(q(w, 0.9)));
    }
    const fin = c[S * 7];
    F.fin = r2(fin);
    F.diff = r2(fin - F.milieu[S]);
    F.part = X.filter((x) => x[S] < fin).length / F.tirages;
    F.jours = S * 7;
    return F;
  }
  /* Les bascules : on essaie chaque semaine de ton histoire comme moment, et on garde celles où l'avant et l'après diffèrent le plus.
   Comme on en essaie beaucoup, la barre est haute : le plus grand écart de ton histoire doit battre le plus grand écart de 300 histoires mélangées. */
  function bascules(L, o) {
    const auj = o.auj,
      D = L.filter(depense),
      prem = D.reduce((m, x) => Math.min(m, x.j), auj),
      W = o.large || 13,
      S = Math.floor((auj - prem + 1) / 7),
      V = new Array(S).fill(0),
      z0 = auj + 1 - S * 7;
    D.forEach((x) => {
      const w = Math.floor((x.j - z0) / 7);
      if (w >= 0 && w < S) V[w] -= x.v;
    });
    if (S < 2 * W) return [];
    // un paiement géant ne fait pas une bascule : chaque semaine est ramenée à un rang
    const rang = V.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]),
      Rg = new Array(S);
    rang.forEach((x, k) => {
      Rg[x[1]] = k / (S - 1);
    });
    const force = (T) => {
      const C = [0];
      T.forEach((v) => C.push(C[C.length - 1] + v));
      const F = [];
      for (let k = W; k <= S - W; k++) F.push([Math.abs(C[k + W] - C[k] - (C[k] - C[k - W])) / W, k]);
      return F;
    };
    const F = force(Rg),
      al = des(1212),
      M = [];
    for (let t = 0; t < 300; t++) {
      const T = Rg.slice();
      for (let i = T.length - 1; i > 0; i--) {
        const k = Math.floor(al() * (i + 1)),
          x = T[i];
        T[i] = T[k];
        T[k] = x;
      }
      M.push(Math.max(...force(T).map((x) => x[0])));
    }
    M.sort((a, b) => a - b);
    const R = [];
    F.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
    for (const [f, k] of F) {
      if (R.length >= 6) break;
      if (R.some((r) => Math.abs(r.k - k) < W)) continue;
      const p = (M.filter((x) => x >= f).length + 1) / (M.length + 1);
      if (p > 0.1) break;
      const av = (V.slice(k - W, k).reduce((s, v) => s + v, 0) / W / 7) * MOIS,
        ap = (V.slice(k, k + W).reduce((s, v) => s + v, 0) / W / 7) * MOIS;
      R.push({k, jour: z0 + k * 7, av: r2(av), ap: r2(ap), d: r2(ap - av), p, force: f});
    }
    return R;
  }
  return {mesurer, bascules, hasard, MOIS, TIRAGES};
});
