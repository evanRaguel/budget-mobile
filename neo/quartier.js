'use strict';
/* Ta ville en 2034 : la maquette de ce que ton argent peut bâtir. Un immeuble par millier d'euros, un monument par palier,
   un drapeau qui monte avec les dettes rendues. La rue est à 0 €, comme sur le premier écran : sous zéro, il n'y a plus qu'un trou.
   Le futur affiché est celui des Futurs parallèles, calculé par le même moteur. Le dessin est dans neo/maquette.js. */
(function () {
  const NEO = window.NEO,
    V2 = window.VILLE,
    MA = window.MAQUETTE,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  if (!NEO || !MA || !NEO.futurs) return;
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
  const SENS = {
    kiosque: 'le kiosque',
    cafe: 'le café',
    parc: 'le parc',
    halles: 'les halles',
    horloge: "la tour de l'horloge",
    gare: 'la gare',
    tour: 'le gratte-ciel',
    theatre: 'le théâtre',
    geante: 'la tour géante'
  };
  const HAUTEUR = {kiosque: 9, cafe: 9, parc: 8, halles: 13, horloge: 37, gare: 19, tour: 58, theatre: 19, geante: 78};
  const DESSIN = {
    kiosque: '<path d="M4 10l8-6 8 6zM6 10v9M18 10v9M4 19h16M10 19v-5h4v5"/>',
    cafe: '<path d="M4 9h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5zM17 10h2a2 2 0 010 5h-2M8 5v-1M12 5v-1"/>',
    parc: '<path d="M12 21v-8M12 13a5 5 0 115-5 5 5 0 01-5 5zM7 21h10"/>',
    halles: '<path d="M3 11l9-6 9 6v9H3zM8 20v-6h8v6"/>',
    horloge: '<path d="M8 21V9l4-6 4 6v12zM12 13.500V11.500M12 13.500h1.500"/><circle cx="12" cy="13" r="2.600"/>',
    gare: '<path d="M3 20V11a9 7 0 0118 0v9zM8 20v-6M12 20v-7M16 20v-6"/>',
    tour: '<path d="M7 21V10h10v11M9 10V6h6v4M12 6V2.500M10.500 14h.01M13.500 14h.01M10.500 17.500h.01M13.500 17.500h.01"/>',
    theatre: '<path d="M4 20h16M5 20v-8M9.500 20v-8M14.500 20v-8M19 20v-8M3.500 12h17a8.500 6.500 0 00-17 0z"/>',
    geante: '<path d="M8 21L9.500 7h5L16 21zM12 7V2M9 13h6M8.600 17h6.800"/>'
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
      {v: un, f: 'kiosque', nom: "Un mois d'avance", but: co},
      {v: 3 * un, f: 'cafe', nom: "Trois mois d'avance"}
    ].concat(
      [
        [5000, 'parc'],
        [10000, 'halles'],
        [20000, 'horloge'],
        [30000, 'gare'],
        [50000, 'tour'],
        [75000, 'theatre'],
        [100000, 'geante']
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

  /* ---------- le plan de la ville : chaque îlot a sa place une fois pour toutes ---------- */
  const PAS = 30, // d'un îlot au suivant, rue comprise
    DEMI = 11.6, // la moitié d'un îlot
    BORD = 17.4, // du centre du dernier îlot au bord du plateau
    PLEIN = 200, // au-delà, il n'y a plus de place
    TOITS = ['nu', 'citerne', 'jardin', 'cabine', 'soleil', 'antenne', 'pente', 'retrait', 'jardin', 'cabine'];
  let PL = null;
  function plan() {
    const L = paliers();
    if (PL && PL.L === L) return PL;
    const al = V2.hasard(23),
      cases = [],
      ilots = [{i: 0, j: 0, f: 'place', v: -1e9}],
      bats = [],
      Q = L.slice();
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++)
        if (i || j) cases.push([i, j, Math.max(Math.abs(i), Math.abs(j)) * 0.62 + Math.hypot(i, j) * 0.38 + al() * 0.16]);
    cases.sort((a, b) => a[2] - b[2]);
    for (const [i, j, r] of cases) {
      if (bats.length >= PLEIN) break;
      const n = bats.length;
      // le terrain d'un palier vient juste avant les immeubles qui le dépassent
      if (Q.length && Q[0].v <= n * 1000 + 2000) {
        const p = Q.shift();
        ilots.push({i, j, f: p.f, v: p.v, p});
        continue;
      }
      const o = {i, j, f: 'lots', v: n * 1000, b: []},
        s = al() < 0.5 ? 1 : -1;
      [
        [-1, s],
        [1, -s],
        [-1, -s],
        [1, s]
      ].forEach(([a, c], k) => {
        const b = {
          n: n + k + 1,
          x: i * PAS + a * 5.9,
          z: j * PAS + c * 5.9,
          lx: 4.35 + al() * 0.8,
          lz: 4.35 + al() * 0.8,
          e: 1.42 + al() * 0.72 + Math.max(0, 0.42 - r * 0.12), // la hauteur d'un étage
          st: Math.floor(al() * 8),
          t: TOITS[Math.floor(al() * TOITS.length)],
          g: Math.floor(al() * 97)
        };
        o.b.push(b);
        bats.push(b);
      });
      ilots.push(o);
    }
    ilots.forEach((o) => {
      o.x = o.i * PAS;
      o.z = o.j * PAS;
      if (o.p) o.p.il = o;
      // de quoi garnir le trottoir : un arbre, une voiture garée, toujours les mêmes
      o.d = [0, 1, 2, 3, 4, 5, 6, 7].map(() => al());
    });
    PL = {L, ilots, bats};
    return PL;
  }

  /* ---------- l'état ---------- */
  const VUES = [
      ['cote', 'Vue de côté'],
      ['ciel', 'Vue du ciel'],
      ['rue', 'Au ras de la rue']
    ],
    HEURES = [
      [null, "La lumière de l'heure qu'il est"],
      [40, 'Lumière de midi'],
      [1.5, 'Coucher de soleil'],
      [-16, 'Lumière de la nuit']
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
    az: 0.62,
    el: 0,
    zoom: 1,
    q: 1,
    L: 0,
    H: 0
  };
  // ce qui est dessiné : tout y glisse vers sa place
  const E = {b: [-1, 1, -1, 1], el: 0.6, k: 0, cy: 6, ox: 0, oy: 0, g: {}, P: null, trou: 0, drap: 0, h: 20, d: 1, boites: []};
  let el = null,
    cv = null,
    fond = null,
    MQ = null, // la maquette
    boucle = 0,
    dernier = 0,
    lents = 0,
    premiere = true,
    net = 1; // 1 : dessinée au repos, à pleine finesse
  const portrait = () => I.L < I.H * 0.9,
    NB = '\u00a0';

  /* ---------- la lumière : celle de l'heure, avec le vrai soleil, la vraie lune et les vrais nuages ---------- */
  function lumiere() {
    const A = window.ASTRES,
      t = Date.now(),
      force = HEURES[I.heure][0],
      hs = force != null ? force : A ? A.soleil(t, GWADA[0], GWADA[1]).el : 45,
      w = window.HORIZON && window.HORIZON.S && window.HORIZON.S.meteo,
      m = w && force == null ? {nuages: w.nuages, pluie: w.pluie} : {nuages: 0.3, pluie: 0},
      l = A ? A.lune(t, GWADA[0], GWADA[1]) : {el: 30, az: 180, phase: 0.5},
      hl = force != null && force < 0 ? 40 : l.el,
      yh = I.H * (portrait() ? 0.62 : 0.8);
    if (!I.L) return;
    // ni le soleil ni la lune derrière les mots de l'en-tête
    const Z = V2.motsDe(el, [$('l-tete')], [$('n-dock')]),
      boites = V2.boitesDe(el, el.querySelectorAll('#l-tete button, #l-outils button'), $('n-tete').querySelectorAll('button')),
      sol0 = [I.L * (portrait() ? 0.86 : 0.9), yh * (1 - 0.7 * Math.sin(Math.max(-6, hs) * RAD))],
      soleil = V2.degage(sol0, 17, Z, I.L, boites) || sol0,
      lune = V2.degage([I.L * 0.86, yh * (1 - 0.72 * Math.sin(hl * RAD))], 13, Z, I.L, boites),
      cle = [
        Math.round(hs * 2),
        Math.round(m.nuages * 8),
        Math.round(m.pluie * 6),
        I.L,
        I.H,
        Math.round(t / 6e5),
        Math.round(soleil[0] / 4),
        lune ? Math.round(lune[0] / 4) : ''
      ].join();
    if (cle === E.cleL) return;
    E.cleL = cle;
    E.P = V2.couleurs(hs, m);
    E.nua = m.nuages;
    const P2 = E.P,
      bas = I.H + 2,
      etoiles =
        A && P2.nuit > 0.02
          ? A.etoiles(t, GWADA[0], GWADA[1]).map((s) => ({
              x: ((((s.az % 360) + 360) % 180) / 180) * I.L,
              y: yh * (1 - s.el / 82),
              m: Math.max(0, s.mag),
              c: [236, 238, 255]
            }))
          : [];
    V2.ciel(fond, {
      L: I.L,
      H: I.H,
      d: Math.min(E.d, 1.5),
      P: P2,
      rue: bas,
      etoiles,
      nuages: m.nuages,
      soleil,
      lune: {on: !!lune && hl > 0.5 && P2.nuit > 0.05, xy: lune, phase: l.phase}
    });
    el.style.setProperty('--ciel', V2.css(P2.ciel[4]));
    net = 0;
    reveiller();
  }

  /* ---------- la vue ---------- */
  function etendue(S) {
    // les îlots qui portent quelque chose ce jour-là, et le terrain du prochain palier
    const b = [0, 0, 0, 0],
      N = new Set(prochains(S).map((p) => p.il));
    plan().ilots.forEach((o) => {
      if (o.f !== 'place' && o.v >= S && !N.has(o)) return;
      b[0] = Math.min(b[0], o.i);
      b[1] = Math.max(b[1], o.i);
      b[2] = Math.min(b[2], o.j);
      b[3] = Math.max(b[3], o.j);
    });
    if (b[1] - b[0] < 1) b[1]++;
    if (b[3] - b[2] < 1) b[3]++;
    return b;
  }
  function place() {
    // le rectangle de l'écran laissé libre par les textes, les boutons et la courbe
    const t = $('l-tete'),
      p = $('l-pied');
    if (portrait()) return [0, Math.min(t.offsetTop + t.offsetHeight, I.H * 0.44) + 4, I.L, p.offsetTop - 6];
    return [Math.max(I.L * 0.34, Math.min(I.L * 0.46, 400)), I.H * 0.14, I.L - 84, p.offsetTop - 6];
  }
  function viser(sec) {
    const v = I.vue,
      p = portrait(),
      inc = v === 'ciel' ? 1.5 : v === 'rue' ? 0.17 : p ? 0.62 : 0.5,
      b = etendue(I.S),
      R = place(),
      w = (b[1] - b[0]) * PAS + 2 * BORD,
      h = (b[3] - b[2]) * PAS + 2 * BORD,
      diag = Math.hypot(w, h),
      C = {};
    C.el = bor(inc + I.el, 0.1, 1.54);
    let haut = 20;
    plan().ilots.forEach((o) => {
      if (o.p && I.S >= o.v) haut = Math.max(haut, HAUTEUR[o.f]);
    });
    if (v === 'ciel') haut = 4;
    const l = R[2] - R[0],
      ht = R[3] - R[1],
      large = p ? 1.14 : 1; // sur un téléphone, les coins du plateau peuvent sortir de l'écran
    C.k = Math.min((l * large) / diag, ht / (diag * Math.sin(C.el) * 0.96 + haut * 0.8 * Math.cos(C.el) + 6)) * I.zoom;
    C.cy = haut * 0.36 - (I.S < 0 ? 4 : 0);
    C.ox = (R[0] + R[2]) / 2;
    C.oy = (R[1] + R[3]) / 2 + 4;
    C.b = b;
    C.h = haut;
    if (sec) {
      Object.assign(E, C);
      E.b = b.slice();
    }
    return C;
  }
  function avancer(dt) {
    // tout glisse vers sa place ; renvoie vrai tant que quelque chose bouge
    let bouge = false;
    const n = NM(),
      f = (v) => (NEO.reduit ? 1 : 1 - Math.exp(-dt * v)),
      va = (o, k, v, r, e) => {
        const d = v - o[k];
        if (Math.abs(d) > e) {
          o[k] += d * f(r);
          bouge = true;
        } else if (d) {
          o[k] = v;
          bouge = true;
        }
      };
    if (I.joue) {
      const q = bor((((performance.now() - I.joue) / (n - I.depart)) * n) / 9000 || 0, 0, 1);
      I.x = I.depart + (n - I.depart) * (q * q * (3 - 2 * q));
      if (q >= 1) jouer(false);
      I.S = valeur(I.x);
      bouge = true;
      lire(true);
    } else va(I, 'S', valeur(I.x), 7, Math.max(0.5, Math.abs(I.S) * 2e-4));
    const C = viser();
    ['el', 'k', 'cy', 'ox', 'oy'].forEach((k) => va(E, k, C[k], 5, k === 'el' ? 0.001 : k === 'k' ? C.k * 5e-4 : 0.08));
    for (let i = 0; i < 4; i++) va(E.b, i, C.b[i], 5, 0.004);
    plan().ilots.forEach((o) => {
      if (!o.p) return;
      if (E.g[o.f] == null) E.g[o.f] = 0;
      va(E.g, o.f, I.S >= o.v ? 1 : 0, 6, 0.006);
    });
    va(E, 'trou', I.S < 0 ? -I.S : 0, 7, 0.5);
    va(E, 'drap', dettes(I.x).part, 5, 0.002);
    if (I.elan) {
      I.az += I.elan * dt;
      I.elan *= Math.exp(-dt * 3.2);
      if (Math.abs(I.elan) < 0.01) I.elan = 0;
      bouge = true;
    }
    return bouge;
  }
  const prochains = (S) => {
    const V = FU.calcul(futur()).V;
    return paliers()
      .filter((p) => p.v > S && premier(V, p.v) > 0)
      .slice(0, portrait() ? 1 : 2);
  };

  const MAT = () => (I.S < 0 ? [20.5, 0] : [0, 0]); // le mât des dettes : sur la place, ou au bord du trou

  /* ---------- le dessin ---------- */
  let T34 = null; // les teintes du sol, de la pierre et du métal, à cette lumière
  function teintes() {
    const P2 = E.P;
    if (T34 && T34.P === P2) return T34;
    const {hex, melange, css} = V2,
      n = Math.max(P2.nuit, bor((14 - P2.el) / 26, 0, 1) * 0.74),
      or = bor(1 - Math.abs(P2.el - 2) / 10, 0, 1) * 0.2, // la dorure des heures basses
      t = (j, s, q) => melange(melange(hex(j), hex(s), n), P2.rive[0], or * (q == null ? 1 : q)),
      c = (j, s, q) => css(t(j, s, q));
    T34 = {
      P: P2,
      n,
      rue: c('#a7a9c8', '#262049'),
      trait: c('#f4f1ff', '#6a5fa6', 0.4),
      trottoir: c('#dcd8e8', '#40376d'),
      dalle: c('#efeaf2', '#4c4280'),
      herbe: c('#a9d392', '#2f4f55'),
      herbe2: c('#93c480', '#294650'),
      terre: c('#d8b28c', '#4d3650'),
      eau: c('#7cc4ea', '#3a4f93'),
      dessus: t('#8f85b5', '#2c2553'),
      dessous: t('#5f5489', '#17122f'),
      pierre: t('#f2e6d3', '#5d4c74', 0.6),
      brique: t('#e08a6a', '#6b3355', 0.6),
      metal: t('#c9d2e6', '#4d4a86', 0.6),
      sombre: t('#5a5f86', '#221d42', 0.5),
      bleu: t('#5f86c8', '#2f3a78', 0.5),
      corail: t('#f26f63', '#a33d5c', 0.4),
      or: t('#ffcf6a', '#e0a04e', 0.3),
      menthe: t('#46dcc0', '#1f8f8a', 0.3),
      creme: t('#fff3df', '#7a6796', 0.6),
      ombre: css([22, 14, 50], mix(0.24, 0.3, n)),
      feu: bor(P2.feux * 1.7, 0, 1) // les lampes s'allument quand le jour baisse
    };
    return T34;
  }
  const coque = (L) => {
    // le contour d'un nuage de points de l'écran
    const p = L.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      tour = (q) => {
        const o = [];
        q.forEach((c) => {
          while (o.length > 1) {
            const a = o[o.length - 2],
              b = o[o.length - 1];
            if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break;
            o.pop();
          }
          o.push(c);
        });
        o.pop();
        return o;
      };
    return tour(p).concat(tour(p.reverse()));
  };
  function ombre(x0, z0, x1, z1, h) {
    // l'ombre portée d'une boîte, vers la droite de l'écran
    const a = I.az,
      s = Math.min(h, 40) * 0.52,
      dx = Math.cos(a) * s - Math.sin(a) * s * 0.3,
      dz = -Math.sin(a) * s - Math.cos(a) * s * 0.3,
      L = [];
    [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1]
    ].forEach((p) => {
      L.push(MQ.proj(p[0], 0, p[1]), MQ.proj(p[0] + dx, 0, p[1] + dz));
    });
    return coque(L);
  }
  function toit(b, y, m, t) {
    // ce qui pousse sur les toits
    const {x, z, lx, lz} = b,
      s = b.g % 2 ? 1 : -1,
      px = x + lx * 0.4 * s,
      pz = z - lz * 0.35;
    if (b.t === 'citerne') {
      MQ.bloc(px - 1.1, pz - 1.1, px + 1.1, pz + 1.1, y + 0.8, 2, t.brique);
      MQ.pyramide(px - 1.3, pz - 1.3, px + 1.3, pz + 1.3, y + 2.8, 1.3, t.sombre);
    } else if (b.t === 'jardin') {
      MQ.plaque(x - lx * 0.8, z - lz * 0.8, x + lx * 0.8, z + lz * 0.8, y + 0.15, t.herbe);
      MQ.image(m.arbre, x - lx * 0.35 * s, y, z - lz * 0.3, 4.2);
      MQ.image(m.arbre, x + lx * 0.4 * s, y, z + lz * 0.35, 3.4);
    } else if (b.t === 'cabine') MQ.bloc(px - 1.7, pz - 1.4, px + 1.7, pz + 1.4, y, 1.9, t.pierre);
    else if (b.t === 'soleil')
      [-0.45, 0.35].forEach((q) =>
        MQ.quad(
          [
            [x - lx * 0.7, y + 0.3, z + lz * (q + 0.3)],
            [x + lx * 0.7, y + 0.3, z + lz * (q + 0.3)],
            [x + lx * 0.7, y + 1.4, z + lz * (q - 0.2)],
            [x - lx * 0.7, y + 1.4, z + lz * (q - 0.2)]
          ],
          V2.css(t.bleu)
        )
      );
    else if (b.t === 'antenne') MQ.ligne([px, y, pz], [px, y + 5.4, pz], V2.css(t.metal), 1);
  }
  function immeuble(b, S, m, t) {
    // mille euros, dix étages de cent euros : ceux qui sont gagnés sont bâtis, les autres attendent dans leur échafaudage
    const e = bor((S - (b.n - 1) * 1000) / 100, 0, 10);
    const {x, z, lx, lz} = b;
    if (e <= 0) {
      MQ.plaque(x - lx * 0.8, z - lz * 0.8, x + lx * 0.8, z + lz * 0.8, 0.05, t.herbe2);
      return;
    }
    const h = e * b.e,
      o = {st: b.st, etages: e, graine: b.g};
    if (e >= 10) {
      if (b.t === 'retrait') {
        MQ.boite(x - lx, z - lz, x + lx, z + lz, 0, b.e * 7, {st: b.st, etages: 7, graine: b.g});
        MQ.boite(x - lx * 0.66, z - lz * 0.66, x + lx * 0.66, z + lz * 0.66, b.e * 7, b.e * 3, {st: b.st, etages: 3, graine: b.g + 1});
      } else MQ.boite(x - lx, z - lz, x + lx, z + lz, 0, h, o);
      if (b.t === 'pente') MQ.pente(x - lx, z - lz, x + lx, z + lz, h, 3.2, b.g % 2 ? t.brique : t.bleu);
      else if (E.k > 1.5) toit(b, h, m, t);
    } else {
      const H = b.e * 10,
        c = V2.css(t.or, 0.85),
        w = Math.max(0.8, E.k * 0.22);
      MQ.boite(x - lx, z - lz, x + lx, z + lz, 0, h, o);
      // l'échafaudage jusqu'au dixième étage
      const P4 = [
        [x - lx, z - lz],
        [x + lx, z - lz],
        [x + lx, z + lz],
        [x - lx, z + lz]
      ];
      P4.forEach((p) => MQ.ligne([p[0], h, p[1]], [p[0], H, p[1]], c, w));
      for (let y = Math.ceil(e + 0.02); y <= 10; y += y < 10 && E.k < 2 ? 2 : 1)
        P4.forEach((p, i) => {
          const q = P4[(i + 1) % 4];
          MQ.ligne([p[0], Math.min(10, y) * b.e, p[1]], [q[0], Math.min(10, y) * b.e, q[1]], c, w * 0.8);
        });
    }
    E.boites.push([x - lx, z - lz, x + lx, z + lz, 0, Math.max(h, 1), b.n]);
  }
  function grue(x, z, h, t, sens) {
    // une grue : son mât, sa flèche, son câble
    const c = V2.css(t.or),
      w = Math.max(1, E.k * 0.34),
      a = 0.7 * sens,
      dx = Math.cos(a),
      dz = Math.sin(a);
    MQ.bloc(x - 1.4, z - 1.4, x + 1.4, z + 1.4, 0, 1.2, t.sombre);
    [-0.6, 0.6].forEach((q) => MQ.ligne([x + q, 1, z], [x + q, h, z], c, w * 0.7));
    for (let y = 2; y < h - 1; y += 2.6) MQ.ligne([x - 0.6, y, z], [x + 0.6, y + 2.4, z], c, w * 0.5);
    MQ.ligne([x - dx * 5, h, z - dz * 5], [x + dx * 13, h, z + dz * 13], c, w);
    MQ.ligne([x, h + 3.4, z], [x + dx * 11, h, z + dz * 11], c, w * 0.6);
    MQ.ligne([x, h + 3.4, z], [x - dx * 4.6, h, z - dz * 4.6], c, w * 0.6);
    MQ.ligne([x, h, z], [x, h + 3.4, z], c, w);
    MQ.bloc(x - dx * 5 - 0.9, z - dz * 5 - 0.9, x - dx * 5 + 0.9, z - dz * 5 + 0.9, h - 1.8, 1.8, t.sombre);
    MQ.ligne([x + dx * 9, h, z + dz * 9], [x + dx * 9, h - 9, z + dz * 9], V2.css(t.creme, 0.8), w * 0.5);
    MQ.bloc(x + dx * 9 - 1, z + dz * 9 - 1, x + dx * 9 + 1, z + dz * 9 + 1, h - 10.4, 1.4, t.corail);
  }
  // un disque sur une façade : le cadran d'une horloge. n : la direction que la façade regarde
  function cadran(x, y, z, r, n, c, aig) {
    const pt = (a, q) => [x + n[1] * cos(a) * q, y + sin(a) * q, z - n[0] * cos(a) * q],
      L = [];
    for (let i = 0; i < 20; i++) L.push(pt((i / 20) * 2 * Math.PI, r));
    MQ.quad(L, c);
    if (!aig) return;
    const s = new Date(),
      // les vraies aiguilles, à l'heure d'ici
      mn = s.getMinutes(),
      hr = (s.getHours() % 12) + mn / 60;
    [
      [hr / 12, 0.5, 1.5],
      [mn / 60, 0.78, 1]
    ].forEach(([v, l, w]) => MQ.ligne([x, y, z], pt(Math.PI / 2 - v * 2 * Math.PI, r * l), aig, Math.max(0.8, E.k * 0.12 * w)));
  }
  const {cos, sin} = Math;
  // chaque monument : des morceaux, chacun avec l'endroit où il se tient ; on les peint du plus loin au plus près
  const BATIR = {
    kiosque: (t, m) => [
      [
        0,
        0,
        (h) => {
          MQ.bloc(-5.4, -5.4, 5.4, 5.4, 0, 1.1 * h, t.pierre);
          const c = V2.css(t.creme),
            w = Math.max(1, E.k * 0.5);
          [
            [-4.6, -4.6],
            [4.6, -4.6],
            [4.6, 4.6],
            [-4.6, 4.6]
          ].forEach((p) => MQ.ligne([p[0], 1.1 * h, p[1]], [p[0], 6.2 * h, p[1]], c, w));
          MQ.lueur(0, 4 * h, 0, 8, t.feu);
          MQ.pyramide(-6, -6, 6, 6, 6.2 * h, 4.4 * h, t.corail);
          MQ.ligne([0, 10.6 * h, 0], [0, 12 * h, 0], V2.css(t.or), w);
        }
      ]
    ],
    cafe: (t, m) => [
      [
        -4,
        0,
        (h) => {
          MQ.boite(-9.5, -8.5, 1.5, 8.5, 0, 8 * h, {st: 4, etages: 2, travees: 4});
          const b = 4.6 * h;
          for (let i = 0; i < 8; i++)
            MQ.quad(
              [
                [1.5, b + 1.2, -8 + i * 2],
                [1.5, b + 1.2, -6 + i * 2],
                [5.2, b, -6 + i * 2],
                [5.2, b, -8 + i * 2]
              ],
              V2.css(i % 2 ? t.creme : t.corail)
            );
          MQ.lueur(3.4, 2.6, 0, 9, t.feu);
        }
      ],
      [
        8,
        0,
        (h) => {
          [-6.4, 0, 6.4]
            .sort((a, b) => (a - b) * cos(I.az))
            .forEach((z, i) => {
              MQ.rond(8, 0.9 * h, z, 1.3, V2.css(t.creme));
              MQ.ligne([8, 0, z], [8, 4 * h, z], V2.css(t.metal), Math.max(0.8, E.k * 0.2));
              MQ.pyramide(6, z - 2, 10, z + 2, 3.6 * h, 1.3 * h, i === 1 ? t.menthe : t.or);
            });
        }
      ]
    ],
    parc: (t, m) => {
      const L = [
        [-7.6, -7.2, 7.4],
        [-8.2, 1.4, 6],
        [-1.6, -8.4, 6.6],
        [7.8, -7.8, 7],
        [8.2, 7.6, 7.6],
        [-6.8, 8.2, 6.8],
        [1.2, 8.6, 5.8]
      ].map((a, i) => [a[0], a[1], (h) => MQ.image(i % 3 === 1 ? m.palme : m.arbre, a[0], 0, a[1], a[2] * h * 1.15)]);
      L.push([
        3,
        1,
        () => {
          MQ.ligne([3, 0.4, 1], [3, 4.4, 1], V2.css([255, 255, 255], 0.55), Math.max(1, E.k * 0.5));
          MQ.rond(3, 0.5, 1, 1.5, V2.css([255, 255, 255], 0.4));
        }
      ]);
      return L;
    },
    halles: (t, m) => [
      [
        0,
        0,
        (h) => {
          MQ.boite(-10, -6, 10, 6, 0, 6.4 * h, {st: 3, etages: 2, travees: 8, toit: '#8a7f9e'});
          MQ.pente(-10.6, -6.6, 10.6, 6.6, 6.4 * h, 4.8 * h, t.menthe);
          MQ.lueur(0, 3, 0, 14, t.feu * 0.8);
          MQ.bloc(-3, -1, 3, 1, 10 * h, 1.6 * h, t.creme);
        }
      ],
      [
        0,
        9.4,
        (h) =>
          [-6, 0, 6].forEach(
            (x, i) => (
              MQ.bloc(x - 1.8, 8.4, x + 1.8, 10.4, 0, 1.4 * h, t.brique),
              MQ.pyramide(x - 2.2, 8, x + 2.2, 10.8, 3 * h, 1.1 * h, [t.corail, t.or, t.corail][i])
            )
          )
      ],
      [
        0,
        -9.4,
        (h) =>
          [-6, 0, 6].forEach(
            (x, i) => (
              MQ.bloc(x - 1.8, -10.4, x + 1.8, -8.4, 0, 1.4 * h, t.brique),
              MQ.pyramide(x - 2.2, -10.8, x + 2.2, -8, 3 * h, 1.1 * h, [t.or, t.corail, t.or][i])
            )
          )
      ]
    ],
    horloge: (t, m) => [
      [
        0,
        0,
        (h) => {
          MQ.boite(-7, -7, 7, 7, 0, 7 * h, {st: 4, etages: 2, travees: 4});
          MQ.boite(-3.4, -3.4, 3.4, 3.4, 7 * h, 19 * h, {st: 7, etages: 9, travees: 2});
          MQ.bloc(-4.2, -4.2, 4.2, 4.2, 26 * h, 6.6 * h, t.pierre);
          const s = sin(I.az),
            c = cos(I.az),
            f = V2.css(V2.melange(t.creme, [255, 236, 180], t.feu)),
            a = V2.css(t.sombre);
          if (Math.abs(c) > 0.05) cadran(0, 29.3 * h, c > 0 ? 4.25 : -4.25, 2.7, [0, c > 0 ? 1 : -1], f, a);
          if (Math.abs(s) > 0.05) cadran(s > 0 ? 4.25 : -4.25, 29.3 * h, 0, 2.7, [s > 0 ? 1 : -1, 0], f, a);
          MQ.lueur(0, 29.3 * h, 0, 9, t.feu * 0.7);
          MQ.pyramide(-4.8, -4.8, 4.8, 4.8, 32.6 * h, 7.4 * h, t.brique);
        }
      ]
    ],
    gare: (t, m) => [
      [
        0,
        -3,
        (h) => {
          MQ.boite(-10.6, -9, -4, 3, 0, 8 * h, {st: 7, etages: 3, travees: 3});
          const n = 7;
          // la grande verrière en berceau
          MQ.boite(-4, -8, 10.6, 3, 0, 6 * h, {st: 3, etages: 2, travees: 6, toit: '#8a7f9e'});
          const L = [];
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI,
              b = ((i + 1) / n) * Math.PI,
              q = (u) => [-2.5 - cos(u) * 5.5, 6 * h + sin(u) * 5.4 * h];
            L.push([q(a), q(b), (a + b) / 2]);
          }
          if (cos(I.az) < 0) L.reverse();
          L.forEach(([p, q, u]) =>
            MQ.quad(
              [
                [-4, p[1], p[0]],
                [10.6, p[1], p[0]],
                [10.6, q[1], q[0]],
                [-4, q[1], q[0]]
              ],
              V2.css(V2.melange(t.bleu, t.creme, 0.24 + 0.3 * sin(u) + 0.18 * cos(u) * (cos(I.az) > 0 ? 1 : -1)))
            )
          );
          const x = sin(I.az) > 0 ? 10.6 : -4,
            K = [[x, 6 * h, -8]];
          for (let i = 0; i <= n; i++) K.push([x, 6 * h + sin((i / n) * Math.PI) * 5.4 * h, -2.5 - cos((i / n) * Math.PI) * 5.5]);
          MQ.quad(K, V2.css(V2.melange(t.creme, [255, 206, 120], t.feu * 0.7)));
          MQ.lueur(3, 7, -2, 13, t.feu * 0.7);
        }
      ],
      [
        0,
        8.4,
        (h) => {
          // le train à quai
          MQ.ligne([-11, 0.2, 7.4], [11, 0.2, 7.4], V2.css(t.sombre), Math.max(0.8, E.k * 0.2));
          MQ.ligne([-11, 0.2, 9.8], [11, 0.2, 9.8], V2.css(t.sombre), Math.max(0.8, E.k * 0.2));
          [-7.4, 0, 7.4]
            .sort((a, b) => (a - b) * sin(I.az))
            .forEach((x, i) => {
              MQ.bloc(x - 3.4, 7.2, x + 3.4, 10, 0.6, 3 * h, t.creme);
              const z = cos(I.az) > 0 ? 10.02 : 7.18;
              MQ.quad(
                [
                  [x - 3, 2.9 * h, z],
                  [x + 3, 2.9 * h, z],
                  [x + 3, 2 * h, z],
                  [x - 3, 2 * h, z]
                ],
                V2.css(V2.melange(t.bleu, [255, 214, 130], t.feu))
              );
            });
        }
      ]
    ],
    tour: (t, m) => [
      [
        0,
        0,
        (h) => {
          MQ.bloc(-9, -9, 9, 9, 0, 1, t.pierre);
          MQ.boite(-7.4, -7.4, 7.4, 7.4, 1, 23 * h, {st: 3, etages: 10, travees: 6});
          MQ.boite(-5.7, -5.7, 5.7, 5.7, 1 + 23 * h, 18 * h, {st: 3, etages: 8, travees: 5, graine: 1});
          MQ.boite(-3.8, -3.8, 3.8, 3.8, 1 + 41 * h, 9 * h, {st: 1, etages: 4, travees: 3});
          MQ.lueur(0, 50 * h, 0, 8, t.feu * 0.6);
          MQ.ligne([0, 51 * h, 0], [0, 62 * h, 0], V2.css(t.metal), Math.max(1, E.k * 0.3));
        }
      ]
    ],
    theatre: (t, m) => [
      [
        0,
        0,
        (h) => {
          MQ.bloc(-10.4, -10, 10.4, 10, 0, 0.8, t.pierre);
          MQ.bloc(-9.4, -9, 9.4, 9, 0.8, 0.8, t.pierre);
          MQ.boite(-7.4, -7, 7.4, 7, 1.6, 9 * h, {st: 7, etages: 2, travees: 5});
          const c = V2.css(t.creme),
            w = Math.max(1.4, E.k * 1.05),
            H = 1.6 + 9 * h,
            zs = cos(I.az) > 0 ? 8.2 : -8.2;
          for (let i = 0; i < 6; i++) {
            const x = -7.2 + i * 2.88;
            MQ.ligne([x, 1.6, zs], [x, H, zs], c, w);
          }
          MQ.lueur(0, 5, zs, 10, t.feu * 0.8);
          MQ.bloc(-9, -9, 9, 9, H, 1.2, t.creme);
          MQ.pente(-9, -9, 9, 9, H + 1.2, 4.6 * h, t.corail);
        }
      ]
    ],
    geante: (t, m) => [
      [
        0,
        0,
        (h) => {
          MQ.bloc(-10, -10, 10, 10, 0, 1.2, t.pierre);
          let y = 1.2;
          [
            [8.2, 22],
            [6.8, 18],
            [5.4, 14],
            [4, 10],
            [2.6, 6]
          ].forEach(([r, d], i) => {
            MQ.boite(-r, -r, r, r, y, d * h, {st: i % 2 ? 1 : 3, etages: d / 2.2, travees: 6 - i, graine: i, toit: '#ffcf7a'});
            y += d * h;
          });
          MQ.lueur(0, y, 0, 12, 0.3 + t.feu * 0.6);
          MQ.pyramide(-2.2, -2.2, 2.2, 2.2, y, 12 * h, t.or);
        }
      ]
    ]
  };
  // les morceaux d'un îlot sont dits depuis son centre : on déplace la maquette le temps de les peindre
  function chez(o, faire) {
    const C = MQ.C;
    C.cx -= o.x;
    C.cz -= o.z;
    faire();
    C.cx += o.x;
    C.cz += o.z;
  }
  function trou(t) {
    // sous zéro : un sous-sol par centaine d'euros qui manque
    const n = Math.max(1, Math.ceil(E.trou / 100 - 0.001)),
      h = Math.min(4.4, 40 / n),
      R = 12.5,
      g = MQ.g,
      s = sin(I.az),
      c = cos(I.az),
      co = (y) => [
        [-R, y, -R],
        [R, y, -R],
        [R, y, R],
        [-R, y, R]
      ],
      D = (E.trou / 100) * h,
      P2 = co(0).map((p) => MQ.proj(...p));
    g.save();
    g.setTransform(E.d, 0, 0, E.d, 0, 0);
    g.beginPath();
    P2.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    g.closePath();
    g.clip();
    MQ.quad(co(0), '#2a0a1c');
    const zf = c > 0 ? -R : R,
      xf = s > 0 ? -R : R,
      mur = (a, b, cl) => {
        for (let i = 0; i < n; i++) {
          const y0 = -Math.min(D, i * h),
            y1 = -Math.min(D, (i + 1) * h);
          if (y0 === y1) break;
          const f = 1 - (i / Math.max(6, n)) * 0.72;
          MQ.quad(
            [
              [a[0], y0, a[1]],
              [b[0], y0, b[1]],
              [b[0], y1, b[1]],
              [a[0], y1, a[1]]
            ],
            V2.css(cl.map((x) => x * f))
          );
          MQ.ligne([a[0], y1, a[1]], [b[0], y1, b[1]], V2.css([255, 150, 130], 0.5 * f), Math.max(0.8, E.k * 0.18));
        }
      };
    if (Math.abs(c) > 0.004) mur([-R, zf], [R, zf], [214, 74, 74]);
    if (Math.abs(s) > 0.004) mur([xf, -R], [xf, R], [160, 48, 66]);
    MQ.quad(co(-D), '#4d1428');
    MQ.lueur(0, -D, 0, 14, 0.5);
    g.restore();
  }
  function dessiner() {
    const {L, H} = I,
      P2 = E.P,
      S = I.S,
      C = MQ.C,
      t0 = Math.max(0, S);
    C.az = I.az;
    C.el = E.el;
    C.k = E.k;
    C.cx = ((E.b[0] + E.b[1]) / 2) * PAS;
    C.cz = ((E.b[2] + E.b[3]) / 2) * PAS;
    C.cy = E.cy;
    C.ox = E.ox;
    C.oy = E.oy;
    const m = MQ.debut(L, H, E.d * (net ? 1 : I.q), P2),
      t = teintes(),
      g = MQ.g,
      s = sin(I.az),
      c = cos(I.az),
      x0 = E.b[0] * PAS - BORD,
      x1 = E.b[1] * PAS + BORD,
      z0 = E.b[2] * PAS - BORD,
      z1 = E.b[3] * PAS + BORD,
      N = new Set(prochains(S).map((p) => p.il)),
      dedans = (o) => Math.min(o.i - E.b[0], E.b[1] - o.i, o.j - E.b[2], E.b[3] - o.j) + 1; // 1 : tout entier sur le plateau
    E.boites.length = 0;
    // l'ombre du plateau sur le ciel, puis sa tranche
    MQ.alpha(0.5);
    const [ax, ay] = MQ.proj((x0 + x1) / 2, -9, (z0 + z1) / 2),
      r = (Math.hypot(x1 - x0, z1 - z0) / 2) * C.k;
    g.save();
    g.translate(ax, ay + 10 + r * 0.05);
    g.scale(1, Math.max(0.12, sin(E.el) * 0.86));
    V2.halo(g, 0, 0, r * 1.12, [
      [0, 'rgba(10,6,30,.7)'],
      [0.72, 'rgba(10,6,30,.5)'],
      [1, 'rgba(10,6,30,0)']
    ]);
    g.restore();
    MQ.alpha(1);
    MQ.tranche(x0, z0, x1, z1, -7, -1.4, t.dessous);
    MQ.tranche(x0, z0, x1, z1, -1.4, 0, t.dessus);
    MQ.plaque(x0, z0, x1, z1, 0, t.rue);
    // les rues : une ligne claire au milieu
    if (E.k > 0.9) {
      const w = Math.max(0.7, E.k * 0.16);
      for (let i = -4; i < 4; i++) {
        const q = (i + 0.5) * PAS;
        if (q > x0 + 4 && q < x1 - 4) for (let z = z0 + 2; z < z1 - 3; z += 6) MQ.ligne([q, 0, z], [q, 0, z + 2.6], t.trait, w);
        if (q > z0 + 4 && q < z1 - 4) for (let x = x0 + 2; x < x1 - 3; x += 6) MQ.ligne([x, 0, q], [x + 2.6, 0, q], t.trait, w);
      }
    }
    const vus = plan()
      .ilots.filter((o) => dedans(o) > 0.3)
      .sort((a, b) => MQ.pres(a.x, a.z) - MQ.pres(b.x, b.z));
    // le sol des îlots
    vus.forEach((o) => {
      const q = DEMI * bor(dedans(o), 0, 1),
        ici = o.f === 'place' || (o.f === 'lots' ? S > o.v : E.g[o.f] > 0.02),
        vert = o.f === 'parc' || !ici,
        k = q - 0.9;
      MQ.plaque(o.x - q, o.z - q, o.x + q, o.z + q, 0, t.trottoir);
      MQ.plaque(o.x - k, o.z - k, o.x + k, o.z + k, 0, N.has(o) ? t.terre : vert ? t.herbe : t.dalle);
      if (o.f === 'parc' && ici) {
        MQ.rond(o.x + 3, 0, o.z + 1, 4.6, t.dalle);
        MQ.rond(o.x + 3, 0, o.z + 1, 3.7, t.eau);
      } else if (o.f === 'place') MQ.rond(o.x, 0, o.z, 8, t.trottoir);
    });
    if (E.trou > 0.5) trou(t);
    // les ombres portées, d'un seul trait : elles ne se foncent pas l'une l'autre
    if (I.vue !== 'ciel' || E.el < 1.3) {
      g.setTransform(E.d * (net ? 1 : I.q), 0, 0, E.d * (net ? 1 : I.q), 0, 0);
      g.beginPath();
      const poser = (A) => {
        A.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
        g.closePath();
      };
      vus.forEach((o) => {
        if (o.f === 'lots')
          o.b.forEach((b) => {
            const e = bor((S - (b.n - 1) * 1000) / 100, 0, 10);
            if (e > 0) poser(ombre(b.x - b.lx, b.z - b.lz, b.x + b.lx, b.z + b.lz, e * b.e));
          });
        else if (o.p && E.g[o.f] > 0.02 && o.f !== 'parc') {
          const w = o.f === 'horloge' ? 4 : o.f === 'kiosque' ? 5.4 : 8.6;
          poser(ombre(o.x - w, o.z - w, o.x + w, o.z + w, HAUTEUR[o.f] * E.g[o.f] * 0.8));
        }
      });
      g.fillStyle = t.ombre;
      g.fill();
    }
    // les réverbères
    if (t.feu > 0.05)
      vus.forEach((o) => {
        if (dedans(o) < 0.9) return;
        MQ.lueur(o.x + 13, 0, o.z + 13, 9, t.feu * 0.62);
        if (E.k > 1.4) MQ.lueur(o.x - 13, 0, o.z + 13, 9, t.feu * 0.42);
      });
    // tout ce qui se dresse, du plus loin au plus près
    vus.forEach((o) => {
      const plein = dedans(o);
      if (plein < 0.8) return;
      MQ.alpha(bor((plein - 0.8) / 0.18, 0, 1));
      const e = o.p ? E.g[o.f] : 0,
        bord = [];
      if (E.k > 1.1) {
        // le trottoir : un arbre par coin, une voiture garée
        const v = o.f === 'lots' || o.f === 'place' || e > 0.5;
        [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1]
        ].forEach((n, i) => {
          if (o.d[i] < (v ? 0.62 : 0.3))
            bord.push([n, () => MQ.image(o.d[i] < 0.2 ? m.palme : m.arbre, o.x + n[0] * 10.9, 0, o.z + n[1] * 10.9, 4.4 + o.d[i] * 3)]);
        });
        if (o.d[4] < 0.6 && S > 0) {
          const n = [
              [1, 0],
              [0, 1],
              [-1, 0],
              [0, -1]
            ][Math.floor(o.d[5] * 4)],
            co = [t.corail, t.menthe, t.creme, t.bleu, t.or][Math.floor(o.d[6] * 5)],
            d = (o.d[7] - 0.5) * 12,
            x = o.x + n[0] * 12.9 + (n[0] ? 0 : d),
            z = o.z + n[1] * 12.9 + (n[1] ? 0 : d),
            a = n[0] ? 0.85 : 1.9,
            b = n[0] ? 1.9 : 0.85;
          bord.push([
            n,
            () => {
              MQ.bloc(x - a, z - b, x + a, z + b, 0.2, 0.9, co);
              MQ.bloc(x - a * 0.8, z - b * 0.55, x + a * 0.8, z + b * 0.55, 1.1, 0.7, t.sombre);
            }
          ]);
        }
      }
      bord.forEach((q) => q[0][0] * s + q[0][1] * c <= 0 && q[1]());
      if (o.f === 'lots') {
        if (S > o.v)
          o.b
            .slice()
            .sort((a, b) => MQ.pres(a.x, a.z) - MQ.pres(b.x, b.z))
            .forEach((b) => immeuble(b, S, m, t));
      } else if (o.f === 'place') {
        const y = 24,
          w = Math.max(1, E.k * 0.36),
          [fx, fz] = MAT();
        // le mât des dettes, son drapeau, et toi
        const mat = () => {
          MQ.bloc(fx - 1.5, fz - 1.5, fx + 1.5, fz + 1.5, 0, 1.3, t.pierre);
          MQ.ligne([fx, 1.3, fz], [fx, y, fz], V2.css(t.creme), w);
          const h = 4.4 + (y - 4.8) * E.drap,
            [X, Y] = MQ.proj(fx, h, fz),
            u = C.k * Math.max(0.5, cos(E.el));
          g.setTransform(E.d * (net ? 1 : I.q), 0, 0, E.d * (net ? 1 : I.q), 0, 0);
          g.fillStyle = E.drap >= 0.999 ? '#46f0d2' : '#ff8d78';
          g.beginPath();
          g.moveTo(X, Y);
          g.quadraticCurveTo(X + 3 * C.k, Y - 1.1 * u, X + 7.4 * C.k, Y + 0.2 * u);
          g.lineTo(X + 7 * C.k, Y + 4.2 * u);
          g.quadraticCurveTo(X + 3 * C.k, Y + 3 * u, X, Y + 4.4 * u);
          g.closePath();
          g.fill();
        };
        chez(o, () => {
          const k = S < 0 ? [14.4, 5] : [4.6, 4.6];
          if (MQ.pres(k[0], k[1]) < MQ.pres(fx, fz)) {
            MQ.image(window.MAQUETTE.passant(E.P), k[0], 0, k[1], 4.4);
            mat();
          } else {
            mat();
            MQ.image(window.MAQUETTE.passant(E.P), k[0], 0, k[1], 4.4);
          }
        });
        E.boites.push([fx - 2, fz - 2, fx + 2, fz + 2, 0, y, 'dettes']);
      } else {
        if (N.has(o) && e < 0.3) chez(o, () => grue(0, 0, 21, t, o.i + o.j > 0 ? -1 : 1));
        if (e > 0.02) {
          const h = e < 1 ? e + 0.16 * Math.sin(e * Math.PI) : 1;
          chez(o, () =>
            BATIR[o.f](t, m)
              .sort((a, b) => a[0] * s + a[1] * c - (b[0] * s + b[1] * c))
              .forEach((q) => q[2](h))
          );
        }
        const w = o.f === 'horloge' ? 6 : 9;
        if (e > 0.5 || N.has(o)) E.boites.push([o.x - w, o.z - w, o.x + w, o.z + w, 0, e > 0.5 ? HAUTEUR[o.f] : 20, o.f]);
      }
      bord.forEach((q) => q[0][0] * s + q[0][1] * c > 0 && q[1]());
      MQ.alpha(1);
    });
    vie(t, x0, x1, z0, z1);
    return t0;
  }

  /* ---------- ce qui bouge sans rien redessiner : des phares qui passent, le feu des grues ---------- */
  let ROUTE = '';
  function vie(t, x0, x1, z0, z1) {
    const z = $('l-vie');
    if (!z) return;
    const bouge = !NEO.reduit && net && I.S > 0,
      F = [];
    prochains(I.S).forEach((p) => {
      if (E.g[p.f] < 0.3) F.push(MQ.proj(p.il.x, 25, p.il.z));
    });
    if (I.S >= 50000) {
      const o = plan().ilots.find((q) => q.f === 'tour');
      if (o) F.push(MQ.proj(o.x, 63, o.z));
    }
    // le boulevard qui fait le tour : ses deux côtés visibles
    const s = sin(I.az),
      c = cos(I.az),
      m = 2.6,
      pr = c > 0 ? z1 - m : z0 + m,
      co = s > 0 ? x1 - m : x0 + m,
      lo = s > 0 ? x0 + m : x1 - m,
      fo = c > 0 ? z0 + m : z1 - m,
      A = [MQ.proj(lo, 0.8, pr), MQ.proj(co, 0.8, pr), MQ.proj(co, 0.8, fo)],
      cle = [bouge, F.concat(A).map((p) => p.map(Math.round)), t.feu > 0.3].join();
    if (cle === ROUTE) return;
    ROUTE = cle;
    z.innerHTML =
      F.map((p) => '<i class="l-feu" style="transform:translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)"></i>').join('') +
      (bouge ? '<i class="l-auto"></i><i class="l-auto b"></i><i class="l-auto c"></i>' : '');
    z.classList.toggle('nuit', t.feu > 0.3);
    if (!bouge || !z.animate) return;
    const l1 = Math.hypot(A[1][0] - A[0][0], A[1][1] - A[0][1]),
      l2 = Math.hypot(A[2][0] - A[1][0], A[2][1] - A[1][1]),
      q = l1 / (l1 + l2 || 1),
      pos = (p, o) => ({transform: 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)', opacity: o});
    z.querySelectorAll('.l-auto').forEach((e, i) => {
      if (!e.animate) return;
      const K = [
        Object.assign(pos(A[0], 0), {offset: 0}),
        Object.assign(pos([mix(A[0][0], A[1][0], 0.08), mix(A[0][1], A[1][1], 0.08)], 1), {offset: q * 0.08}),
        Object.assign(pos(A[1], 1), {offset: q}),
        Object.assign(pos([mix(A[1][0], A[2][0], 0.92), mix(A[1][1], A[2][1], 0.92)], 1), {offset: q + (1 - q) * 0.92}),
        Object.assign(pos(A[2], 0), {offset: 1})
      ];
      if (i === 1) {
        K.reverse();
        K.forEach((k) => (k.offset = 1 - k.offset));
      }
      e.animate(K, {duration: 1000 * (11 + i * 4), iterations: Infinity, delay: -3300 * i, easing: 'linear'});
    });
  }

  /* ---------- les noms posés sur la ville ---------- */
  let NOMS = {};
  function etiquettes() {
    const V = FU.calcul(futur()).V,
      L = [],
      D = dettes(I.x),
      ciel = I.vue === 'ciel',
      p0 = portrait(),
      acquis = paliers().filter((p) => I.S >= p.v && p.il);
    (ciel ? acquis : acquis.slice(p0 ? -2 : -5)).reverse().forEach((p, k) => {
      const i = depuis(V, p.v);
      L.push({
        k: p.f,
        x: p.il.x,
        y: ciel ? 2 : HAUTEUR[p.f] + 1,
        z: p.il.z,
        t: titre(p),
        s: p0 && !ciel ? '' : i > 0 && i <= I.x ? 'depuis ' + court(i) : p.v <= NEO.M.solde ? 'déjà là' : quandMois(premier(V, p.v)),
        pr: k
      });
    });
    prochains(I.S).forEach((p, k) =>
      L.push({k: p.f, x: p.il.x, y: ciel ? 2 : 25.5, z: p.il.z, t: titre(p), s: court(premier(V, p.v)), av: 1, pr: 0.5 + k})
    );
    if (!ciel) {
      const f = MAT();
      L.push({
        k: 'dettes',
        x: f[0],
        y: 25,
        z: f[1],
        t: D.part >= 1 ? 'Dettes rendues' : Math.floor(D.part * 100) + NB + '% des dettes rendues',
        s: D.part >= 1 ? '' : D.fin ? 'tout en ' + court(NEO.M.traj.months.indexOf(D.fin) + 1) : '',
        pr: 1.5
      });
    }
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
      const p = MQ.proj(q.x, q.y, q.z);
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
        y = p[1] - t - 9;
      if (p[0] < -20 || p[0] > I.L + 20 || y < (portrait() ? hautT : 70) || y + t > bas) return;
      // au milieu si la place est libre, sinon poussé d'un côté tant que sa pointe reste sur le toit
      let x = null;
      for (const d of [0.5, 0.75, 0.25, 0.9, 0.1]) {
        const e = bor(p[0] - l * d, 8, I.L - l - 8);
        if (p[0] < e + 8 || p[0] > e + l - 8) continue;
        if (pris.some((r) => e < r[0] + r[2] + 5 && e + l + 5 > r[0] && y < r[1] + r[3] + 3 && y + t + 3 > r[1])) continue;
        x = e;
        break;
      }
      if (x == null) return;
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

  /* ---------- les mots ---------- */
  const cache = (t) => '<span class="n-m">' + t + '</span>',
    // tout ce qui trahit un montant se floute avec lui
    ordinal = (n) => (n === 1 ? '1er' : n + 'e'),
    bilan = (S) => {
      const n = Math.min(PLEIN, Math.floor(S / 1000)),
        e = Math.floor((S - n * 1000) / 100);
      if (n >= PLEIN) return cache(PLEIN + ' immeubles') + ' : la ville est pleine.';
      return (
        (n ? cache(B().plural(n, 'immeuble', 'immeubles')) + ", un par millier d'euros" + (e ? ', et ' : '.') : '') +
        (e || !n
          ? (n ? 'le ' : 'Le ') +
            cache(ordinal(n + 1)) +
            (e ? ' en est à ' + cache(B().plural(e, 'étage', 'étages') + ' sur 10') + '.' : ' est tout en bas : moins de 100' + NB + '€.')
          : '')
      );
    };
  function lire(leger) {
    if (!el) return;
    const x = Math.round(I.x),
      c = FU.calcul(futur()),
      S = I.joue ? I.S : valeur(x),
      b = B(),
      g = $('l-grand');
    $('l-etiq').textContent = 'Ta ville, ' + (x <= 0 ? "aujourd'hui" : 'fin ' + quandMois(x));
    g.innerHTML = P0(S);
    g.classList.toggle('neg', S < 0);
    const m = train(c, x),
      so = $('l-sous'),
      pm = $('l-petit');
    let s, q;
    if (S >= 0) {
      s = bilan(S);
      q = m > 0 ? 'De quoi vivre ' + cache(duree(S / m)) + ' sans salaire.' : '';
    } else {
      const k = c.V.findIndex((v, i) => i + 1 >= x && v >= 0);
      s = "Il n'y a plus qu'un trou, à la place de ta ville.";
      q = 'Il manque ' + P0(-S) + ' pour remonter à la rue.' + (k >= 0 ? ' Tu y es en ' + b.fml(c.mois[k]) + '.' : '');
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
              '" r="3.6" fill="#ffd36a" stroke="#0b0a1c" stroke-width="1.4"/>'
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
    // un palier, les dettes, ou un immeuble {n: son rang}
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
            ? 'Bâti pour de bon depuis ' + b.fml(moisDe(i))
            : 'Bâti, mais pas encore pour de bon'
          : j > 0
            ? 'Bâti en ' + b.fml(moisDe(j))
            : 'Pas avant 2035 dans ce futur';
      d = DESSIN[p.f];
    } else {
      const v = k.n * 1000,
        i = premier(V, v),
        e = Math.floor((I.S - v + 1000) / 100);
      t = 'Immeuble ' + k.n + ' : de ' + P0(v - 1000) + ' à ' + P0(v);
      s =
        e >= 10
          ? 'Fini' + (i > 0 && i <= I.x ? ' depuis ' + b.fml(moisDe(depuis(V, v) > 0 ? depuis(V, v) : i)) : '')
          : 'En chantier, ' + b.plural(Math.max(0, e), 'étage', 'étages') + ' sur 10' + (i > 0 ? '. Fini en ' + b.fml(moisDe(i)) : '');
      d = '<path d="M6 21V5l7-2v18M13 9l5 2v10M4 21h16M9 8h.01M9 12h.01M9 16h.01"/>';
    }
    z.hidden = false;
    z.innerHTML = '<em>' + NEO.svg(d, 24) + '</em><span><b>' + t + '</b><small>' + s + '</small></span>' + NEO.svg(NEO.IC.suite, 18);
  }
  function toucher(px, py) {
    // l'immeuble ou le monument sous le doigt : le plus près de toi d'abord
    for (let k = E.boites.length - 1; k >= 0; k--) {
      const q = E.boites[k],
        L = [];
      [q[0], q[2]].forEach((x) => [q[1], q[3]].forEach((z) => [q[4], q[5]].forEach((y) => L.push(MQ.proj(x, y, z)))));
      const c = coque(L);
      let dans = true;
      for (let i = 0; i < c.length && dans; i++) {
        const a = c[i],
          b = c[(i + 1) % c.length];
        if ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]) < 0) dans = false;
      }
      if (!dans) continue;
      const d = typeof q[6] === 'number' ? {n: q[6]} : q[6];
      I.marque = typeof d === 'object' ? [(q[0] + q[2]) / 2, q[5], (q[1] + q[3]) / 2] : null;
      choisir(d);
      return;
    }
    choisir(null);
  }

  /* ---------- la vie de la scène ---------- */
  // Rien n'est redessiné tant que rien ne bouge. Pendant un geste, l'image s'allège si le téléphone peine ; elle redevient fine dès l'arrêt.
  function mesurer() {
    if (!el || !el.offsetWidth) return;
    I.L = el.offsetWidth;
    I.H = el.offsetHeight;
    E.d = Math.min(devicePixelRatio || 1, 2);
  }
  const actif = () => I.visible !== false && NEO.espace === 'futur' && !document.hidden;
  function peindre() {
    if (!E.P || !I.L) return;
    el.classList.toggle('l-pres', I.zoom > 1.3); // de près, la ville passe sous les textes : on les détache
    dessiner();
    poserNoms();
    const q = $('l-marque'),
      m = I.marque && I.sel && typeof I.sel === 'object' ? MQ.proj(...I.marque) : null;
    q.hidden = !m;
    if (m) q.style.transform = 'translate(' + m[0].toFixed(1) + 'px,' + m[1].toFixed(1) + 'px)';
  }
  function image(ms) {
    boucle = 0;
    if (!actif()) {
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
    if (!boucle && actif() && MQ) boucle = requestAnimationFrame(image);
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
      b.setAttribute('aria-label', I.joue ? 'Arrêter' : "Voir ta ville grandir jusqu'en 2034");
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
      d0 = {x, y, az: I.az, el: I.el, px: x, pt: NEO.heureDe(ev), souris: ev.pointerType === 'mouse'};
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
        I.az = d0.az - (dx / I.L) * 2.6;
        E.doigt = 1;
        if (d0.souris) I.el = d0.el + (dy / I.H) * 1.6;
        const t = NEO.heureDe(ev);
        if (t - d0.pt > 24) {
          d0.v = ((-(x - d0.px) / I.L) * 2.6) / ((t - d0.pt) / 1000);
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
        I.elan = NEO.reduit || NEO.heureDe(ev) - d.pt > 80 ? 0 : bor(d.v || 0, -4, 4);
        I.el = bor(I.el, -1.4, 1.4);
        reveiller();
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
        I.zoom = bor(I.zoom * Math.exp(-ev.deltaY * 0.01), 0.7, 3.4);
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
        I.zoom = bor((pince.z * ec(ev)) / pince.d, 0.7, 3.4);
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
        I.zoom = bor(I.zoom * (ev.key === '+' ? 1.2 : 1 / 1.2), 0.7, 3.4);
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
      '<div class="x-ciel l-ciel" id="l-ciel" tabindex="0" role="group" aria-label="Ta ville. Flèches : tourner autour."><canvas id="l-fond" aria-hidden="true"></canvas><canvas id="l-ville" aria-hidden="true"></canvas><div class="l-vie" id="l-vie" aria-hidden="true"></div><div class="l-noms" id="l-noms"></div><i class="l-marque" id="l-marque" hidden></i></div><div class="x-tete l-tete" id="l-tete"><h1 class="n-etiq" id="l-etiq"></h1><p class="x-grand n-m" id="l-grand"></p><button type="button" class="x-sous l-sous" data-act="l-calcul"><span id="l-sous"></span><small id="l-petit"></small></button><button type="button" class="l-creux" id="l-creux" data-act="l-creux" hidden></button></div>' +
      '<div class="l-outils" id="l-outils"><button type="button" class="n-rond" data-act="l-vue" id="l-vue" aria-label="Changer de vue"></button><button type="button" class="n-rond" data-act="l-heure" id="l-heure" aria-label="Changer la lumière"></button><button type="button" class="n-rond" data-act="l-lire" aria-label="Lire ta ville">' +
      NEO.svg('<path d="M9.2 9a3 3 0 115 2.300c-1.200 1-2.200 1.500-2.200 3.200M12 18.200v.1"/>', 22) +
      '</button></div>' +
      '<button type="button" class="x-lu l-lu" id="l-lu" data-act="l-ouvrir" hidden></button><p class="l-dit" id="l-dit" role="status" hidden></p><div class="x-pied l-pied" id="l-pied"><div class="x-leg l-futurs" id="l-futurs" role="group" aria-label="Quel futur"></div><div class="l-temps"><button type="button" class="r-jouer" id="l-jouer" data-act="l-jouer"></button><div class="l-fil" id="l-fil" tabindex="0" role="slider" aria-label="Date" aria-valuemin="0"><i class="l-pouce" id="l-pouce"></i></div></div></div>';
    fond = $('l-fond');
    cv = $('l-ville');
    MQ = MA.creer(cv);
    gestes($('l-ciel'), $('l-fil'));
    FU.sur((i, id) => {
      if (!el || !MQ) return;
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
        if (!I.L) return;
        fil();
        lumiere();
        viser(true);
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
        : w[0] === 'rue'
          ? '<path d="M3 20h18M5 20v-9h5v9M14 20V6h5v14"/>'
          : '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12L4 7.500M12 12v9"/>',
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
  // tout à sa place, sans glisser : au premier regard
  function poses() {
    plan().ilots.forEach((o) => {
      if (o.p) E.g[o.f] = I.S >= o.v ? 1 : 0;
    });
    E.drap = dettes(I.x).part;
    E.trou = Math.max(0, -I.S);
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
    $('l-fil').setAttribute('aria-valuemax', NM());
    if (premiere) {
      premiere = false;
      I.x = NM();
      I.S = valeur(I.x);
      fil();
      lire();
      lumiere();
      viser(true);
      poses();
      if (!NEO.reduit && !window.SANSFILM && !NEO.filmVu('futur')) {
        I.x = 0;
        I.S = valeur(0);
        viser(true);
        jouer(true);
      } else jouer(false);
    } else {
      fil();
      lire();
      E.cleL = '';
      lumiere();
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
  /* ---------- les fiches ---------- */
  function ficheLire() {
    const L = [
      [
        'Un immeuble, 1 000 €',
        "Dix étages, 100 € chacun. Le dernier monte étage par étage, avec ton solde de ce jour-là. Au-delà de 200 000 €, il n'y a plus de place."
      ],
      ['Un monument par palier', 'Une grue marque le terrain du prochain. Il sort de terre le mois où ton compte passe le palier.'],
      ['Le drapeau', 'Il monte avec la part de tes dettes déjà rendue. En haut du mât : tu ne dois plus rien.'],
      ['Sous zéro', "La ville disparaît. Il reste un trou, un sous-sol par centaine d'euros qui manque."],
      ['La lumière', "C'est celle de l'heure qu'il est chez toi, avec la vraie lune et la vraie météo. L'horloge de la tour est à l'heure."]
    ];
    NEO.feuille({
      titre: 'Lire ta ville',
      html:
        '<div class="n-liste">' +
        L.map((x) => NEO.ligne(x[0], '', {sous: x[1]})).join('') +
        '</div><h3>Les gestes</h3><div class="n-liste">' +
        NEO.ligne('Glisser de côté', 'tourner autour') +
        NEO.ligne('Pincer', 'approcher') +
        NEO.ligne('Toucher un immeuble', 'sa date') +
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
        titre: "Ta ville aujourd'hui",
        html:
          '<p>' +
          (NEO.M.vieux
            ? 'Le ' + b.fj(NEO.M.vuLe) + (NEO.M.solde < 0 ? ', tu étais à ' : ', tu avais ')
            : NEO.M.solde < 0
              ? 'Tu es à '
              : 'Tu as ') +
          P(NEO.M.solde) +
          ' ' +
          b.surCompte(NEO.M) +
          '. ' +
          (NEO.M.solde >= 0 ? bilan(NEO.M.solde) : '') +
          '</p>'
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
        NEO.ligne("Ce que tu as aujourd'hui", P(c.solde)) +
        NEO.ligne('Le reste ' + b.deMois(NEO.M.cur), P(c.mois, {signe: 1})) +
        NEO.ligne('Tes salaires', P(c.s, {signe: 1}), {sous: b.plural(c.n, 'mois', 'mois')}) +
        NEO.ligne('Charges, loyer et dettes', P(-c.o)) +
        NEO.ligne('Vie courante', P(-c.v)) +
        NEO.ligne('<b>Ta ville</b>', '<b>' + P(c.tot) + '</b>') +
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
        '</p><h3>Bâti pour de bon</h3><div class="n-liste">' +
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
            '"><span>Voir la ville ce jour-là</span></button></div>'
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
        const i = premier(FU.calcul(futur()).V, I.sel.n * 1000);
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
      '<div class="n-carte l-carte"><header><h2>Les paliers de ta ville</h2><p class="n-note">La date où chacun est bâti pour de bon.</p></header><div class="w-duree l-pls" role="group" aria-label="Ce que tu ajoutes chaque mois">' +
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
    'ta ville',
    function* () {
      const A = window.ASTRES;
      plan();
      yield;
      yield* MA.preparer(V2.couleurs(A ? A.soleil(Date.now(), GWADA[0], GWADA[1]).el : 45, null));
      listePaliers();
    },
    1
  ]);
  NEO.ville34 = {
    etat: I,
    scene: E,
    plan,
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
    lumiere,
    maquette: () => MQ,
    image: () => {
      // l'image de cette date, tout de suite et sans glisser
      const x = I.x;
      if (I.joue) jouer(false);
      I.x = x;
      I.S = valeur(x);
      lire();
      lumiere();
      viser(true);
      poses();
      net = 1;
      peindre();
    },
    // la ville d'un solde donné, pour la mesurer dans les essais
    essai: (S) => {
      if (I.joue) jouer(false);
      I.S = S;
      viser(true);
      poses();
      net = 1;
      peindre();
    }
  };
})();
