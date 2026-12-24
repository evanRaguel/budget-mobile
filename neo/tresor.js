'use strict';
/* La carte au trésor : chaque piste d'argent est une île. Sa hauteur est ce qu'elle rapporte en un an, sa distance au port le temps qu'elle demande,
   sa brume le doute. Rien n'est décoratif : les courbes de niveau valent 50 € chacune, les îles coulent quand leur date limite passe,
   et l'or posé près du port est l'argent vraiment arrivé sur le compte. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    PT = () => window.PISTES,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.PISTES) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    NB = '\u00a0',
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, k) => a + (b - a) * k,
    RAD = Math.PI / 180,
    GWADA = [16.25, -61.55];
  const lisse = (a, b, x) => {
      const t = bor((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    },
    hasard = (g) => window.RELIEF.alea(g);
  const EU = 95,
    PAS = 50 / EU,
    JMAX = 180; // une unité de hauteur = 95 € ; une courbe de niveau = 50 €
  // les mers, de gauche à droite
  const MERS = {
      rh: ['Archipel de', 'ton employeur'],
      abonnement: ['Passe des', 'abonnements'],
      banque: ['Mer des', 'banques'],
      telephone: ['Baie du', 'téléphone'],
      voiture: ['Golfe de', 'la voiture'],
      logement: ['Détroit du', 'logement'],
      aides: ['Mer des', 'aides']
    },
    ORDRE = Object.keys(MERS);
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
    const q = c * 4,
      d = c * 10;
    if (Math.abs(c - 0.5) < 0.01) return '1 chance sur 2';
    if (Math.abs(c - 0.2) < 0.01) return '1 chance sur 5';
    return Math.abs(d - Math.round(d)) > 0.05 && Math.abs(q - Math.round(q)) < 0.01
      ? Math.round(q) + ' chance' + (q > 1.5 ? 's' : '') + ' sur 4'
      : Math.round(d) + ' chance' + (d > 1.5 ? 's' : '') + ' sur 10';
  };

  /* ---------- l'état ---------- */
  const I = {
    sel: null,
    survol: null,
    filtre: 'toutes',
    att: 0,
    attv: 0,
    az: 0,
    el: 0,
    zoom: 1,
    q: 1,
    L: 0,
    H: 0,
    visible: null,
    touche: 0,
    joue: false,
    film: null,
    cle: ''
  };
  const E = {
    T: 20,
    iles: new Float32Array(32 * 4),
    rou: [0, 2.6, 0, 1],
    croix: [0, 0, 1, 0],
    pas: PAS,
    encre: 0,
    port: [0, 0],
    cam: {az: 0, el: 0.9, dist: 120, cx: 0, cy: 0, cz: 0, fov: 34 * RAD},
    tx: 0,
    ty: 0,
    L: 1,
    H: 1,
    d: 1,
    dir: [0, 1, 0],
    lum: [1, 1, 1],
    amb: [0.5, 0.5, 0.5],
    lampe: [-26, 15, -30],
    lampeC: [0, 0, 0],
    fen: [0, 0, 0, 0],
    jour: 1,
    feu: 0,
    sombre: 62,
    ombres: true,
    cleOmbre: '',
    objets: [],
    verres: [],
    brume: null,
    route: null,
    poudre: null,
    poudreC: [0, 0, 0, 0],
    eclat: 1
  };
  let el = null,
    cv = null,
    SC = null,
    FE = null,
    DE = null,
    D = null,
    boucle = 0,
    dernier = 0,
    lents = 0,
    NOMS = {},
    plat = null,
    premiere = true,
    bateau = {x: 0, z: 0, a: 0, L: null, k: 1, vers: null},
    aig = 0;
  const portrait = () => I.L < I.H * 0.95,
    M = () => NEO.M,
    dansJ = (j) => B().addDays(M().today, j);

  /* ---------- la feuille : où poser chaque île ---------- */
  // la distance au port suit la racine du temps : 5 minutes tout près, une heure à l'autre bout
  function geometrie(p) {
    const g = p ? {W: 62, H: 94, port: [0, 32], r0: 7, r1: 65, bx: 5} : {W: 110, H: 74, port: [0, 25.5], r0: 7, r1: 50, bx: 6};
    g.p = p;
    g.ray = (m) => g.r0 + (g.r1 - g.r0) * Math.sqrt(Math.min(m, 75) / 60);
    const phi = (r) => (p ? mix(80, 40, bor((r - 20) / 44, 0, 1)) : mix(84, 58, bor((r - 16) / 34, 0, 1))) * RAD,
      X = (r) => (p ? Math.min(g.W / 2 - g.bx, 9 + r * 1.2) : Math.min(g.W / 2 - g.bx, 12 + r * 2.4));
    g.lieu = (u, m) => {
      const r = g.ray(m),
        f = phi(r);
      return [g.port[0] + (X(r) * Math.sin(u * f)) / Math.sin(f), g.port[1] - r * Math.cos(u * f)];
    };
    return g;
  }
  function disposer(L, g) {
    const n = {};
    L.forEach((p) => {
      n[p.groupe] = (n[p.groupe] || 0) + 1;
    });
    const G = ORDRE.filter((k) => n[k]),
      poids = (k) => Math.pow(n[k], 0.75) + 0.35,
      tot = B().sum(G, poids),
      S = {};
    let a = -1;
    G.forEach((k) => {
      const b = a + (2 * poids(k)) / tot;
      S[k] = [a, b];
      a = b;
    });
    const Q = L.map((p) => {
      const h = Math.max(p.gain, 0) / EU;
      let gr = 0;
      for (const c of p.id) gr = (gr * 31 + c.charCodeAt(0)) % 997;
      return {
        id: p.id,
        p,
        h0: h,
        r: 1.95 + 1.36 * Math.sqrt(h),
        m: p.effort,
        graine: 1 + (gr % 97) + gr / 1000,
        s: S[p.groupe],
        h: 0,
        hv: 0,
        vis: 0,
        br: 0,
        pale: 0,
        or: 0,
        ne: 0
      };
    }).sort((x, y) => y.r - x.r);
    const cout = (q, u) => {
      const c = g.lieu(u, q.m);
      let v = 0;
      Q.forEach((o) => {
        if (o === q || o.u == null) return;
        const d = Math.hypot(o.x - c[0], o.z - c[1]),
          t = o.r * 1.12 + q.r * 1.12 + 1.1;
        if (d < t) v += (t - d) * (t - d) * 6;
      });
      const hors = Math.max(0, q.s[0] - u, u - q.s[1]),
        mil = u - (q.s[0] + q.s[1]) / 2;
      v += hors * hors * 90 + mil * mil * 0.8;
      const bo = Math.abs(c[0]) + q.r * 1.1 - (g.W / 2 - g.bx + 1.5);
      if (bo > 0) v += bo * bo * 14;
      return [v, c];
    };
    for (let t = 0; t < 5; t++)
      Q.forEach((q) => {
        let bv = 1e9,
          bu = 0,
          bc = null;
        for (let u = -1; u <= 1.0001; u += 0.02) {
          const c = cout(q, u);
          if (c[0] < bv) {
            bv = c[0];
            bu = u;
            bc = c[1];
          }
        }
        q.u = bu;
        q.x = bc[0];
        q.z = bc[1];
      });
    Q.forEach((q) => {
      const s = hasard(Math.floor(q.graine * 10));
      q.cote = Math.atan2(g.port[0] - q.x, g.port[1] - q.z) + (s() - 0.5) * 1.1;
      q.dist = Math.hypot(q.x - g.port[0], q.z - g.port[1]);
    });
    return {iles: Q, S, G};
  }

  /* ---------- ce qui est dessiné à la plume ---------- */
  function encrer(g, dis) {
    const T = Math.min(2048, I.L * E.d > 700 || I.L > 700 ? 2048 : 1024),
      c = document.createElement('canvas');
    c.width = c.height = T;
    const x = c.getContext('2d'),
      W = g.W,
      H = g.H,
      ink = (a) => 'rgba(58,31,17,' + a + ')';
    x.setTransform(T / W, 0, 0, T / H, T / 2, T / 2);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    const al = hasard(77),
      F = (t, i) => (i ? 'italic ' : '') + t + 'px Cartes,Georgia,serif',
      b = B();
    const trait = (L, l, a, d) => {
      x.lineWidth = l;
      x.strokeStyle = ink(a);
      x.setLineDash(d || []);
      x.beginPath();
      L.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
      x.stroke();
      x.setLineDash([]);
    };
    // le cadre gradué
    const m1 = 1.7,
      m2 = 2.5;
    [m1, m2].forEach((m) => {
      x.lineWidth = m === m1 ? 0.16 : 0.1;
      x.strokeStyle = ink(0.75);
      x.strokeRect(-W / 2 + m, -H / 2 + m, W - 2 * m, H - 2 * m);
    });
    x.fillStyle = ink(0.62);
    for (let k = 0; k * 3 < W - 2 * m2 - 1; k += 2) {
      x.fillRect(-W / 2 + m2 + k * 3, -H / 2 + m1, 3, m2 - m1);
      x.fillRect(-W / 2 + m2 + k * 3, H / 2 - m2, 3, m2 - m1);
    }
    for (let k = 0; k * 3 < H - 2 * m2 - 1; k += 2) {
      x.fillRect(-W / 2 + m1, -H / 2 + m2 + k * 3, m2 - m1, 3);
      x.fillRect(W / 2 - m2, -H / 2 + m2 + k * 3, m2 - m1, 3);
    }
    x.save();
    x.beginPath();
    x.rect(-W / 2 + m2, -H / 2 + m2, W - 2 * m2, H - 2 * m2);
    x.clip();
    // les lignes de vent, depuis le port et deux autres roses
    [
      [g.port[0], g.port[1], 32],
      [-W * 0.42, -H * 0.24, 16],
      [W * 0.4, -H * 0.02, 16]
    ].forEach((o) => {
      for (let k = 0; k < o[2]; k++) {
        const a = (k / o[2]) * 2 * Math.PI;
        trait(
          [
            [o[0], o[1]],
            [o[0] + 170 * Math.sin(a), o[1] + 170 * Math.cos(a)]
          ],
          k % 4 ? 0.045 : 0.075,
          k % 4 ? 0.13 : 0.24
        );
      }
    });
    // les rivages du bas (chez toi) et du haut (le premier vrai salaire)
    const cote = (z0, s, f) => {
      const L = [];
      for (let i = -W / 2 - 1; i <= W / 2 + 1; i += 0.5) L.push([i, z0 + f(i)]);
      x.beginPath();
      L.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
      x.lineTo(W / 2 + 2, z0 + s * 40);
      x.lineTo(-W / 2 - 2, z0 + s * 40);
      x.closePath();
      x.fillStyle = 'rgba(214,190,130,.55)';
      x.fill();
      trait(L, 0.2, 0.9);
      [0.55, 1.15, 1.9].forEach((k, j) =>
        trait(
          L.map((p) => [p[0], p[1] - s * k + 0.12 * Math.sin(p[0] * 1.3 + j)]),
          0.055,
          0.42 - j * 0.12
        )
      );
      return L;
    };
    const fb = window.RELIEF.fbm,
      bas = cote(
        g.port[1] + 1.4,
        1,
        (i) =>
          2.2 * fb(i * 0.09 + 3, 1.7, 3) +
          0.1 * Math.pow(Math.abs(i - g.port[0]) / 9, 1.5) * (Math.abs(i) < 20 ? 1 : 0.8) -
          Math.max(0, 1.3 - Math.abs(i) * 0.35)
      ),
      haut = cote(-H / 2 + (g.p ? 10 : 8.6), -1, (i) => 3.0 * fb(i * 0.075 + 9, 4.2, 4) + 0.6 * Math.sin(i * 0.21));
    // des montagnes et des bois sur le continent, des maisons chez toi
    const mont = (a, z, s) => {
        trait(
          [
            [a - s, z],
            [a - s * 0.15, z - s * 1.25],
            [a, z - s * 1.38],
            [a + s * 0.95, z]
          ],
          0.13,
          0.85
        );
        for (let k = 0; k < 4; k++)
          trait(
            [
              [a + s * (0.06 + k * 0.17), z - s * (1.24 - k * 0.26)],
              [a + s * (0.22 + k * 0.15), z - s * (0.62 - k * 0.18)]
            ],
            0.06,
            0.6
          );
      },
      arbre = (a, z, s) => {
        x.lineWidth = 0.09;
        x.strokeStyle = ink(0.75);
        x.beginPath();
        x.arc(a, z - s, s * 0.55, 0.4, 5.9);
        x.stroke();
        trait(
          [
            [a, z - s * 0.45],
            [a, z]
          ],
          0.09,
          0.75
        );
      },
      maison = (a, z, s) => {
        trait(
          [
            [a - s, z],
            [a - s, z - s],
            [a, z - s * 1.7],
            [a + s, z - s],
            [a + s, z],
            [a - s, z]
          ],
          0.1,
          0.8
        );
        trait(
          [
            [a - s * 0.2, z],
            [a - s * 0.2, z - s * 0.55],
            [a + s * 0.2, z - s * 0.55],
            [a + s * 0.2, z]
          ],
          0.07,
          0.7
        );
      };
    const yH = (i) => haut[bor(Math.round((i + W / 2 + 1) / 0.5), 0, haut.length - 1)][1],
      yB = (i) => bas[bor(Math.round((i + W / 2 + 1) / 0.5), 0, bas.length - 1)][1];
    for (let i = -W / 2 + 5; i < W / 2 - 4; i += 3.1 + al() * 2.2) {
      if (Math.abs(i) < (g.p ? 15 : 20)) {
        if (al() < 0.4) arbre(i, yH(i) - 1.1, 0.55 + al() * 0.25);
        continue;
      }
      if (al() < 0.72) mont(i, yH(i) - 1.2 - al() * 0.8, 1.1 + al() * 0.9);
      else arbre(i, yH(i) - 1.2, 0.6 + al() * 0.4);
    }
    for (let i = -W / 2 + 6; i < W / 2 - 5; i += 2.4 + al() * 2.6) {
      if (Math.abs(i) < 6.5) continue;
      const z = yB(i) + 2.6 + al() * 1.2;
      if (al() < 0.42) maison(i, z, 0.55 + al() * 0.2);
      else arbre(i, z, 0.6 + al() * 0.35);
    }
    // les anneaux de temps
    x.fillStyle = ink(0.88);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    [5, 15, 30, 60].forEach((mi) => {
      const L = [];
      for (let u = -1.12; u <= 1.121; u += 0.02) L.push(g.lieu(u, mi));
      trait(L, 0.1, 0.55, [0.8, 0.6]);
      [-1, 1].forEach((s) => {
        const u = s * (g.p ? 1.0 : 1.02),
          a = g.lieu(u, mi),
          t = mi < 60 ? mi + ' min' : '1 h';
        x.save();
        x.translate(bor(a[0], -W / 2 + 5.2, W / 2 - 5.2), a[1]);
        x.font = F(g.p ? 2.1 : 2.3, 1);
        const l = x.measureText(t).width;
        x.globalCompositeOperation = 'destination-out';
        x.beginPath();
        x.ellipse(0, 0, l / 2 + 0.7, 1.35, 0, 0, 7);
        x.fill();
        x.globalCompositeOperation = 'source-over';
        x.fillText(t, 0, 0);
        x.restore();
      });
    });
    // une place libre pour chaque nom de mer
    const pris = dis.iles.map((q) => [q.x - q.r * 1.2 - 0.6, q.z - q.r * 1.15 - 0.6, q.r * 2.4 + 1.2, q.r * 2.3 + 1.4]);
    // sur grand écran, le nom de chaque île s'écrit sous elle, plus large que les petites
    if (!g.p) dis.iles.forEach((q) => pris.push([q.x - q.p.nom.length * 0.31, q.z + q.r, q.p.nom.length * 0.62, 2.1]));
    const libre = (cx, cz, l, h) => {
        let v = 0;
        pris.forEach((r) => {
          const ox = Math.min(cx + l / 2, r[0] + r[2]) - Math.max(cx - l / 2, r[0]),
            oz = Math.min(cz + h / 2, r[1] + r[3]) - Math.max(cz - h / 2, r[1]);
          if (ox > 0 && oz > 0) v += ox * oz;
        });
        return v;
      },
      zmin = -H / 2 + (g.p ? 15.5 : 13),
      zmax = g.port[1] - 5;
    const placer = (cx, cz, l, h, kx) => {
        let bv = 1e9,
          bp = null;
        for (let z = zmin + h / 2; z <= zmax - h / 2; z += 0.7)
          for (let a = -W / 2 + 4 + l / 2; a <= W / 2 - 4 - l / 2; a += 0.7) {
            const v = libre(a, z, l, h) * 5 + Math.abs(a - cx) * (kx || 0.5) + Math.abs(z - cz) * (kx ? 0.05 : 0.5);
            if (v < bv) {
              bv = v;
              bp = [a, z, libre(a, z, l, h), Math.hypot((a - cx) * (kx || 0.5) * 2, z - cz)];
            }
          }
        return bp;
      },
      garder = (b, l, h) => pris.push([b[0] - l / 2, b[1] - h / 2, l, h]);
    const ts = g.p ? 2.35 : 3.1;
    dis.G.forEach((k) => {
      x.font = F(ts, 1);
      const L = MERS[k],
        Q = dis.iles.filter((q) => q.p.groupe === k),
        cx = B().sum(Q, (q) => q.x) / Q.length,
        cz = B().sum(Q, (q) => q.z) / Q.length,
        l = Math.max(...L.map((t) => x.measureText(t).width)) + 0.8,
        p = placer(cx, cz, l, ts * 2.1);
      if (!p || p[2] > 1.2 || p[3] > 17) return;
      garder(p, l, ts * 2.1);
      D.mers.push([p[0], p[1], l, ts * 2.1]);
      x.fillStyle = 'rgba(32,62,74,.92)';
      L.forEach((t, i) => x.fillText(t, p[0], p[1] + (i - 0.5) * ts * 0.96));
    });
    // le serpent de mer garde l'eau la plus vide
    const sp = placer(g.p ? -14 : 30, g.p ? -8 : -6, 12, 5.4, 0.05);
    if (sp && sp[2] < 1.5) {
      garder(sp, 12, 5.4);
      x.save();
      x.translate(sp[0], sp[1]);
      if (sp[0] < 0) x.scale(-1, 1);
      const corps = (f, l) => {
          [
            [l, ink(0.92)],
            [l - 0.24, 'rgba(236,214,160,1)'],
            [l - 0.24, 'rgba(70,120,104,.55)']
          ].forEach((o) => {
            x.lineWidth = o[0];
            x.strokeStyle = o[1];
            x.beginPath();
            f();
            x.stroke();
          });
        },
        eau = (a, l) => {
          for (let k = 0; k < 3; k++)
            trait(
              [
                [a - l + k * 0.3, 1.62 + k * 0.32],
                [a - l * 0.4, 1.46 + k * 0.32],
                [a + l * 0.3, 1.66 + k * 0.32],
                [a + l - k * 0.3, 1.52 + k * 0.32]
              ],
              0.09,
              0.7 - k * 0.18
            );
        };
      x.save();
      x.beginPath();
      x.rect(-9, -9, 18, 10.5);
      x.clip();
      [
        [3.4, 1.05, 1.9, 0.72],
        [0.35, 1.35, 2.7, 0.95]
      ].forEach((b) => {
        corps(() => x.ellipse(b[0], 1.6, b[1], b[2], 0, Math.PI, 0), b[3]);
        for (let k = 1; k < 8; k++) {
          const f = Math.PI + (k / 8) * Math.PI,
            c = Math.cos(f),
            v = Math.sin(f);
          trait(
            [
              [b[0] + (b[1] + b[3] * 0.42) * c, 1.6 + (b[2] + b[3] * 0.42) * v],
              [b[0] + (b[1] + b[3] * 0.95) * c, 1.6 + (b[2] + b[3] * 0.95) * v]
            ],
            0.16,
            0.85
          );
        }
      });
      corps(() => {
        x.moveTo(-3.0, 2.2);
        x.bezierCurveTo(-3.6, -0.2, -2.2, -1.2, -3.0, -2.5);
      }, 1.05);
      corps(() => {
        x.moveTo(5.6, 2.2);
        x.quadraticCurveTo(5.7, 0.2, 6.3, -0.4);
      }, 0.45);
      x.restore();
      x.fillStyle = 'rgba(150,170,130,1)';
      x.strokeStyle = ink(0.92);
      x.lineWidth = 0.13;
      x.beginPath();
      x.moveTo(-2.3, -2.5);
      x.bezierCurveTo(-2.4, -3.5, -3.6, -3.7, -4.2, -3.2);
      x.lineTo(-5.7, -2.7);
      x.quadraticCurveTo(-6.0, -2.2, -5.5, -2.1);
      x.lineTo(-4.3, -2.2);
      x.lineTo(-5.2, -1.7);
      x.quadraticCurveTo(-4.0, -1.5, -3.4, -1.9);
      x.closePath();
      x.fill();
      x.stroke();
      x.beginPath();
      x.moveTo(6.3, -0.4);
      x.lineTo(7.1, -1.3);
      x.lineTo(6.6, 0.0);
      x.lineTo(5.6, -0.5);
      x.closePath();
      x.fill();
      x.stroke();
      x.fillStyle = ink(0.95);
      x.beginPath();
      x.arc(-3.9, -2.85, 0.16, 0, 7);
      x.fill();
      trait(
        [
          [-2.5, -3.2],
          [-1.6, -4.1],
          [-2.2, -2.7],
          [-1.2, -3.0],
          [-2.1, -2.1]
        ],
        0.12,
        0.9
      );
      trait(
        [
          [-5.6, -2.15],
          [-6.4, -1.8],
          [-6.9, -2.0]
        ],
        0.09,
        0.85
      );
      trait(
        [
          [-6.4, -1.8],
          [-6.8, -1.5]
        ],
        0.09,
        0.85
      );
      eau(-3.0, 1.1);
      eau(0.35, 2.0);
      eau(3.6, 1.6);
      eau(5.7, 0.9);
      x.restore();
    }
    // le port, la date et le continent
    const [px, pz] = g.port;
    x.fillStyle = ink(0.92);
    trait(
      [
        [px, pz + 1.2],
        [px, pz - 2.0]
      ],
      0.34,
      0.75
    );
    trait(
      [
        [px - 0.9, pz - 0.4],
        [px + 0.9, pz - 0.4]
      ],
      0.16,
      0.7
    );
    trait(
      [
        [px - 0.9, pz - 1.4],
        [px + 0.9, pz - 1.4]
      ],
      0.16,
      0.7
    );
    x.save();
    x.translate(px, pz + 3.6);
    x.lineWidth = 0.17;
    x.strokeStyle = ink(0.9);
    x.beginPath();
    x.arc(0, -1.55, 0.35, 0, 7);
    x.moveTo(0, -1.2);
    x.lineTo(0, 1.1);
    x.moveTo(-0.7, -0.6);
    x.lineTo(0.7, -0.6);
    x.moveTo(-1.25, 0.15);
    x.quadraticCurveTo(-1.05, 1.1, 0, 1.15);
    x.quadraticCurveTo(1.05, 1.1, 1.25, 0.15);
    x.stroke();
    x.restore();
    x.font = F(2.2, 1);
    x.fillText('Ton port', px, pz + 6.1);
    x.font = F(1.7, 1);
    x.fillText(b.fj(M().today) + ' ' + M().today.slice(0, 4), px, pz + 7.8);
    x.font = F(g.p ? 2.15 : 2.6, 1);
    const h1 = 'Le continent du premier vrai salaire',
      h2 = B().fml(M().traj.hireM);
    x.fillText(h1, 0, -H / 2 + (g.p ? 5.0 : 4.4));
    x.font = F(g.p ? 1.8 : 2.1, 1);
    x.fillText(h2, 0, -H / 2 + (g.p ? 7.3 : 6.9));
    x.restore();
    // un cercle de café et trois gouttes d'encre
    const tache = (a, z, r) => {
      for (let k = 0; k < 3; k++) {
        x.lineWidth = 0.16 + al() * 0.35;
        x.strokeStyle = 'rgba(120,70,26,' + (0.12 + 0.07 * k) + ')';
        x.beginPath();
        x.ellipse(a + al() * 0.12, z + al() * 0.12, r + k * 0.1, r - k * 0.06, 0.3, 0.3 + k * 0.5, 5.6 + k * 0.25);
        x.stroke();
      }
    };
    tache(g.p ? 17 : 44, g.p ? -14 : 9, 4.1);
    for (let k = 0; k < 7; k++) {
      x.fillStyle = ink(0.55);
      x.beginPath();
      x.arc(W * 0.27 + al() * 3, H * 0.05 + al() * 3, 0.06 + al() * 0.16, 0, 7);
      x.fill();
    }
    return c;
  }

  /* ---------- la lumière : le vrai soleil par la fenêtre, une lanterne la nuit ---------- */
  function lumiere() {
    const A = window.ASTRES,
      t = Date.now(),
      hs = A ? A.soleil(t, GWADA[0], GWADA[1]).el : 45,
      l = A ? A.lune(t, GWADA[0], GWADA[1]) : {el: 30, eclat: 1},
      mt = window.HORIZON && window.HORIZON.S && window.HORIZON.S.meteo,
      nu = mt ? bor(mt.nuages, 0, 1) : 0.3;
    const j = lisse(0, 14, hs),
      n = 1 - lisse(-5, 7, hs),
      h = bor(hs, 24, 56) * RAD,
      a = -48 * RAD,
      S = window.MER ? window.MER.teintes(hs)[2] : [1, 0.95, 0.85];
    E.jour = hs > 2.5 ? 1 : 0;
    E.dir = window.SCENE ? window.SCENE.nrm([Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)]) : [-0.5, 0.6, -0.5];
    const f = j * (1 - 0.55 * nu * nu);
    E.lum = [0, 1, 2].map((i) => mix(S[i], 1, 0.25) * 1.42 * f);
    const jourAmb = mix(0.16, 0.5, lisse(-6, 10, hs));
    E.amb = [0, 1, 2].map((i) =>
      mix([0.088, 0.098, 0.15][i] * (0.9 + 0.7 * (l.el > 0 ? l.eclat : 0)), jourAmb * [0.96, 1.0, 1.06][i], 1 - n)
    );
    E.nuit = n;
    E.lampeC0 = [3.0, 1.72, 0.76].map((c) => c * n);
    E.fen[0] = E.dir[0] / Math.min(-0.08, E.dir[2]);
    E.fen[1] = E.fen0[0];
    E.fen[2] = E.fen0[1];
    E.fen[3] = 0;
    E.eclat = mix(1, 0.62, n);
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
    // ce que chaque île doit devenir
    const d = dansJ(Math.round(I.att));
    D.iles.forEach((q) => {
      const p = PT().trouver(M(), q.id) || q.p;
      q.p = p;
      const g = p.statut === 'coulee' ? 0 : Math.max(0, PT().gain(M(), p, d));
      q.hc = g / EU;
      q.coule = p.statut === 'coulee' || (p.gain > 0 && g <= 0);
      q.palec = q.coule ? 1 : !gardee(p) ? 0.92 : p.plusTard && p.statut === 'plustard' ? 0.42 : 0;
      q.orc = p.vu ? 1 : p.dit ? 0.6 : 0;
      q.inc = p.inconnu ? 1 : 0;
      q.brc = q.coule || p.vu ? 0 : I.sel === q.id ? 0.22 : gardee(p) ? 1 : 0.25;
    });
  }

  /* ---------- la caméra ---------- */
  function zone() {
    // la place laissée par les textes
    const t = $('tr-tete'),
      p = $('tr-pied'),
      lu = $('tr-lu');
    if (portrait())
      return [
        6,
        t.offsetTop + t.offsetHeight + 8,
        I.L - 12,
        (lu && !lu.hidden ? lu.offsetTop : p.offsetTop) - t.offsetTop - t.offsetHeight - 14
      ];
    const x0 = Math.min(t.offsetLeft + 300, I.L * 0.34);
    const f = $('n-feuille'),
      pan = f && !f.hidden && f.classList.contains('on') && f.querySelector('.n-pan'),
      dr = pan && I.sel ? Math.min(pan.offsetWidth + 18, I.L - x0 - 260) : 0;
    const y0 = NEO.couche() ? 58 : 92;
    return [x0, y0, I.L - x0 - 24 - dr, p.offsetTop - y0 - 4];
  }
  function cadrer(Pts, R, az, el, mini) {
    // l'œil d'où tous ces points tombent juste dans ce rectangle
    const f = E.cam.fov,
      ty = Math.tan(f / 2),
      a = I.L / I.H,
      ce = Math.cos(el),
      se = Math.sin(el),
      ca = Math.cos(az),
      sa = Math.sin(az);
    let cx = 0,
      cz = 0,
      d = 130;
    Pts.forEach((p) => {
      cx += p[0] / Pts.length;
      cz += p[2] / Pts.length;
    });
    for (let t = 0; t < 26; t++) {
      const o = [cx + d * ce * sa, d * se, cz + d * ce * ca];
      let x0 = 1e9,
        x1 = -1e9,
        y0 = 1e9,
        y1 = -1e9;
      Pts.forEach((p) => {
        const X = p[0] - o[0],
          Y = p[1] - o[1],
          Z = p[2] - o[2],
          w = -(X * ce * sa + Y * se + Z * ce * ca),
          u = X * ca - Z * sa,
          v = -X * se * sa + Y * ce - Z * se * ca,
          sx = (0.5 + (0.5 * u) / (w * ty * a)) * I.L,
          sy = (0.5 - (0.5 * v) / (w * ty)) * I.H;
        x0 = Math.min(x0, sx);
        x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy);
        y1 = Math.max(y1, sy);
      });
      const k = Math.max((x1 - x0) / R[2], (y1 - y0) / R[3]),
        px = (2 * ty * d) / I.H,
        mx = ((x0 + x1) / 2 - R[0] - R[2] / 2) * px,
        my = ((y0 + y1) / 2 - R[1] - R[3] / 2) * px;
      d = Math.max(mini || 0, d * (0.35 + 0.65 * k));
      cx += mx * ca + (my / se) * sa;
      cz += -mx * sa + (my / se) * ca;
    }
    return {cx, cz, dist: d, az, el};
  }
  const cible = {cx: 0, cz: 0, dist: 130, az: 0, el: 0.9, cy: 0};
  function viser(net) {
    if (!D || !I.L) return;
    const g = D.g,
      p = portrait(),
      s = I.sel && D.iles.find((q) => q.id === I.sel),
      R = zone(),
      el = bor((p ? 55 : 53) * RAD + I.el, 24 * RAD, 86 * RAD);
    let Pts;
    if (s) {
      const r = s.r * 1.5 + (p ? 4.5 : 7);
      Pts = [
        [s.x - r, 0, s.z],
        [s.x + r, 0, s.z],
        [s.x, 0, s.z + r * 0.8],
        [s.x, s.h0 + 2.2, s.z],
        [s.x, 0, s.z - r * 0.8]
      ];
    } else {
      const zb = g.port[1] + (p ? 4.5 : 5),
        zt = -g.H / 2 + (p ? (I.L > 700 ? 1 : 7) : 5), // sur une tablette, le titre reste au-dessus de la feuille
        l = g.W / 2 - 1.5;
      Pts = [
        [-l, 0, zb],
        [l, 0, zb],
        [-l, 0, zt],
        [l, 0, zt]
      ];
    }
    const c = cadrer(Pts, R, I.az, el, s ? 46 : 30);
    if (I.zoom !== 1) {
      c.dist /= I.zoom;
    }
    Object.assign(cible, c);
    if (net) Object.assign(E.cam, {cx: c.cx, cz: c.cz, dist: c.dist, az: c.az, el: c.el, cy: 0});
  }

  /* ---------- le bateau et sa route en pointillé ---------- */
  function chemin(a, k) {
    // une corde qui se détend en contournant les îles
    const g = D.g,
      q = D.iles[k],
      dx = a[0] - q.x,
      dz = a[1] - q.z,
      l0 = Math.hypot(dx, dz) || 1;
    let r = q.r * 0.7;
    for (; r < q.r * 2 + 3; r += 0.2) {
      const v = FE.lire(q.x + (dx / l0) * r, q.z + (dz / l0) * r);
      if (!v || v.d < -2.9) break;
    }
    const b = [q.x + (dx / l0) * r, q.z + (dz / l0) * r],
      N = 30,
      L = [];
    for (let i = 0; i <= N; i++) L.push([mix(a[0], b[0], i / N), mix(a[1], b[1], i / N)]);
    for (let t = 0; t < 110; t++)
      for (let i = 1; i < N; i++) {
        const c = L[i];
        c[0] += ((L[i - 1][0] + L[i + 1][0]) / 2 - c[0]) * 0.6;
        c[1] += ((L[i - 1][1] + L[i + 1][1]) / 2 - c[1]) * 0.6;
        D.iles.forEach((o) => {
          const ux = c[0] - o.x,
            uz = c[1] - o.z,
            d = Math.hypot(ux, uz) || 0.01,
            m = o.r * 1.32 + 1.5;
          if (d < m) {
            c[0] += (ux / d) * (m - d) * 0.55;
            c[1] += (uz / d) * (m - d) * 0.55;
          }
        });
        c[0] = bor(c[0], -g.W / 2 + 4, g.W / 2 - 4);
        c[1] = bor(c[1], -g.H / 2 + 12, g.port[1] - 1);
      }
    let s = 0;
    L.forEach((p, i) => {
      if (i) s += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]);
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
    return [mix(a[0], b[0], t), mix(a[1], b[1], t), Math.atan2(-(b[1] - a[1]), b[0] - a[0])];
  }
  function voguer(id) {
    const k = D.iles.findIndex((q) => q.id === id);
    if (k < 0 || bateau.vers === id) return;
    bateau.vers = id;
    const quai = [D.g.port[0], D.g.port[1] - 2.6],
      loin = bateau.L ? [bateau.x, bateau.z] : quai;
    bateau.L = chemin(loin, k);
    bateau.s = 0;
    bateau.k = NEO.reduit ? 1 : 0;
  }
  function route() {
    // les tirets rouges déjà parcourus
    const L = bateau.L;
    if (!L) {
      E.route = null;
      return;
    }
    const s1 = bateau.k * L.long,
      R = [],
      y = 0.045,
      e = 0.15;
    for (let s = 0.4; s < s1 - 0.5; s += 1.5) {
      const a = surChemin(L, s),
        b = surChemin(L, Math.min(s1 - 0.4, s + 0.92)),
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = Math.hypot(dx, dz) || 1,
        nx = (-dz / l) * e,
        nz = (dx / l) * e,
        q = [
          [a[0] - nx, a[1] - nz, -1],
          [a[0] + nx, a[1] + nz, 1],
          [b[0] + nx, b[1] + nz, 1],
          [b[0] - nx, b[1] - nz, -1]
        ];
      [0, 1, 2, 0, 2, 3].forEach((i) => R.push(q[i][0], y, q[i][1], q[i][2], 0.95));
    }
    E.route = new Float32Array(R);
  }

  /* ---------- ce qui bouge ---------- */
  const TB = {boussole: [0, 0], pieces: [0, 0], lanterne: [0, 0], encrier: [0, 0]};
  function peupler(dt) {
    const g = D.g,
      t = E.T,
      L = E.objets,
      V = E.verres,
      n = E.nuit;
    L.length = 0;
    V.length = 0;
    const seuil = E.encre;
    let bouge = '';
    D.iles.forEach((q, k) => {
      const o = k * 4;
      E.iles[o] = q.h;
      E.iles[o + 1] = q.or;
      E.iles[o + 2] = q.pale;
      E.iles[o + 3] = q.inc;
      bouge += ((q.h * 40) | 0) + '.';
      const vu = lisse(0, 1, (seuil - q.dist) / 9) * (1 - 0.85 * lisse(0.5, 1, q.pale));
      if (vu > 0.02 && DE.poses[k]) {
        const s = DE.poses[k],
          e = (q.p.groupe === 'logement' || q.p.groupe === 'aides' ? 0.062 : 0.08) * (0.85 + 0.05 * q.r) * vu;
        L.push({m: q.p.groupe, x: s[0], y: s[2] * q.h - 0.02, z: s[1], e, a: s[3]});
      }
      const f = /encours|attente|faite/.test(q.p.statut) ? [0.2, 0.86, 0.76] : q.p.statut === 'touchee' ? [1, 0.76, 0.26] : null;
      if (f && vu > 0.5) L.push({m: 'fanion', x: DE.som[k][0], y: q.h - 0.05, z: DE.som[k][1], e: 0.135, a: -0.5, teinte: f});
    });
    // le bateau
    if (bateau.L) {
      if (bateau.k < 1 && E.encre > 60) {
        bateau.s = Math.min(1, (bateau.s || 0) + dt / (1.2 + bateau.L.long / 34));
        bateau.k = bateau.s * bateau.s * (3 - 2 * bateau.s);
        I.touche = Math.max(I.touche, performance.now() - 5000);
      }
      const p = surChemin(bateau.L, bateau.k * bateau.L.long);
      bateau.x = p[0];
      bateau.z = p[1];
      let d = p[2] - bateau.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      bateau.a += d * (NEO.reduit || bateau.k === 0 ? 1 : 1 - Math.exp(-dt * 5));
      if (E.encre > 30)
        L.push({
          m: 'navire',
          x: bateau.x,
          y: 0.06,
          z: bateau.z,
          e: g.p ? 0.092 : 0.108,
          a: bateau.a,
          p: 0.03 * Math.sin(t * 1.3),
          r: 0.05 * Math.sin(t * 0.9 + 1)
        });
      bouge += bateau.x.toFixed(1) + bateau.z.toFixed(1);
      route();
    }
    // la boussole montre la meilleure île
    const mi = PT().meilleure(M()),
      c = TB.boussole,
      qi = I.sel ? D.iles.find((q) => q.id === I.sel) : mi && D.iles.find((q) => q.id === mi.id);
    if (qi) {
      const v = Math.atan2(qi.x - c[0], qi.z - c[1]);
      let d = v - aig;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      I.va = (I.va || 0) + d * dt * 26;
      I.va *= Math.exp(-dt * 2.6);
      if (NEO.reduit) {
        aig = v;
        I.va = 0;
      } else aig += I.va * dt;
    }
    L.push(
      {m: 'boussole', x: c[0], y: 0.02, z: c[1], e: g.p ? 0.98 : 1.15, a: 0},
      {m: 'aiguille', x: c[0], y: 0.02, z: c[1], e: g.p ? 0.98 : 1.15, a: aig + (NEO.reduit ? 0 : 0.02 * Math.sin(t * 2.1))}
    );
    V.push({m: 'verre', x: TB.lanterne[0], y: 0, z: TB.lanterne[1], e: 1.7});
    L.push(
      {m: 'lanterne', x: TB.lanterne[0], y: 0, z: TB.lanterne[1], e: 1.7, sansOmbre: 1},
      {m: 'encrier', x: TB.encrier[0], y: 0, z: TB.encrier[1], e: 1.25},
      {m: 'plume', x: TB.encrier[0], y: 0.1, z: TB.encrier[1], e: 1.25, a: g.p ? 0.5 : 0.9}
    );
    DE.pieces.forEach((p) => L.push({m: 'piece', x: p[0], y: p[1], z: p[2], e: 1, a: p[3], p: p[4], r: p[5]}));
    // la flamme
    const fl = NEO.reduit ? 1 : 0.9 + 0.06 * Math.sin(t * 11.3) * Math.sin(t * 7.1) + 0.05 * Math.sin(t * 3.1 + Math.sin(t * 17));
    E.feu = n * fl;
    E.lampeC = E.lampeC0.map((x) => x * fl);
    const gi = NEO.reduit || n < 0.05 || I.q < 0.75 ? 0 : 0.34;
    E.lampe = [TB.lanterne[0] + gi * Math.sin(t * 5.3), 25 + gi * 0.6 * Math.sin(t * 7.7), TB.lanterne[1] + gi * Math.cos(t * 4.4)];
    E.cleOmbre =
      bouge +
      E.dir.map((x) => x.toFixed(3)) +
      (E.jour ? '' : E.lampe.map((x) => x.toFixed(1))) +
      E.rou[0].toFixed(1) +
      aig.toFixed(2) +
      DE.pieces.length;
    brume();
    poussiere();
    E.croix = [0, 0, 1, 0];
    if (mi) {
      const q = D.iles.find((z) => z.id === mi.id),
        k = D.iles.indexOf(q);
      if (q && q.pale < 0.5) E.croix = [DE.croix[k][0], DE.croix[k][1], 0.85 + 0.1 * q.r, lisse(0.55, 1, (E.encre - 60) / 40)];
    }
  }
  function brume() {
    // des nappes posées les unes sur les autres : les sommets percent, le doute reste
    const Q = [];
    D.iles.forEach((q, k) => {
      const d = 1 - q.p.cert,
        a = q.br * lisse(0, 1, (E.encre - q.dist) / 14);
      if (a < 0.02 || d < 0.05) return;
      const N = 6,
        ht = q.inc ? 1.7 : 0.75 + q.h * Math.min(0.92, d * 1.15),
        R = q.r * 1.55 + 1.3;
      for (let i = 0; i < N; i++) {
        const f = i / (N - 1);
        Q.push([
          0.2 + ht * f,
          q.x + 0.5 * Math.sin(E.T * 0.12 + i + k),
          q.z + 0.4 * Math.cos(E.T * 0.1 + i * 2 + k),
          R * (1 - 0.16 * f),
          a * Math.pow(d, 0.9) * 0.56 * (1 - 0.45 * f),
          q.graine * 0.37 + i * 0.193
        ]);
      }
    });
    Q.sort((a, b) => a[0] - b[0]);
    const A = new Float32Array(Q.length * 42);
    let o = 0;
    Q.forEach((q) => {
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1]
      ].forEach((c) => {
        A[o++] = q[1] + c[0] * q[3];
        A[o++] = q[0];
        A[o++] = q[2] + c[1] * q[3];
        A[o++] = c[0];
        A[o++] = c[1];
        A[o++] = q[4];
        A[o++] = q[5];
      });
    });
    E.brume = A;
  }
  let GR = null;
  function poussiere() {
    // dans le rayon de soleil, ou autour de la lanterne
    if (NEO.reduit || I.q < 0.7) {
      E.poudre = null;
      return;
    }
    if (!GR) {
      const h = hasard(5);
      GR = Array.from({length: 46}, () => [h(), h(), h(), h(), h()]);
    }
    const g = D.g,
      t = E.T,
      nu = E.nuit > 0.5,
      a = new Float32Array(GR.length * 4);
    GR.forEach((p, i) => {
      const x = nu ? TB.lanterne[0] + (p[0] - 0.3) * 44 : (p[0] - 0.5) * g.W,
        z = nu ? TB.lanterne[1] + (p[2] - 0.2) * 44 : (p[2] - 0.5) * g.H;
      a[i * 4] = x + 2.4 * Math.sin(t * 0.13 * (1 + p[3]) + p[4] * 6);
      a[i * 4 + 1] = 2 + 17 * ((p[1] + t * 0.006 * (0.5 + p[4])) % 1);
      a[i * 4 + 2] = z + 2 * Math.cos(t * 0.11 + p[1] * 9);
      a[i * 4 + 3] = (0.1 + 0.16 * p[3]) * (0.65 + 0.35 * Math.sin(t * 0.9 + p[0] * 30));
    });
    E.poudre = a;
    const f = nu ? 0.3 : 0.26;
    E.poudreC = nu ? [1, 0.66, 0.32, f * E.nuit] : [E.lum[0], E.lum[1], E.lum[2] * 0.9, f];
  }
  function avancer(dt) {
    let b = false;
    const c = E.cam,
      va = (o, k, v, f, e) => {
        const d = v - o[k];
        if (Math.abs(d) > e) {
          o[k] += d * (NEO.reduit ? 1 : 1 - Math.exp(-dt * f));
          b = true;
        } else o[k] = v;
      };
    if (I.film != null) {
      // le parchemin se déroule, l'encre court, les îles sortent
      const t = (I.film += dt),
        H = D.g.H;
      E.rou[0] = H * 0.06 + H * 1.16 * (1 - Math.pow(1 - bor(t / 1.75, 0, 1), 2.4));
      E.rou[1] = 2.9 - 1.1 * bor(t / 1.7, 0, 1);
      E.encre = 118 * Math.pow(bor((t - 0.55) / 2.5, 0, 1), 1.25);
      b = true;
      if (t > 3.3) {
        I.film = null;
        E.encre = 118;
        E.rou[0] = H * 1.3;
      }
      compter(t);
    }
    cibles();
    D.iles.forEach((q) => {
      const ouvert = E.encre > q.dist + 1;
      if (NEO.reduit) {
        q.h = ouvert ? q.hc : 0;
        q.hv = 0;
      } else {
        const but = ouvert ? q.hc : 0,
          k = I.joue ? 90 : 62,
          am = I.joue ? 17 : 9.5,
          a = (but - q.h) * k - q.hv * am;
        q.hv += a * Math.min(dt, 0.033);
        q.h = Math.max(0, q.h + q.hv * Math.min(dt, 0.033));
        if (Math.abs(but - q.h) > 0.002 || Math.abs(q.hv) > 0.01) b = true;
        else {
          q.h = but;
          q.hv = 0;
        }
      }
      va(q, 'pale', q.palec, 5, 0.004);
      va(q, 'or', q.orc, 4, 0.004);
      va(q, 'br', q.brc, 3, 0.004);
    });
    if (I.joue) {
      I.att = Math.min(JMAX, I.att + (dt * JMAX) / 6.5);
      if (I.att >= JMAX) jouer(false);
      lire(true);
      b = true;
    }
    viser(false);
    const v = I.film != null ? 1.9 : 3.6;
    va(c, 'cx', cible.cx, v, 0.02);
    va(c, 'cz', cible.cz, v, 0.02);
    va(c, 'dist', cible.dist, v, 0.03);
    va(c, 'el', cible.el, v, 0.0006);
    if (I.elan) {
      I.az = bor(I.az + I.elan * dt, -0.75, 0.75);
      I.elan *= Math.exp(-dt * 3.4);
      if (Math.abs(I.elan) < 0.01) I.elan = 0;
      b = true;
    }
    c.az = cible.az + (NEO.reduit ? 0 : 0.018 * Math.sin(E.T * 0.23) + (I.px || 0) * 0.05);
    return b;
  }

  /* ---------- les noms ---------- */
  const ou = (x, y, z) =>
    SC ? SC.projeter(E, x, y, z) : plat ? [plat.x0 + x * plat.k, plat.y0 + z * plat.k - y * plat.k * 0.35, 1] : null;
  function poserNoms() {
    const z = $('tr-noms');
    if (!z) return;
    const R = zone(),
      pris = [],
      vus = {},
      b = B(),
      haut = portrait() ? R[1] - 6 : 66,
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
    z.classList.toggle('nuit', E.nuit > 0.5);
    const j = dansJ(Math.round(I.att)),
      rang = (q) =>
        q.id === I.sel ? -9e9 : q.id === I.survol ? -8e9 : (q.p.active ? 0 : 5e5) - (q.urg ? 4000 : 0) - q.p.attendu * (q.coule ? 0 : 1),
      libre = (x, y, l, h, t) =>
        x > 2 &&
        x + l < I.L - 2 &&
        y > haut &&
        y + h < bas &&
        !pris.some((r) => x < r[0] + r[2] + t && x + l + t > r[0] && y < r[1] + r[3] + t && y + h + t > r[1]),
      L = D.iles
        .filter((q) => E.encre > q.dist + 6 && (q.id === I.sel || (gardee(q.p) && !(q.coule && q.p.statut === 'coulee'))))
        .sort((x, y) => rang(x) - rang(y)),
      V = [];
    L.forEach((q) => {
      // d'abord les montants, au sommet
      const k = D.iles.indexOf(q),
        p = ou(DE.som[k][0], q.h, DE.som[k][1]);
      if (!p) return;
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
        t = q.p.vu ? P0(q.p.vu.v) + NEO.svg(NEO.IC.ok, 14) : q.coule ? 'trop tard' : q.p.inconnu ? '?' : P0(g);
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
      c.toggle('urg', !!q.urg && !q.coule);
      c.toggle('or', !!q.p.vu);
      const l = n.bl,
        h = n.bh,
        sur = q.id === I.sel || q.id === I.survol;
      let x = bor(p[0] - l / 2, 4, I.L - l - 4),
        y = p[1] - h - 8;
      if (p[0] < -8 || p[0] > I.L + 8) return;
      if (!libre(x, y, l, h, n.vb ? -3 : 0)) {
        if (!sur) return;
        y = bor(y, haut, bas - h);
      }
      pris.push([x, y, l, h]);
      vus[q.id] = 1;
      n.b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      n.b.style.setProperty('--t', bor(p[0] - x, 9, l - 9).toFixed(0) + 'px');
      V.push([q, n, x, y, l, h]);
    });
    // les quatre coins de la feuille : un nom posé à côté, sur la table, aurait l'air perdu
    const g = D.g,
      K = I.sel ? [] : [ou(-g.W / 2, 0, -g.H / 2), ou(g.W / 2, 0, -g.H / 2), ou(g.W / 2, 0, g.H / 2), ou(-g.W / 2, 0, g.H / 2)],
      bord = (a, c, Y) => a[0] + (c[0] - a[0]) * bor((Y - a[1]) / (c[1] - a[1] || 1), 0, 1),
      feuille = (X, Y, l, h) =>
        K.length !== 4 || K.some((q) => !q) || (X > bord(K[0], K[3], Y + h / 2) + 5 && X + l < bord(K[1], K[2], Y + h / 2) - 5);
    const F = D.iles
      .map((q) => {
        const c = ou(q.x, 0, q.z),
          d = ou(q.x + q.r * 0.85, 0, q.z),
          e = ou(q.x, 0, q.z + q.r * 0.85);
        return c && d && e ? [q.id, c[0] - (d[0] - c[0]), 2 * c[1] - e[1], 2 * (d[0] - c[0]), 2 * (e[1] - c[1]), e[1], c] : null;
      })
      .filter(Boolean);
    const ME = D.mers.map((m) => {
      const a = ou(m[0] - m[2] / 2, 0, m[1] - m[3] / 2),
        c = ou(m[0] + m[2] / 2, 0, m[1] + m[3] / 2);
      return a && c ? [a[0], a[1], c[0], c[1]] : [0, 0, 0, 0];
    });
    V.forEach((v) => {
      // puis les noms, là où il reste de l'eau
      const [q, n, x, y, l] = v,
        f = F.find((o) => o[0] === q.id),
        nom = (X, Y) => !ME.some((o) => X < o[2] && X + n.l > o[0] && Y < o[3] && Y + n.h > o[1]),
        mer = (X, Y) => !F.some((o) => o[0] !== q.id && X < o[1] + o[3] && X + n.l > o[1] && Y < o[2] + o[4] && Y + n.h > o[2]);
      if (!f) return;
      const C = [
          [f[6][0] - n.l / 2, f[5] + 3],
          [x + l / 2 - n.l / 2, y - n.h - 1],
          [f[1] + f[3] + 4, f[6][1] - n.h / 2],
          [f[1] - n.l - 4, f[6][1] - n.h / 2]
        ],
        sur = q.id === I.sel || q.id === I.survol;
      let c = null;
      if (
        n.c != null &&
        C[n.c] &&
        libre(C[n.c][0], C[n.c][1], n.l, n.h, -3) &&
        feuille(C[n.c][0], C[n.c][1], n.l, n.h) &&
        mer(C[n.c][0], C[n.c][1])
      )
        c = n.c;
      else
        [1, 0].some((t) =>
          C.some((o, i) => {
            if (libre(o[0], o[1], n.l, n.h, 5) && feuille(o[0], o[1], n.l, n.h) && (mer(o[0], o[1]) || sur) && (!t || nom(o[0], o[1]))) {
              c = i;
              return true;
            }
            return false;
          })
        );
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
    const o = $('tr-or'),
      q = ou(TB.pieces[0], 0, TB.pieces[1] + 2.6);
    if (o && q) {
      const v = q[0] > 0 && q[0] < I.L && q[1] < bas - 34 && !I.sel && E.encre > 40;
      o.classList.toggle('cache', !v);
      if (v)
        o.style.transform =
          'translate(' + bor(q[0] - o.offsetWidth / 2, 5, I.L - o.offsetWidth - 5).toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)';
    }
  }

  /* ---------- sans puce graphique : la même carte, vue de dessus ---------- */
  function peindrePlat() {
    const c = cv.getContext('2d');
    if (!c) return;
    const g = D.g,
      w = Math.round(I.L * E.d),
      h = Math.round(I.H * E.d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const R = zone(),
      s = I.sel && D.iles.find((q) => q.id === I.sel);
    let k = Math.min(R[2] / (g.W + 1), R[3] / (g.H + 1)) * I.zoom,
      x0 = R[0] + R[2] / 2,
      y0 = R[1] + R[3] / 2;
    if (s) {
      k *= 2.1;
      x0 -= s.x * k;
      y0 = R[1] + R[3] / 2 - s.z * k;
    }
    plat = {k, x0, y0};
    const j = mix(1, 0.62, E.nuit || 0),
      q = (v) => 'rgb(' + v.map((x) => Math.round(bor(x * j, 0, 1) * 255)).join() + ')';
    c.setTransform(E.d, 0, 0, E.d, 0, 0);
    c.fillStyle = q([0.17, 0.09, 0.05]);
    c.fillRect(0, 0, I.L, I.H);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.55)';
    c.shadowBlur = 26;
    c.shadowOffsetY = 9;
    c.fillStyle = q([0.93, 0.82, 0.6]);
    c.fillRect(x0 - (g.W / 2) * k, y0 - (g.H / 2) * k, g.W * k, g.H * k);
    c.restore();
    if (!plat0) {
      plat0 = document.createElement('canvas');
      plat0.width = FE.nx;
      plat0.height = FE.nz;
    }
    const x = plat0.getContext('2d'),
      im = x.createImageData(FE.nx, FE.nz),
      d = im.data;
    for (let v = 0; v < FE.n; v++) {
      const i = v * 4,
        di = FE.D[v],
        I0 = D.iles[FE.Q[v]],
        y = I0.h * FE.A[v];
      if (di <= 0) {
        d[i] = 40;
        d[i + 1] = 104;
        d[i + 2] = 120;
        d[i + 3] = 150 * Math.exp(di * 0.5) + 14;
        continue;
      }
      const o = 1 + bor((FE.F[v * 7 + 4] * 0.6 + FE.F[v * 7 + 5] * 0.6) * I0.h * 0.35, -0.42, 0.35),
        e = Math.floor(y / PAS),
        t = e < 3 ? [0.86, 0.86, 0.55] : e < 7 ? [0.93, 0.76, 0.45] : e < 12 ? [0.8, 0.55, 0.38] : [0.95, 0.9, 0.85];
      if (di < 0.32 || (e > 0 && y / PAS - e < 0.1)) {
        d[i] = 60;
        d[i + 1] = 34;
        d[i + 2] = 20;
        d[i + 3] = di < 0.32 ? 235 : 130;
        continue;
      }
      for (let z = 0; z < 3; z++) d[i + z] = bor(t[z] * o * j, 0, 1) * 255;
      d[i + 3] = 255 * (1 - 0.6 * I0.pale);
    }
    x.putImageData(im, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.globalAlpha = j;
    c.drawImage(DE.dessin, x0 - (g.W / 2) * k, y0 - (g.H / 2) * k, g.W * k, g.H * k);
    c.globalAlpha = 1;
    c.drawImage(plat0, x0 - (g.W / 2) * k, y0 - (g.H / 2) * k, g.W * k, g.H * k);
    if (bateau.L) {
      c.strokeStyle = 'rgba(176,28,18,.9)';
      c.lineWidth = 2.2;
      c.setLineDash([6, 5]);
      c.beginPath();
      bateau.L.forEach((p, i) => {
        const a = x0 + p[0] * k,
          b = y0 + p[1] * k;
        if (i) c.lineTo(a, b);
        else c.moveTo(a, b);
      });
      c.stroke();
      c.setLineDash([]);
    }
  }
  let plat0 = null;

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
    $('tr-etiq').textContent = j ? 'Si tu commences le ' + b.fj(dansJ(j)) : 'La carte au trésor';
    const h = P0(t.a);
    if (g._h !== h) {
      g._h = h;
      g.innerHTML = h;
    }
    const nb = t.L.filter((p) => p.inconnu).length;
    let s, q;
    if (I.filtre === 'inconnues') {
      s = b.plural(nb, 'île', 'îles') + ' dont le gain reste à demander';
      q = TEMPS(PT().minutesDe(t.L)) + ' pour le savoir';
    } else {
      s = j
        ? t0.a - t.a >= 1
          ? NEO.texte(b.eur0(t0.a - t.a) + " de moins qu'en commençant aujourd'hui")
          : 'Rien de perdu à cette date'
        : "à aller chercher d'ici un an";
      q = j
        ? t.coule.length
          ? b.plural(t.coule.length, 'île a coulé', 'îles ont coulé') +
            ' : ' +
            b.esc(
              t.coule
                .slice(0, 3)
                .map((p) => p.nom)
                .join(', ')
            ) +
            (t.coule.length > 3 ? '…' : '')
          : "Aucune île n'a coulé"
        : '<span>' +
          b.plural(t.n, 'île chiffrée', 'îles chiffrées') +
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
        '" aria-hidden="true"><path d="M' +
        x(0) +
        ' ' +
        h1 +
        'L' +
        pt +
        'L' +
        x(JMAX) +
        ' ' +
        h1 +
        'Z" fill="#ffd36a" fill-opacity=".26"/><path d="M' +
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
              '" r="3.4" fill="#ff8d78" stroke="#1c0d06" stroke-width="1.4"/>'
            );
          })
          .join('') +
        mo
          .filter((m, i) => i % Math.ceil(38 / (x(30) - x(0))) === 0) // une frise étroite nomme un mois sur deux
          .map((m) => '<text x="' + bor(x(m[0]), 16, L - 16).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + m[1] + '</text>')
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
    // l'île choisie, en une ligne qui s'ouvre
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
      '<em>' +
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
    I.az = 0;
    I.el = 0;
    I.elan = 0;
    $('tr-tout').hidden = !I.sel;
    fiche();
    if (I.sel) voguer(I.sel);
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
    // l'île sous le doigt
    if (!SC) {
      const x = (px - plat.x0) / plat.k,
        z = (py - plat.y0) / plat.k;
      let m = null,
        d0 = 1e9;
      D.iles.forEach((q) => {
        const d = Math.hypot(q.x - x, q.z - z) - q.r;
        if (d < d0) {
          d0 = d;
          m = q;
        }
      });
      return d0 < 1.6 ? m : null;
    }
    const d = SC.rayon(E, px, py),
      o = E.oeil;
    let t = Math.max(0, (o[1] - 15) / Math.max(0.05, -d[1]));
    for (let k = 0; k < 160; k++) {
      const x = o[0] + d[0] * t,
        y = o[1] + d[1] * t,
        z = o[2] + d[2] * t,
        v = FE.lire(x, z),
        q = v && D.iles[v.k];
      if (q && v.d > 0 && y <= v.h * q.h + 0.05) return q;
      if (y <= 0) {
        if (q && v.d > -1.8) return q;
        let m = null,
          d0 = 2.2;
        D.iles.forEach((i) => {
          const e = Math.hypot(i.x - x, i.z - z) - i.r;
          if (e < d0) {
            d0 = e;
            m = i;
          }
        });
        return m;
      }
      t += Math.max(0.12, (y - (q && v.d > 0 ? v.h * q.h : 0)) * 0.35);
    }
    return null;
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
      d0 = {x, y, az: I.az, el: I.el, px: x, pt: performance.now(), souris: ev.pointerType === 'mouse'};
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
          I.px = x / I.L - 0.5;
          const b = ev.target.closest('.tr-nom'),
            q = b ? D.iles.find((i) => i.id === b.dataset.id) : sous(x, y);
          if ((q ? q.id : null) !== I.survol) {
            I.survol = q ? q.id : null;
            z.style.cursor = q ? 'pointer' : '';
          }
          reveiller();
        }
        if (!d0 || pince) return;
        const dx = x - d0.x,
          dy = y - d0.y;
        if (!mv && Math.hypot(dx, dy) < 7) return;
        mv = 1;
        I.az = bor(d0.az - (dx / I.L) * 1.7, -0.75, 0.75);
        if (d0.souris) I.el = bor(d0.el + (dy / I.H) * 1.3, -0.5, 0.5);
        const t = performance.now();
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
      if (!d || pince) return;
      if (mv) {
        I.elan = NEO.reduit || performance.now() - d.pt > 80 ? 0 : bor(d.v || 0, -2.5, 2.5);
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
  function mesurer() {
    if (!el || !el.offsetWidth) return;
    I.L = E.L = el.offsetWidth;
    I.H = E.H = el.offsetHeight;
    E.d = Math.min(devicePixelRatio || 1, I.L > 900 ? 1.5 : 2) * I.q;
    const p = $('tr-pied');
    el.style.setProperty('--tp', I.H - p.offsetTop + 'px');
  }
  const actif = () => I.visible !== false && NEO.espace === 'gagner' && !document.hidden;
  function peindre(ms, dt) {
    E.T = NEO.reduit ? 20 : (ms / 1000) % 3600;
    if (!D) return;
    if (!E.oeil && SC) {
      viser(true);
      SC.camera(E);
    }
    peupler(dt || 0.016);
    if (SC) SC.dessiner(E);
    else peindrePlat();
    poserNoms();
  }
  function image(ms) {
    boucle = 0;
    if (!actif() || !D) {
      dernier = 0;
      return;
    }
    const calme = performance.now() - I.touche;
    if (dernier && calme > 9000 && !I.joue && I.film == null && ms - dernier < 40) {
      boucle = requestAnimationFrame(image);
      return;
    }
    const duree = dernier ? (ms - dernier) / 1000 : 0,
      dt = duree ? Math.min(duree > 0.25 ? 0.25 : 0.1, duree) : 0.016;
    dernier = ms;
    const b = avancer(dt);
    peindre(ms, dt);
    if (SC && (calme < 9000 || duree > 0.1) && I.film == null) {
      if (dt > 0.03) lents += NEO.lenteur(duree, I.q <= 0.5);
      else if (lents) lents -= 0.3;
      if (lents > 16 && I.q > 0.5) {
        I.q = Math.max(0.5, I.q * (duree > 0.25 ? 0.5 : 0.82));
        lents = 0;
        mesurer();
      }
    }
    if (NEO.reduit && !b) return;
    if (!SC && !b && I.film == null) return;
    boucle = requestAnimationFrame(image);
  }
  function reveiller() {
    I.touche = performance.now();
    if (!boucle && actif() && D) boucle = requestAnimationFrame(image);
  }

  /* ---------- l'écran ---------- */
  function monter(n) {
    el = n;
    el.className = 'x-heros tr-heros';
    el.innerHTML =
      '<div class="x-ciel tr-ciel" id="tr-ciel" tabindex="0" role="group" aria-label="La carte : chaque île est une piste d\'argent. Flèches : île suivante. Entrée : ouvrir."><canvas id="tr-gl" aria-hidden="true"></canvas><div class="tr-noms" id="tr-noms"></div><button type="button" class="tr-or cache" id="tr-or" data-act="tr-or"></button></div><div class="x-tete tr-tete" id="tr-tete"><h1 class="n-etiq" id="tr-etiq"></h1><p class="x-grand n-m" id="tr-grand"></p><button type="button" class="x-sous tr-sous" data-act="tr-calcul"><span id="tr-sous"></span><small id="tr-petit"></small></button></div>' +
      '<div class="tr-outils" id="tr-outils"><button type="button" class="n-rond" data-act="tr-lire" aria-label="Lire la carte">' +
      NEO.svg('<path d="M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20"/>', 22) +
      '</button><button type="button" class="n-rond" data-act="tr-tout" id="tr-tout" aria-label="Voir toute la carte" hidden>' +
      NEO.svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', 22) +
      '</button></div>' +
      '<button type="button" class="x-lu tr-lu" id="tr-lu" data-act="tr-ouvrir" hidden></button><div class="x-pied tr-pied" id="tr-pied"><div class="x-leg tr-puces" id="tr-puces" role="group" aria-label="Quelles îles montrer"></div><div class="tr-temps"><button type="button" class="r-jouer" id="tr-jouer" data-act="tr-jouer"></button><div class="tr-fil" id="tr-fil" tabindex="0" role="slider" aria-label="Le jour où tu commences" aria-valuemin="0" aria-valuemax="' +
      JMAX +
      '"><i class="tr-pouce" id="tr-pouce"></i></div></div></div>';
    cv = $('tr-gl');
    gestes($('tr-ciel'), $('tr-fil'));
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
        if (!el.offsetWidth) return;
        const p = portrait();
        mesurer();
        if (D && portrait() !== p) construire();
        fil();
        viser(true);
        reveiller();
      }).observe(el);
    setInterval(() => {
      if (actif() && D) lumiere();
    }, 60000);
  }
  function construire() {
    // la feuille, son encre et ce qui est posé dessus ; refaite si l'écran change de sens ou si les îles changent
    const pret = avant && avant.cle === cle() ? avant : null, // préparée pendant que tu lisais l'écran d'avant
      g = pret ? pret.g : geometrie(portrait()),
      d = pret ? pret.d : disposer(montrees(), g);
    avant = null;
    D = Object.assign(d, {g, mers: []});
    E.port = g.port;
    E.sombre = g.p ? 58 : 74;
    TB.boussole = g.p ? [21, 36.5] : [35, 29];
    TB.pieces = g.p ? [-21, 36.5] : [-34, 29];
    TB.lanterne = g.p ? [20, -56] : [-65, 0];
    TB.encrier = g.p ? [44, 0] : [-66, 26];
    E.fen0 = g.p ? [-46, -50] : [-30, -50];
    FE = pret ? pret.fe : window.TABLE.feuille(D.iles, g.W, g.H);
    const poses = D.iles.map((q) => {
      let r = q.r * 2.2,
        v;
      for (; r > 0.2; r -= 0.12) {
        v = FE.lire(q.x + Math.sin(q.cote) * r, q.z + Math.cos(q.cote) * r);
        if (v && D.iles[v.k] === q && v.d > Math.min(0.75, q.r * 0.24)) break;
      }
      const x = q.x + Math.sin(q.cote) * r,
        z = q.z + Math.cos(q.cote) * r;
      return [x, z, v ? v.h : 0, q.cote * 0.35 + 0.25];
    });
    const croix = D.iles.map((q) => {
      const a = q.cote + 1.1;
      let r = q.r * 0.62;
      return [q.x + Math.sin(a) * r, q.z + Math.cos(a) * r];
    });
    DE = {poses, som: D.iles.map((q) => [q.sx, q.sz]), croix, pieces: pieces(), dessin: encrer(g, D)};
    D.iles.forEach((q) => {
      const l = limiteDe(q.p);
      q.urg = q.p.active && l && B().diffDays(M().today, l) <= PT().URGENT;
    });
    NOMS = {};
    $('tr-noms').innerHTML = '';
    plat0 = null;
    bateau = {x: g.port[0], z: g.port[1] - 2.6, a: Math.PI / 2, L: null, k: 1, vers: null};
    SC = null;
    try {
      SC = window.TABLE.creer(cv, FE, DE.dessin);
    } catch (e) {
      console.warn(e.message);
      SC = null;
    }
    if (!SC && cv.getContext && !cv.getContext('2d')) {
      const c = cv.cloneNode();
      cv.replaceWith(c);
      cv = c;
    }
    el.classList.toggle('tr-plat', !SC);
    E.oeil = null;
    I.cle = cle();
    const mi = PT().meilleure(M());
    if (mi) voguer(mi.id);
    if (I.sel && !D.iles.some((q) => q.id === I.sel)) I.sel = null;
  }
  let avant = null;
  const cle = (p) =>
    ((p === undefined ? portrait() : p) ? 'p' : 'l') +
    montrees()
      .map((p) => p.id + ':' + Math.round(p.gain) + ':' + p.effort)
      .sort()
      .join();
  function pieces() {
    // une pièce pour 10 € vraiment touchés, soixante au plus
    const c = PT().compteur(M()),
      n = Math.min(60, Math.ceil(c.total / 10)),
      h = hasard(3),
      L = [],
      o = TB.pieces;
    for (let i = 0; i < n; i++) {
      const t = i % 7,
        k = Math.floor(i / 7),
        a = t * 1.05,
        r = t ? 2.05 : 0;
      L.push([o[0] + Math.cos(a) * r + (h() - 0.5) * 0.3, 0.03 + k * 0.235, o[1] + Math.sin(a) * r + (h() - 0.5) * 0.3, h() * 6, 0, 0]);
    }
    return L;
  }
  let polices = null;
  function entrer(Mo, T0, n) {
    const neuf = el !== n;
    if (neuf) monter(n);
    mesurer();
    if (!FILTRES[I.filtre]) I.filtre = 'toutes';
    if (!el.offsetWidth) return;
    const o = $('tr-or'),
      c = PT().compteur(Mo);
    o.innerHTML = '<b>' + P0(c.total) + '</b> touchés';
    const suite = () => {
      if (!D || I.cle !== cle()) construire();
      else {
        D.iles.forEach((q) => {
          const p = PT().trouver(M(), q.id);
          if (p) {
            q.p = p;
            const l = limiteDe(p);
            q.urg = p.active && l && B().diffDays(M().today, l) <= PT().URGENT;
          }
        });
        DE.pieces = pieces();
      }
      lumiere();
      cibles();
      jouer(false);
      puces();
      fil();
      lire();
      viser(true);
      if (premiere) {
        premiere = false;
        if (NEO.reduit || window.SANSFILM || !SC || NEO.filmVu('gagner')) {
          E.encre = 118;
          E.rou[0] = D.g.H * 1.3;
          D.iles.forEach((q) => {
            q.h = q.hc;
            q.pale = q.palec;
            q.or = q.orc;
            q.br = q.brc;
          });
          bateau.k = 1;
        } else {
          I.film = 0;
          E.rou[0] = 0;
          E.encre = 0;
          compter(0);
          E.cam.dist = cible.dist * 1.22;
          E.cam.el = Math.min(1.45, cible.el + 0.42);
        }
      }
      reveiller();
      if (neuf && NEO.surDefil) NEO.surDefil();
    };
    if (!polices && document.fonts && document.fonts.load) {
      polices = Promise.race([
        Promise.all([document.fonts.load('italic 20px Cartes'), document.fonts.load('20px Cartes')]),
        new Promise((r) => setTimeout(r, 900))
      ]).catch(() => 0);
      polices.then(suite);
      $('tr-etiq').textContent = 'La carte au trésor';
    } else suite();
  }
  entrer.tient = true;
  NEO.ENTREES.gagner = entrer;
  NEO.avances.push([
    'la carte au trésor',
    function* (M0) {
      if (D || !window.TABLE) return;
      const p = innerWidth < innerHeight * 0.95,
        g = geometrie(p),
        d = disposer(montrees(), g);
      yield;
      const fe = yield* window.TABLE.sculpter(d.iles, g.W, g.H);
      if (!D && NEO.M === M0) avant = {cle: cle(p), g, d, fe};
      if (polices || !document.fonts || !document.fonts.load) return;
      const F = Promise.all([document.fonts.load('italic 20px Cartes'), document.fonts.load('20px Cartes')]).catch(() => 0);
      yield F;
      polices = polices || F;
    },
    3
  ]);
  NEO.COUVRE.gagner = () => true; // la table va jusqu'en bas de la page : la mer se repose

  /* ---------- les fiches ---------- */
  function ficheLire() {
    const L = [
      ['La hauteur', "Ce que la piste rapporte en un an, en commençant aujourd'hui. Chaque courbe de niveau vaut 50 €, la grasse 250 €."],
      ['La distance', "Le temps qu'elle te demande. Les anneaux pointillés marquent 5, 15, 30 minutes et une heure."],
      [
        'La brume',
        "Le doute. Plus elle est épaisse, moins c'est sûr. Elle se lève quand tu choisis l'île, et la fiche dit exactement ce qui n'est pas sûr."
      ],
      [
        'La croix rouge',
        "La piste qui rapporte le plus par minute parmi celles que tu peux commencer aujourd'hui. Le bateau et la boussole y vont."
      ],
      [
        'Les îles qui coulent',
        'Glisse la date en bas : une prime périmée disparaît, une économie mensuelle rapetisse à chaque mois perdu.'
      ],
      [
        'Les îles hachurées',
        "Personne ne connaît encore le montant : il faut poser la question. Dès que tu notes la réponse, l'île prend sa vraie hauteur."
      ],
      ["Les pièces d'or", "L'argent vraiment arrivé : une pièce pour 10 € vus sur ton compte ou notés par toi."]
    ];
    NEO.feuille({
      id: 'tr-lire',
      classe: 'fp-fiche',
      titre: 'Lire la carte',
      html: '<dl class="tr-dl">' + L.map((x) => '<dt>' + x[0] + '</dt><dd>' + NEO.texte(x[1]) + '</dd>').join('') + '</dl>'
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
        "<p class=\"n-note\">Pour chaque île : le gain d'ici un an, multiplié par sa chance de réussir. La somme n'est pas une promesse : c'est ce qu'on touche en moyenne quand on tente tout.</p>" +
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
        ['Écartées par toi', L.filter((p) => p.statut === 'ecartee')]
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
      premiere = false;
      I.film = 0;
      E.rou[0] = 0;
      E.encre = 0;
      D.iles.forEach((q) => {
        q.h = q.hv = q.br = 0;
      });
      bateau.k = bateau.s = 0;
      viser(true);
      for (let k = 0; k * 0.02 < t; k++) {
        E.T += 0.02;
        avancer(0.02);
        peupler(0.02);
      }
      cancelAnimationFrame(boucle);
      boucle = 1;
      peindre(E.T * 1000, 0.02);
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
    scene: () => ({E, D, FE, SC, bateau, DE}),
    DESSIN,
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
    }
  };
})();
