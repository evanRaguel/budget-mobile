'use strict';
/* La rue des gains : chaque piste d'argent est une boutique au rez-de-chaussée d'un immeuble. Un étage vaut 100 € par an, la part
   allumée de l'enseigne est la chance de réussir, et plus on s'éloigne de chez toi, plus la piste demande de temps.
   Rien n'est décoratif : une enseigne s'éteint quand sa date limite passe, et l'or devant ta porte est l'argent vraiment arrivé.
   Le dessin est dans neo/maquette.js, comme pour la ville de « Futur ». */
(function () {
  const NEO = window.NEO,
    V2 = window.VILLE,
    MA = window.MAQUETTE,
    B = () => window.BUDGET,
    PT = () => window.PISTES,
    $ = (id) => document.getElementById(id);
  if (!NEO || !MA || !window.PISTES) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    NB = '\u00a0',
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, k) => a + (b - a) * k,
    RAD = Math.PI / 180,
    GWADA = [16.25, -61.55],
    JMAX = 180;
  const lisse = (a, b, x) => {
    const t = bor((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const ORDRE = ['rh', 'abonnement', 'banque', 'telephone', 'voiture', 'logement', 'aides'];
  const DESSIN = {
    banque: '<path d="M4 9l8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16"/>',
    telephone: '<path d="M12 9v12M8 21h8M8.500 5.500a5 5 0 000 7M15.500 5.500a5 5 0 010 7"/><circle cx="12" cy="9" r="1.4"/>',
    voiture: '<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16"/><circle cx="7.500" cy="16.500" r="1.8"/><circle cx="16.500" cy="16.500" r="1.8"/>',
    logement: '<path d="M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6"/>',
    abonnement: '<circle cx="7" cy="17" r="2.6"/><circle cx="17" cy="15" r="2.6"/><path d="M9.600 17V6l10-2v11"/>',
    rh: '<path d="M5 21V4h9v17M14 10h5v11M8 8h3M8 12h3M8 16h3M3 21h18"/>',
    aides:
      '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500"/><path d="M6.300 6.300l3.200 3.200M14.500 14.500l3.200 3.200M17.700 6.300l-3.200 3.200M9.500 14.500l-3.200 3.200"/>'
  };
  const TEMPS = (m) => (m >= 60 ? Math.floor(m / 60) + NB + 'h' + (m % 60 ? NB + String(m % 60).padStart(2, '0') : '') : m + NB + 'min');
  const chances = (c) => {
    const pile = (x) => Math.abs(x - Math.round(x)) < 0.05,
      dit = (n, sur) => n + ' chance' + (n > 1 ? 's' : '') + ' sur ' + sur;
    if (Math.abs(c - 0.5) < 0.01) return dit(1, 2);
    if (Math.abs(c - 0.2) < 0.01) return dit(1, 5);
    if (pile(c * 10)) return dit(Math.round(c * 10), 10);
    if (pile(c * 4)) return dit(Math.round(c * 4), 4);
    // 0,15 : « 3 chances sur 20 », pas « 2 sur 10 »
    return pile(c * 20) ? dit(Math.round(c * 20), 20) : dit(Math.round(c * 10), 10);
  };

  /* ---------- l'état ---------- */
  const I = {
    sel: null,
    survol: null,
    filtre: 'toutes',
    att: 0,
    az: 0.7,
    el: 0,
    zoom: 1,
    q: 1,
    L: 0,
    H: 0,
    visible: null,
    joue: false,
    film: null,
    elan: 0,
    cle: ''
  };
  const E = {P: null, d: 1, dd: 1, et: 1.5, vague: 1e9, etoile: null, cam: {k: 3, ox: 0, oy: 0, el: 0.6}};
  let el = null,
    cv = null,
    fond = null,
    MQ = null,
    D = null,
    boucle = 0,
    dernier = 0,
    lents = 0,
    net = 1, // 1 : dessinée au repos, à pleine finesse
    NOMS = {},
    premiere = true,
    marche = null; // toi, en route vers une enseigne
  const portrait = () => I.L < I.H * 0.95,
    M = () => NEO.M,
    dansJ = (j) => B().addDays(M().today, j);

  /* ---------- la rue : où se tient chaque enseigne ---------- */
  // Chez toi est devant, dans le coin. Plus une piste demande de temps, plus son enseigne est loin : les rangées partent du coin,
  // et dans une même rangée les enseignes d'un même quartier restent côte à côte.
  const PAS = 15, // d'une enseigne à la suivante, rue comprise
    LOT = 4.6,
    TROT = 6.2,
    ETAGES = [1.5, 1.2, 0.95, 0.75], // la hauteur d'un étage (100 €), de l'écran haut à l'écran bas
    AZ = 0.7, // l'angle sous lequel on la regarde, et de combien on peut tourner
    TOUR = 0.62;
  function disposer(L) {
    const n = L.length + 1,
      C = Math.max(2, Math.ceil(Math.sqrt(n))),
      R = Math.max(2, Math.ceil(n / C)),
      cases = [];
    for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) if (i || j) cases.push({i, j, s: i + j});
    cases.sort((a, b) => a.s - b.s || a.i - b.i);
    const Q = L.slice().sort((a, b) => a.effort - b.effort || b.gain - a.gain),
      iles = [],
      libres = [];
    for (let k = 0; k < cases.length;) {
      const s = cases[k].s,
        D0 = cases.filter((c) => c.s === s),
        G = Q.splice(0, D0.length).sort((a, b) => ORDRE.indexOf(a.groupe) - ORDRE.indexOf(b.groupe) || b.gain - a.gain);
      // la plus haute tour d'une rangée se met au bout : elle cache moins ce qu'il y a derrière elle
      const h = G.slice().sort((a, b) => b.gain - a.gain)[0];
      if (h && h.gain > 1200 && G.length > 1) {
        const cache = (c) => Math.min(C - 1 - c.i, R - 1 - c.j);
        G.splice(G.indexOf(h), 1);
        if (cache(D0[0]) <= cache(D0[Math.min(D0.length, G.length + 1) - 1])) G.unshift(h);
        else G.push(h);
      }
      D0.forEach((c, q) => {
        c.x = -c.i * PAS;
        c.z = -c.j * PAS;
        if (G[q]) iles.push(poste(G[q], c));
        else libres.push(c);
      });
      k += D0.length;
    }
    return {iles, libres, C, R, x0: -(C - 1) * PAS - 9.2, x1: 9.2, z0: -(R - 1) * PAS - 9.2, z1: 9.2};
  }
  function poste(p, c) {
    const h = Math.max(p.gain, 0) / 100;
    let g = 0;
    for (const x of p.id) g = (g * 31 + x.charCodeAt(0)) % 997;
    // une tour s'affine : elle laisse voir la rue derrière elle
    const f = h > 14 ? 0.86 : 1;
    return {
      id: p.id,
      p,
      c,
      x: c.x,
      z: c.z,
      s: c.s,
      h0: h,
      l: LOT * f * (0.92 + (g % 7) * 0.014),
      st: g % 8,
      g,
      h: 0,
      hv: 0,
      pale: 0,
      or: 0,
      bout: 0,
      im: {}
    };
  }

  /* ---------- la lumière : le ciel d'ici, mais ici il fait toujours soir ---------- */
  const soir = (h) => bor(h, -16, -3.5); // une enseigne ne se lit que le soir
  function lumiere() {
    const A = window.ASTRES,
      t = Date.now(),
      hs = soir(A ? A.soleil(t, GWADA[0], GWADA[1]).el : -6),
      w = window.HORIZON && window.HORIZON.S && window.HORIZON.S.meteo,
      m = w ? {nuages: w.nuages, pluie: w.pluie} : {nuages: 0.3, pluie: 0},
      l = A ? A.lune(t, GWADA[0], GWADA[1]) : {el: 40, phase: 0.5},
      yh = I.H * 0.66;
    if (!I.L) return;
    // la lune ne passe pas derrière les mots de l'en-tête
    const lune = V2.degage(
        [I.L * (portrait() ? 0.7 : 0.62), Math.max(I.H * 0.09, yh * (1 - 0.8 * Math.sin(l.el * RAD)))],
        13,
        V2.motsDe(el, [$('tr-tete')], [$('n-dock')]),
        I.L,
        V2.boitesDe(el, el.querySelectorAll('#tr-tete button, #tr-outils button'), $('n-tete').querySelectorAll('button'))
      ),
      cle = [
        Math.round(hs * 2),
        Math.round(m.nuages * 8),
        Math.round(m.pluie * 6),
        I.L,
        I.H,
        Math.round(t / 6e5),
        lune ? Math.round(lune[0] / 4) : ''
      ].join();
    if (cle === E.cleL) return;
    E.cleL = cle;
    E.P = V2.couleurs(hs, m);
    V2.ciel(fond, {
      L: I.L,
      H: I.H,
      d: Math.min(E.d, 1.5),
      P: E.P,
      rue: I.H + 2,
      etoiles: A
        ? A.etoiles(t, GWADA[0], GWADA[1]).map((s) => ({
            x: ((((s.az % 360) + 360) % 180) / 180) * I.L,
            y: yh * (1 - s.el / 82),
            m: Math.max(0, s.mag),
            c: [236, 238, 255]
          }))
        : [],
      nuages: m.nuages,
      soleil: null,
      lune: {on: !!lune && l.el > 0.5, xy: lune, phase: l.phase}
    });
    TE = null;
    net = 0;
    if (D)
      D.iles.forEach((q) => {
        q.im = {};
      });
    reveiller();
  }
  let TE = null;
  function teintes() {
    if (TE) return TE;
    const {hex, melange, css} = V2,
      n = E.P.nuit,
      c = (a, b) => melange(hex(a), hex(b), n);
    TE = {
      rue: css(c('#3a3364', '#1c1838')),
      pave: css(c('#6a5f97', '#3b3365')),
      pave2: css(c('#574d84', '#2f2854')),
      herbe: css(c('#4b7a70', '#2a4c50')),
      trait: css(c('#9d92c8', '#5a5088')),
      dessus: c('#4a4178', '#272048'),
      dessous: c('#2b2450', '#140f2a'),
      mur: ['#7b6aa8', '#5b6aa6', '#9a6685', '#5f7f9f', '#8a7393', '#6c5aa0', '#5d8a8a', '#8d83a8'].map((x) => c(x, '#2d2656')),
      vitre: melange(E.P.vitre[0], hex('#3b3a78'), 0.5),
      gris: c('#6b6590', '#332d58'),
      creme: hex('#ffeccb'),
      or: hex('#ffcf6a'),
      ombre: css([10, 6, 28], 0.4)
    };
    return TE;
  }

  /* ---------- une façade par piste : la part de fenêtres allumées est exactement sa chance ---------- */
  const TR = 11,
    HE = 14,
    CHAUD = ['#ffd98c', '#ffc46c', '#ffeac0', '#ffb877'];
  function facade(q, sorte) {
    if (q.im[sorte]) return q.im[sorte];
    const t = teintes(),
      {css, hex, melange, hasard, toile} = V2,
      T = 3,
      F = Math.max(1, Math.ceil(q.h0 + 0.001)),
      cv2 = toile(2 * T * TR, F * HE),
      g = cv2.getContext('2d'),
      al = hasard(q.g + 5),
      or = sorte === 'or',
      base = or ? hex('#e9a94a') : t.mur[q.st],
      N = 2 * T * F,
      L = Array.from({length: N}, (x, i) => [al(), i])
        .sort((a, b) => a[0] - b[0])
        .map((x) => x[1]),
      mort = sorte === 'mort',
      feu = new Set(mort ? [] : L.slice(0, Math.round(q.p.cert * N)));
    [0, 1].forEach((f) => {
      g.fillStyle = css((mort ? t.gris : base).map((x) => x * (f ? 0.72 : 1.06)));
      g.fillRect(f * T * TR, 0, T * TR, F * HE);
    });
    for (let e = 0; e < F; e++)
      for (let i = 0; i < 2 * T; i++) {
        const on = feu.has(e * 2 * T + i),
          x = i * TR + 2.4,
          y = (F - 1 - e) * HE + 3.2,
          c = on ? hex(CHAUD[Math.floor(al() * 4)]) : t.vitre.map((v) => v * (i < T ? 1 : 0.8));
        g.fillStyle = css(c);
        g.fillRect(x, y, TR - 4.8, HE - 6);
        if (!on) {
          g.fillStyle = css([255, 255, 255], 0.07);
          g.fillRect(x, y, 2, HE - 6);
        }
      }
    // un trait par étage : 100 €
    for (let e = 0; e <= F; e++) {
      g.fillStyle = css(
        base.map((x) => Math.min(255, x * 1.35)),
        0.6
      );
      g.fillRect(0, e * HE - 0.8, cv2.width, 1.4);
    }
    return (q.im[sorte] = cv2);
  }

  /* ---------- les enseignes au néon : le dessin du quartier, et un anneau allumé à la mesure de tes chances ---------- */
  const NEON = {
    rh: '#ffcf6a',
    abonnement: '#c9a1ff',
    banque: '#7db8ff',
    telephone: '#46f0d2',
    voiture: '#ff8d78',
    logement: '#ffb27a',
    aides: '#b2ec7b'
  };
  const TRACES = {};
  function trace(k) {
    if (TRACES[k]) return TRACES[k];
    const L = [];
    String(DESSIN[k] || DESSIN.aides).replace(/<path d="([^"]+)"|<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g, (m, d, x, y, r) => {
      const p = d ? new Path2D(d) : new Path2D();
      if (!d) p.arc(+x, +y, +r, 0, 7);
      L.push(p);
      return '';
    });
    return (TRACES[k] = L);
  }
  function enseigne(q, etat) {
    const cle = 'e' + etat;
    if (q.im[cle]) return q.im[cle];
    const {css, hex, toile, halo} = V2,
      c = toile(132, 132),
      g = c.getContext('2d'),
      mort = etat === 'mort',
      co = mort ? [120, 112, 160] : etat === 'or' ? hex('#ffd36a') : hex(NEON[q.p.groupe] || '#ffcf6a'),
      R = 38;
    g.translate(66, 66);
    if (!mort)
      halo(g, 0, 0, 66, [
        [0, css(co, 0.5)],
        [0.55, css(co, 0.24)],
        [1, css(co, 0)]
      ]);
    g.fillStyle = mort ? '#221c40' : '#140f2c';
    g.beginPath();
    g.arc(0, 0, R + 5, 0, 7);
    g.fill();
    g.lineCap = 'round';
    g.lineWidth = 7;
    g.strokeStyle = css(co, 0.2);
    g.beginPath();
    g.arc(0, 0, R, 0, 7);
    g.stroke();
    if (!mort) {
      const k = etat === 'or' ? 1 : q.p.cert;
      g.shadowColor = css(co, 0.9);
      g.shadowBlur = 9;
      g.strokeStyle = css(co.map((x) => Math.min(255, x * 1.12 + 14)));
      g.beginPath();
      g.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + k * 2 * Math.PI - (k < 1 ? 0.06 : 0));
      g.stroke();
      g.shadowBlur = 0;
    }
    if (q.p.inconnu && !mort) {
      g.fillStyle = '#fff';
      g.font = '800 44px system-ui,sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('?', 0, 3);
    } else {
      g.save();
      g.scale(1.86, 1.86);
      g.translate(-12, -12);
      g.lineJoin = 'round';
      g.lineWidth = 1.9;
      g.strokeStyle = mort ? 'rgba(170,164,205,.8)' : '#fff';
      trace(q.p.groupe).forEach((p) => g.stroke(p));
      g.restore();
    }
    return (q.im[cle] = c);
  }
  const LUEUR = {};
  function lueur(co) {
    if (LUEUR[co]) return LUEUR[co];
    const {css, hex, toile, halo} = V2,
      c = toile(64, 64);
    halo(c.getContext('2d'), 32, 32, 32, [
      [0, css(hex(co), 0.55)],
      [0.45, css(hex(co), 0.2)],
      [1, css(hex(co), 0)]
    ]);
    return (LUEUR[co] = c);
  }

  /* ---------- les données ---------- */
  const FILTRES = {
    toutes: ['Toutes', () => true],
    sures: ['Sûres', (p) => p.cert >= 0.7],
    rapides: ['15 min ou moins', (p) => p.effort <= 15],
    limite: ['Date limite proche', (p) => limiteDe(p) && B().diffDays(M().today, limiteDe(p)) <= PT().URGENT],
    inconnues: ['Gain à demander', (p) => p.inconnu]
  };
  function limiteDe(p) {
    return (
      [p.fin]
        .concat(p.E.L.filter((s) => !s.fait).map((s) => s.limite))
        .filter(Boolean)
        .sort()[0] || null
    );
  }
  const montrees = () =>
      PT()
        .liste(M())
        .filter((p) => p.statut !== 'ecartee'),
    gardee = (p) => (FILTRES[I.filtre] || FILTRES.toutes)[1](p),
    aPrendre = (p) => p.active || p.statut === 'attente';
  const totaux = (j) => {
    const b = B(),
      d = dansJ(j),
      L = montrees().filter((p) => aPrendre(p) && gardee(p)),
      V = L.map((p) => PT().gain(M(), p, d));
    return {
      v: b.r2(b.sum(V, (x) => x)),
      a: b.r2(
        b.sum(
          L.map((p, i) => V[i] * p.cert),
          (x) => x
        )
      ),
      n: V.filter((x) => x > 0).length,
      min: PT().minutesDe(L.filter((p, i) => V[i] > 0)),
      L,
      coule: L.filter((p, i) => p.gain > 0 && V[i] <= 0)
    };
  };
  function cibles() {
    // ce que chaque enseigne doit devenir, le jour choisi
    const d = dansJ(Math.round(I.att));
    D.iles.forEach((q) => {
      const p = PT().trouver(M(), q.id) || q.p;
      if (p.cert !== q.p.cert || p.inconnu !== q.p.inconnu || p.gain !== q.p.gain) q.im = {};
      q.p = p;
      const g = p.statut === 'coulee' ? 0 : Math.max(0, PT().gain(M(), p, d));
      q.hc = g / 100;
      q.coule = p.statut === 'coulee' || (p.gain > 0 && g <= 0);
      q.palec = q.coule ? 1 : !gardee(p) ? 1 : p.plusTard && p.statut === 'plustard' ? 0.45 : 0;
      q.orc = p.vu || p.dit ? 1 : 0;
    });
  }

  /* ---------- la vue ---------- */
  function zone() {
    // la place laissée par les textes, les boutons et la frise
    const t = $('tr-tete'),
      p = $('tr-pied'),
      lu = $('tr-lu');
    if (portrait()) {
      const y = t.offsetTop + t.offsetHeight + 4;
      return [0, y, I.L, (lu && !lu.hidden ? lu.offsetTop : p.offsetTop) - y - 8];
    }
    const x0 = Math.min(t.offsetLeft + 300, I.L * 0.34),
      f = $('n-feuille'),
      pan = f && !f.hidden && f.classList.contains('on') && f.querySelector('.n-pan'),
      dr = pan && I.sel ? Math.min(pan.offsetWidth + 18, I.L - x0 - 260) : 0,
      y0 = NEO.couche() ? 82 : 74;
    return [x0, y0, I.L - x0 - 24 - dr, p.offsetTop - y0 - 6];
  }
  const cible = {k: 3, ox: 0, oy: 0, el: 0.6};
  const hautDe = (q, et) => 3.4 + q.h0 * et + 8.4; // la boutique, ses étages et son enseigne
  function viser(sec) {
    if (!D || !I.L) return;
    const R = zone(),
      s = I.sel && D.iles.find((q) => q.id === I.sel),
      e = bor((s ? 0.6 : portrait() ? 0.86 : I.H < 480 ? 0.62 : 0.74) + I.el, 0.2, 1.5), // vue d'assez haut pour qu'aucune enseigne n'en cache une autre
      ca = Math.cos(I.az),
      sa = Math.sin(I.az),
      se = Math.sin(e),
      ce = Math.cos(e);
    // tout ce qui doit tenir dans l'écran, vu sous cet angle : le milieu de ce rectangle est posé au milieu de la place libre
    const cadre = (et) => {
      let x0 = 1e9,
        x1 = -1e9,
        y0 = 1e9,
        y1 = -1e9;
      const boite = (a0, c0, a1, c1, h0, h1) => {
        for (const x of [a0, a1])
          for (const z of [c0, c1]) {
            const X = x * ca - z * sa,
              Y = (x * sa + z * ca) * se;
            x0 = Math.min(x0, X);
            x1 = Math.max(x1, X);
            y0 = Math.min(y0, Y - h1 * ce);
            y1 = Math.max(y1, Y - h0 * ce);
          }
      };
      if (s) boite(s.x - 9, s.z - 9, s.x + 9, s.z + 9, 0, hautDe(s, et) + 3);
      else {
        boite(D.x0, D.z0, D.x1, D.z1, -2, 0);
        D.iles.forEach((q) => boite(q.x - 3, q.z - 3, q.x + 3, q.z + 3, 0, hautDe(q, et)));
      }
      const k = Math.min((R[2] * (s || !portrait() ? 0.98 : 1.07)) / (x1 - x0), (R[3] - (s ? 30 : 16)) / (y1 - y0));
      return {k, x: (x0 + x1) / 2, y: (y0 + y1) / 2};
    };
    // un écran bas prend des étages moins hauts, pour que la plus grande tour n'écrase pas la rue. Choisi une fois, pas pendant un geste
    if (sec || !E.et) {
      const t = I.sel;
      E.et = ETAGES[0];
      if (!t) {
        const K = ETAGES.map((x) => cadre(x).k),
          m = Math.max(...K) * 0.94;
        E.et = ETAGES[K.findIndex((k) => k >= m)];
      }
    }
    const c = cadre(E.et),
      k = s ? Math.min(c.k * I.zoom, 11 * I.zoom) : c.k * I.zoom;
    Object.assign(cible, {k, el: e, ox: R[0] + R[2] / 2 - k * c.x, oy: R[1] + R[3] / 2 + (s ? 12 : 8) - k * c.y});
    if (sec) Object.assign(E.cam, cible);
  }

  /* ---------- le chemin de chez toi à l'enseigne choisie, par les rues ---------- */
  function chemin(q) {
    const {i, j} = q.c,
      h = PAS / 2,
      L = [[0, 0]];
    if (i && j) L.push([-h, 0], [-h, -(j - 0.5) * PAS], [-i * PAS, -(j - 0.5) * PAS]);
    else if (i) {
      L.push([-h, 0]);
      if (i > 1) L.push([-h, h], [-(i - 0.5) * PAS, h], [-(i - 0.5) * PAS, 0]);
    } else {
      L.push([0, -h]);
      if (j > 1) L.push([h, -h], [h, -(j - 0.5) * PAS], [0, -(j - 0.5) * PAS]);
    }
    let s = 0;
    L.forEach((p, k) => {
      if (k) s += Math.hypot(p[0] - L[k - 1][0], p[1] - L[k - 1][1]);
      p[2] = s;
    });
    L.long = s;
    return L;
  }
  function surChemin(L, s) {
    let i = 1;
    while (i < L.length - 1 && L[i][2] < s) i++;
    const a = L[i - 1],
      b = L[i],
      t = bor((s - a[2]) / Math.max(1e-6, b[2] - a[2]), 0, 1);
    return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  }
  function marcher(id) {
    // tu pars de chez toi, par les rues
    const q = D.iles.find((x) => x.id === id);
    if (!q || (marche && marche.id === id)) return;
    marche = {id, L: chemin(q), k: NEO.reduit ? 1 : 0};
  }

  /* ---------- le dessin ---------- */
  const TEMPO = [
      [5, '#46f0d2'],
      [15, '#ffcf6a'],
      [30, '#ffa468'],
      [1e9, '#ff7a86']
    ],
    tempo = (m) => TEMPO.find((t) => m <= t[0])[1]; // la couleur du trottoir : le temps que ça demande
  function boutique(q, t, m) {
    // le rez-de-chaussée : une vitrine, un store à la couleur du quartier
    const l = q.l,
      x = q.x,
      z = q.z,
      H = 3.4,
      mort = q.coule || q.pale > 0.7,
      co = V2.hex(mort ? '#5f5988' : NEON[q.p.groupe] || '#ffcf6a'),
      s = Math.sin(I.az),
      c = Math.cos(I.az),
      nu = {css: V2.css};
    MQ.bloc(x - l, z - l, x + l, z + l, 0, H, mort ? t.gris : t.mur[q.st].map((v) => v * 0.86));
    const face = (n) => {
      // n : [1,0] ou [0,1], la façade regarde de ce côté
      const e = l + 0.03,
        f = l + 1.7,
        pt = (u, y, d) => (n[0] ? [x + n[0] * d, y, z + u] : [x + u, y, z + n[1] * d]);
      MQ.quad(
        [pt(-l * 0.82, 2.35, e), pt(l * 0.82, 2.35, e), pt(l * 0.82, 0.45, e), pt(-l * 0.82, 0.45, e)],
        mort ? nu.css([58, 52, 92]) : nu.css([255, 224, 160])
      );
      if (mort)
        [0.9, 1.4, 1.9].forEach((y) =>
          MQ.ligne(pt(-l * 0.82, y, e), pt(l * 0.82, y, e), nu.css([92, 84, 132]), Math.max(0.6, C0.k * 0.12))
        );
      else if (C0.k > 2)
        MQ.quad(
          [pt(-0.6, 2.35, e + 0.02), pt(0.6, 2.35, e + 0.02), pt(0.6, 0.1, e + 0.02), pt(-0.6, 0.1, e + 0.02)],
          nu.css([120, 82, 74])
        );
      const N = 6;
      for (let i = 0; i < N; i++) {
        const a = -l + (2 * l * i) / N,
          b = -l + (2 * l * (i + 1)) / N;
        MQ.quad(
          [pt(a, 3.3, e), pt(b, 3.3, e), pt(b, 2.35, f), pt(a, 2.35, f)],
          nu.css(i % 2 ? [250, 240, 226].map((v) => v * (mort ? 0.45 : 1)) : co)
        );
      }
    };
    // de l'arrière vers l'avant : seules les façades qui te regardent
    const F = [];
    if (Math.abs(s) > 0.02) F.push([s > 0 ? 1 : -1, 0]);
    if (Math.abs(c) > 0.02) F.push([0, c > 0 ? 1 : -1]);
    F.sort((a, b) => a[0] * s + a[1] * c - (b[0] * s + b[1] * c)).forEach(face);
    return H;
  }
  const C0 = {k: 3};
  function batiment(q, t, m) {
    const l = q.l,
      {css} = V2,
      mort = q.coule || q.pale > 0.7,
      sorte = q.or > 0.5 ? 'or' : mort ? 'mort' : 'vif',
      monte = bor(q.bout, 0, 1);
    if (monte <= 0.01) return;
    MQ.alpha((mort && !q.coule ? 0.5 : 1) * bor(monte * 3, 0, 1));
    let y = boutique(q, t, m);
    const h = q.h * E.et;
    if (h > 0.02) {
      const im = facade(q, sorte),
        sh = Math.min(im.height, q.h * HE),
        w = im.width / 2;
      MQ.faces(q.x - l, q.z - l, q.x + l, q.z + l).forEach(([ax, az, bx, bz], i) =>
        MQ.mur(im, i * w, im.height - sh, w, sh, ax, az, bx, bz, y, h)
      );
      y += h;
    }
    const c = q.or > 0.5 ? [255, 214, 130] : mort ? t.gris : t.mur[q.st].map((v) => Math.min(255, v * 1.2));
    MQ.plaque(q.x - l, q.z - l, q.x + l, q.z + l, y, css(c));
    MQ.plaque(q.x - l * 0.84, q.z - l * 0.84, q.x + l * 0.84, q.z + l * 0.84, y, css(c.map((v) => v * 0.72)));
    if (q.p.inconnu && !mort) {
      // personne ne connaît encore le montant : un échafaudage attend
      const o = css(t.or, 0.75),
        w = Math.max(0.8, C0.k * 0.14),
        A = [
          [q.x - l, q.z - l],
          [q.x + l, q.z - l],
          [q.x + l, q.z + l],
          [q.x - l, q.z + l]
        ];
      A.forEach((p) => MQ.ligne([p[0], y, p[1]], [p[0], y + 4.5, p[1]], o, w));
      [1.5, 3, 4.5].forEach((d) =>
        A.forEach((p, i) => MQ.ligne([p[0], y + d, p[1]], [A[(i + 1) % 4][0], y + d, A[(i + 1) % 4][1]], o, w * 0.8))
      );
      y += 1.5;
    }
    // l'enseigne, sur ses deux pieds
    const g = MQ.g,
      e = enseigne(q, sorte),
      r = 5.1,
      w = Math.max(0.8, C0.k * 0.16);
    MQ.ligne([q.x, y, q.z], [q.x, y + 2, q.z], css(t.trait_, 1), w);
    const [X, Y] = MQ.proj(q.x, y + 1.6, q.z),
      R = r * C0.k * (I.sel === q.id || I.survol === q.id ? 1.16 : 1);
    g.setTransform(E.dd, 0, 0, E.dd, 0, 0);
    g.drawImage(e, X - R, Y - 2 * R + R * 0.36, 2 * R, 2 * R);
    q.tete = y + 1.6 + (r * 1.28) / Math.cos(cam().el);
    // la suite est lancée, ou l'argent est arrivé : un fanion
    const f = /encours|attente|faite/.test(q.p.statut) ? '#46f0d2' : q.p.statut === 'touchee' ? '#ffd36a' : null;
    if (f) {
      const [fx, fy] = MQ.proj(q.x + l * 0.8, y + 5.6, q.z - l * 0.4),
        k = C0.k;
      MQ.ligne([q.x + l * 0.8, y, q.z - l * 0.4], [q.x + l * 0.8, y + 5.6, q.z - l * 0.4], css(t.creme), w);
      g.setTransform(E.dd, 0, 0, E.dd, 0, 0);
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + 4 * k, fy + 1.1 * k);
      g.lineTo(fx, fy + 2.3 * k);
      g.fill();
    }
    MQ.alpha(1);
  }
  const cam = () => E.cam;
  function maison(t, m) {
    // chez toi : ta maison, ta boîte aux lettres, et l'argent déjà arrivé, empilé en lingots
    const {css, hex} = V2,
      or = [255, 207, 106];
    MQ.image(m.palme, -4.4, 0, -4.2, 8.5);
    MQ.bloc(-4.6, -3.4, 1, 2.2, 0, 3.4, hex('#c98f86'));
    MQ.pente(-5, -3.8, 1.4, 2.6, 3.4, 2.4, hex('#e4685f'));
    const z = Math.cos(I.az) > 0 ? 2.23 : -3.43;
    [-3.6, -1.1].forEach((x) =>
      MQ.quad(
        [
          [x, 2.6, z],
          [x + 1.5, 2.6, z],
          [x + 1.5, 1.2, z],
          [x, 1.2, z]
        ],
        css([255, 220, 150])
      )
    );
    const n = Math.min(60, Math.ceil(PT().compteur(M()).total / 10));
    for (let i = 0; i < n; i++) {
      const k = i % 4,
        x = 3 + (k % 2) * 1.5,
        zz = -2.6 + Math.floor(k / 2) * 2.1,
        y = Math.floor(i / 4) * 0.62;
      MQ.bloc(x - 0.66, zz - 0.95, x + 0.66, zz + 0.95, y, 0.56, or);
    }
    MQ.lueur(-1.5, 1.5, 3, 7, 0.55);
  }
  function dessiner() {
    const {L, H} = I,
      C = MQ.C,
      c = E.cam,
      m =
        ((E.dd = E.d * (net ? 1 : I.q)),
        Object.assign(C, {az: I.az, el: c.el, k: c.k, cx: 0, cy: 0, cz: 0, ox: c.ox, oy: c.oy}),
        MQ.debut(L, H, E.dd, E.P)),
      t = teintes(),
      g = MQ.g,
      {css, hex} = V2,
      mi = PT().meilleure(M()),
      s = Math.sin(I.az),
      cz = Math.cos(I.az);
    t.trait_ = t.trait_ || [150, 140, 200];
    C0.k = c.k;
    // le plateau
    const [ax, ay] = MQ.proj((D.x0 + D.x1) / 2, -8, (D.z0 + D.z1) / 2),
      r = (Math.hypot(D.x1 - D.x0, D.z1 - D.z0) / 2) * c.k;
    g.save();
    g.translate(ax, ay + 8);
    g.scale(1, Math.max(0.14, Math.sin(c.el) * 0.9));
    V2.halo(g, 0, 0, r * 1.14, [
      [0, 'rgba(6,3,20,.6)'],
      [0.7, 'rgba(6,3,20,.44)'],
      [1, 'rgba(6,3,20,0)']
    ]);
    g.restore();
    MQ.tranche(D.x0, D.z0, D.x1, D.z1, -4.6, -0.9, t.dessous);
    MQ.tranche(D.x0, D.z0, D.x1, D.z1, -0.9, 0, t.dessus);
    MQ.plaque(D.x0, D.z0, D.x1, D.z1, 0, t.rue);
    // le trottoir de chacun, bordé de la couleur du temps qu'il demande
    const sol = (x, z, co, a, f) => {
      MQ.plaque(x - TROT, z - TROT, x + TROT, z + TROT, 0, co ? css(hex(co), a) : t.pave2);
      MQ.plaque(x - TROT + 0.42, z - TROT + 0.42, x + TROT - 0.42, z + TROT - 0.42, 0, f || t.pave);
    };
    sol(0, 0, '#ffffff', 0.7);
    D.libres.forEach((q) => sol(q.x, q.z, null, 1, t.herbe));
    D.iles.forEach((q) => {
      const a = bor(q.bout * 2, 0, 1) * (1 - q.pale * 0.75);
      sol(q.x, q.z, a > 0.05 ? tempo(q.p.effort) : null, 0.25 + 0.7 * a);
    });
    // les ombres, puis les lueurs des enseignes sur les pavés
    D.iles.forEach((q) => {
      if (q.bout < 0.3 || q.pale > 0.6) return;
      MQ.lueur(q.x + 3 * (s > 0 ? 1 : -1), 0, q.z + 5 * (cz > 0 ? 1 : -1), 10.5, 0.9 * q.bout, lueur(NEON[q.p.groupe] || '#ffcf6a'));
    });
    if (marche) {
      // le chemin, en pointillé d'or
      const W = marche.L,
        fin = marche.k * W.long;
      for (let d = 0.6; d < fin - 0.4; d += 2.1) {
        const a = surChemin(W, d),
          b = surChemin(W, Math.min(fin, d + 1.2));
        MQ.ligne([a[0], 0.05, a[1]], [b[0], 0.05, b[1]], '#ffd36a', Math.max(1.6, c.k * 0.46));
      }
    }
    // ce qui se dresse, du plus loin au plus près
    const V = D.iles
      .map((q) => [MQ.pres(q.x, q.z), () => batiment(q, t, m)])
      .concat(
        D.libres.map((q) => [
          MQ.pres(q.x, q.z),
          () => {
            MQ.image(m.arbre, q.x - 2.4, 0, q.z - 2, 7.4);
            MQ.image(m.palme, q.x + 2.8, 0, q.z - 0.6, 8);
            MQ.image(m.arbre, q.x + 0.6, 0, q.z + 3, 6);
          }
        ])
      );
    V.push([MQ.pres(0, 0), () => maison(t, m)]);
    if (marche) {
      const p = surChemin(marche.L, marche.k * marche.L.long);
      V.push([MQ.pres(p[0], p[1]) + 0.2, () => MQ.image(window.MAQUETTE.passant(E.P), p[0], 0, p[1], 4.6)]);
    }
    const best = mi && D.iles.find((q) => q.id === mi.id);
    V.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]());
    E.etoile = best && best.bout > 0.9 && best.pale < 0.5 ? best : null;
    vie();
  }
  // elle ferme bientôt, vu du jour choisi
  const ferme = (q) => !!q.urg && !q.coule && I.att < q.urg;
  // ce qui bouge sans rien redessiner : l'étoile de la meilleure piste, les enseignes qui ferment bientôt
  let VI = '';
  function vie() {
    const z = $('tr-vie'),
      L = [];
    if (!z) return;
    const h = E.etoile;
    if (h && h.id !== I.sel) {
      const [x, y] = MQ.proj(h.x, 0, h.z);
      L.push(['tr-rayon', x, y, (E.cam.k * 10).toFixed(0)]);
    }
    D.iles.forEach((q) => {
      if (!ferme(q) || q.pale > 0.5 || !q.tete || q.bout < 0.7) return;
      const [x, y] = MQ.proj(q.x, q.tete - 4.6 / Math.cos(E.cam.el), q.z);
      L.push(['tr-presse', x, y, (E.cam.k * 3.9).toFixed(0)]);
    });
    const cle = net ? L.map((q) => q.map((v) => (typeof v === 'number' ? Math.round(v) : v)).join()).join('|') : '';
    if (cle === VI) return;
    VI = cle;
    z.innerHTML = cle
      ? L.map(
          (q) =>
            '<i class="' +
            q[0] +
            '" style="--r:' +
            q[3] +
            'px;transform:translate(' +
            q[1].toFixed(1) +
            'px,' +
            q[2].toFixed(1) +
            'px)"></i>'
        ).join('')
      : '';
  }

  /* ---------- ce qui bouge ---------- */
  function avancer(dt) {
    let b = false;
    const va = (o, k, v, f, e) => {
      const d = v - o[k];
      if (Math.abs(d) > e) {
        o[k] += d * (NEO.reduit ? 1 : 1 - Math.exp(-dt * f));
        b = true;
      } else if (d) {
        o[k] = v;
        b = true;
      }
    };
    if (I.film != null) {
      // la rue s'allume, du plus rapide au plus long
      const t = (I.film += dt);
      E.vague = t * 4.6 - 1.2;
      b = true;
      if (t > 3.3) {
        I.film = null;
        E.vague = 1e9;
      }
      compter(t);
    }
    cibles();
    D.iles.forEach((q) => {
      const ouvert = E.vague > q.s;
      va(q, 'bout', ouvert ? 1 : 0, 9, 0.004);
      if (NEO.reduit) {
        q.h = ouvert ? q.hc : 0;
        q.hv = 0;
      } else {
        // un ressort : la tour dépasse un peu, puis se pose
        const but = ouvert ? q.hc : 0,
          k = I.joue ? 90 : 62,
          am = I.joue ? 17 : 11,
          pas = Math.min(dt, 0.033);
        q.hv += ((but - q.h) * k - q.hv * am) * pas;
        q.h = Math.max(0, q.h + q.hv * pas);
        if (Math.abs(but - q.h) > 0.004 || Math.abs(q.hv) > 0.02) b = true;
        else {
          q.h = but;
          q.hv = 0;
        }
      }
      va(q, 'pale', q.palec, 6, 0.006);
      va(q, 'or', q.orc, 5, 0.006);
    });
    if (I.joue) {
      I.att = Math.min(JMAX, I.att + (dt * JMAX) / 6.5);
      if (I.att >= JMAX) jouer(false);
      lire(true);
      b = true;
    }
    if (marche && marche.k < 1 && E.vague > 20) {
      marche.k = Math.min(1, marche.k + dt / (0.7 + marche.L.long / 70));
      b = true;
    }
    if (I.elan) {
      I.az = bor(I.az + I.elan * dt, AZ - TOUR, AZ + TOUR);
      I.elan *= Math.exp(-dt * 3.4);
      if (Math.abs(I.elan) < 0.01) I.elan = 0;
      b = true;
    }
    viser(false);
    const c = E.cam;
    ['ox', 'oy'].forEach((k) => va(c, k, cible[k], 6.5, 0.12));
    va(c, 'k', cible.k, 6.5, cible.k * 6e-4);
    va(c, 'el', cible.el, 6.5, 0.0008);
    return b;
  }

  /* ---------- les noms ---------- */
  function poserNoms() {
    const z = $('tr-noms');
    if (!z) return;
    const R = zone(),
      pris = [],
      vus = {},
      b = B(),
      haut = portrait() ? R[1] - 4 : 62,
      bas = $('tr-pied').offsetTop - 2,
      lu = $('tr-lu'),
      boite = (e, m) => {
        if (e && !e.hidden && e.offsetWidth) pris.push([e.offsetLeft - m, e.offsetTop - m, e.offsetWidth + 2 * m, e.offsetHeight + 2 * m]);
      };
    boite(lu, 2);
    boite($('tr-outils'), 2);
    if (!portrait()) {
      const t = $('tr-tete');
      pris.push([0, 0, t.offsetLeft + t.offsetWidth, t.offsetTop + t.offsetHeight + 6]);
    }
    const j = dansJ(Math.round(I.att)),
      rang = (q) =>
        q.id === I.sel ? -9e9 : q.id === I.survol ? -8e9 : (q.p.active ? 0 : 5e5) - (ferme(q) ? 4000 : 0) - q.p.attendu * (q.coule ? 0 : 1),
      libre = (x, y, l, h, t) =>
        x > 2 &&
        x + l < I.L - 2 &&
        y > haut &&
        y + h < bas &&
        !pris.some((r) => x < r[0] + r[2] + t && x + l + t > r[0] && y < r[1] + r[3] + t && y + h + t > r[1]),
      L = D.iles
        .filter((q) => q.bout > 0.7 && q.tete && (q.id === I.sel || (gardee(q.p) && !(q.coule && q.p.statut === 'coulee'))))
        .sort((x, y) => rang(x) - rang(y)),
      V = [],
      rs = E.cam.k * 3.35, // le rayon d'une enseigne à l'écran, et la place de chacune
      F = D.iles
        .filter((q) => q.tete && q.bout > 0.7)
        .map((q) => {
          const a = MQ.proj(q.x, q.tete, q.z);
          return [q.id, a[0] - rs, a[1], 2 * rs, 2 * rs];
        }),
      masque = (id, x, y, l, h) => {
        // la plus grande part d'une autre enseigne que ce mot cacherait
        let m = 0;
        for (const o of F)
          if (o[0] !== id)
            m = Math.max(
              m,
              (Math.max(0, Math.min(x + l, o[1] + o[3]) - Math.max(x, o[1])) *
                Math.max(0, Math.min(y + h, o[2] + o[4]) - Math.max(y, o[2]))) /
                (o[3] * o[4])
            );
        return m;
      };
    L.forEach((q, i) => {
      // d'abord les montants, au-dessus de l'enseigne. Un « ? » se lit déjà sur l'enseigne elle-même
      if (q.p.inconnu && q.id !== I.sel && q.id !== I.survol) return;
      const p = MQ.proj(q.x, q.tete, q.z);
      let n = NOMS[q.id];
      if (!n) {
        n = NOMS[q.id] = {b: document.createElement('button'), n: document.createElement('span')};
        n.b.type = 'button';
        n.b.className = 'tr-nom';
        n.b.dataset.act = 'tr-ile';
        n.b.dataset.id = q.id;
        n.n.className = 'tr-leg';
        n.n.textContent = q.p.nom;
        n.n.setAttribute('aria-hidden', 'true');
        z.appendChild(n.n);
        z.appendChild(n.b);
        n.l = n.n.offsetWidth;
        n.h = n.n.offsetHeight;
      }
      const g = q.coule ? 0 : PT().gain(M(), q.p, j),
        t = q.p.vu ? P0(q.p.vu.v) + NEO.svg(NEO.IC.ok, 14) : q.coule ? 'trop tard' : q.p.inconnu ? 'à demander' : P0(g);
      if (n.t !== t) {
        n.t = t;
        n.b.innerHTML = t;
        n.bl = n.b.offsetWidth;
        n.bh = n.b.offsetHeight;
        n.b.setAttribute(
          'aria-label',
          q.p.nom + ', ' + (q.p.inconnu ? 'gain inconnu' : q.coule ? 'trop tard' : NEO.pref.discret ? 'montant caché' : b.eur0(g))
        );
      }
      const c = n.b.classList;
      c.toggle('on', I.sel === q.id);
      c.toggle('tard', q.p.statut === 'plustard');
      c.toggle('noye', !!q.coule);
      c.toggle('urg', ferme(q));
      c.toggle('or', !!q.p.vu);
      const l = n.bl,
        h = n.bh,
        sur = q.id === I.sel || q.id === I.survol;
      let x = bor(p[0] - l / 2, 4, I.L - l - 4),
        y = p[1] - h - 3;
      if (p[0] < -8 || p[0] > I.L + 8) return;
      if (!libre(x, y, l, h, n.vb ? -3 : 0) || (i > 7 && !ferme(q) && masque(q.id, x, y, l, h) > (n.vb ? 0.46 : 0.36))) {
        if (!sur) return;
        y = bor(y, haut, bas - h);
      }
      pris.push([x, y, l, h]);
      vus[q.id] = 1;
      n.b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      n.b.style.setProperty('--t', bor(p[0] - x, 9, l - 9).toFixed(0) + 'px');
      V.push([q, n, x, y, l, h]);
    });
    // puis les noms, là où ils ne cachent aucune enseigne
    V.forEach((v) => {
      const [q, n, x, y, l] = v,
        pied = MQ.proj(q.x, 0, q.z),
        rang2 = q.id === I.sel || q.id === I.survol,
        mer = (X, Y) => !F.some((o) => X < o[1] + o[3] && X + n.l > o[1] && Y < o[2] + o[4] && Y + n.h > o[2]),
        C = [
          [pied[0] - n.l / 2, pied[1] + E.cam.k * 5.4],
          [x + l / 2 - n.l / 2, y - n.h - 1]
        ];
      let c = null;
      if (n.c != null && C[n.c] && libre(C[n.c][0], C[n.c][1], n.l, n.h, -3) && (mer(C[n.c][0], C[n.c][1]) || rang2)) c = n.c;
      else
        C.some((o, i) => {
          if (libre(o[0], o[1], n.l, n.h, 4) && (mer(o[0], o[1]) || rang2)) {
            c = i;
            return true;
          }
          return false;
        });
      n.c = c;
      if (c == null) return;
      pris.push([C[c][0], C[c][1], n.l, n.h]);
      n.n.style.transform = 'translate(' + C[c][0].toFixed(1) + 'px,' + C[c][1].toFixed(1) + 'px)';
    });
    Object.keys(NOMS).forEach((k) => {
      const n = NOMS[k],
        v = !!vus[k],
        w = v && n.c != null;
      if (n.vb !== v) {
        n.vb = v;
        n.b.classList.toggle('cache', !v);
        n.b.tabIndex = v ? 0 : -1;
      }
      if (n.vn !== w) {
        n.vn = w;
        n.n.classList.toggle('cache', !w);
      }
      if (!v) n.c = null;
    });
    // chez toi : l'argent déjà arrivé
    const o = $('tr-or'),
      q = MQ.proj(0, 0, 0);
    if (o && q) {
      const X = bor(q[0] - o.offsetWidth / 2, 5, I.L - o.offsetWidth - 5),
        Y = Math.min(q[1] + E.cam.k * 5, bas - o.offsetHeight - 2),
        v = !I.sel && E.vague > 6 && libre(X, Y, o.offsetWidth, o.offsetHeight, 0);
      o.classList.toggle('cache', !v);
      if (v) o.style.transform = 'translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px)';
    }
  }

  /* ---------- les mots ---------- */
  function lire(leger) {
    if (!el || !D) return;
    const b = B(),
      j = Math.round(I.att),
      t = totaux(j),
      t0 = j ? totaux(0) : t,
      g = $('tr-grand'),
      so = $('tr-sous'),
      pe = $('tr-petit');
    $('tr-etiq').textContent = j ? 'Si tu commences le ' + b.fj(dansJ(j)) : 'La rue des gains';
    const h = P0(t.a);
    if (g._h !== h) {
      g._h = h;
      g.innerHTML = h;
    }
    const nb = t.L.filter((p) => p.inconnu).length;
    let s, q;
    if (I.filtre === 'inconnues') {
      s = b.plural(nb, 'enseigne', 'enseignes') + ' dont le gain reste à demander';
      q = TEMPS(PT().minutesDe(t.L)) + ' pour le savoir';
    } else {
      s = j
        ? t0.a - t.a >= 1
          ? NEO.texte(b.eur0(t0.a - t.a) + " de moins qu'en commençant aujourd'hui")
          : 'Rien de perdu à cette date'
        : "à aller chercher d'ici un an";
      q = j
        ? t.coule.length
          ? b.plural(t.coule.length, 'enseigne éteinte', 'enseignes éteintes') +
            ' : ' +
            b.esc(
              t.coule
                .slice(0, 3)
                .map((p) => p.nom)
                .join(', ')
            ) +
            (t.coule.length > 3 ? '…' : '')
          : "Aucune enseigne ne s'est éteinte"
        : '<span>' +
          b.plural(t.n, 'enseigne chiffrée', 'enseignes chiffrées') +
          ', ' +
          TEMPS(t.min) +
          ' en tout.</span> <span>' +
          NEO.texte(b.eur0(t.v)) +
          ' si tout marche.</span>';
    }
    if (so._h !== s) {
      so._h = s;
      so.innerHTML = s;
    }
    if (pe._h !== q) {
      pe._h = q;
      pe.innerHTML = q;
    }
    const f = $('tr-fil');
    f.setAttribute('aria-valuenow', j);
    f.setAttribute(
      'aria-valuetext',
      (j ? 'en commençant le ' + b.fj(dansJ(j)) : "en commençant aujourd'hui") + ' : ' + (NEO.pref.discret ? 'montant caché' : b.eur0(t.a))
    );
    curseur();
    if (!leger) puces();
    if (I.sel) fiche();
  }
  let FIL = null,
    CB = null;
  function courbeAttente() {
    const c =
      I.filtre +
      '|' +
      PT()
        .liste(M())
        .map((p) => p.id + p.statut + p.gain + p.cert)
        .join();
    if (CB && CB.c === c) return CB.V;
    const V = [];
    for (let j = 0; j <= JMAX; j += 3) V.push(totaux(j).a);
    CB = {c, V};
    return V;
  }
  function fil() {
    // attendre a un prix : ce qui reste à prendre selon le jour où tu commences
    const z = $('tr-fil');
    if (!z || !z.clientWidth || !D) return;
    const L = z.clientWidth,
      H = z.clientHeight,
      V = courbeAttente(),
      hi = Math.max(1, ...V),
      g = 11,
      h0 = 8,
      h1 = H - 21,
      x = (j) => g + (j / JMAX) * (L - 2 * g),
      y = (v) => h1 - (v / hi) * (h1 - h0) * 0.96,
      pt = V.map((v, i) => x(i * 3).toFixed(1) + ' ' + y(v).toFixed(1)).join('L'),
      b = B();
    FIL = {x, y, V, j: (px) => bor(((px - g) / (L - 2 * g)) * JMAX, 0, JMAX)};
    const LI = {};
    montrees()
      .filter((p) => p.active && gardee(p) && p.fin && !p.inconnu)
      .forEach((p) => {
        const j = b.diffDays(M().today, p.fin);
        if (j >= 0 && j <= JMAX) LI[p.fin] = (LI[p.fin] || []).concat(p.nom);
      });
    const mo = [];
    for (let j = 1; j <= JMAX; j++) {
      const d = dansJ(j);
      if (d.slice(8) === '01') mo.push([j, b.MOIS[+d.slice(5, 7) - 1]]);
    }
    const s = z.querySelector('svg');
    if (s) s.remove();
    z.insertAdjacentHTML(
      'afterbegin',
      '<svg width="' +
        L +
        '" height="' +
        H +
        '" viewBox="0 0 ' +
        L +
        ' ' +
        H +
        '" aria-hidden="true"><defs><linearGradient id="tr-or-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36a" stop-opacity=".5"/><stop offset="1" stop-color="#ff9e5e" stop-opacity=".06"/></linearGradient></defs><path d="M' +
        x(0) +
        ' ' +
        h1 +
        'L' +
        pt +
        'L' +
        x(JMAX) +
        ' ' +
        h1 +
        'Z" fill="url(#tr-or-g)"/><path d="M' +
        pt +
        '" fill="none" stroke="#ffd36a" stroke-width="2.4" stroke-linejoin="round"/>' +
        Object.keys(LI)
          .map((d) => {
            const j = b.diffDays(M().today, d),
              a = x(j).toFixed(1);
            return (
              '<path d="M' +
              a +
              ' ' +
              (h1 + 1) +
              'V' +
              (y(V[Math.min(V.length - 1, Math.floor(j / 3))]) - 5).toFixed(1) +
              '" stroke="#ff8d78" stroke-width="2"/><circle cx="' +
              a +
              '" cy="' +
              (y(V[Math.min(V.length - 1, Math.floor(j / 3))]) - 5).toFixed(1) +
              '" r="3.4" fill="#ff8d78" stroke="#0b0a1c" stroke-width="1.4"/>'
            );
          })
          .join('') +
        mo
          .filter((m, i) => i % Math.ceil(38 / (x(30) - x(0))) === 0) // une frise étroite nomme un mois sur deux
          .map((m) => '<text x="' + bor(x(m[0]), 24, L - 20).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + m[1] + '</text>')
          .join('') +
        '</svg>'
    );
    curseur();
  }
  function curseur() {
    const f = $('tr-fil'),
      c = $('tr-pouce');
    if (!f || !FIL) return;
    const v = FIL.V,
      i = I.att / 3,
      a = Math.floor(i),
      w = mix(v[a], v[Math.min(v.length - 1, a + 1)], i - a);
    c.style.transform = 'translate(' + FIL.x(I.att).toFixed(1) + 'px,' + FIL.y(w).toFixed(1) + 'px)';
    f.style.setProperty('--x', FIL.x(I.att).toFixed(1) + 'px');
  }
  const compter = (t) => {
    const g = $('tr-grand'),
      k = t == null ? 1 : lisse(0.7, 2.7, t),
      h = P0(Math.round(totaux(0).a * k));
    if (I.film == null && t != null && t <= 3.3 && t > 0) return;
    if (g._h !== h) {
      g._h = h;
      g.innerHTML = h;
    }
  };
  function puces() {
    const L = montrees().filter(aPrendre),
      h =
        Object.keys(FILTRES)
          .map((k) => {
            const n = k === 'toutes' ? L.length : L.filter(FILTRES[k][1]).length;
            return n
              ? '<button type="button" data-act="tr-filtre" data-k="' +
                  k +
                  '" aria-pressed="' +
                  (I.filtre === k) +
                  '" class="' +
                  (I.filtre === k ? 'on' : '') +
                  '">' +
                  FILTRES[k][0] +
                  ' <b>' +
                  n +
                  '</b></button>'
              : '';
          })
          .join('') +
        '<button type="button" data-act="tr-liste">' +
        NEO.svg('<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.1M4.500 12h.1M4.500 18h.1"/>', 18) +
        'En liste</button>',
      z = $('tr-puces');
    if (z._h !== h) {
      z._h = h;
      const g = z.scrollLeft;
      z.innerHTML = h;
      z.scrollLeft = g;
    }
  }
  function fiche() {
    // l'enseigne choisie, en une ligne qui s'ouvre
    const z = $('tr-lu'),
      p = I.sel && PT().trouver(M(), I.sel);
    if (!p) {
      z.hidden = true;
      return;
    }
    const b = B(),
      d = dansJ(Math.round(I.att)),
      g = PT().gain(M(), p, d),
      x = p.E.prochaine,
      v = p.vu ? p.vu.v : p.dit ? p.dit.v : g,
      s = p.vu
        ? 'vus sur ton compte'
        : p.dit
          ? "reçus, d'après toi"
          : p.gain > 0 && g <= 0
            ? 'Trop tard à cette date : fin le ' + b.fj(p.fin)
            : TEMPS(p.effort) + (p.inconnu ? ' pour savoir combien' : ', ' + chances(p.cert));
    z.hidden = false;
    const h =
      '<em style="--c:' +
      (NEON[p.groupe] || '#ffcf6a') +
      '">' +
      NEO.svg(DESSIN[p.groupe] || DESSIN.aides, 24) +
      '</em><span><b>' +
      b.esc(p.nom) +
      '<i>' +
      (p.inconnu ? '?' : v > 0 ? P0(v) : '') +
      '</i></b><small>' +
      s +
      '</small>' +
      (x && p.statut !== 'plustard'
        ? '<small class="tr-suite">' + b.esc(x.t) + '</small>'
        : p.plusTard
          ? '<small class="tr-suite">' + b.esc(p.plusTard) + '</small>'
          : '') +
      '</span>' +
      NEO.svg(NEO.IC.suite, 20);
    if (z._h !== h) {
      z._h = h;
      z.innerHTML = h;
    }
  }
  function choisir(id, o) {
    const av = I.sel;
    if (id && !D.iles.some((q) => q.id === id)) id = null;
    I.sel = id === av && !(o && o.garder) ? null : id;
    I.zoom = 1;
    I.elan = 0;
    $('tr-tout').hidden = !I.sel;
    fiche();
    if (I.sel) marcher(I.sel);
    reveiller();
  }
  function attendre(j, o) {
    if (I.joue && !(o && o.film)) jouer(false);
    I.att = bor(j, 0, JMAX);
    lire(true);
    reveiller();
  }
  function jouer(v) {
    if (v) {
      if (I.att > JMAX - 4) I.att = 0;
      I.joue = true;
    } else if (I.joue) {
      I.joue = false;
      I.att = Math.round(I.att);
      lire(true);
    }
    const b = $('tr-jouer');
    b.innerHTML = NEO.svg(I.joue ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 24);
    b.setAttribute('aria-label', I.joue ? 'Arrêter' : "Voir ce que coûte l'attente, jour après jour");
    reveiller();
  }

  /* ---------- toucher ---------- */
  function sous(px, py) {
    // l'enseigne ou l'immeuble sous le doigt : le plus près de toi d'abord, avec un peu de marge pour les petits
    const L = D.iles.filter((q) => q.bout > 0.5 && q.tete).sort((a, b) => MQ.pres(b.x, b.z) - MQ.pres(a.x, a.z));
    let m = null,
      d0 = 1e9;
    for (const q of L) {
      const [X, Y] = MQ.proj(q.x, q.tete, q.z),
        r = E.cam.k * 3.3,
        d = Math.hypot(px - X, py - (Y + r));
      if (d < r + 3) return q;
      const [x0, y0] = MQ.proj(q.x, 0, q.z),
        l = q.l * E.cam.k * 1.3;
      if (Math.abs(px - x0) < l && py > Y && py < y0 + l * 0.8) return q;
      const e = Math.min(d - r, Math.hypot(px - x0, py - y0) - l);
      if (e < d0) {
        d0 = e;
        m = q;
      }
    }
    return d0 < 14 ? m : null;
  }
  function gestes(z, f) {
    let d0 = null,
      mv = 0,
      pince = null;
    const pt = (ev) => {
      const r = el.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    z.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      const [x, y] = pt(ev);
      d0 = {x, y, az: I.az, el: I.el, px: x, pt: NEO.heureDe(ev), souris: ev.pointerType === 'mouse'};
      mv = 0;
      I.elan = 0;
      if (d0.souris)
        try {
          z.setPointerCapture(ev.pointerId);
        } catch (e) {}
    });
    z.addEventListener(
      'pointermove',
      (ev) => {
        const [x, y] = pt(ev);
        if (ev.pointerType === 'mouse' && !d0) {
          const b = ev.target.closest('.tr-nom'),
            q = b ? D.iles.find((i) => i.id === b.dataset.id) : sous(x, y);
          if ((q ? q.id : null) !== I.survol) {
            I.survol = q ? q.id : null;
            z.style.cursor = q ? 'pointer' : '';
            reveiller();
          }
        }
        if (!d0 || pince) return;
        const dx = x - d0.x,
          dy = y - d0.y;
        if (!mv && Math.hypot(dx, dy) < 7) return;
        mv = 1;
        E.doigt = 1;
        I.az = bor(d0.az - (dx / I.L) * 1.7, AZ - TOUR, AZ + TOUR);
        if (d0.souris) I.el = bor(d0.el + (dy / I.H) * 1.3, -0.3, 0.6);
        const t = NEO.heureDe(ev);
        if (t - d0.pt > 24) {
          d0.v = ((-(x - d0.px) / I.L) * 1.7) / ((t - d0.pt) / 1000);
          d0.px = x;
          d0.pt = t;
        }
        reveiller();
      },
      {passive: true}
    );
    const fin = (ev) => {
      const d = d0;
      d0 = null;
      E.doigt = 0;
      if (!d || pince) return;
      if (mv) {
        I.elan = NEO.reduit || NEO.heureDe(ev) - d.pt > 80 ? 0 : bor(d.v || 0, -2.5, 2.5);
        reveiller();
        return;
      }
      if (ev.type === 'pointerup') {
        const q = sous(...pt(ev));
        if (q) choisir(q.id);
        else if (I.sel) choisir(null);
      }
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    z.addEventListener('pointerleave', () => {
      if (I.survol) {
        I.survol = null;
        reveiller();
      }
    });
    z.addEventListener(
      'wheel',
      (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        I.zoom = bor(I.zoom * Math.exp(-ev.deltaY * 0.01), 0.8, 3.2);
        reveiller();
      },
      {passive: false}
    );
    const ec = (ev) =>
      Math.max(20, Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY));
    z.addEventListener(
      'touchstart',
      (ev) => {
        if (ev.touches.length === 2) {
          ev.preventDefault();
          pince = {d: ec(ev), z: I.zoom};
          d0 = null;
        }
      },
      {passive: false}
    );
    z.addEventListener(
      'touchmove',
      (ev) => {
        if (!pince || ev.touches.length !== 2) return;
        ev.preventDefault();
        I.zoom = bor((pince.z * ec(ev)) / pince.d, 0.8, 3.2);
        reveiller();
      },
      {passive: false}
    );
    ['touchend', 'touchcancel'].forEach((t) =>
      z.addEventListener(t, (ev) => {
        if (pince && ev.touches.length < 2)
          setTimeout(() => {
            pince = null;
          }, 60);
      })
    );
    z.addEventListener('keydown', (ev) => {
      if (ev.target !== z) return;
      const L = PT()
          .liste(M())
          .filter((p) => p.statut !== 'ecartee' && gardee(p))
          .map((p) => p.id),
        i = L.indexOf(I.sel),
        n = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[ev.key];
      if (n || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        ev.stopPropagation();
        choisir(n ? L[(i + n + L.length + (i < 0 && n < 0 ? 1 : 0)) % L.length] : ev.key === 'Home' ? L[0] : L[L.length - 1], {garder: 1});
      } else if (ev.key === 'Enter' && I.sel) {
        ev.preventDefault();
        ev.stopPropagation();
        ouvrir(I.sel);
      } else if (ev.key === 'Escape' && I.sel) {
        ev.stopPropagation();
        choisir(null);
      } else if (ev.key === '+' || ev.key === '-') {
        I.zoom = bor(I.zoom * (ev.key === '+' ? 1.2 : 1 / 1.2), 0.8, 3.2);
        reveiller();
      }
    });
    let pris = false;
    const poser = (ev) => {
      const x = Math.round(FIL.j(ev.clientX - f.getBoundingClientRect().left));
      if (x !== I.att) attendre(x < 2 ? 0 : x);
    };
    f.addEventListener('pointerdown', (ev) => {
      if (!FIL) return;
      pris = true;
      try {
        f.setPointerCapture(ev.pointerId);
      } catch (e) {}
      f.classList.add('pris');
      poser(ev);
    });
    f.addEventListener('pointermove', (ev) => {
      if (pris) poser(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      f.addEventListener(t, () => {
        pris = false;
        f.classList.remove('pris');
      })
    );
    f.addEventListener('keydown', (ev) => {
      const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30}[ev.key];
      if (ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        jouer(!I.joue);
        return;
      }
      if (d || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        ev.stopPropagation();
        attendre(d ? Math.round(I.att) + d : ev.key === 'Home' ? 0 : JMAX);
      }
    });
  }
  const ouvrir = (id) => {
    if (NEO.fichePiste) NEO.fichePiste(id);
  };

  /* ---------- la vie de la scène ---------- */
  // Rien n'est redessiné tant que rien ne bouge. Pendant un geste, l'image s'allège si le téléphone peine ; elle redevient fine dès l'arrêt.
  function mesurer() {
    if (!el || !el.offsetWidth) return;
    I.L = el.offsetWidth;
    I.H = el.offsetHeight;
    E.d = Math.min(devicePixelRatio || 1, 2);
  }
  const actif = () => I.visible !== false && NEO.espace === 'gagner' && !document.hidden;
  function peindre() {
    if (!E.P || !I.L || !D) return;
    el.classList.toggle('tr-pres', !!I.sel || I.zoom > 1.3); // de près, la rue passe sous les textes : on les détache
    dessiner();
    poserNoms();
  }
  function image(ms) {
    boucle = 0;
    if (!actif() || !D) {
      dernier = 0;
      return;
    }
    const duree = dernier ? (ms - dernier) / 1000 : 0,
      dt = duree ? Math.min(duree > 0.25 ? 0.25 : 0.1, duree) : 0.016;
    dernier = ms;
    const b = avancer(dt) || !!E.doigt;
    if (duree) {
      if (duree > 0.034) lents += NEO.lenteur(duree, I.q <= 0.5);
      else if (lents) lents -= 0.3;
      if (lents > 8 && I.q > 0.5) {
        I.q = Math.max(0.5, I.q * (duree > 0.25 ? 0.6 : 0.8));
        lents = 0;
      }
    }
    net = b ? 0 : 1;
    peindre();
    if (b) boucle = requestAnimationFrame(image);
    else {
      dernier = 0;
      lents = 0;
    }
  }
  function reveiller() {
    if (!boucle && actif() && D && MQ) boucle = requestAnimationFrame(image);
  }

  /* ---------- l'écran ---------- */
  function monter(n) {
    el = n;
    el.className = 'x-heros tr-heros';
    el.innerHTML =
      '<div class="x-ciel tr-ciel" id="tr-ciel" tabindex="0" role="group" aria-label="La rue : chaque enseigne est une piste d\'argent. Flèches : enseigne suivante. Entrée : ouvrir."><canvas id="tr-fond" aria-hidden="true"></canvas><canvas id="tr-rue" aria-hidden="true"></canvas><div class="tr-vie" id="tr-vie" aria-hidden="true"></div><div class="tr-noms" id="tr-noms"></div><button type="button" class="tr-or cache" id="tr-or" data-act="tr-or"></button></div><div class="x-tete tr-tete" id="tr-tete"><h1 class="n-etiq" id="tr-etiq"></h1><p class="x-grand n-m" id="tr-grand"></p><button type="button" class="x-sous tr-sous" data-act="tr-calcul"><span id="tr-sous"></span><small id="tr-petit"></small></button></div>' +
      '<div class="tr-outils" id="tr-outils"><button type="button" class="n-rond" data-act="tr-lire" aria-label="Lire la rue">' +
      NEO.svg('<path d="M9.2 9a3 3 0 115 2.300c-1.200 1-2.200 1.500-2.200 3.200M12 18.200v.1"/>', 22) +
      '</button><button type="button" class="n-rond" data-act="tr-tout" id="tr-tout" aria-label="Voir toute la rue" hidden>' +
      NEO.svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', 22) +
      '</button></div>' +
      '<button type="button" class="x-lu tr-lu" id="tr-lu" data-act="tr-ouvrir" hidden></button><div class="x-pied tr-pied" id="tr-pied"><div class="x-leg tr-puces" id="tr-puces" role="group" aria-label="Quelles enseignes montrer"></div><div class="tr-temps"><button type="button" class="r-jouer" id="tr-jouer" data-act="tr-jouer"></button><div class="tr-fil" id="tr-fil" tabindex="0" role="slider" aria-label="Le jour où tu commences" aria-valuemin="0" aria-valuemax="' +
      JMAX +
      '"><i class="tr-pouce" id="tr-pouce"></i></div></div></div>';
    fond = $('tr-fond');
    cv = $('tr-rue');
    MQ = MA.creer(cv);
    gestes($('tr-ciel'), $('tr-fil'));
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (L) => {
          I.visible = L[L.length - 1].isIntersecting;
          el.classList.toggle('vi-dort', !I.visible);
          reveiller();
        },
        {rootMargin: '40px'}
      ).observe(el);
    document.addEventListener('visibilitychange', () => {
      dernier = 0;
      reveiller();
    });
    if ('ResizeObserver' in window)
      new ResizeObserver(() => {
        mesurer();
        if (!I.L || !D) return;
        fil();
        lumiere();
        viser(true);
        reveiller();
      }).observe(el);
    setInterval(() => {
      if (actif() && D) lumiere();
    }, 60000);
  }
  let avant = null; // la rue, préparée pendant que tu lisais l'écran d'avant
  const cle = () =>
    montrees()
      .map((p) => p.id + ':' + Math.round(p.gain) + ':' + p.effort)
      .sort()
      .join();
  const presse = (p) => {
    // combien de jours il reste avant une date limite proche ; rien si elle est loin
    const l = limiteDe(p),
      j = p.active && l ? B().diffDays(M().today, l) : 1e9;
    return j <= PT().URGENT ? Math.max(0, j) + 1 : 0;
  };
  function construire() {
    const k = cle();
    D = avant && avant.cle === k ? avant.D : disposer(montrees());
    avant = null;
    D.iles.forEach((q) => {
      q.urg = presse(q.p);
    });
    NOMS = {};
    $('tr-noms').innerHTML = '';
    marche = null;
    I.cle = k;
    const mi = PT().meilleure(M());
    if (mi) marcher(mi.id);
    if (I.sel && !D.iles.some((q) => q.id === I.sel)) I.sel = null;
  }
  // tout à sa place, sans glisser : au premier regard
  function poses() {
    E.vague = 1e9;
    I.film = null;
    cibles();
    D.iles.forEach((q) => {
      q.h = q.hc;
      q.hv = 0;
      q.pale = q.palec;
      q.or = q.orc;
      q.bout = 1;
    });
    if (marche) marche.k = 1;
  }
  function entrer(Mo, T0, n) {
    const neuf = el !== n;
    if (neuf) monter(n);
    mesurer();
    if (!FILTRES[I.filtre]) I.filtre = 'toutes';
    if (!el.offsetWidth) return;
    $('tr-or').innerHTML = '<b>' + P0(PT().compteur(Mo).total) + '</b> touchés';
    if (!D || I.cle !== cle()) {
      construire();
      if (!premiere) poses();
    } else
      D.iles.forEach((q) => {
        const p = PT().trouver(M(), q.id);
        if (p) {
          q.p = p;
          q.urg = presse(p);
        }
      });
    lumiere();
    cibles();
    jouer(false);
    puces();
    fil();
    lire();
    lumiere(); // l'en-tête est écrit : la lune lui laisse la place
    viser(true);
    if (premiere) {
      premiere = false;
      if (NEO.reduit || window.SANSFILM || NEO.filmVu('gagner')) poses();
      else film();
    }
    // les noms ont été mesurés avec une police de secours : on les remesure quand la vraie arrive
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(() => {
        Object.values(NOMS).forEach((q) => {
          q.t = null;
          q.l = q.n.offsetWidth;
          q.h = q.n.offsetHeight;
        });
        reveiller();
      });
    reveiller();
    if (neuf && NEO.surDefil) NEO.surDefil();
  }
  function film() {
    // la première fois, la rue s'allume : du plus rapide au plus long
    I.film = 0;
    E.vague = -1;
    D.iles.forEach((q) => {
      q.h = q.hv = q.bout = 0;
    });
    if (marche) marche.k = 0;
    compter(0);
    viser(true);
    E.cam.k = cible.k * 1.12;
  }
  entrer.tient = true;
  NEO.ENTREES.gagner = entrer;
  NEO.avances.push([
    'la rue des gains',
    function* (M0) {
      if (D) return;
      const d = disposer(montrees()),
        k = cle();
      yield;
      const A = window.ASTRES,
        hs = soir(A ? A.soleil(Date.now(), GWADA[0], GWADA[1]).el : -6);
      yield* MA.preparer(V2.couleurs(hs, null));
      if (!D && NEO.M === M0) avant = {cle: k, D: d};
    },
    3
  ]);

  /* ---------- les fiches ---------- */
  function ficheLire() {
    const q = (k) =>
        '<span class="tr-q" style="--c:' + NEON[k] + '">' + NEO.svg(DESSIN[k], 22) + B().esc(PT().GROUPES[k] || '') + '</span>',
      t = (c, x) => '<span class="tr-q" style="--c:' + c + '"><i></i>' + x + '</span>',
      L = [
        ['La hauteur', "Ce que la piste rapporte en un an, en commençant aujourd'hui. Un étage au-dessus de la boutique vaut 100 €."],
        [
          "L'enseigne",
          "La part allumée de l'anneau est ta chance de réussir : un anneau plein est sûr, une moitié d'anneau veut dire une chance sur deux. La même part des fenêtres est allumée."
        ],
        [
          'La distance',
          "Plus tu t'éloignes de chez toi, plus la piste demande de temps. Le bord du trottoir le dit aussi.",
          '<span class="tr-qs">' +
            t(TEMPO[0][1], '5 min ou moins') +
            t(TEMPO[1][1], '15 min ou moins') +
            t(TEMPO[2][1], '30 min ou moins') +
            t(TEMPO[3][1], 'plus long') +
            '</span>'
        ],
        [
          'La couleur',
          "De qui vient l'argent.",
          '<span class="tr-qs">' +
            ORDRE.filter((k) => D.iles.some((i) => i.p.groupe === k))
              .map(q)
              .join('') +
            '</span>'
        ],
        [
          'Le chemin en or',
          "Il part de chez toi et mène à la piste qui rapporte le plus par minute parmi celles que tu peux commencer aujourd'hui. Touche une autre enseigne : tu y vas."
        ],
        [
          "Les enseignes qui s'éteignent",
          'Glisse la date en bas : une prime périmée ferme sa boutique, une économie mensuelle rapetisse à chaque mois perdu.'
        ],
        [
          'Les échafaudages',
          "Personne ne connaît encore le montant : il faut poser la question. Dès que tu notes la réponse, l'immeuble prend sa vraie hauteur."
        ],
        [
          "L'or devant ta porte",
          "L'argent vraiment arrivé : un lingot pour 10 € vus sur ton compte ou notés par toi. L'immeuble qui l'a payé devient doré."
        ]
      ];
    NEO.feuille({
      id: 'tr-lire',
      classe: 'fp-fiche',
      titre: 'Lire la rue',
      html: '<dl class="tr-dl">' + L.map((x) => '<dt>' + x[0] + '</dt><dd>' + NEO.texte(x[1]) + (x[2] || '') + '</dd>').join('') + '</dl>'
    });
  }
  function ficheCalcul() {
    const b = B(),
      L = montrees().filter((p) => aPrendre(p) && gardee(p) && !p.inconnu),
      t = totaux(0);
    NEO.feuille({
      id: 'tr-calcul',
      classe: 'fp-fiche',
      titre: "<span>D'où sortent " + P0(t.a) + '</span>',
      html:
        "<p class=\"n-note\">Pour chaque enseigne : le gain d'ici un an, multiplié par sa chance de réussir. La somme n'est pas une promesse : c'est ce qu'on touche en moyenne quand on tente tout.</p>" +
        L.map((p) =>
          NEO.ligne('<b>' + b.esc(p.nom) + '</b>', P0(p.attendu), {
            sous: NEO.texte(PT().calcul(M(), p)),
            dsous: '× ' + Math.round(p.cert * 100) + NB + '%',
            act: 'tr-ile2',
            data: ' data-id="' + p.id + '"'
          })
        ).join('') +
        '<div class="tr-total"><span>Si tout marche</span><b>' +
        P(t.v) +
        '</b></div><div class="tr-total"><span>D\'après les chances</span><b>' +
        P(t.a) +
        '</b></div>'
    });
  }
  function ficheListe() {
    const b = B(),
      L = PT().liste(M()),
      G = [
        ['À faire maintenant', L.filter((p) => p.active && !p.inconnu)],
        ["En attente de l'argent", L.filter((p) => p.statut === 'attente' || p.statut === 'faite')],
        ['Argent arrivé', L.filter((p) => p.statut === 'touchee')],
        ['Le gain reste à demander', L.filter((p) => p.active && p.inconnu)],
        ['Plus tard', L.filter((p) => p.statut === 'plustard')],
        ['Trop tard', L.filter((p) => p.statut === 'coulee')],
        ["Pas pour toi : une condition n'est pas remplie", L.filter((p) => p.statut === 'ecartee' && p.ferme)],
        ['Écartées par toi', L.filter((p) => p.statut === 'ecartee' && !p.ferme)]
      ];
    NEO.feuille({
      id: 'tr-liste',
      classe: 'fp-fiche',
      titre: 'Tes pistes, de la plus rentable à la moins',
      html: G.filter((g) => g[1].length)
        .map(
          (g) =>
            '<h3 class="tr-h3">' +
            g[0] +
            '</h3>' +
            g[1]
              .map((p) =>
                NEO.ligne('<b>' + b.esc(p.nom) + '</b>', p.inconnu ? '?' : P0(p.gain), {
                  sous: TEMPS(p.effort) + ', ' + chances(p.cert) + (p.fin && p.active ? ', avant le ' + b.fj(p.fin) : ''),
                  dsous: p.inconnu ? '' : NEO.texte(b.eur0(p.parHeure) + ' par heure'),
                  act: 'tr-ile2',
                  data: ' data-id="' + p.id + '"'
                })
              )
              .join('')
        )
        .join('')
    });
  }
  Object.assign(NEO.ACTES, {
    'tr-ile': (b) => {
      if (I.sel === b.dataset.id) ouvrir(I.sel);
      else choisir(b.dataset.id);
    },
    'tr-ile2': (b) => ouvrir(b.dataset.id),
    'tr-ouvrir': () => {
      if (I.sel) ouvrir(I.sel);
    },
    'tr-tout': () => {
      choisir(null);
      const c = $('tr-ciel');
      if (c) c.focus({preventScroll: true});
    },
    'tr-lire': ficheLire,
    'tr-calcul': ficheCalcul,
    'tr-liste': ficheListe,
    'tr-jouer': () => jouer(!I.joue),
    'tr-filtre': (b) => {
      I.filtre = b.dataset.k;
      if (I.sel && !gardee(PT().trouver(M(), I.sel))) choisir(null);
      puces();
      fil();
      lire();
      reveiller();
      NEO.centrer($('tr-puces').querySelector('.on'));
    },
    'tr-or': () => {
      if (NEO.ficheCompteur) NEO.ficheCompteur();
    }
  });
  NEO.tresor = {
    une: (t) => {
      // une image du film, à la seconde demandée
      premiere = false;
      cancelAnimationFrame(boucle);
      film();
      for (let k = 0; k * 0.02 < t; k++) avancer(0.02);
      net = 1;
      peindre();
      boucle = 1;
    },
    choisir,
    attendre,
    jouer,
    voir: (id) => {
      const f = () => {
        NEO.glisser(0);
        choisir(id, {garder: 1});
      };
      if (NEO.espace !== 'gagner') {
        NEO.aller('gagner');
        setTimeout(f, 400);
      } else f();
    },
    etat: I,
    scene: () => ({E, D, MQ, marche}),
    sous,
    DESSIN,
    NEON,
    TEMPS,
    chances,
    limiteDe,
    totaux,
    filtrer: (k) => {
      I.filtre = k;
      puces();
      fil();
      lire();
      reveiller();
    },
    rafraichir: () => {
      if (el && NEO.M) entrer(NEO.M, NEO.T, el);
    },
    image: () => {
      // la rue à cette date, tout de suite et sans glisser
      if (I.joue) jouer(false);
      lire();
      lumiere();
      poses();
      viser(true);
      net = 1;
      peindre();
    }
  };
})();
