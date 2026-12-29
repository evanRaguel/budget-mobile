'use strict';
/* Les graphiques qui se touchent. Un graphique décrit ce qu'il montre {t, L, …} ; chaque marque porte la suite à ouvrir.
   mois, jours : barres sur une base commune ; rang : barres couchées ; ecarts : plus ou moins qu'avant ; ligne : ton compte jour par jour ;
   deux : ton compte mois par mois, avec et sans un changement ; fantome : ta dépense cumulée face à celle d'un passé sans changement.
   Glisser le doigt lit la valeur, toucher ouvre, les flèches du clavier marchent. Les montants se floutent en mode discret. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  let no = 0;
  const VUS = new Map(); // les graphiques à l'écran : id → description
  const dire = (G, x) => (x.dit && G.t !== 'rang' ? e(x.dit) : G.nb ? x.v + ' fois' : G.jours ? B().plural(x.v, 'jour') : P(x.v)); // la valeur, dans son unité
  const nomMois = (m) => B().fml(m),
    nomJour = (d) => B().fjj(d);
  const lu = (G, x) =>
    '<b>' +
    dire(G, x) +
    '</b> <span>' +
    e(x.m ? nomMois(x.m) : nomJour(x.d)) +
    (x.nb > 1 && !G.nb ? ', ' + x.nb + ' fois' : '') +
    (x.enCours ? ", pour l'instant" : '') +
    '</span>' +
    (G.deux
      ? '<span class="g-lr">' +
        NEO.jalons
          .surMois(x.m)
          .map((r) => e(r.t))
          .join(', ') +
        '</span>'
      : '');

  // tes repères de vie, posés à leur date sur les courbes : un trait fin et un fanion, le nom se lit en glissant
  const fan = (f, x) => '<em class="g-jal" style="left:' + (f * 100).toFixed(2) + '%" title="' + e(x.t) + '"></em>';
  function reperesMois(L) {
    if (!NEO.jalons) return '';
    const n = L.length;
    return L.map((x, k) =>
      NEO.jalons
        .surMois(x.m)
        .map((r) => fan((k + (+r.d.slice(8) - 0.5) / B().dim(x.m)) / n, r))
        .join('')
    ).join('');
  }
  NEO.reperesMois = reperesMois;
  /* ---------- barres : des mois ou des jours ---------- */
  function barres(G, id) {
    const L = G.L,
      b = B(),
      rp = G.ref || {v: 0},
      mn = G.signe ? Math.min(0, ...L.map((x) => x.v)) : 0, // des fins de mois sous zéro : les barres pendent sous la ligne
      mx = Math.max(...L.map((x) => x.v), rp.nom === 'enveloppe' ? rp.v : 0, G.signe ? 0 : -Infinity) || (mn ? 0 : 1),
      et = mx - mn,
      n = L.length,
      on =
        Math.max(
          0,
          L.findIndex((x) => x.on)
        ) || (L.some((x) => x.on) ? 0 : n - 1),
      mois = !!L[0].m, // la ligne de repère vient du cerveau : le même « habituel » que dans la phrase
      // son nom se pose du côté où il ne cache aucune barre
      cache = (a, z) => L.some((x, k) => x.v > rp.v && (k + 0.6) / n > a && (k + 0.4) / n < z),
      droite = rp.v > 0 && cache(0, 0.36) && !cache(0.64, 1);
    let axe = '';
    if (mois)
      L.forEach((x, k) => {
        const j = +x.m.slice(5),
          an = j === 1 || k === 0;
        if (n <= 13)
          axe +=
            '<span style="left:' +
            (((k + 0.5) / n) * 100).toFixed(2) +
            '%"' +
            (j === 1 ? ' class="an"' : '') +
            '>' +
            (j === 1 ? "'" + x.m.slice(2, 4) : b.MOIS[j - 1].slice(0, 1).toUpperCase()) +
            '</span>';
        else if (an && (k === 0 ? n - 1 > 0 && j < 9 : true))
          axe += '<span class="an" style="left:' + (((k + 0.5) / n) * 100).toFixed(2) + '%">' + x.m.slice(0, 4) + '</span>';
      });
    else
      L.forEach((x, k) => {
        const j = +x.d.slice(8);
        if (n <= 10 ? true : j === 1 || ((j - 1) % (n > 35 ? 14 : 7) === 0 && j < 29))
          axe +=
            '<span style="left:' +
            (((k + 0.5) / n) * 100).toFixed(2) +
            '%"' +
            (j === 1 ? ' class="an"' : '') +
            '>' +
            (j === 1 ? b.MOIS[+x.d.slice(5, 7) - 1] : n <= 7 ? b.JOURS[b.wd(x.d)] : j) +
            '</span>';
      });
    G.deux = mois && n > 1 && !!NEO.jalons && L.some((x) => NEO.jalons.surMois(x.m).length); // un repère se lit sur sa propre ligne, dont la place est gardée
    return (
      '<div class="g-bloc g-bar' +
      (G.signe ? ' signe' : '') +
      '" data-g="' +
      id +
      '"><output class="g-lu' +
      (G.deux ? ' deux' : '') +
      '">' +
      lu(G, L[on]) +
      '</output><div class="g-plan" style="--n:' +
      n +
      '" role="group" aria-label="' +
      (mois ? 'Mois par mois' : 'Jour par jour') +
      '">' +
      (mois && n > 1 ? reperesMois(L) : '') +
      (mn ? '<i class="g-base" style="bottom:' + ((-mn / et) * 100).toFixed(2) + '%"></i>' : '') +
      (rp.v > 0 && rp.v < mx * 1.02
        ? '<i class="g-med' +
          (droite ? ' droite' : '') +
          '" style="bottom:' +
          (((rp.v - mn) / et) * 100).toFixed(2) +
          '%"><span>' +
          rp.nom +
          ' ' +
          (G.nb ? b.dec(rp.v) + ' fois' : P(rp.v, {rond: 1})) +
          '</span></i>'
        : '') +
      L.map(
        (x, k) =>
          '<button type="button" style="--k:' +
          k +
          '" tabindex="' +
          (k === on ? 0 : -1) +
          '" data-k="' +
          k +
          '" class="g-b' +
          (x.on ? ' on' : '') +
          (x.enCours ? ' cours' : '') +
          (x.v > 0 ? '' : mn && x.v < 0 ? ' neg' : ' nul') +
          '" aria-label="' +
          e(
            (x.m ? nomMois(x.m) : nomJour(x.d)) +
              ' : ' +
              (NEO.pref.discret ? 'montant caché' : G.nb ? x.v + ' fois' : G.jours ? b.plural(x.v, 'jour') : b.eur(x.v))
          ) +
          '"><i style="height:' +
          (((mn ? Math.abs(x.v) : Math.max(0, x.v)) / et) * 100).toFixed(2) +
          '%' +
          (mn ? ';bottom:' + (((Math.min(0, x.v) - mn) / et) * 100).toFixed(2) + '%' : '') +
          '"></i></button>'
      ).join('') +
      '</div><div class="g-axe" aria-hidden="true">' +
      axe +
      '</div></div>'
    );
  }

  /* ---------- barres couchées : un classement ---------- */
  function rang(G, id) {
    return (
      '<div class="g-bloc g-rang" data-g="' +
      id +
      '">' +
      G.L.map((x, k) => {
        const t = x.c || x.act || x.abo != null || x.dette != null ? 'button type="button"' : 'div',
          v = x.dit || P(x.v);
        return (
          '<' +
          t +
          ' class="g-r' +
          (x.mal ? ' mal' : '') +
          (x.on ? ' on' : '') +
          '" data-k="' +
          k +
          '"><span class="g-rn">' +
          (x.teinte ? '<i class="n-puce" style="--p:' + x.teinte + '"></i>' : '') +
          e(x.nom) +
          '</span><span class="g-rv">' +
          v +
          (x.part != null && x.part >= 0.005 ? '<small>' + Math.round(x.part * 100) + ' %</small>' : '') +
          '</span><span class="g-rb"><i style="width:' +
          bor((x.pc || 0) * 100, x.v ? 0.8 : 0, 100).toFixed(1) +
          '%"></i></span></' +
          t.split(' ')[0] +
          '>'
        );
      }).join('') +
      (G.reste
        ? '<button type="button" class="g-suite" data-k="reste">Et ' + B().plural(G.reste.n, 'autre') + ', ' + P(G.reste.v) + '</button>'
        : '') +
      '</div>'
    );
  }

  /* ---------- écarts : à droite ce qui coûte plus, à gauche ce qui coûte moins ---------- */
  function ecarts(G, id) {
    const N = G.noms.map((x) => x.replace(/^en /, '').replace(/^d'habitude$/, 'ton habitude')),
      an = N.map((x) => (x.match(/ (\d{4})$/) || [])[1]);
    if (an[0] && an[0] === an[1])
      N.forEach((x, k) => {
        N[k] = x.replace(/ \d{4}$/, '');
      });
    const mx = Math.max(...G.L.map((x) => Math.abs(x.v)), 1);
    return (
      '<div class="g-bloc g-ec" data-g="' +
      id +
      '"><p class="g-cap"><span>moins</span><span>' +
      e(N[0]) +
      ' face à ' +
      e(N[1]) +
      '</span><span>plus</span></p>' +
      G.L.map((x, k) => {
        const l = ((Math.abs(x.v) / mx) * 50).toFixed(1);
        return (
          '<button type="button" class="g-r" data-k="' +
          k +
          '"><span class="g-rn">' +
          e(x.nom) +
          '<small>' +
          P(x.a, {rond: 1}) +
          ' contre ' +
          P(x.b, {rond: 1}) +
          '</small></span><span class="g-rv">' +
          (x.v > 0 ? '+' : '−') +
          P(Math.abs(x.v), {rond: 1}) +
          '</span><span class="g-eb"><i class="' +
          (x.v > 0 ? 'plus' : 'moins') +
          '" style="width:' +
          l +
          '%"></i></span></button>'
        );
      }).join('') +
      '</div>'
    );
  }

  /* ---------- ton compte jour par jour ---------- */
  function ligne(G, id) {
    const T = NEO.T,
      b = B(),
      i0 = G.i0,
      i1 = Math.max(G.i1, i0 + 2),
      n = i1 - i0,
      H = 150,
      W = 600,
      pas = Math.max(1, Math.ceil(n / 320)),
      A = T.A,
      Z = T.Bas;
    let mx = -Infinity,
      mn = 0;
    for (let i = i0; i <= i1; i++) {
      mx = Math.max(mx, A[i], Z[i]);
      mn = Math.min(mn, A[i], Z[i]);
    }
    if (mx <= mn) mx = mn + 1;
    mx += (mx - mn) * 0.08;
    if (mn < 0) mn -= (mx - mn) * 0.06;
    const X = (i) => (((i - i0) / n) * W).toFixed(1),
      Y = (v) => (((mx - v) / (mx - mn)) * H).toFixed(1),
      tr = (S, a, z) => {
        let d = '',
          y0 = null;
        for (let i = a; i <= z; i += i + pas > z && i < z ? z - i : pas) {
          if (y0 == null) d = 'M' + X(i) + ' ' + Y(S[i]);
          else if (n < 130) d += 'H' + X(i) + 'V' + Y(S[i]);
          else d += 'L' + X(i) + ' ' + Y(S[i]);
          y0 = S[i];
        }
        return d;
      };
    const fut = i1 > T.auj,
      a0 = Math.max(i0, T.auj),
      pz = Math.min(i1, T.auj),
      y0 = Y(0),
      s = bor(G.sel != null ? G.sel : pz, i0, i1);
    let h = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">';
    if (i0 <= T.auj) h += '<path class="g-aire" d="' + tr(A, i0, pz) + 'V' + y0 + 'H0Z"/>';
    if (fut) {
      const U = [],
        V = [];
      for (let i = a0; i <= i1; i += i + pas > i1 && i < i1 ? i1 - i : pas) {
        U.push(X(i) + ' ' + Y(A[i]));
        V.unshift(X(i) + ' ' + Y(Z[i]));
      }
      h += '<path class="g-entre" d="M' + U.concat(V).join('L') + 'Z"/>';
    }
    h +=
      '<path class="g-zero" d="M0 ' +
      y0 +
      'H' +
      W +
      '"/>' +
      (i0 <= T.auj ? '<path class="g-vrai" d="' + tr(A, i0, pz) + '"/>' : '') +
      (fut ? '<path class="g-haut" d="' + tr(A, a0, i1) + '"/><path class="g-bas" d="' + tr(Z, a0, i1) + '"/>' : '') +
      '</svg>';
    const auj = T.auj > i0 && T.auj < i1 ? '<i class="g-auj" style="left:' + (((T.auj - i0) / n) * 100).toFixed(2) + '%"></i>' : '',
      d = (i) => b.fjs(T.date(i)) + (T.date(i).slice(0, 4) !== T.M.today.slice(0, 4) ? ' ' + T.date(i).slice(0, 4) : '');
    G.lire = (i) =>
      '<b>' +
      P(A[i], {rond: i > T.paye + 190}) +
      '</b>' +
      (i > T.auj && Math.abs(A[i] - Z[i]) > 0.5 ? ' ou <b>' + P(Z[i], {rond: i > T.paye + 190}) + '</b>' : '') +
      ' <span>' +
      (i === T.auj ? "aujourd'hui" : e(d(i))) +
      '</span>';
    G.n = n;
    G.i0 = i0;
    G.sel = s;
    G.yDe = (i) => ((mx - A[i]) / (mx - mn)) * 100;
    return (
      '<div class="g-bloc g-lig" data-g="' +
      id +
      '"><output class="g-lu">' +
      G.lire(s) +
      '</output><div class="g-plan" tabindex="0" role="slider" aria-label="Ton compte jour par jour" aria-valuemin="0" aria-valuemax="' +
      n +
      '" aria-valuenow="' +
      (s - i0) +
      '">' +
      h +
      '<span class="g-z" style="top:' +
      ((y0 / H) * 100).toFixed(1) +
      '%">0 €</span>' +
      (NEO.jalons
        ? NEO.jalons
            .entre(T.date(i0), T.date(i1))
            .map((r) => fan((T.idx(r.d) - i0) / n, r))
            .join('')
        : '') +
      auj +
      '<i class="g-cur" style="left:' +
      (((s - i0) / n) * 100).toFixed(2) +
      '%"><u style="top:' +
      G.yDe(s).toFixed(1) +
      '%"></u></i></div><div class="g-axe g-deux" aria-hidden="true"><span>' +
      d(i0) +
      '</span><span>' +
      d(i1) +
      '</span></div>' +
      (fut
        ? '<p class="g-cle"><span><i class="h"></i>si tu tiens tes enveloppes</span><span><i class="b"></i>à ton rythme actuel</span></p>'
        : '') +
      '</div>'
    );
  }

  /* ---------- deux avenirs : avec le changement, et sans ---------- */
  function deux(G, id) {
    const b = B(),
      V = G.V,
      Z = G.W,
      n = V.length - 1,
      W = 600,
      H = 150,
      mieux = V[n] >= Z[n];
    let mx = Math.max(...V, ...Z, 0),
      mn = Math.min(...V, ...Z, 0);
    if (mx - mn < 1) mx = mn + 1;
    mx += (mx - mn) * 0.06;
    if (mn < 0) mn -= (mx - mn) * 0.05;
    const X = (i) => ((i / n) * W).toFixed(1),
      Y = (v) => (((mx - v) / (mx - mn)) * H).toFixed(1),
      tr = (A) => 'M' + A.map((v, i) => X(i) + ' ' + Y(v)).join('L'),
      y0 = Y(0),
      fin = (m) => 'fin ' + (m.slice(5) === '12' ? '' : b.MOIS[+m.slice(5) - 1] + ' ') + m.slice(0, 4);
    G.i0 = 0;
    G.n = n;
    G.page = 12;
    G.sel = bor(G.sel == null ? n : G.sel, 0, n);
    G.yDe = (i) => ((mx - V[i]) / (mx - mn)) * 100;
    G.lire = (i) =>
      '<b>' +
      P(V[i], {rond: 1}) +
      '</b> <span>' +
      (Math.abs(V[i] - Z[i]) < 0.5 ? 'dans les deux cas' : 'au lieu de ' + P(Z[i], {rond: 1})) +
      ', ' +
      e(fin(G.mois[i])) +
      '</span>';
    const axe = G.mois
      .map((m, i) =>
        m.slice(5) === '01' && +m.slice(0, 4) % 2 === 0
          ? '<span style="left:' + ((i / n) * 100).toFixed(2) + '%">' + m.slice(0, 4) + '</span>'
          : ''
      )
      .join('');
    return (
      '<div class="g-bloc g-lig g-av' +
      (mieux ? '' : ' pire') +
      '" data-g="' +
      id +
      '"><output class="g-lu">' +
      G.lire(G.sel) +
      '</output><div class="g-plan" tabindex="0" role="slider" aria-label="Ton compte mois par mois, avec et sans ce changement" aria-valuemin="0" aria-valuemax="' +
      n +
      '" aria-valuenow="' +
      G.sel +
      '"><svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true"><path class="g-ent" d="' +
      tr(V) +
      'L' +
      Z.map((v, i) => X(n - i) + ' ' + Y(Z[n - i])).join('L') +
      'Z"/><path class="g-zero" d="M0 ' +
      y0 +
      'H' +
      W +
      '"/>' +
      (G.cible > 0 && G.cible < mx ? '<path class="g-but" d="M0 ' + Y(G.cible) + 'H' + W + '"/>' : '') +
      '<path class="g-sans" d="' +
      tr(Z) +
      '"/><path class="g-avec" d="' +
      tr(V) +
      '"/></svg><span class="g-z" style="top:' +
      ((y0 / H) * 100).toFixed(1) +
      '%">0 €</span><i class="g-cur" style="left:' +
      ((G.sel / n) * 100).toFixed(2) +
      '%"><u style="top:' +
      G.yDe(G.sel).toFixed(1) +
      '%"></u></i></div><div class="g-axe" aria-hidden="true">' +
      axe +
      '</div><p class="g-cle"><span><i class="av"></i>avec ce changement</span><span><i></i>sans rien changer</span></p></div>'
    );
  }

  /* ---------- le vrai et le fantôme : ce que tu as dépensé, et la brume de ce que tu aurais dépensé sans ce moment ---------- */
  function fantome(G, id) {
    const F = G.F,
      S = F.milieu.length - 1,
      n = F.reel.length - 1,
      W = 600,
      H = 170,
      b = B();
    const mx = Math.max(...F.reel, ...F.haut, 1) * 1.05,
      fin = F.reel[n];
    const entre = (A, i) => {
      const w = Math.min(S - 1, Math.floor(i / 7)),
        f = i / 7 - w;
      return A[w] + (A[w + 1] - A[w]) * f;
    };
    const X = (i) => ((i / n) * W).toFixed(1),
      Y = (v) => (((mx - v) / mx) * H).toFixed(1);
    const sem = (A) => A.map((v, w) => X(w * 7) + ' ' + Y(v)),
      jours = F.reel.map((v, i) => X(i) + ' ' + Y(v));
    const cote = fin > F.haut[S] ? ' pire' : fin < F.bas[S] ? '' : ' brume';
    G.i0 = 0;
    G.n = n;
    G.page = 28;
    G.sel = bor(G.sel == null ? n : G.sel, 0, n);
    G.yDe = (i) => ((mx - F.reel[i]) / mx) * 100;
    G.lire = (i) =>
      '<b>' +
      P(F.reel[i], {rond: 1}) +
      '</b> <span>' +
      (i < 7 ? '' : 'au lieu de ' + P(entre(F.milieu, i), {rond: 1}) + ', ') +
      (i < 14 ? b.plural(i, 'jour') : 'en ' + Math.round(i / 7) + ' semaines') +
      (i < 14 ? ' après' : '') +
      '</span>';
    const cone =
      '<path class="g-brume" d="M' +
      sem(F.haut).concat(sem(F.bas).reverse()).join('L') +
      'Z"/><path class="g-sans" d="M' +
      sem(F.milieu).join('L') +
      '"/>';
    const pas = S > 30 ? 13 : S > 12 ? 4 : 2;
    let axe = '';
    for (let w = pas; w < S; w += pas)
      axe += '<span style="left:' + ((w / S) * 100).toFixed(1) + '%">' + (S > 30 ? (w / 13) * 3 + ' mois' : w + ' sem.') + '</span>';
    return (
      '<div class="g-bloc g-lig g-av g-fan' +
      cote +
      '" data-g="' +
      id +
      '"><output class="g-lu">' +
      G.lire(G.sel) +
      '</output><div class="g-plan" tabindex="0" role="slider" aria-label="Ce que tu as dépensé depuis, face à ce que tu aurais dépensé sans changement" aria-valuemin="0" aria-valuemax="' +
      n +
      '" aria-valuenow="' +
      G.sel +
      '">' +
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true">' +
      cone +
      '<path class="g-avec" d="M' +
      jours.join('L') +
      '"/></svg><i class="g-cur" style="left:' +
      ((G.sel / n) * 100).toFixed(2) +
      '%"><u style="top:' +
      G.yDe(G.sel).toFixed(1) +
      '%"></u></i></div>' +
      '<div class="g-axe" aria-hidden="true">' +
      axe +
      '</div><p class="g-cle"><span><i class="av"></i>ce que tu as dépensé</span><span><i></i>si rien n\'avait changé</span></p></div>'
    );
  }
  const glisse = (G) => G.t === 'ligne' || G.t === 'deux' || G.t === 'fantome';

  NEO.graphe = (G) => {
    if (!G) return '';
    if (!glisse(G) && (!G.L || !G.L.length)) return '';
    const id = 'g' + ++no;
    VUS.set(id, G);
    if (VUS.size > 60) VUS.delete(VUS.keys().next().value);
    return ({mois: barres, jours: barres, rang, ecarts, ligne, deux, fantome}[G.t] || rang)(G, id);
  };

  /* ---------- toucher, glisser, clavier : une seule écoute pour toute la page ---------- */
  const trouver = (el) => {
    const b = el && el.closest && el.closest('[data-g]');
    return b ? {b, G: VUS.get(b.dataset.g)} : null;
  };
  function lireA(x, ev) {
    // la marque la plus proche du doigt
    const {b, G} = x,
      p = b.querySelector('.g-plan'),
      r = p.getBoundingClientRect(),
      f = bor((ev.clientX - r.left) / Math.max(1, r.width), 0, 0.99999);
    if (glisse(G)) {
      poserLigne(b, G, G.i0 + Math.round(f * G.n));
      return G.sel;
    }
    const k = Math.floor(f * G.L.length);
    montrer(b, G, k);
    return k;
  }
  function montrer(b, G, k) {
    if (b._k === k) return;
    b._k = k;
    b.querySelectorAll('.g-b').forEach((x, j) => x.classList.toggle('vu', j === k));
    const on =
      k == null
        ? Math.max(
            0,
            G.L.findIndex((x) => x.on)
          ) || (G.L.some((x) => x.on) ? 0 : G.L.length - 1)
        : k;
    b.querySelector('.g-lu').innerHTML = lu(G, G.L[on]);
  }
  function poserLigne(b, G, i) {
    G.sel = i;
    const c = b.querySelector('.g-cur'),
      p = b.querySelector('.g-plan');
    c.style.left = (((i - G.i0) / G.n) * 100).toFixed(2) + '%';
    c.firstChild.style.top = G.yDe(i).toFixed(1) + '%';
    b.querySelector('.g-lu').innerHTML = G.lire(i);
    p.setAttribute('aria-valuenow', i - G.i0);
    p.setAttribute('aria-valuetext', b.querySelector('.g-lu').textContent);
  }
  let prise = null,
    y0 = 0;
  document.addEventListener(
    'pointerdown',
    (ev) => {
      const p = ev.target.closest && ev.target.closest('.g-plan');
      if (!p) return;
      const x = trouver(p);
      if (!x || !x.G) return;
      prise = x;
      y0 = ev.clientY;
      if (ev.pointerType !== 'mouse' || glisse(x.G)) lireA(x, ev);
    },
    {passive: true}
  );
  document.addEventListener(
    'pointermove',
    (ev) => {
      if (prise) {
        lireA(prise, ev);
        return;
      }
      if (ev.pointerType !== 'mouse') return;
      const p = ev.target.closest && ev.target.closest('.g-plan');
      if (p) {
        const x = trouver(p);
        if (x && x.G) lireA(x, ev);
      } else if (dernier) {
        montrer(dernier.b, dernier.G, null);
        dernier = null;
      }
      if (p) {
        const x = trouver(p);
        if (x && x.G && !glisse(x.G)) dernier = x;
      }
    },
    {passive: true}
  );
  let dernier = null;
  document.addEventListener(
    'pointerup',
    (ev) => {
      const x = prise;
      prise = null;
      if (!x || glisse(x.G)) return;
      const k = lireA(x, ev);
      if (Math.abs(ev.clientY - y0) < 24 && x.b.isConnected) ouvrir(x, k);
    },
    {passive: true}
  );
  document.addEventListener('pointercancel', () => {
    if (prise && !glisse(prise.G) && prise.b.isConnected) montrer(prise.b, prise.G, null);
    prise = null;
  });
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest && ev.target.closest('[data-g] [data-k]');
    if (!t) return;
    const x = trouver(t);
    if (!x || !x.G) return;
    if (t.classList.contains('g-b')) {
      if (ev.detail === 0) ouvrir(x, +t.dataset.k);
      return;
    }
    ouvrir(x, t.dataset.k === 'reste' ? 'reste' : +t.dataset.k);
  });
  document.addEventListener(
    'keydown',
    (ev) => {
      const p = ev.target.closest && ev.target.closest('.g-plan');
      if (!p) return;
      const d = {ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -7, PageUp: 7, Home: -1e4, End: 1e4}[ev.key];
      if (!d) return;
      const x = trouver(p);
      if (!x || !x.G) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (glisse(x.G)) {
        poserLigne(x.b, x.G, bor(x.G.sel + (Math.abs(d) === 7 && x.G.page ? Math.sign(d) * x.G.page : d), x.G.i0, x.G.i0 + x.G.n));
        return;
      }
      const L = [...p.querySelectorAll('.g-b')],
        k = bor((ev.target.dataset.k ? +ev.target.dataset.k : 0) + d, 0, L.length - 1);
      L.forEach((y, j) => {
        y.tabIndex = j === k ? 0 : -1;
      });
      L[k].focus();
      montrer(x.b, x.G, k);
    },
    true
  );
  function ouvrir(x, k) {
    const o = k === 'reste' ? x.G.reste : x.G.L[k];
    if (!o) return;
    if (o.abo != null) {
      NEO.ficheAbonnement(NEO.M.rec[o.abo]);
      return;
    }
    if (o.dette != null) {
      NEO.ficheDette(o.dette);
      return;
    }
    if (o.act) {
      o.act();
      return;
    }
    if (o.c && NEO.surCadre) NEO.surCadre(o.c, x.G, x.b);
  }
})();
