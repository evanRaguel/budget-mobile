'use strict';
/* La prévision de tes dépenses, et sa note.

   L'idée est celle des météorologues : pour savoir ce qui vient, je cherche dans ton passé les moments qui
   ressemblent le plus à aujourd'hui (même temps depuis ton dernier argent, même rythme sur 30 jours), et je regarde
   ce que tu as dépensé ensuite, jour par jour. J'y ajoute tes 60 derniers jours, parce que tes habitudes changent.
   Essayé sur tes 3 ans : les deux ensemble se trompent moins que chacun seul. Tout ce qui sort est compté, sauf ce que je connais déjà d'avance :
   prélèvements habituels, échéances, projets, remboursements.

   Puis je me note : je me remets à chaque jour de ton passé, sans rien savoir de la suite, je prédis, je compare avec
   ce qui s'est passé. La fourchette s'élargit quand elle s'est trompée et se resserre quand elle a eu raison, jusqu'à
   être juste 8 fois sur 10. Aucun réseau, aucune donnée ici. */
(function () {
  const JOUR = 864e5;
  const num = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / JOUR;
  const iso = (n) => new Date(n * JOUR).toISOString().slice(0, 10);

  const H = 45; // jours prévus, au plus
  const ARGENT = 100; // à partir de combien une rentrée compte comme « de l'argent arrive »
  const RECUL = 30; // jours qui mesurent ton rythme
  const RECENT = 60; // les derniers départs ajoutés aux moments semblables
  const CIBLE = 0.8; // la fourchette doit avoir raison 8 fois sur 10
  const PAS = 0.005; // vitesse à laquelle elle s'élargit ou se resserre
  const JALONS = [1, 2, 3, 5, 7, 10, 14, 21, 30, 45];
  const METHODE = 'v2'; // à changer quand le calcul change : la mémoire de l'ancien ne sert plus

  // quantile avec interpolation, sur une liste déjà triée
  function quantile(L, p) {
    const x = (L.length - 1) * Math.min(1, Math.max(0, p)),
      i = Math.floor(x);
    return i + 1 < L.length ? L[i] + (L[i + 1] - L[i]) * (x - i) : L[i];
  }

  /* M : le modèle (ops triées par date, months, today). outils.recurrents(ops, mois, jour) rend les prélèvements connus
   à cette date. outils.quotidien : les postes de tous les jours (ancien calcul, gardé pour comparer).
   outils.memoire {lire, ecrire} : où garder ce que la note a appris. */
  function construire(M, outils) {
    const d0 = num(M.months[0] + '-01'),
      auj = num(M.today) - d0,
      N = auj + 1;
    if (N < 200) return null;
    const sorti = new Float64Array(N),
      libre = new Float64Array(N),
      quot = new Float64Array(N),
      recu = new Float64Array(N);
    M.ops.forEach((o) => {
      const j = Math.max(0, Math.min(auj, num(o.date) - d0));
      if (o.k === 'depense' || o.k === 'rembachat') {
        sorti[j] -= o.montant;
        if (o.grp !== 'Charges fixes') libre[j] -= o.montant;
        if (o.k === 'depense' && outils.quotidien.indexOf(o.cat) >= 0) quot[j] -= o.montant;
      } else if (o.montant > 0) recu[j] += o.montant;
    });
    const cumul = (x) => {
      const c = new Float64Array(N + 1);
      for (let i = 0; i < N; i++) c[i + 1] = c[i] + x[i];
      return c;
    };
    const S = cumul(sorti),
      L = cumul(libre),
      Q = cumul(quot);

    // ce que je savais au début de chaque mois : les prélèvements habituels, posés sur le calendrier des mois suivants
    const connu = [];
    M.months.forEach((m) => {
      const i0 = num(m + '-01') - d0;
      if (i0 < 90 || i0 > auj) return;
      const L0 = outils.recurrents(
        M.ops.filter((o) => o.mois < m || (o.mois === m && o.date <= m + '-01')),
        m
      );
      const c = new Float64Array(H + 33);
      let y = +m.slice(0, 4),
        mm = +m.slice(5, 7),
        dec = 0;
      while (dec < c.length) {
        const nb = new Date(Date.UTC(y, mm, 0)).getUTCDate();
        L0.forEach((r) => {
          const j = dec + Math.min(r.jour, nb) - 1;
          if (j < c.length) c[j] += r.montant;
        });
        dec += nb;
        mm++;
        if (mm > 12) {
          mm = 1;
          y++;
        }
      }
      for (let j = 1; j < c.length; j++) c[j] += c[j - 1];
      connu.push({i0, c});
    });
    if (!connu.length) return null;
    const premier = connu[0].i0,
      deQuel = new Int16Array(N);
    for (let i = premier, k = 0; i < N; i++) {
      while (k + 1 < connu.length && connu[k + 1].i0 <= i) k++;
      deQuel[i] = k;
    }

    // dépensé dans les h jours qui suivent le jour i, au-delà de ce qui était connu
    const ecart = (i, h) => {
      const g = connu[deQuel[i]],
        p = i - g.i0;
      return S[i + 1 + h] - S[i + 1] - (g.c[p + h] - g.c[p]);
    };
    // ces prélèvements connus d'avance, dans les h jours qui suivent le jour i : de quoi redire une prévision en entier
    const prevus = (i, h) => {
      const g = connu[deQuel[i]],
        p = i - g.i0;
      return g.c[p + h] - g.c[p];
    };

    // à quoi ressemble un jour : le temps depuis le dernier argent, et le rythme des 30 derniers jours
    const depuis = new Float64Array(N),
      f1 = new Float64Array(N),
      f2 = new Float64Array(N);
    for (let i = 0, k = 99; i < N; i++) {
      k = recu[i] >= ARGENT ? 0 : k + 1;
      depuis[i] = k;
      f1[i] = Math.log1p(Math.min(k, 40));
      f2[i] = Math.log(Math.max(3, (L[i + 1] - L[Math.max(0, i + 1 - RECUL)]) / RECUL));
    }
    const D = new Float64Array(N),
      tri = new Float64Array(N);
    // les jours de ton passé qui ressemblent le plus au jour i, et dont la suite était déjà connue ce jour-là
    function semblables(i) {
      const fin = i - H,
        nb = fin - premier + 1;
      if (nb < 60) return null;
      const k = Math.max(40, Math.min(120, Math.round(nb * 0.4)));
      for (let u = premier; u <= fin; u++) {
        const a = f1[u] - f1[i],
          b = f2[u] - f2[i];
        tri[u - premier] = D[u] = a * a + b * b;
      }
      const seuil = plusPetit(tri, nb, k - 1),
        R = [];
      for (let u = fin; u >= premier && R.length < k; u--) if (D[u] < seuil) R.push(u);
      for (let u = fin; u >= premier && R.length < k; u--) if (D[u] === seuil) R.push(u);
      return R;
    }
    // les départs qui servent à prévoir h jours, vus du jour i : les moments semblables, et les 60 derniers dont la suite est connue
    function departs(i, h, V) {
      const R = V.slice(),
        vus = new Set(V);
      for (let u = i - h, k = 0; u > premier && k < RECENT; u--, k++) if (!vus.has(u)) R.push(u);
      return R;
    }
    const P = {
      H,
      N,
      auj,
      d0,
      premier,
      depuis,
      S,
      L,
      Q,
      ecart,
      prevus,
      semblables,
      departs,
      memoire: outils.memoire || null,
      date: (i) => iso(i + d0),
      rythme30: Math.exp(f2[auj])
    };
    // tout ce qui entre dans le calcul, résumé en un nombre : s'il change, la mémoire de l'appareil ne sert plus
    let e = 7;
    const passe = (x) => {
      for (let i = 0; i < x.length; i++) e = (Math.imul(e, 31) + Math.round(x[i] * 100)) | 0;
    };
    [S, L, Q, depuis].forEach(passe);
    connu.forEach((g) => {
      passe([g.i0]);
      passe(g.c);
    });
    P.empreinte = METHODE + '|' + auj + '|' + premier + '|' + e;
    P.jumeaux = semblables(auj);
    if (!P.jumeaux) return null;

    // la suite de chacun de ces moments ; et, pour chaque durée, toutes les dépenses possibles, rangées, avec leur milieu
    P.brut = P.jumeaux.map((u) => {
      const c = new Float64Array(H + 1);
      for (let h = 1; h <= H; h++) c[h] = ecart(u, h);
      return c;
    });
    P.trie = [];
    P.milieu = new Float64Array(H + 1);
    for (let h = 0; h <= H; h++) {
      const c = h ? Float64Array.from(departs(auj, h, P.jumeaux), (u) => ecart(u, h)).sort() : new Float64Array(1);
      P.trie.push(c);
      P.milieu[h] = h ? Math.max(P.milieu[h - 1], quantile(c, 0.5)) : 0;
    }
    P.mediane = (h) => {
      const x = Math.max(0, Math.min(H, h)),
        i = Math.floor(x),
        j = Math.min(H, i + 1);
      return P.milieu[i] + (P.milieu[j] - P.milieu[i]) * (x - i);
    };
    P.note = () => (P._note = P._note || finir(P));
    P.prete = () => !!(P._appris || P._note || memorise(P));
    // rejoue le passé pendant ms millisecondes au plus ; vrai quand le réglage est prêt
    P.avancer = (ms) => {
      if (P.prete()) return true;
      const t0 = Date.now(),
        g = (P._rejeu = P._rejeu || rejouer(P));
      let r;
      do r = g.next();
      while (!r.done && Date.now() - t0 < ms);
      if (r.done) {
        P._note = r.value;
        appris(P);
      }
      return !!r.done;
    };
    // la note de la durée la plus proche de h jours, sans rejouer le passé quand l'appareil s'en souvient
    P.bilan = (h) => appris(P).reduce((a, b) => (Math.abs(b.h - h) < Math.abs(a.h - h) ? b : a));
    P.bande = (h) => calibrer(P, h);
    P.chemins = () => (P._chemins = P._chemins || etirer(P));
    return P;
  }

  // k-ième plus petite valeur (les nb premières cases sont mélangées)
  function plusPetit(x, nb, k) {
    let a = 0,
      b = nb - 1;
    while (a < b) {
      const p = x[(a + b) >> 1];
      let i = a,
        j = b;
      while (i <= j) {
        while (x[i] < p) i++;
        while (x[j] > p) j--;
        if (i <= j) {
          const t = x[i];
          x[i] = x[j];
          x[j] = t;
          i++;
          j--;
        }
      }
      if (k <= j) b = j;
      else if (k >= i) a = i;
      else return x[k];
    }
    return x[a];
  }

  /* ---------- la note : chaque jour du passé est rejoué ---------- */
  function finir(P) {
    const g = P._rejeu || rejouer(P);
    let r;
    do r = g.next();
    while (!r.done);
    return r.value;
  }
  function* rejouer(P) {
    const J = JALONS.length,
      ou = [],
      debut = P.premier + P.H + 60;
    const niveau = new Float64Array(J).fill(1 - CIBLE),
      etat = JALONS.map(() => new Int8Array(P.N).fill(-1));
    const R = JALONS.map((h) => ({
      h,
      n: 0,
      ok: 0,
      trop: 0,
      peu: 0,
      err: [],
      larg: [],
      serie: [],
      vieux: 0,
      vieuxErr: [],
      rangs: new Uint32Array(10)
    }));
    const tampon = [];
    for (let i = debut; i <= P.auj; i++) {
      if (((i - debut) & 15) === 15) yield i;
      const V = P.semblables(i);
      for (let k = 0; k < J; k++) {
        const h = JALONS[k],
          fini = i - h;
        // la fenêtre commencée il y a h jours vient de se terminer : j'apprends de son résultat
        if (fini >= debut && etat[k][fini] >= 0)
          niveau[k] = Math.min(0.6, Math.max(0.004, niveau[k] + PAS * (1 - CIBLE - (etat[k][fini] ? 0 : 1))));
        if (!V || i + h > P.auj) continue;
        const U = P.departs(i, h, V),
          c = tampon[U.length] || (tampon[U.length] = new Float64Array(U.length));
        for (let q = 0; q < U.length; q++) c[q] = P.ecart(U[q], h);
        c.sort();
        const lo = quantile(c, niveau[k] / 2),
          hi = quantile(c, 1 - niveau[k] / 2),
          me = quantile(c, 0.5),
          vrai = P.ecart(i, h),
          r = R[k],
          ok = vrai >= lo && vrai <= hi;
        etat[k][i] = ok ? 1 : 0;
        r.n++;
        if (ok) r.ok++;
        else if (vrai > hi) r.trop++;
        else r.peu++;
        // l'ancien calcul : tes dépenses de tous les jours, au rythme des 60 derniers jours
        const v = ((P.Q[i + 1] - P.Q[Math.max(0, i - 59)]) / 60) * h;
        r.err.push(Math.abs(vrai - me));
        r.larg.push(hi - lo);
        r.serie.push([i, lo, me, hi, vrai, v]);
        if (vrai > v) r.vieux++;
        r.vieuxErr.push(Math.abs(vrai - v));
        // à quel rang de ma prévision la réalité est tombée : sert à vérifier mes « 1 chance sur 4 »
        r.rangs[Math.min(9, Math.floor(rang(c, lo, me, hi, vrai) * 10))]++;
      }
    }
    const milieu = (L) => (L.length ? quantile(Float64Array.from(L).sort(), 0.5) : null);
    // l'erreur moyenne : c'est elle que le milieu d'une prévision doit rendre la plus petite possible
    const moyenne = (L) => (L.length ? L.reduce((a, v) => a + v, 0) / L.length : null);
    R.forEach((r, k) => {
      r.niveau = niveau[k];
      r.part = r.n ? r.ok / r.n : null;
      r.errMoy = moyenne(r.err);
      r.largMed = milieu(r.larg);
      r.vieuxErrMoy = moyenne(r.vieuxErr);
      delete r.err;
      delete r.larg;
      delete r.vieuxErr;
    });
    return {jalons: R, debut, jours: P.auj - debut + 1};
  }
  // part de la prévision (calibrée) qui tombe sous une valeur : la fourchette [lo, hi] en contient 80 %
  function rang(c, lo, me, hi, v) {
    const b0 = quantile(c, 0.1),
      b1 = quantile(c, 0.9);
    const x =
      v >= me
        ? me + (hi > me ? ((v - me) * (b1 - me)) / (hi - me) : v > me ? Infinity : 0)
        : me - (me > lo ? ((me - v) * (me - b0)) / (me - lo) : Infinity);
    let a = 0,
      b = c.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (c[m] <= x) a = m + 1;
      else b = m;
    }
    return Math.min(0.9999, a / c.length);
  }

  /* ---------- la fourchette d'aujourd'hui, avec ce que la note a appris ---------- */
  // ce que la note a appris tient en quelques nombres par durée : gardés sur l'appareil, ils évitent de rejouer tout le passé à chaque ouverture
  const GARDE = ['h', 'niveau', 'n', 'ok', 'trop', 'peu', 'part', 'errMoy', 'vieux', 'vieuxErrMoy'];
  function memorise(P) {
    const m = !P._note && P.memoire ? P.memoire.lire() : null;
    if (
      m &&
      m.cle === P.empreinte &&
      Array.isArray(m.v) &&
      m.v.length === JALONS.length &&
      m.v.every((x) => Array.isArray(x) && x.length === GARDE.length && x[1] > 0 && x[1] < 1)
    )
      P._appris = m.v.map((x) => Object.fromEntries(GARDE.map((k, i) => [k, x[i]])));
    return P._appris;
  }
  function appris(P) {
    if (P._appris || memorise(P)) return P._appris;
    P._appris = P.note().jalons.map((r) => Object.fromEntries(GARDE.map((k) => [k, r[k]])));
    if (P.memoire) P.memoire.ecrire({cle: P.empreinte, v: P._appris.map((r) => GARDE.map((k) => r[k]))});
    return P._appris;
  }
  function niveauPour(P, h) {
    const R = appris(P);
    let k = 0;
    while (k + 1 < R.length && R[k + 1].h <= h) k++;
    const a = R[k],
      b = R[Math.min(R.length - 1, k + 1)];
    return b.h > a.h ? a.niveau + (b.niveau - a.niveau) * Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h))) : a.niveau;
  }
  function calibrer(P, h) {
    h = Math.max(1, Math.min(P.H, Math.round(h)));
    const c = P.trie[h],
      n = niveauPour(P, h),
      me = P.milieu[h];
    return {h, lo: Math.min(me, quantile(c, n / 2)), me, hi: Math.max(me, quantile(c, 1 - n / 2))};
  }
  /* Les suites possibles : une ligne par moment semblable, une colonne par jour. Chaque suite garde sa place dans le classement
   du jour (la plus dépensière reste la plus dépensière), et prend la valeur que la prévision donne à cette place, étirée pour que
   8 sur 10 tombent dans la fourchette. C'est sur elles que je compte les chances. */
  function etirer(P) {
    const n = P.jumeaux.length,
      C = P.jumeaux.map(() => new Float64Array(P.H + 1)),
      O = Array.from({length: n}, (_, q) => q);
    for (let h = 1; h <= P.H; h++) {
      const b = calibrer(P, h),
        c = P.trie[h],
        b0 = quantile(c, 0.1),
        b1 = quantile(c, 0.9),
        me = quantile(c, 0.5);
      const haut = b1 > me ? (b.hi - b.me) / (b1 - me) : 1,
        bas = me > b0 ? (b.me - b.lo) / (me - b0) : 1;
      O.sort((x, y) => Math.round(P.brut[x][h] * 100) - Math.round(P.brut[y][h] * 100) || x - y); // au centime : deux suites égales gardent leur ordre partout
      O.forEach((q, r) => {
        const e = quantile(c, n > 1 ? r / (n - 1) : 0.5) - me;
        C[q][h] = b.me + e * (e > 0 ? haut : bas);
      });
    }
    return C;
  }

  window.PREVOIR = {construire, quantile, H, JALONS, CIBLE, RECENT, num, iso};
})();
