'use strict';
/* Le moteur de l'île : un relief, une mer, une lumière. Il ne sait rien de l'argent.
   La règle qu'il garantit : la terre sortie de l'eau mesure exactement la surface demandée (en m²), quel que soit le point de vue.
   Pour ça, chaque point du relief reçoit sa hauteur d'après la surface qui sort de l'eau avant lui ; il suffit ensuite de poser la mer au bon niveau. */
(function () {
  const {sin, cos, sqrt, abs, min, max, floor, PI, hypot, exp, pow, round} = Math;
  const bor = (x, a, b) => max(a, min(b, x)),
    mix = (a, b, k) => a + (b - a) * k,
    lisse = (a, b, x) => {
      const t = bor((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };

  /* ---------- le hasard, toujours le même ---------- */
  const PERM = new Uint8Array(512),
    GX = new Float32Array(32),
    GY = new Float32Array(32);
  let graine = 2034;
  const alea = () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  };
  (function () {
    for (let i = 0; i < 256; i++) PERM[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = floor(alea() * (i + 1)),
        t = PERM[i];
      PERM[i] = PERM[j];
      PERM[j] = t;
    }
    for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];
    for (let i = 0; i < 32; i++) {
      GX[i] = cos((i / 32) * 2 * PI);
      GY[i] = sin((i / 32) * 2 * PI);
    }
  })();
  function bruit(x, y) {
    const X = floor(x),
      Y = floor(y),
      fx = x - X,
      fy = y - Y,
      a = X & 255,
      b = Y & 255,
      u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
      v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const pa = PERM[a],
      pb = PERM[(a + 1) & 255],
      b1 = (b + 1) & 255,
      h0 = PERM[pa + b] & 31,
      h1 = PERM[pb + b] & 31,
      h2 = PERM[pa + b1] & 31,
      h3 = PERM[pb + b1] & 31,
      p = GX[h0] * fx + GY[h0] * fy,
      q = GX[h1] * (fx - 1) + GY[h1] * fy,
      r = GX[h2] * fx + GY[h2] * (fy - 1),
      s = GX[h3] * (fx - 1) + GY[h3] * (fy - 1),
      n0 = p + (q - p) * u;
    return n0 + (r + (s - r) * u - n0) * v;
  }
  const fbm = (x, y, o) => {
    let s = 0,
      a = 1;
    for (let i = 0; i < o; i++) {
      s += a * bruit(x, y);
      x = x * 2.03 + 17.1;
      y = y * 2.03 - 9.4;
      a *= 0.5;
    }
    return s;
  };

  /* ---------- le relief ---------- */
  const RAYON = 560,
    ANNEAUX = 168,
    SECTEURS = 216,
    PUISS = 1.42,
    LOIN = [900, 2600, 9000],
    HAUT = 1.35;
  // hauteur (avant étirement) selon le rayon du disque qui a la même surface que la terre déjà sortie
  const PROFIL = [
    [0, 46.4],
    [10, 45.5],
    [19, 43.6],
    [40, 36.2],
    [56, 28.8],
    [80, 17.6],
    [98, 9.6],
    [113, 4],
    [126, 1],
    [131, 0],
    [146, -1.9],
    [166, -4.6],
    [195, -10.5],
    [240, -20],
    [330, -38],
    [450, -56],
    [700, -78]
  ];
  const PENTES = (function () {
    // courbe monotone passant par ces points (Fritsch et Carlson)
    const P = PROFIL,
      n = P.length,
      d = [],
      m = [];
    for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    m.push(0);
    for (let i = 1; i < n - 1; i++) m.push(2 / (1 / d[i - 1] + 1 / d[i]));
    m.push(d[n - 2]);
    return m;
  })();
  function hauteurDe(aire) {
    // aire en m² → hauteur du point qui sort quand cette surface est atteinte
    const r = sqrt(max(0, aire) / PI),
      P = PROFIL;
    let i = 0;
    while (i < P.length - 2 && r > P[i + 1][0]) i++;
    const a = P[i],
      b = P[i + 1],
      h = b[0] - a[0],
      t = min(1.4, (r - a[0]) / h),
      t2 = t * t,
      t3 = t2 * t;
    return (
      HAUT * ((2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * PENTES[i] + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * PENTES[i + 1])
    );
  }
  // des îlots (ils sortent plus tôt que leur distance ne le voudrait), des criques (plus tard) : x, z, force, rayon
  const ILOTS = [
      [158, -58, 60, 17],
      [-176, -22, 60, 15],
      [-52, 214, 58, 20],
      [236, 96, 84, 24]
    ],
    CRIQUES = [
      [-104, 78, 58, 26],
      [72, 122, 26, 22]
    ];
  // le relief se calcule d'une traite, ou par petits morceaux entre deux gestes (`petit` : combien d'anneaux ou de triangles par morceau)
  function terrain(plats) {
    const F = fabrique(plats, 1e9);
    for (;;) {
      const r = F.next();
      if (r.done) return r.value;
    }
  }
  function* fabrique(plats, petit) {
    // plats : [{x, z, r}] où l'on construira
    const brut0 = (x, z) => {
      const u = (x * 0.96 + z * 0.28) / 1.17,
        v = (z * 0.96 - x * 0.28) * 1.1;
      let r = hypot(u, v);
      const w = lisse(4, 62, r);
      r +=
        (fbm(x * 0.0115 + 3.1, z * 0.0115 - 1.7, 3) * 42 + bruit(x * 0.052 + 9, z * 0.052) * 7 + bruit(x * 0.13, z * 0.13 + 5) * 2.4) * w;
      ILOTS.forEach((b) => {
        r -= b[2] * exp(-((x - b[0]) * (x - b[0]) + (z - b[1]) * (z - b[1])) / (2 * b[3] * b[3]));
      });
      CRIQUES.forEach((b) => {
        r += b[2] * exp(-((x - b[0]) * (x - b[0]) + (z - b[1]) * (z - b[1])) / (2 * b[3] * b[3]));
      });
      return max(0, r);
    };
    const PL = plats.map((p) => ({x: p.x, z: p.z, r: p.r, v: brut0(p.x, p.z)}));
    const brut = (x, z) => {
      let r = brut0(x, z);
      for (const p of PL) {
        const d = hypot(x - p.x, z - p.z);
        if (d < p.r * 1.9) r = mix(p.v, r, lisse(p.r * 0.75, p.r * 1.9, d));
      }
      return r;
    };
    // les sommets : des anneaux de plus en plus larges ; chacun connaît sa part de surface
    const nb = ANNEAUX * SECTEURS + 1,
      tot = nb + LOIN.length * SECTEURS,
      X = new Float32Array(tot),
      Z = new Float32Array(tot),
      Y = new Float32Array(tot),
      A = new Float32Array(tot),
      B = new Float32Array(nb),
      poids = new Float32Array(nb);
    const ray = (k) => RAYON * pow(k / ANNEAUX, PUISS);
    poids[0] = PI * pow(ray(0.5), 2);
    for (let k = 1, i = 1; k <= ANNEAUX; k++) {
      const r = ray(k),
        p = (PI * (pow(ray(k + 0.5), 2) - pow(ray(k - 0.5), 2))) / SECTEURS;
      for (let q = 0; q < SECTEURS; q++, i++) {
        const a = ((q + (k % 2) * 0.5) / SECTEURS) * 2 * PI;
        X[i] = r * sin(a);
        Z[i] = r * cos(a);
        poids[i] = p;
        B[i] = brut(X[i], Z[i]);
      }
      if (k % petit === 0) yield;
    }
    // du plus petit au plus grand, à égalité dans l'ordre des points : la valeur et le rang tiennent dans un seul nombre, bien plus rapide à trier
    const O = new Float64Array(nb),
      BITS = new Uint32Array(B.buffer);
    for (let i = 0; i < nb; i++) O[i] = BITS[i] * 65536 + i;
    O.sort();
    if (petit < 1e9) yield;
    const TB = new Float32Array(nb),
      TA = new Float32Array(nb);
    let s = 0;
    for (let j = 0; j < nb; j++) {
      const i = O[j] % 65536;
      s += poids[i];
      TB[j] = B[i];
      TA[j] = s - poids[i] * 0.5;
    }
    const aireDe = (b) => {
      let lo = 0,
        hi = nb - 1;
      if (b <= TB[0]) return TA[0] * 0.5;
      if (b >= TB[hi]) return TA[hi];
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (TB[m] <= b) lo = m;
        else hi = m;
      }
      const d = TB[hi] - TB[lo];
      return d > 0 ? mix(TA[lo], TA[hi], (b - TB[lo]) / d) : TA[lo];
    };
    for (let i = 0; i < nb; i++) {
      A[i] = aireDe(B[i]);
      Y[i] = hauteurDe(A[i]);
      if ((i + 1) % (petit * 900) === 0) yield;
    }
    // plus loin, le fond plat jusqu'à l'horizon
    const fond = hauteurDe(PI * RAYON * RAYON * 1.4);
    LOIN.forEach((r, k) => {
      for (let q = 0; q < SECTEURS; q++) {
        const i = nb + k * SECTEURS + q,
          a = (q / SECTEURS) * 2 * PI;
        X[i] = r * sin(a);
        Z[i] = r * cos(a);
        Y[i] = fond;
        A[i] = 1e7;
      }
    });
    // les triangles
    const I = new Uint16Array((2 * (ANNEAUX + LOIN.length) - 1) * SECTEURS * 3);
    let j = 0;
    const face = (a, b, c) => {
      I[j] = a;
      I[j + 1] = b;
      I[j + 2] = c;
      j += 3;
    };
    for (let q = 0; q < SECTEURS; q++) face(0, 1 + q, 1 + ((q + 1) % SECTEURS));
    for (let k = 1; k < ANNEAUX + LOIN.length; k++) {
      const a = 1 + (k - 1) * SECTEURS,
        b = a + SECTEURS,
        dec = k % 2 && k < ANNEAUX;
      for (let q = 0; q < SECTEURS; q++) {
        const q1 = (q + 1) % SECTEURS;
        face(a + q, b + q, dec ? b + q1 : a + q1);
        face(dec ? a + q : a + q1, dec ? b + q1 : b + q, dec ? a + q1 : b + q1);
      }
    }
    if (petit < 1e9) yield;
    // les normales
    const N = new Float32Array(tot * 3);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t],
        b = I[t + 1],
        c = I[t + 2],
        ux = X[b] - X[a],
        uy = Y[b] - Y[a],
        uz = Z[b] - Z[a],
        vx = X[c] - X[a],
        vy = Y[c] - Y[a],
        vz = Z[c] - Z[a];
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      for (let e = 0; e < 3; e++) {
        const i = I[t + e] * 3;
        N[i] += nx;
        N[i + 1] += ny;
        N[i + 2] += nz;
      }
      if ((t + 3) % (petit * 6000) === 0) yield;
    }
    for (let i = 0; i < tot; i++) {
      const l = hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      N[i * 3] /= l;
      N[i * 3 + 1] /= l;
      N[i * 3 + 2] /= l;
    }
    // la surface sortie de l'eau pour chaque niveau de mer, triangle par triangle : le compte est exact
    const y0 = -62 * HAUT,
      y1 = 47 * HAUT,
      NN = 2600,
      pas = (y1 - y0) / (NN - 1),
      PLEIN = new Float64Array(NN + 1),
      PART = new Float64Array(NN);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t],
        b = I[t + 1],
        c = I[t + 2];
      if (a >= nb || b >= nb || c >= nb) continue;
      const S = abs((X[b] - X[a]) * (Z[c] - Z[a]) - (X[c] - X[a]) * (Z[b] - Z[a])) / 2,
        ya = Y[a],
        yb = Y[b],
        yc = Y[c],
        h1 = min(ya, yb, yc),
        h3 = max(ya, yb, yc),
        h2 = max(min(ya, yb), min(max(ya, yb), yc));
      const k1 = Math.ceil((h1 - y0) / pas),
        k3 = Math.ceil((h3 - y0) / pas);
      PLEIN[bor(k1, 0, NN)] += S; // les niveaux sous h1 voient tout le triangle
      for (let k = max(0, k1); k < min(NN, k3); k++) {
        const l = y0 + k * pas;
        PART[k] +=
          l <= h2
            ? S - (h2 > h1 ? (S * (l - h1) * (l - h1)) / ((h2 - h1) * (h3 - h1)) : 0)
            : (S * (h3 - l) * (h3 - l)) / ((h3 - h2) * (h3 - h1));
      }
    }
    const SURF = new Float64Array(NN);
    let plein = 0;
    for (let k = NN - 1; k >= 0; k--) {
      plein += PLEIN[k + 1];
      SURF[k] = plein + PART[k];
    }
    const surface = (niv) => {
      const f = bor((niv - y0) / pas, 0, NN - 1.001),
        k = floor(f);
      return mix(SURF[k], SURF[k + 1], f - k);
    };
    const sommet = Y.reduce((a, b) => max(a, b), -1e9);
    const niveau = (aire) => {
      // le niveau de mer qui laisse exactement cette surface au sec ; en dessous de zéro, l'eau passe par-dessus
      if (aire <= 0) return sommet + 0.62 * pow(-aire / 100, 0.62) * HAUT;
      let lo = y0,
        hi = sommet;
      for (let i = 0; i < 40; i++) {
        const m = (lo + hi) / 2;
        if (surface(m) > aire) lo = m;
        else hi = m;
      }
      return (lo + hi) / 2;
    };
    const haut = (x, z) => hauteurDe(aireDe(brut(x, z))),
      seuil = (x, z) => aireDe(brut(x, z));
    return {nb, tot, X, Y, Z, A, N, I, surface, niveau, haut, seuil, sommet, brut, plafond: SURF[0]};
  }

  /* ---------- l'atelier : tout ce qui se construit, en triangles ---------- */
  const TAILLE = 40; // octets par sommet : base (4 f), forme (4 f), normale + genre (4 o), couleur + lumière (4 o)
  function atelier() {
    let F = new Float32Array(1 << 16),
      O = new Uint8Array(F.buffer),
      S8 = new Int8Array(F.buffer),
      n = 0;
    const base = {x: 0, y: 0, z: 0, s: 0, e: 1, c: 1, d: 0}; // position, seuil, échelle, rotation
    const grandir = () => {
      if ((n + 3) * TAILLE <= F.byteLength) return;
      const G = new Float32Array(F.length * 2);
      G.set(F);
      F = G;
      O = new Uint8Array(F.buffer);
      S8 = new Int8Array(F.buffer);
    };
    const pt = (p, N, c, lum, vent, genre) => {
      const i = n * 10,
        k = n * TAILLE,
        x = p[0] * base.e,
        z = p[2] * base.e;
      F[i] = base.x;
      F[i + 1] = base.y;
      F[i + 2] = base.z;
      F[i + 3] = base.s;
      F[i + 4] = x * base.c + z * base.d;
      F[i + 5] = p[1] * base.e;
      F[i + 6] = -x * base.d + z * base.c;
      F[i + 7] = vent || 0;
      S8[k + 32] = round((N[0] * base.c + N[2] * base.d) * 127);
      S8[k + 33] = round(N[1] * 127);
      S8[k + 34] = round((-N[0] * base.d + N[2] * base.c) * 127);
      S8[k + 35] = genre || 0;
      O[k + 36] = c[0] * 255;
      O[k + 37] = c[1] * 255;
      O[k + 38] = c[2] * 255;
      O[k + 39] = (lum || 0) * 255;
      n++;
    };
    const G = {
      poser(x, y, z, seuil, ech, angle) {
        base.x = x;
        base.y = y;
        base.z = z;
        base.s = seuil;
        base.e = ech || 1;
        base.c = cos(angle || 0);
        base.d = sin(angle || 0);
        return G;
      },
      tri(a, b, c, col, o) {
        o = o || {};
        grandir();
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = hypot(N[0], N[1], N[2]) || 1;
        N = N.map((q) => q / l);
        const w = o.vent || [0, 0, 0];
        pt(a, N, col, o.lum, w[0], o.genre);
        pt(b, N, col, o.lum, w[1], o.genre);
        pt(c, N, col, o.lum, w[2], o.genre);
        return G;
      },
      quad(a, b, c, d, col, o) {
        const w = o && o.vent,
          k = (x) => (w ? Object.assign({}, o, {vent: x.map((i) => w[i])}) : o);
        G.tri(a, b, c, col, k([0, 1, 2]));
        return G.tri(a, c, d, col, k([0, 2, 3]));
      },
      boite(x, y, z, l, h, p, col, o) {
        // x, z au centre ; y en bas
        const a = x - l / 2,
          b = x + l / 2,
          c = z - p / 2,
          d = z + p / 2,
          t = y + h;
        G.quad([a, y, d], [b, y, d], [b, t, d], [a, t, d], col, o);
        G.quad([b, y, c], [a, y, c], [a, t, c], [b, t, c], col, o);
        G.quad([a, y, c], [a, y, d], [a, t, d], [a, t, c], col, o);
        G.quad([b, y, d], [b, y, c], [b, t, c], [b, t, d], col, o);
        return G.quad([a, t, d], [b, t, d], [b, t, c], [a, t, c], col, o);
      },
      fut(x, y, z, r0, r1, h, k, col, o) {
        for (let i = 0; i < k; i++) {
          const a = (i / k) * 2 * PI,
            b = ((i + 1) / k) * 2 * PI;
          G.quad(
            [x + r0 * sin(a), y, z + r0 * cos(a)],
            [x + r0 * sin(b), y, z + r0 * cos(b)],
            [x + r1 * sin(b), y + h, z + r1 * cos(b)],
            [x + r1 * sin(a), y + h, z + r1 * cos(a)],
            col,
            o
          );
          if (r1 > 0.02) G.tri([x, y + h, z], [x + r1 * sin(a), y + h, z + r1 * cos(a)], [x + r1 * sin(b), y + h, z + r1 * cos(b)], col, o);
        }
        return G;
      },
      toit(x, y, z, l, h, p, f, col, o) {
        // toit à quatre pans ; f = longueur du faîte
        const a = x - l / 2,
          b = x + l / 2,
          c = z - p / 2,
          d = z + p / 2,
          t = y + h,
          e = x - f / 2,
          g = x + f / 2;
        G.quad([a, y, d], [b, y, d], [g, t, z], [e, t, z], col, o);
        G.quad([b, y, c], [a, y, c], [e, t, z], [g, t, z], col, o);
        G.tri([a, y, c], [a, y, d], [e, t, z], col, o);
        return G.tri([b, y, d], [b, y, c], [g, t, z], col, o);
      },
      pignon(x, y, z, l, h, p, col, mur) {
        // toit à deux pans, faîte le long de z
        const a = x - l / 2,
          b = x + l / 2,
          c = z - p / 2,
          d = z + p / 2,
          t = y + h;
        G.quad([a, y, d], [a, y, c], [x, t, c], [x, t, d], col);
        G.quad([b, y, c], [b, y, d], [x, t, d], [x, t, c], col);
        G.tri([a, y, d], [b, y, d], [x, t, d], mur);
        return G.tri([b, y, c], [a, y, c], [x, t, c], mur);
      },
      nombre: () => n,
      donnees: () => new Uint8Array(F.buffer, 0, n * TAILLE)
    };
    return G;
  }
  const C = {
    tronc: [0.47, 0.34, 0.22],
    tronc2: [0.56, 0.42, 0.28],
    bois: [0.55, 0.38, 0.24],
    bois2: [0.68, 0.5, 0.33],
    chaume: [0.8, 0.62, 0.33],
    chaume2: [0.7, 0.52, 0.27],
    blanc: [0.98, 0.97, 0.93],
    creme: [1, 0.9, 0.7],
    rouge: [0.86, 0.25, 0.2],
    tuile: [0.8, 0.33, 0.22],
    lagon: [0.16, 0.72, 0.68],
    bleu: [0.2, 0.45, 0.72],
    jaune: [1, 0.8, 0.3],
    corail: [1, 0.5, 0.42],
    pierre: [0.62, 0.58, 0.54],
    nuit: [0.16, 0.2, 0.26],
    eau: [0.22, 0.86, 0.9],
    verre: [1, 0.84, 0.52]
  };
  const OBJETS = {
    palmier(G, g) {
      // g : hasard propre à cet arbre
      const h = 13 + g() * 6,
        pen = (g() - 0.3) * 5,
        an = g() * 6.28,
        dx = cos(an) * pen,
        dz = sin(an) * pen,
        K = 3,
        R = (t) => 0.62 - 0.3 * t,
        Pt = (t) => [dx * t * t, h * t, dz * t * t],
        w = (t) => t * t * 0.55;
      for (let k = 0; k < K; k++)
        for (let i = 0; i < 4; i++) {
          const t0 = k / K,
            t1 = (k + 1) / K,
            a = (i / 4) * 6.2832,
            b = ((i + 1) / 4) * 6.2832,
            p = Pt(t0),
            q = Pt(t1),
            r0 = R(t0),
            r1 = R(t1);
          G.quad(
            [p[0] + r0 * sin(a), p[1], p[2] + r0 * cos(a)],
            [p[0] + r0 * sin(b), p[1], p[2] + r0 * cos(b)],
            [q[0] + r1 * sin(b), q[1], q[2] + r1 * cos(b)],
            [q[0] + r1 * sin(a), q[1], q[2] + r1 * cos(a)],
            i % 2 ? C.tronc : C.tronc2,
            {vent: [w(t0), w(t0), w(t1), w(t1)]}
          );
        }
      const T = Pt(1),
        nf = 7,
        dec = g() * 6;
      for (let f = 0; f < nf; f++) {
        const a = dec + (f / nf) * 6.2832 + (g() - 0.5) * 0.35,
          L = 7 + g() * 2.2,
          mont = 0.8 + g() * 1.6,
          ca = cos(a),
          sa = sin(a),
          J = 3,
          vert = [0.22 + g() * 0.1, 0.55 + g() * 0.14, 0.2],
          S = (s) => {
            const d = L * s * (1 - 0.13 * s),
              y = mont * s * 2.2 - (4.2 + mont) * s * s;
            return {c: [T[0] + ca * d, T[1] + y + 0.2, T[2] + sa * d], w: 1.35 * sin(PI * (0.14 + 0.86 * s) * 0.98), b: 0.55 * (0.4 + s)};
          };
        for (let j = 0; j < J; j++) {
          const p = S(j / J),
            q = S((j + 1) / J),
            v = [0.55 + j * 0.14, 0.55 + (j + 1) * 0.14],
            cote = (o, k) => [o.c[0] - sa * o.w * k, o.c[1] - o.b, o.c[2] + ca * o.w * k],
            cl = vert.map((x) => x * (1 - 0.1 * j));
          G.quad(p.c, q.c, cote(q, 1), cote(p, 1), cl, {vent: [v[0], v[1], v[1], v[0]]});
          G.quad(
            p.c,
            cote(p, -1),
            cote(q, -1),
            q.c,
            cl.map((x) => x * 0.86),
            {vent: [v[0], v[0], v[1], v[1]]}
          );
        }
      }
      G.fut(T[0], T[1] - 0.9, T[2], 0.5, 0.65, 0.9, 4, [0.42, 0.3, 0.16], {vent: [0.55, 0.55, 0.55, 0.55]});
    },
    buisson(G, g) {
      // un dôme de feuilles, parfois fleuri
      const r = 1.5 + g() * 1.2,
        h = 1.3 + g() * 1.3,
        fl = g(),
        c = fl > 0.9 ? [0.93, 0.3, 0.55] : fl > 0.82 ? [1, 0.62, 0.25] : [0.14 + g() * 0.14, 0.42 + g() * 0.18, 0.16 + g() * 0.06],
        K = 5,
        d = g() * 6;
      for (let i = 0; i < K; i++) {
        const a = d + (i / K) * 6.2832,
          b = d + ((i + 1) / K) * 6.2832,
          p = (q, s, y) => [s * r * sin(q), y * h, s * r * cos(q)],
          e = c.map((x) => x * (i % 2 ? 0.9 : 1));
        G.quad(p(a, 0.85, -0.2), p(b, 0.85, -0.2), p(b, 1, 0.45), p(a, 1, 0.45), e);
        G.tri(
          p(a, 1, 0.45),
          p(b, 1, 0.45),
          [0, h, 0],
          e.map((x) => min(1, x * 1.14))
        );
      }
    },
    cabane(G) {
      // un mois d'avance
      [
        [-3, -2.4],
        [3, -2.4],
        [-3, 2.4],
        [3, 2.4]
      ].forEach((p) => G.boite(p[0], -1.4, p[1], 0.5, 8.4, 0.5, C.bois));
      G.boite(0, 1.8, 0, 8.4, 0.5, 7.2, C.bois2);
      G.boite(0, 2.3, -1.7, 6.6, 3.7, 3.2, C.chaume2);
      G.boite(1.2, 2.4, -0.05, 1.7, 2.7, 0.2, C.verre, {lum: 1});
      G.boite(-1.7, 3.4, -0.05, 1.4, 1.3, 0.2, C.verre, {lum: 1});
      G.toit(0, 5.8, 0, 10.6, 3.6, 9.4, 1.6, C.chaume);
      G.toit(0, 7.9, 0, 5.4, 2.6, 5, 0.6, C.chaume2);
      G.quad([-1.2, 1.9, 3.6], [1.2, 1.9, 3.6], [1.2, -0.6, 6.2], [-1.2, -0.6, 6.2], C.bois);
    },
    jardin(G) {
      // des planches de culture, une clôture, une citerne
      const L = [
        [0.36, 0.66, 0.24],
        [0.95, 0.72, 0.22],
        [0.86, 0.36, 0.22],
        [0.3, 0.58, 0.34]
      ];
      G.boite(0, -1.2, 0, 17, 1.5, 12.5, [0.44, 0.3, 0.2]);
      L.forEach((c, i) => {
        for (let k = 0; k < 7; k++) G.fut(-6.6 + k * 2.2, 0.2, -4.4 + i * 2.95, 0.95, 0.25, 1.5 + ((k * 7 + i * 3) % 3) * 0.35, 4, c);
      });
      for (let k = 0; k < 7; k++) {
        G.boite(-8.4 + k * 2.8, 0, 6.3, 0.3, 1.9, 0.3, C.bois2);
        G.boite(-8.4 + k * 2.8, 0, -6.3, 0.3, 1.9, 0.3, C.bois2);
      }
      G.boite(0, 1.1, 6.3, 17, 0.3, 0.2, C.bois2);
      G.boite(0, 1.1, -6.3, 17, 0.3, 0.2, C.bois2);
      G.fut(10.6, 0, -3.6, 1.7, 1.7, 4.4, 8, C.bleu);
      G.fut(10.6, 4.4, -3.6, 1.9, 0, 1.2, 8, C.blanc);
    },
    maison(G) {
      // une case créole : galerie, toit rouge, volets lagon
      G.boite(0, -2.2, 0, 17, 3, 13, C.pierre);
      G.boite(0, 0.8, -1.4, 13, 5.2, 8.6, C.creme);
      G.toit(0, 6, -0.4, 18.4, 4.6, 14, 7.5, C.tuile);
      G.boite(0, 0.8, 4.9, 15.6, 0.35, 3.8, C.bois2);
      for (let k = 0; k < 6; k++) G.boite(-7.4 + k * 2.96, 1, 6.5, 0.36, 5.1, 0.36, C.blanc);
      G.boite(-4.6, 2.2, 6.5, 5.6, 0.25, 0.2, C.blanc);
      G.boite(4.6, 2.2, 6.5, 5.6, 0.25, 0.2, C.blanc);
      G.boite(0, 0.9, 2.95, 1.8, 3.6, 0.2, C.lagon);
      [-4.4, 4.4].forEach((x) => {
        G.boite(x, 2, 2.95, 1.7, 2.2, 0.2, C.verre, {lum: 1});
        G.boite(x - 1.35, 1.9, 3, 0.8, 2.4, 0.2, C.lagon);
        G.boite(x + 1.35, 1.9, 3, 0.8, 2.4, 0.2, C.lagon);
      });
      G.boite(6.55, 2, -1.4, 0.2, 2.2, 1.9, C.verre, {lum: 1});
      G.boite(-6.55, 2, -1.4, 0.2, 2.2, 1.9, C.verre, {lum: 1});
      G.boite(0, 7.2, 3.2, 3, 2.1, 3, C.creme);
      G.boite(0, 7.6, 4.75, 1.3, 1.3, 0.15, C.verre, {lum: 1});
      G.pignon(0, 9.3, 3.2, 3.8, 1.5, 3.6, C.tuile, C.creme);
      G.quad([-1.6, 0.9, 6.8], [1.6, 0.9, 6.8], [1.6, -1.6, 9.8], [-1.6, -1.6, 9.8], C.pierre);
    },
    phare(G) {
      G.fut(0, -4, 0, 5.4, 4.6, 5, 10, C.pierre);
      const H = 27,
        b = 6,
        r = (y) => 3.7 - (1.5 * y) / H;
      for (let k = 0; k < b; k++) G.fut(0, 1 + (k * H) / b, 0, r((k * H) / b), r(((k + 1) * H) / b), H / b, 12, k % 2 ? C.rouge : C.blanc);
      [6, 15, 23].forEach((y) => G.boite(0, y, r(y - 1) - 0.1, 0.9, 1.6, 0.3, C.verre, {lum: 1}));
      G.fut(0, H + 1, 0, 3.4, 3.4, 0.7, 12, C.nuit);
      G.fut(0, H + 1.7, 0, 1.75, 1.75, 3, 10, C.verre, {lum: 1});
      G.fut(0, H + 4.7, 0, 2.6, 0.1, 2.4, 10, C.rouge);
      G.fut(0, H + 7, 0, 0.12, 0.12, 1.8, 4, C.nuit);
      G.boite(8, -1.6, 0.6, 7, 5.4, 6, C.blanc);
      G.toit(8, 3.8, 0.6, 8.4, 2.6, 7.4, 3, C.tuile);
      G.boite(8, 0.4, 3.65, 1.4, 1.9, 0.2, C.verre, {lum: 1});
      G.boite(5.9, -0.4, 3.65, 1.1, 2.7, 0.2, C.bleu);
    },
    villa(G) {
      // des volumes blancs, une grande baie, une piscine
      const cl = [0.72, 0.6, 0.46];
      G.boite(0, -3, 0, 30, 3.6, 20, cl);
      G.boite(-3, 0.6, -4, 20, 4.6, 9, C.blanc);
      G.boite(-3, 1, 0.55, 15, 3.4, 0.25, C.verre, {lum: 1});
      G.boite(-3, 5.2, -3.3, 22.5, 0.7, 11.5, C.blanc);
      G.boite(3.2, 5.9, -4.4, 11, 4.1, 7.6, C.blanc);
      G.boite(3.2, 6.5, -0.5, 7.6, 2.8, 0.25, C.verre, {lum: 1});
      G.boite(3.2, 10, -3.9, 13, 0.6, 9.6, C.nuit);
      [-12.2, 6.4].forEach((x) => G.boite(x, 0.6, 1.8, 0.4, 4.6, 0.4, C.blanc));
      G.boite(-3, 0.62, 6, 15, 0.18, 5.2, C.eau, {lum: 0.42});
      G.boite(-3, 0.6, 8.9, 15.8, 0.32, 0.6, C.blanc);
      G.boite(-3, 0.6, 3.2, 15.8, 0.32, 0.6, C.blanc);
      [
        [8.4, 6.4, C.corail],
        [12, 4.2, C.jaune]
      ].forEach((p) => {
        G.fut(p[0], 0.6, p[1], 0.14, 0.14, 3.6, 4, C.blanc);
        G.fut(p[0], 3.9, p[1], 2.5, 0.05, 1.1, 8, p[2]);
        G.boite(p[0], 0.6, p[1] + 1.9, 1.1, 0.7, 2.8, C.blanc);
      });
    },
    village(G) {
      // une église et cinq cases de couleur
      G.boite(0, -3, -2, 8, 11, 14, C.blanc);
      G.pignon(0, 8, -2, 9.4, 4.4, 15, C.tuile, C.blanc);
      G.boite(0, -3, 6.4, 4.4, 17.5, 4.4, C.blanc);
      G.fut(0, 14.5, 6.4, 3.4, 0.05, 5.6, 4, C.tuile);
      G.boite(0, 10, 8.65, 1.5, 2.3, 0.15, C.verre, {lum: 1});
      G.boite(0, 0, 8.65, 1.7, 3, 0.15, C.bois);
      [
        [-13, 5, C.jaune, 0.2],
        [-15, -6, C.lagon, 0],
        [13, 4, C.corail, -0.2],
        [15, -7, C.creme, 0],
        [-3.5, 17, C.bleu, 0.1]
      ].forEach((m) => {
        const x = m[0],
          z = m[1];
        G.boite(x, -3, z, 6.6, 7, 6, m[2]);
        G.toit(x, 4, z, 8, 2.8, 7.4, 3, C.tuile);
        G.boite(x - 1.5, 0.6, z + 3.05, 1.2, 1.5, 0.15, C.verre, {lum: 1});
        G.boite(x + 1.4, -0.2, z + 3.05, 1.3, 2.7, 0.15, C.blanc);
      });
    },
    mat(G) {
      G.fut(0, -2, 0, 1.5, 1.2, 2.6, 6, C.pierre);
      G.fut(0, 0, 0, 0.26, 0.16, 22, 5, C.blanc);
      G.fut(0, 22, 0, 0.42, 0.1, 0.7, 6, C.jaune);
    },
    drapeau(G) {
      for (let k = 0; k < 6; k++) {
        const a = k * 1.35,
          b = a + 1.35,
          h = [0.1, 0.1, -5.1, -5.1],
          c = [1, 1, 1];
        G.quad([a, h[0], 0], [b, h[1], 0], [b, h[2], 0], [a, h[3], 0], c, {genre: 1, vent: [a, b, b, a]});
      }
    },
    voilier(G) {
      const q = (x, y, z, s) => [x, y, z * s],
        K = 6,
        W = (t) => 2.5 * pow(sin(PI * (0.12 + 0.8 * t)), 0.7),
        X = (t) => -7.5 + 15.5 * t;
      for (let k = 0; k < K; k++) {
        const a = k / K,
          b = (k + 1) / K,
          ha = 2 + 0.9 * a * a,
          hb = 2 + 0.9 * b * b;
        [1, -1].forEach((s) => {
          G.quad(
            q(X(a), ha, W(a), s),
            q(X(b), hb, W(b), s),
            q(X(b) * 0.88, -0.9, W(b) * 0.45, s),
            q(X(a) * 0.88, -0.9, W(a) * 0.45, s),
            C.blanc
          );
          G.quad(
            q(X(a), ha - 0.55, W(a) + 0.04, s),
            q(X(b), hb - 0.55, W(b) + 0.04, s),
            q(X(b), hb - 0.95, W(b) + 0.02, s),
            q(X(a), ha - 0.95, W(a) + 0.02, s),
            C.lagon
          );
        });
        G.quad(q(X(a), ha - 0.1, W(a), 1), q(X(b), hb - 0.1, W(b), 1), q(X(b), hb - 0.1, W(b), -1), q(X(a), ha - 0.1, W(a), -1), C.bois2);
      }
      G.fut(0.8, 1.8, 0, 0.22, 0.12, 19, 5, C.nuit);
      G.tri([0.3, 3.6, 0], [0.5, 20, 0], [-7, 3.8, 1.1], C.blanc);
      G.tri([1.2, 3, 0], [1, 18.6, 0], [7.6, 3.2, 0.9], [1, 0.86, 0.72]);
      G.boite(-2.6, 2, 0, 4, 1.1, 2.4, C.blanc);
      G.boite(-2.6, 2.3, 1.22, 2.6, 0.5, 0.05, C.verre, {lum: 1});
    },
    ponton(G) {
      // il part de la plage (z = 0) et avance dans l'eau
      G.boite(0, 1.4, 15, 4.6, 0.5, 46, C.bois2);
      for (let k = 0; k < 6; k++) [-2, 2].forEach((x) => G.boite(x, -4, -4 + k * 8, 0.6, 7.2, 0.6, C.bois));
      G.boite(9, 1.4, 34, 14, 0.5, 5, C.bois2);
      [14, 27, 37].forEach((z) => {
        G.fut(-2.1, 1.8, z, 0.14, 0.14, 3.6, 4, C.nuit);
        G.fut(-2.1, 5.3, z, 0.55, 0.45, 0.8, 6, C.verre, {lum: 1});
      });
      G.boite(13, 1.4, 38.5, 11, 0.5, 9, C.bois2);
      G.boite(13, 1.9, 39, 7.4, 4.2, 6, C.bleu);
      G.pignon(13, 6.1, 39, 8.8, 2.6, 7, C.corail, C.bleu);
      G.boite(12, 1.9, 42.05, 2, 3, 0.15, C.blanc);
      G.boite(15, 3, 42.05, 1.5, 1.4, 0.15, C.verre, {lum: 1});
      [
        [2.6, 2, 9, C.jaune],
        [2.4, 2, 11.4, C.corail],
        [2.6, 3.9, 10, C.lagon]
      ].forEach((p) => G.boite(p[0] - 0.8, p[1] - 0.2, p[2], 2, 1.9, 2, p[3]));
    },
    barque(G) {
      // la saintoise
      const c = [C.jaune, C.lagon],
        K = 4,
        W = (t) => 1.7 * sin(PI * (0.16 + 0.76 * t)),
        X = (t) => -5 + 10 * t;
      for (let k = 0; k < K; k++) {
        const a = k / K,
          b = (k + 1) / K,
          h = (t) => 1.2 + 1.3 * t * t;
        [1, -1].forEach((s) => {
          G.quad(
            [X(a), h(a), W(a) * s],
            [X(b), h(b), W(b) * s],
            [X(b) * 0.85, -0.6, W(b) * 0.4 * s],
            [X(a) * 0.85, -0.6, W(a) * 0.4 * s],
            c[0]
          );
          G.quad(
            [X(a), h(a) + 0.03, (W(a) + 0.06) * s],
            [X(b), h(b) + 0.03, (W(b) + 0.06) * s],
            [X(b), h(b) - 0.4, (W(b) + 0.05) * s],
            [X(a), h(a) - 0.4, (W(a) + 0.05) * s],
            c[1]
          );
        });
        G.quad([X(a), 0.5, W(a) * 0.8], [X(b), 0.5, W(b) * 0.8], [X(b), 0.5, -W(b) * 0.8], [X(a), 0.5, -W(a) * 0.8], C.bois2);
      }
      G.boite(-2, 1, 0, 0.7, 0.3, 2.8, C.bois);
      G.boite(1.4, 1.2, 0, 0.7, 0.3, 2.6, C.bois);
    },
    toi(G) {
      // toi, sur ta plage
      G.boite(-0.42, 0, 0, 0.5, 1.8, 0.6, C.bleu);
      G.boite(0.42, 0, 0, 0.5, 1.8, 0.6, C.bleu);
      G.boite(0, 1.7, 0, 1.6, 2, 0.8, C.corail);
      G.boite(-1.1, 2, 0, 0.42, 1.8, 0.5, [0.45, 0.29, 0.2]);
      G.quad([0.8, 3.7, 0.2], [1.15, 3.4, 0.2], [2.1, 5.2, 0.2], [1.75, 5.4, 0.2], [0.45, 0.29, 0.2]);
      G.fut(0, 3.8, 0, 0.55, 0.6, 1.25, 7, [0.45, 0.29, 0.2]);
      G.fut(0, 4.75, 0, 0.68, 0.35, 0.5, 7, [0.1, 0.08, 0.08]);
    },
    bouee(G) {
      G.fut(0, -0.8, 0, 1.9, 1.9, 1.6, 10, C.rouge);
      G.fut(0, 0.8, 0, 1.4, 0.4, 3.4, 8, C.blanc);
      G.fut(0, 4.2, 0, 0.5, 0.35, 0.8, 6, C.verre, {lum: 1});
    },
    navire(G) {
      // le trois-mâts
      const K = 8,
        W = (t) => 5 * pow(sin(PI * (0.14 + 0.76 * t)), 0.6),
        X = (t) => -20 + 42 * t,
        h = (t) => 5 + 4 * pow(abs(t - 0.45) * 1.8, 2);
      for (let k = 0; k < K; k++) {
        const a = k / K,
          b = (k + 1) / K;
        [1, -1].forEach((s) => {
          G.quad(
            [X(a), h(a), W(a) * s],
            [X(b), h(b), W(b) * s],
            [X(b) * 0.9, -1.5, W(b) * 0.45 * s],
            [X(a) * 0.9, -1.5, W(a) * 0.45 * s],
            C.bois
          );
          G.quad(
            [X(a), h(a), (W(a) + 0.08) * s],
            [X(b), h(b), (W(b) + 0.08) * s],
            [X(b), h(b) - 1.5, (W(b) + 0.06) * s],
            [X(a), h(a) - 1.5, (W(a) + 0.06) * s],
            C.jaune
          );
        });
        G.quad([X(a), h(a) - 1, W(a)], [X(b), h(b) - 1, W(b)], [X(b), h(b) - 1, -W(b)], [X(a), h(a) - 1, -W(a)], C.bois2);
      }
      [
        [-12, 26],
        [0, 34],
        [11, 29]
      ].forEach((m) => {
        G.fut(m[0], 3, 0, 0.5, 0.25, m[1], 6, C.tronc);
        [0, 1, 2].forEach((j) => {
          const y = 9 + j * m[1] * 0.24,
            l = 7.4 - j * 1.6,
            H = m[1] * 0.21;
          G.quad(
            [m[0] + 0.2, y, l],
            [m[0] + 0.2, y, -l],
            [m[0] + 1.3, y + H * 0.5, -l * 0.94],
            [m[0] + 1.3, y + H * 0.5, l * 0.94],
            C.blanc
          );
          G.quad(
            [m[0] + 1.3, y + H * 0.5, l * 0.94],
            [m[0] + 1.3, y + H * 0.5, -l * 0.94],
            [m[0] + 0.2, y + H, -l * 0.86],
            [m[0] + 0.2, y + H, l * 0.86],
            C.blanc
          );
        });
      });
      G.tri([21, 8, 0], [32, 13, 0], [12, 28, 0], C.blanc);
      G.boite(-17, 5, 5.0, 4, 1.2, 0.2, C.verre, {lum: 1});
    },
    oiseau(G) {
      [1, -1].forEach((s) => {
        G.tri([0.8, 0, 0], [-0.7, 0, 0], [-0.2, 0.7, 2.1 * s], [1, 1, 1], {genre: 2, vent: [0, 0, 1]});
        G.tri([0.5, 0.45, 1.5 * s], [-0.5, 0.5, 1.6 * s], [-1.1, 0.35, 4.4 * s], [0.82, 0.86, 0.9], {genre: 2, vent: [0.8, 0.8, 2]});
      });
      G.fut(0, -0.35, 0, 0.4, 0.1, 0.7, 4, [1, 1, 1]);
    }
  };
  window.RELIEF = {
    fabrique,
    terrain,
    atelier,
    OBJETS,
    C,
    TAILLE,
    HAUT,
    RAYON,
    hauteurDe,
    bruit,
    fbm,
    alea: (g) => {
      let q = (g * 7919 + 13) >>> 0;
      return () => {
        q = (q * 1664525 + 1013904223) >>> 0;
        return q / 4294967296;
      };
    },
    SECTEURS,
    ANNEAUX
  };
})();
