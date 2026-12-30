'use strict';
/* La fiche d'une enseigne (ou d'une personne) : tout ce que tes opérations en disent. Total, panier, rythme, prochaine fois probable avec son taux de réussite passé,
   prix qui monte, jours préférés, enseignes du même jour, argent qui l'a payée. Et la liste de toutes tes enseignes, avec recherche et tri.
   Rien n'est supposé : une ligne sans assez de recul ne s'affiche pas. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    C = window.CERVEAU,
    H = window.TEMPS,
    B = () => window.BUDGET;
  const $ = (id) => document.getElementById(id),
    esc = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const teinte = (g) => window.HORIZON.TEINTE[g] || window.HORIZON.TEINTE.Autres,
    an = (iso) => (iso.slice(0, 4) === NEO.M.today.slice(0, 4) ? '' : ' ' + iso.slice(0, 4));
  const quart = (L, p) => {
    const S = L.slice().sort((a, b) => a - b),
      x = (S.length - 1) * p,
      i = Math.floor(x);
    return S[i] + (S[Math.min(S.length - 1, i + 1)] - S[i]) * (x - i);
  };
  const SEM = [1, 2, 3, 4, 5, 6, 0];

  /* ---------- lire une enseigne ---------- */
  // le rythme : écarts entre deux passages, sur les 12 derniers ; et combien de fois la fenêtre annoncée aurait eu raison
  function rythme(J) {
    if (J.length < 6) return null;
    const E = J.slice(1).map((x, k) => x - J[k]),
      fen = (L) => {
        const D = L.slice(-12);
        return [Math.max(1, Math.floor(quart(D, 0.25))), Math.ceil(quart(D, 0.75))];
      };
    let ok = 0,
      n = 0;
    for (let k = 4; k < E.length; k++) {
      const [a, z] = fen(E.slice(0, k));
      if (E[k] >= a && E[k] <= z) ok++;
      n++;
    }
    const [a, z] = fen(E);
    return {med: quart(E.slice(-12), 0.5), a, z, ok, n};
  }
  // un prix qui change par paliers : au moins deux paiements identiques de suite, et peu de montants différents
  function paliers(A) {
    const R = [];
    A.forEach((x) => {
      const v = -x.v,
        d = R[R.length - 1];
      if (d && Math.abs(d.v - v) < 0.005) {
        d.n++;
        d.a = x.date;
      } else R.push({v, n: 1, de: x.date, a: x.date});
    });
    const S = R.filter((x) => x.n >= 2),
      tenu = S.reduce((s, x) => s + x.n, 0);
    if (A.length < 4 || tenu / A.length < 0.7) return null;
    const U = [];
    S.forEach((x) => {
      const d = U[U.length - 1];
      if (d && Math.abs(d.v - x.v) < 0.005) {
        d.n += x.n;
        d.a = x.a;
      } else U.push(x);
    });
    return U;
  }
  function lire(cle) {
    const M = NEO.M,
      X = NEO.base(M),
      g = X.marchands[cle],
      b = B();
    if (!g) return null;
    const L = g.L,
      A = L.filter((x) => x.v < 0),
      pers = L.every((x) => x.type === 'virement'),
      soi = L.some((x) => x.k === 'epargne_in' || x.k === 'epargne_out'),
      R = NEO.bilan(L),
      auj = H.num(M.today);
    const V = A.map((x) => -x.v),
      J = [...new Set(A.map((x) => x.j))],
      cat = Object.keys(g.cats).sort((x, y) => g.cats[y] - g.cats[x])[0],
      O = {
        cle,
        g,
        L,
        A,
        pers,
        soi,
        cat,
        grp: (L.find((x) => x.cat === cat) || L[0]).grp,
        tot: NEO.coute(L, soi || pers),
        rendu: pers || soi ? 0 : R.rembourse,
        recu: b.r2(
          b.sum(
            L.filter((x) => x.v > 0),
            (x) => x.v
          )
        ),
        n: A.length,
        J,
        auj
      };
    O.panier = V.length ? b.median(V) : 0;
    O.mini = V.length ? Math.min(...V) : 0;
    O.maxi = V.length ? Math.max(...(A.some((x) => !x.rendu) ? A.filter((x) => !x.rendu).map((x) => -x.v) : V)) : 0; // un achat rendu n'est pas un record
    O.der = J.length ? J[J.length - 1] : L[L.length - 1].j;
    O.villes = Object.keys(g.villes).sort((x, y) => g.villes[y] - g.villes[x]);
    O.rythme = rythme(J);
    if (O.rythme) O.fini = auj - O.der > 2.5 * O.rythme.z + 14;
    O.paliers = pers ? null : paliers(A);
    const parAn = {};
    A.forEach((x) => (parAn[x.an] = parAn[x.an] || []).push(-x.v));
    O.ans = Object.keys(parAn)
      .sort()
      .filter((y) => parAn[y].length >= 3)
      .map((y) => ({y, v: b.median(parAn[y]), n: parAn[y].length}));
    if (!pers && !soi) {
      const T = Object.values(X.marchands)
        .filter((m) => !m.L.every((x) => x.type === 'virement'))
        .map((m) => ({c: m.cle, v: NEO.bilan(m.L).tout}))
        .sort((x, y) => y.v - x.v);
      O.rang = T.findIndex((x) => x.c === cle) + 1;
      O.sur = T.filter((x) => x.v > 0).length;
      const c = NEO.bilan(X.cats[cat].L).tout;
      O.part = c > 0 ? NEO.bilan(L.filter((x) => x.cat === cat)).tout / c : 0;
    }
    const d12 = H.num(M.today) - 365;
    O.an12 = NEO.coute(
      L.filter((x) => x.j > d12),
      soi || pers
    );
    O.sem = SEM.map((d) => A.filter((x) => x.wd === d).length);
    // les enseignes payées le même jour, assez souvent pour que ce soit une habitude
    if (!pers && J.length >= 4) {
      const S = new Set(J),
        K = {};
      X.L.forEach((x) => {
        if (x.v < 0 && x.cle && x.cle !== cle && (x.type === 'carte' || x.type === 'retrait') && S.has(x.j))
          (K[x.cle] = K[x.cle] || new Set()).add(x.j);
      });
      O.avec = Object.keys(K)
        .map((k) => ({k, n: K[k].size, nom: X.marchands[k].nom}))
        .filter((x) => x.n >= 3 && x.n / J.length >= 0.15)
        .sort((x, y) => y.n - x.n)
        .slice(0, 4);
    } else O.avec = [];
    const G = NEO.livre(),
      S = {};
    A.forEach((x) =>
      (G.parts[x.i] || []).forEach((p) => {
        if (p.c > 0 && p.s !== 'annule') S[p.s] = (S[p.s] || 0) + p.c;
      })
    );
    const t = Object.values(S).reduce((x, y) => x + y, 0);
    O.paye = Object.keys(S)
      .map((s) => ({s, v: S[s] / 100, p: S[s] / t}))
      .sort((x, y) => y.v - x.v);
    return O;
  }

  /* ---------- la fiche ---------- */
  const jourDe = (j) => {
      const d = H.iso(j);
      return B().fj(d) + an(d);
    },
    depuis = (k) =>
      k === 0 ? "aujourd'hui" : k === 1 ? 'hier' : k < 60 ? 'il y a ' + k + ' jours' : 'il y a ' + Math.round(k / 30.4) + ' mois';
  const tousLes = (n) => {
    const k = Math.round(n);
    return k <= 1
      ? 'presque tous les jours'
      : k >= 27 && k <= 33
        ? 'une fois par mois'
        : k >= 330
          ? 'une fois par an'
          : 'tous les ' + k + ' jours';
  };
  function suite(O) {
    // la prochaine fois
    const r = O.rythme;
    if (!r) return '';
    const a = O.der + r.a,
      z = O.der + r.z,
      sc = r.n >= 5 ? ' Sur tes passages passés, cette fenêtre a eu raison ' + r.ok + ' fois sur ' + r.n + '.' : '';
    if (O.fini)
      return (
        '<p class="m-suite">Avant, tu y ' +
        (O.pers ? "envoyais de l'argent" : 'allais') +
        ' ' +
        tousLes(r.med) +
        '. <b>Plus rien depuis ' +
        (O.auj - O.der < 60 ? B().plural(O.auj - O.der, 'jour') : Math.round((O.auj - O.der) / 30.4) + ' mois') +
        '.</b></p>'
      );
    if (r.z > 120) return '';
    const quand =
      z < O.auj
        ? "<b>en retard sur ton habitude</b>, d'habitude tu y retournes au bout de " + r.z + ' jours au plus'
        : a <= O.auj
          ? "<b>d'ici le " + jourDe(z) + '</b>'
          : a === z
            ? '<b>le ' + jourDe(a) + '</b>'
            : '<b>entre le ' + jourDe(a) + ' et le ' + jourDe(z) + '</b>';
    return '<p class="m-suite">Prochaine fois probable : ' + quand + '.' + sc + '</p>';
  }
  function prix(O) {
    // le prix qui bouge
    if (O.paliers && O.paliers.length) {
      const U = O.paliers,
        a = U[0],
        z = U[U.length - 1];
      if (U.length === 1)
        return '<p class="m-suite">Toujours le même prix : <b>' + P(a.v) + '</b> depuis ' + B().fml(a.de.slice(0, 7)) + '.</p>';
      const d = z.v / a.v - 1;
      return (
        '<p class="m-suite">Son prix : ' +
        U.slice(-4)
          .map((x) => '<b>' + P(x.v) + '</b> dès ' + B().fml(x.de.slice(0, 7)))
          .join(', puis ') +
        '. En tout, ' +
        (d >= 0 ? '+' : '−') +
        Math.abs(Math.round(d * 100)) +
        ' %.</p>'
      );
    }
    const A = O.ans;
    if (O.pers || A.length < 2) return '';
    const a = A[0],
      z = A[A.length - 1],
      d = z.v / a.v - 1;
    if (Math.abs(d) < 0.05)
      return '<p class="m-suite">Ton panier n\'a presque pas bougé : ' + P(a.v) + ' en ' + a.y + ', ' + P(z.v) + ' en ' + z.y + '.</p>';
    return (
      '<p class="m-suite">Ton panier habituel : ' +
      A.map((x) => '<b>' + P(x.v) + '</b> en ' + x.y).join(', ') +
      '. Soit ' +
      (d >= 0 ? '+' : '−') +
      Math.abs(Math.round(d * 100)) +
      ' %.</p>'
    );
  }
  function fiche(cle) {
    const O = lire(cle),
      b = B(),
      M = NEO.M;
    if (!O) return;
    const nom = O.g.nom,
      prem = O.L[0].date,
      ms = M.months.filter((m) => m >= prem.slice(0, 7) && m <= M.cur),
      parM = {},
      // ce que chaque mois t'a coûté là : ses remboursements déduits, comme dans le total
      comptees = O.pers || O.soi ? O.A : O.L.filter((x) => /^(depense|rembachat|projet|dette)$/.test(x.k));
    comptees.forEach((x) => {
      parM[x.mois] = (parM[x.mois] || 0) - x.v;
    });
    const etiq = O.soi ? 'Entre tes comptes' : O.pers ? 'Personne' : O.cat,
      lieux = O.villes.slice(0, 2).map(esc).join(', ') + (O.villes.length > 2 ? ' et ' + (O.villes.length - 2) + ' autres' : '');
    let h =
      '<p class="n-gros">' +
      P(O.n ? O.tot : O.recu) +
      (O.n ? '' : '<small> reçus</small>') +
      '</p><p class="n-note">' +
      (O.n
        ? b.plural(O.n, O.pers ? 'envoi' : 'paiement') +
          (O.rendu ? ', ' + P(O.rendu) + ' remboursés, déjà déduits' : '') +
          (O.recu - O.rendu > 0.004 ? ', ' + P(O.recu - O.rendu) + ' reçus' + (O.pers ? ' en retour' : '') : '')
        : b.plural(O.L.length, 'versement')) +
      ', depuis ' +
      b.fml(prem.slice(0, 7)) +
      (lieux ? ' · ' + lieux : '') +
      '</p><p class="n-etiquette" style="--p:' +
      teinte(O.grp) +
      '">' +
      esc(etiq) +
      '</p>';
    const K = [];
    if (O.n > 1)
      K.push([
        O.pers ? "D'habitude" : 'Panier habituel',
        P(O.panier),
        O.maxi > O.panier * 1.05 ? "jusqu'à " + P(O.maxi, {rond: O.maxi >= 100}) : 'à chaque fois'
      ]);
    if (O.n) K.push(['Dernière fois', maj(depuis(O.auj - O.der)), 'le ' + jourDe(O.der)]);
    if (O.rythme) K.push(['Ton rythme', maj(tousLes(O.rythme.med)), 'sur tes derniers passages']);
    if (O.an12 && O.n > 1) K.push(['Sur 12 mois', P(O.an12, {rond: 1}), 'soit ' + P(O.an12 / 12, {rond: 1}) + ' par mois']);
    if (O.rang && O.tot > 0) K.push(['Son rang', O.rang === 1 ? 'La première' : O.rang + 'e', 'sur ' + O.sur + ' enseignes']);
    if (O.part >= 0.01 && O.tot > 0) K.push(['Sa part', Math.round(O.part * 100) + ' %', B().deN(esc(B().min1(O.cat)))]);
    if (O.pers && O.n && O.recu) K.push(['Différence', P(Math.abs(O.recu - O.tot)), O.recu > O.tot ? 'reçus de plus' : 'envoyés de plus']);
    h +=
      '<dl class="n-cles">' +
      K.map(
        (x) =>
          '<div><dt>' +
          x[0] +
          '</dt><dd class="' +
          (/\d.*€/.test(x[1]) || x[1].length < 9 ? '' : 'm-mot') +
          '">' +
          x[1] +
          '<small>' +
          x[2] +
          '</small></dd></div>'
      ).join('') +
      '</dl>' +
      suite(O) +
      prix(O);
    const dm = O.n ? O.A[O.A.length - 1].mois : M.cur;
    if (O.n > 1 && ms.length > 2)
      h +=
        '<h3>Mois par mois</h3>' +
        NEO.graphe({
          t: 'mois',
          L: ms.map((m) => ({
            m,
            v: b.r2(parM[m] || 0),
            on: m === dm,
            enCours: m === M.cur,
            act: () => {
              const p = C.mPer(m),
                L = comptees.filter((x) => x.mois === m);
              if (L.length) NEO.feuilleOps(L, nom + ' ' + p.nom);
            }
          }))
        });
    if (O.n > 4) h += '<h3>Chaque ' + (O.pers ? 'envoi' : 'passage') + '</h3><div class="m-points" id="m-points"></div>';
    if (O.n > 4 && !O.paliers) {
      const mx = Math.max(...O.sem),
        k = O.sem.indexOf(mx);
      h +=
        '<h3>Tes jours</h3><div class="m-sem" role="img" aria-label="' +
        SEM.map((d, j) => F.JOURS[d] + ' ' + O.sem[j]).join(', ') +
        '">' +
        O.sem
          .map(
            (n, j) =>
              '<span class="' +
              (j === k ? 'on' : '') +
              '"><i style="height:' +
              (mx ? Math.max(3, (n / mx) * 100) : 0).toFixed(0) +
              '%"></i><b>' +
              n +
              '</b><small>' +
              F.JOURS[SEM[j]].slice(0, 1).toUpperCase() +
              '</small></span>'
          )
          .join('') +
        '</div>';
    }
    if (O.avec.length)
      h +=
        '<h3>Souvent le même jour</h3><div class="d-suites">' +
        O.avec
          .map(
            (x) =>
              '<button type="button" data-act="march" data-k="' +
              esc(x.k) +
              '">' +
              esc(x.nom) +
              ' <span class="m-n">' +
              x.n +
              ' fois</span></button>'
          )
          .join('') +
        '</div>';
    if (O.paye.length && !O.soi)
      h +=
        "<h3>L'argent qui l'a payé" +
        (O.pers ? '' : 'e') +
        '</h3><div class="m-paye" aria-hidden="true">' +
        O.paye.map((x) => '<i style="flex:' + Math.max(0.01, x.p).toFixed(4) + ';background:' + NEO.SOURCES[x.s][1] + '"></i>').join('') +
        '</div><p class="m-pq">' +
        O.paye
          .slice(0, 5)
          .map(
            (x) =>
              '<span><i style="background:' +
              NEO.SOURCES[x.s][1] +
              '"></i>' +
              esc(NEO.SOURCES[x.s][0]) +
              ' <b>' +
              (x.p < 0.01 ? '< 1' : Math.round(x.p * 100)) +
              ' %</b></span>'
          )
          .join('') +
        '</p>';
    h +=
      '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="m-ciel" data-k="' +
      esc(cle) +
      '">Voir dans les étoiles</button><button type="button" class="d-bt" data-act="m-demander" data-k="' +
      esc(cle) +
      '">Demander</button></div><h3>Les dernières fois</h3><div class="n-liste">' +
      O.L.slice(-6)
        .reverse()
        .map((x) => NEO.ligneOp(x.o, {date: 1}))
        .join('') +
      '</div>' +
      (O.L.length > 6
        ? '<button type="button" class="g-suite" data-act="m-ops" data-k="' + esc(cle) + '">Voir les ' + O.L.length + ' opérations</button>'
        : '');
    NEO.feuille({
      id: 'march-' + cle,
      titre: esc(nom),
      epingle: {k: 'q', q: nom + ' cette année'},
      html: h,
      apres: (z) => {
        const e = z.querySelector('#m-points');
        if (e) points(e, O);
      }
    });
  }
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- chaque passage : un point par paiement ---------- */
  function points(el, O) {
    const b = B(),
      L = O.A,
      W = el.clientWidth || 320,
      HT = 150,
      j0 = L[0].j,
      j1 = Math.max(O.auj, j0 + 1),
      mx = Math.max(...L.map((x) => -x.v)) * 1.08,
      X = (j) => 6 + ((j - j0) / (j1 - j0)) * (W - 12),
      Y = (v) => HT - 6 - (v / mx) * (HT - 16),
      Q = L.map((x) => [X(x.j), Y(-x.v)]);
    let sel = L.length - 1;
    let s =
      '<output class="g-lu"></output><div class="m-plan" tabindex="0" role="slider" aria-label="Chaque paiement" aria-valuemin="0" aria-valuemax="' +
      (L.length - 1) +
      '"><svg width="' +
      W +
      '" height="' +
      (HT + 24) +
      '" aria-hidden="true">';
    for (let y = +L[0].an + 1; y <= +NEO.M.cur.slice(0, 4); y++) {
      const x = X(H.num(y + '-01-01'));
      if (x > 24)
        s +=
          '<path d="M' +
          x.toFixed(1) +
          ' 0V' +
          HT +
          '" stroke="rgba(222,217,244,.2)"/><text x="' +
          (x + 5).toFixed(1) +
          '" y="' +
          (HT + 18) +
          '">' +
          y +
          '</text>';
    }
    s += '<path d="M0 ' + HT + 'H' + W + '" stroke="rgba(222,217,244,.3)"/>';
    if (O.paliers && O.paliers.length) {
      let d = '';
      L.forEach((x, k) => {
        d += (k ? 'H' : 'M') + Q[k][0].toFixed(1) + (k ? 'V' : ' ') + Q[k][1].toFixed(1);
      });
      s += '<path d="' + d + '" fill="none" stroke="#9085bf" stroke-width="2"/>';
    } else
      s +=
        '<path d="M0 ' + Y(O.panier).toFixed(1) + 'H' + W + '" stroke="#ffd98a" stroke-width="1.5" stroke-dasharray="4 4" opacity=".8"/>';
    s +=
      L.map((x, k) => '<circle cx="' + Q[k][0].toFixed(1) + '" cy="' + Q[k][1].toFixed(1) + '" r="4.2"/>').join('') +
      '<circle class="m-sel" r="8"/></svg></div>';
    el.innerHTML = s;
    const pl = el.querySelector('.m-plan'),
      C1 = [...el.querySelectorAll('circle:not(.m-sel)')],
      S = el.querySelector('.m-sel'),
      lu = el.querySelector('.g-lu');
    const voir = (k) => {
      sel = bor(k, 0, L.length - 1);
      const x = L[sel];
      C1.forEach((c, j) => c.classList.toggle('on', j === sel));
      S.setAttribute('cx', Q[sel][0]);
      S.setAttribute('cy', Q[sel][1]);
      lu.innerHTML = '<b>' + P(-x.v) + '</b> <span>' + esc(b.fj(x.date) + an(x.date)) + (x.ville ? ', ' + esc(x.ville) : '') + '</span>';
      pl.setAttribute('aria-valuenow', sel);
      pl.setAttribute('aria-valuetext', lu.textContent);
    };
    const pres = (ev) => {
      const r = pl.getBoundingClientRect(),
        x = ev.clientX - r.left,
        y = ev.clientY - r.top;
      let k = 0,
        d = 1e9;
      Q.forEach((q, j) => {
        const e = (q[0] - x) * (q[0] - x) + (q[1] - y) * (q[1] - y) * 0.35;
        if (e < d) {
          d = e;
          k = j;
        }
      });
      return k;
    };
    let bas = null;
    pl.addEventListener('pointerdown', (ev) => {
      bas = [ev.clientX, ev.clientY, sel];
      voir(pres(ev));
    });
    pl.addEventListener('pointermove', (ev) => {
      if (bas || ev.pointerType === 'mouse') voir(pres(ev));
    });
    addEventListener('pointerup', () => {
      bas = null;
    });
    pl.addEventListener('dblclick', () => NEO.ficheOperation(L[sel].o));
    pl.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        voir(sel + d);
      }
      if (ev.key === 'Enter') NEO.ficheOperation(L[sel].o);
    });
    lu.addEventListener('click', () => NEO.ficheOperation(L[sel].o));
    voir(sel);
  }

  /* ---------- toutes tes enseignes ---------- */
  const TRI = {
    total: ['Total', (x, y) => y.v - x.v],
    fois: ['Fois', (x, y) => y.n - x.n || y.v - x.v],
    recent: ['Récentes', (x, y) => y.der - x.der || y.v - x.v]
  };
  let tri = 'total',
    q = '',
    nb = 8,
    zone = null;
  function liste() {
    const X = NEO.base(NEO.M),
      G = {};
    F.liste('march').forEach((x) => {
      if (x.cle && (F.recu() ? x.v > 0 : x.v < 0 || x.k === 'rembachat')) (G[x.cle] = G[x.cle] || []).push(x);
    });
    const m = NEO.plat(q).split(' ').filter(Boolean);
    return Object.keys(G)
      .map((k) => ({k, g: X.marchands[k], L: G[k], v: F.val1(G[k]), n: F.nb1(G[k]), der: G[k][G[k].length - 1].j}))
      .filter(
        (x) =>
          x.n &&
          (!m.length ||
            m.every(
              (w) =>
                (' ' + NEO.plat(x.g.nom)).includes(' ' + w) ||
                (w.length > 3 &&
                  NEO.plat(x.g.nom)
                    .split(' ')
                    .some((y) => NEO.proche(y, w)))
            ))
      )
      .sort(TRI[tri][1]);
  }
  function trait(L) {
    // douze derniers mois en petit
    const M = NEO.M;
    let m = M.cur;
    const T = [];
    for (let i = 0; i < 12; i++) {
      T.unshift(m);
      m = B().prevM(m);
    }
    const V = T.map((k) =>
        Math.max(
          0,
          L.reduce((s, x) => (x.mois === k ? s + Math.abs(x.v) : s), 0)
        )
      ),
      mx = Math.max(...V);
    if (!mx) return '<svg class="m-tr" width="48" height="22" aria-hidden="true"></svg>';
    return (
      '<svg class="m-tr" width="48" height="22" aria-hidden="true">' +
      V.map(
        (v, k) =>
          '<rect x="' +
          k * 4 +
          '" y="' +
          (22 - Math.max(1.5, (v / mx) * 21)).toFixed(1) +
          '" width="3" height="' +
          Math.max(1.5, (v / mx) * 21).toFixed(1) +
          '" rx="1"' +
          (v ? '' : ' opacity=".3"') +
          '/>'
      ).join('') +
      '</svg>'
    );
  }
  const sigle = (n) => {
    const w = n
      .replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ')
      .split(' ')
      .filter(Boolean);
    return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)).toUpperCase();
  };
  function dessiner() {
    if (!zone || !zone.isConnected) return;
    const L = liste(),
      b = B(),
      auj = H.num(NEO.M.today);
    $('m-nb').textContent =
      (q
        ? L.length
          ? b.plural(L.length, 'trouvée')
          : "Aucune enseigne ne s'appelle comme ça"
        : F.recu()
          ? L.length + (L.length > 1 ? " enseignes ou personnes t'ont versé de l'argent" : " enseigne ou personne t'a versé de l'argent")
          : b.plural(L.length, 'enseigne')) +
      (F.actif() && (q || !F.recu()) ? ' dans ta sélection' : '') +
      '.';
    $('m-liste').innerHTML = L.slice(0, nb)
      .map(
        (x) =>
          '<button type="button" class="m-l' +
          (F.choisi('march', x.k) ? ' on' : '') +
          '" data-act="march" data-k="' +
          esc(x.k) +
          '"><span class="m-sg" style="--p:' +
          teinte(x.L[0].grp) +
          '" aria-hidden="true">' +
          esc(sigle(x.g.nom)) +
          '</span><span class="m-no"><b>' +
          esc(x.g.nom) +
          '</b><small>' +
          b.plural(x.n, 'fois', 'fois') +
          ', ' +
          depuis(auj - x.der) +
          '</small></span>' +
          trait(x.L) +
          '<span class="m-v">' +
          P(x.v, {rond: Math.abs(x.v) >= 100}) +
          '</span></button>'
      )
      .join('');
    const s = $('m-plus');
    s.hidden = L.length <= nb;
    s.textContent = 'Voir ' + Math.min(30, L.length - nb) + ' de plus';
    document.querySelectorAll('#m-tri button').forEach((x) => {
      const on = x.dataset.t === tri;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }
  NEO.module('explorer', {
    id: 'enseignes',
    ordre: 40,
    haut: 700,
    cadran: {
      nom: 'Tes enseignes',
      signe:
        '<path d="M4.500 10V19.500h15V10M3.500 10L5.500 4.500h13l2 5.500M3.500 10a2.800 2.800 0 005.600 0 2.900 2.900 0 005.800 0 2.800 2.800 0 005.600 0M10 19.500v-5h4v5"/>',
      lire() {
        const n = liste().length;
        return [n.toLocaleString('fr-FR'), n > 1 ? 'magasins et services payés' : 'magasin payé'];
      }
    },
    rendre: (el) => {
      if (!el._pret) {
        el._pret = true;
        el.innerHTML = NEO.bloc(
          'Tes enseignes',
          '<span id="m-nb"></span>',
          '<label class="m-ch">' +
            NEO.svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.500 4.500"/>', 20) +
            '<input type="search" id="m-q" placeholder="Chercher une enseigne" aria-label="Chercher une enseigne" autocomplete="off" enterkeyhint="search"></label><div class="f-seg" id="m-tri" role="group" aria-label="Trier">' +
            Object.keys(TRI)
              .map((k) => '<button type="button" data-act="m-tri" data-t="' + k + '">' + TRI[k][0] + '</button>')
              .join('') +
            '</div><div id="m-liste"></div><button type="button" class="g-suite" id="m-plus" data-act="m-plus"></button>'
        );
        zone = el;
        let t = 0;
        $('m-q').addEventListener('input', (ev) => {
          clearTimeout(t);
          t = setTimeout(() => {
            q = ev.target.value;
            nb = 8;
            dessiner();
          }, 90);
        });
      }
      dessiner();
    }
  });
  F.sur(() => {
    const z = $('b-enseignes');
    if (!z || !z._pret) return;
    if (z._vu !== false && NEO.espace === 'explorer') dessiner();
    else z._sale = true;
  });
  const cadre = (k) => ({ents: [{t: 'march', v: [k], g: NEO.base(NEO.M).marchands[k]}], per: [], mots: []});
  Object.assign(NEO.ACTES, {
    march: (b) => fiche(b.dataset.k),
    'm-tri': (b) => {
      tri = b.dataset.t;
      nb = 8;
      dessiner();
    },
    'm-plus': () => {
      nb += 30;
      dessiner();
    },
    'm-ciel': (b) => F.auCiel(cadre(b.dataset.k)),
    'm-ops': (b) => {
      const g = NEO.base(NEO.M).marchands[b.dataset.k];
      NEO.feuilleOps(g.L, g.nom);
    },
    'm-demander': (b) => {
      const c = cadre(b.dataset.k);
      NEO.fermer(() =>
        NEO.demander(
          null,
          Object.assign(
            {q: null, min: null, max: null, prix: null, wd: null, par: null, type: null, enLigne: false, n: null, sens: null, m: 'depense'},
            c,
            {per: [C.toutPer()]}
          )
        )
      );
    }
  });
  Object.assign(NEO, {ficheMarchand: fiche, lireMarchand: lire});
})();
