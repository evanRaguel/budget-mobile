(function () {
  'use strict';
  /* La rade du mode phare : le vrai ciel de chez toi à cette minute, la mer, un phare, et tes échéances en bateaux.
   RADE.creer(toile) dessine avec la puce graphique (WebGL 1, sans bibliothèque), RADE.plat(toile) fait la même chose sans elle.
   Rien ici ne connaît tes comptes : l'écran donne des bateaux {genre, sx, jours, teinte, n} et la lumière du moment. */
  const {sin, cos, tan, sqrt, hypot, max, min, abs, floor, round, exp, pow, PI} = Math;
  const RAD = PI / 180,
    borne = (v, a, z) => min(z, max(a, v)),
    mixe = (a, b, k) => a + (b - a) * k;
  const lisse = (a, b, x) => {
    const t = borne((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const LIEU = {lat: 16.25, lon: -61.55},
    CAP = 80; // on regarde vers l'ouest-sud-ouest : le soleil se couche devant toi
  const LAMPE = 32.4; // hauteur du feu au-dessus de l'eau
  const loin = (V, j) => (128 + 21 * max(-4, j)) * V.pas; // un jour, vingt et un mètres (un peu plus sur un écran étroit)

  /* ---------- 1. les maquettes ---------- */
  const BLANC = [0.96, 0.95, 0.91],
    ROUGE = [0.84, 0.23, 0.18],
    NUIT = [0.1, 0.13, 0.18],
    BOIS = [0.5, 0.33, 0.2],
    CLAIR = [0.72, 0.54, 0.35],
    VERRE = [1, 0.86, 0.55],
    OR = [1, 0.79, 0.36],
    GRIS = [0.55, 0.58, 0.61],
    CARENE = [0.52, 0.17, 0.14];
  const G1 = [-1, 0, 0],
    G2 = [-0.78, 0, 0],
    G3 = [-0.6, 0, 0]; // la couleur du groupe de dépenses, plus ou moins claire
  function modeleur() {
    // même vocabulaire que l'atelier de l'île
    const V = [],
      G = {
        tri(a, b, c, col, o) {
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
            n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            l = hypot(n[0], n[1], n[2]) || 1,
            lum = (o && o.lum) || 0;
          [a, b, c].forEach((p) => V.push(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, col[0], col[1], col[2], lum));
          return G;
        },
        quad(a, b, c, d, col, o) {
          G.tri(a, b, c, col, o);
          return G.tri(a, c, d, col, o);
        },
        boite(x, y, z, l, h, p, col, o) {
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
            if (r1 > 0.05)
              G.tri([x, y + h, z], [x + r1 * sin(a), y + h, z + r1 * cos(a)], [x + r1 * sin(b), y + h, z + r1 * cos(b)], col, o);
          }
          return G;
        },
        toit(x, y, z, l, h, p, f, col, o) {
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
        monter(dy) {
          for (let i = 1; i < V.length; i += 10) V[i] += dy;
          return G;
        },
        nombre: () => V.length / 10,
        valeurs: () => new Float32Array(V)
      };
    return G;
  }
  // une coque, proue vers les x positifs ; bande sombre à la flottaison
  function coque(G, L, l, h, col, o) {
    o = o || {};
    const K = 14,
      X = (t) => (t - 0.5) * L,
      W = (t) => l * (t < 0.5 ? mixe(o.poupe || 0.74, 1, sin(t * PI)) : sqrt(max(0, 1 - pow((t - 0.5) / 0.5, o.fin || 2.4)))),
      Y = (t) => h * (1 + (o.proue || 0.42) * pow(max(0, (t - 0.55) / 0.45), 2) + 0.14 * pow(max(0, (0.3 - t) / 0.3), 2));
    for (let k = 0; k < K; k++) {
      const a = k / K,
        b = (k + 1) / K,
        B = 0.8;
      [1, -1].forEach((s) => {
        const bas = (t) => [X(t) * 0.96, -1.2, W(t) * B * s],
          eau = (t) => [X(t) * 0.975, h * 0.22, W(t) * 0.88 * s],
          haut = (t) => [X(t), Y(t), W(t) * s];
        G.quad(bas(a), bas(b), eau(b), eau(a), o.carene || CARENE);
        G.quad(eau(a), eau(b), haut(b), haut(a), col);
        if (o.liston)
          G.quad(
            [X(a), Y(a) - 0.5, W(a) * 1.02 * s],
            [X(b), Y(b) - 0.5, W(b) * 1.02 * s],
            [X(b), Y(b), W(b) * 1.02 * s],
            [X(a), Y(a), W(a) * 1.02 * s],
            o.liston
          );
      });
      G.quad([X(a), Y(a) - 0.35, W(a)], [X(b), Y(b) - 0.35, W(b)], [X(b), Y(b) - 0.35, -W(b)], [X(a), Y(a) - 0.35, -W(a)], o.pont || CLAIR);
    }
    G.quad([X(0), -1.2, W(0) * 0.8], [X(0), -1.2, -W(0) * 0.8], [X(0), Y(0), -W(0)], [X(0), Y(0), W(0)], col);
    return G;
  }
  const hublots = (G, x0, x1, y, z, n, c) => {
    for (let i = 0; i < n; i++) {
      const a = mixe(x0, x1, (i + 0.22) / n),
        b = mixe(x0, x1, (i + 0.78) / n);
      [1, -1].forEach((s) => G.quad([a, y, z * s], [b, y, z * s], [b, y + c, z * s], [a, y + c, z * s], VERRE, {lum: 1}));
    }
  };
  const MAQUETTES = {
    barque(G) {
      coque(G, 9, 1.7, 1.5, G1, {proue: 0.7, carene: G3});
      G.boite(-0.5, 1.2, 0, 0.7, 0.3, 2.8, BOIS);
      G.boite(2, 1.2, 0, 0.7, 0.3, 2.4, BOIS);
      G.fut(-2.6, 1, 0, 0.12, 0.1, 5, 5, BOIS);
      G.fut(-2.6, 5.6, 0, 0.42, 0.42, 0.9, 6, VERRE, {lum: 1});
      G.fut(0, 1.4, 0, 0.55, 0.4, 1.7, 6, NUIT);
      G.fut(0, 3.1, 0, 0.36, 0.3, 0.7, 6, [0.45, 0.29, 0.2]);
    },
    voilier(G) {
      coque(G, 17, 2.4, 2.1, BLANC, {proue: 0.4, liston: G1});
      G.boite(-1.5, 1.9, 0, 6, 1.2, 2.6, BLANC);
      hublots(G, -4, 1, 2.2, 1.32, 4, 0.5);
      G.fut(1, 1.6, 0, 0.2, 0.1, 21, 5, GRIS);
      const N = 7;
      for (let i = 0; i < N; i++) {
        const a = i / N,
          b = (i + 1) / N,
          y = (t) => 3.6 + 18.4 * t,
          w = (t) => 8.6 * (1 - t),
          c = (t) => 1.5 * sin(PI * (0.15 + 0.7 * t));
        const p = (t, u) => [0.8 - w(t) * u, y(t), c(t) * sin(PI * u) * 1.2];
        for (let u = 0; u < 3; u++) G.quad(p(a, u / 3), p(a, (u + 1) / 3), p(b, (u + 1) / 3), p(b, u / 3), i % 3 === 1 ? G2 : G1);
        const q = (t, u) => [1.4 + 7.2 * (1 - t) * u, 3 + 17 * t, 1.1 * sin(PI * u) * (1 - t)];
        for (let u = 0; u < 2; u++) G.quad(q(a, u / 2), q(a, (u + 1) / 2), q(b, (u + 1) / 2), q(b, u / 2), BLANC);
      }
      G.fut(1, 22.6, 0, 0.3, 0.3, 0.6, 5, VERRE, {lum: 1});
    },
    cargo(G, n) {
      // chaque conteneur vaut dix euros
      coque(G, 52, 5.6, 5, NUIT, {proue: 0.5, liston: G1, fin: 3.2});
      G.boite(-20, 4.4, 0, 6.5, 9.5, 9.6, BLANC);
      G.boite(-20, 13.9, 0, 5, 2.6, 11, BLANC);
      hublots(G, -22.4, -17.6, 14.8, 5.52, 5, 1);
      for (let k = 0; k < 3; k++) hublots(G, -23, -17, 6 + k * 2.6, 4.82, 4, 0.9);
      G.quad([-17.45, 14.6, 5], [-17.45, 14.6, -5], [-17.45, 16, -5], [-17.45, 16, 5], VERRE, {lum: 1});
      G.fut(-23.4, 13, 0, 1.3, 1.1, 5.4, 8, G1);
      G.fut(-19, 16.5, 0, 0.16, 0.1, 5, 4, GRIS);
      G.fut(20.5, 5.6, 0, 0.2, 0.12, 8, 4, GRIS);
      G.fut(20.5, 13.4, 0, 0.32, 0.32, 0.6, 5, VERRE, {lum: 1});
      const T = [G1, G2, GRIS, G1, BLANC, G3, G1, ROUGE, G2];
      let q = 0;
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 9; x++)
          for (let z = 0; z < 2; z++) {
            if (q >= min(90, n || 1)) return;
            G.boite(-13.4 + x * 3.55, 4.7 + y * 2.5, z ? 2.35 : -2.35, 3.3, 2.4, 4.3, T[(q * 5 + y) % T.length]);
            q++;
          }
    },
    paquebot(G) {
      coque(G, 74, 7.4, 7, BLANC, {proue: 0.4, liston: G1, carene: G3, fin: 3});
      hublots(G, -30, 24, 4.4, 7.2, 26, 0.9);
      [
        [-2, 60, 13.4],
        [-3, 54, 12.4],
        [-4, 47, 11.2],
        [-3, 38, 9.6]
      ].forEach((e, k) => {
        G.boite(e[0], 6.6 + k * 2.9, 0, e[1], 2.9, e[2], k % 2 ? [0.9, 0.9, 0.87] : BLANC);
        hublots(G, e[0] - e[1] / 2 + 1, e[0] + e[1] / 2 - 1, 7.4 + k * 2.9, e[2] / 2 + 0.03, round(e[1] / 2.3), 1.35);
      });
      G.boite(15, 18.2, 0, 8, 2.6, 13, BLANC);
      G.quad([19.05, 18.7, 6], [19.05, 18.7, -6], [19.05, 20.2, -6], [19.05, 20.2, 6], VERRE, {lum: 1});
      [-14, -5].forEach((x) => {
        G.fut(x, 18, 0, 2.1, 1.8, 6.6, 10, G1);
        G.fut(x, 23.4, 0, 1.95, 1.9, 1.3, 10, NUIT);
      });
      G.fut(6, 18, 0, 0.24, 0.12, 10, 5, GRIS);
      G.fut(6, 27.6, 0, 0.35, 0.35, 0.7, 5, VERRE, {lum: 1});
      for (let k = 0; k < 9; k++) [1, -1].forEach((s) => G.boite(-26 + k * 5.4, 9.8, 7.1 * s, 3.4, 1.2, 1.2, [0.95, 0.55, 0.22]));
    },
    remorqueur(G) {
      coque(G, 20, 3.6, 2.9, NUIT, {proue: 0.55, liston: G1});
      G.boite(1.5, 2.6, 0, 7, 3.4, 4.8, BLANC);
      G.boite(2.2, 6, 0, 4.4, 2.8, 4, BLANC);
      hublots(G, 0.2, 4.2, 6.8, 2.03, 3, 1.2);
      G.quad([4.42, 6.8, 1.8], [4.42, 6.8, -1.8], [4.42, 8, -1.8], [4.42, 8, 1.8], VERRE, {lum: 1});
      G.fut(-2.8, 4, 0, 1.1, 1, 5, 8, G1);
      G.fut(2.2, 8.8, 0, 0.16, 0.1, 4.4, 4, GRIS);
      G.fut(2.2, 13, 0, 0.32, 0.32, 0.6, 5, VERRE, {lum: 1});
      G.boite(-7, 2.4, 0, 1.2, 1.4, 1.2, GRIS);
    },
    galion(G) {
      // ta paye
      coque(G, 46, 5.2, 5.2, BOIS, {proue: 0.7, liston: OR, poupe: 0.86, pont: CLAIR});
      G.boite(-17, 5, 0, 10, 4, 8.6, BOIS);
      G.boite(-19.2, 9, 0, 6, 2.6, 8, CLAIR);
      hublots(G, -21.5, -12.5, 6.4, 4.36, 5, 1.4);
      hublots(G, -12, 14, 3, 5.2, 9, 0.8);
      G.quad([-22.05, 6, 3.4], [-22.05, 6, -3.4], [-22.05, 8.4, -3.4], [-22.05, 8.4, 3.4], VERRE, {lum: 1});
      [
        [-12, 27, 0.8],
        [1, 34, 1],
        [13, 28, 0.86]
      ].forEach((m) => {
        G.fut(m[0], 4, 0, 0.5, 0.2, m[1], 6, BOIS);
        for (let j = 0; j < 3; j++) {
          const y0 = 9 + j * m[1] * 0.27,
            H = m[1] * 0.235,
            l = (8.2 - j * 1.9) * m[2],
            N = 4;
          for (let u = 0; u < N; u++)
            for (let v = 0; v < 6; v++) {
              const p = (a, b) => [
                m[0] + 0.6 + 3.1 * sin(PI * a) * (1 - 0.7 * pow(abs(b * 2 - 1), 2)),
                y0 + H * a,
                (b * 2 - 1) * l * (1.06 - 0.12 * a)
              ];
              G.quad(p(u / N, v / 6), p(u / N, (v + 1) / 6), p((u + 1) / N, (v + 1) / 6), p((u + 1) / N, v / 6), OR, {lum: 0.34});
            }
          G.boite(m[0] + 0.4, y0 + H, 0, 0.4, 0.4, l * 2.1, BOIS);
        }
        G.tri([m[0], m[1] + 4, 0], [m[0] - 4.6, m[1] + 3, 0], [m[0], m[1] + 2, 0], ROUGE);
      });
      G.quad([22, 7.6, 0.2], [32, 12, 0.2], [32, 12.4, -0.2], [22, 8.2, -0.2], BOIS);
      G.tri([14, 28, 0], [31.4, 12.4, 0.4], [16, 9, 1.6], OR, {lum: 0.3});
      [
        [-21, 13],
        [23, 9.6]
      ].forEach((p) => G.fut(p[0], p[1], 0, 0.6, 0.5, 1.3, 6, VERRE, {lum: 1}));
    },
    phare(G) {
      const D = window.RELIEF && window.RELIEF.OBJETS;
      G.poser = () => G;
      if (D && D.phare) D.phare(G);
      else {
        for (let k = 0; k < 6; k++) G.fut(0, 1 + k * 4.5, 0, 3.7 - 0.25 * k, 3.45 - 0.25 * k, 4.5, 14, k % 2 ? ROUGE : BLANC);
        G.fut(0, 28, 0, 3.4, 3.4, 0.7, 12, NUIT);
        G.fut(0, 28.7, 0, 1.75, 1.75, 3, 10, VERRE, {lum: 1});
        G.fut(0, 31.7, 0, 2.6, 0.1, 2.4, 10, ROUGE);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * PI;
        G.fut(3.3 * sin(a), 28.6, 3.3 * cos(a), 0.07, 0.07, 1.5, 4, NUIT);
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * PI,
          b = ((i + 1) / 16) * 2 * PI;
        G.quad(
          [3.34 * sin(a), 30, 3.34 * cos(a)],
          [3.34 * sin(b), 30, 3.34 * cos(b)],
          [3.34 * sin(b), 30.2, 3.34 * cos(b)],
          [3.34 * sin(a), 30.2, 3.34 * cos(a)],
          NUIT
        );
      }
      G.fut(0, 28.72, 0, 1.82, 1.82, 2.96, 10, G1, {lum: 1});
      G.monter(2.2);
      G.boite(7.5, -1, 5.4, 10, 2.9, 5, [0.44, 0.42, 0.38]);
      [0, 1, 2].forEach((k) => G.boite(5.9, -1, 8.6 + k * 1.1, 2.6, 2.3 - k * 0.75, 1.2, [0.52, 0.5, 0.45]));
      // le rocher : des pierres irrégulières, mouillées au ras de l'eau, plus petites vers le bord
      let g = 41;
      const al = () => {
        g = (g * 1664525 + 1013904223) >>> 0;
        return g / 4294967296;
      };
      for (let i = 0; i < 88; i++) {
        const a = al() * 6.283,
          bord = sqrt(al()),
          d = 3.5 + 15.5 * bord,
          x = d * cos(a) * 1.3 + 1.5,
          z = d * sin(a) * 0.82,
          maison = x > 1.5 && x < 14.5 && z > -4 && z < 12;
        const r = mixe(4.6, 1.5, bord) * (0.75 + al() * 0.6),
          h = maison ? 0.7 + al() * 0.5 : max(0.7, mixe(5, 0.6, bord) + al() * 1.8),
          K = 7,
          t = 0.31 + al() * 0.13,
          px = (al() - 0.5) * r * 0.7,
          pz = (al() - 0.5) * r * 0.7,
          J = Array.from({length: K * 3}, () => al());
        const P = (k, e) => {
          const q = (((k % K) + (J[k % K] - 0.5) * 0.7) / K) * 6.283 + i,
            u = r * [0.86, 1.08, 0.62][e] * (0.78 + 0.42 * J[K + (k % K)]);
          return [
            x + u * sin(q) + (e === 2 ? px * 0.6 : 0),
            e === 0 ? -2.2 : (e === 1 ? 0.34 : 0.8) * h * (0.8 + 0.4 * J[2 * K + (k % K)]),
            z + u * cos(q) + (e === 2 ? pz * 0.6 : 0)
          ];
        };
        const c = (m) => [t * m, t * m * 0.95, t * m * 0.86];
        for (let k = 0; k < K; k++) {
          G.quad(P(k, 0), P(k + 1, 0), P(k + 1, 1), P(k, 1), c(0.66));
          G.quad(P(k, 1), P(k + 1, 1), P(k + 1, 2), P(k, 2), c(0.92));
          G.tri([x + px, h, z + pz], P(k, 2), P(k + 1, 2), c(1.22));
        }
      }
    }
  };

  /* ---------- 2. les programmes ---------- */
  const VO = `attribute vec3 aP;attribute vec3 aN;attribute vec4 aC;uniform mat4 VP;uniform vec4 pos,att;uniform float miroir,ech;varying vec3 vP,vN;varying vec4 vC;
void main(){vec3 p=aP*ech,n=aN;float r=att.x,t=att.y; // roulis, tangage
 p.yz=vec2(p.y*cos(r)-p.z*sin(r),p.y*sin(r)+p.z*cos(r));n.yz=vec2(n.y*cos(r)-n.z*sin(r),n.y*sin(r)+n.z*cos(r));
 p.xy=vec2(p.x*cos(t)-p.y*sin(t),p.x*sin(t)+p.y*cos(t));
 float c=cos(pos.w),s=sin(pos.w);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);
 vP=p+vec3(pos.x,pos.y+att.z,pos.z);if(miroir>.5){vP.y=-vP.y;n.y=-n.y;}vN=n;vC=aC;gl_Position=VP*vec4(vP,1.);}`;
  const FO = `precision highp float;uniform vec3 uO,uD,uL,amb,cB,cg,Lp,cF,uFeu;uniform float nuit,brume,eclat,sel,vie,miroir,T;varying vec3 vP,vN;varying vec4 vC;
void main(){if(miroir>.5?vP.y>.15:vP.y<.10+.12*sin(vP.x*.9+T*1.7)*sin(vP.z*.7-T*1.1))discard;vec3 V=uO-vP;float D=length(V);V/=D;vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;
 vec3 c=vC.r<0.?cg*-vC.r:vC.rgb;float dl=max(dot(n,uD),0.);
 vec3 li=uL*dl+amb*(.66+.34*n.y);if(vC.a>.1&&vC.a<.6)li+=uL*(.42+.75*max(-dot(n,uD),0.));vec3 q=Lp-vP;float lq=length(q);li+=uFeu*eclat*(.35+.75*max(dot(n,q/lq),0.))*1.5;
 vec3 o=c*li;float al=vC.a;o=mix(o,c*(.35+.95*nuit)*(1.+.25*eclat),al*(.25+.75*nuit));
 o+=c*sel*.22;o=mix(o,cB,(1.-exp(-D*D*brume))*.86);gl_FragColor=vec4(o*vie,vie);}`;
  const fmer = (COMMUN) =>
    COMMUN +
    `uniform vec3 bX,bY,bZ,Lp,uFeu;uniform vec2 bras,ecran,roc;uniform float phase,feu,vent,brume,refl;uniform sampler2D W,REF;varying vec2 v;
vec3 astres(vec3 d,vec3 c){float vi=1.-orage;float a=dot(d,uSol);c=mix(c,vec3(1.,.985,.93)*1.1,smoothstep(.99945,.99962,a)*vi);
 if(lune>.02){vec3 r=normalize(cross(vec3(0.,1.,0.),uLun)),u=cross(uLun,r);float R0=.030;vec2 m=vec2(dot(d,r),dot(d,u))/R0;float q=dot(m,m);
  if(q<1.1&&dot(d,uLun)>0.){float z=sqrt(max(0.,1.-q)),an=phase*6.28318;vec2 k=normalize(vec2(-.5,-.866));float li=smoothstep(-.06,.18,dot(m,k*(phase>.5?vec2(-1.,1.):vec2(1.,1.)))*abs(sin(an))-z*cos(an)),cr=.74+.42*texture2D(N,m*.17+.31).r;c=mix(c,vec3(1.,.985,.92)*cr,(li*.97+.03)*(.30+.70*nuit)*(1.-smoothstep(.92,1.06,sqrt(q)))*vi*lune);}}return c;}
vec3 nuages(vec3 d,vec3 c){vec2 p=d.xz/(d.y+.09);float dn=nue(p),se=mix(.655,.36,nua),cv=smoothstep(se,se+.20,dn)*smoothstep(-.005,.09,d.y);vec2 vs=normalize(uD.xz+1e-4);float om=clamp((dn-nue(p+vs*.5))*3.2+.55,0.,1.);
 vec3 cl=mix(mix(cH,cB,.55)*.92+.10,vec3(.96)+cS*.10,om);cl=mix(cl,cl*mix(vec3(1.),cS*1.25+.25,.85),(1.-smoothstep(.02,.36,uSol.y))*(1.-nuit));cl*=1.-.80*nuit;cl+=vec3(.16,.20,.30)*nuit*om*(.25+lune*.75);
 cl=mix(cl,mix(vec3(.24,.29,.35),vec3(.50,.56,.62),om)*(1.-.72*nuit),orage);return mix(c,cl,cv*(.92-.22*(1.-smoothstep(.02,.16,d.y))));}
float pinceau(vec3 d,float tm,vec2 a){ // un pinceau de lumière vu de côté : l'épaisseur traversée, sans échantillonner
 vec3 A=normalize(vec3(a.x,-.020,a.y)),w=uO-Lp;float b=dot(d,A),dd=dot(d,w),e=dot(A,w),q=max(1.-b*b,1e-4),r=max((e-b*dd)/q,0.);
 float s=clamp(dot(Lp+A*r-uO,d),0.,tm);r=max(dot(uO+d*s-Lp,A),0.);vec3 k=uO+d*s-Lp-A*r;float l=.75+r*.030,g=exp(-dot(k,k)/(l*l));
 return g*exp(-r*.0030)*min(1./sqrt(q),6.)/(.70+l*.34);}
void main(){vec3 d=normalize(bZ+v.x*bX+v.y*bY);vec3 c;float tm=2600.;
 if(d.y>0.){c=nuages(d,astres(d,ciel0(d)));}
 else{
  tm=uO.y/max(-d.y,1e-4);vec3 P=uO+d*tm;vec2 w=P.xz*.0125;float pl=1./(1.+tm*.0045);
  vec4 a=texture2D(W,w*1.9+vec2(T*.009,T*.021)),b=texture2D(W,vec2(w.y,-w.x)*4.3+vec2(-T*.026,T*.016)),g=texture2D(W,w*.43+vec2(T*.003,T*.008)),f=texture2D(W,w*9.7+vec2(T*.05,-T*.03));
  vec2 n=((a.rg-.5)*.95+(b.gr-.5)*.75+(g.rg-.5)*.9+(f.rg-.5)*.55*pl)*(.30+.62*vent)*mix(.30,1.,pl);
  vec3 m=normalize(vec3(-n.x,1.,-n.y)),r=reflect(d,m);r.y=abs(r.y)+.004;r=normalize(r);
  float F=.025+.975*pow(1.-clamp(dot(-d,m),0.,1.),5.);F=min(F,.86);float h=(a.b*.5+g.b*.5);
  vec3 eau=mix(e2,e1,clamp(.16+.62*smoothstep(.42,.72,h)+.22*pl,0.,1.));eau=gris(eau)*mix(1.,.52,nuit);
  vec3 ci=ciel0(r);float s=max(dot(r,uSol),0.),vis=smoothstep(-.10,.05,uSol.y)*(1.-orage);ci+=(cS+.25)*vis*(pow(s,420.)*1.5+pow(s,1600.)*5.);
  float mo=max(dot(r,uLun),0.);ci+=vec3(.80,.88,1.)*nuit*lune*(1.-orage)*(pow(mo,260.)*.55+pow(mo,1400.)*2.2);
  if(refl>.5){vec2 uv=gl_FragCoord.xy/ecran+vec2(n.x*.045,-abs(n.y)*.05)*(.35+.65*pl);vec4 o=texture2D(REF,uv);ci=mix(ci,o.rgb,o.a);}
  c=mix(eau,ci,F);
  // l'écume : les crêtes par grand vent, et tout autour du rocher
  float cr=smoothstep(.70-.13*vent,.80,h+.18*(b.b-.5))*smoothstep(.22,.75,vent)*pl;vec2 q=(P.xz-roc)*vec2(.80,1.15);float dr=length(q)+7.*(a.b-.5)+3.*(b.b-.5);
  cr=max(cr*.55,(1.-smoothstep(21.,31.+2.*sin(T*.7),dr))*(.30+.70*smoothstep(.38,.60,b.b+.14*sin(dr*.8-T*1.3))));
  c=mix(c,mix(vec3(.94,.98,1.),cB,.25)*mix(1.,.20,nuit),cr*.85);
  if(feu>.01){vec2 z=P.xz-Lp.xz;float R=length(z),k=abs(dot(z/R,bras));float lb=smoothstep(.9945,.99985,k)*exp(-R*.0011)*smoothstep(8.,40.,R);c+=uFeu*feu*lb*(.055+.42*pow(clamp(.5+n.y*1.4+n.x*.8,0.,1.),3.)+.25*cr);}
  c=mix(c,ciel0(normalize(vec3(d.x,.012,d.z))),1.-exp(-tm*tm*brume));
 }
 if(feu>.01){float k=pinceau(d,tm,bras)+pinceau(d,tm,-bras);c+=uFeu*feu*k*.62;
  vec3 L=normalize(Lp-uO);float a=max(dot(d,L),0.),z=max(dot(normalize(bras),normalize((uO-Lp).xz)),dot(normalize(-bras),normalize((uO-Lp).xz)));float ec=smoothstep(.965,1.,z);
  c+=uFeu*feu*(pow(a,5200.)*(1.1+2.2*ec)+pow(a,420.)*(.16+1.1*ec)+pow(a,34.)*(.030+.30*ec));}
 c+=(texture2D(N,gl_FragCoord.xy/256.+fract(T*7.13)).a-.5)*.012;gl_FragColor=vec4(c,1.);}`;
  const VE = `attribute vec4 a;uniform mat4 VP;uniform float al,dpr,T;varying float o;varying vec3 k;
void main(){vec4 p=VP*vec4(a.xyz*2000.+vec3(0.,14.,0.),1.);gl_Position=p.w>0.?vec4(p.xy,p.w*.9999,p.w):vec4(2.,2.,2.,1.);float m=floor(a.w);gl_PointSize=max(3.2,9.2-m*1.35)*dpr;o=al*clamp(1.9-m*.30,.38,1.5)*(.78+.22*sin(T*(2.+fract(a.x*91.7)*3.)+a.x*400.))*smoothstep(0.,.06,a.y);k=mix(vec3(.70,.82,1.),vec3(1.,.82,.62),fract(a.w));}`;
  const FE =
    'precision mediump float;varying float o;varying vec3 k;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);gl_FragColor=vec4(k,1.)*o*(1.-smoothstep(.05,.24,d)+.30*(1.-smoothstep(.1,.5,d)));}';

  /* ---------- 3. la lumière de cette minute ---------- */
  const vers = (az, el) => {
    const a = (az - CAP) * RAD,
      h = el * RAD;
    return [sin(a) * cos(h), sin(h), -cos(a) * cos(h)];
  };
  function lumiere(t, m) {
    const A = window.ASTRES,
      s = A.soleil(t, LIEU.lat, LIEU.lon),
      l = A.lune(t, LIEU.lat, LIEU.lon),
      e = s.el,
      E = {
        t,
        el: e,
        c: window.MER.teintes(e),
        sol: vers(s.az, e),
        lun: vers(l.az, l.el),
        phase: l.phase,
        nuit: borne((-e - 1) / 11, 0, 1),
        soir: borne((6 - e) / 9, 0, 1)
      };
    E.lune = l.el > -1 ? lisse(-1, 4, l.el) * (0.25 + 0.75 * l.eclat) : 0;
    E.nua = m ? borne(m.nuages, 0, 1) : 0.32;
    E.vent = m ? borne(m.vent, 0.12, 1) : 0.34;
    E.orage = m ? borne(max(m.pluie || 0, (m.nuages - 0.86) * 3), 0, 1) * 0.8 : 0;
    E.pluie = m ? borne(m.pluie || 0, 0, 1) : 0;
    if (E.nuit && E.lune)
      E.c = E.c.map((c, k) => (k === 2 ? c : c.map((v, q) => v + [0.012, 0.034, 0.075][q] * E.nuit * E.lune * (1 - E.orage))));
    const j = lisse(-3, 12, e),
      nu = E.nuit,
      R = E.c[2];
    E.dir = window.SCENE.nrm(
      e > -3 ? [E.sol[0], max(E.sol[1], 0.15), E.sol[2]] : E.lune > 0.1 ? [E.lun[0], max(E.lun[1], 0.2), E.lun[2]] : [0.3, 1, 0.5]
    );
    E.lum = [0, 1, 2].map((q) => R[q] * 1.12 * j * (1 - 0.7 * E.orage) + [0.44, 0.55, 0.8][q] * nu * (0.08 + 0.26 * E.lune));
    E.amb = [0, 1, 2].map((q) => mixe(mixe(E.c[1][q], E.c[0][q], 0.42) * 0.62 + 0.2, [0.1, 0.14, 0.25][q], nu));
    return E;
  }

  /* ---------- 4. la caméra et la place de chacun ---------- */
  function vue(L, H) {
    // tout est réglé sur la forme de l'écran
    const a = L / H,
      haut = a < 0.95,
      f = (haut ? 52 : borne(40 + (a - 1.78) * -9, 34, 47)) * RAD,
      ty = haut ? -0.02 : -0.13,
      tf = tan(f / 2),
      O = [0, haut ? 30 : 14, 0],
      Dp = haut ? 158 : 98,
      sx = haut ? 0.8 : a < 1.35 ? 0.8 : 0.785;
    return {
      a,
      haut,
      f,
      ty,
      tf,
      O,
      phare: {x: (2 * sx - 1) * tf * a * Dp, z: -Dp, sx},
      pas: haut ? 1.75 : 1,
      g: haut ? 0.13 : 0.075,
      d: haut ? 0.62 : 0.7
    };
  }
  const placer = (V, sx, j) => {
    const D = loin(V, j);
    return {x: (2 * mixe(V.g, V.d, sx) - 1) * V.tf * V.a * D, z: -D};
  };
  const projeter = (V, x, y, z, L, H) => {
    const D = -z;
    return {x: (0.5 + (0.5 * x) / (D * V.tf * V.a)) * L, y: (0.5 - 0.5 * ((y - V.O[1]) / (D * V.tf) + V.ty)) * H, k: H / (2 * D * V.tf)};
  };

  /* ---------- 5. le dessin en relief ---------- */
  function creer(cv) {
    if (window.SANSGL || !window.WebGLRenderingContext || !window.SCENE || !window.MER) return null;
    const o = {antialias: true, alpha: false, powerPreference: 'low-power'},
      gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
    if (!gl) return null;
    let PR = {},
      BU = {},
      tex = {},
      ref = null,
      perdue = false,
      mort = false,
      MOD = {},
      nE = 0,
      L = 1,
      H = 1,
      d = 1,
      V = vue(16, 9);
    const SC = window.SCENE;
    const sh = (t, s) => {
      const q = gl.createShader(t);
      gl.shaderSource(q, s);
      gl.compileShader(q);
      if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('rade : ' + gl.getShaderInfoLog(q));
      return q;
    };
    function lier(nom, vs, fs, A) {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      A.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('rade : ' + gl.getProgramInfoLog(p));
      const u = {},
        k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < k; i++) {
        const a = gl.getActiveUniform(p, i);
        u[a.name] = gl.getUniformLocation(p, a.name);
      }
      PR[nom] = {p, u, n: A.length};
    }
    function texture(D, l, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, D);
      const r = D ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, D ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (D) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }
    function init() {
      PR = {};
      BU = {};
      tex = {};
      MOD = {};
      ref = null;
      lier('mer', SC.GLSL.VCIEL, fmer(SC.GLSL.COMMUN), ['a']);
      lier('objet', VO, FO, ['aP', 'aN', 'aC']);
      lier('eto', VE, FE, ['a']);
      lier('pluie', SC.GLSL.VCIEL, SC.GLSL.FPLUIE, ['a']);
      BU.plein = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.plein);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      BU.eto = gl.createBuffer();
      BU.te = 0;
      const X = window.MER.textures();
      gl.activeTexture(gl.TEXTURE0);
      tex.N = texture(X[0], 256, 256);
      gl.activeTexture(gl.TEXTURE1);
      tex.W = texture(X[1], 256, 256);
    }
    function modele(genre, n) {
      const k = genre === 'cargo' ? 'cargo' + n : genre;
      if (MOD[k]) return MOD[k];
      const G = modeleur();
      MAQUETTES[genre](G, n);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, G.valeurs(), gl.STATIC_DRAW);
      return (MOD[k] = {b, n: G.nombre()});
    }
    function etoiles(E) {
      // une fois par minute : le ciel tourne lentement
      if (Math.abs(E.t - BU.te) < 6e4) return;
      BU.te = E.t;
      const S = window.ASTRES.etoiles(E.t, LIEU.lat, LIEU.lon, true),
        a = new Float32Array(S.length * 4);
      S.forEach((s, i) => {
        const v = vers(s.az, s.el);
        a.set([v[0], v[1], v[2], Math.round(max(0, s.mag)) + min(0.98, max(0, s.bv * 0.7))], i * 4);
      });
      nE = S.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.eto);
      gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
    }
    const actifs = (n) => {
      for (let i = 0; i < 3; i++)
        if (i < n) gl.enableVertexAttribArray(i);
        else gl.disableVertexAttribArray(i);
    };
    function user(nom, E) {
      const q = PR[nom],
        u = q.u;
      gl.useProgram(q.p);
      actifs(q.n);
      const f3 = {
          cH: E.c[0],
          cB: E.c[1],
          cS: E.c[2],
          e1: E.c[3],
          e2: E.c[4],
          cF: E.c[5],
          uSol: E.sol,
          uLun: E.lun,
          uL: E.lum,
          uD: E.dir,
          uO: V.O,
          amb: E.amb,
          Lp: E.Lp,
          uFeu: E.teinte,
          bX: [V.tf * V.a, 0, 0],
          bY: [0, V.tf, 0],
          bZ: [0, -V.ty * V.tf, -1]
        },
        f1 = {T: E.T, nuit: E.nuit, orage: E.orage, nua: E.nua, lune: E.lune, vent: E.vent, phase: E.phase, feu: E.feu, brume: E.brume};
      for (const k in f3) if (u[k]) gl.uniform3fv(u[k], f3[k]);
      for (const k in f1) if (u[k]) gl.uniform1f(u[k], f1[k]);
      if (u.VP) gl.uniformMatrix4fv(u.VP, false, E.VP);
      if (u.N) gl.uniform1i(u.N, 0);
      if (u.W) gl.uniform1i(u.W, 1);
      if (u.REF) gl.uniform1i(u.REF, 2);
      if (u.bras) gl.uniform2f(u.bras, cos(E.angle), sin(E.angle));
      if (u.roc) gl.uniform2f(u.roc, V.phare.x + 2, V.phare.z);
      return u;
    }
    function flotte(E, miroir) {
      // le phare et les bateaux, à l'endroit ou à l'envers
      const u = user('objet', E);
      gl.uniform1f(u.miroir, miroir ? 1 : 0);
      const un = (m, x, y, z, cap, att, ech, teinte, ec, sel, vie) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
        gl.uniform4f(u.pos, x, y, z, cap);
        gl.uniform4f(u.att, att[0], att[1], att[2], 0);
        gl.uniform1f(u.ech, ech);
        gl.uniform3fv(u.cg, teinte);
        gl.uniform1f(u.eclat, ec);
        gl.uniform1f(u.sel, sel);
        gl.uniform1f(u.vie, vie);
        gl.drawArrays(gl.TRIANGLES, 0, m.n);
      };
      un(modele('phare'), V.phare.x, 0, V.phare.z, -0.5, [0, 0, 0], 1, E.teinte, 0.05 * E.feu, 0, 1);
      E.flotte.forEach((b) => {
        if (b.vie < 0.01) return;
        const T = E.T + b.g * 9,
          k = (0.35 + E.vent) * (b.genre === 'cargo' || b.genre === 'paquebot' ? 0.35 : b.genre === 'galion' ? 0.6 : 1);
        un(
          modele(b.genre, b.n),
          b.x,
          0,
          b.z,
          b.cap,
          [0.075 * k * sin(T * 0.9), 0.045 * k * sin(T * 0.7 + 1), 0.55 * k * sin(T * 0.62)],
          b.ech,
          b.teinte,
          b.eclat,
          b.sel || 0,
          b.vie
        );
      });
    }
    function dessiner(E) {
      if (perdue || mort || gl.isContextLost()) return false;
      const w = max(2, round(L * d)),
        h = max(2, round(H * d));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      E.Lp = [V.phare.x, LAMPE, V.phare.z];
      E.VP = SC.mul(SC.persp(V.f, V.a, 2, 6000, 0, V.ty), SC.regard(V.O, [0, V.O[1], -10], [0, 1, 0]).m);
      E.brume = 0.55e-6 * (1 + 5 * E.orage + 2.2 * E.nua * E.nua);
      const rl = max(64, round(w * 0.5)),
        rh = max(64, round(h * 0.5));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex.N);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex.W);
      gl.activeTexture(gl.TEXTURE2);
      if (!ref || ref.l !== rl || ref.h !== rh) {
        if (ref) {
          gl.deleteTexture(ref.t);
          gl.deleteFramebuffer(ref.f);
          gl.deleteRenderbuffer(ref.rb);
        }
        const t = texture(null, rl, rh),
          f = gl.createFramebuffer(),
          rb = gl.createRenderbuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rl, rh);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
        ref = {t, f, rb, l: rl, h: rh, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE};
      }
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      if (ref.ok) {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, ref.f);
        gl.viewport(0, 0, rl, rh);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        flotte(E, true);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, ref.t);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      let u = user('mer', E);
      gl.uniform2f(u.ecran, w, h);
      gl.uniform1f(u.refl, ref.ok ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, BU.plein);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (E.nuit > 0.03) {
        etoiles(E);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        u = user('eto', E);
        gl.uniform1f(u.al, E.nuit * (1 - 0.75 * E.nua) * (1 - E.orage));
        gl.uniform1f(u.dpr, d);
        gl.bindBuffer(gl.ARRAY_BUFFER, BU.eto);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, nE);
      }
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      flotte(E, false);
      if (E.pluie > 0.03) {
        gl.disable(gl.DEPTH_TEST);
        gl.blendFunc(gl.ONE, gl.ONE);
        u = user('pluie', Object.assign({}, E, {orage: 0.35 + 0.65 * E.pluie}));
        gl.uniform1f(u.asp, V.a);
        gl.bindBuffer(gl.ARRAY_BUFFER, BU.plein);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      return true;
    }
    try {
      init();
    } catch (x) {
      console.warn(x.message);
      return null;
    }
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      perdue = true;
    });
    cv.addEventListener('webglcontextrestored', () => {
      if (mort) return;
      try {
        init();
        perdue = false;
      } catch (x) {
        perdue = true;
      }
    });
    return {
      gl: true,
      dessiner,
      taille(l, h, q) {
        L = l;
        H = h;
        d = q;
        V = vue(l, h);
        return V;
      },
      vue: () => V,
      perdue: () => perdue || gl.isContextLost(),
      detruire() {
        mort = true;
        const x = gl.getExtension('WEBGL_lose_context');
        if (x) x.loseContext();
      }
    };
  }

  /* ---------- 6. sans puce graphique : la même rade, dessinée à plat ---------- */
  const css = (c, a) => 'rgba(' + c.map((v) => round(borne(v, 0, 1) * 255)).join() + ',' + (a == null ? 1 : a) + ')';
  function plat(cv) {
    const g = cv.getContext('2d');
    let L = 1,
      H = 1,
      d = 1,
      V = vue(16, 9);
    const voiles = {barque: [9, 7], voilier: [17, 22], cargo: [52, 16], paquebot: [74, 26], remorqueur: [20, 13], galion: [46, 36]};
    function bateau(b, E) {
      const p = projeter(V, b.x, 0, b.z, L, H),
        k = p.k * b.ech,
        t = css(b.teinte),
        n = E.nuit * 0.62 * (1 - b.eclat),
        s = cos(b.cap) < 0 ? -1 : 1,
        [l] = voiles[b.genre];
      g.save();
      g.globalAlpha = b.vie;
      g.translate(p.x, p.y);
      g.scale(k * s, -k);
      g.rotate(0.03 * sin(E.T * 0.8 + b.g * 9));
      g.fillStyle =
        b.genre === 'paquebot' || b.genre === 'voilier'
          ? '#f3f1ea'
          : b.genre === 'galion'
            ? '#80552f'
            : b.genre === 'barque'
              ? t
              : '#1c232e';
      const h = {barque: 1.6, voilier: 2.2, cargo: 5, paquebot: 7, remorqueur: 3, galion: 5.4}[b.genre];
      g.beginPath();
      g.moveTo(-l / 2, h);
      g.lineTo(l / 2, h * 1.35);
      g.lineTo(l * 0.43, -0.4);
      g.lineTo(-l * 0.46, -0.4);
      g.closePath();
      g.fill();
      if (b.genre === 'voilier') {
        g.fillStyle = t;
        g.beginPath();
        g.moveTo(0.6, 3.4);
        g.lineTo(0.6, 22);
        g.lineTo(-7.6, 3.4);
        g.fill();
        g.fillStyle = '#f7f4ea';
        g.beginPath();
        g.moveTo(1.4, 3);
        g.lineTo(1.4, 20);
        g.lineTo(8.4, 3);
        g.fill();
      }
      if (b.genre === 'cargo') {
        g.fillStyle = '#f3f1ea';
        g.fillRect(-23, 5, 6, 11);
        for (let q = 0; q < min(45, Math.ceil(b.n / 2)); q++) {
          g.fillStyle = [t, '#8c949c', t, '#f3f1ea', '#c9452f'][(q * 3) % 5];
          g.fillRect(-15 + (q % 9) * 3.55, 5 + floor(q / 9) * 2.5, 3.2, 2.3);
        }
      }
      if (b.genre === 'paquebot') {
        [
          [60, 7],
          [54, 10],
          [46, 13],
          [36, 16]
        ].forEach((e) => {
          g.fillStyle = '#fbfaf5';
          g.fillRect(-e[0] / 2 - 2, e[1], e[0], 3);
          g.fillStyle = E.nuit > 0.3 ? '#ffd98a' : '#7fb6cf';
          g.fillRect(-e[0] / 2, e[1] + 1, e[0] - 4, 1.1);
        });
        g.fillStyle = t;
        g.fillRect(-12, 19, 4, 6);
        g.fillRect(-3, 19, 4, 6);
      }
      if (b.genre === 'remorqueur') {
        g.fillStyle = '#f3f1ea';
        g.fillRect(-2, 3, 7, 6);
        g.fillStyle = t;
        g.fillRect(-5, 3, 2.4, 6);
      }
      if (b.genre === 'galion')
        [
          [-12, 27],
          [1, 34],
          [13, 28]
        ].forEach((m) => {
          g.fillStyle = '#6a4526';
          g.fillRect(m[0] - 0.3, 5, 0.6, m[1]);
          for (let j = 0; j < 3; j++) {
            g.fillStyle = '#ffcb5c';
            g.beginPath();
            const y = 9 + j * m[1] * 0.27,
              q = 5 - j;
            g.moveTo(m[0] - q, y);
            g.quadraticCurveTo(m[0], y + 1.6, m[0] + q, y);
            g.lineTo(m[0] + q * 0.9, y + m[1] * 0.22);
            g.lineTo(m[0] - q * 0.9, y + m[1] * 0.22);
            g.fill();
          }
        });
      g.restore();
      if (n > 0.02) {
        g.globalAlpha = n * b.vie * 0.5;
        g.fillStyle = css(E.c[0]);
        const x = l * k * 0.6;
        g.fillRect(p.x - x, p.y - voiles[b.genre][1] * k * 1.05, x * 2, voiles[b.genre][1] * k * 1.05);
        g.globalAlpha = 1;
      }
      if (b.sel) {
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(p.x, p.y + 2, l * k * 0.62, 5, 0, 0, 6.2832);
        g.stroke();
      }
    }
    function dessiner(E) {
      const w = round(L * d),
        h = round(H * d);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      g.setTransform(d, 0, 0, d, 0, 0);
      const hz = (0.5 - 0.5 * V.ty) * H,
        G = (y0, y1, S) => {
          const q = g.createLinearGradient(0, y0, 0, y1);
          S.forEach((s) => q.addColorStop(s[0], s[1]));
          return q;
        };
      g.fillStyle = G(0, hz, [
        [0, css(E.c[0])],
        [1, css(E.c[1])]
      ]);
      g.fillRect(0, 0, L, hz + 1);
      const astre = (v, r, c) => {
        if (v[2] > -0.05 || v[1] < -0.03) return;
        const x = (0.5 + (0.5 * v[0]) / (-v[2] * V.tf * V.a)) * L,
          y = (0.5 - 0.5 * (v[1] / (-v[2] * V.tf) + V.ty)) * H,
          q = g.createRadialGradient(x, y, r * 0.8, x, y, r * 5);
        q.addColorStop(0, css(c, 0.5));
        q.addColorStop(1, css(c, 0));
        g.fillStyle = q;
        g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
        g.fillStyle = css(c);
        g.beginPath();
        g.arc(x, y, r, 0, 6.2832);
        g.fill();
      };
      if (E.el > -2) astre(E.sol, H * 0.028, [1, 0.95, 0.8]);
      if (E.lune > 0.1)
        astre(
          E.lun,
          H * 0.022,
          [0.95, 0.96, 0.9].map((c) => c * (0.4 + 0.6 * E.lune))
        );
      g.fillStyle = G(hz, H, [
        [0, css(E.c[3].map((v, i) => mixe(v, E.c[1][i], 0.35) * mixe(1, 0.55, E.nuit)))],
        [0.35, css(E.c[4].map((v) => v * mixe(1, 0.7, E.nuit)))],
        [1, css(E.c[5])]
      ]);
      g.fillRect(0, hz, L, H - hz);
      g.strokeStyle = 'rgba(255,255,255,' + (0.1 - 0.05 * E.nuit) + ')';
      g.lineWidth = 1;
      for (let i = 1; i < 16; i++) {
        const y = hz + pow(i / 16, 1.9) * (H - hz);
        g.beginPath();
        for (let x = 0; x <= L; x += 24) g.lineTo(x, y + sin((x * 0.03) / (0.3 + i / 9) + E.T * 0.6 + i * 2) * i * 0.32);
        g.stroke();
      }
      const P = projeter(V, V.phare.x, LAMPE, V.phare.z, L, H),
        B = projeter(V, V.phare.x, 0, V.phare.z, L, H),
        k = P.k;
      if (E.feu > 0.01)
        [1, -1].forEach((s) => {
          const c = cos(E.angle) * s,
            z = sin(E.angle) * s,
            R = 900,
            x1 = V.phare.x + c * R,
            z1 = min(-24, V.phare.z + z * R),
            q = projeter(V, x1, LAMPE - 18, z1, L, H),
            an = Math.atan2(q.y - P.y, q.x - P.x),
            o = 0.035 + 0.02 * max(0, z),
            l = hypot(q.x - P.x, q.y - P.y),
            G2 = g.createRadialGradient(P.x, P.y, 2, P.x, P.y, max(60, min(l, L)));
          G2.addColorStop(0, css(E.teinte, 0.85 * E.feu));
          G2.addColorStop(1, css(E.teinte, 0));
          g.fillStyle = G2;
          g.beginPath();
          g.moveTo(P.x, P.y);
          g.lineTo(P.x + cos(an - o) * L, P.y + sin(an - o) * L);
          g.lineTo(P.x + cos(an + o) * L, P.y + sin(an + o) * L);
          g.fill();
        });
      E.flotte
        .slice()
        .sort((a, b) => a.z - b.z)
        .forEach((b) => {
          if (b.vie > 0.01) bateau(b, E);
        });
      g.fillStyle = css([0.3, 0.28, 0.25].map((v) => v * mixe(1, 0.4, E.nuit)));
      g.beginPath();
      g.ellipse(B.x + 2 * k, B.y + 3, 22 * k, 6.4 * k, 0, 0, 6.2832);
      g.fill();
      for (let i = 0; i < 6; i++) {
        const y0 = 1 + i * 4.5,
          r0 = 3.7 - 0.25 * i,
          r1 = r0 - 0.25;
        g.fillStyle = css((i % 2 ? ROUGE : BLANC).map((v) => v * mixe(1, 0.34, E.nuit)));
        g.beginPath();
        g.moveTo(B.x - r0 * k, B.y - y0 * k);
        g.lineTo(B.x + r0 * k, B.y - y0 * k);
        g.lineTo(B.x + r1 * k, B.y - (y0 + 4.55) * k);
        g.lineTo(B.x - r1 * k, B.y - (y0 + 4.55) * k);
        g.fill();
      }
      g.fillStyle = '#141b26';
      g.fillRect(B.x - 3.4 * k, B.y - 28.7 * k, 6.8 * k, 0.8 * k);
      g.fillStyle = E.feu > 0.1 ? css(E.teinte) : '#bfe0ee';
      g.fillRect(B.x - 1.7 * k, B.y - 31.7 * k, 3.4 * k, 3 * k);
      g.fillStyle = css(ROUGE.map((v) => v * mixe(1, 0.4, E.nuit)));
      g.beginPath();
      g.moveTo(B.x - 2.6 * k, B.y - 31.7 * k);
      g.lineTo(B.x + 2.6 * k, B.y - 31.7 * k);
      g.lineTo(B.x, B.y - 34.4 * k);
      g.fill();
      if (E.feu > 0.01) {
        const q = g.createRadialGradient(P.x, P.y, 0, P.x, P.y, 60);
        q.addColorStop(0, css(E.teinte, 0.8 * E.feu));
        q.addColorStop(1, css(E.teinte, 0));
        g.fillStyle = q;
        g.fillRect(P.x - 60, P.y - 60, 120, 120);
      }
      return true;
    }
    return {
      gl: false,
      dessiner,
      taille(l, h, q) {
        L = l;
        H = h;
        d = q;
        V = vue(l, h);
        return V;
      },
      vue: () => V,
      perdue: () => false,
      detruire() {}
    };
  }
  window.RADE = {creer, plat, lumiere, vue, placer, projeter, loin, modeleur, MAQUETTES, LIEU, CAP, LAMPE};
})();
