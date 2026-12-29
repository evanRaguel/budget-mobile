'use strict';
/* La lumière et les matières des scènes en 3D : la couleur du ciel selon la hauteur du soleil, et deux textures fabriquées ici
   (des bruits, et les rides de l'eau du fleuve). Tout est calculé une fois, à la première demande. */
(function () {
  const K = [
    // el, haut, bas, soleil, eau claire, eau profonde, fond
    [-18, '030817', '0b1c38', '000000', '0e5a72', '062a40', '020a15'],
    [-11, '0a1440', '31306a', '2a1a30', '10607a', '082f48', '020b18'],
    [-6, '16296a', 'a8557f', 'ff6f55', '18798f', '0a3e59', '03101e'],
    [-1, '27498f', 'f58a63', 'ff8a4a', '269aa6', '0c5573', '03182b'],
    [4, '3a74b8', 'ffb87c', 'ffb060', '30b6b6', '0d6684', '041d33'],
    [11, '2a78c4', 'e6dcc8', 'ffe0a0', '30cbc2', '0e7a9a', '05233b'],
    [24, '1566bd', 'a4d8ef', 'fff0cc', '27c4ba', '0b7a9e', '05273f'],
    [70, '1059b2', '97d3f0', 'fff8e2', '2bcdbf', '0b80a6', '052a44']
  ];
  const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255),
    KC = K.map((k) => [k[0]].concat(k.slice(1).map(hex)));
  const mixe = (a, b, f) => a + (b - a) * f;
  function teintes(el) {
    let i = 0;
    while (i < KC.length - 2 && el > KC[i + 1][0]) i++;
    const f = Math.max(0, Math.min(1, (el - KC[i][0]) / (KC[i + 1][0] - KC[i][0])));
    return KC[i].slice(1).map((c, j) => c.map((x, z) => mixe(x, KC[i + 1][j + 1][z], f)));
  }
  // ---- deux textures fabriquées au démarrage : bruits (N) et houle (W), toutes deux raccordables
  let graine = 7;
  const alea = () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  };
  function bruits() {
    const S = 256,
      o = new Uint8Array(S * S * 4),
      perl = (per, g) => {
        // bruit de Perlin périodique, une octave
        const G = new Float32Array(per * per * 2);
        for (let i = 0; i < per * per; i++) {
          const a = g() * 6.28318;
          G[i * 2] = Math.cos(a);
          G[i * 2 + 1] = Math.sin(a);
        }
        const r = new Float32Array(S * S),
          k = per / S;
        for (let y = 0; y < S; y++) {
          const fy = y * k,
            iy = Math.floor(fy),
            ty = fy - iy,
            sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10),
            y1 = (iy + 1) % per;
          for (let x = 0; x < S; x++) {
            const fx = x * k,
              ix = Math.floor(fx),
              tx = fx - ix,
              sx = tx * tx * tx * (tx * (tx * 6 - 15) + 10),
              x1 = (ix + 1) % per,
              a = (iy * per + ix) * 2,
              b = (iy * per + x1) * 2,
              c = (y1 * per + ix) * 2,
              d = (y1 * per + x1) * 2;
            const n0 = G[a] * tx + G[a + 1] * ty,
              n1 = G[b] * (tx - 1) + G[b + 1] * ty,
              n2 = G[c] * tx + G[c + 1] * (ty - 1),
              n3 = G[d] * (tx - 1) + G[d + 1] * (ty - 1);
            r[y * S + x] = mixe(mixe(n0, n1, sx), mixe(n2, n3, sx), sy);
          }
        }
        return r;
      };
    const fbm = (p0, oc) => {
      const r = new Float32Array(S * S);
      let a = 1,
        p = p0;
      for (let k = 0; k < oc; k++) {
        const l = perl(p, alea);
        for (let i = 0; i < r.length; i++) r[i] += l[i] * a;
        a *= 0.52;
        p *= 2;
      }
      let mn = 9,
        mx = -9;
      for (let i = 0; i < r.length; i++) {
        if (r[i] < mn) mn = r[i];
        if (r[i] > mx) mx = r[i];
      }
      for (let i = 0; i < r.length; i++) r[i] = (r[i] - mn) / (mx - mn);
      return r;
    };
    const r1 = fbm(4, 5),
      r2 = fbm(8, 4),
      Q = 9,
      P = [];
    for (let i = 0; i < Q * Q; i++) P.push([alea(), alea()]);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = y * S + x,
          fx = (x / S) * Q,
          fy = (y / S) * Q,
          ix = Math.floor(fx),
          iy = Math.floor(fy);
        let a = 9,
          b = 9;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const c = P[((iy + dy + Q) % Q) * Q + ((ix + dx + Q) % Q)],
              ux = ix + dx + c[0] - fx,
              uy = iy + dy + c[1] - fy,
              d = Math.sqrt(ux * ux + uy * uy);
            if (d < a) {
              b = a;
              a = d;
            } else if (d < b) b = d;
          }
        o[i * 4] = r1[i] * 255;
        o[i * 4 + 1] = r2[i] * 255;
        o[i * 4 + 2] = Math.pow(1 - Math.min(1, b - a), 5) * 255;
        o[i * 4 + 3] = alea() * 255;
      }
    return o;
  }
  function houle() {
    const S = 256,
      o = new Uint8Array(S * S * 4),
      H = new Float32Array(S * S),
      X = new Float32Array(S * S),
      Y = new Float32Array(S * S),
      T = 2 * Math.PI;
    for (let k = 0; k < 34; k++) {
      const m = 2 + Math.floor(Math.pow(alea(), 1.6) * 21),
        an = (alea() - 0.5) * 2.3 + Math.PI / 2,
        kx = Math.round(m * Math.cos(an)),
        ky = Math.round(m * Math.sin(an)),
        kk = Math.hypot(kx, ky);
      if (kk < 1) continue;
      const a = 1 / Math.pow(kk, 1.15),
        ph = alea() * T;
      const sx = [],
        cx = [],
        sy = [],
        cy = [];
      for (let i = 0; i < S; i++) {
        sx.push(Math.sin((T * kx * i) / S));
        cx.push(Math.cos((T * kx * i) / S));
        sy.push(Math.sin((T * ky * i) / S + ph));
        cy.push(Math.cos((T * ky * i) / S + ph));
      }
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const i = y * S + x,
            s = sx[x] * cy[y] + cx[x] * sy[y],
            c = cx[x] * cy[y] - sx[x] * sy[y];
          H[i] += a * s;
          X[i] += a * kx * c;
          Y[i] += a * ky * c;
        }
    }
    let mh = 0,
      mp = 0;
    for (let i = 0; i < S * S; i++) {
      mh = Math.max(mh, Math.abs(H[i]));
      mp = Math.max(mp, Math.abs(X[i]), Math.abs(Y[i]));
    }
    for (let i = 0; i < S * S; i++) {
      o[i * 4] = 127.5 + (X[i] / mp) * 127;
      o[i * 4 + 1] = 127.5 + (Y[i] / mp) * 127;
      o[i * 4 + 2] = 127.5 + (H[i] / mh) * 127;
      o[i * 4 + 3] = 255;
    }
    return o;
  }
  let prets = null;
  window.MATIERES = {
    teintes,
    textures() {
      if (!prets) {
        graine = 7;
        prets = [bruits(), houle()];
      }
      return prets;
    }
  };
})();
