'use strict';
/* Duel de périodes : deux moments de ta vie face à face, et l'explication complète de l'écart.
   La cascade va du total de A au total de B, poste par poste, puis enseigne par enseigne ; chaque marche se touche.
   L'écart se découpe aussi par cause : nouveaux endroits, endroits quittés, plus souvent, plus cher à chaque fois. Les quatre causes font exactement l'écart.
   Les filtres d'Explorer s'appliquent (sauf la période) : choisis « Courses » plus haut, et le duel ne parle plus que de courses. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    num = (d) => window.TEMPS.num(d);
  const MOIS_MOYEN = 365.25 / 12,
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const S = {A: null, B: null, main: 'B', poste: null, tout: false, unite: null, pre: ''};
  let el = null;

  /* ---------- les périodes ---------- */
  const jours = (p) =>
    (p.seg || [p]).reduce((n, s) => {
      const a = s.a < debut() ? debut() : s.a,
        z = s.b > NEO.M.connuLe ? NEO.M.connuLe : s.b;
      return n + Math.max(0, num(z) - num(a) + 1);
    }, 0);
  const debut = () => NEO.M.months[0] + '-01';
  // une période qui commence un 1er du mois se compte comme partout dans la page, par mois comptable : une opération de fin novembre rangée en décembre compte en décembre
  const dedans = (p, x) => {
    const d = x.date;
    if (p.seg) return p.seg.some((s) => d >= s.a && d <= s.b);
    if (!x.mois || p.a.slice(8) !== '01') return d >= p.a && d <= p.b;
    const ma = p.a.slice(0, 7),
      mb = p.b.slice(0, 7),
      entier = p.b >= NEO.M.connuLe || +p.b.slice(8) === B().dim(mb);
    return x.mois >= ma && (x.mois < mb || (x.mois === mb && (entier || d <= p.b)));
  };
  const nom = (p) => (p.court || p.nom).replace(/^(en|sur les|sur|le) /, '');
  function modeles() {
    // les duels tout prêts, construits avec tes dates à toi ; ils s'arrêtent au dernier jour que ta banque a montré
    const M = NEO.M,
      b = B(),
      t = M.connuLe,
      cur = M.vuMois,
      j = t.slice(8),
      an = +t.slice(0, 4),
      pm = b.prevM(cur),
      L = [],
      fin = (m) => m + '-' + String(b.dim(m)).padStart(2, '0');
    const jour = (m) => m + '-' + String(Math.min(+j, b.dim(m))).padStart(2, '0'),
      md = +j + ' ' + b.MOISL[+cur.slice(5) - 1];
    if (M.months.length > 1 && +j > 4)
      L.push({
        cle: 'mois',
        nom:
          cur === M.cur
            ? 'Ce mois-ci et le dernier'
            : b.MOISL[+cur.slice(5) - 1].replace(/^./, (x) => x.toUpperCase()) + ' et ' + b.MOISL[+pm.slice(5) - 1],
        A: {a: pm + '-01', b: jour(pm), nom: b.MOISL[+pm.slice(5) - 1] + ", jusqu'au " + +jour(pm).slice(8)},
        B: {a: cur + '-01', b: t, nom: b.MOISL[+cur.slice(5) - 1] + ", jusqu'au " + +j}
      });
    // deux ou trois jours de janvier ne disent rien d'une année : jusqu'au 15, ce sont les deux dernières années entières
    const jeune = cur.slice(5) === '01' && +j < 15,
      ax = jeune ? an - 1 : an;
    if (ax - 1 + '-01' >= M.months[0])
      L.push({
        cle: 'an',
        nom: ax + ' et ' + (ax - 1),
        A: {
          a: ax - 1 + '-01-01',
          b: jeune ? ax - 1 + '-12-31' : jour(an - 1 + cur.slice(4)),
          nom: ax - 1 + (jeune ? '' : ", jusqu'au " + md)
        },
        B: {a: ax + '-01-01', b: jeune ? ax + '-12-31' : t, nom: ax + (jeune ? '' : ", jusqu'au " + md)},
        entier: jeune
      });
    const X = NEO.base(M),
      P0 = X.L.filter((x) => x.k === 'revenu' && /^(Revenus|Salaire)$/.test(x.cat)),
      ct = (M.profil && M.profil.contrat) || {},
      prem = P0.find((x) => ct.debut && x.date >= ct.debut);
    if (prem) {
      const n = num(t) - prem.j + 1;
      L.push({
        cle: 'paye',
        nom: 'Avant et depuis ton salaire',
        A: {a: b.addDays(prem.date, -n), b: b.addDays(prem.date, -1), nom: 'les ' + n + " jours d'avant"},
        B: {a: prem.date, b: t, nom: 'depuis ton premier salaire'}
      });
    }
    const K = NEO.carte && NEO.carte.D;
    if (K && K.zones.length > 1) {
      const [p, q] = K.zones.filter((z) => z.jours >= 20).slice(0, 2);
      if (p && q) {
        const z = (x) => Object.assign(NEO.carte.perZone(x), {court: x.nom}),
          ici = q.S[q.S.length - 1].z >= p.S[p.S.length - 1].z;
        L.push({cle: 'lieux', nom: p.court + ' et ' + q.court, A: z(ici ? p : q), B: z(ici ? q : p)});
      }
    }
    const e0 = +cur.slice(5) > 8 ? an : an - 1;
    if (e0 - 1 + '-06' >= M.months[0])
      L.push({
        cle: 'ete',
        nom: "L'été " + e0 + " et l'été " + (e0 - 1),
        A: {a: e0 - 1 + '-06-01', b: e0 - 1 + '-08-31', nom: 'été ' + (e0 - 1)},
        B: {a: e0 + '-06-01', b: e0 + '-08-31', nom: 'été ' + e0}
      });
    let m6 = pm;
    for (let i = 0; i < 5; i++) m6 = b.prevM(m6);
    let m12 = m6;
    for (let i = 0; i < 6; i++) m12 = b.prevM(m12);
    if (m12 >= M.months[0])
      L.push({
        cle: 'six',
        nom: "Les 6 derniers mois et les 6 d'avant",
        A: {a: m12 + '-01', b: fin(b.prevM(m6)), nom: "les 6 mois d'avant"},
        B: {a: m6 + '-01', b: fin(pm), nom: 'les 6 derniers mois'}
      });
    return L;
  }

  /* ---------- le calcul : tout est additif, au centime ---------- */
  const regle = () => {
    const c = F.etat();
    return c.sens === 'recu' ? 'recu' : c.ents.length || c.mots.length || c.type || c.enLigne || c.prix != null ? 'tout' : 'dep';
  };
  function analyser(A, Z, o) {
    // o.poste : seulement ce poste ; o.unite : 'mois' ramène les deux périodes à un mois
    const r = (o && o.regle) || regle(),
      val = (L) => NEO.bilan(L)[r],
      compteur = (L) => L.reduce((n, x) => n + (r === 'recu' ? x.k === 'revenu' : x.v < 0 && (r === 'tout' || x.k === 'depense')), 0),
      b = B();
    let L = F.liste('per');
    if (o && o.poste) L = L.filter((x) => x.cat === o.poste);
    const ja = jours(A),
      jb = jours(Z),
      par = (o && o.unite) === 'mois',
      fa = par ? MOIS_MOYEN / Math.max(1, ja) : 1,
      fb = par ? MOIS_MOYEN / Math.max(1, jb) : 1;
    const La = L.filter((x) => dedans(A, x)),
      Lb = L.filter((x) => dedans(Z, x)),
      ranger = (cle) => {
        const G = {};
        La.forEach((x) => {
          const k = cle(x);
          (G[k] = G[k] || {cle: k, a: [], b: []}).a.push(x);
        });
        Lb.forEach((x) => {
          const k = cle(x);
          (G[k] = G[k] || {cle: k, a: [], b: []}).b.push(x);
        });
        return Object.values(G)
          .map((g) => {
            const va = val(g.a),
              vb = val(g.b),
              na = compteur(g.a),
              nb = compteur(g.b);
            return {
              cle: g.cle,
              nom: (g.b[0] || g.a[0]).nom,
              La: g.a,
              Lb: g.b,
              a: va * fa,
              b: vb * fb,
              d: vb * fb - va * fa,
              na: na * fa,
              nb: nb * fb,
              na0: na,
              nb0: nb
            };
          })
          .filter((g) => Math.abs(g.a) > 0.004 || Math.abs(g.b) > 0.004);
      };
    const chez = (x) => x.cle || x.nom,
      lignes = ranger(o && o.poste ? chez : (x) => x.cat).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)),
      T = {nouveaux: {v: 0, L: []}, quittes: {v: 0, L: []}, souvent: {v: 0, L: []}, cher: {v: 0, L: []}};
    // une enseigne vue d'un seul côté est nouvelle ou quittée ; vue des deux, son écart se partage entre le nombre de fois et le prix de chaque fois
    ranger((x) => x.cat + '|' + chez(x)).forEach((g) => {
      if (!g.na0 && !g.nb0) {
        T.cher.v += g.d;
        return;
      }
      const pa = g.na ? g.a / g.na : 0,
        pb = g.nb ? g.b / g.nb : 0;
      if (!g.na0) {
        T.nouveaux.v += g.d;
        T.nouveaux.L.push({g, v: g.d});
        return;
      }
      if (!g.nb0) {
        T.quittes.v += g.d;
        T.quittes.L.push({g, v: g.d});
        return;
      }
      const vol = ((g.nb - g.na) * (pa + pb)) / 2,
        px = ((pb - pa) * (g.na + g.nb)) / 2;
      T.souvent.v += vol;
      T.souvent.L.push({g, v: vol});
      T.cher.v += px;
      T.cher.L.push({g, v: px});
    });
    const va = val(La) * fa,
      vb = val(Lb) * fb;
    return {A, B: Z, La, Lb, a: va, b: vb, d: vb - va, ja, jb, na: compteur(La), nb: compteur(Lb), lignes, causes: T, r, par, r2: b.r2};
  }
  // une paye tombe une fois par mois : entre deux mois, l'argent reçu ne se ramène pas au nombre de jours
  const uniteAuto = () =>
    Math.abs(jours(S.A) - jours(S.B)) > Math.max(2, 0.04 * jours(S.A)) && !(regle() === 'recu' && Math.max(jours(S.A), jours(S.B)) < 32)
      ? 'mois'
      : 'tout';
  const lire = () => analyser(S.A, S.B, {poste: S.poste, unite: S.unite || uniteAuto()});

  /* ---------- l'écran ---------- */
  const TA = '#c9adff',
    TB = '#46f0d2',
    TOP = 7;
  const u = (R) => (R.par ? ' par mois' : ''),
    rendu = (x) => x.a <= 0.004 && x.b <= 0.004 && x.a + x.b < -0.004; // un poste où l'on te rembourse
  // une paye arrivée avant son mois compte ici le jour où elle est tombée : autant le dire
  function avance(R) {
    if (R.r !== 'recu') return '';
    const b = B(),
      h = [R.A, R.B]
        .map((p) => {
          const L = [];
          for (let m = p.a.slice(0, 7); m <= p.b.slice(0, 7); m = b.nextM(m)) L.push(m);
          return b.payesPour(NEO.M, L).hors.find((x) => x.o.date >= p.a && x.o.date <= p.b);
        })
        .find(Boolean);
    return h ? ' Dedans, ta paye ' + b.deMois(h.mois) + ', arrivée en avance le ' + b.fj(h.o.date) + '.' : '';
  }
  function phrase(R) {
    const quoi = R.r === 'recu' ? 'reçu' : 'dépensé',
      dq = S.poste ? ' en «\u00a0' + e(F.nomCourt(S.poste)) + '\u00a0»' : '',
      d = Math.abs(R.d);
    if (rendu(R)) return "On t'a rendu " + P(-R.a) + ', puis ' + P(-R.b) + u(R) + '. Cet argent vient en moins de tes dépenses.';
    if (Math.abs(R.a) < 0.005 && Math.abs(R.b) < 0.005) return 'Rien' + dq + ' dans ces deux périodes.';
    if (d < Math.max(1, Math.abs(R.a) * 0.01)) return 'Autant' + u(R) + dq + ', à ' + P(d) + ' près.';
    const pc = R.a > 0.5 ? Math.round((d / R.a) * 100) : null;
    return (
      'Tu as ' +
      quoi +
      ' <b class="' +
      (R.d > 0 ? 'd-plus' : 'd-moins') +
      '">' +
      P(d, {rond: d >= 100}) +
      ' de ' +
      (R.d > 0 ? 'plus' : 'moins') +
      '</b>' +
      u(R) +
      dq +
      (pc != null && pc < 400 ? ', soit ' + pc + ' %' : '') +
      '.'
    );
  }
  function causes(R) {
    const T = R.causes,
      gagne = R.r === 'recu',
      N = gagne
        ? {
            nouveaux: ['Nouvelles rentrées', "qu'il n'y avait pas avant"],
            quittes: ['Rentrées arrêtées', "qu'il n'y a plus"],
            souvent: [T.souvent.v >= 0 ? 'Plus souvent' : 'Moins souvent', 'les mêmes rentrées'],
            cher: [T.cher.v >= 0 ? 'Plus à chaque fois' : 'Moins à chaque fois', 'les mêmes rentrées']
          }
        : {
            nouveaux: ['Nouveaux endroits', "où tu n'allais pas avant"],
            quittes: ['Endroits quittés', 'où tu ne vas plus'],
            souvent: [T.souvent.v >= 0 ? 'Plus souvent' : 'Moins souvent', 'aux mêmes endroits'],
            cher: [T.cher.v >= 0 ? 'Plus cher à chaque fois' : 'Moins cher à chaque fois', 'aux mêmes endroits']
          },
      mx = Math.max(1, ...Object.values(T).map((x) => Math.abs(x.v)));
    return (
      '<h3>D\'où vient l\'écart</h3><div class="d-causes">' +
      Object.keys(N)
        .map((k) => {
          const v = T[k].v,
            l = (Math.abs(v) / mx) * 50;
          return (
            '<button type="button" class="d-cause" data-act="d-cause" data-k="' +
            k +
            '"' +
            (T[k].L.length ? '' : ' disabled') +
            '><span class="d-n"><b>' +
            N[k][0] +
            '</b><small>' +
            N[k][1] +
            (T[k].L.length ? ' : ' + T[k].L.length : '') +
            '</small></span><strong>' +
            (Math.abs(v) < 0.5 ? P(0, {rond: 1}) : (v > 0 ? '+' : '−') + P(Math.abs(v), {rond: 1})) +
            '</strong><span class="d-div"><i class="' +
            (v > 0 ? 'plus' : 'moins') +
            '" style="width:' +
            l.toFixed(1) +
            '%"></i></span></button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function cascade(R) {
    // du total de A au total de B, une marche par poste (ou par enseigne)
    const L = R.lignes,
      n = S.tout ? L.length : TOP,
      T = L.slice(0, n),
      reste = L.slice(n),
      dr = reste.reduce((s, x) => s + x.d, 0);
    if (reste.length) T.push({reste: reste.length, d: dr, nom: 'Les ' + reste.length + ' autres'});
    let v = R.a,
      mn = Math.min(0, R.a, R.b),
      mx = Math.max(R.a, R.b, 1);
    T.forEach((x) => {
      x.de = v;
      v += x.d;
      x.vers = v;
      mn = Math.min(mn, v);
      mx = Math.max(mx, v);
    });
    const X = (y) => ((y - mn) / (mx - mn)) * 100,
      f = (x) => (S.poste ? x.nom : F.nomCourt(x.cle));
    const barre = (a, z, c) =>
        '<span class="d-b"><i class="' +
        c +
        '" style="left:' +
        X(Math.min(a, z)).toFixed(2) +
        '%;width:' +
        Math.max(0.6, Math.abs(X(z) - X(a))).toFixed(2) +
        '%"></i></span>',
      bout = (p, val, c, k, nb) =>
        '<button type="button" class="d-l bout" data-act="d-ops" data-k="' +
        k +
        '"><span class="d-n"><b><i class="n-puce" style="--p:' +
        (k === 'A' ? TA : TB) +
        '"></i>' +
        e(maj(nom(p))) +
        '</b><small>' +
        B().plural(nb, R.r === 'recu' ? 'versement' : 'paiement') +
        '</small></span><strong>' +
        P(val, {rond: Math.abs(val) >= 100}) +
        '</strong>' +
        barre(0, val, c) +
        '</button>';
    const fois = (x) =>
      x.reste
        ? ''
        : rendu(x)
          ? "on t'a rendu " + P(-x.a, {rond: 1}) + ' puis ' + P(-x.b, {rond: 1})
          : R.par
            ? P(x.a, {rond: 1}) + ' puis ' + P(x.b, {rond: 1})
            : x.na0 === x.nb0 && x.na0
              ? x.na0 + ' fois des deux côtés'
              : B().n(x.na0) + ' fois puis ' + B().n(x.nb0);
    return (
      '<h3>' +
      (!S.poste ? 'Poste par poste' : R.r === 'recu' ? "Qui te l'a versé" : 'Enseigne par enseigne') +
      '</h3><div class="d-casc">' +
      bout(R.A, R.a, 'a', 'A', R.na) +
      T.map(
        (x) =>
          (x.reste
            ? '<button type="button" class="d-l" data-act="d-tout">'
            : '<button type="button" class="d-l" data-act="d-poste" data-k="' + e(x.cle) + '">') +
          '<span class="d-n"><b>' +
          e(x.reste ? x.nom : f(x)) +
          '</b><small>' +
          (x.reste ? 'tout voir' : fois(x)) +
          '</small></span><strong>' +
          (Math.abs(x.d) < 0.005 ? '=' : (x.d > 0 ? '+' : '−') + P(Math.abs(x.d), {rond: Math.abs(x.d) >= 20})) +
          '</strong>' +
          barre(x.de, x.vers, x.d > 0 ? 'plus' : 'moins') +
          '</button>'
      ).join('') +
      bout(R.B, R.b, 'b', 'B', R.nb) +
      '</div>'
    );
  }
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function frise() {
    // tes mois, avec les deux fenêtres posées dessus
    const M = NEO.M,
      L = F.liste('per'),
      ms = M.months,
      v = ms.map((m) =>
        Math.max(
          0,
          F.val(
            'per',
            L.filter((x) => x.mois === m)
          )
        )
      ),
      mx = Math.max(1, ...v),
      j0 = num(ms[0] + '-01'),
      fin = num(ms[ms.length - 1] + '-' + String(B().dim(ms[ms.length - 1])).padStart(2, '0')) + 1,
      X = (j) => (((j - j0) / (fin - j0)) * 100).toFixed(2);
    const fen = (p, k) =>
      (p.seg || [p])
        .map(
          (s) =>
            '<i class="d-f ' +
            k +
            '" style="left:' +
            X(Math.max(j0, num(s.a))) +
            '%;width:' +
            (X(Math.min(fin, num(s.b) + 1)) - X(Math.max(j0, num(s.a)))).toFixed(2) +
            '%"></i>'
        )
        .join('');
    $('d-frise').innerHTML =
      ms
        .map(
          (m, k) =>
            '<span class="d-m" style="left:' +
            X(num(m + '-01')) +
            '%;width:' +
            ((B().dim(m) / (fin - j0)) * 100).toFixed(2) +
            '%"><i style="height:' +
            ((v[k] / mx) * 100).toFixed(1) +
            '%"></i></span>'
        )
        .join('') +
      ms
        .filter((m) => m.slice(5) === '01')
        .map((m) => '<em style="left:' + X(num(m + '-01')) + '%">' + m.slice(0, 4) + '</em>')
        .join('') +
      fen(S.A, 'a') +
      fen(S.B, 'b');
    $('d-frise').setAttribute('aria-valuetext', maj(nom(S[S.main])));
    $('d-frise').setAttribute('aria-valuenow', String(ms.indexOf(S[S.main].a.slice(0, 7))));
  }
  function dessiner() {
    if (!el || !S.A) return;
    const R = lire(),
      c = F.puces().filter((x) => x.dim !== 'per');
    ['A', 'B'].forEach((k) => {
      const b = $('d-c' + k),
        p = S[k];
      b.innerHTML =
        '<span><i class="n-puce" style="--p:' +
        (k === 'A' ? TA : TB) +
        '"></i>' +
        e(maj(nom(p))) +
        '</span><b class="n-m">' +
        B().eur0(k === 'A' ? R.a : R.b) +
        '</b><small>' +
        (R.par ? 'par mois, sur ' : '') +
        B().plural(k === 'A' ? R.ja : R.jb, 'jour') +
        '</small>';
      b.setAttribute('aria-pressed', String(S.main === k));
      b.classList.toggle('on', S.main === k);
    });
    $('d-dit').innerHTML = phrase(R) + avance(R);
    el.classList.toggle('d-gagne', R.r === 'recu'); // plus d'argent reçu : la bonne couleur, pas celle d'une dépense
    $('d-aide').textContent =
      'Glisse sur les mois pour changer ' +
      (S.main === 'A' ? 'la première période' : 'la deuxième période') +
      (c.length ? '. Filtre actif : ' + c.map((x) => x.nom).join(', ') : '') +
      '.';
    $('d-chemin').innerHTML = S.poste
      ? '<button type="button" class="n-lien" data-act="d-poste" data-k="">Tous les postes</button><span aria-current="true">' +
        e(F.nomCourt(S.poste)) +
        '</span>'
      : '';
    $('d-chemin').hidden = !S.poste;
    const f = jours(S.A) !== jours(S.B);
    $('d-unite').hidden = !f;
    if (f)
      $('d-unite')
        .querySelectorAll('button')
        .forEach((b) => {
          const on = b.dataset.u === (S.unite || uniteAuto());
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', String(on));
        });
    $('d-corps').innerHTML = R.lignes.length
      ? causes(R) + cascade(R)
      : '<p class="n-vide">Aucune opération dans ces deux périodes avec ce filtre.</p>';
    frise();
    $('d-pre')
      .querySelectorAll('button')
      .forEach((b) => {
        b.classList.toggle('on', b.dataset.k === S.pre);
        b.setAttribute('aria-pressed', String(b.dataset.k === S.pre));
        if (b.dataset.k === S.pre) NEO.centrer(b);
      });
  }
  function poser(k, p) {
    S[k] = p;
    S.pre = '';
    S.unite = null;
    dessiner();
  }
  function choisir(cle) {
    const m = modeles().find((x) => x.cle === cle);
    if (!m) return;
    S.A = m.A;
    S.B = m.B;
    S.pre = cle;
    S.poste = null;
    S.tout = false;
    S.unite = null;
    dessiner();
  }
  function gestes(z) {
    let m0 = null;
    const M = () => NEO.M.months,
      k = (ev) => {
        const r = z.getBoundingClientRect(),
          t = [...z.querySelectorAll('.d-m')],
          x = ev.clientX - r.left;
        let i = t.findIndex((s) => x < s.offsetLeft + s.offsetWidth);
        if (i < 0) i = t.length - 1;
        return Math.max(0, i);
      };
    const met = (i) => {
      const a = Math.min(m0, i),
        b = Math.max(m0, i),
        L = M(),
        fin = L[b] === NEO.M.vuMois ? NEO.M.connuLe : L[b] + '-' + String(B().dim(L[b])).padStart(2, '0');
      poser(S.main, F.periode(L[a] + '-01', fin));
    };
    z.addEventListener('pointerdown', (ev) => {
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
      m0 = k(ev);
      met(m0);
    });
    z.addEventListener('pointermove', (ev) => {
      if (m0 != null) met(k(ev));
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        m0 = null;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
      if (!d) return;
      ev.preventDefault();
      ev.stopPropagation();
      const L = M(),
        p = S[S.main];
      let a = Math.max(0, L.indexOf(p.a.slice(0, 7))),
        b = L.indexOf(p.b.slice(0, 7));
      if (b < 0) b = L.length - 1;
      if (ev.shiftKey) b = bor(b + d, a, L.length - 1);
      else if (a + d >= 0 && b + d < L.length) {
        a += d;
        b += d;
      }
      m0 = a;
      met(b);
      m0 = null;
    });
  }
  function monter(n) {
    el = n;
    el.innerHTML =
      '<div class="n-carte d-carte"><header><h2>Duel de périodes</h2><p class="n-note">Deux moments de ta vie face à face, et ce qui explique l\'écart.</p></header><div class="d-pre" id="d-pre" role="group" aria-label="Duels tout prêts"></div>' +
      '<div class="d-coins"><button type="button" class="d-coin" id="d-cA" data-act="d-main" data-k="A"></button><button type="button" class="d-coin" id="d-cB" data-act="d-main" data-k="B"></button></div>' +
      '<div class="d-frise" id="d-frise" tabindex="0" role="slider" aria-label="Choisir la période, mois par mois. Flèches : la déplacer. Majuscule et flèches : l\'agrandir." aria-valuemin="0" aria-valuemax="' +
      (NEO.M.months.length - 1) +
      '"></div><p class="n-note d-aide" id="d-aide"></p>' +
      '<p class="d-dit" id="d-dit" aria-live="polite"></p><div class="f-seg d-unite" id="d-unite" role="group" aria-label="Comment comparer"><button type="button" data-act="d-unite" data-u="mois">Par mois</button><button type="button" data-act="d-unite" data-u="tout">En tout</button></div><nav class="d-chemin" id="d-chemin" aria-label="Où tu es dans le duel"></nav><div id="d-corps"></div></div>';
    gestes($('d-frise'));
  }
  function rendre(n) {
    if (NEO.M.months.length < 3) {
      n.hidden = true;
      return;
    }
    n.hidden = false;
    if (!el || !el.isConnected || el !== n) monter(n);
    const L = modeles();
    $('d-pre').innerHTML = L.map(
      (m) => '<button type="button" class="d-mod" data-act="d-pre" data-k="' + m.cle + '">' + e(m.nom) + '</button>'
    ).join('');
    if (S.pre || !S.A) {
      const m = L.find((x) => x.cle === S.pre) || L.find((x) => x.cle === 'an') || L[0];
      S.A = m.A;
      S.B = m.B;
      S.pre = m.cle;
    }
    dessiner();
  }
  Object.assign(NEO.ACTES, {
    'd-pre': (b) => choisir(b.dataset.k),
    'd-main': (b) => {
      S.main = b.dataset.k;
      dessiner();
    },
    'd-unite': (b) => {
      S.unite = b.dataset.u;
      dessiner();
    },
    'd-tout': () => {
      S.tout = true;
      dessiner();
    },
    'd-poste': (b) => {
      const k = b.dataset.k;
      if (S.poste && k) {
        if (NEO.base(NEO.M).marchands[k]) NEO.ficheMarchand(k);
        else {
          const g = lire().lignes.find((x) => x.cle === k);
          if (g) NEO.feuilleOps(g.La.concat(g.Lb), g.nom);
        }
        return;
      }
      S.poste = k || null;
      S.tout = false;
      dessiner();
      const y = $('d-dit').getBoundingClientRect().top;
      if (y < 60) NEO.glisser(() => $('d-dit').getBoundingClientRect().top + scrollY - 90);
    },
    'd-ops': (b) => {
      const R = lire(),
        k = b.dataset.k;
      NEO.feuilleOps(k === 'A' ? R.La : R.Lb, maj(nom(S[k])));
    },
    'd-cause': (b) => {
      const R = lire(),
        k = b.dataset.k,
        L = R.causes[k].L.filter((x) => Math.abs(x.v) > 0.004).sort((p, q) => Math.abs(q.v) - Math.abs(p.v)),
        D = (
          R.r === 'recu'
            ? {
                nouveaux: ['Nouvelles rentrées', 'Seulement dans : ' + nom(S.B) + '.'],
                quittes: ['Rentrées arrêtées', 'Seulement dans : ' + nom(S.A) + '.'],
                souvent: ['Plus ou moins souvent', 'Les mêmes rentrées : ce que change le nombre de versements, à leur montant moyen.'],
                cher: ['Plus ou moins à chaque fois', "Les mêmes rentrées : ce que change le montant moyen d'un versement."]
              }
            : {
                nouveaux: ['Nouveaux endroits', 'Vus seulement dans : ' + nom(S.B) + '.'],
                quittes: ['Endroits quittés', 'Vus seulement dans : ' + nom(S.A) + '.'],
                souvent: [
                  'Plus ou moins souvent',
                  'Aux mêmes endroits, ce que change le nombre de passages, au prix moyen des deux périodes.'
                ],
                cher: ['Plus ou moins cher à chaque fois', "Aux mêmes endroits, ce que change le montant moyen d'un passage."]
              }
        )[k];
      NEO.feuille({
        id: 'd-cause',
        titre: D[0],
        html:
          '<p>' +
          e(D[1]) +
          '</p><div class="n-liste">' +
          L.slice(0, 60)
            .map((x) => {
              const g = x.g,
                m = (v, n) => (n ? B().eur(v / n) : '');
              return NEO.ligne(e(g.nom), (x.v > 0 ? '+' : '−') + P(Math.abs(x.v)), {
                sous:
                  e(F.nomCourt(g.cle.split('|')[0])) +
                  (k === 'souvent'
                    ? ', ' + B().n(g.na0) + ' fois puis ' + B().n(g.nb0)
                    : k === 'cher'
                      ? ', ' + m(g.a, g.na) + ' puis ' + m(g.b, g.nb)
                      : ', ' + B().plural(g.na0 || g.nb0, 'fois', 'fois')),
                dsous: R.par ? 'par mois' : '',
                act: NEO.base(NEO.M).marchands[g.cle.split('|')[1]] ? 'march' : null,
                data: ' data-k="' + e(g.cle.split('|')[1]) + '"'
              });
            })
            .join('') +
          '</div>'
      });
    }
  });
  NEO.module('explorer', {
    id: 'duel',
    ordre: 28,
    large: 1,
    rendre,
    cadran: {
      nom: 'Duel de périodes',
      signe: '<path d="M8 4v16M8 4L4.500 7.500M8 4l3.500 3.500M16 20V4M16 20l-3.500-3.500M16 20l3.500-3.500"/>',
      lire() {
        const m = modeles().find((x) => x.cle === 'an'),
          R = m && analyser(m.A, m.B, {});
        return R && R.a > 0
          ? [
              (R.d < 0 ? '−' : '+') + Math.round((Math.abs(R.d) / R.a) * 100) + ' %',
              m.entier ? 'de dépenses en ' + m.B.nom + ' face à ' + m.A.nom : "de dépenses face à l'an dernier"
            ]
          : null;
      }
    }
  });
  F.sur(() => {
    if (el && el.isConnected && S.A) {
      if (S.poste && !F.liste('per').some((x) => x.cat === S.poste)) S.poste = null;
      dessiner();
    }
  });
  NEO.duel = {
    S,
    analyser,
    modeles,
    jours,
    choisir,
    poser,
    ouvrir(a, b) {
      S.A = a;
      S.B = b;
      S.pre = '';
      S.poste = null;
      S.unite = null;
      dessiner();
    }
  };
})();
