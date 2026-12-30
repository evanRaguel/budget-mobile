'use strict';
/* Le temps : une valeur par jour, de ta première opération à décembre 2034.
   Passé = tes vraies opérations, raccordées au centime à chaque fin de mois. Futur = le moteur de la page (mêmes fins de mois).
   Aucun réseau, aucune donnée ici. window.TEMPS.construire(M) → T */
(function () {
  const JOUR = 864e5,
    B = () => window.BUDGET;
  const num = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / JOUR;
  const iso = (n) => new Date(n * JOUR).toISOString().slice(0, 10);
  function construire(M) {
    const b = B(),
      m0 = M.months[0],
      d0 = num(m0 + '-01'),
      fin = num('2034-12-31'),
      N = fin - d0 + 1,
      auj = num(M.today) - d0,
      vu = Math.max(0, num(M.connuLe || M.today) - d0); // le dernier jour dont les comptes sont complets : au-delà, « rien » veut dire « rien vu »
    const A = new Float64Array(N),
      Bas = new Float64Array(N),
      ops = new Array(N),
      obl = new Array(N),
      ville = new Array(N),
      dep = new Float64Array(N);
    const idx = (s) => num(s) - d0,
      date = (i) => iso(i + d0);
    // ---- passé : fin du mois d'avant + opérations du mois, dans l'ordre des dates
    const parMois = {};
    M.ops.forEach((o) => (parMois[o.mois] = parMois[o.mois] || []).push(o));
    const fermes = new Set((M.D.historique || []).filter((h) => h.solde_fin != null).map((h) => h.mois));
    const h0 = (M.D.historique || []).slice().sort((x, y) => (x.mois < y.mois ? -1 : 1))[0];
    let s = h0 ? b.n(h0.solde_debut) : 0,
      ecart = 0;
    for (let m = m0; m <= M.cur; m = b.nextM(m)) {
      const L = parMois[m] || [],
        i0 = idx(m + '-01'),
        i1 = m === M.cur ? auj : i0 + b.dim(m) - 1;
      L.forEach((o) => {
        const j = Math.max(i0, Math.min(i1, idx(o.date)));
        (ops[j] = ops[j] || []).push(o);
        if (o.montant < 0 && o.k !== 'epargne_out') dep[j] -= o.montant;
      });
      for (let i = i0; i <= i1; i++) {
        (ops[i] || []).forEach((o) => {
          s += o.montant;
        });
        A[i] = Bas[i] = b.r2(s);
      }
      // un mois pas encore fermé par ta banque n'a pas de solde de fin : le dernier solde vu ce mois-là peut dater de l'avant-veille
      const ref = m === M.cur ? M.solde : fermes.has(m) ? M.finMois[m] : null;
      if (ref != null && Math.abs(ref - s) > 0.005) {
        ecart = Math.max(ecart, Math.abs(ref - s));
        A[i1] = Bas[i1] = ref;
        s = ref;
      }
    }
    // ---- futur proche : jusqu'à la veille de la paye, ce qui est prévu + ton rythme
    const F = M.fdm,
      paye = idx(M.payDate),
      r0 = F.scen[0].parJour,
      r1 = F.scen[1].parJour;
    // une paye que le silence de ta banque me cache est comptée dès demain
    const depart = b.r2(M.solde + M.proj.cachees);
    let a = depart,
      c = depart;
    const poser = (i, o) => {
      (obl[i] = obl[i] || []).push(o);
    };
    F.list.forEach((o) => poser(Math.max(auj + 1, Math.min(paye - 1, idx(o.date))), o));
    // autant de jours de dépense que le moteur (d'aujourd'hui à la veille de la paye)
    // « comme d'habitude » suit la vraie allure de tes dépenses après un moment semblable (vite, puis moins vite)
    const k = F.jours / Math.max(1, paye - 1 - auj),
      P = F.scen[1].id === 'hab' ? M.prev : null,
      tout = P ? P.mediane(F.jours) : 0,
      vie = (i) => (P && tout > 0 ? (F.scen[1].conso * P.mediane((i - auj) * k)) / tout : r1 * k * (i - auj));
    let connu = 0;
    for (let i = auj + 1; i < paye; i++) {
      const out = b.sum(obl[i] || [], (o) => o.montant);
      connu += out;
      a -= out + r0 * k;
      A[i] = b.r2(a);
      c = depart - connu - vie(i);
      Bas[i] = b.r2(c);
    }
    if (paye - 1 <= auj) {
      // la paye est pour demain : ce qui doit encore passer est posé le même jour qu'elle, et sera retiré ce jour-là
      a = F.scen[0].soldePaye + F.tot + M.proj.cachees;
      c = F.scen[1].soldePaye + F.tot + M.proj.cachees;
    }
    // ---- futur : mois par mois, mêmes totaux que la trajectoire
    // le jour de la paye, tant qu'elle n'est pas là, ton solde d'aujourd'hui reste le vrai : je l'attends au plus tôt demain
    const TR = M.traj,
      arrive = Math.max(paye, auj + 1);
    TR.months.forEach((m, k) => {
      const i0 = k ? idx(m + '-01') : arrive,
        i1 = idx(m + '-01') + b.dim(m) - 1,
        jp = k ? Math.max(i0, Math.min(i1, idx(M.payeLe(m)))) : arrive;
      const L = k < M.proj.rows.length ? M.proj.rows[k].obl : b.obligations(M, b.addDays(m + '-01', -1), b.mdate(m, b.dim(m)));
      const cher = m >= TR.hireM ? 1 + TR.infl : 1,
        vA = M.proj.budVar * cher,
        vB = M.proj.reel * cher,
        nj = b.dim(m); // un mois entier fait un mois ; celui de ta paye ne compte que depuis elle
      L.forEach((o) => poser(Math.max(i0, Math.min(i1, idx(o.date))), o));
      poser(jp, {date: date(jp), label: 'Paye', cat: 'Revenus', montant: -TR.S[k], type: 'paye', sure: k < 9});
      for (let i = i0; i <= i1; i++) {
        const out = b.sum(obl[i] || [], (o) => o.montant);
        a -= out + vA / nj;
        c -= out + vB / nj;
        A[i] = b.r2(a);
        Bas[i] = b.r2(c);
      }
      a = TR.A[k];
      c = TR.B[k];
      A[i1] = a;
      Bas[i1] = c;
    });
    // ---- où tu étais (villes lues dans les libellés, gardées 21 jours)
    if (window.MARCHANDS) {
      let v = null,
        dj = -99;
      for (let i = 0; i <= auj; i++) {
        const V = {};
        (ops[i] || []).forEach((o) => {
          const l = window.MARCHANDS.lire(o.libelle);
          if (l.ville && (l.type === 'carte' || l.type === 'retrait')) V[l.ville] = (V[l.ville] || 0) + 1;
        });
        const k = Object.keys(V).sort((x, y) => V[y] - V[x])[0];
        if (k) {
          v = k;
          dj = i;
        }
        ville[i] = i - dj <= 21 ? v : null;
      }
    }
    const T = {M, d0, N, auj, vu, paye, A, Bas, ops, obl, ville, dep, idx, date, ecart, fin: N - 1};
    T.solde = (x) => {
      const i = Math.max(0, Math.min(N - 1, Math.floor(x))),
        j = Math.min(N - 1, i + 1),
        f = Math.max(0, Math.min(1, x - i));
      return A[i] + (A[j] - A[i]) * f;
    };
    T.etat = (i) => etat(T, Math.max(0, Math.min(N - 1, Math.round(i))));
    return T;
  }
  // tous les chiffres d'un jour : passé vérifié, futur en fourchette
  function etat(T, i) {
    const b = B(),
      M = T.M,
      d = T.date(i),
      m = d.slice(0, 7),
      i0 = T.idx(m + '-01'),
      E = {
        i,
        date: d,
        mois: m,
        solde: T.A[i],
        bas: Math.min(T.A[i], T.Bas[i]),
        haut: Math.max(T.A[i], T.Bas[i]),
        futur: i > T.auj,
        aujourdhui: i === T.auj,
        muet: i > T.vu && i <= T.auj, // ta banque n'a rien montré de ce jour-là
        ville: T.ville[i] || null,
        age: b.ageAt(M, m),
        ops: T.ops[i] || [],
        obl: T.obl[i] || []
      };
    if (!E.futur) {
      // même règle que le moteur (M.stat) : un remboursement d'achat diminue la dépense ; projets, dettes et prêts sont comptés à part
      let dep = 0,
        rev = 0,
        nb = 0,
        pj = 0,
        dt = 0,
        pr = 0;
      const cat = {};
      let gros = null;
      for (let k = i0; k <= i; k++)
        (T.ops[k] || []).forEach((o) => {
          if (o.k === 'epargne_in' || o.k === 'epargne_out') return;
          const v = o.montant;
          if (v < 0 && !o.rendu && (!gros || v < gros.montant)) gros = o;
          if (o.k === 'revenu') {
            rev += v;
            return;
          }
          if (o.k === 'pret') {
            pr += v;
            return;
          }
          if (o.k === 'dette') {
            dt -= v;
            return;
          }
          cat[o.cat] = (cat[o.cat] || 0) - v;
          if (o.k === 'projet') pj -= v;
          else {
            dep -= v;
            if (v < 0) nb++;
          }
        });
      E.jour = b.r2(
        b.sum(
          E.ops.filter((o) => o.montant < 0 && o.k !== 'epargne_out'),
          (o) => -o.montant
        )
      );
      E.depMois = b.r2(dep);
      E.projMois = b.r2(pj);
      E.detMois = b.r2(dt);
      E.pretMois = b.r2(pr);
      E.revMois = b.r2(rev);
      E.nbMois = nb;
      E.gros = gros;
      // le plus gros paiement a sa ligne : s'il fait à lui seul le premier poste, c'est le suivant qui apprend quelque chose
      const C = Object.keys(cat).sort((x, y) => cat[y] - cat[x]),
        seul = !!(gros && C[0] === gros.cat && Math.abs(cat[C[0]] + gros.montant) < 0.005),
        c = C[seul ? 1 : 0];
      E.poste = c && cat[c] > 0 ? {cat: c, v: b.r2(cat[c]), apres: seul} : null;
    } else {
      E.salaire = M.salaireMois(m);
      E.dettes = b.r2(
        b.sum(
          b.dues(M, 'dette').filter((x) => x.d > d),
          (x) => x.v
        )
      );
      let j = i;
      const L = [];
      while (j < T.N && L.length < 3 && j < i + 45) {
        (T.obl[j] || []).forEach((o) => {
          if (L.length < 3) L.push(Object.assign({i: j}, o));
        });
        j++;
      }
      E.suite = L;
    }
    return E;
  }
  window.TEMPS = {construire, etat, num, iso};
})();
