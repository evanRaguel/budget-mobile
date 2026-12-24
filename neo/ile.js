'use strict';
/* L'île 2034 : ton argent est une île. Un euro, un mètre carré de terre au sec : la mer est posée au niveau exact qui laisse cette surface.
   Un palmier par millier d'euros, un buisson par centaine, une construction par palier, un drapeau qui monte avec les dettes rendues.
   Sous zéro, il n'y a plus d'île : juste une barque et de la pluie. Le futur affiché est celui des Futurs parallèles, calculé par le même moteur. */
(function () {
  const NEO = window.NEO,
    R = window.RELIEF,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  if (!NEO || !R || !NEO.futurs) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, k) => a + (b - a) * k;
  const lisse = (a, b, x) => {
      const t = bor((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    },
    RAD = Math.PI / 180,
    GWADA = [16.25, -61.55];

  /* ---------- les paliers ---------- */
  // où se bâtit chaque construction : x vers la droite, z vers toi, rayon du sol aplani, orientation
  const SITES = {
    cabane: [-5.9, 11, 8, -0.35],
    jardin: [31.4, 26.4, 13, 0.55],
    maison: [-8, 45.3, 14, -0.12],
    phare: [72.5, 2.5, 11, 0.5],
    villa: [50.4, 98.9, 20, 0.38],
    village: [-156.6, 16.5, 22, -0.7]
  };
  // ce qui flotte suit le rivage : sa direction, en degrés depuis l'avant, et la profondeur qu'il lui faut
  const AU_BORD = {voilier: [-24, 5, 14], port: [-53, -0.9, 0], navire: [58, 15, 34]};
  const SENS = {
    cabane: 'la cabane',
    voilier: 'le voilier',
    jardin: 'le jardin',
    maison: 'la maison',
    phare: 'le phare',
    port: 'le port',
    villa: 'la villa',
    village: 'le village',
    navire: 'le trois-mâts'
  };
  const HAUTEUR = {cabane: 15, voilier: 23, jardin: 9, maison: 17, phare: 38, port: 13, villa: 17, village: 23, navire: 42};
  const DESSIN = {
    cabane: '<path d="M3 11l9-6 9 6M6 10v9M18 10v9M6 16h12M10 16v-4h4v4"/>',
    voilier: '<path d="M12 3v13M12 4l7 11h-7M10 7l-5 8h5M3 18h18l-3 3H6z"/>',
    jardin: '<path d="M12 21v-9M12 12c0-4 3-7 8-7 0 5-3 7-8 7zM12 16c0-3-3-6-7-6 0 4 3 6 7 6z"/>',
    maison: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
    phare: '<path d="M10 9h4l2 12H8zM9 9V6l3-2 3 2v3M4 6l3 1M20 6l-3 1M9 15h6"/>',
    port: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 11h8M4 14c0 4 4 7 8 7s8-3 8-7"/>',
    villa: '<path d="M3 20V11h9v9M12 20V6h9v14M2 20h20M15 10h3M15 14h3M6 15h3"/>',
    village: '<path d="M3 20v-7l4-3 4 3v7M11 20V8l4-5 4 5v12M2 20h20M15 11v3"/>',
    navire: '<path d="M12 3v14M12 4c4 2 5 6 4 10h-4M10 6c-3 2-4 5-3 8h3M3 17h18l-3 4H6z"/>'
  };
  let LP = null; // les paliers de cette personne
  function paliers() {
    const M = NEO.M;
    if (LP && LP.M === M) return LP;
    const b = B(),
      O = M.D.objectifs || [],
      co = O.find((o) => o.type === 'coussin'),
      r = M.proj.rows[1] || M.proj.rows[0],
      un = b.n(co && co.cible) || Math.round((r.fixe + M.proj.budVar) / 10) * 10;
    LP = [
      {v: un, f: 'cabane', nom: "Un mois d'avance", but: co},
      {v: 3 * un, f: 'voilier', nom: "Trois mois d'avance"}
    ].concat(
      [
        [5000, 'jardin'],
        [10000, 'maison'],
        [20000, 'phare'],
        [30000, 'port'],
        [50000, 'villa'],
        [75000, 'village'],
        [100000, 'navire']
      ].map((x) => ({v: x[0], f: x[1], nom: null, but: O.find((o) => o.type === 'patrimoine' && b.n(o.cible) === x[0])}))
    );
    LP.sort((x, y) => x.v - y.v).forEach((p, i) => {
      p.i = i;
    });
    LP.M = M;
    LP.un = un;
    return LP;
  }
  const titre = (p) => p.nom || P0(p.v);

  /* ---------- les futurs, lus chez les Futurs parallèles ---------- */
  const FU = NEO.futurs,
    futur = () => FU.liste().find((f) => f.id === I.futur) || FU.liste()[0],
    NM = () => NEO.M.traj.months.length;
  const valeur = (x, f) => FU.valeur(FU.calcul(f || futur()), bor(x, 0, NM()));
  const moisDe = (i) => NEO.M.traj.months[bor(Math.round(i), 1, NM()) - 1],
    quandMois = (i) => (i <= 0 ? "aujourd'hui" : B().fml(moisDe(i)));
  function depuis(V, v) {
    let k = V.length;
    while (k > 0 && V[k - 1] >= v) k--;
    return k < V.length ? k + 1 : -1;
  } // premier mois après lequel on ne repasse plus dessous
  const premier = (V, v) => {
    const k = V.findIndex((x) => x >= v);
    return k < 0 ? -1 : k + 1;
  };
  function train(c, x) {
    // ce que coûte un mois de vie à cette date : moyenne des 12 mois qui précèdent
    const k = bor(Math.round(x), 2, c.V.length);
    let s = 0,
      n = 0;
    for (let j = Math.max(1, k - 12); j < k; j++) {
      s += c.T.S[j] - (c.V[j] - c.V[j - 1]);
      n++;
    }
    return n ? s / n : 0;
  }
  const duree = (m) => {
    const b = B(),
      a = Math.floor(m / 12),
      r = Math.floor(m - a * 12);
    return m < 1 ? "moins d'un mois" : [a ? b.plural(a, 'an', 'ans') : '', r ? r + ' mois' : ''].filter(Boolean).join(' et ');
  };
  let DE = null;
  function dettes(x) {
    // part des dettes rendue à cette date
    const D = NEO.M.dettes,
      b = B();
    if (!DE || DE.M !== NEO.M) {
      DE = {M: NEO.M, L: []};
      D.list.forEach((d) => (d.prochaines || []).forEach((e) => DE.L.push([String(e.date).slice(0, 7), b.n(e.montant)])));
      DE.tot = D.rendu + D.reste;
      DE.fin = DE.L.reduce((a, e) => (e[0] > a ? e[0] : a), '');
    }
    const m = x <= 0 ? '' : moisDe(x),
      k = D.rendu + DE.L.reduce((s, e) => s + (e[0] <= m ? e[1] : 0), 0);
    return {part: DE.tot ? Math.min(1, k / DE.tot) : 1, fin: DE.fin, tot: DE.tot};
  }

  /* ---------- l'île se construit une fois ---------- */
  let T = null,
    AT = null,
    MO = {},
    STAT = 0,
    BATI = {},
    BORDS = {},
    SC = null,
    SOMMET = [1.5, -1.5];
  const PALMIERS = 150,
    BUISSONS = 1000;
  // d'une traite quand on ouvre l'écran, ou par petits morceaux avant (voir avance.js) : le même chantier, repris là où il en était
  let ouvert = null;
  function avancerIle() {
    if (T) return true;
    ouvert = ouvert || chantier();
    if (!ouvert.next().done) return false;
    ouvert = null;
    return true;
  }
  function batir() {
    while (!avancerIle());
  }
  function* chantier() {
    const terre = yield* R.fabrique(
      Object.keys(SITES).map((k) => ({x: SITES[k][0], z: SITES[k][1], r: SITES[k][2]})),
      6
    );
    const G = R.atelier(),
      O = R.OBJETS,
      L = [];
    paliers().forEach((p) => {
      const s = SITES[p.f];
      if (!s) return;
      const y = terre.haut(s[0], s[1]);
      BATI[p.f] = {x: s[0], y, z: s[1], a: s[3], v: p.v};
      G.poser(s[0], y, s[1], p.v, 1, s[3]);
      O[p.f](G);
      L.push([s[0], s[1], s[2] * 0.95]);
    });
    const libre = (x, z, m) => L.every((q) => Math.hypot(q[0] - x, q[1] - z) > q[2] + m),
      g = R.alea(5);
    // un arbre pousse quand sa terre est sortie de l'eau et que son compte est atteint
    const semer = function* (n, pas, bas, haut, marge, faire) {
      for (let k = 1; k <= n; k++) {
        const s = k * pas;
        if (k % Math.ceil(n / 24) === 0) yield;
        for (let e = 0; e < 60; e++) {
          const a = g() * 6.2832,
            r = Math.sqrt((s * (0.12 + 1.5 * g())) / Math.PI),
            x = r * Math.sin(a),
            z = r * Math.cos(a),
            q = terre.seuil(x, z);
          if (q > s * haut || q < s * bas || !libre(x, z, marge) || Math.hypot(x - SOMMET[0], z - SOMMET[1]) < 5) continue;
          faire(x, z, s, R.alea(k + n));
          break;
        }
      }
    };
    yield* semer(PALMIERS, 1000, 0.3, 0.93, 2, (x, z, s, h) => {
      G.poser(x, terre.haut(x, z) - 0.4, z, s, 0.92 + h() * 0.2);
      O.palmier(G, h);
      L.push([x, z, 2.6]);
    });
    yield* semer(BUISSONS, 100, 0.12, 0.9, 1, (x, z, s, h) => {
      G.poser(x, terre.haut(x, z) - 0.2, z, s, 1);
      O.buisson(G, h);
    });
    STAT = G.nombre();
    ['mat', 'drapeau', 'voilier', 'ponton', 'barque', 'toi', 'bouee', 'navire', 'oiseau'].forEach((k) => {
      const a = G.nombre();
      G.poser(0, 0, 0, 0, 1, 0);
      O[k](G);
      MO[k] = [a, G.nombre() - a];
    });
    AT = G.donnees();
    // le rivage, dans chaque direction utile
    [AU_BORD.voilier[0], AU_BORD.port[0], AU_BORD.navire[0], 7].forEach((d) => {
      const H = new Float32Array(260);
      let m = 1e9;
      for (let k = 0; k < 260; k++) {
        m = Math.min(m, terre.haut(k * 1.5 * Math.sin(d * RAD), k * 1.5 * Math.cos(d * RAD)));
        H[k] = m;
      }
      BORDS[d] = H;
    });
    T = terre;
  }
  function rive(d, niv) {
    const H = BORDS[d];
    let a = 0,
      b = H.length - 1;
    if (H[0] <= niv) return 0;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (H[m] > niv) a = m;
      else b = m;
    }
    return (a + bor((H[a] - niv) / Math.max(0.01, H[a] - H[b]), 0, 1)) * 1.5;
  }
  const surBord = (d, r) => [r * Math.sin(d * RAD), r * Math.cos(d * RAD)],
    pousse = (S, f) => {
      const q = bor((S - f * 0.985) / (f * 0.015 + 30), 0, 1);
      return q <= 0 ? 0 : 1 - Math.pow(1 - q, 3) + 0.2 * Math.sin(q * Math.PI) * q;
    };

  /* ---------- l'état ---------- */
  const VUES = [
      ['cote', 'Vue de côté'],
      ['ciel', 'Vue du ciel'],
      ['mer', "Au ras de l'eau"]
    ],
    HEURES = [
      [null, "La lumière de l'heure qu'il est"],
      [52, 'Lumière de midi'],
      [3.5, 'Coucher de soleil'],
      [-24, 'Lumière de la nuit']
    ];
  const I = {
    x: 0,
    S: 0,
    futur: 'tenir',
    vue: 'cote',
    heure: 0,
    visible: null,
    joue: 0,
    sel: null,
    az: 0,
    el: 0,
    zoom: 1,
    q: 1,
    L: 0,
    H: 0,
    vu: false,
    touche: 0,
    carte: 0
  };
  const E = {
    T: 20,
    S: 0,
    niv: 0,
    c: null,
    sol: [0, 1, 0],
    lun: [0, 1, 0],
    lune: 0,
    nuit: 0,
    orage: 0,
    nua: 0.34,
    vent: 0.35,
    dir: [0, 1, 0],
    lum: [1, 1, 1],
    amb: [0.5, 0.5, 0.5],
    phase: 0.5,
    cam: {az: 0, el: 0.3, dist: 300, cx: 0, cy: 0, cz: 0, fov: 0.9},
    tx: 0,
    ty: 0,
    L: 1,
    H: 1,
    d: 1,
    portee: 60,
    ombres: true,
    cleObjets: '',
    objets: [],
    lampes: [],
    rayons: null,
    carte: 0,
    nivs: new Float32Array(10),
    lampe: [0, 0, 0, 0]
  };
  let el = null,
    cv = null,
    boucle = 0,
    dernier = 0,
    lents = 0,
    cible = {el: 0.3, dist: 300},
    premiere = true,
    plat = null;
  const portrait = () => I.L < I.H * 0.9;

  /* ---------- la lumière ---------- */
  function lumiere() {
    // la hauteur du soleil et la phase de la lune sont vraies ; de gauche à droite, l'astre est placé pour bien éclairer l'île
    const A = window.ASTRES,
      t = Date.now(),
      force = HEURES[I.heure][0],
      hs = force != null ? force : A ? A.soleil(t, GWADA[0], GWADA[1]).el : 45,
      l = A ? A.lune(t, GWADA[0], GWADA[1]) : {el: 30, phase: 0.5, eclat: 1},
      hl = force != null && force < 0 ? 24 : l.el;
    const a0 = Math.atan((0.5 * Math.tan(E.cam.fov / 2) * I.L) / Math.max(1, I.H)),
      vers = (a, h) => [Math.sin(a) * Math.cos(h * RAD), Math.sin(h * RAD), -Math.cos(a) * Math.cos(h * RAD)],
      az = E.cam.az0 || 0;
    const m = window.HORIZON && window.HORIZON.S && window.HORIZON.S.meteo;
    E.nua = m && force == null ? bor(m.nuages, 0.14, 0.9) : 0.34;
    E.vent = m && force == null ? bor(m.vent, 0.15, 0.9) : 0.35;
    E.c = window.MER.teintes(hs);
    E.nuit = bor((-hs - 1) / 11, 0, 1);
    E.sol = vers(az + mix(a0, 118 * RAD, lisse(7, 32, hs)), hs);
    E.lune = hl > 1 && E.nuit > 0.05 ? 1 : 0;
    E.lun = vers(az + a0 * 0.9, Math.max(hl, 1));
    E.phase = l.phase;
    E.ecl = l.eclat;
    const j = lisse(-3, 15, hs),
      S = E.c[2],
      n = E.nuit * (E.lune ? 0.3 + 0.5 * l.eclat : 0.14);
    E.dir = window.SCENE.nrm(
      hs > -3
        ? [E.sol[0], Math.max(E.sol[1], 0.13), E.sol[2]]
        : E.lune
          ? [E.lun[0], Math.max(E.lun[1], 0.35), E.lun[2] + 0.5]
          : [0.3, 1, 0.4]
    );
    E.lum = [0, 1, 2].map((i) => S[i] * 1.04 * j + [0.44, 0.55, 0.8][i] * n);
    E.amb = [0, 1, 2].map((i) =>
      mix(mix(E.c[1][i], E.c[0][i], 0.42) * 0.5 + 0.07, [0.13, 0.18, 0.3][i] * (0.9 + 0.5 * (E.lune ? l.eclat : 0)), E.nuit)
    );
    if (SC && A && E.nuit > 0.02)
      SC.etoiles(
        A.etoiles(t, GWADA[0], GWADA[1]).map((s) => {
          const a = az + s.az * RAD,
            h = s.el * RAD;
          return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h), s.mag, s.bv];
        })
      );
  }

  /* ---------- la caméra ---------- */
  function viser(net) {
    // l'île tient toujours dans l'écran, du banc de sable à la grande île
    const S = I.S,
      r = S > 0 ? Math.sqrt(S / Math.PI) * 1.24 + 15 : 30,
      p = portrait(),
      c = E.cam,
      haut = Math.max(6, T.sommet - E.niv),
      a = I.L / Math.max(1, I.H),
      v = I.vue;
    c.fov = (p ? 54 : 40) * RAD;
    const ty = Math.tan(c.fov / 2),
      tx = ty * a;
    const inc = v === 'ciel' ? 86 : v === 'mer' ? 5 : p ? 24 : 18;
    cible.el = bor(inc * RAD + I.el, 3 * RAD, 88 * RAD);
    const R0 = v === 'ciel' ? Math.max(r * 1.06, S > 0 ? 0 : 40) : r,
      place = p ? 1.03 : 0.66;
    cible.dist = Math.max(R0 / (tx * place), (haut * 0.62 + R0 * Math.sin(cible.el)) / (ty * (p ? 0.62 : 0.7))) / I.zoom;
    cible.cy = v === 'ciel' ? 0 : haut * (v === 'mer' ? 0.34 : 0.26);
    E.portee = Math.max(40, Math.sqrt(Math.max(0, S) / Math.PI) * 1.75 + 30);
    cible.tx = p ? 0 : 0.17;
    cible.ty = p ? (v === 'ciel' ? -0.08 : -0.09) : -0.08;
    if (net) {
      c.el = cible.el;
      c.dist = cible.dist;
      c.cy = cible.cy;
      E.tx = cible.tx;
      E.ty = cible.ty;
      c.az = I.az;
    }
  }
  function avancer(dt) {
    // tout glisse vers sa cible ; renvoie vrai tant que quelque chose bouge
    let b = false;
    const n = NM(),
      va = (o, k, v, f, e) => {
        const d = v - o[k];
        if (Math.abs(d) > e) {
          o[k] += d * (NEO.reduit ? 1 : 1 - Math.exp(-dt * f));
          b = true;
        } else o[k] = v;
      };
    if (I.joue) {
      const k = (((performance.now() - I.joue) / (n - I.depart)) * n) / 9000 || 0,
        q = bor(k, 0, 1);
      I.x = I.depart + (n - I.depart) * (q * q * (3 - 2 * q));
      if (q >= 1) jouer(false);
      I.S = valeur(I.x);
      b = true;
      lire(true);
    } else va(I, 'S', valeur(I.x), 7, Math.max(0.5, Math.abs(I.S) * 2e-4));
    viser(false);
    const c = E.cam;
    va(c, 'el', cible.el, 4.5, 0.0008);
    va(c, 'dist', cible.dist, 4.5, cible.dist * 4e-4);
    va(c, 'cy', cible.cy, 4.5, 0.02);
    va(E, 'tx', cible.tx, 4.5, 0.001);
    va(E, 'ty', cible.ty, 4.5, 0.001);
    if (I.elan) {
      I.az += I.elan * dt;
      I.elan *= Math.exp(-dt * 3.2);
      if (Math.abs(I.elan) < 0.01) I.elan = 0;
      b = true;
    }
    c.az = I.az + (NEO.reduit || I.vue === 'ciel' ? 0 : Math.sin(E.T * 0.11) * 0.1);
    va(I, 'carte', I.vue === 'ciel' ? 1 : 0, 5, 0.01);
    return b;
  }

  /* ---------- ce qui bouge avec l'argent et avec le temps ---------- */
  const LAMPES = {
      cabane: [[0.8, 4.2, 1.2, 13, 0]],
      maison: [
        [-4.4, 3.4, 3.6, 13, 0],
        [4.4, 3.4, 3.6, 13, 0],
        [0, 8.3, 5.2, 8, 0]
      ],
      phare: [
        [0, 30.4, 0, 46, 1],
        [8, 1.6, 4.4, 10, 0]
      ],
      villa: [
        [-6, 3, 1.6, 17, 0],
        [1, 3, 1.6, 17, 0],
        [3.2, 8, 0.4, 16, 0],
        [-3, 1.3, 6, 24, 2]
      ],
      village: [
        [0, 11, 9.4, 13, 0],
        [-14, 2, 8.4, 9, 0],
        [12, 2, 7.4, 9, 0],
        [-4, 2, 20.4, 9, 0]
      ]
    },
    CHAUD = [
      [1, 0.74, 0.38],
      [1, 0.9, 0.62],
      [0.28, 0.92, 0.95]
    ];
  function peupler() {
    const S = I.S,
      t = E.T,
      L = E.objets,
      La = E.lampes,
      niv = (E.niv = T.niveau(S)),
      n = Math.max(E.nuit, 0);
    L.length = 0;
    La.length = 0;
    E.S = S;
    E.rayons = null;
    E.lampe = [0, 0, 0, 0];
    const houle = (k) => Math.sin(t * 1.1 + k) * 0.35 * (0.5 + E.vent + E.orage);
    const D = dettes(I.x),
      my = T.haut(SOMMET[0], SOMMET[1]) - niv;
    L.push({m: 'mat', x: SOMMET[0], y: my, z: SOMMET[1], e: 1});
    L.push({
      m: 'drapeau',
      x: SOMMET[0] + 0.2,
      y: my + 6 + 15.4 * D.part,
      z: SOMMET[1],
      e: 1,
      a: -0.35,
      sansOmbre: 1,
      teinte: D.part >= 1 ? [0.28, 0.94, 0.82] : [1, 0.55, 0.47]
    });
    if (S > 0) {
      const r = Math.max(2, rive(7, niv + 1.3) - 3),
        p = surBord(7, r);
      L.push({m: 'toi', x: p[0], y: T.haut(p[0], p[1]) - niv, z: p[1], e: bor(S / 60, 0, 1), a: 0.1});
      if (n > 0.1) {
        const f = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3),
          q = surBord(7, r - 3.4);
        La.push([q[0] + 2.6, T.haut(q[0], q[1]) - niv + 1.2, q[1], 17 * f, 1, 0.52, 0.16, n]);
        E.lampe = [q[0] + 2.6, T.haut(q[0], q[1]) - niv + 2, q[1], 0.55 * f];
      }
    } else {
      const y = houle(0) - 0.3;
      L.push({m: 'barque', x: 3, y, z: 15, e: 1.5, a: 0.35 + Math.sin(t * 0.3) * 0.12, sansOmbre: 1});
      L.push({m: 'toi', x: 3, y: y + 0.8, z: 15, e: 0.95, a: 0.3, sansOmbre: 1});
      La.push([6, y + 5, 17, 14, 1, 0.8, 0.45, 0.9]);
    }
    paliers().forEach((p) => {
      const e = pousse(S, p.v),
        b = BATI[p.f],
        bo = AU_BORD[p.f];
      if (b) {
        if (e > 0.5 && n > 0.04)
          (LAMPES[p.f] || []).forEach((l) => {
            const c = Math.cos(b.a),
              s = Math.sin(b.a),
              k = CHAUD[l[4]];
            La.push([b.x + l[0] * c + l[2] * s, b.y - niv + l[1], b.z - l[0] * s + l[2] * c, l[3], k[0], k[1], k[2], n * 0.95]);
          });
        if (p.f === 'phare' && e > 0.9 && n > 0.2) phare(b, niv, n);
        return;
      }
      if (e <= 0 || !bo) return;
      const q = surBord(bo[0], rive(bo[0], niv - bo[1]) + bo[2]),
        a = bo[0] * RAD;
      p.pos = q;
      if (p.f === 'port') {
        L.push({m: 'ponton', x: q[0], y: 0, z: q[1], e, a});
        [
          [8.5, 27, 1.2],
          [-7, 22, -0.5],
          [15, 41, 0.3]
        ].forEach((k, j) => {
          const c = Math.cos(a),
            s = Math.sin(a);
          L.push({
            m: 'barque',
            x: q[0] + k[0] * c + k[1] * s,
            y: houle(j * 2),
            z: q[1] - k[0] * s + k[1] * c,
            e: e * 1.15,
            a: a + k[2] + Math.sin(t * 0.4 + j) * 0.08,
            sansOmbre: 1
          });
        });
        if (n > 0.04)
          [14, 27, 37].forEach((z) => {
            const c = Math.cos(a),
              s = Math.sin(a);
            La.push([q[0] - 2.1 * c + z * s, 6, q[1] + 2.1 * s + z * c, 11, 1, 0.78, 0.42, n]);
          });
      } else {
        L.push({
          m: p.f,
          x: q[0],
          y: houle(p.i),
          z: q[1],
          e: e * (p.f === 'navire' ? 1 : 1.1),
          a: a * 0.4 + 0.5 + Math.sin(t * 0.25 + p.i) * 0.14,
          sansOmbre: 1
        });
        if (n > 0.04) La.push([q[0], 4, q[1], p.f === 'navire' ? 16 : 10, 1, 0.8, 0.45, n]);
      }
    });
    prochains().forEach((p, j) => {
      const q = lieu(p);
      if (!q) return;
      L.push({m: 'bouee', x: q[0], y: houle(j * 3 + 1) * 1.5, z: q[1], e: 1.1, a: Math.sin(t * 0.5 + j) * 0.2, sansOmbre: 1});
      if (n > 0.04 || E.orage > 0.3)
        La.push([q[0], 6 + houle(j * 3 + 1), q[1], 12 * (Math.sin(t * 2.4 + j * 2) > 0 ? 1 : 0.35), 1, 0.36, 0.28, Math.max(n, E.orage)]);
    });
    if (!NEO.reduit && S > 0 && I.vue !== 'ciel')
      for (let k = 0; k < 5; k++) {
        const a = t * (0.1 + k * 0.012) + k * 1.4,
          r = Math.sqrt(S / Math.PI) * (0.65 + 0.13 * k) + 16;
        L.push({
          m: 'oiseau',
          x: Math.cos(a) * r,
          y: my + 22 + k * 3 + Math.sin(t * 0.5 + k) * 2,
          z: Math.sin(a) * r,
          e: 0.95,
          a: -a - Math.PI / 2,
          sansOmbre: 1
        });
      }
    E.orage += ((S < 0 ? lisse(0, -260, S) * 0.85 + 0.15 : 0) - E.orage) * (NEO.reduit ? 1 : 0.06);
    if (E.orage < 0.004) E.orage = 0;
    E.cleObjets = S.toFixed(0) + D.part.toFixed(2);
    E.carte = I.carte;
    paliers().forEach((p, i) => {
      E.nivs[i] = T.niveau(p.v) - niv + 900;
    });
    E.nivs[9] = 0;
  }
  function phare(b, niv, n) {
    // deux pinceaux de lumière qui balaient la mer (en relief seulement : à plat, il n'y a pas d'œil)
    if (!E.oeil) return;
    const o = [b.x, b.y - niv + 30.4, b.z],
      a = [],
      K = 230,
      W = 0.075;
    [0, Math.PI].forEach((d) => {
      const q = E.T * 0.55 + d,
        v = [Math.sin(q), -0.035, Math.cos(q)],
        u = window.SCENE.nrm(window.SCENE.crx(v, [E.oeil[0] - o[0], E.oeil[1] - o[1], E.oeil[2] - o[2]])),
        pt = (k, w, al) => [o[0] + v[0] * k + u[0] * w, o[1] + v[1] * k + u[1] * w, o[2] + v[2] * k + u[2] * w, al];
      [1, -1].forEach((s) => a.push(...pt(0, 0, 0.85), ...pt(K, K * W * s, 0), ...pt(K, 0, 0.16)));
    });
    E.rayons = {a: new Float32Array(a), col: [0.95 * n, 0.8 * n, 0.5 * n]};
  }
  function lieu(p) {
    const b = BATI[p.f];
    if (b) return [b.x, b.z];
    const o = AU_BORD[p.f],
      nv = T.niveau(p.v);
    return surBord(o[0], rive(o[0], nv - o[1]) + o[2]);
  }
  const prochains = () => {
    const V = FU.calcul(futur()).V;
    return paliers()
      .filter((p) => p.v > I.S && premier(V, p.v) > 0)
      .slice(0, I.vue === 'ciel' ? 9 : portrait() ? 1 : 2);
  };

  /* ---------- les noms posés sur l'île ---------- */
  let NOMS = {};
  const NB = '\u00a0';
  function etiquettes() {
    const V = FU.calcul(futur()).V,
      L = [],
      D = dettes(I.x),
      P1 = prochains(),
      ciel = I.vue === 'ciel',
      p0 = portrait(),
      acquis = paliers().filter((p) => I.S >= p.v);
    (ciel ? acquis : acquis.slice(p0 ? -2 : -5)).reverse().forEach((p, k) => {
      const q = BATI[p.f] ? [BATI[p.f].x, BATI[p.f].z] : p.pos;
      if (!q) return;
      const b = BATI[p.f],
        i = depuis(V, p.v);
      L.push({
        k: p.f,
        x: q[0],
        y: (b ? b.y - E.niv : 0) + (ciel ? 2 : HAUTEUR[p.f]),
        z: q[1],
        t: titre(p),
        s: p0 && !ciel ? '' : i > 0 && i <= I.x ? 'depuis ' + court(i) : p.v <= NEO.M.solde ? 'déjà là' : quandMois(premier(V, p.v)),
        pr: k
      });
    });
    P1.forEach((p, k) => {
      const q = lieu(p),
        i = premier(V, p.v);
      L.push({k: p.f, x: q[0], y: 0, z: q[1], t: titre(p), s: court(i), av: 1, pr: 0.5 + k});
    });
    if (!ciel)
      L.push({
        k: 'dettes',
        x: SOMMET[0],
        y: T.haut(SOMMET[0], SOMMET[1]) - E.niv + 24,
        z: SOMMET[1],
        t: D.part >= 1 ? 'Dettes rendues' : Math.floor(D.part * 100) + NB + '% des dettes rendues',
        s: D.part >= 1 ? '' : D.fin ? 'tout en ' + court(NEO.M.traj.months.indexOf(D.fin) + 1) : '',
        pr: 1.5
      });
    return L.sort((a, b) => a.pr - b.pr);
  }
  const court = (i) => {
    if (i <= 0) return "aujourd'hui";
    const m = moisDe(i);
    return B().MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  };
  function poserNoms() {
    const z = $('l-noms');
    if (!z) return;
    const L = etiquettes(),
      pris = [],
      bas = $('l-pied').offsetTop - 10,
      hautT = $('l-tete').offsetTop + $('l-tete').offsetHeight + 6,
      vus = {};
    const lu = $('l-lu');
    if (lu && !lu.hidden) pris.push([lu.offsetLeft, lu.offsetTop, lu.offsetWidth, lu.offsetHeight]);
    const o = $('l-outils');
    if (o) pris.push([o.offsetLeft - 4, o.offsetTop - 4, o.offsetWidth + 8, o.offsetHeight + 8]);
    if (!portrait()) pris.push([0, 0, $('l-tete').offsetLeft + Math.min(640, $('l-tete').offsetWidth), hautT]);
    L.forEach((q) => {
      const p = ou(q.x, q.y, q.z);
      if (!p) return;
      let n = NOMS[q.k];
      if (!n) {
        n = NOMS[q.k] = document.createElement('button');
        n.type = 'button';
        n.className = 'l-nom';
        n.dataset.act = 'l-nom';
        n.dataset.k = q.k;
        z.appendChild(n);
      }
      const h = '<b>' + q.t + '</b>' + (q.s ? '<small>' + q.s + '</small>' : '');
      if (n._h !== h) {
        n._h = h;
        n.innerHTML = h;
        n._l = n.offsetWidth;
        n._t = n.offsetHeight;
      }
      n.classList.toggle('av', !!q.av);
      n.classList.toggle('on', I.sel === q.k);
      const l = n._l || 90,
        t = n._t || 38,
        x = bor(p[0] - l / 2, 8, I.L - l - 8),
        y = q.av ? p[1] + 13 : p[1] - t - 9;
      if (
        p[0] < -20 ||
        p[0] > I.L + 20 ||
        y < (portrait() ? hautT : 70) ||
        y + t > bas ||
        pris.some((r) => x < r[0] + r[2] + 5 && x + l + 5 > r[0] && y < r[1] + r[3] + 3 && y + t + 3 > r[1])
      )
        return;
      pris.push([x, y, l, t]);
      vus[q.k] = 1;
      n.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      n.style.setProperty('--t', bor(p[0] - x, 10, l - 10).toFixed(0) + 'px');
    });
    Object.keys(NOMS).forEach((k) => {
      const c = !vus[k];
      if (NOMS[k]._c !== c) {
        NOMS[k]._c = c;
        NOMS[k].classList.toggle('cache', c);
        NOMS[k].tabIndex = c ? -1 : 0;
      }
    });
  }
  const ou = (x, y, z) => (SC ? SC.projeter(E, x, y, z) : [plat.x0 + x * plat.k, plat.y0 + z * plat.k, 1]);

  /* ---------- sans puce graphique : l'île vue du ciel, peinte à plat ---------- */
  function peindrePlat() {
    const c = cv.getContext('2d'),
      G = 260,
      D = 250;
    if (!c) return;
    if (!plat || !plat.a) {
      const a = new Float32Array(G * G),
        o = new Float32Array(G * G),
        h = new Float32Array(G * G);
      for (let j = 0; j < G; j++)
        for (let i = 0; i < G; i++) {
          const x = ((i / (G - 1)) * 2 - 1) * D,
            z = ((j / (G - 1)) * 2 - 1) * D;
          a[j * G + i] = T.seuil(x, z);
          h[j * G + i] = R.hauteurDe(a[j * G + i]);
        }
      for (let j = 1; j < G - 1; j++)
        for (let i = 1; i < G - 1; i++) {
          const k = j * G + i;
          o[k] = bor(0.8 + ((h[k + 1] - h[k - 1]) * -0.1 + (h[k + G] - h[k - G]) * -0.08), 0.42, 1.25);
        }
      const t = document.createElement('canvas');
      t.width = t.height = G;
      plat = {a, o, h, t};
    }
    const g = plat.t.getContext('2d'),
      im = g.createImageData(G, G),
      d = im.data,
      S = I.S,
      niv = E.niv,
      C = E.c,
      j0 = mix(1, 0.42, E.nuit);
    for (let k = 0; k < G * G; k++) {
      const y = plat.h[k] - niv,
        i = k * 4;
      let r,
        v,
        b,
        s = plat.o[k];
      if (y >= 0) {
        [r, v, b] = y < 2.4 ? [0.96, 0.86, 0.66] : y < 14 ? [0.42, 0.62, 0.27] : y < 40 ? [0.2, 0.46, 0.22] : [0.52, 0.46, 0.38];
      } else {
        const q = Math.exp(y * 0.1),
          w = Math.exp(y * 0.5);
        r = mix(mix(C[4][0], C[3][0], q), 0.9, w * 0.6);
        v = mix(mix(C[4][1], C[3][1], q), 0.92, w * 0.6);
        b = mix(mix(C[4][2], C[3][2], q), 0.8, w * 0.6);
        s = 1;
        if (y > -0.7) {
          r = v = b = 0.96;
        }
      }
      d[i] = r * s * j0 * 255;
      d[i + 1] = v * s * j0 * 255;
      d[i + 2] = b * s * (j0 * 0.9 + 0.1) * 255;
      // l'eau se fond dans la mer avant le bord de l'image, sinon on voit le carré
      const u =
        y >= 0 ? 0 : bor((Math.max(Math.abs((k % G) / (G - 1) - 0.5), Math.abs(Math.floor(k / G) / (G - 1) - 0.5)) - 0.34) / 0.15, 0, 1);
      d[i + 3] = 255 * (1 - u * u * (3 - 2 * u));
    }
    g.putImageData(im, 0, 0);
    const w = Math.round(I.L * E.d),
      h = Math.round(I.H * E.d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const rv = (S > 0 ? Math.sqrt(S / Math.PI) * 1.24 + 15 : 30) / I.zoom,
      ax = portrait() ? 0.5 : 0.6,
      k = Math.min(I.L * (portrait() ? 0.92 : 0.6), I.H * 0.46) / (2 * rv),
      y0 = I.H * (portrait() ? 0.56 : 0.54);
    plat.k = k;
    plat.x0 = I.L * ax;
    plat.y0 = y0;
    c.setTransform(E.d, 0, 0, E.d, 0, 0);
    const q = (v) => 'rgb(' + v.map((x) => Math.round(bor(x * j0, 0, 1) * 255)).join() + ')';
    c.fillStyle = q(C[4]);
    c.fillRect(0, 0, I.L, I.H);
    c.imageSmoothingQuality = 'high';
    c.drawImage(plat.t, plat.x0 - D * k, y0 - D * k, 2 * D * k, 2 * D * k);
    const n = Math.min(PALMIERS, Math.floor(S / 1000));
    c.fillStyle = '#fff';
    paliers()
      .filter((p) => S >= p.v)
      .forEach((p) => {
        const l = BATI[p.f] ? [BATI[p.f].x, BATI[p.f].z] : (p.pos = lieu(p)),
          x = plat.x0 + l[0] * k,
          y = y0 + l[1] * k;
        c.beginPath();
        c.arc(x, y, 7, 0, 7);
        c.fillStyle = '#ffd36a';
        c.fill();
        c.lineWidth = 2.5;
        c.strokeStyle = '#04182b';
        c.stroke();
      });
    return n;
  }

  /* ---------- les mots ---------- */
  const cache = (t) => '<span class="n-m">' + t + '</span>',
    carres = (S) => cache(B().n(Math.round(S)).toLocaleString('fr-FR') + NB + 'm²'); // tout ce qui trahit un montant se floute avec lui
  function lire(leger) {
    if (!el) return;
    const x = Math.round(I.x),
      c = FU.calcul(futur()),
      S = I.joue ? I.S : valeur(x),
      b = B(),
      g = $('l-grand');
    $('l-etiq').textContent = 'Ton île, ' + (x <= 0 ? "aujourd'hui" : 'fin ' + quandMois(x));
    g.innerHTML = P0(S);
    g.classList.toggle('neg', S < 0);
    const m = train(c, x),
      so = $('l-sous'),
      pm = $('l-petit');
    let s, q;
    if (S >= 0) {
      const n = Math.floor(S / 1000);
      s = carres(S) + ' de terre, 1' + NB + 'm² par euro.';
      q =
        m > 0
          ? 'De quoi vivre ' +
            cache(duree(S / m)) +
            ' sans salaire. ' +
            (n > PALMIERS
              ? cache(PALMIERS + ' palmiers') + " : l'île est pleine."
              : n
                ? cache(b.plural(n, 'palmier', 'palmiers')) + ", un par millier d'euros."
                : '')
          : '';
    } else {
      const k = c.V.findIndex((v, i) => i + 1 >= x && v >= 0);
      s = "Ton île est sous l'eau.";
      q = 'Il manque ' + P0(-S) + ' pour la revoir.' + (k >= 0 ? ' Elle ressort en ' + b.fml(c.mois[k]) + '.' : '');
    }
    if (so._h !== s) {
      so._h = s;
      so.innerHTML = s;
    }
    if (pm._h !== q) {
      pm._h = q;
      pm.innerHTML = q;
    }
    lireCreux(S, x);
    const f = $('l-fil');
    f.setAttribute('aria-valuenow', x);
    f.setAttribute('aria-valuetext', $('l-etiq').textContent + ' : ' + (NEO.pref.discret ? 'montant caché' : b.eur0(S)));
    curseur();
    if (!leger && I.sel) choisir(I.sel, true);
  }
  // le grand chiffre ne cache pas le trou qui le précède : combien de mois sous zéro avant cette date, et ce qui l'éviterait
  function lireCreux(S, x) {
    const z = $('l-creux'),
      r = S < 0 ? NEO.creux.phrase(futur()) : NEO.creux.phrase(futur(), x),
      h = !r
        ? ''
        : NEO.svg('<path d="M12 4l9 16H3zM12 10v4M12 17v.1"/>', 20) +
          '<span>' +
          (S < 0 && !r.muet ? P0(r.C.plus) + " de plus par mois l'éviteraient" : r.t) +
          '</span>' +
          NEO.svg('<path d="M9 6l6 6-6 6"/>', 18);
    if (z._h === h) return;
    z._h = h;
    z.innerHTML = h;
    z.hidden = !h;
  }
  function curseur() {
    const f = $('l-fil'),
      c = $('l-pouce');
    if (!f || !FIL) return;
    const x = FIL.x(I.x),
      y = FIL.y(valeur(I.x));
    c.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    f.style.setProperty('--x', x.toFixed(1) + 'px');
  }
  let FIL = null;
  function fil() {
    // le temps, en bas : le profil de ton solde jusqu'en 2034, et chaque palier sur sa date
    const z = $('l-fil');
    if (!z || !z.clientWidth) return;
    const L = z.clientWidth,
      H = z.clientHeight,
      c = FU.calcul(futur()),
      n = NM(),
      V = [NEO.M.solde].concat(c.V),
      hi = Math.max(1000, ...V),
      lo = Math.min(0, ...V),
      g = 9,
      h0 = 9,
      h1 = H - 22,
      x = (i) => g + (i / n) * (L - 2 * g),
      y = (v) => h0 + ((hi - v) / (hi - lo)) * (h1 - h0),
      pt = V.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L');
    FIL = {x, y, i: (px) => bor(((px - g) / (L - 2 * g)) * n, 0, n)};
    const y0 = y(0),
      co = coul(futur());
    const an = NEO.M.traj.months.map((m, i) => [m, i]).filter((q) => q[0].slice(5) === '01' && (L > 520 || +q[0].slice(0, 4) % 2 === 0)),
      jal = paliers()
        .map((p) => [p, depuis(c.V, p.v)])
        .filter((q) => q[1] > 0);
    z.querySelector('svg') && z.querySelector('svg').remove();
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
        '" aria-hidden="true"><defs><clipPath id="l-h"><rect x="0" y="0" width="' +
        L +
        '" height="' +
        y0.toFixed(1) +
        '"/></clipPath><clipPath id="l-b"><rect x="0" y="' +
        y0.toFixed(1) +
        '" width="' +
        L +
        '" height="' +
        H +
        '"/></clipPath></defs><path d="M' +
        x(0) +
        ' ' +
        y0 +
        'L' +
        pt +
        'L' +
        x(n) +
        ' ' +
        y0 +
        'Z" fill="' +
        co +
        '" fill-opacity=".30" clip-path="url(#l-h)"/><path d="M' +
        x(0) +
        ' ' +
        y0 +
        'L' +
        pt +
        'L' +
        x(n) +
        ' ' +
        y0 +
        'Z" fill="#ff8d78" fill-opacity=".55" clip-path="url(#l-b)"/><path d="M' +
        pt +
        '" fill="none" stroke="' +
        co +
        '" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#l-h)"/><path d="M' +
        pt +
        '" fill="none" stroke="#ff8d78" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#l-b)"/>' +
        jal
          .map(
            (q) =>
              '<circle cx="' +
              x(q[1]).toFixed(1) +
              '" cy="' +
              y(c.V[q[1] - 1]).toFixed(1) +
              '" r="3.6" fill="#ffd36a" stroke="#04182b" stroke-width="1.4"/>'
          )
          .join('') +
        an
          .map(
            (q) =>
              '<text x="' +
              bor(x(q[1] + 1), 18, L - 18).toFixed(1) +
              '" y="' +
              (H - 4) +
              '" text-anchor="middle">' +
              q[0].slice(0, 4) +
              '</text>'
          )
          .join('') +
        '</svg>'
    );
    curseur();
  }
  const coul = (f) => FU.couleur(f) || '#46f0d2';
  let CLE = '';
  const empreinte = () =>
    I.futur +
    FU.liste()
      .map((f) => f.id + f.nom + JSON.stringify(f.S))
      .join('|');
  function futurs() {
    CLE = empreinte();
    const z = $('l-futurs'),
      gx = z.scrollLeft;
    z.innerHTML = FU.liste()
      .map(
        (f) =>
          '<button type="button" data-act="l-futur" data-id="' +
          B().esc(f.id) +
          '" aria-pressed="' +
          (f.id === I.futur) +
          '" class="' +
          (f.id === I.futur ? 'on' : '') +
          '"><i style="--p:' +
          coul(f) +
          '"></i>' +
          B().esc(f.nom) +
          '</button>'
      )
      .join('');
    z.scrollLeft = gx;
    const on = z.querySelector('.on');
    if (on) NEO.centrer(on);
  }

  /* ---------- choisir quelque chose ---------- */
  function choisir(k, garder) {
    // un palier, les dettes, ou un point de terre {a: surface à laquelle il sort de l'eau}
    const z = $('l-lu');
    if (!z) return;
    if (k == null || (!garder && I.sel === k)) {
      I.sel = null;
      z.hidden = true;
      return;
    }
    I.sel = k;
    const V = FU.calcul(futur()).V,
      b = B();
    let t, s, d;
    if (k === 'dettes') {
      const D = dettes(I.x);
      t = D.part >= 1 ? 'Toutes tes dettes sont rendues' : Math.floor(D.part * 100) + NB + '% de tes dettes rendues';
      s = D.fin ? 'Le drapeau arrive en haut en ' + b.fml(D.fin) : 'Plus rien à rendre';
      d = '<path d="M6 21V4M6 5h11l-3 4 3 4H6"/>';
    } else if (typeof k === 'string') {
      const p = paliers().find((q) => q.f === k),
        i = depuis(V, p.v),
        j = premier(V, p.v);
      t = titre(p) + ', ' + SENS[p.f];
      s =
        I.S >= p.v
          ? i > 0 && i <= I.x
            ? 'Au sec pour de bon depuis ' + b.fml(moisDe(i))
            : 'Au sec, mais pas encore pour de bon'
          : j > 0
            ? 'Au sec en ' + b.fml(moisDe(j))
            : 'Pas avant 2035 dans ce futur';
      d = DESSIN[p.f];
    } else {
      const a = Math.round(k.a / 10) * 10,
        i = premier(V, k.a);
      t = 'Cette terre sort à ' + P0(a);
      s =
        k.a <= I.S
          ? 'Au sec' + (i > 0 && i <= I.x ? ' depuis ' + b.fml(moisDe(depuis(V, k.a) > 0 ? depuis(V, k.a) : i)) : '')
          : i > 0
            ? 'Au sec en ' + b.fml(moisDe(i))
            : 'Pas avant 2035 dans ce futur';
      d = '<path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.4"/>';
    }
    z.hidden = false;
    z.innerHTML = '<em>' + NEO.svg(d, 24) + '</em><span><b>' + t + '</b><small>' + s + '</small></span>' + NEO.svg(NEO.IC.suite, 18);
  }
  function toucher(px, py) {
    // une terre, ou la mer près de la côte
    if (!SC) {
      const x = (px - plat.x0) / plat.k,
        z = (py - plat.y0) / plat.k;
      if (Math.hypot(x, z) > 240) {
        choisir(null);
        return;
      }
      I.marque = [x, z];
      choisir({a: T.seuil(x, z)});
      return;
    }
    const d = SC.rayon(E, px, py),
      o = E.oeil;
    let t = 0,
      pas = E.cam.dist * 0.02,
      av = 0;
    for (let k = 0; k < 260; k++) {
      const x = o[0] + d[0] * t,
        y = o[1] + d[1] * t,
        z = o[2] + d[2] * t,
        r = Math.hypot(x, z),
        h = r < 420 ? Math.max(T.haut(x, z) - E.niv, 0) : 0;
      if (y <= h) {
        let a = av,
          b = t;
        for (let j = 0; j < 10; j++) {
          const m = (a + b) / 2,
            mx = o[0] + d[0] * m,
            mz = o[2] + d[2] * m;
          if (o[1] + d[1] * m <= Math.max(T.haut(mx, mz) - E.niv, 0)) b = m;
          else a = m;
        }
        const mx = o[0] + d[0] * b,
          mz = o[2] + d[2] * b;
        if (Math.hypot(mx, mz) > 300) break;
        I.marque = [mx, mz];
        choisir({a: T.seuil(mx, mz)});
        return;
      }
      av = t;
      t += Math.max(pas * 0.4, Math.min(pas * 3, (y - h) * 0.6));
      if (d[1] >= 0 && y > 200) break;
    }
    choisir(null);
  }

  /* ---------- la vie de la scène ---------- */
  function mesurer() {
    if (!el || !el.offsetWidth) return;
    I.L = E.L = el.offsetWidth;
    I.H = E.H = el.offsetHeight;
    E.d = Math.min(devicePixelRatio || 1, I.L > 900 ? 1.5 : 2) * I.q;
  }
  const actif = () => I.visible !== false && NEO.espace === 'futur' && !document.hidden;
  function peindre(ms) {
    E.T = NEO.reduit ? 20 : (ms / 1000) % 3600;
    if (!E.oeil && SC) {
      E.niv = T.niveau(I.S);
      viser(true);
      SC.camera(E);
    }
    peupler();
    if (SC) {
      SC.dessiner(E);
    } else peindrePlat();
    poserNoms();
    const q = $('l-marque');
    if (I.marque && I.sel && typeof I.sel === 'object') {
      const h = Math.max(T.haut(I.marque[0], I.marque[1]) - E.niv, 0),
        p = ou(I.marque[0], h, I.marque[1]);
      q.hidden = !p;
      if (p) q.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)';
    } else q.hidden = true;
  }
  function image(ms) {
    boucle = 0;
    if (!actif()) {
      dernier = 0;
      return;
    }
    const calme = performance.now() - I.touche;
    if (dernier && calme > 9000 && !I.joue && ms - dernier < 30) {
      boucle = requestAnimationFrame(image);
      return;
    }
    const duree = dernier ? (ms - dernier) / 1000 : 0,
      dt = duree ? Math.min(duree > 0.25 ? 0.25 : 0.1, duree) : 0.016;
    dernier = ms;
    const b = avancer(dt);
    peindre(ms);
    if (SC && (calme < 9000 || duree > 0.1)) {
      if (dt > 0.03) lents += NEO.lenteur(duree, I.q <= 0.5);
      else if (lents) lents -= 0.3;
      if (lents > 16 && I.q > 0.5) {
        I.q = Math.max(0.5, I.q * (duree > 0.25 ? 0.5 : 0.82));
        lents = 0;
        mesurer();
      }
    }
    if (NEO.reduit && !b) return;
    if (!SC && !b) return;
    boucle = requestAnimationFrame(image);
  }
  function reveiller() {
    I.touche = performance.now();
    if (!boucle && actif() && T) {
      boucle = requestAnimationFrame(image);
    }
  }
  function aller(x, o) {
    I.x = bor(x, 0, NM());
    if (I.joue) jouer(false);
    lire();
    if (!o) FU.poser(Math.round(I.x));
    if (NEO.reduit) I.S = valeur(I.x);
    reveiller();
  }
  function jouer(v) {
    if (v) {
      if (I.x >= NM() - 0.5) I.x = 0;
      I.depart = I.x;
      I.S = valeur(I.x);
      I.joue = performance.now();
    } else if (I.joue) {
      I.joue = 0;
      I.x = Math.round(I.x);
      lire();
    }
    const b = $('l-jouer');
    if (b) {
      b.innerHTML = NEO.svg(I.joue ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 24);
      b.setAttribute('aria-label', I.joue ? 'Arrêter' : "Voir l'île grandir jusqu'en 2034");
    }
    reveiller();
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
      d0 = {x, y, az: I.az, el: I.el, t: NEO.heureDe(ev), px: x, pt: NEO.heureDe(ev), souris: ev.pointerType === 'mouse'};
      mv = 0;
      I.elan = 0;
      if (d0.souris) z.setPointerCapture(ev.pointerId);
    });
    z.addEventListener(
      'pointermove',
      (ev) => {
        if (!d0 || pince) return;
        const [x, y] = pt(ev),
          dx = x - d0.x,
          dy = y - d0.y;
        if (!mv && Math.hypot(dx, dy) < 6) return;
        mv = 1;
        I.az = d0.az - (dx / I.L) * 3.4;
        if (d0.souris) I.el = d0.el + (dy / I.H) * 1.8;
        const t = NEO.heureDe(ev);
        if (t - d0.pt > 24) {
          d0.v = ((-(x - d0.px) / I.L) * 3.4) / ((t - d0.pt) / 1000);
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
      if (!d || pince) return;
      if (mv) {
        I.elan = NEO.reduit || NEO.heureDe(ev) - d.pt > 80 ? 0 : bor(d.v || 0, -4, 4);
        I.el = bor(I.el, -1.4, 1.4);
        const c = cible.el;
        viser(false);
        if (c !== cible.el) reveiller();
        return;
      }
      if (ev.type === 'pointerup') {
        toucher(...pt(ev));
        reveiller();
      }
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    z.addEventListener(
      'wheel',
      (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        I.zoom = bor(I.zoom * Math.exp(-ev.deltaY * 0.01), 0.7, 4);
        reveiller();
      },
      {passive: false}
    );
    z.addEventListener('dblclick', (ev) => {
      if (ev.target.closest('button')) return;
      I.zoom = I.zoom > 1.6 ? 1 : 2.1;
      reveiller();
    });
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
        I.zoom = bor((pince.z * ec(ev)) / pince.d, 0.7, 4);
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
      const k = {ArrowLeft: ['az', 0.16], ArrowRight: ['az', -0.16], ArrowUp: ['el', 0.09], ArrowDown: ['el', -0.09]}[ev.key];
      if (k && ev.target === z) {
        ev.preventDefault();
        ev.stopPropagation();
        I[k[0]] += k[1];
        reveiller();
      } else if ((ev.key === '+' || ev.key === '-') && ev.target === z) {
        I.zoom = bor(I.zoom * (ev.key === '+' ? 1.2 : 1 / 1.2), 0.7, 4);
        reveiller();
      }
    });
    // le fil du temps
    let pris = false;
    const poser = (ev) => {
      const x = Math.round(FIL.i(ev.clientX - f.getBoundingClientRect().left));
      if (x !== I.x) aller(x, 1);
    };
    f.addEventListener('pointerdown', (ev) => {
      if (!FIL) return;
      pris = true;
      f.setPointerCapture(ev.pointerId);
      f.classList.add('pris');
      poser(ev);
    });
    f.addEventListener('pointermove', (ev) => {
      if (pris) poser(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      f.addEventListener(t, () => {
        if (!pris) return;
        pris = false;
        f.classList.remove('pris');
        FU.poser(Math.round(I.x));
      })
    );
    f.addEventListener('keydown', (ev) => {
      const n = NM(),
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12}[ev.key];
      if (ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        jouer(!I.joue);
        return;
      }
      if (d || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        ev.stopPropagation();
        aller(d ? Math.round(I.x) + d : ev.key === 'Home' ? 0 : n);
      }
    });
  }

  /* ---------- l'écran ---------- */
  function monter(n) {
    el = n;
    el.className = 'x-heros l-heros';
    el.innerHTML =
      '<div class="x-ciel l-ciel" id="l-ciel" tabindex="0" role="group" aria-label="Ton île. Flèches : tourner autour."><canvas id="l-gl" aria-hidden="true"></canvas><div class="l-noms" id="l-noms"></div><i class="l-marque" id="l-marque" hidden></i></div><div class="x-tete l-tete" id="l-tete"><h1 class="n-etiq" id="l-etiq"></h1><p class="x-grand n-m" id="l-grand"></p><button type="button" class="x-sous l-sous" data-act="l-calcul"><span id="l-sous"></span><small id="l-petit"></small></button><button type="button" class="l-creux" id="l-creux" data-act="l-creux" hidden></button></div>' +
      '<div class="l-outils" id="l-outils"><button type="button" class="n-rond" data-act="l-vue" id="l-vue" aria-label="Changer de vue"></button><button type="button" class="n-rond" data-act="l-heure" id="l-heure" aria-label="Changer la lumière"></button><button type="button" class="n-rond" data-act="l-lire" aria-label="Lire ton île">' +
      NEO.svg('<path d="M9.2 9a3 3 0 115 2.300c-1.200 1-2.200 1.500-2.200 3.200M12 18.200v.1"/>', 22) +
      '</button></div>' +
      '<button type="button" class="x-lu l-lu" id="l-lu" data-act="l-ouvrir" hidden></button><p class="l-dit" id="l-dit" role="status" hidden></p><div class="x-pied l-pied" id="l-pied"><div class="x-leg l-futurs" id="l-futurs" role="group" aria-label="Quel futur"></div><div class="l-temps"><button type="button" class="r-jouer" id="l-jouer" data-act="l-jouer"></button><div class="l-fil" id="l-fil" tabindex="0" role="slider" aria-label="Date" aria-valuemin="0"><i class="l-pouce" id="l-pouce"></i></div></div></div>';
    cv = $('l-gl');
    batir();
    try {
      SC = window.SCENE ? window.SCENE.creer(cv, T, AT, STAT, MO) : null;
    } catch (e) {
      console.warn(e.message);
      SC = null;
    }
    if (!SC && cv.getContext && !cv.getContext('2d')) {
      const c = cv.cloneNode();
      cv.replaceWith(c);
      cv = c;
    }
    if (!SC) {
      plat = {k: 1, x0: 0, y0: 0};
      el.classList.add('l-plat');
    }
    gestes($('l-ciel'), $('l-fil'));
    FU.sur((i, id) => {
      if (!el || !T) return;
      if (id !== I.futur && FU.liste().some((f) => f.id === id)) I.futur = id;
      if (empreinte() !== CLE) {
        futurs();
        fil();
        liste();
      }
      if (!I.joue) {
        if (Math.round(i) !== Math.round(I.x)) I.x = Math.round(i);
        if (NEO.reduit) I.S = valeur(I.x);
        lire();
      }
      reveiller();
    });
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (L) => {
          I.visible = L[L.length - 1].isIntersecting;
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
        fil();
        viser(true);
        if (E.c) lumiere();
        reveiller();
      }).observe(el);
    setInterval(() => {
      if (actif() && HEURES[I.heure][0] == null) lumiere();
    }, 60000);
  }
  function boutons() {
    const v = VUES.findIndex((q) => q[0] === I.vue),
      w = VUES[(v + 1) % VUES.length];
    $('l-vue').innerHTML = NEO.svg(
      w[0] === 'ciel'
        ? '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>'
        : w[0] === 'mer'
          ? '<path d="M3 9c3-3 6 3 9 0s6-3 9 0M3 15c3-3 6 3 9 0s6-3 9 0"/>'
          : '<path d="M3 19l6-10 4 6 2-3 6 7z"/>',
      22
    );
    $('l-vue').setAttribute('aria-label', w[1]);
    const f = HEURES[(I.heure + 1) % HEURES.length];
    $('l-heure').innerHTML = NEO.svg(
      f[0] == null
        ? '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>'
        : f[0] < 0
          ? '<path d="M19 14.500A8 8 0 119.500 5 6.500 6.500 0 0019 14.500z"/>'
          : '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',
      22
    );
    $('l-heure').setAttribute('aria-label', f[1]);
  }
  let tD = 0;
  function dire(t) {
    const z = $('l-dit');
    z.textContent = t;
    z.hidden = false;
    clearTimeout(tD);
    tD = setTimeout(() => {
      z.hidden = true;
    }, 1900);
  }
  function entrer(M, T0, n) {
    const neuf = el !== n;
    if (neuf) monter(n);
    LP = LP && LP.M === M ? LP : null;
    paliers();
    mesurer();
    if (!FU.liste().some((f) => f.id === I.futur)) I.futur = 'tenir';
    futurs();
    boutons();
    lumiere();
    $('l-fil').setAttribute('aria-valuemax', NM());
    if (premiere) {
      premiere = false;
      I.x = NM();
      I.S = valeur(I.x);
      viser(true);
      fil();
      lire();
      if (!NEO.reduit && !window.SANSFILM && SC && !NEO.filmVu('futur')) {
        I.x = 0;
        I.S = valeur(0);
        E.niv = T.niveau(I.S);
        viser(true);
        jouer(true);
      } else jouer(false);
    } else {
      fil();
      lire();
      jouer(!!I.joue);
    }
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(() => {
        NOMS &&
          Object.values(NOMS).forEach((q) => {
            q._h = '';
          });
      });
    reveiller();
    if (neuf && NEO.surDefil) NEO.surDefil();
  }
  entrer.tient = true;
  NEO.COUVRE.futur = (y) => !!(el && T && I.H && y + innerHeight <= I.H + 1);

  /* ---------- les fiches ---------- */
  function ficheLire() {
    const L = [
      ['Un euro, un mètre carré', 'La mer est placée pour que la terre au sec mesure exactement ton solde de ce jour-là.'],
      [
        'Un palmier, 1 000 €',
        "Et un buisson par centaine d'euros. Ils poussent quand leur compte est atteint. Au-delà de 100 000 €, il n'y a plus la place pour un buisson de plus, et à 150 000 € pour un palmier."
      ],
      ['Une construction par palier', 'Une bouée rouge marque la place de la prochaine.'],
      ['Le drapeau', 'Il monte avec la part de tes dettes déjà rendue. En haut du mât : tu ne dois plus rien.'],
      ['Sous zéro', "L'île passe sous l'eau et il pleut. Il ne reste que toi, dans ta barque."],
      ['La lumière', "C'est celle de l'heure qu'il est chez toi, avec la vraie lune et la vraie météo."]
    ];
    NEO.feuille({
      titre: 'Lire ton île',
      html:
        '<div class="n-liste">' +
        L.map((x) => NEO.ligne(x[0], '', {sous: x[1]})).join('') +
        '</div><h3>Les gestes</h3><div class="n-liste">' +
        NEO.ligne('Glisser de côté', 'tourner autour') +
        NEO.ligne('Pincer', 'approcher') +
        NEO.ligne('Toucher une terre', 'sa date') +
        NEO.ligne('Glisser sur la courbe', 'voyager') +
        "</div><p class=\"n-note\">Ce n'est pas une promesse : c'est le calcul de tes futurs, avec les salaires et les charges connus aujourd'hui.</p>"
    });
  }
  function compteDe(x) {
    // du compte d'aujourd'hui à cette date : chaque somme, et le total retombe juste
    const c = FU.calcul(futur()),
      k = Math.round(x),
      V = c.V,
      S = c.T.S,
      O = c.T.O;
    if (k < 1) return null;
    let s = 0,
      o = 0,
      v = 0;
    const vie = (j) => (j < 1 ? vie(1) : S[j] - O[j] - (V[j] - V[j - 1]));
    for (let j = 0; j < k; j++) {
      s += S[j];
      o += O[j];
      v += vie(j);
    }
    const base = V[0] - S[0] + O[0] + vie(0);
    return {solde: NEO.M.solde, mois: base - NEO.M.solde, s, o, v, tot: V[k - 1], n: k};
  }
  function ficheCalcul() {
    const x = Math.round(I.x),
      b = B(),
      f = futur(),
      c = compteDe(x);
    if (!c) {
      NEO.feuille({
        titre: "Ton île aujourd'hui",
        html: '<p>Ton compte est à ' + P(NEO.M.solde) + " : l'île mesure donc " + carres(NEO.M.solde) + '.</p>'
      });
      return;
    }
    const S = FU.calcul(f).S,
      h = B().fml(NEO.M.traj.hireM);
    NEO.feuille({
      titre: "Comment j'arrive à " + P0(c.tot),
      html:
        '<p class="n-note">« ' +
        b.esc(f.nom) +
        ' », fin ' +
        quandMois(x) +
        '.</p><div class="n-liste">' +
        NEO.ligne("Sur ton compte aujourd'hui", P(c.solde)) +
        NEO.ligne('Le reste ' + b.deMois(NEO.M.cur), P(c.mois, {signe: 1})) +
        NEO.ligne('Tes salaires', P(c.s, {signe: 1}), {sous: b.plural(c.n, 'mois', 'mois')}) +
        NEO.ligne('Charges, loyer et dettes', P(-c.o)) +
        NEO.ligne('Vie courante', P(-c.v)) +
        NEO.ligne('<b>Ton île</b>', '<b>' + P(c.tot) + '</b>') +
        '</div><h3>Ce que je suppose</h3><ul class="l-sup"><li>Embauche en ' +
        (S.embaucheM ? b.fml(S.embaucheM) : h) +
        ' à ' +
        P0(S.embauche) +
        ' net.</li><li>Train de vie : +' +
        S.hausse +
        " % à l'embauche.</li><li>" +
        (S.depart === 'jamais' ? 'Pas de loyer.' : 'Un loyer de ' + P0(S.loyer) + ' dès ' + b.fml(S.depart) + '.') +
        '</li>' +
        (Object.keys(f.S).some((k) => k !== 'vie')
          ? '<li>Ce futur change : ' + FU.dire(f).replace(/^./, (x) => x.toLowerCase()) + '</li>'
          : '') +
        '<li>Aucun placement : l\'argent dort sur le compte.</li></ul><div class="d-boutons"><button type="button" class="d-bt fort" data-act="futurs"><span>Changer ces réglages</span></button></div>'
    });
  }
  let PLUS = 100;
  function gain(p, f, plus) {
    // mois gagnés sur ce palier avec un peu plus chaque mois
    const a = depuis(FU.calcul(f).V, p.v),
      g = {S: Object.assign({}, f.S, {extra: (f.S.extra || 0) + plus})},
      d = depuis(FU.calcul(g).V, p.v);
    return {a, d, g: a > 0 && d > 0 ? a - d : null};
  }
  function fichePalier(k) {
    if (k === 'dettes') {
      const b = B(),
        D = NEO.M.dettes;
      NEO.feuille({
        titre: 'Tes dettes',
        html:
          '<p>' +
          P(D.rendu) +
          ' déjà rendus, ' +
          P(D.reste) +
          ' à rendre.</p><div class="n-liste">' +
          D.list
            .map((d) =>
              NEO.ligne(b.esc(d.nom || d.qui || d.beneficiaire || 'Dette'), P(d.reste != null ? d.reste : 0), {
                sous:
                  d.prochaines && d.prochaines.length
                    ? 'dernier virement le ' +
                      b.fj(d.prochaines[d.prochaines.length - 1].date) +
                      ' ' +
                      String(d.prochaines[d.prochaines.length - 1].date).slice(0, 4)
                    : ''
              })
            )
            .join('') +
          '</div>'
      });
      return;
    }
    const p = paliers().find((q) => q.f === k),
      b = B(),
      f = futur(),
      c = FU.calcul(f),
      i = depuis(c.V, p.v),
      m = train(c, i > 0 ? i : NM());
    NEO.feuille({
      titre: titre(p) + ', ' + SENS[p.f],
      html:
        (p.but
          ? '<p class="l-but">' +
            NEO.svg('<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>', 20) +
            "<span>C'est un de tes objectifs : " +
            b.esc(p.but.titre) +
            '.</span></p>'
          : '') +
        '<p>' +
        (p.nom ? P0(p.v) + ', soit ' : '') +
        (m > 0 ? duree(p.v / m) + ' de vie sans salaire, au train de vie de ce moment-là.' : '') +
        '</p><h3>Au sec pour de bon</h3><div class="n-liste">' +
        FU.liste()
          .map((q) => {
            const V = FU.calcul(q).V,
              d = depuis(V, p.v);
            return NEO.ligne(b.esc(q.nom), d > 0 ? b.fml(moisDe(d)) : 'pas avant 2035', {puce: coul(q)});
          })
          .join('') +
        '</div><h3>Plus vite</h3><div class="n-liste">' +
        [50, 100, 200]
          .map((s) => {
            const g = gain(p, f, s);
            return NEO.ligne(
              P0(s) + ' de plus par mois',
              g.g > 0 ? g.g + ' mois plus tôt' : g.a < 0 && g.d > 0 ? b.fml(moisDe(g.d)) : g.g === 0 ? 'même mois' : 'toujours pas'
            );
          })
          .join('') +
        '</div>' +
        (i > 0
          ? '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="l-date" data-x="' +
            i +
            '"><span>Voir l\'île ce jour-là</span></button></div>'
          : '')
    });
  }
  Object.assign(NEO.ACTES, {
    'l-jouer': () => jouer(!I.joue),
    'l-lire': ficheLire,
    'l-calcul': ficheCalcul,
    'l-creux': () => NEO.creux.ouvrir(I.futur),
    'l-nom': (b) => {
      choisir(b.dataset.k);
      reveiller();
    },
    'l-ouvrir': () => {
      if (typeof I.sel === 'string') fichePalier(I.sel);
      else if (I.sel) {
        const i = premier(FU.calcul(futur()).V, I.sel.a);
        if (i > 0) aller(i);
      }
    },
    'l-futur': (b) => {
      I.futur = b.dataset.id;
      FU.choisir(I.futur);
      futurs();
      fil();
      liste();
      if (NEO.reduit) I.S = valeur(I.x);
      lire();
      reveiller();
    },
    'l-vue': () => {
      I.vue = VUES[(VUES.findIndex((q) => q[0] === I.vue) + 1) % VUES.length][0];
      I.el = 0;
      I.zoom = 1;
      if (I.vue === 'ciel') I.az = 0;
      boutons();
      dire(VUES.find((q) => q[0] === I.vue)[1]);
      reveiller();
    },
    'l-heure': () => {
      I.heure = (I.heure + 1) % HEURES.length;
      lumiere();
      boutons();
      dire(HEURES[I.heure][1]);
      reveiller();
    },
    'l-date': (b) => {
      const x = +b.dataset.x,
        k = b.dataset.k;
      NEO.fermer(() => {
        if (NEO.espace !== 'futur') NEO.aller('futur');
        NEO.glisser(0);
        const f = b.dataset.f;
        if (f && f !== I.futur && FU.liste().some((q) => q.id === f)) NEO.ACTES['l-futur']({dataset: {id: f}});
        aller(x);
        if (k) choisir(k, true);
      });
    },
    'l-palier': (b) => fichePalier(b.dataset.k),
    'l-plus': (b) => {
      PLUS = +b.dataset.v;
      const s = $('b-paliers');
      if (s) {
        s.innerHTML = listePaliers();
        const q = s.querySelector('.l-pls .on');
        if (q) q.focus({preventScroll: true});
      }
    }
  });

  /* ---------- les paliers, en liste ---------- */
  let tL = 0;
  function liste() {
    clearTimeout(tL);
    tL = setTimeout(() => {
      const s = $('b-paliers');
      if (s && s.firstChild) s.innerHTML = listePaliers();
    }, 90);
  } // un futur a changé : ses dates aussi
  function listePaliers() {
    const b = B(),
      f = futur(),
      V = FU.calcul(f).V,
      n = NM(),
      act = FU.liste().find((q) => q.id === 'actuel'),
      W = act ? FU.calcul(act).V : NEO.M.traj.B,
      L = paliers().filter((p) => p.v <= 50000 || depuis(V, p.v) > 0),
      soi = f.id === 'actuel';
    const dit = (i) => (i > 0 ? b.fml(moisDe(i)) : 'pas avant 2035'),
      pc = (i) => (i > 0 ? (i / n) * 94 : 100).toFixed(2) + '%',
      point = (i, c, k) => '<i class="' + k + (i > 0 ? '' : ' loin') + '" style="left:' + pc(i) + ';--p:' + c + '"></i>';
    const ligne = (p) => {
      const i = depuis(V, p.v),
        j = depuis(W, p.v),
        g = gain(p, f, PLUS),
        plus = g.g > 0 ? g.g + ' mois plus tôt' : g.g === 0 ? 'même mois' : g.d > 0 ? 'en ' + dit(g.d) : 'toujours pas',
        a = Math.min(...[i, j, g.d].map((x) => (x > 0 ? x : n * 1.06))),
        z = Math.max(...[i, j, g.d].map((x) => (x > 0 ? x : n * 1.06)));
      return (
        '<li><button type="button" data-act="l-palier" data-k="' +
        p.f +
        '"><em>' +
        NEO.svg(DESSIN[p.f], 26) +
        '</em><span class="l-pn"><b>' +
        titre(p) +
        '</b><small>' +
        (p.nom ? P0(p.v) + ', ' : '') +
        SENS[p.f] +
        (p.but ? ', ton objectif' : '') +
        '</small></span><span class="l-pd"><b>' +
        dit(i) +
        '</b><small' +
        (g.d > 0 && g.g !== 0 ? ' class="tot"' : '') +
        '>' +
        plus +
        '</small></span>' +
        '<span class="l-pt" aria-hidden="true"><s style="left:' +
        ((a / n) * 94).toFixed(2) +
        '%;right:' +
        (100 - Math.min(100, (z / n) * 94)).toFixed(2) +
        '%"></s>' +
        (soi ? '' : point(j, '#ff8d78', 'a')) +
        point(g.d, '#b2ec7b', 'g') +
        point(i, coul(f), 'c') +
        '</span><span class="u-sr">' +
        (soi ? '' : 'Si tu continues comme ça : ' + dit(j)) +
        '</span></button></li>'
      );
    };
    const an = NEO.M.traj.months.map((m, i) => [m, i + 1]).filter((q) => q[0].slice(5) === '01' && +q[0].slice(0, 4) % 2 === 0);
    return (
      '<div class="n-carte l-carte"><header><h2>Les paliers de ton île</h2><p class="n-note">La date où chacun sort de l\'eau pour de bon.</p></header><div class="w-duree l-pls" role="group" aria-label="Ce que tu ajoutes chaque mois">' +
      [50, 100, 200]
        .map(
          (v) =>
            '<button type="button" data-act="l-plus" data-v="' +
            v +
            '" class="' +
            (PLUS === v ? 'on' : '') +
            '" aria-pressed="' +
            (PLUS === v) +
            '">+' +
            v +
            ' €/mois</button>'
        )
        .join('') +
      '</div>' +
      '<p class="l-cle"><span><i style="--p:' +
      coul(f) +
      '"></i>' +
      b.esc(f.nom) +
      '</span><span><i style="--p:#b2ec7b"></i>Avec ' +
      PLUS +
      ' € de plus par mois</span>' +
      (soi ? '' : '<span><i style="--p:#ff8d78"></i>Si tu continues comme ça</span>') +
      '</p>' +
      '<ol class="l-pal">' +
      L.map(ligne).join('') +
      '</ol><p class="l-axe" aria-hidden="true"><span>' +
      an
        .map((q) => {
          const x = (q[1] / n) * 94; // trop près de « après », l'année ne s'écrit que sur un grand écran
          return '<b' + (x > 82 ? ' class="serre"' : '') + ' style="left:' + x.toFixed(2) + '%">' + q[0].slice(0, 4) + '</b>';
        })
        .join('') +
      '<b style="left:100%">après</b></span></p></div>'
    );
  }
  NEO.module('futur', {id: 'paliers', ordre: 5, large: 1, haut: 900, rendre: listePaliers});
  NEO.ENTREES.futur = entrer;
  NEO.avances.push([
    'ton île',
    function* () {
      while (!avancerIle()) yield;
      listePaliers();
    },
    1
  ]);
  NEO.ile = {
    etat: I,
    scene: E,
    terrain: () => T,
    relief: R,
    paliers,
    depuis,
    premier,
    valeur,
    train,
    dettes,
    compteDe,
    gain,
    aller,
    montrer: (id, x) => {
      // un futur et une date choisis ailleurs dans la page
      if (FU.liste().some((f) => f.id === id)) I.futur = id;
      futurs();
      fil();
      aller(x);
    },
    choisir,
    toucher,
    viser,
    lumiere,
    sites: SITES,
    lieu,
    image: (ms) => {
      const x = I.x;
      if (I.joue) jouer(false);
      I.x = x;
      I.S = valeur(x);
      lire();
      E.niv = T.niveau(I.S);
      I.carte = I.vue === 'ciel' ? 1 : 0;
      E.orage = I.S < 0 ? lisse(0, -260, I.S) * 0.85 + 0.15 : 0;
      viser(true);
      lumiere();
      if (SC) {
        E.oeil = null;
      }
      peindre(ms);
    }
  };
})();
