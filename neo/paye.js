'use strict';
/* L'effet paye : ce que tu dépenses selon le nombre de jours écoulés depuis la dernière arrivée d'argent.
   Chaque journée de ton historique est comptée une seule fois, rangée à son rang (le jour même, le lendemain…), jours sans achat compris.
   En dessous : ta paye elle-même, qui fond jour après jour, une courbe par salaire. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    num = (d) => window.TEMPS.num(d),
    iso = (j) => window.TEMPS.iso(j),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const ARRIVEE = 100,
    GROS = 300,
    FIN = 21,
    CHOC = 4,
    REGULIER = new Set(['Charges fixes']),
    HORS = new Set(['Logement et énergie', 'Téléphone et internet']);
  let el = null,
    D = null,
    k0 = null,
    cle = '';

  /* ---------- le calcul ---------- */
  const estSalaire = (x) => x.k === 'revenu' && /^(Revenus|Salaire)$/.test(x.cat);
  function calculer() {
    const M = NEO.M,
      X = NEO.base(M),
      b = B(),
      auj = num(M.connuLe),
      c = F.etat(),
      filtre = F.actif() && !c.sens;
    // les arrivées d'argent, une par jour ; les dépenses qui dépendent de toi (sans tes charges fixes ni les très gros achats), ou ta sélection
    const A = [];
    X.L.forEach((x) => {
      if (x.k !== 'revenu' || x.v < ARRIVEE) return;
      const d = A[A.length - 1];
      if (d && d.j === x.j) {
        d.v += x.v;
        d.L.push(x);
      } else A.push({j: x.j, v: x.v, L: [x]});
    });
    if (A.length < 8) return null;
    const libre = (x) => x.v < 0 && x.k === 'depense' && (filtre || (!REGULIER.has(x.grp) && !HORS.has(x.cat) && -x.v < GROS)),
      L = (filtre ? F.liste() : X.L).filter(libre),
      par = new Map();
    L.forEach((x) => {
      const t = par.get(x.j) || [];
      t.push(x);
      par.set(x.j, t);
    });
    const R = [];
    for (let k = 0; k <= FIN + 1; k++) R.push({k, v: 0, n: 0, L: []});
    let i = 0;
    for (let j = A[0].j; j <= auj; j++) {
      while (i + 1 < A.length && A[i + 1].j <= j) i++;
      const r = R[Math.min(j - A[i].j, FIN + 1)];
      r.n++;
      (par.get(j) || []).forEach((x) => {
        r.v -= x.v;
        r.L.push(x);
      });
    }
    R.forEach((r) => {
      r.m = r.n ? r.v / r.n : 0;
    });
    const som = (a, z, f) => R.slice(a, z).reduce((s, r) => s + f(r), 0),
      debut =
        som(0, CHOC, (r) => r.v) /
        Math.max(
          1,
          som(0, CHOC, (r) => r.n)
        ),
      reste =
        som(CHOC, FIN + 2, (r) => r.v) /
        Math.max(
          1,
          som(CHOC, FIN + 2, (r) => r.n)
        ),
      moy = som(0, FIN + 2, (r) => r.v) / som(0, FIN + 2, (r) => r.n);
    // ce que tu achètes plus que d'habitude pendant ces premiers jours, par poste
    const nd = som(0, CHOC, (r) => r.n),
      nr = som(CHOC, FIN + 2, (r) => r.n),
      G = {};
    R.forEach((r) =>
      r.L.forEach((x) => {
        const g = (G[x.cat] = G[x.cat] || {cat: x.cat, d: 0, r: 0, n: 0});
        if (r.k < CHOC) {
          g.d -= x.v;
          g.n++;
        } else g.r -= x.v;
      })
    );
    const postes = Object.values(G)
      .map((g) => ({cat: g.cat, d: g.d / nd, r: g.r / nr, n: g.n, plus: (g.d / nd - g.r / nr) * CHOC}))
      .filter((g) => g.n >= 5 && g.plus > 0.3)
      .sort((p, q) => q.plus - p.plus)
      .slice(0, 5);
    const der = A[A.length - 1],
      rang = auj - der.j;
    // les salaires du contrat en cours : ce qu'il en reste, jour après jour, toutes dépenses comprises
    const ct = (M.profil && M.profil.contrat) || {},
      SA = A.filter((a) => a.L.some(estSalaire) && (!ct.debut || iso(a.j) >= ct.debut))
        .slice(-4)
        .map((a, q, T) => {
          const v = b.sum(a.L.filter(estSalaire), (x) => x.v),
            z = T[q + 1] ? T[q + 1].j - 1 : auj,
            C = [1];
          let s = 0,
            demi = null;
          for (let j = a.j; j <= Math.min(z, a.j + 40); j++) {
            X.L.forEach((x) => {
              if (x.j === j && x.v < 0 && (x.k === 'depense' || x.k === 'dette' || x.k === 'projet')) s -= x.v;
            });
            C.push(1 - s / v);
            if (demi == null && s >= v / 2) demi = j - a.j;
          }
          return {j: a.j, date: iso(a.j), v, C, demi, enCours: !T[q + 1], sorti: s};
        });
    return {A, R, debut, reste, moy, extra: (debut - reste) * CHOC, postes, rang, der, SA, filtre, n: L.length};
  }

  /* ---------- l'écran ---------- */
  const jourK = (k) =>
    k === 0 ? "Le jour où l'argent arrive" : k === 1 ? 'Le lendemain' : k > FIN ? 'Plus de ' + FIN + ' jours après' : k + ' jours après';
  function lu(k) {
    const r = D.R[k];
    return '<b>' + P(r.m) + '</b> <span>' + jourK(k).toLowerCase() + ', en moyenne sur ' + B().plural(r.n, 'journée') + '</span>';
  }
  function barres() {
    const mx = Math.max(...D.R.map((r) => r.m), 0.01),
      n = D.R.length,
      on = k0 == null ? 0 : k0;
    return (
      '<output class="g-lu y-lu" id="y-lu">' +
      lu(on) +
      '</output><div class="y-plan" id="y-plan" tabindex="0" role="slider" aria-label="Dépense moyenne selon les jours écoulés depuis une arrivée d\'argent" aria-valuemin="0" aria-valuemax="' +
      (n - 1) +
      '" aria-valuenow="' +
      on +
      '">' +
      (D.reste > 0 ? '<i class="y-ref" style="bottom:' + ((D.reste / mx) * 100).toFixed(1) + '%"></i>' : '') +
      D.R.map(
        (r) =>
          '<span class="y-b' +
          (r.k < CHOC && D.debut > D.reste * 1.1 ? ' choc' : '') +
          (r.k === on ? ' on' : '') +
          (Math.min(D.rang, FIN + 1) === r.k ? ' auj' : '') +
          '" style="--k:' +
          r.k +
          '"><i style="height:' +
          Math.max(0.8, (r.m / mx) * 100).toFixed(1) +
          '%"></i></span>'
      ).join('') +
      '</div><div class="y-axe" aria-hidden="true">' +
      [0, 7, 14, 21]
        .map((k) => '<span style="left:' + (((k + 0.5) / n) * 100).toFixed(2) + '%">' + (k ? '+' + k + ' j' : 'arrivée') + '</span>')
        .join('') +
      '</div>'
    );
  }
  function phrase() {
    const x = D.reste > 0.01 ? D.debut / D.reste : 0,
      de = D.filtre ? ' pour ta sélection' : '';
    if (D.n < 12) return "Trop peu d'opérations" + de + ' pour voir un effet.';
    if (x < 1.12)
      return (
        "Pas d'effet visible" +
        de +
        ' : ' +
        P(D.debut) +
        " par jour juste après une arrivée d'argent, " +
        P(D.reste) +
        ' le reste du temps.'
      );
    return (
      'Pendant les ' +
      ['', 'un', 'deux', 'trois', 'quatre'][CHOC] +
      ' premiers jours, tu dépenses <b>' +
      P(D.debut) +
      ' par jour</b>' +
      de +
      '. Ensuite, ' +
      P(D.reste) +
      '. Chaque arrivée d\'argent te coûte donc environ <b class="d-plus">' +
      P(D.extra, {rond: D.extra > 20}) +
      '</b> de plus que quatre jours ordinaires.'
    );
  }
  function fonte() {
    // les courbes de ta paye, la dernière en clair
    if (!D.SA.length) return '';
    const b = B(),
      N = 34,
      W = 600,
      H = 170,
      mn = Math.min(0, ...D.SA.map((s) => Math.min(...s.C))),
      bas = Math.max(-0.6, mn),
      X = (k) => ((k / N) * W).toFixed(1),
      Y = (v) => (((1 - bor(v, bas, 1)) / (1 - bas)) * H).toFixed(1),
      der = D.SA[D.SA.length - 1];
    const tr = (s) => {
        let d = '';
        for (let k = 0; k < Math.min(s.C.length, N + 1); k++) {
          const v = s.C[k],
            u = s.C[k - 1];
          if (v < bas) return d + 'L' + X(k - 1 + (u - bas) / (u - v)) + ' ' + Y(bas);
          d += (k ? 'L' : 'M') + X(k) + ' ' + Y(v);
        }
        return d;
      },
      jd = der.C.length - 2,
      part = 1 - der.C[der.C.length - 1];
    return (
      '<h3>Ta paye qui fond</h3><p>' +
      (der.enCours
        ? 'Celle du ' +
          b.fj(der.date) +
          ' : ' +
          (part >= 1
            ? 'tout est parti, et ' + P(der.sorti - der.v, {rond: 1}) + " de plus venus d'ailleurs"
            : part < 0.005
              ? "rien n'est encore parti"
              : '<b>' + Math.round(part * 100) + ' %</b> partis') +
          (part < 0.005 ? '' : jd > 0 ? ' en ' + b.plural(jd, 'jour') : ' le jour même') +
          '. '
        : '') +
      (der.demi != null ? 'La moitié était partie ' + (der.demi === 0 ? 'le jour même' : 'en ' + b.plural(der.demi, 'jour')) + '.' : '') +
      '</p>' +
      '<div class="y-fonte"><svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true"><path class="y-zero" d="M0 ' +
      Y(0) +
      'H' +
      W +
      '"/><path class="y-droite" d="M0 ' +
      Y(1) +
      'L' +
      X(30) +
      ' ' +
      Y(0) +
      '"/>' +
      D.SA.map((s) => '<path class="y-c' + (s === der ? ' on' : '') + '" d="' + tr(s) + '"/>').join('') +
      '</svg><span class="y-t" style="top:' +
      ((Y(0) / H) * 100).toFixed(1) +
      '%">tout est parti</span></div><div class="y-axe y-axf" aria-hidden="true">' +
      [0, 10, 20, 30]
        .map((k) => '<span style="left:' + ((k / N) * 100).toFixed(2) + '%">' + (k ? '+' + k + ' j' : 'paye') + '</span>')
        .join('') +
      '</div>' +
      D.SA.slice()
        .reverse()
        .map((s) =>
          NEO.ligne('Paye du ' + b.fj(s.date), P(s.v), {
            puce: s === der ? '#ffd36a' : '#877fa6',
            sous:
              s.demi == null
                ? "La moitié n'est pas encore partie"
                : 'La moitié partie ' + (s.demi === 0 ? 'le jour même' : 'en ' + b.plural(s.demi, 'jour')),
            dsous: ((x) => (x ? x + ' % partis' : 'encore entière'))(Math.round((1 - s.C[s.C.length - 1]) * 100)),
            act: 'y-paye',
            data: ' data-j="' + s.j + '"'
          })
        )
        .join('') +
      "<p class=\"n-note\">Toutes tes sorties comptent, abonnements compris. En pointillé : une paye qui durerait pile 30 jours. Au-delà de 100 %, c'est de l'argent venu d'ailleurs.</p>"
    );
  }
  function conseil() {
    // la prochaine paye, et ce que quatre jours ordinaires te laisseraient
    const M = NEO.M,
      b = B();
    if (D.filtre || D.extra < 20 || !M.payDate || M.payDate <= M.today || M.aveugle) return '';
    return (
      '<div class="o-avis"><p>Prochaine paye vers le <b>' +
      b.fj(M.payDate) +
      '</b>. Si tu passes ces quatre jours à ton rythme ordinaire, tu gardes environ <b>' +
      P(D.extra, {rond: 1}) +
      '</b>.</p></div>'
    );
  }
  // un prêt n'est pas une paye : le dire, sinon la « dernière arrivée d'argent » semble fausse
  function pretsDepuis() {
    const b = B(),
      L = NEO.base(NEO.M).L.filter((x) => x.k === 'pret' && x.v >= ARRIVEE && x.j > D.der.j);
    return L.length
      ? ' ' +
          b.etListe(L.map((x) => 'Les ' + P(x.v, {rond: 1}) + ' du ' + b.fj(x.date))) +
          (L.length > 1 || L[0].v >= 2 ? ' sont un prêt' : ' est un prêt') +
          ' : pas comptés comme une paye.'
      : '';
  }
  function dessiner() {
    if (!el) return;
    D = calculer();
    if (!D) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    if (k0 == null) k0 = 0;
    const b = B(),
      r = Math.min(D.rang, FIN + 1),
      mx = Math.max(0.01, ...D.postes.map((g) => g.plus));
    $('y-corps').innerHTML =
      '<p class="d-dit">' +
      phrase() +
      '</p>' +
      barres() +
      '<p class="y-ou">' +
      (NEO.M.vieux ? 'Le ' + b.fj(NEO.M.vuLe) + ', tu étais ' : "Aujourd'hui, tu es ") +
      (D.rang === 0 ? 'le jour même' : 'à ' + b.plural(D.rang, 'jour')) +
      (D.rang === 0 ? " d'une arrivée d'argent" : " de la dernière arrivée d'argent") +
      ' (' +
      P(D.der.v, {rond: 1}) +
      ' le ' +
      b.fj(iso(D.der.j)) +
      ')' +
      (D.R[r].n > 3 && D.R[r].m > 0 ? ". À ce stade, tu dépenses d'habitude " + P(D.R[r].m) + ' par jour' : '') +
      '.' +
      pretsDepuis() +
      '</p>' +
      (D.postes.length > 1 && !D.filtre
        ? '<h3>Ce que tu achètes en plus ces jours-là</h3><p class="n-note">En moyenne, pour chaque arrivée d\'argent.</p>' +
          D.postes
            .map(
              (g) =>
                '<button type="button" class="d-l y-p" data-act="y-poste" data-k="' +
                e(g.cat) +
                '"><span class="d-n"><b>' +
                e(F.nomCourt(g.cat)) +
                '</b><small>' +
                (g.r > 0.005 && g.d / g.r < 20 ? b.dec(g.d / g.r) + " fois plus qu'un jour ordinaire" : 'presque jamais les autres jours') +
                '</small></span><strong>+' +
                P(g.plus) +
                '</strong><span class="d-b"><i class="plus" style="left:0;width:' +
                ((g.plus / mx) * 100).toFixed(1) +
                '%"></i></span></button>'
            )
            .join('')
        : '') +
      conseil() +
      fonte() +
      '<p class="n-note">Compté sur ' +
      b.plural(D.A.length, 'arrivée') +
      " d'au moins " +
      ARRIVEE +
      ' €' +
      (D.filtre
        ? ', pour les opérations de ta sélection'
        : ', sans tes charges fixes, ton énergie ni les achats de plus de ' + GROS + ' €') +
      ". Attention à la cause : l'argent arrive parfois parce qu'un achat est déjà prévu.</p>";
    gestes($('y-plan'));
  }
  function lire(k) {
    k = bor(k, 0, D.R.length - 1);
    if (k === k0) return;
    k0 = k;
    $('y-lu').innerHTML = lu(k);
    const p = $('y-plan');
    p.setAttribute('aria-valuenow', String(k));
    p.setAttribute('aria-valuetext', $('y-lu').textContent);
    p.querySelectorAll('.y-b').forEach((s, i) => s.classList.toggle('on', i === k));
  }
  function gestes(z) {
    const k = (ev) => {
      const r = z.getBoundingClientRect();
      return Math.floor(bor((ev.clientX - r.left) / r.width, 0, 0.9999) * D.R.length);
    };
    let x0 = null,
      bouge = false;
    z.addEventListener('pointerdown', (ev) => {
      x0 = ev.clientX;
      bouge = false;
      if (ev.pointerType !== 'mouse') lire(k(ev));
    });
    z.addEventListener(
      'pointermove',
      (ev) => {
        if (x0 != null && Math.abs(ev.clientX - x0) > 6) bouge = true;
        if (x0 != null || ev.pointerType === 'mouse') lire(k(ev));
      },
      {passive: true}
    );
    z.addEventListener('pointerup', (ev) => {
      const t = x0 != null && !bouge;
      x0 = null;
      if (t) ouvrir(k(ev));
    });
    z.addEventListener('pointercancel', () => {
      x0 = null;
    });
    z.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
      if (d) {
        ev.preventDefault();
        ev.stopPropagation();
        lire(k0 + d);
      } else if (ev.key === 'Enter') ouvrir(k0);
    });
  }
  const ouvrir = (k) => {
    const r = D.R[k];
    if (r && r.L.length) NEO.feuilleOps(r.L, jourK(k));
  };
  function rendre(n) {
    if (!el || !el.isConnected || el !== n) {
      el = n;
      el.innerHTML =
        '<div class="n-carte y-carte"><header><h2>L\'effet paye</h2><p class="n-note">Ce que tu dépenses selon les jours écoulés depuis la dernière arrivée d\'argent.</p></header><div id="y-corps"></div></div>';
    }
    dessiner();
  }
  Object.assign(NEO.ACTES, {
    'y-poste': (b) => {
      const k = b.dataset.k,
        L = D.R.slice(0, CHOC).reduce((T, r) => T.concat(r.L.filter((x) => x.cat === k)), []);
      NEO.feuilleOps(L, F.nomCourt(k) + ', dans les ' + CHOC + ' premiers jours');
    },
    'y-paye': (b) => {
      const s = D.SA.find((x) => x.j === +b.dataset.j),
        z = s.j + s.C.length - 2;
      NEO.feuilleOps(
        NEO.base(NEO.M).L.filter((x) => x.j >= s.j && x.j <= z && x.v < 0 && (x.k === 'depense' || x.k === 'dette' || x.k === 'projet')),
        'Ce que la paye du ' + B().fj(s.date) + ' a payé'
      );
    }
  });
  NEO.module('explorer', {
    id: 'paye',
    ordre: 34,
    rendre,
    cadran: {
      nom: "L'effet paye",
      signe: '<path d="M4 19V5M4 19h16M7 8c3 7 6 8.500 13 8.500"/>',
      lire() {
        const R = calculer();
        return R && R.n >= 12
          ? [(R.extra <= -0.5 ? '−' : R.extra >= 0.5 ? '+' : '') + P(Math.abs(R.extra), {rond: 1}), "dépensés à chaque arrivée d'argent"]
          : null;
      }
    }
  });
  F.sur(() => {
    const c = JSON.stringify([
      F.etat().ents.map((x) => [x.t, x.v]),
      F.etat().mots,
      F.etat().wd,
      F.etat().min,
      F.etat().max,
      F.etat().per.map((p) => p.a + p.b),
      F.etat().sens,
      F.etat().type
    ]);
    if (c === cle) return;
    cle = c;
    if (el && el.isConnected && el._vu) dessiner();
    else if (el) el._sale = true;
  });
  NEO.paye = {
    calculer,
    get D() {
      return D;
    },
    lire
  };
})();
