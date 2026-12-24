'use strict';
/* La table du capitaine : un parchemin qui se déroule sur le bois, des îles en relief, de la brume en couches, du laiton et de l'or,
   éclairés par le vrai soleil à travers une fenêtre, ou par une lanterne la nuit (WebGL 1, sans bibliothèque).
   TABLE.feuille(iles, L, H) sculpte le papier ; TABLE.creer(canvas, feuille, dessin) rend de quoi peindre une image. */
(function () {
  const R = window.RELIEF,
    S = window.SCENE;
  if (!R || !S) return;
  const {sin, cos, tan, sqrt, hypot, max, min, PI, round, floor, abs, pow} = Math,
    {mul, regard, persp, plate, nrm} = S,
    {fbm, bruit} = R;
  const MAX = 32,
    OMBRE = 1024;

  /* ---------- le papier : chaque île est un champ de hauteurs dont le sommet vaut exactement 1 ---------- */
  function feuille(iles, L, H) {
    const F = sculpter(iles, L, H);
    for (;;) {
      const r = F.next();
      if (r.done) return r.value;
    }
  }
  // la même feuille, île par île : un geste peut passer entre deux
  function* sculpter(iles, L, H) {
    const pas = sqrt((L * H) / 45000),
      nx = round(L / pas) + 1,
      nz = round(H / pas) + 1,
      n = nx * nz,
      dx = L / (nx - 1),
      dz = H / (nz - 1);
    const D = new Float32Array(n).fill(-99),
      A = new Float32Array(n),
      Q = new Uint8Array(n);
    for (const [k, q] of iles.entries()) {
      yield;
      const g = q.graine,
        r = q.r,
        f = 2.3 / r,
        ox = r * 0.26 * cos(g * 2.4),
        oz = r * 0.22 * sin(g * 2.4),
        po = r * 1.5 + 9,
        i0 = max(0, floor((q.x - po + L / 2) / dx)),
        i1 = min(nx - 1, floor((q.x + po + L / 2) / dx)),
        j0 = max(0, floor((q.z - po + H / 2) / dz)),
        j1 = min(nz - 1, floor((q.z + po + H / 2) / dz)),
        V = [];
      let som = 0,
        vs = -1;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const X = -L / 2 + i * dx - q.x,
            Z = -H / 2 + j * dz - q.z,
            l = hypot(X, Z) || 1e-4;
          if (l > po) continue;
          const c = X / l,
            s = Z / l;
          const rive = r * (1 + 0.4 * fbm(c * 1.15 + g * 3.7, s * 1.15 - g * 2.3, 3)),
            d = rive - l + min(1, l / r) * 0.42 * r * 0.35 * fbm(X * f * 1.5 + g * 7, Z * f * 1.5 - g * 3, 3),
            v = j * nx + i;
          if (d <= D[v]) continue;
          D[v] = d;
          Q[v] = k;
          A[v] = 0;
          if (d <= 0) continue;
          const rs = hypot(X - ox, Z - oz),
            t = d / (d + rs),
            crete = 1 - min(1, abs(fbm(X * f * 1.25 + g * 5, Z * f * 1.25 + g * 2, 3)) * 2.1),
            h = (0.06 * min(1, t * 9) + 0.94 * pow(t, 1.16)) * (0.7 + 0.3 * (crete * (1 - t) + t));
          A[v] = h;
          V.push(v);
          if (h > som) {
            som = h;
            vs = v;
          }
        }
      V.forEach((v) => {
        if (Q[v] === k) A[v] /= som;
      });
      q.sx = -L / 2 + (vs % nx) * dx;
      q.sz = -H / 2 + floor(vs / nx) * dz;
    }
    yield;
    for (let v = 0; v < n; v++)
      if (D[v] < -98) {
        const x = -L / 2 + (v % nx) * dx,
          z = -H / 2 + floor(v / nx) * dz;
        iles.forEach((q, k) => {
          const d = q.r - hypot(x - q.x, z - q.z);
          if (d > D[v]) {
            D[v] = d;
            Q[v] = k;
          }
        });
      } // au large : la distance suffit
    yield;
    const F = new Float32Array(n * 7),
      haut = (i, j, k) => {
        const v = j * nx + i;
        return Q[v] === k ? A[v] : 0;
      };
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const v = j * nx + i,
          o = v * 7,
          k = Q[v];
        let x = -L / 2 + i * dx,
          z = -H / 2 + j * dz; // le bord du parchemin est irrégulier, avec deux ou trois accrocs
        const b = (a, u) => {
          const q = bruit(a * 0.23 + u, u * 9.1);
          return 0.55 * fbm(a * 0.5 + u * 3, u * 5, 3) + (q > 0.3 ? (q - 0.3) * 7 : 0);
        };
        if (i === 0) x += max(-0.3, b(z, 1));
        if (i === nx - 1) x -= max(-0.3, b(z, 2));
        if (j === 0) z += max(-0.3, b(x, 3));
        if (j === nz - 1) z -= max(-0.3, b(x, 4));
        F[o] = x;
        F[o + 1] = z;
        F[o + 2] = D[v];
        F[o + 3] = A[v];
        F[o + 6] = k;
        if (A[v] > 0 || D[v] > -1) {
          F[o + 4] = (haut(min(nx - 1, i + 1), j, k) - haut(max(0, i - 1), j, k)) / (2 * dx);
          F[o + 5] = (haut(i, min(nz - 1, j + 1), k) - haut(i, max(0, j - 1), k)) / (2 * dz);
        }
      }
    const I = new Uint16Array((nx - 1) * (nz - 1) * 6);
    let t = 0;
    for (let j = 0; j < nz - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i,
          b = a + 1,
          c = a + nx,
          d = c + 1;
        if ((i + j) & 1) {
          I[t++] = a;
          I[t++] = c;
          I[t++] = b;
          I[t++] = b;
          I[t++] = c;
          I[t++] = d;
        } else {
          I[t++] = a;
          I[t++] = c;
          I[t++] = d;
          I[t++] = a;
          I[t++] = d;
          I[t++] = b;
        }
      }
    const lire = (x, z) => {
      // l'île et la hauteur (0 à 1) sous un point, lissées
      const u = (x + L / 2) / dx,
        w = (z + H / 2) / dz,
        i = floor(u),
        j = floor(w);
      if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return null;
      const a = u - i,
        b = w - j,
        v = j * nx + i,
        m = (T) => (T[v] * (1 - a) + T[v + 1] * a) * (1 - b) + (T[v + nx] * (1 - a) + T[v + nx + 1] * a) * b;
      return {k: Q[a + b > 1 ? v + nx + 1 : v], d: m(D), h: m(A)};
    };
    return {L, H, nx, nz, n, F, I, D, A, Q, lire, iles};
  }

  /* ---------- les objets : ceux de l'île, et des pièces tournées au tour, lisses ---------- */
  const LAITON = [0.86, 0.62, 0.27],
    OR = [1, 0.78, 0.3],
    IVOIRE = [0.95, 0.89, 0.74],
    NOIR = [0.1, 0.08, 0.07];
  function atelier() {
    const G = R.atelier(),
      O = R.OBJETS,
      P = [],
      M = {},
      D = [];
    let debut = 0; // P : sommets des pièces tournées
    const pt = (p, n, c, g, l) => P.push([p, n, c, g || 0, l || 0]);
    const tour = (x, y, z, pr, seg, c, g, l) => {
      for (let k = 0; k < pr.length - 1; k++) {
        const a = pr[k],
          b = pr[k + 1],
          dr = b[0] - a[0],
          dy = b[1] - a[1],
          q = hypot(dr, dy) || 1,
          nr = dy / q,
          ny = -dr / q;
        for (let i = 0; i < seg; i++) {
          const u = (i / seg) * 2 * PI,
            v = ((i + 1) / seg) * 2 * PI,
            A = (r, h, t) => [
              [x + r[0] * sin(t), y + r[1], z + r[0] * cos(t)],
              [nr * sin(t), ny, nr * cos(t)]
            ],
            p1 = A(a, 0, u),
            p2 = A(a, 0, v),
            p3 = A(b, 0, v),
            p4 = A(b, 0, u);
          [p1, p2, p3, p1, p3, p4].forEach((s) => pt(s[0], s[1], c, g, l));
        }
      }
    };
    const tri = (a, b, c, col, g, l) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        n = nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
      [a, b, c].forEach((p) => pt(p, n, col, g, l));
    };
    const modele = (nom, f) => {
      const a = P.length;
      f();
      D.push([nom, a, P.length - a]);
    };
    // de l'atelier de l'île : le trois-mâts et ce qui dit de quel monde vient une piste
    const G0 = (nom, f) => {
        const a = G.nombre();
        G.poser(0, 0, 0, 0, 1, 0);
        f(G);
        M[nom] = [a, G.nombre() - a];
      },
      C = R.C,
      pierre = [0.93, 0.89, 0.8],
      ombre = [0.74, 0.66, 0.54];
    G0('navire', (g) => O.navire(g));
    G0('logement', (g) => O.maison(g));
    G0('aides', (g) => O.phare(g));
    G0('banque', (g) => {
      g.boite(0, 0, 0, 20, 1.6, 14, pierre);
      g.boite(0, 1.6, 0, 17.5, 1.4, 11.5, pierre);
      [-7, -2.4, 2.4, 7].forEach((x) => {
        g.fut(x, 3, 4.4, 1.1, 0.9, 8, 8, pierre);
        g.fut(x, 3, -4.4, 1.1, 0.9, 8, 8, ombre);
      });
      g.boite(0, 3, 0, 11, 8, 6, ombre);
      g.boite(0, 11, 0, 17.5, 1.6, 11.5, pierre);
      g.quad([-9.4, 12.6, 6.2], [9.4, 12.6, 6.2], [0, 17.6, 6.2], [0, 17.6, 6.2], pierre);
      g.quad([9.4, 12.6, -6.2], [-9.4, 12.6, -6.2], [0, 17.6, -6.2], [0, 17.6, -6.2], pierre);
      g.quad([-9.4, 12.6, 6.2], [0, 17.6, 6.2], [0, 17.6, -6.2], [-9.4, 12.6, -6.2], C.tuile);
      g.quad([9.4, 12.6, -6.2], [0, 17.6, -6.2], [0, 17.6, 6.2], [9.4, 12.6, 6.2], C.tuile);
    });
    G0('telephone', (g) => {
      g.fut(0, 0, 0, 3.6, 3, 1.4, 8, C.pierre);
      g.fut(0, 1.4, 0, 0.9, 0.35, 24, 6, C.rouge);
      g.fut(0, 8, 0, 0.95, 0.85, 3, 6, C.blanc);
      g.fut(0, 15, 0, 0.75, 0.62, 3, 6, C.blanc);
      [
        [0, 21],
        [2.1, 21],
        [4.2, 21]
      ].forEach((q) => {
        const a = q[0];
        g.boite(3 * sin(a), 18, 3 * cos(a), 1.3, 5.5, 1.3, C.blanc);
      });
      g.fut(0, 25.4, 0, 0.8, 0.8, 1, 6, C.rouge, {lum: 1});
    });
    G0('voiture', (g) => {
      g.boite(0, 1.5, 0, 17, 3.6, 7.6, C.corail);
      g.boite(-0.8, 5.1, 0, 9.4, 3.2, 6.6, C.creme);
      g.boite(-0.8, 5.5, 3.35, 7.6, 2, 0.1, C.nuit);
      g.boite(-0.8, 5.5, -3.35, 7.6, 2, 0.1, C.nuit);
      g.boite(8.55, 2.8, 2.2, 0.2, 1.2, 1.6, C.verre, {lum: 1});
      g.boite(8.55, 2.8, -2.2, 0.2, 1.2, 1.6, C.verre, {lum: 1});
      [
        [-5.2, 3.7],
        [5.2, 3.7],
        [-5.2, -3.7],
        [5.2, -3.7]
      ].forEach((p) => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * 2 * PI,
            b = ((i + 1) / 8) * 2 * PI,
            z = p[1] + (p[1] > 0 ? 0.6 : -0.6);
          g.tri([p[0], 1.8, z], [p[0] + 1.8 * cos(a), 1.8 + 1.8 * sin(a), z], [p[0] + 1.8 * cos(b), 1.8 + 1.8 * sin(b), z], C.nuit);
          g.quad(
            [p[0] + 1.8 * cos(a), 1.8 + 1.8 * sin(a), z],
            [p[0] + 1.8 * cos(a), 1.8 + 1.8 * sin(a), 0.2 * p[1]],
            [p[0] + 1.8 * cos(b), 1.8 + 1.8 * sin(b), 0.2 * p[1]],
            [p[0] + 1.8 * cos(b), 1.8 + 1.8 * sin(b), z],
            C.nuit
          );
        }
      });
    });
    G0('abonnement', (g) => {
      const n = C.nuit;
      [
        [-4, 3],
        [6, 5]
      ].forEach((p) => {
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 2 * PI,
            b = ((i + 1) / 9) * 2 * PI,
            q = (t, z) => [p[0] + 3.4 * cos(t), p[1] + 2.5 * sin(t) + 0.5 * cos(t), z];
          g.tri([p[0], p[1], 1.3], q(a, 1.3), q(b, 1.3), n);
          g.tri([p[0], p[1], -1.3], q(b, -1.3), q(a, -1.3), n);
          g.quad(q(a, 1.3), q(a, -1.3), q(b, -1.3), q(b, 1.3), n);
        }
        g.boite(p[0] + 2.8, p[1], 0, 1.1, 15, 1.4, n);
      });
      g.quad([-1.7, 14.4, 0.8], [9.4, 16.6, 0.8], [9.4, 20.4, 0.8], [-1.7, 18.2, 0.8], C.lagon);
      g.quad([9.4, 16.6, -0.8], [-1.7, 14.4, -0.8], [-1.7, 18.2, -0.8], [9.4, 20.4, -0.8], C.lagon);
      g.quad([-1.7, 18.2, 0.8], [9.4, 20.4, 0.8], [9.4, 20.4, -0.8], [-1.7, 18.2, -0.8], C.lagon);
    });
    G0('rh', (g) => {
      g.boite(0, 0, 0, 15, 1.4, 13, ombre);
      g.boite(-2.2, 1.4, 0, 8, 20, 8.4, C.bleu);
      g.boite(4.2, 1.4, 0.6, 5.4, 12, 7, pierre);
      for (let k = 0; k < 5; k++) {
        [-4.2, -2.2, -0.2].forEach((x) => g.boite(x, 4 + k * 3.4, 4.25, 1.2, 1.9, 0.15, C.verre, {lum: k % 2 ? 1 : 0.5}));
        if (k < 3) [3.2, 5.2].forEach((x) => g.boite(x, 3.4 + k * 3.4, 4.15, 1.1, 1.8, 0.15, C.verre, {lum: 1}));
      }
      g.boite(-2.2, 21.4, 0, 8.8, 0.8, 9.2, C.blanc);
    });
    G0('fanion', (g) => {
      g.fut(0, -1, 0, 0.42, 0.24, 15, 6, C.blanc);
      g.fut(0, 14, 0, 0.7, 0.2, 0.9, 6, C.jaune);
      for (let k = 0; k < 5; k++) {
        const a = k * 1.7,
          b = a + 1.7,
          h = (t) => 2.6 * (1 - (t / 8.5) * 0.92);
        g.quad([a, 11 + h(a), 0], [b, 11 + h(b), 0], [b, 11 - h(b), 0], [a, 11 - h(a), 0], [1, 1, 1], {genre: 1, vent: [a, b, b, a]});
      }
    });
    // du laiton, de l'or et de l'acier
    modele('piece', () => {
      tour(
        0,
        0,
        0,
        [
          [0.98, 0],
          [1.04, 0.05],
          [1.04, 0.19],
          [0.98, 0.24],
          [0.84, 0.24],
          [0.82, 0.2],
          [0, 0.2]
        ],
        22,
        OR,
        3
      );
    });
    modele('boussole', () => {
      tour(
        0,
        0,
        0,
        [
          [4.6, 0],
          [5.0, 0.18],
          [5.15, 0.7],
          [5.0, 1.35],
          [4.85, 1.5],
          [4.5, 1.5],
          [4.4, 1.12]
        ],
        56,
        LAITON,
        3
      );
      tour(
        0,
        0,
        0,
        [
          [4.42, 1.12],
          [0, 1.12]
        ],
        56,
        IVOIRE,
        0
      );
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * 2 * PI,
          l = k % 16 === 0 ? 0.8 : k % 8 === 0 ? 0.6 : 0.3,
          w = k % 8 === 0 ? 0.055 : 0.03,
          r1 = 4.22,
          r0 = r1 - l,
          c = cos(a),
          s = sin(a),
          q = (r, e) => [s * r + c * e, 1.15, c * r - s * e];
        tri(q(r0, -w), q(r0, w), q(r1, w), NOIR);
        tri(q(r0, -w), q(r1, w), q(r1, -w), NOIR);
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 2 * PI,
          l = k % 2 ? 1.9 : 3.0,
          w = 0.55,
          c = cos(a),
          s = sin(a),
          pte = [s * l, 1.17, c * l],
          g = [s * w * 0.7 + c * w * 0.7, 1.17, c * w * 0.7 - s * w * 0.7],
          d = [s * w * 0.7 - c * w * 0.7, 1.17, c * w * 0.7 + s * w * 0.7],
          o = [0, 1.17, 0];
        tri(o, g, pte, k % 2 ? [0.55, 0.2, 0.14] : [0.16, 0.3, 0.42]);
        tri(o, pte, d, k % 2 ? [0.8, 0.62, 0.5] : [0.72, 0.74, 0.7]);
      }
      const F = 26;
      for (let i = 0; i < F; i++) {
        const u = (i / F) * 2 * PI,
          v = ((i + 1) / F) * 2 * PI,
          N = 8;
        for (let j = 0; j < N; j++) {
          const a = (j / N) * 2 * PI,
            b = ((j + 1) / N) * 2 * PI,
            q = (t, e) => {
              const r = 1.15 + 0.19 * cos(e);
              return [
                [r * sin(t), 0.75 + 0.19 * sin(e), -6.15 + r * cos(t)],
                [cos(e) * sin(t), sin(e), cos(e) * cos(t)]
              ];
            };
          [
            [u, a],
            [v, a],
            [v, b],
            [u, a],
            [v, b],
            [u, b]
          ].forEach((e) => {
            const s = q(e[0], e[1]);
            pt(s[0], s[1], LAITON, 3);
          });
        }
      }
    });
    modele('aiguille', () => {
      const h = 1.52,
        r = [0.8, 0.16, 0.12],
        b = [0.22, 0.26, 0.34];
      tri([-0.42, h, 0], [0.42, h, 0], [0, h + 0.05, 3.5], r, 0);
      tri([0.42, h, 0], [-0.42, h, 0], [0, h + 0.05, -3.5], b, 3);
      tour(
        0,
        0,
        0,
        [
          [0.36, h],
          [0.36, h + 0.16],
          [0.1, h + 0.28],
          [0, h + 0.28]
        ],
        16,
        LAITON,
        3
      );
    });
    modele('lanterne', () => {
      tour(
        0,
        0,
        0,
        [
          [3.5, 0],
          [3.7, 0.35],
          [3.5, 1.1],
          [2.3, 1.5],
          [2.1, 2]
        ],
        40,
        LAITON,
        3
      );
      tour(
        0,
        0,
        0,
        [
          [2.1, 7.4],
          [2.7, 7.6],
          [2.7, 8],
          [1.5, 9.4],
          [0.8, 9.9],
          [0.8, 10.6],
          [0, 10.8]
        ],
        40,
        LAITON,
        3
      );
      for (let k = 0; k < 4; k++) {
        const a = (k * PI) / 2 + 0.6;
        tour(
          2.55 * sin(a),
          0,
          2.55 * cos(a),
          [
            [0.13, 1.6],
            [0.13, 7.6]
          ],
          8,
          LAITON,
          3
        );
      }
      tour(
        0,
        0,
        0,
        [
          [0.62, 2],
          [0.62, 2.9],
          [0, 2.9]
        ],
        14,
        LAITON,
        3
      );
      tour(
        0,
        0,
        0,
        [
          [0.05, 2.9],
          [0.46, 3.5],
          [0.4, 4.1],
          [0.16, 4.9],
          [0, 5.5]
        ],
        14,
        [1, 0.72, 0.3],
        5,
        1
      );
    });
    modele('verre', () => {
      tour(
        0,
        0,
        0,
        [
          [2.1, 2],
          [2.42, 3.3],
          [2.42, 5.9],
          [2.1, 7.4]
        ],
        36,
        [0.85, 0.92, 0.95],
        6,
        0.3
      );
    });
    modele('encrier', () => {
      tour(
        0,
        0,
        0,
        [
          [2.4, 0],
          [2.6, 0.3],
          [2.6, 1.9],
          [2.1, 2.5],
          [1.2, 2.7],
          [1.1, 3.4],
          [1.35, 3.6],
          [1.35, 3.9],
          [1.0, 3.9],
          [0.9, 3.3],
          [0, 3.3]
        ],
        34,
        [0.13, 0.16, 0.24],
        4
      );
    });
    modele('plume', () => {
      const K = 22,
        q = (t) => {
          const s = t * 15;
          return [1.1 * t * t * 5.2 - 0.2, 3.1 + s * 0.8, -s * 0.52];
        },
        w = (t) => (t < 0.2 ? 0.09 : 1.55 * pow(sin(PI * min(1, (t - 0.16) / 0.9)), 0.62));
      for (let k = 0; k < K; k++) {
        const a = k / K,
          b = (k + 1) / K,
          p = q(a),
          r = q(b),
          wa = w(a),
          wb = w(b),
          dec = k % 5 === 4 ? 0.7 : 1,
          col = [0.92 - 0.1 * a, 0.9 - 0.12 * a, 0.84 - 0.1 * a],
          cs = [0.8, 0.74, 0.62];
        [1, -1].forEach((s) => {
          const e = (x, l) => [x[0] + s * l * 0.86, x[1] - abs(l) * 0.16, x[2] - l * 0.62];
          tri(p, r, e(r, wb * dec * (s < 0 ? 0.7 : 1)), s > 0 ? col : cs, 4);
          tri(p, e(r, wb * dec * (s < 0 ? 0.7 : 1)), e(p, wa * (s < 0 ? 0.7 : 1)), s > 0 ? col : cs, 4);
        });
      }
    });
    // tout dans un seul tampon, au format de l'atelier (40 octets par sommet)
    const n0 = G.nombre(),
      T = R.TAILLE,
      buf = new Uint8Array((n0 + P.length) * T);
    buf.set(G.donnees(), 0);
    const F = new Float32Array(buf.buffer),
      I8 = new Int8Array(buf.buffer);
    debut = n0;
    P.forEach((v, i) => {
      const k = (n0 + i) * T,
        f = k / 4;
      F[f + 3] = 0;
      F[f + 4] = v[0][0];
      F[f + 5] = v[0][1];
      F[f + 6] = v[0][2];
      for (let j = 0; j < 3; j++) {
        I8[k + 32 + j] = round(v[1][j] * 127);
        buf[k + 36 + j] = v[2][j] * 255;
      }
      I8[k + 35] = v[3];
      buf[k + 39] = v[4] * 255;
    });
    D.forEach((d) => {
      M[d[0]] = [debut + d[1], d[2]];
    });
    return {donnees: buf, modeles: M};
  }

  /* ---------- les programmes ---------- */
  const COMMUN = `precision highp float;
uniform vec3 uO,uL,uD,amb,uLa,uLc;uniform vec4 fen;uniform float T,omb,jour,sombre;uniform sampler2D N,OMB;varying vec4 vO;
float dep(vec2 u){return dot(texture2D(OMB,u),vec4(1.,1./255.,1./65025.,1./16581375.));}
float ombre(float ndl){if(omb<.5)return 1.;vec3 o=vO.xyz/vO.w*.5+.5;if(o.x<.01||o.x>.99||o.y<.01||o.y>.99||o.z>.999)return 1.;
 float p=1.25/${OMBRE}.;o.z-=mix(.00035,.0016,jour)*(1.+2.6*(1.-ndl));
 return (step(o.z,dep(o.xy+p*vec2(-.9,-.35)))+step(o.z,dep(o.xy+p*vec2(.35,-.9)))+step(o.z,dep(o.xy+p*vec2(.9,.35)))+step(o.z,dep(o.xy+p*vec2(-.35,.9)))+step(o.z,dep(o.xy)))*.2;}
float vitres(vec3 P){ // la lumière du soleil passe par une fenêtre à petits carreaux
 vec2 q=P.xz-uD.xz/max(uD.y,.12)*P.y;float a=(q.x-q.y*fen.x-fen.y)/19.,b=(q.y-fen.z)/27.;float e=.075;
 float v=(1.-smoothstep(.5-e,.5,abs(fract(a)-.5)))*(1.-smoothstep(.5-e,.5,abs(fract(b)-.5)));
 return smoothstep(-.02,.10,a)*(1.-smoothstep(3.90,4.02,a))*smoothstep(-.02,.08,b)*(1.-smoothstep(3.92,4.02,b))*mix(.42,1.,v);}
vec3 lampe(vec3 P,vec3 n,float s){vec3 l=uLa-P;float d=dot(l,l);l/=sqrt(d);return uLc*(max(dot(n,l),0.)*s+.05)/(1.+d*.00042);}
vec3 eclairer(vec3 P,vec3 n){float nd=max(dot(n,uD),0.);vec3 l=normalize(uLa-P);float s=ombre(jour>.5?nd:max(dot(n,l),0.));
 return uL*nd*(jour>.5?s:1.)*vitres(P)+amb*(.66+.34*n.y)+lampe(P,n,jour>.5?1.:s);}
vec3 pelli(vec3 x){x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);return clamp(mix(vec3(dot(x,vec3(.3,.59,.11))),x,1.24),0.,1.);} // une courbe de pellicule : rien n'est brûlé
vec3 fondu(vec3 c,vec3 P){float r=length((P.xz-vec2(0.,4.))*vec2(1.,.92));c*=mix(1.,.10,smoothstep(sombre,sombre*2.5,r));return pelli(c);}
float grain(){return (texture2D(N,gl_FragCoord.xy/256.+fract(T*7.13)).a-.5)*.014;}
`;
  const VTAB =
    'attribute vec2 a;uniform mat4 VP,LP;varying vec3 vP;varying vec4 vO;void main(){vP=vec3(a.x,-.06,a.y);vO=LP*vec4(vP,1.);gl_Position=VP*vec4(vP,1.);}';
  const FTAB =
    COMMUN +
    `varying vec3 vP;
void main(){vec2 p=vP.xz;float pl=floor(p.x/12.5+.31),fx=fract(p.x/12.5+.31);vec2 q=vec2(p.x*.030+pl*.37,p.y*.0040+pl*.21);
 float g=texture2D(N,q*vec2(2.6,1.)).r,f=texture2D(N,vec2(p.x*.42,p.y*.011)+pl*.3).g,h=texture2D(N,vec2(p.x*1.3,p.y*.03)).r;
 float an=.5+.5*sin((g*7.+p.x*.42+pl)*6.283);vec3 c=mix(vec3(.17,.082,.042),vec3(.43,.235,.118),clamp(an*.42+f*.62-.05,0.,1.));c*=(.80+.34*fract(pl*.618+.2))*(.88+.24*h);
 float j=smoothstep(0.,.016,fx)*(1.-smoothstep(.984,1.,fx));c*=mix(.22,1.,j);
 vec3 n=normalize(vec3((f-.5)*.16+(j-1.)*.25*sign(fx-.5),1.,(g-.5)*.05)),V=normalize(uO-vP);vec3 li=eclairer(vP,n);vec3 k=c*li;
 vec3 r=reflect(-V,n);float s=ombre(1.);k+=uL*vitres(vP)*(jour>.5?s:1.)*pow(max(dot(r,uD),0.),26.)*.34;vec3 l=uLa-vP;float d=dot(l,l);k+=uLc*(jour>.5?1.:s)*pow(max(dot(r,l/sqrt(d)),0.),34.)*.55/(1.+d*.0006);
 k+=amb*.10*pow(1.-max(dot(n,V),0.),3.);gl_FragColor=vec4(fondu(k,vP)+grain(),1.);}`;
  const VPAP = `attribute vec4 aP;attribute vec3 aG;uniform mat4 VP,LP;uniform vec4 uI[${MAX}];uniform vec4 uR;uniform vec2 uF;
varying vec3 vP,vN,vU;varying vec4 vO,vF;
void main(){vec4 I=uI[int(aG.z+.5)];float y=I.x*aP.w;vec3 n=vec3(-aG.x*I.x,1.,-aG.y*I.x);
 vec2 q=aP.xy/uF,b=max(abs(q)-.80,0.)*5.,sg=sign(q);y+=(b.x*b.x*.45+b.y*b.y*.40+b.x*b.y*2.4)*uR.w;n.xz-=sg*vec2(.90*b.x+2.4*b.y,.80*b.y+2.4*b.x)*5./uF*uR.w;
 vec3 P=vec3(aP.x,y,aP.y);float zf=uF.y-uR.x,u=zf-aP.y;
 if(u>0.){float f=u/uR.y,r=uR.y*(1.-.030*min(f,14.));P=vec3(aP.x,uR.y-r*cos(f)+y*exp(-u*2.),zf-r*sin(f));n=vec3(0.,cos(f),sin(f));}
 vP=P;vN=n;vF=vec4(aP.z,I.x*aP.w,I.y,I.z);vU=vec3(aP.xy,I.w);vO=LP*vec4(P,1.);gl_Position=VP*vec4(P,1.);}`;
  const FPAP =
    `#extension GL_OES_standard_derivatives : enable
` +
    COMMUN +
    `uniform sampler2D C;uniform vec2 uF;uniform vec4 croix;uniform float pas,encre,pix;uniform vec2 port;varying vec3 vP,vN,vU;varying vec4 vF;
#ifdef GL_OES_standard_derivatives
#define FW(x) fwidth(x)
#else
#define FW(x) (pix*length(uO-vP)*1.5)
#endif
vec3 teinte(float e){ // le lavis, du rivage aux neiges : une couleur par tranche de 50 €
 vec3 a=mix(vec3(.62,.80,.44),vec3(.88,.82,.40),smoothstep(0.,2.6,e));a=mix(a,vec3(.94,.60,.31),smoothstep(2.,6.5,e));a=mix(a,vec3(.68,.41,.32),smoothstep(6.,11.,e));return mix(a,vec3(1.04,1.03,1.02),smoothstep(13.,16.5,e));}
void main(){vec3 V=normalize(uO-vP),n=normalize(vN);bool dos=dot(n,V)<0.;if(dos)n=-n;vec2 p=vU.xy;
 vec4 a=texture2D(N,p*.013),b=texture2D(N,p*.052+.2),c=texture2D(N,p*.23);
 vec3 k=mix(vec3(.835,.690,.455),vec3(.965,.880,.690),smoothstep(.22,.78,a.r*.52+b.g*.30+c.r*.18));k*=.965+.07*texture2D(N,vec2(p.x*.85,p.y*.10)).r;k*=1.-.16*smoothstep(.62,.80,b.r)*smoothstep(.5,.75,a.g);
 vec2 br=uF-abs(p);float bo=min(br.x,br.y)+(b.r-.5)*3.4;k=mix(k*vec3(.50,.36,.22),k,smoothstep(-.4,4.6,bo));
 // le papier a été plié en trois et en quatre : le pli s'use et accroche la lumière
 vec2 pl=vec2(abs(p.x-uF.x*.34*sign(p.x)),min(abs(p.y),abs(abs(p.y)-uF.y*.5)));vec2 us=(1.-smoothstep(.0,.34,pl))*(.45+.55*b.g);float plat=1.-smoothstep(.0,.35,vF.y);k=mix(k,k*1.10+.02,max(us.x,us.y)*.55*plat);n.x+=.16*us.x*sign(p.x-uF.x*.34*sign(p.x))*plat;n.z+=.16*us.y*plat;
 n=normalize(n+vec3(c.r-.5,0.,c.g-.5)*.12);
 if(!dos){
  float e=smoothstep(0.,1.,(encre-length(p-port))/8.+(b.g-.5)*1.5),d=vF.x,y=vF.y,inc=vU.z,pale=vF.w;vec3 ink=vec3(.235,.130,.075);
  // la mer : un lavis bleu qui s'accroche aux côtes, et des ondes gravées qui s'éloignent
  float m=(1.-smoothstep(-.10,.0,d));vec3 eau=k*vec3(.60,.80,.82);k=mix(k,eau,m*e*(.16+.10*b.r+.62*exp(min(d,0.)*.52))*(1.-.45*pale));
  float s=pow(max(-d,0.),.74)*1.62,w=FW(s),on=abs(fract(s-T*.045)-.5)*2.;float li=smoothstep(1.-min(.9,w*2.4),1.,on)*exp(min(d,0.)*.56)*step(.02,-d);k=mix(k,ink,li*e*.50*(1.-.6*pale)*(1.-inc*.5));
  // la terre : un lavis par tranche, une courbe tous les 50 €, plus grasse tous les 250 €
  float u=y/pas,t=smoothstep(.0,.05,d);vec3 te=teinte(floor(u)+.35*fract(u));te=mix(te,vec3(.93,.88,.76),max(pale*.80,inc));k=mix(k,k*te*mix(vec3(1.),vec3(.95)+.13*c.r,.9),t*e);
  float wu=FW(u),q=abs(fract(u+.5)-.5)/max(wu,1e-4),co=(1.-smoothstep(.45,1.35,q))*step(.5,u)*(1.-smoothstep(.26,.62,wu));float w5=wu*.2,q5=abs(fract(u*.2+.5)-.5)/max(w5,1e-4);co=max(co*.62,(1.-smoothstep(.9,2.1,q5))*step(2.5,u)*.90);k=mix(k,ink,co*t*e*(1.-.7*pale));
  // hachures d'une terre inconnue
  if(inc>.01){float h=abs(fract((p.x+p.y)*.62)-.5)*2.,wh=FW((p.x+p.y)*.62)*2.;k=mix(k,ink,smoothstep(1.-.16-wh,1.-.16+wh,h)*t*e*inc*.42);}
  // l'or posé sur une île dont l'argent est arrivé
  float or=vF.z*t;vec3 r=reflect(-V,n);if(or>.01)k=mix(k,vec3(1.,.76,.28)*(.72+.35*b.g)+vec3(1.,.8,.45)*pow(max(r.y,0.),6.)*.5,or*.86);
  // le trait de côte : une plume qui appuie plus ou moins fort
  float wd=FW(d),ep=max(.050+.055*c.g,wd*.75),cote=1.-smoothstep(ep,ep+wd*1.1,abs(d));if(inc>.5)cote*=step(.42,fract((p.x-p.y)*.55));k=mix(k,ink,cote*e*mix(.92,.40,pale));
  // ce qui est dessiné à plat : cadre, vents, noms des mers
  vec4 g=texture2D(C,p/uF*.5+.5);k=mix(k,k*g.rgb,g.a*e*(1.-t)*(.80+.30*c.r));
  // la croix rouge
  if(croix.w>.01){vec2 x=p-croix.xy;x=vec2(x.x+x.y,x.y-x.x)*.7071/croix.z;float r1=.15+.05*(b.g-.5)+.04*sin(x.x*5.),r2=.15+.05*(c.r-.5)+.04*sin(x.y*4.+1.);float z=max((1.-smoothstep(r1,r1+.05,abs(x.y)))*step(abs(x.x),1.),(1.-smoothstep(r2,r2+.05,abs(x.x)))*step(abs(x.y),1.));k=mix(k,vec3(.70,.10,.07),z*croix.w*(.82+.25*c.g)*.94);}
 }else k*=.80;
 vec3 li=eclairer(vP,n);gl_FragColor=vec4(fondu(k*li,vP)+grain(),1.);}`;
  const VOBJ = `attribute vec4 aP,aN,aC;uniform mat4 VP,LP;uniform vec4 dep;uniform vec3 mX,mY,mZ,teinte;uniform float T;varying vec3 vP,vN;varying vec4 vO,vC;varying float vG;
void main(){vec3 p=aP.xyz;vG=floor(aN.w*127.+.5);vC=aC;if(vG>.5&&vG<1.5){p.z+=sin(T*4.6-p.x*.75)*p.x*.15;p.y-=p.x*p.x*.012;vC.rgb*=teinte*(.86+.2*sin(T*4.6-p.x*.75+1.));}
 vec3 P=dep.xyz+(mX*p.x+mY*p.y+mZ*p.z)*dep.w;vP=P;vN=mX*aN.x+mY*aN.y+mZ*aN.z;vO=LP*vec4(P,1.);gl_Position=VP*vec4(P,1.);}`;
  const FOBJ =
    COMMUN +
    `uniform float feu;varying vec3 vP,vN;varying vec4 vC;varying float vG;
void main(){vec3 V=normalize(uO-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 li=eclairer(vP,n),c=vC.rgb*li,r=reflect(-V,n),l=uLa-vP;float d=dot(l,l);l/=sqrt(d);vec3 br=uL*vitres(vP)*pow(max(dot(r,uD),0.),48.)+uLc*pow(max(dot(r,l),0.),48.)*1.6/(1.+d*.0006);
 if(vG>2.5&&vG<3.5){float h=r.y*.5+.5;vec3 en=mix(vec3(.10,.055,.03),amb*1.5+uL*.30,smoothstep(.42,.92,h))+uLc*.30*smoothstep(.2,1.,dot(r,l))/(1.+d*.0006);c=vC.rgb*(en*1.05+li*.42)+br*(vC.rgb*.6+.4)*1.5;}
 else if(vG>3.5&&vG<4.5)c+=br*.55+uL*vC.rgb*max(-dot(n,uD),0.)*.22;
 else if(vG>4.5&&vG<5.5)c=vC.rgb*(.25+2.6*feu);
 else c+=br*.12;
 c+=vC.rgb*vec3(1.05,.82,.52)*vC.a*mix(.04,1.1,1.-jour)*step(vG,2.5);
 if(vG>5.5){float f=pow(1.-max(dot(n,V),0.),2.);gl_FragColor=vec4(vec3(1.,.70,.32)*feu*.42+amb*.20*f+br*.9,.10+.35*f);return;}
 gl_FragColor=vec4(fondu(c,vP)+grain(),1.);}`;
  const FPROF =
    'precision highp float;void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*gl_FragCoord.z);gl_FragColor=e-e.yzww*vec4(1./255.,1./255.,1./255.,0.);}';
  const VBRU =
    'attribute vec3 a;attribute vec4 b;uniform mat4 VP;varying vec3 vP;varying vec4 q;void main(){vP=a;q=b;gl_Position=VP*vec4(a,1.);}';
  const FBRU = `precision highp float;uniform sampler2D N;uniform float T;uniform vec3 uL,amb,uLa,uLc;varying vec3 vP;varying vec4 q;
vec3 pelli(vec3 x){x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);return clamp(mix(vec3(dot(x,vec3(.3,.59,.11))),x,1.24),0.,1.);}
void main(){float m=1.-smoothstep(.22,1.,length(q.xy));if(m<=.001)discard;vec2 p=vP.xz*.034+q.w;float a=texture2D(N,p+vec2(T*.0040,T*.0017)).r,b=texture2D(N,p*2.6-vec2(T*.0066,-T*.0031)).g,h=a*.60+b*.40,k=smoothstep(.34,.70,h+m*.10)*m*q.z;
 vec3 l=uLa-vP;vec3 c=(amb*1.05+uL*.42+uLc*.55/(1.+dot(l,l)*.00042))*mix(vec3(.70,.74,.80),vec3(1.02,1.,.97),smoothstep(.38,.66,h));gl_FragColor=vec4(pelli(c)*k,k);}`;
  const VROU =
    'attribute vec3 a;attribute vec2 b;uniform mat4 VP;varying vec3 vP;varying vec2 q;void main(){vP=a;q=b;gl_Position=VP*vec4(a,1.);}';
  const FROU =
    'precision highp float;uniform sampler2D N;uniform vec3 col;varying vec3 vP;varying vec2 q;void main(){float g=texture2D(N,vP.xz*.31).r;float k=(1.-smoothstep(.72,1.,abs(q.x)+(g-.5)*.5))*q.y*(.74+.4*g);gl_FragColor=vec4(col*k,k);}';
  const VPOU =
    'attribute vec4 a;uniform mat4 VP;uniform float ech;varying float k;void main(){gl_Position=VP*vec4(a.xyz,1.);gl_PointSize=clamp(a.w*ech/gl_Position.w,1.,26.);k=1.;}';
  const FPOU =
    'precision mediump float;uniform vec4 col;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-d);gl_FragColor=vec4(col.rgb*g*g*col.a,0.);}';

  /* ---------- la scène ---------- */
  function creer(cv, fe, dessin) {
    let gl,
      P = {},
      B = {},
      tN,
      tC,
      tO,
      fbO,
      omb = false,
      cleO = '',
      perdue = false;
    const AT = atelier(),
      MO = AT.modeles;
    const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('table : ' + gl.getShaderInfoLog(q));
      return q;
    };
    function lier(nom, vs, fs, attrs, unis) {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('table : ' + gl.getProgramInfoLog(p));
      const u = {};
      unis.forEach((k) => {
        u[k] = gl.getUniformLocation(p, k);
      });
      P[nom] = {p, u, n: attrs.length};
    }
    const COM = ['VP', 'LP', 'T', 'uO', 'uL', 'uD', 'amb', 'uLa', 'uLc', 'fen', 'omb', 'jour', 'sombre', 'N', 'OMB'],
      tampon = (d, t) => {
        const b = gl.createBuffer();
        gl.bindBuffer(t || gl.ARRAY_BUFFER, b);
        if (d) gl.bufferData(t || gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        return b;
      };
    function texture(d, l, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      const im = d && d.getContext;
      if (im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      const bord = d && !im ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, bord);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, bord);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, d ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, d ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
      if (d) {
        gl.generateMipmap(gl.TEXTURE_2D);
        const x = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
        if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, min(6, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
      return t;
    }
    function init() {
      const o = {antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'default'};
      gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
      if (!gl || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 64) return false;
      gl.getExtension('OES_standard_derivatives');
      lier('table', VTAB, FTAB, ['a'], COM);
      lier('papier', VPAP, FPAP, ['aP', 'aG'], COM.concat(['uI', 'uR', 'uF', 'C', 'croix', 'pas', 'encre', 'pix', 'port']));
      lier('objet', VOBJ, FOBJ, ['aP', 'aN', 'aC'], COM.concat(['dep', 'mX', 'mY', 'mZ', 'teinte', 'feu']));
      lier('papierP', VPAP, FPROF, ['aP', 'aG'], ['VP', 'LP', 'uI', 'uR', 'uF']);
      lier('objetP', VOBJ, FPROF, ['aP', 'aN', 'aC'], ['VP', 'LP', 'T', 'dep', 'mX', 'mY', 'mZ', 'teinte']);
      lier('brume', VBRU, FBRU, ['a', 'b'], ['VP', 'T', 'N', 'uL', 'amb', 'uLa', 'uLc']);
      lier('route', VROU, FROU, ['a', 'b'], ['VP', 'N', 'col']);
      lier('poudre', VPOU, FPOU, ['a'], ['VP', 'ech', 'col']);
      B.table = tampon(new Float32Array([-420, -420, 420, -420, 420, 420, -420, -420, 420, 420, -420, 420]));
      B.pap = tampon(fe.F);
      B.papI = tampon(fe.I, gl.ELEMENT_ARRAY_BUFFER);
      B.obj = tampon(AT.donnees);
      B.bru = tampon(null);
      B.rou = tampon(null);
      B.pou = tampon(null);
      const X = window.MER.textures();
      gl.activeTexture(gl.TEXTURE0);
      tN = texture(X[0], 256, 256);
      gl.activeTexture(gl.TEXTURE1);
      tC = texture(dessin);
      gl.activeTexture(gl.TEXTURE2);
      tO = texture(null, OMBRE, OMBRE);
      fbO = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbO);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tO, 0);
      const rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, OMBRE, OMBRE);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      omb = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      cleO = '';
      return true;
    }
    const actifs = (n) => {
      for (let i = 0; i < 4; i++)
        if (i < n) gl.enableVertexAttribArray(i);
        else gl.disableVertexAttribArray(i);
    };
    function user(nom, E, ombre) {
      const q = P[nom],
        u = q.u;
      gl.useProgram(q.p);
      actifs(q.n);
      if (u.VP) gl.uniformMatrix4fv(u.VP, false, ombre ? E.LP : E.VP);
      if (u.LP) gl.uniformMatrix4fv(u.LP, false, E.LP);
      if (u.T) gl.uniform1f(u.T, E.T);
      if (u.uO) gl.uniform3fv(u.uO, E.oeil);
      if (u.uL) gl.uniform3fv(u.uL, E.lum);
      if (u.uD) gl.uniform3fv(u.uD, E.dir);
      if (u.amb) gl.uniform3fv(u.amb, E.amb);
      if (u.uLa) gl.uniform3fv(u.uLa, E.lampe);
      if (u.uLc) gl.uniform3fv(u.uLc, E.lampeC);
      if (u.fen) gl.uniform4fv(u.fen, E.fen);
      if (u.omb) gl.uniform1f(u.omb, omb && E.ombres ? 1 : 0);
      if (u.jour) gl.uniform1f(u.jour, E.jour);
      if (u.sombre) gl.uniform1f(u.sombre, E.sombre);
      if (u.N) gl.uniform1i(u.N, 0);
      if (u.OMB) gl.uniform1i(u.OMB, 2);
      return u;
    }
    function papier(nom, E, ombre) {
      const u = user(nom, E, ombre);
      gl.uniform4fv(u.uI, E.iles);
      gl.uniform4fv(u.uR, E.rou);
      gl.uniform2f(u.uF, fe.L / 2, fe.H / 2);
      if (!ombre) {
        gl.uniform1i(u.C, 1);
        gl.uniform4fv(u.croix, E.croix);
        gl.uniform1f(u.pas, E.pas);
        gl.uniform1f(u.encre, E.encre);
        gl.uniform1f(u.pix, E.pix);
        gl.uniform2fv(u.port, E.port);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, B.pap);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.papI);
      gl.drawElements(gl.TRIANGLES, fe.I.length, gl.UNSIGNED_SHORT, 0);
    }
    const lierObj = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, B.obj);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 16);
      gl.vertexAttribPointer(1, 4, gl.BYTE, true, 40, 32);
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 40, 36);
    };
    function objets(u, L, ombre) {
      // a : tour sur soi ; p : tangage ; r : roulis
      L.forEach((o) => {
        if (o.e <= 0 || (ombre && o.sansOmbre)) return;
        const m = MO[o.m],
          ca = cos(o.a || 0),
          sa = sin(o.a || 0),
          cp = cos(o.p || 0),
          sp = sin(o.p || 0),
          cr = cos(o.r || 0),
          sr = sin(o.r || 0); // colonnes de Ry·Rz·Rx
        gl.uniform4f(u.dep, o.x, o.y, o.z, o.e);
        gl.uniform3f(u.mX, ca * cp, sp, -sa * cp);
        gl.uniform3f(u.mY, -ca * sp * cr + sa * sr, cp * cr, sa * sp * cr + ca * sr);
        gl.uniform3f(u.mZ, ca * sp * sr + sa * cr, -cp * sr, -sa * sp * sr + ca * cr);
        gl.uniform3fv(u.teinte, o.teinte || [1, 1, 1]);
        gl.drawArrays(gl.TRIANGLES, m[0], m[1]);
      });
    }
    function camera(E) {
      const c = E.cam,
        o = [c.cx + c.dist * cos(c.el) * sin(c.az), c.cy + c.dist * sin(c.el), c.cz + c.dist * cos(c.el) * cos(c.az)],
        v = regard(o, [c.cx, c.cy, c.cz]),
        a = E.L / E.H,
        ty = tan(c.fov / 2),
        tx = ty * a;
      E.oeil = o;
      E.VP = mul(persp(c.fov, a, max(1, c.dist * 0.06), 1400, E.tx, E.ty), v.m);
      E.bX = v.r.map((x) => x * tx);
      E.bY = v.u.map((x) => x * ty);
      E.bZ = v.f.map((x, i) => x - E.tx * E.bX[i] - E.ty * E.bY[i]);
      E.pix = (2 * ty) / E.H;
      const r = hypot(fe.L, fe.H) / 2 + 6,
        d = E.dir;
      E.LP =
        E.jour > 0.5
          ? mul(
              plate(r, 1, r * 5),
              regard([d[0] * r * 2.5, d[1] * r * 2.5, d[2] * r * 2.5], [0, 0, 0], abs(d[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]).m
            )
          : mul(persp(2.35, 1, 6, 190, 0, 0), regard(E.lampe, [E.lampe[0] * 0.1, 0, E.lampe[2] * 0.1], [0, 1, 0]).m);
    }
    const projeter = (E, x, y, z) => {
      const m = E.VP,
        w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0) return null;
      return [
        (0.5 + (0.5 * (m[0] * x + m[4] * y + m[8] * z + m[12])) / w) * E.L,
        (0.5 - (0.5 * (m[1] * x + m[5] * y + m[9] * z + m[13])) / w) * E.H,
        w
      ];
    };
    const rayon = (E, px, py) => {
      const a = (px / E.L) * 2 - 1,
        b = 1 - (py / E.H) * 2;
      return nrm([0, 1, 2].map((i) => E.bZ[i] + a * E.bX[i] + b * E.bY[i]));
    };
    function dessiner(E) {
      if (perdue || !gl || gl.isContextLost()) return false;
      camera(E);
      const w = max(2, round(E.L * E.d)),
        h = max(2, round(E.H * E.d));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tN);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tC);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      if (E.ombres && omb && E.cleOmbre !== cleO) {
        cleO = E.cleOmbre;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbO);
        gl.viewport(0, 0, OMBRE, OMBRE);
        gl.clearColor(1, 1, 1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        papier('papierP', E, true);
        const u = user('objetP', E, true);
        lierObj();
        objets(u, E.objets, true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.bindTexture(gl.TEXTURE_2D, tO);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.02, 0.012, 0.008, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.colorMask(true, true, true, false);
      gl.depthMask(false);
      user('table', E);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.table);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);
      papier('papier', E, false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      let u;
      if (E.route && E.route.length) {
        u = user('route', E);
        gl.uniform3fv(u.col, [0.62 * E.eclat, 0.09 * E.eclat, 0.06 * E.eclat]);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.rou);
        gl.bufferData(gl.ARRAY_BUFFER, E.route, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLES, 0, E.route.length / 5);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      u = user('objet', E);
      gl.uniform1f(u.feu, E.feu);
      lierObj();
      objets(u, E.objets, false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      if (E.verres.length) objets(u, E.verres, false);
      if (E.brume && E.brume.length) {
        user('brume', E);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.bru);
        gl.bufferData(gl.ARRAY_BUFFER, E.brume, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
        gl.drawArrays(gl.TRIANGLES, 0, E.brume.length / 7);
      }
      if (E.poudre && E.poudre.length) {
        gl.blendFunc(gl.ONE, gl.ONE);
        u = user('poudre', E);
        gl.uniform1f(u.ech, h / (2 * tan(E.cam.fov / 2)));
        gl.uniform4fv(u.col, E.poudreC);
        gl.bindBuffer(gl.ARRAY_BUFFER, B.pou);
        gl.bufferData(gl.ARRAY_BUFFER, E.poudre, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, E.poudre.length / 4);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      return true;
    }
    if (window.SANSGL || !init()) return null;
    cv.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      perdue = true;
    });
    cv.addEventListener('webglcontextrestored', () => {
      try {
        P = {};
        B = {};
        perdue = !init();
      } catch (e) {
        perdue = true;
      }
    });
    return {
      dessiner,
      projeter,
      rayon,
      camera,
      redessiner: (c) => {
        if (perdue || !gl) return;
        gl.deleteTexture(tC);
        gl.activeTexture(gl.TEXTURE1);
        tC = texture(c);
      },
      perdue: () => perdue || gl.isContextLost()
    };
  }
  window.TABLE = {feuille, sculpter, creer, MAX};
})();
