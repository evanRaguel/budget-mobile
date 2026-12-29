'use strict';
/* Futurs parallèles : ton argent arrive comme un rayon blanc (ton vrai solde des 12 derniers mois), traverse aujourd'hui comme un prisme,
   et ressort en plusieurs futurs. Chaque rayon est un scénario complet, recalculé par le moteur de la page (BUDGET.simuler) mois par mois
   jusqu'en décembre 2034 : mêmes salaires, mêmes dettes, mêmes charges, avec seulement ce que tu as changé.
   On glisse sur le temps, on lance la course, on règle un futur : tout bouge ensemble. Tes futurs sont gardés dans tes réglages privés. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const COULEURS = ['#46f0d2', '#ff8a72', '#ffd36a', '#3dacff', '#8f66ef'],
    MAX = COULEURS.length,
    DUREES = [
      [12, '1 an'],
      [36, '3 ans'],
      [0, '2034']
    ];

  /* ---------- les futurs ---------- */
  // S : ce qui change par rapport à ta situation. vie: null veut dire « à ton rythme actuel », sinon une somme par mois
  const BASES = [
    {id: 'tenir', nom: 'Tu tiens tes enveloppes', base: 1, S: {}},
    {id: 'actuel', nom: 'Tu continues comme ça', base: 1, S: {vie: null}}
  ];
  const plusMois = (k) => {
    let m = NEO.M.cur;
    while (k-- > 0) m = B().nextM(m);
    return m;
  };
  const IDEES = [
    {id: 'plus150', nom: '150\u00a0€ de plus par mois', S: () => ({extra: 150})},
    {id: 'emb2400', nom: 'Embauché à 2\u00a0400\u00a0€ net', S: () => ({embauche: 2400})},
    {id: 'rester', nom: 'Pas de loyer avant 2035', S: () => ({depart: 'jamais'})},
    {id: 'logement', nom: 'Un logement plus tôt, à 300\u00a0€', S: () => ({depart: plusMois(3), loyer: 300})},
    {id: 'hausse0', nom: "Même train de vie à l'embauche", S: () => ({hausse: 0})},
    {id: 'vie600', nom: '600\u00a0€ par mois pour vivre', S: () => ({vie: 600})},
    {
      id: 'achat1500',
      nom: 'Un achat de 1\u00a0500\u00a0€ cet été',
      S: () => ({achat: 1500, achatM: B().nextM(NEO.M.cur).slice(0, 4) + '-07'})
    }
  ];
  let F = [],
    MEMO = {},
    REF = null; // les futurs affichés, leurs calculs, ta situation de référence
  const API = () => window.BUDGET_PLUS_API;
  function charger() {
    const R = API() && API().REG ? API().REG.get('futurs', null) : null;
    F =
      Array.isArray(R) && R.length
        ? R.filter((f) => f && f.id && f.S && typeof f.S === 'object')
            .slice(0, MAX)
            .map((f) => ({
              id: String(f.id),
              nom: (BASES.find((q) => q.id === f.id) || {nom: String(f.nom || 'Mon futur').slice(0, 48)}).nom,
              base: f.base ? 1 : 0,
              S: Object.assign({}, f.S)
            }))
        : BASES.map((f) => ({id: f.id, nom: f.nom, base: 1, S: Object.assign({}, f.S)})).concat(
            IDEES.slice(0, 2).map((x) => ({id: x.id, nom: x.nom, S: x.S()}))
          );
    if (!F.some((f) => f.id === 'tenir')) F.unshift(Object.assign({}, BASES[0]));
    F = F.slice(0, MAX);
  }
  let garde = 0;
  const garder = () => {
    clearTimeout(garde);
    garde = setTimeout(() => {
      garde = 0;
      if (API() && API().REG)
        API().REG.set(
          'futurs',
          F.map((f) => ({id: f.id, nom: f.nom, base: f.base ? 1 : 0, S: f.S}))
        );
    }, 900);
  };
  // le calcul complet d'un futur : le même moteur que partout, avec ses réglages à la place des tiens
  function calcul(f) {
    const b = B(),
      M = NEO.M,
      cle = JSON.stringify(f.S),
      m = MEMO[cle];
    if (m && m.M === M) return m;
    const S0 = b.simDefaut(M),
      S = Object.assign({}, S0, f.S),
      reel = f.S.vie === null;
    if (reel) S.vie = S0.vie;
    const T = Object.keys(f.S).filter((k) => k !== 'vie').length || f.S.vie != null ? b.simuler(M, S).traj : M.traj,
      V = reel ? T.B : T.A,
      k10 = V.findIndex((v) => v >= 10000);
    let bas = 0;
    V.forEach((v, i) => {
      if (v < V[bas]) bas = i;
    });
    return (MEMO[cle] = {M, S, reel, V, T, mois: T.months, k10, bas, sous: V.filter((v) => v < 0).length, fin: V[V.length - 1]});
  }
  const couleur = (f) => COULEURS[F.indexOf(f)] || '#fff';

  /* ---------- l'état ---------- */
  const U = {duree: 0, i: null, choisi: 'tenir', visible: false, joue: 0, lum: 0, L: 0, H: 0, d: 1, edit: false};
  let el = null,
    M0 = null,
    cv = null,
    ctx = null,
    boucle = 0,
    dernier = 0,
    touche = 0,
    ech = {lo: 0, hi: 1, n: 96},
    but = {lo: 0, hi: 1, n: 96},
    ecoute = [];
  const N = () => U.duree || NEO.M.traj.months.length;
  const valeur = (c, i) => {
    const v = (k) => (k <= 0 ? NEO.M.solde : c.V[Math.min(c.V.length, k) - 1]),
      a = Math.floor(i),
      f = i - a;
    return v(a) + (v(a + 1) - v(a)) * f;
  };
  const moisDe = (i) => REF.mois[bor(Math.round(i), 1, REF.mois.length) - 1];
  const dateDe = (i) => (Math.round(i) <= 0 ? "Aujourd'hui" : 'Fin ' + B().fml(moisDe(i)));

  /* ---------- les mots ---------- */
  function reglages(f) {
    // ce que ce futur change, en une ligne
    const b = B(),
      S = f.S,
      L = [],
      S0 = b.simDefaut(NEO.M);
    if (S.vie === null) L.push('vie courante à ' + P0(NEO.M.proj.reel) + ' par mois, ton vrai rythme');
    else L.push('vie courante à ' + P0(S.vie == null ? NEO.M.proj.budVar : S.vie) + ' par mois');
    if (S.extra)
      L.push(
        P0(Math.abs(S.extra)) +
          (S.extra > 0 ? ' de plus' : ' de moins') +
          ' par mois' +
          (S.extraDu ? ' dès ' + b.fml(S.extraDu) : '') +
          (S.extraAu ? " jusqu'en " + b.fml(S.extraAu) : '')
      );
    (S.plus || []).forEach((x) =>
      // « fin » : la correction qui fait tomber une somme par jour sur le vrai nombre de jours de chaque mois
      x.fin
        ? null
        : L.push(
            (x.j ? P(Math.abs(x.j)) : P0(Math.abs(x.v))) +
              ((x.j || x.v) > 0 ? ' de plus' : ' de moins') +
              (x.j ? ' par jour' : '') +
              (x.avant
                ? " d'ici " + b.fml(x.du)
                : x.au === x.du
                  ? ' en ' + b.fml(x.du)
                  : (x.j ? '' : ' par mois') + ' dès ' + b.fml(x.du) + (x.au ? " jusqu'en " + b.fml(x.au) : ''))
          )
    );
    if (S.vieM)
      L.push('vivre avec ' + P0(S.vieM.v) + ' par mois dès ' + b.fml(S.vieM.du) + (S.vieM.au ? " jusqu'en " + b.fml(S.vieM.au) : ''));
    if (S.paye) L.push('salaire de ' + P0(S.paye) + " jusqu'à l'embauche");
    if (S.depart === 'jamais') L.push('pas de loyer');
    else if (S.depart || S.loyer != null)
      L.push('loyer de ' + P0(S.loyer == null ? S0.loyer : S.loyer) + ' dès ' + b.fml(S.depart || S0.depart));
    if (S.embauche || S.embaucheM)
      L.push('embauche à ' + P0(S.embauche || S0.embauche) + ' net' + (S.embaucheM ? ' en ' + b.fml(S.embaucheM) : ''));
    if (S.hausse != null) L.push(S.hausse ? 'train de vie +' + S.hausse + " % à l'embauche" : "même train de vie à l'embauche");
    if (S.achat > 0) L.push('achat de ' + P0(S.achat) + ' en ' + b.fml(S.achatM || NEO.M.cur));
    else if (S.achat < 0) L.push(P0(-S.achat) + ' reçus en ' + b.fml(S.achatM || NEO.M.cur));
    return maj(L.join(', ')) + '.';
  }
  function resume() {
    const L = F.map((f) => ({f, v: calcul(f).fin})).sort((a, b) => b.v - a.v),
      a = L[0],
      z = L[L.length - 1],
      b = B();
    if (F.length < 2) return 'Fin 2034, ce futur te mène à ' + P0(a.v) + '.';
    const T = L.filter((x) => !x.f.base),
      ref = calcul(F.find((f) => f.id === 'tenir')).fin,
      G = T.map((x) => ({f: x.f, e: x.v - ref})).sort((x, y) => Math.abs(y.e) - Math.abs(x.e))[0];
    return (
      'Fin 2034, <b>' +
      P0(a.v - z.v) +
      '</b> séparent ton meilleur futur du moins bon.' +
      (G && Math.abs(G.e) >= 1
        ? ' Ce qui pèse le plus ici\u00a0: «\u00a0' + b.esc(G.f.nom) + '\u00a0», ' + P(G.e, {signe: 1, rond: 1}) + '.'
        : '')
    );
  }
  function ecarts(f, i) {
    // d'où vient l'écart avec « tu tiens tes enveloppes », à cette date
    const c = calcul(f),
      r = REF,
      k = Math.round(i),
      s = (A) => {
        let x = 0;
        for (let q = 0; q < k; q++) x += A[q];
        return x;
      };
    if (k < 1 || c === r) return null;
    const rev = s(c.T.S) - s(r.T.S),
      ch = s(r.T.O) - s(c.T.O),
      tout = valeur(c, k) - valeur(r, k);
    return {rev, ch, vie: tout - rev - ch, tout};
  }

  /* ---------- la liste, triée en direct ---------- */
  const HL = 76;
  function liste() {
    const z = $('r-liste');
    if (!z) return;
    const b = B(),
      i = U.i,
      ref = valeur(REF, i),
      L = F.map((f) => ({f, v: valeur(calcul(f), i)})),
      O = L.slice().sort((x, y) => y.v - x.v || F.indexOf(x.f) - F.indexOf(y.f));
    if (z.childElementCount !== F.length || z._cle !== F.map((f) => f.id).join()) {
      z._cle = F.map((f) => f.id).join();
      z.innerHTML = F.map(
        (f) =>
          '<li data-id="' +
          b.esc(f.id) +
          '"><button type="button" class="r-l" data-act="r-choisir" data-id="' +
          b.esc(f.id) +
          '"><i></i><span class="r-n"><b></b><small></small></span><span class="r-v"><b></b><small></small></span></button></li>'
      ).join('');
    }
    z.style.height = F.length * HL + 'px';
    L.forEach((x) => {
      const li = z.querySelector('[data-id="' + CSS.escape(x.f.id) + '"]'),
        c = calcul(x.f),
        S = li.querySelectorAll('b,small'),
        rg = O.indexOf(x);
      li.style.transform = 'translateY(' + rg * HL + 'px)';
      li.querySelector('.r-l').classList.toggle('on', x.f.id === U.choisi);
      li.querySelector('.r-l').setAttribute('aria-pressed', String(x.f.id === U.choisi));
      li.querySelector('i').style.background = couleur(x.f);
      const d = x.v - ref,
        met = (n, h) => {
          if (n._h !== h) {
            n._h = h;
            n.innerHTML = h;
          }
        };
      met(S[0], b.esc(x.f.nom));
      met(
        S[1],
        c.sous ? b.plural(c.sous, 'mois', 'mois') + ' sous zéro' : c.k10 >= 0 ? '10 000 € en ' + b.fml(c.mois[c.k10]) : 'jamais sous zéro'
      );
      met(S[2], P0(x.v));
      met(S[3], x.f.id === 'tenir' ? 'repère' : Math.abs(d) < 0.5 ? 'pareil' : P(d, {signe: 1, rond: 1}));
      li.querySelector('.r-v').classList.toggle('neg', x.v < 0);
    });
  }
  function lire() {
    // la date et la liste suivent le curseur
    const d = $('r-date');
    if (!d) return;
    d.textContent = dateDe(U.i);
    liste();
    const s = $('r-scene');
    s.setAttribute('aria-valuemax', N());
    s.setAttribute('aria-valuenow', Math.round(U.i));
    s.setAttribute(
      'aria-valuetext',
      dateDe(U.i) + ' : ' + F.map((f) => f.nom + ' ' + (NEO.pref.discret ? 'montant caché' : B().eur0(valeur(calcul(f), U.i)))).join(', ')
    );
    ecoute.forEach((g) => g(U.i, U.choisi));
  }

  /* ---------- le réglage d'un futur ---------- */
  const MOIS_DEPART = 48;
  function panneau() {
    const z = $('r-regl');
    if (!z) return;
    const f = F.find((x) => x.id === U.choisi) || F[0],
      c = calcul(f),
      b = B(),
      S0 = b.simDefaut(NEO.M),
      S = Object.assign({}, S0, f.S),
      e = ecarts(f, U.i);
    const tuiles =
      '<dl class="n-cles r-cles"><div><dt>Fin 2034</dt><dd>' +
      P0(c.fin) +
      '</dd></div><div><dt>10 000 €</dt><dd class="r-mot">' +
      (c.k10 >= 0 ? b.fml(c.mois[c.k10]) : 'pas avant 2035') +
      '</dd></div><div><dt>Au plus bas</dt><dd>' +
      P0(c.V[c.bas]) +
      '<small>' +
      b.fml(c.mois[c.bas]) +
      '</small></dd></div><div><dt>Mois sous zéro</dt><dd>' +
      c.sous +
      '<small>sur ' +
      c.V.length +
      '</small></dd></div></dl>';
    let h = '<h3 style="--c:' + couleur(f) + '"><i></i>' + b.esc(f.nom) + '</h3><p class="n-note">' + reglages(f) + '</p>' + tuiles;
    if (e && Math.abs(e.tout) >= 1)
      h +=
        '<p class="r-pq">' +
        dateDe(U.i) +
        ', ' +
        P(e.tout, {signe: 1, rond: 1}) +
        ' par rapport à tes enveloppes tenues : ' +
        [
          ['revenus', e.rev],
          ['charges et achats', e.ch],
          ['vie courante', e.vie]
        ]
          .filter((x) => Math.abs(x[1]) >= 1)
          .map((x) => x[0] + ' ' + P(x[1], {signe: 1, rond: 1}))
          .join(', ') +
        '.</p>';
    if (f.base)
      h +=
        '<div class="d-boutons">' +
        (F.length < MAX ? '<button type="button" class="d-bt fort" data-act="r-copier"><span>Partir de ce futur</span></button>' : '') +
        (f.id !== 'tenir' ? '<button type="button" class="d-bt" data-act="r-retirer">Retirer</button>' : '') +
        '</div>';
    else {
      const g = (k, nom, a, z2, p, v, dit) =>
        '<label class="r-g"><span>' +
        nom +
        '</span><output id="r-o-' +
        k +
        '">' +
        dit +
        '</output><input type="range" data-k="' +
        k +
        '" min="' +
        a +
        '" max="' +
        z2 +
        '" step="' +
        p +
        '" value="' +
        v +
        '" style="--k:' +
        (((v - a) / (z2 - a)) * 100).toFixed(1) +
        '%"></label>';
      const kd = S.depart === 'jamais' ? MOIS_DEPART : bor(ecartMois(NEO.M.cur, S.depart), 0, MOIS_DEPART - 1);
      h +=
        '<div class="r-gs"><label class="r-g r-nom"><span>Son nom</span><input type="text" id="r-nom" maxlength="48" value="' +
        b.esc(f.nom) +
        '"></label>' +
        '<div class="w-duree r-vie" role="group" aria-label="Vie courante"><button type="button" data-act="r-vie" data-v="env" class="' +
        (f.S.vie === null ? '' : 'on') +
        '">Une somme</button><button type="button" data-act="r-vie" data-v="reel" class="' +
        (f.S.vie === null ? 'on' : '') +
        '">Mon rythme actuel</button></div>' +
        (f.S.vie === null ? '' : g('vie', 'Vie courante par mois', 150, 1000, 10, Math.round(S.vie), P0(S.vie))) +
        g('extra', 'Revenu en plus par mois', 0, 800, 10, S.extra, P0(S.extra)) +
        g('depart', 'Ton logement', 0, MOIS_DEPART, 1, kd, ditDepart(S.depart)) +
        (S.depart === 'jamais' ? '' : g('loyer', 'Ta part de loyer', 0, 800, 10, S.loyer, P0(S.loyer))) +
        g('embauche', "Salaire net à l'embauche", 1200, 3500, 50, S.embauche, P0(S.embauche)) +
        g('hausse', "Train de vie à l'embauche", 0, 100, 5, S.hausse, '+' + S.hausse + ' %') +
        g('achat', 'Un achat', 0, 5000, 50, S.achat, P0(S.achat)) +
        (S.achat ? g('achatM', 'Quand', 0, 36, 1, bor(ecartMois(NEO.M.cur, S.achatM), 0, 36), b.fml(S.achatM)) : '') +
        '</div>' +
        '<div class="d-boutons">' +
        (F.length < MAX ? '<button type="button" class="d-bt" data-act="r-copier"><span>Dupliquer</span></button>' : '') +
        '<button type="button" class="d-bt" data-act="r-retirer">Retirer</button></div>';
    }
    z.innerHTML = h;
  }
  const ecartMois = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const ditDepart = (d) => (d === 'jamais' ? 'pas avant 2035' : 'dès ' + B().fml(d));
  function reglerChamp(k, v) {
    const f = F.find((x) => x.id === U.choisi),
      b = B();
    if (!f || f.base) return;
    let dit;
    if (k === 'depart') {
      f.S.depart = v >= MOIS_DEPART ? 'jamais' : plusMois(v);
      dit = ditDepart(f.S.depart);
    } else if (k === 'achatM') {
      f.S.achatM = plusMois(v);
      dit = b.fml(f.S.achatM);
    } else {
      f.S[k] = v;
      dit = k === 'hausse' ? '+' + v + ' %' : P0(v);
      if (k === 'achat' && v && !f.S.achatM) f.S.achatM = plusMois(1);
    }
    const o = $('r-o-' + k);
    if (o) o.innerHTML = dit;
    changer(true);
  }
  function ajout() {
    const z = $('r-ajout');
    if (!z) return;
    const L = IDEES.filter((x) => !F.some((f) => f.id === x.id));
    z.hidden = F.length >= MAX || !L.length;
    z.innerHTML =
      '<h3>Ajouter un futur</h3><div class="d-pre">' +
      L.map((x) => '<button type="button" class="d-mod" data-act="r-ajouter" data-id="' + x.id + '">' + x.nom + '</button>').join('') +
      '</div>';
  }

  /* ---------- le prisme et ses rayons ---------- */
  const X0 = () => (U.L >= 760 ? 0.17 : 0.2) * U.L,
    DR = () => (U.L >= 760 ? 232 : 12),
    HA = 26,
    BA = 30,
    COTE = () => bor(U.H * 0.2, 74, 118);
  const xs = (i) => X0() + COTE() * 0.25 + (i / ech.n) * (U.L - DR() - X0() - COTE() * 0.25),
    ys = (v) => HA + ((ech.hi - v) / (ech.hi - ech.lo)) * (U.H - HA - BA);
  const iDe = (px) => bor((px - xs(0)) / (xs(1) - xs(0)), 0, N());
  function viser() {
    // l'échelle suit la durée et les futurs affichés
    const n = N();
    let lo = 0,
      hi = NEO.M.solde;
    F.forEach((f) => {
      const V = calcul(f).V;
      for (let k = 0; k < n; k++) {
        lo = Math.min(lo, V[k]);
        hi = Math.max(hi, V[k]);
      }
    });
    const m = (hi - lo) * 0.05;
    but = {lo: lo - Math.max(m, (hi - lo) * 0.07), hi: hi + m, n};
  }
  // un trait net dans un halo qui s'éteint doucement
  const HALO = [
      [64, 0.01],
      [50, 0.012],
      [38, 0.016],
      [28, 0.022],
      [20, 0.032],
      [13, 0.05],
      [8, 0.1],
      [4.6, 0.28],
      [2.8, 1]
    ],
    HALO2 = [
      [34, 0.01],
      [25, 0.014],
      [17, 0.022],
      [11, 0.04],
      [7, 0.075],
      [4, 0.22],
      [2, 1]
    ];
  const lueur = {};
  function eclat(c) {
    if (lueur[c]) return lueur[c];
    const k = document.createElement('canvas');
    k.width = k.height = 48;
    const g = k.getContext('2d'),
      r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.18, c);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.globalAlpha = 0.95;
    g.fillRect(0, 0, 48, 48);
    return (lueur[c] = k);
  }
  function chemin(c, V, a, z) {
    // d'un mois à l'autre, en ligne droite : aucune courbe inventée
    c.beginPath();
    c.moveTo(xs(a), ys(valeur(V, a)));
    for (let k = Math.floor(a) + 1; k < z; k++) c.lineTo(xs(k), ys(valeur(V, k)));
    c.lineTo(xs(z), ys(valeur(V, z)));
  }
  const F1 = '600 14px Instrument, system-ui, sans-serif',
    PALE = [
      [9, 0.03],
      [5, 0.06],
      [1.8, 0.62]
    ],
    rang = () => F.slice().sort((p, q) => (p.id === U.choisi) - (q.id === U.choisi)),
    // l'ouverture : d'abord ton vrai solde jusqu'au prisme, puis les futurs qui en sortent
    lumieres = () => {
      const lz = bor((U.lum - 0.24) / 0.76, 0, 1),
        e = lz * lz * (3 - 2 * lz);
      return {l0: bor(U.lum / 0.24, 0, 1), lz, e, bout: N() * e};
    };

  /* Trois couches, chacune peinte une seule fois : le fond (échelle, dates, prisme), les rayons vifs et les rayons pâles.
     Les rayons sont larges et lumineux, bien trop lourds pour être repeints à chaque image : ils sont peints à l'échelle d'arrivée,
     puis recopiés de part et d'autre du curseur, étirés quand l'échelle glisse, dévoilés à l'ouverture. */
  const FIGES = {fond: null, vif: null, pale: null, cles: {}, change: 0};
  const police = () => (document.fonts && document.fonts.status) || '';
  function figer(qui, cle, peindre) {
    let v = FIGES[qui];
    const neuve = !v;
    if (neuve) v = FIGES[qui] = document.createElement('canvas');
    if (v.width !== cv.width || v.height !== cv.height) {
      v.width = cv.width;
      v.height = cv.height;
      FIGES.cles[qui] = '';
    }
    if (FIGES.cles[qui] === cle) return v;
    FIGES.cles[qui] = cle;
    const g = v.getContext('2d');
    g.setTransform(U.d, 0, 0, U.d, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, U.L, U.H);
    peindre(g);
    return v;
  }
  // l'échelle, les dates, ce qui arrive en chemin, et le prisme
  function fond(c) {
    const n = N(),
      b = B(),
      montre = !NEO.pref.discret,
      z0 = ys(0),
      xd = U.L - DR(),
      cote = COTE(),
      yn = ys(NEO.M.solde),
      x1 = xs(0);
    c.font = F1;
    c.textBaseline = 'middle';
    // sous zéro, et l'échelle
    if (z0 < U.H - BA) {
      const g = c.createLinearGradient(0, z0, 0, U.H - BA);
      g.addColorStop(0, 'rgba(255,110,90,.20)');
      g.addColorStop(1, 'rgba(255,110,90,.05)');
      c.fillStyle = g;
      c.fillRect(0, z0, U.L, U.H - BA - z0);
    }
    const pas = [200, 500, 1000, 2000, 5000, 10000, 20000, 50000].find((q) => (ech.hi - ech.lo) / q <= 6) || 1e5;
    c.textAlign = 'left';
    for (let v = Math.ceil(ech.lo / pas) * pas; v <= ech.hi; v += pas) {
      const y = ys(v);
      c.fillStyle = v ? 'rgba(210,205,235,.11)' : 'rgba(255,255,255,.5)';
      c.fillRect(0, y, U.L, v ? 1 : 1.5);
      if ((v && montre && y > 14 && y < U.H - BA - 6 && Math.abs(y - yn) > cote * 0.62) || (v && montre && U.L >= 760)) {
        c.fillStyle = 'rgba(206,202,220,.85)';
        c.fillText(b.eur0(v), 8, y - 10);
      }
    }
    if (z0 > 20 && z0 < U.H - BA - 6) {
      c.textAlign = 'right';
      c.fillStyle = 'rgba(245,244,250,.9)';
      c.fillText('0 €', U.L - 8, z0 - 10);
    }
    // le temps, en bas
    c.fillStyle = 'rgba(206,202,220,.95)';
    c.textAlign = 'center';
    const A = [];
    REF.mois.forEach((m, q) => {
      if (q < n && (n <= 12 ? q % 3 === 2 : n <= 36 ? q % 6 === 5 || q === 5 : m.slice(5) === '01'))
        A.push([q + (n > 36 ? 0 : 1), n <= 36 ? (b.fjs ? b.MOIS[+m.slice(5) - 1] + ' ' + m.slice(2, 4) : m) : m.slice(0, 4)]);
    });
    let dx = -99;
    A.forEach((a) => {
      const x = xs(a[0]);
      if (x < x1 + cote * 0.3 || x > xd - 4 || x - dx < 46) return;
      dx = x;
      c.fillStyle = 'rgba(210,205,235,.10)';
      c.fillRect(x, HA, 1, U.H - HA - BA);
      c.fillStyle = 'rgba(206,202,220,.95)';
      c.fillText(a[1], x, U.H - BA / 2 + 1);
    });
    // ce qui arrive en chemin : dettes finies, embauche
    c.textAlign = 'left';
    etapes().forEach((s, q) => {
      const k = REF.mois.indexOf(s.m);
      if (k < 0 || k + 1 > n) return;
      const x = xs(k + (s.debut ? 0 : 1)),
        y = HA + 6 + (q % 2) * 21,
        l = c.measureText(s.nom).width,
        g = x + l + 14 > U.L - (DR() > 100 ? 0 : 4);
      c.fillStyle = 'rgba(255,255,255,.22)';
      c.fillRect(x, y - 6, 1, U.H - BA - y + 6);
      c.textAlign = g ? 'right' : 'left';
      c.fillStyle = 'rgba(229,226,238,.92)';
      c.fillText(s.nom, x + (g ? -7 : 7), y);
    });
  }
  // ton vrai solde des douze derniers mois, puis les futurs. « vif » : avant le curseur ; sinon, après. « vite » : sans les grands halos, pendant un réglage
  function rayons(c, vif, vite) {
    const T = NEO.T,
      xi = X0() - COTE() * 0.25,
      yn = ys(NEO.M.solde),
      xp = (d) => (d / 365) * xi,
      passes = (L) => (vite ? L.filter((q) => q[0] < 15) : L);
    c.globalCompositeOperation = 'lighter';
    c.lineJoin = c.lineCap = 'round';
    if (vif) {
      c.beginPath();
      for (let d = 0; d <= 365; d += 3) {
        const v = T.A[Math.max(0, T.auj - 365 + d)],
          w = 1 - bor((d - 340) / 25, 0, 1);
        c.lineTo(xp(d), ys(v * w + NEO.M.solde * (1 - w)));
      }
      c.lineTo(xi, yn);
      passes([
        [30, 0.014],
        [21, 0.022],
        [14, 0.036],
        [8, 0.075],
        [3.8, 0.3],
        [1.8, 0.95]
      ]).forEach((s) => {
        c.lineWidth = s[0];
        c.strokeStyle = 'rgba(247,245,252,' + s[1] + ')';
        c.stroke();
      });
    }
    rang().forEach((f) => {
      const on = f.id === U.choisi;
      c.strokeStyle = couleur(f);
      chemin(c, calcul(f), 0, N());
      passes(vif ? (on ? HALO : HALO2) : PALE).forEach((q) => {
        c.lineWidth = q[0];
        c.globalAlpha = q[1] * (on ? 1 : 0.62);
        c.stroke();
      });
    });
    c.globalAlpha = 1;
  }
  // recopier une couche de rayons entre deux dates, à l'échelle du moment
  function poser(c, v, de, a) {
    const d = U.d,
      h = cv.height,
      HH = U.H - HA - BA,
      k = (but.hi - but.lo) / (ech.hi - ech.lo),
      y = (HA + ((ech.hi - but.hi) * HH) / (ech.hi - ech.lo) - HA * k) * d,
      x1 = xs(0) * d,
      kx = but.n / ech.n, // un mois à l'écran, contre un mois peint
      net = k === 1 && kx === 1,
      p = net ? Math.round(de * d) : de * d,
      q = net ? Math.round(a * d) : a * d;
    // à gauche du prisme, ton passé : seule la hauteur change d'échelle
    const g = Math.min(q, x1);
    if (g > p) c.drawImage(v, p, 0, g - p, h, p, net ? 0 : y, g - p, h * k);
    const m = Math.max(p, x1);
    if (q > m) {
      const s0 = x1 + (m - x1) / kx,
        s1 = Math.min(cv.width, x1 + (q - x1) / kx);
      if (s1 > s0) c.drawImage(v, s0, 0, s1 - s0, h, m, net ? 0 : y, (s1 - s0) * kx, h * k);
    }
  }
  function prisme(c, l0) {
    // aujourd'hui
    const cote = COTE(),
      x0 = X0(),
      yn = ys(NEO.M.solde),
      x1 = xs(0),
      xi = x0 - cote * 0.25,
      yh = yn - cote * 0.5,
      yb = yn + cote * 0.37,
      tri = () => {
        c.beginPath();
        c.moveTo(x0, yh);
        c.lineTo(x0 + cote * 0.5, yb);
        c.lineTo(x0 - cote * 0.5, yb);
        c.closePath();
      };
    c.globalAlpha = 1;
    c.lineJoin = c.lineCap = 'round';
    c.save();
    tri();
    c.clip();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(22,19,51,.72)';
    c.fill();
    c.globalCompositeOperation = 'lighter';
    const gp = c.createLinearGradient(x0 - cote * 0.5, yh, x0 + cote * 0.5, yb);
    gp.addColorStop(0, 'rgba(229,225,247,.30)');
    gp.addColorStop(0.5, 'rgba(184,175,223,.06)');
    gp.addColorStop(1, 'rgba(219,213,243,.26)');
    c.fillStyle = gp;
    c.fill();
    if (l0 >= 1) {
      const m = F.length;
      F.forEach((f, q) => {
        const d = (q - (m - 1) / 2) / Math.max(1, m),
          g = c.createLinearGradient(xi, 0, x1, 0);
        g.addColorStop(0, 'rgba(255,255,255,.85)');
        g.addColorStop(1, couleur(f));
        c.fillStyle = g;
        c.globalAlpha = 0.55;
        c.beginPath();
        c.moveTo(xi, yn - 1);
        c.quadraticCurveTo(x0, yn + d * cote * 0.34, x1, yn);
        c.quadraticCurveTo(x0, yn + d * cote * 0.34 + 4, xi, yn + 1);
        c.closePath();
        c.fill();
      });
      c.globalAlpha = 1;
    }
    c.restore();
    c.globalCompositeOperation = 'source-over';
    tri();
    c.strokeStyle = 'rgba(225,246,255,.85)';
    c.lineWidth = 1.6;
    c.stroke();
    c.beginPath();
    c.moveTo(x0, yh + 5);
    c.lineTo(x0 - cote * 0.42, yb - 5);
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 3;
    c.stroke();
  }
  function dessiner(ms, dt) {
    if (!ctx || !U.L || !REF) return false;
    const c = ctx,
      k = NEO.reduit ? 1 : 1 - Math.exp(-dt * 6),
      n = N(),
      b = B(),
      montre = !NEO.pref.discret;
    let bouge = false;
    ['lo', 'hi', 'n'].forEach((q) => {
      const d = but[q] - ech[q];
      if (Math.abs(d) > Math.abs(but.hi - but.lo) * 0.0004 && Math.abs(d) > 0.004) {
        ech[q] += d * k;
        bouge = true;
      } else ech[q] = but[q];
    });
    if (U.lum < 1) {
      U.lum = NEO.reduit ? 1 : Math.min(1, U.lum + dt / 2.6);
      bouge = true;
    }
    const {l0, lz, e, bout} = lumieres(),
      curs = Math.min(U.i, bout),
      w = cv.width,
      h = cv.height;
    // les rayons, à l'échelle d'arrivée : repeints seulement quand un futur, un réglage ou la taille a changé
    const quoi = [but.lo, but.hi, but.n, U.L, U.H, U.d, NEO.M.maj || 0, F.map((f) => f.id + JSON.stringify(f.S)).join(), U.choisi].join(
      '|'
    );
    if (FIGES.quoi !== quoi || FIGES.M !== NEO.M) {
      // un réglage qui glisse sous le doigt : d'abord sans les grands halos, puis en entier dès qu'il s'arrête
      FIGES.vite = !NEO.reduit && ms - FIGES.change < 400;
      FIGES.change = ms;
      FIGES.quoi = quoi;
      FIGES.M = NEO.M;
      FIGES.tour = (FIGES.tour || 0) + 1;
    } else if (FIGES.vite && ms - FIGES.change > 260) {
      FIGES.vite = false;
      FIGES.tour++;
    }
    const cle = FIGES.tour + (FIGES.vite ? 'v' : ''),
      vraie = ech,
      peintre = (vif) => (g) => {
        ech = but;
        try {
          rayons(g, vif, FIGES.vite);
        } finally {
          ech = vraie;
        }
      };
    // le fond suit l'échelle : peint directement tant qu'elle glisse, recopié ensuite
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    if (ech.lo !== but.lo || ech.hi !== but.hi || ech.n !== but.n) {
      c.setTransform(U.d, 0, 0, U.d, 0, 0);
      fond(c);
      c.setTransform(1, 0, 0, 1, 0, 0);
    } else c.drawImage(figer('fond', cle.replace('v', '') + '|' + montre + police(), fond), 0, 0);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 1;
    const xi = X0() - COTE() * 0.25,
      x1 = xs(0),
      xc = e > 0 ? xs(curs) : xi * l0;
    if (xc > 0) poser(c, figer('vif', cle, peintre(true)), 0, xc);
    if (e > 0 && bout - curs > 0.02) poser(c, figer('pale', cle, peintre(false)), xs(curs), xs(bout));
    // les rayons pâles se préparent quand personne ne touche : le premier geste ne les attend pas
    else if (lz >= 1 && !FIGES.vite && !NEO.reduit && performance.now() - touche > 500) figer('pale', cle, peintre(false));
    // ce qui vit : les éclats qui filent le long des rayons
    c.setTransform(U.d, 0, 0, U.d, 0, 0);
    const O = rang();
    if (e > 0)
      O.forEach((f) => {
        const V = calcul(f),
          col = couleur(f),
          on = f.id === U.choisi,
          a = on ? 1 : 0.62;
        if (!NEO.reduit)
          for (let q = 0; q < 6; q++) {
            const u = ((ms * 0.000045 + q / 6 + F.indexOf(f) * 0.031) % 1) * bout,
              r = on ? 7 : 5;
            c.globalAlpha = 0.6 * a * bor((u / n) * 10, 0, 1);
            c.drawImage(eclat(col), xs(u) - r, ys(valeur(V, u)) - r, 2 * r, 2 * r);
          }
        if (V.k10 >= 0 && V.k10 + 1 <= bout) {
          const x = xs(V.k10 + 1),
            y = ys(V.V[V.k10]);
          c.globalCompositeOperation = 'source-over';
          c.globalAlpha = a;
          c.fillStyle = '#0b0a1c';
          c.strokeStyle = col;
          c.lineJoin = c.lineCap = 'round';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x, y - 6);
          c.lineTo(x + 6, y);
          c.lineTo(x, y + 6);
          c.lineTo(x - 6, y);
          c.closePath();
          c.fill();
          c.stroke();
          c.globalCompositeOperation = 'lighter';
        }
      });
    prisme(c, l0);
    if (l0 >= 1) {
      const yn = ys(NEO.M.solde),
        r = 15 + Math.sin(ms / 400) * 1.5;
      c.globalCompositeOperation = 'lighter';
      c.drawImage(eclat('#ffffff'), x1 - r, yn - r, 2 * r, 2 * r);
      c.globalCompositeOperation = 'source-over';
    }
    // le curseur, un point par futur, et leurs valeurs à droite sur ordinateur
    if (lz >= 1) {
      const x = xs(U.i),
        xd = U.L - DR();
      c.font = F1;
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.fillRect(x - 0.75, HA - 10, 1.5, U.H - HA - BA + 10);
      O.forEach((f) => {
        const y = ys(valeur(calcul(f), U.i)),
          on = f.id === U.choisi;
        c.fillStyle = '#0b0a1c';
        c.beginPath();
        c.arc(x, y, on ? 9 : 7, 0, 7);
        c.fill();
        c.fillStyle = couleur(f);
        c.beginPath();
        c.arc(x, y, on ? 6.5 : 4.8, 0, 7);
        c.fill();
      });
      if (DR() > 100) {
        const L = F.map((f) => ({f, v: valeur(calcul(f), U.i)}))
          .map((q) => Object.assign(q, {y: ys(q.v)}))
          .sort((p, q) => p.y - q.y);
        for (let q = 1; q < L.length; q++) L[q].y = Math.max(L[q].y, L[q - 1].y + 46);
        const tr = L[L.length - 1].y - (U.H - BA - 22);
        if (tr > 0)
          L.forEach((q) => {
            q.y -= tr;
          });
        c.textAlign = 'left';
        const gx = Math.min(x, xd) + 20;
        L.forEach((q) => {
          const on = q.f.id === U.choisi;
          c.font = (on ? '750 19px' : '650 16px') + ' Instrument, system-ui, sans-serif';
          c.lineWidth = 5;
          c.strokeStyle = 'rgba(11,9,25,.9)';
          const s = montre ? b.eur0(q.v) : '•••',
            nm = q.f.nom.length > 25 ? q.f.nom.slice(0, 24) + '…' : q.f.nom;
          c.strokeText(s, gx, q.y - 2);
          c.fillStyle = on ? '#fff' : '#e2e0ec';
          c.fillText(s, gx, q.y - 2);
          c.font = F1;
          c.strokeText(nm, gx, q.y + 17);
          c.fillStyle = couleur(q.f);
          c.fillText(nm, gx, q.y + 17);
        });
        c.font = F1;
      }
    }
    return bouge;
  }
  function image(ms) {
    boucle = 0;
    if (!U.visible || NEO.espace !== 'futur' || document.hidden) return;
    // pendant un défilement, la scène garde sa dernière image : le doigt d'abord
    if (NEO.enDefil()) {
      dernier = ms;
      boucle = requestAnimationFrame(image);
      return;
    }
    const dt = Math.min(0.05, (ms - dernier) / 1000 || 0.016),
      calme = performance.now() - touche;
    if (ms - dernier < (calme > 2500 && !U.joue && U.lum >= 1 ? 30 : 15)) {
      boucle = requestAnimationFrame(image);
      return;
    }
    dernier = ms;
    if (U.joue && U.lum >= 1) {
      const n = N(),
        av = Math.round(U.i);
      U.i = Math.min(n, U.i + (dt * n) / 9);
      if (U.i >= n) jouer(false);
      if (Math.round(U.i) !== av || !U.joue) lire();
    }
    const b = dessiner(ms, dt);
    // personne ne la touche : elle garde sa dernière image, et la batterie
    if ((!NEO.reduit && calme < 40000) || b || U.joue) boucle = requestAnimationFrame(image);
  }
  function veiller() {
    touche = performance.now();
    if (!boucle && U.visible && NEO.espace === 'futur' && !document.hidden) {
      dernier = performance.now() - 16;
      boucle = requestAnimationFrame(image);
    }
  }
  function jouer(v) {
    U.joue = v ? 1 : 0;
    if (v && U.i >= N() - 0.5) U.i = 0;
    const q = $('r-jouer');
    if (q) {
      q.innerHTML = NEO.svg(v ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M7 4.500l12.500 7.500L7 19.500z" fill="currentColor"/>', 24);
      q.setAttribute('aria-label', v ? 'Arrêter le temps' : 'Lancer le temps');
    }
    if (!v) {
      lire();
      panneau();
    }
    veiller();
  }

  /* ---------- l'écran ---------- */
  function changer(doux) {
    // un futur a changé : tout se recalcule, l'échelle glisse
    viser();
    U.i = Math.min(U.i, N());
    lire();
    $('r-phrase').innerHTML = resume();
    ajout();
    if (!doux) panneau();
    garder();
    veiller();
    if (NEO.reduit) dessiner(0, 1);
  }
  function rendre(n) {
    if (el !== n || !n._pret) {
      el = n;
      n._pret = true;
      if (!F.length) charger();
      n.innerHTML =
        '<div class="n-carte r-carte"><header><h2>Futurs parallèles</h2><p class="w-phrase" id="r-phrase"></p></header><div class="r-tete"><button type="button" class="r-jouer" id="r-jouer" data-act="r-jouer"></button><b id="r-date" aria-live="off"></b><div class="w-duree" role="group" aria-label="Durée" id="r-duree"></div></div>' +
        '<div class="r-scene" id="r-scene" tabindex="0" role="slider" aria-label="Date" aria-valuemin="0"><canvas id="r-cv" aria-hidden="true"></canvas></div><p class="r-cle"><span><i class="r-bl"></i>ton vrai solde, 12 derniers mois</span><span><i class="r-lo"></i>10 000 € atteints</span></p>' +
        '<div class="r-g1"><ol class="r-liste" id="r-liste"></ol><div class="r-ajout" id="r-ajout"></div></div><div class="r-regl" id="r-regl"></div></div>';
      cv = $('r-cv');
      ctx = cv.getContext('2d');
      U.lum = NEO.reduit ? 1 : 0;
      gestes();
      if ('IntersectionObserver' in window)
        new IntersectionObserver(
          (L) => {
            U.visible = L[L.length - 1].isIntersecting;
            veiller();
          },
          {rootMargin: '40px'}
        ).observe($('r-scene'));
      else U.visible = true;
      if ('ResizeObserver' in window)
        new ResizeObserver(() => {
          mesurer();
          veiller();
          if (NEO.reduit) dessiner(0, 1);
        }).observe($('r-scene'));
    }
    if (M0 !== NEO.M) {
      M0 = NEO.M;
      MEMO = {};
      REF = calcul({S: {}});
      U.i = U.i == null ? N() : Math.min(U.i, NEO.M.traj.months.length);
      if (U.i > N()) U.duree = 0;
    }
    if (!F.some((f) => f.id === U.choisi)) U.choisi = 'tenir';
    durees();
    mesurer();
    viser();
    if (ech.hi === 1) ech = Object.assign({}, but);
    $('r-phrase').innerHTML = resume();
    ajout();
    panneau();
    jouer(false);
    lire();
    veiller();
    if (NEO.reduit) dessiner(0, 1);
  }
  function durees() {
    $('r-duree').innerHTML = DUREES.map(
      (d) =>
        '<button type="button" data-act="r-duree" data-n="' +
        d[0] +
        '" class="' +
        (U.duree === d[0] ? 'on' : '') +
        '" aria-pressed="' +
        (U.duree === d[0]) +
        '">' +
        d[1] +
        '</button>'
    ).join('');
  }
  function mesurer() {
    const z = $('r-scene');
    if (!z || !z.clientWidth || !z.clientHeight) return;
    U.L = z.clientWidth;
    U.H = z.clientHeight;
    U.d = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(U.L * U.d),
      h = Math.round(U.H * U.d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
  }
  function gestes() {
    const z = $('r-scene');
    let pris = false;
    const poser = (ev) => {
      const i = Math.round(iDe(ev.clientX - z.getBoundingClientRect().left));
      if (i !== U.i) {
        U.i = i;
        lire();
        veiller();
        if (NEO.reduit) dessiner(0, 1);
      }
    };
    z.addEventListener('pointerdown', (ev) => {
      pris = true;
      if (U.joue) jouer(false);
      z.setPointerCapture(ev.pointerId);
      poser(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (pris) poser(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        if (pris) {
          pris = false;
          panneau();
        }
      })
    );
    z.addEventListener('keydown', (ev) => {
      const n = N(),
        d = {ArrowRight: 1, ArrowLeft: -1, PageUp: 12, PageDown: -12}[ev.key];
      if (ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        jouer(!U.joue);
        return;
      }
      if (d || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        ev.stopPropagation();
        if (U.joue) jouer(false);
        U.i = d ? bor(Math.round(U.i) + d, 0, n) : ev.key === 'Home' ? 0 : n;
        lire();
        veiller();
        if (NEO.reduit) dessiner(0, 1);
      }
    });
    const g = $('r-regl');
    let att = 0;
    g.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.id === 'r-nom') {
        const f = F.find((x) => x.id === U.choisi);
        f.nom = t.value.slice(0, 48) || 'Mon futur';
        liste();
        garder();
        return;
      }
      if (t.dataset.k) {
        t.style.setProperty('--k', (((t.value - t.min) / (t.max - t.min)) * 100).toFixed(1) + '%');
        cancelAnimationFrame(att);
        att = requestAnimationFrame(() => reglerChamp(t.dataset.k, +t.value));
      }
    });
    g.addEventListener('change', (ev) => {
      if (ev.target.dataset.k)
        requestAnimationFrame(() => {
          const k = ev.target.dataset.k;
          panneau();
          const r = g.querySelector('[data-k="' + k + '"]');
          if (r) r.focus({preventScroll: true});
        });
    });
  }
  function etapes() {
    // lues dans tes échéances et ton profil
    const D = B()
        .dues(NEO.M, 'dette')
        .map((x) => x.d.slice(0, 7)),
      L = [];
    if (D.length) L.push({m: D[D.length - 1], nom: 'dettes finies'});
    L.push({m: REF.T.hireM, nom: 'embauche', debut: 1});
    return L;
  }
  const nouvelId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  function ajouter(id) {
    const x = IDEES.find((q) => q.id === id);
    if (!x || F.length >= MAX || F.some((f) => f.id === id)) return;
    F.push({id: x.id, nom: x.nom, S: x.S()});
    U.choisi = x.id;
    changer();
  }
  function accueillir(x) {
    // un futur né d'une question : le même s'il existe déjà, sinon un nouveau rayon
    const f = F.find((q) => JSON.stringify(q.S) === JSON.stringify(x.S));
    if (f) {
      U.choisi = f.id;
      if (el) changer();
      return;
    }
    if (F.length >= MAX) {
      B().toast('Tu as déjà ' + MAX + ' futurs. Retires-en un, puis redemande-moi.');
      return;
    }
    const g = {id: nouvelId(), nom: x.nom || 'Mon futur', S: x.S};
    F.push(g);
    U.choisi = g.id;
    if (el) changer();
    else garder();
  }
  Object.assign(NEO.ACTES, {
    'r-duree': (b) => {
      U.duree = +b.dataset.n;
      U.i = N();
      durees();
      const q = document.querySelector('#r-duree [data-n="' + U.duree + '"]');
      if (q) q.focus({preventScroll: true});
      changer();
    },
    'r-jouer': () => jouer(!U.joue),
    'r-choisir': (b) => {
      U.choisi = b.dataset.id;
      liste();
      panneau();
      ecoute.forEach((g) => g(U.i, U.choisi));
      veiller();
      if (NEO.reduit) dessiner(0, 1);
    },
    'r-ajouter': (b) => ajouter(b.dataset.id),
    'r-copier': () => {
      if (F.length >= MAX) return;
      const f = F.find((x) => x.id === U.choisi),
        g = {id: nouvelId(), nom: 'Mon futur', S: Object.assign({}, f.S)};
      F.push(g);
      U.choisi = g.id;
      changer();
    },
    'r-retirer': () => {
      const f = F.find((x) => x.id === U.choisi);
      if (!f || f.id === 'tenir') return;
      F = F.filter((x) => x !== f);
      U.choisi = 'tenir';
      changer();
    },
    'r-vie': (b) => {
      const f = F.find((x) => x.id === U.choisi);
      if (!f || f.base) return;
      if (b.dataset.v === 'reel') f.S.vie = null;
      else if (f.S.vie === null) delete f.S.vie;
      changer();
    },
    futurs: (b) => {
      const id = b && b.dataset.id,
        s = b && b.dataset.s;
      NEO.fermer(() => {
        if (NEO.espace !== 'futur') NEO.aller('futur');
        if (!F.length) charger();
        if (id) ajouter(id);
        if (s) accueillir(JSON.parse(s));
        NEO.sommaire.aller('futurs');
      });
    }
  });
  NEO.module('futur', {id: 'futurs', ordre: 10, large: 1, haut: 1300, rendre});
  // des futurs changés sur un autre appareil arrivent : je relis la liste, sauf si tu es en train d'y toucher ici
  if (API() && API().REG)
    API().REG.surArrivee.push(() => {
      if (!F.length || garde) return;
      charger();
      if (F.length) NEO.salir('futur', 'futurs');
    });
  NEO.futurs = {
    dire: reglages,
    etat: U,
    liste: () => {
      if (!F.length) charger();
      return F;
    },
    calcul,
    valeur,
    couleur,
    ajouter,
    accueillir: (x) => {
      if (!F.length) charger();
      accueillir(x);
      return U.choisi;
    },
    sur: (f) => ecoute.push(f),
    ecarts,
    poser: (i) => {
      U.i = bor(i, 0, NEO.M.traj.months.length);
      if (el && REF) {
        if (U.i > N()) {
          U.duree = 0;
          durees();
          viser();
        }
        lire();
        veiller();
        if (NEO.reduit) dessiner(0, 1);
      }
    },
    champ: reglerChamp,
    choisir: (id) => {
      U.choisi = id;
      if (el) {
        liste();
        panneau();
      }
    },
    image: (ms) => {
      U.lum = 1;
      ech = Object.assign({}, but);
      dessiner(ms, 1);
    }
  };
})();
