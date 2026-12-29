'use strict';
/* La ville de ton argent : un jour est une tour, sa hauteur est ton solde du soir, la rue est à 0 €.
   Rien ici ne connaît tes comptes : l'accueil (horizon.js) donne des tours, des couleurs et l'heure du ciel.
   La règle qui garde le téléphone fluide : chaque couche est peinte une fois, puis le navigateur la fait glisser.
   Aucune image n'est redessinée pendant qu'on fait défiler la page, ni quand rien ne bouge. */
(function () {
  const {min, max, floor, ceil, round, sin, cos, abs, PI} = Math;
  const bor = (v, a, b) => max(a, min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f,
    hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)),
    css = (c, a) => 'rgba(' + c.map((x) => round(bor(x, 0, 255))).join(',') + ',' + (a == null ? 1 : round(a * 1000) / 1000) + ')',
    // un hasard qui redonne toujours la même ville
    hasard = (n) => {
      let g = (n * 2654435761) >>> 0 || 1;
      return () => {
        g = (g + 0x6d2b79f5) >>> 0;
        let t = Math.imul(g ^ (g >>> 15), 1 | g);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

  /* ---------- les couleurs selon la hauteur du soleil (en degrés) ---------- */
  // ciel : du haut jusqu'à la rue ; les paires vont du haut vers le bas
  const HEURES = [
    {
      el: -18,
      ciel: ['#04061a', '#090d2c', '#121643', '#211f55', '#3a2b60', '#5a3a60'],
      feu: '#000000',
      nue: ['#262b57', '#4a3f70'],
      mont: ['#0b0e2c', '#191638'],
      loin: ['#1d1d48', '#33285a'],
      mi: ['#12122f', '#201b45'],
      fac: ['#25224f', '#100e29'],
      fin: ['#352b63', '#171333'],
      cote: ['#3b3268', '#0e0c24'],
      toit: '#4b4380',
      vitre: ['#080718', 0.62],
      feux: 0.6,
      rive: ['#9aa4ff', 0.34],
      brume: ['#5b3f86', 0.3],
      sol: ['#0b0a1f', '#0a0919'],
      rue: '#14102a',
      verre: '#9fd4ff'
    },
    {
      el: -8,
      ciel: ['#0a1036', '#141a55', '#2b2873', '#543683', '#94507f', '#cf7274'],
      feu: '#ff6a5e',
      nue: ['#3b346f', '#b0607f'],
      mont: ['#2b2456', '#5a3566'],
      loin: ['#3a2d66', '#6a4074'],
      mi: ['#1f1a45', '#3b2a58'],
      fac: ['#2b2256', '#15112f'],
      fin: ['#3f2f6b', '#1d173d'],
      cote: ['#5a3a68', '#120e29'],
      toit: '#5a4488',
      vitre: ['#0a0820', 0.6],
      feux: 0.6,
      rive: ['#ff9f8c', 0.5],
      brume: ['#b05a80', 0.3],
      sol: ['#0e0b22', '#0a0919'],
      rue: '#161029',
      verre: '#a9dcff'
    },
    {
      el: -1.5,
      ciel: ['#0c143c', '#212565', '#53357e', '#a04a7c', '#ea7a66', '#ffc27e'],
      feu: '#ffb35c',
      nue: ['#5b3673', '#ff9478'],
      mont: ['#6a3f7d', '#e88a72'],
      loin: ['#75447f', '#e88b6c'],
      mi: ['#43285f', '#8a486d'],
      fac: ['#33245b', '#191234'],
      fin: ['#4b3271', '#251a45'],
      cote: ['#8f4f6b', '#17102e'],
      toit: '#6a4a8c',
      vitre: ['#0b071d', 0.55],
      feux: 0.52,
      rive: ['#ffb678', 0.95],
      brume: ['#ff9670', 0.34],
      sol: ['#120d28', '#0a0919'],
      rue: '#17102b',
      verre: '#b4e4ff'
    },
    {
      el: 5,
      ciel: ['#1f3f86', '#3a5ea6', '#7d83bb', '#cf9aa6', '#ffb886', '#ffe0a4'],
      feu: '#ffd27a',
      nue: ['#b58fae', '#ffd3a4'],
      mont: ['#8f7fae', '#f0b594'],
      loin: ['#a98fb4', '#f6bd94'],
      mi: ['#7c6699', '#c98f98'],
      fac: ['#8a6a93', '#4a3a6c'],
      fin: ['#b08394', '#5d4778'],
      cote: ['#ffc995', '#7a5478'],
      toit: '#ffdcae',
      vitre: ['#2c2350', 0.6],
      feux: 0.2,
      rive: ['#ffe2b0', 0.95],
      brume: ['#ffc48e', 0.34],
      sol: ['#2a2148', '#0c0a1e'],
      rue: '#3a2f55',
      verre: '#e2f5ff'
    },
    {
      el: 16,
      ciel: ['#144f9f', '#1f64b8', '#4488d2', '#84b4e2', '#bcd7ea', '#f6ebd2'],
      feu: '#fff0c4',
      nue: ['#dfe8f3', '#ffffff'],
      mont: ['#7f9cc6', '#bccfdf'],
      loin: ['#96b0d3', '#c8d7e4'],
      mi: ['#7b95c2', '#a9bbd6'],
      fac: ['#e8dfda', '#9894bd'],
      fin: ['#f2c3a4', '#a985a4'],
      cote: ['#fff4e2', '#b9b0cc'],
      toit: '#ffffff',
      vitre: ['#35609b', 0.72],
      feux: 0.03,
      rive: ['#ffffff', 0.8],
      brume: ['#eaf0f2', 0.34],
      sol: ['#3a3f70', '#0d0b20'],
      rue: '#5b5f86',
      verre: '#ffffff'
    },
    {
      el: 45,
      ciel: ['#0f4a9e', '#185cb5', '#3480d0', '#74b0e4', '#aed3ee', '#dfeff4'],
      feu: '#fff8e0',
      nue: ['#d8e5f2', '#ffffff'],
      mont: ['#6f93c4', '#aec8de'],
      loin: ['#8badd4', '#bcd3e4'],
      mi: ['#6f90c2', '#a0b8d6'],
      fac: ['#eceaf0', '#8f97c2'],
      fin: ['#f7cbae', '#a68db0'],
      cote: ['#cfd6ea', '#8d93bd'],
      toit: '#ffffff',
      vitre: ['#2f66ab', 0.74],
      feux: 0.02,
      rive: ['#ffffff', 0.85],
      brume: ['#e8f2f6', 0.32],
      sol: ['#3b4478', '#0d0b20'],
      rue: '#636a94',
      verre: '#ffffff'
    }
  ];
  const lire = (v) => (typeof v === 'string' ? hex(v) : Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? hex(x) : x)) : v);
  const PAL = HEURES.map((h) => {
    const o = {};
    for (const k in h) o[k] = lire(h[k]);
    return o;
  });
  const melange = (a, b, f) =>
    typeof a === 'number' ? mixe(a, b, f) : a.map((x, i) => (typeof x === 'number' ? mixe(x, b[i], f) : melange(x, b[i], f)));
  function couleurs(el, meteo) {
    let i = 0;
    while (i < PAL.length - 2 && el > PAL[i + 1].el) i++;
    const f = bor((el - PAL[i].el) / (PAL[i + 1].el - PAL[i].el), 0, 1),
      P = {};
    for (const k in PAL[i]) P[k] = melange(PAL[i][k], PAL[i + 1][k], f);
    // sous la pluie ou un ciel couvert, tout tire vers le gris de l'heure
    const g = meteo ? bor((meteo.pluie || 0) * 0.55 + max(0, (meteo.nuages || 0) - 0.7) * 0.9, 0, 0.7) : 0;
    if (g > 0.02) {
      const gris = (c, q) => {
        const m = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2;
        return c.map((x) => mixe(x, m * 0.92, g * q));
      };
      P.ciel = P.ciel.map((c) => gris(c, 1));
      ['mont', 'loin', 'mi', 'nue'].forEach((k) => (P[k] = P[k].map((c) => gris(c, 0.7))));
      P.rive[1] *= 1 - g;
      P.feux = max(P.feux, g * 0.5);
    }
    P.el = el;
    P.nuit = bor((-el - 1) / 11, 0, 1);
    return P;
  }

  /* ---------- outils de dessin ---------- */
  const toile = (l, h) => {
    const c = document.createElement('canvas');
    c.width = max(1, round(l));
    c.height = max(1, round(h));
    return c;
  };
  const bandeau = (g, x0, y0, x1, y1, pas) => {
    const d = g.createLinearGradient(x0, y0, x1, y1);
    pas.forEach((p) => d.addColorStop(p[0], p[1]));
    return d;
  };
  const halo = (g, x, y, r, pas) => {
    const d = g.createRadialGradient(x, y, 0, x, y, r);
    pas.forEach((p) => d.addColorStop(p[0], p[1]));
    g.fillStyle = d;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  // un bruit doux, pour les nuages
  const TB = (() => {
    const a = hasard(77),
      t = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) t[i] = a();
    return t;
  })();
  const bruit = (x, y) => {
    const ix = floor(x),
      iy = floor(y),
      fx = x - ix,
      fy = y - iy,
      u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy),
      p = (i, j) => TB[(((iy + j) & 63) << 6) | ((ix + i) & 63)];
    return mixe(mixe(p(0, 0), p(1, 0), u), mixe(p(0, 1), p(1, 1), u), v);
  };
  const nappe = (x, y) =>
    bruit(x, y) * 0.5 + bruit(x * 2.1 + 9, y * 2.1) * 0.26 + bruit(x * 4.3, y * 4.3 + 5) * 0.15 + bruit(x * 8.7, y * 8.7) * 0.09;

  /* ---------- un astre ne passe jamais derrière des mots ---------- */
  // les mots posés sur une scène, ligne par ligne, mesurés là où ils sont ; `pleins` : ce qui occupe toute sa place (le menu de côté)
  function motsDe(scene, racines, pleins) {
    const Z = [];
    if (!scene) return Z;
    const o = scene.getBoundingClientRect(),
      g = document.createRange(),
      pose = (q) => q.width && Z.push([q.left - o.left, q.top - o.top, q.width, q.height]);
    racines.forEach((e) => {
      if (!e || !e.getClientRects().length) return;
      const w = document.createTreeWalker(e, 4);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.data.trim()) continue;
        g.selectNodeContents(n);
        Array.from(g.getClientRects()).forEach(pose);
      }
      e.querySelectorAll('svg').forEach((v) => pose(v.getBoundingClientRect())); // la petite flèche au bout d'une phrase en fait partie
    });
    (pleins || []).forEach((e) => e && e.getClientRects().length && pose(e.getBoundingClientRect()));
    return Z;
  }
  // les boutons posés sur la scène ; `fixes` : ceux de la barre du haut, qui ne défilent pas avec elle
  function boitesDe(scene, dedans, fixes) {
    const o = scene ? scene.getBoundingClientRect() : {left: 0, top: 0},
      lire = (haut) => (e) => {
        const q = e && e.getClientRects().length ? e.getBoundingClientRect() : {width: 0};
        return q.width ? [[q.left - o.left, q.top - haut, q.width, q.height]] : [];
      };
    return [].concat(...Array.from(dedans || [], lire(o.top)), ...Array.from(fixes || [], lire(0)));
  }
  // il garde sa vraie hauteur et glisse jusqu'à la place libre la plus proche ; rend null s'il n'y en a pas. r : son rayon, L : la largeur du ciel
  // Z : les mots, jamais devant lui ; P : les boutons, évités quand il reste de la place
  function degage(xy, r, Z, L, P) {
    const [x, y] = xy;
    if (P && P.length) return degage(xy, r, Z.concat(P), L) || degage(xy, r, Z, L);
    // d'abord bien à l'aise, puis au plus près des mots, quitte à toucher le bord de l'écran
    for (const [m, b] of [
      [r + 7, r + 7],
      [r + 2, r * 0.4]
    ]) {
      const R = Z.filter((z) => y > z[1] - m && y < z[1] + z[3] + m).map((z) => [z[0] - m, z[0] + z[2] + m]),
        libre = (v) => !R.some((q) => v > q[0] && v < q[1]);
      if (libre(x)) return xy;
      const c = []
        .concat(...R)
        .filter((v) => v >= b && v <= L - b && libre(v))
        .sort((p, q) => abs(p - x) - abs(q - x));
      if (c.length) return [c[0], y];
    }
    return null;
  }

  /* ---------- le ciel : dégradé, soleil, lune, étoiles ---------- */
  function ciel(cv, o) {
    const {L, H, d, P, rue} = o,
      g = cv.getContext('2d');
    cv.width = round(L * d);
    cv.height = round(H * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    const T = [0, 0.26, 0.46, 0.64, 0.82, 1];
    g.fillStyle = bandeau(
      g,
      0,
      0,
      0,
      rue,
      P.ciel.map((c, i) => [T[i], css(c)])
    );
    g.fillRect(0, 0, L, rue + 1);
    g.fillStyle = css(P.sol[0]);
    g.fillRect(0, rue, L, H - rue);
    // les étoiles qu'on voit vraiment à cette minute
    if (P.nuit > 0.02 && o.etoiles) {
      o.etoiles.forEach((e) => {
        const a =
          P.nuit * bor(1.25 - e.m * 0.2, 0.16, 1) * (1 - 0.75 * (o.nuages || 0) * (o.nuages || 0)) * bor(1.15 - e.y / (rue * 0.72), 0, 1);
        if (a < 0.03) return;
        const r = bor(1.35 - e.m * 0.22, 0.45, 1.5);
        if (r > 1)
          halo(g, e.x, e.y, r * 5, [
            [0, css([200, 215, 255], a * 0.4)],
            [1, css([200, 215, 255], 0)]
          ]);
        g.fillStyle = css(e.c || [255, 250, 240], a);
        g.beginPath();
        g.arc(e.x, e.y, r, 0, 7);
        g.fill();
      });
    }
    const s = o.soleil;
    if (s) {
      const bas = 1 - bor(P.el / 30, 0, 1),
        v = bor((P.el + 9) / 9, 0, 1);
      g.save();
      g.globalCompositeOperation = 'lighter';
      halo(g, s[0], s[1], L * 0.32 + 190, [
        [0, css(P.feu, 0.55 * v)],
        [0.12, css(P.feu, 0.36 * v)],
        [0.42, css(P.feu, 0.12 * v * (0.5 + bas))],
        [1, css(P.feu, 0)]
      ]);
      g.restore();
      if (P.el > -1.2) {
        const r = 15 + bas * 7;
        halo(g, s[0], s[1], r * 3, [
          [0, css([255, 252, 236], 1)],
          [0.3, css([255, 250, 226], 0.96)],
          [0.36, css(P.feu, 0.5)],
          [1, css(P.feu, 0)]
        ]);
      }
    }
    const l = o.lune;
    if (l && l.on) {
      const r = 13,
        [x, y] = l.xy;
      halo(g, x, y, r * 6, [
        [0, css([200, 214, 255], 0.28 * P.nuit)],
        [1, css([200, 214, 255], 0)]
      ]);
      // la vraie phase : le bord éclairé, puis l'ellipse du terminateur
      const ph = l.phase,
        k = cos(ph * 2 * PI),
        droite = ph < 0.5,
        jour = mixe(0.42, 1, P.nuit);
      g.save();
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = css([150, 165, 215], 0.13 * P.nuit);
      g.fill();
      g.beginPath();
      g.arc(x, y, r, -PI / 2, PI / 2, !droite);
      g.ellipse(x, y, abs(k) * r, r, 0, PI / 2, -PI / 2, droite ? k > 0 : k < 0);
      g.fillStyle = css([255, 248, 230], jour);
      g.fill();
      g.clip();
      const a = hasard(5);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = css([170, 160, 160], 0.2 * jour);
        g.beginPath();
        g.arc(x + (a() - 0.5) * r * 1.7, y + (a() - 0.5) * r * 1.7, 1 + a() * 3.4, 0, 7);
        g.fill();
      }
      g.restore();
    }
  }
  // une nappe de nuages vue en perspective, calculée petite puis étirée : des nuages doux ne demandent pas plus
  function nuages(cv, o) {
    const {L, H, P, rue} = o,
      cou = bor(o.nuages == null ? 0.35 : o.nuages, 0.12, 1),
      l = 232,
      h = 132,
      c = cv.getContext('2d'),
      sx = o.soleil ? o.soleil[0] / L : 0.8,
      I = c.createImageData(l, h),
      D = I.data,
      seuil = mixe(0.6, 0.4, cou),
      asp = L / rue,
      haute = P.nue[1],
      basse = P.nue[0],
      sg = o.graine || 0;
    cv.width = l;
    cv.height = h;
    for (let y = 0; y < h; y++) {
      const up = (1 - y / h) * 1.05 + 0.1,
        di = 1 / (up + 0.06),
        bord = bor((h - y) / (h * 0.24), 0, 1) * bor(y / 7 + 0.3, 0, 1);
      for (let x = 0; x < l; x++) {
        const u = (x / l - 0.5) * asp * 1.35 * di * 1.15 + sg,
          v = di * 2.3 + sg * 0.37,
          n = nappe(u * 1.7, v),
          a = bor((n - seuil) / 0.17, 0, 1),
          i = (y * l + x) * 4;
        if (a <= 0) continue;
        const n2 = nappe((u + (sx - x / l) * 0.42) * 1.7, v + 0.16),
          e = bor((n - n2) * 4.2 + 0.52, 0, 1);
        D[i] = mixe(basse[0], haute[0], e);
        D[i + 1] = mixe(basse[1], haute[1], e);
        D[i + 2] = mixe(basse[2], haute[2], e);
        D[i + 3] = 255 * a * a * (3 - 2 * a) * bord * mixe(0.62, 0.94, cou);
      }
    }
    c.putImageData(I, 0, 0);
  }

  /* ---------- la ville au loin : la montagne, puis deux rangs d'immeubles ---------- */
  // Une image de largeur p, répétée jusqu'au bord : on peut glisser autant qu'on veut, le décor ne finit jamais.
  function repeter(cv, o, dessin) {
    const {d, p, l, h} = o,
      g = cv.getContext('2d');
    cv.width = round(l * d);
    cv.height = round(h * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.save();
    g.beginPath();
    g.rect(0, 0, p, h);
    g.clip();
    dessin(g);
    g.restore();
    const lp = round(p * d);
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let x = lp; x < cv.width; x += lp) g.drawImage(cv, 0, 0, min(lp, cv.width - x), cv.height, x, 0, min(lp, cv.width - x), cv.height);
  }
  const cloche = (t, c, l) => {
    let s = 0;
    for (let k = -1; k < 2; k++) s += Math.exp(-Math.pow((t - c + k) / l, 2));
    return s;
  };
  function montagne(g, p, sol, P, haut) {
    const f = (t) =>
      cloche(t, 0.26, 0.13) +
      0.52 * cloche(t, 0.5, 0.12) +
      0.4 * cloche(t, 0.06, 0.09) +
      0.34 * cloche(t, 0.82, 0.13) +
      nappe(4 + 1.6 * cos(t * 2 * PI), 6 + 1.6 * sin(t * 2 * PI)) * 0.3;
    g.fillStyle = bandeau(g, 0, sol - haut * 1.5, 0, sol - haut * 0.3, [
      [0, css(P.mont[0], 0.96)],
      [1, css(P.mont[1], 0.96)]
    ]);
    g.beginPath();
    g.moveTo(0, sol);
    for (let x = 0; x <= p; x += 2) g.lineTo(x, sol - haut * 0.5 - haut * 0.86 * f(x / p));
    g.lineTo(p, sol);
    g.fill();
  }
  function rang(g, o) {
    const {p, sol, P, paire, h0, h1, l0, l1, graine, feux, pas, al} = o,
      a = hasard(graine),
      [c1, c2] = paire,
      lum = ['#ffe6ae', '#ffd08c', '#ffbf72', '#fff3d2'].map(hex);
    let x = 0;
    while (x < p) {
      let l = l0 + a() * (l1 - l0);
      if (p - x - l < l0) l = p - x;
      const h = h0 + Math.pow(a(), 1.8) * (h1 - h0),
        y = sol - h,
        gen = a();
      g.globalAlpha = al;
      g.fillStyle = bandeau(g, 0, sol - h1, 0, sol, [
        [0, css(c1)],
        [1, css(c2)]
      ]);
      g.fillRect(x, y, l, h);
      if (gen < 0.24) g.fillRect(x + l * 0.22, y - 5, l * 0.56, 6);
      else if (gen < 0.36) {
        g.fillRect(x + l * 0.22, y - 5, l * 0.56, 6);
        g.fillRect(x + l * 0.36, y - 10, l * 0.28, 6);
      } else if (gen < 0.44) {
        g.beginPath();
        g.moveTo(x, y + 0.5);
        g.lineTo(x + l / 2, y - l * 0.4);
        g.lineTo(x + l, y + 0.5);
        g.fill();
      }
      if (gen < 0.5 && gen > 0.3) g.fillRect(x + l * 0.5 - 0.5, y - 10 - a() * 12, 1, 22);
      // un côté pris par la lumière
      g.globalAlpha = al * 0.5 * P.rive[1];
      g.fillStyle = css(P.rive[0]);
      g.fillRect(x + l - 0.8, y, 0.8, h * 0.6);
      if (feux > 0.01)
        for (let yy = y + 3.4; yy < sol - 5; yy += pas * 1.32)
          for (let xx = x + 1.9; xx < x + l - 2; xx += pas) {
            if (a() > feux) continue;
            g.globalAlpha = al * (0.45 + a() * 0.55);
            g.fillStyle = css(lum[floor(a() * 4)]);
            g.fillRect(xx, yy, pas * 0.42, pas * 0.5);
          }
      x += l;
    }
    g.globalAlpha = 1;
  }
  const brume = (g, p, sol, h, P, f) => {
    g.fillStyle = bandeau(g, 0, sol - h, 0, sol, [
      [0, css(P.brume[0], 0)],
      [1, css(P.brume[0], P.brume[1] * f)]
    ]);
    g.fillRect(0, sol - h, p, h);
  };
  // o : {p (période), l (largeur de la toile), h (hauteur, jusqu'à la rue), d, P, e (échelle)}
  function lointain(cv, o) {
    repeter(cv, o, (g) => {
      const {p, h, P, e} = o;
      montagne(g, p, h, P, 74 * e);
      brume(g, p, h, 190 * e, P, 1);
      rang(g, {
        p,
        sol: h,
        P,
        paire: P.loin,
        h0: 34 * e,
        h1: 150 * e,
        l0: 9 * e,
        l1: 25 * e,
        graine: 31,
        feux: P.feux * 0.3,
        pas: 2.9 * e,
        al: 0.74
      });
      brume(g, p, h, 140 * e, P, 1);
    });
  }
  function milieu(cv, o) {
    repeter(cv, o, (g) => {
      const {p, h, P, e} = o;
      rang(g, {
        p,
        sol: h,
        P,
        paire: P.mi,
        h0: 22 * e,
        h1: 104 * e,
        l0: 13 * e,
        l1: 30 * e,
        graine: 77,
        feux: P.feux * 0.52,
        pas: 3.4 * e,
        al: 0.96
      });
      brume(g, p, h, 80 * e, P, 0.8);
    });
  }

  /* ---------- tes tours ---------- */
  // les façades sont fabriquées une fois par échelle : un rang de fenêtres par étage, compté depuis la rue
  const LUM = ['#ffd58a', '#ffbe6a', '#fff0c8', '#ffcf7e', '#ffe3a6'].map(hex);
  function facade(l, h, d, F, P, genre, style, graine) {
    const c = toile(l * d, h * d),
      g = c.getContext('2d'),
      a = hasard(graine),
      or = genre === 'or',
      paire = or ? [hex('#ffdf98'), hex('#e8784e')] : genre === 'fin' ? P.fin : P.fac,
      feux = or ? 0.2 : P.feux;
    g.scale(d, d);
    g.fillStyle = bandeau(g, 0, 0, 0, h, [
      [0, css(paire[0])],
      [0.55, css(melange(paire[0], paire[1], 0.6))],
      [1, css(paire[1])]
    ]);
    g.fillRect(0, 0, l, h);
    // un léger volume : le milieu plus clair que les bords
    g.fillStyle = bandeau(g, 0, 0, l, 0, [
      [0, 'rgba(255,255,255,.07)'],
      [0.35, 'rgba(255,255,255,.03)'],
      [1, 'rgba(0,0,10,.16)']
    ]);
    g.fillRect(0, 0, l, h);
    const n = max(1, round((l - 1.4) / (l < 13 ? 2.75 : l < 26 ? 3.9 : 5.4))),
      pas = (l - 1.6) / n,
      lf = pas * (style === 1 ? 0.5 : 0.62),
      hf = F * (style === 2 ? 0.34 : style === 1 ? 0.66 : 0.48),
      noir = or ? css(hex('#6a2a2c'), 0.62) : css(P.vitre[0], P.vitre[1]);
    for (let y = h - F * 0.5 - hf / 2, e = 0; y > -F; y -= F, e++) {
      if (style === 2 && l > 9) {
        g.fillStyle = or ? 'rgba(255,240,205,.32)' : 'rgba(255,255,255,.085)';
        g.fillRect(0, y + hf + F * 0.12, l, max(0.5, F * 0.1));
      }
      for (let k = 0; k < n; k++) {
        const t = a(),
          x = 0.8 + k * pas + (pas - lf) / 2;
        if (e === 0) {
          // le rez-de-chaussée est toujours éclairé : des vitrines
          g.fillStyle = css(LUM[floor(a() * 5)], or ? 0.95 : mixe(0.35, 0.95, bor(P.feux * 2, 0, 1)));
          g.fillRect(x - pas * 0.12, y - hf * 0.2, lf + pas * 0.24, hf * 1.35);
          continue;
        }
        if (t < feux) g.fillStyle = or ? 'rgba(255,250,232,.96)' : css(LUM[floor(a() * 5)], 0.6 + a() * 0.4);
        else g.fillStyle = noir;
        g.fillRect(x, y, lf, hf);
      }
    }
    if (l > 15 && style !== 2) {
      g.fillStyle = 'rgba(255,255,255,.07)';
      for (let k = 1; k < n; k++) g.fillRect(0.8 + k * pas - 0.3, 0, 0.6, h);
    }
    return c;
  }
  let gar = {cle: ''};
  function garnir(l, h, d, F, P) {
    const cle = [l.toFixed(2), h, d, F.toFixed(2), P.el.toFixed(1), P.feux.toFixed(2)].join();
    if (gar.cle === cle) return gar;
    gar = {cle, fac: [], fin: [], or: null};
    for (let i = 0; i < 9; i++) gar.fac.push(facade(l, h, d, F, P, 'fac', i % 3, 100 + i));
    for (let i = 0; i < 4; i++) gar.fin.push(facade(l, h, d, F, P, 'fin', i % 3, 300 + i));
    gar.or = facade(l, h, d, F, P, 'or', 0, 7);
    return gar;
  }
  // la règle des étages : le plus petit montant rond qui laisse voir chaque étage
  const ETAGES = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
  const etage = (k) => ETAGES.find((e) => e * k >= 5.2) || 10000;

  /* Une tuile de la ville : quelques tours, et leur reflet sous la rue.
     o : {l (largeur), H (bas de la scène), haut (haut de la toile), d, P, rue, k (points par euro),
          tours: [{x, l, v, bas, genre: 'su' | 'muet' | 'futur', fin, ici, graine, parti: [{m, c}], gagne, du: [{m, c}]}]} */
  function tuile(cv, o) {
    const {l: L, H, d, P, rue, k, haut: y0} = o,
      g = cv.getContext('2d'),
      F = etage(k) * k;
    cv.width = round(L * d);
    cv.height = round((H - y0) * d);
    g.setTransform(d, 0, 0, d, 0, -y0 * d);
    o.tours.forEach((t) => {
      const x = t.x + t.l * 0.04,
        l = t.l * 0.8,
        lc = min(t.l * 0.28, 9),
        a = hasard(t.graine + 11),
        h = max(0, t.v) * k,
        yt = rue - h;
      if (t.genre === 'futur') return demain(g, t, x, l, lc, k, F, rue, P);
      if (t.v < 0) return sousSol(g, x, l, t.v * k, rue);
      partis(g, t, x, l, yt, k, F);
      if (h < 0.6) return;
      if (t.genre === 'muet') return muette(g, x, yt, l, h, P);
      const G = garnir(o.l0 * 0.8, ceil(o.hx) + 2, d, F, P);
      corps(g, x, yt, l, h, lc, rue, P, t.fin ? G.fin[t.graine % 4] : G.fac[t.graine % 9], d, false);
      if (t.gagne > 0) {
        // l'argent arrivé ce jour-là : des étages d'or
        const hg = min(h, t.gagne * k);
        if (hg > 2) {
          g.fillStyle = 'rgba(255,214,120,.30)';
          g.fillRect(x, yt, l, hg);
          g.strokeStyle = 'rgba(255,226,150,.98)';
          g.lineWidth = 1;
          g.strokeRect(x - 0.3, yt - 0.3, l + 0.6, hg);
        }
      }
      toits(g, x, yt, l, a, P, t.parti && t.parti.reduce((s, p) => s + p.m, 0) * k > 4);
      if (t.ici) {
        // aujourd'hui, quand tu regardes un autre jour : un liseré d'or
        g.strokeStyle = '#ffd884';
        g.lineWidth = 1.4;
        g.strokeRect(x - 0.7, yt - 0.7, l + 1.4, h + 0.7);
        g.fillStyle = '#ffd884';
        g.fillRect(x + l / 2 - 0.6, yt - 9, 1.2, 9);
        g.beginPath();
        g.arc(x + l / 2, yt - 10, 2, 0, 7);
        g.fill();
      }
    });
    reflet(g, cv, L, rue, H, P, d, y0);
  }
  // ta banque n'a rien montré ce jour-là : la tour est là, dans la brume, sans une lumière
  function muette(g, x, yt, l, h, P) {
    g.globalAlpha = 0.42;
    g.fillStyle = css(P.fac[0]);
    g.fillRect(x, yt, l, h);
    g.globalAlpha = 0.5;
    g.strokeStyle = css(P.verre);
    g.lineWidth = 0.7;
    g.setLineDash([2, 3]);
    g.strokeRect(x + 0.4, yt + 0.4, l - 0.8, h);
    g.setLineDash([]);
    g.globalAlpha = 1;
  }
  function corps(g, x, yt, l, h, lc, rue, P, tex, d, or) {
    g.drawImage(tex, 0, tex.height - min(tex.height, h * d), tex.width, min(tex.height, h * d), x, yt, l, h);
    // le côté qui voit le soleil
    const c1 = or ? hex('#fff0c4') : P.cote[0],
      c2 = or ? hex('#c65f4a') : P.cote[1];
    g.fillStyle = bandeau(g, 0, yt, 0, rue, [
      [0, css(c1)],
      [0.7, css(c2)],
      [1, css(c2)]
    ]);
    g.beginPath();
    g.moveTo(x + l, yt);
    g.lineTo(x + l + lc, yt - lc * 0.6);
    g.lineTo(x + l + lc, rue);
    g.lineTo(x + l, rue);
    g.fill();
    g.fillStyle = or ? '#fffbe8' : css(P.toit);
    g.beginPath();
    g.moveTo(x, yt);
    g.lineTo(x + lc, yt - lc * 0.6);
    g.lineTo(x + l + lc, yt - lc * 0.6);
    g.lineTo(x + l, yt);
    g.fill();
    if (!or && P.rive[1] > 0.02) {
      g.fillStyle = bandeau(g, 0, yt, 0, yt + h * 0.8, [
        [0, css(P.rive[0], P.rive[1])],
        [1, css(P.rive[0], 0)]
      ]);
      g.fillRect(x + l - 0.8, yt, 0.9, h * 0.8);
    }
  }
  // ce qui est sorti ce jour-là : les étages partis, en transparence au-dessus du toit, à la couleur de la dépense
  function partis(g, t, x, l, yt, k, F) {
    let y = yt;
    (t.parti || []).forEach((p) => {
      const h = p.m * k;
      if (h < 0.5) return;
      g.globalAlpha = 0.3;
      g.fillStyle = p.c;
      g.fillRect(x, y - h, l, h);
      g.globalAlpha = 0.96;
      if (h < 2.4) g.fillRect(x, y - max(1.2, h), l, max(1.2, h));
      else {
        g.strokeStyle = p.c;
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y - h + 0.5, l - 1, h - 1);
        if (h > F * 1.6) {
          g.globalAlpha = 0.4;
          g.lineWidth = 0.7;
          g.beginPath();
          for (let yy = y - F; yy > y - h + 1; yy -= F) {
            g.moveTo(x, yy);
            g.lineTo(x + l, yy);
          }
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      y -= h;
    });
  }
  // demain : le plancher sûr en béton, le reste en verre et en échafaudage ; en rouge, ce qui va être prélevé
  function demain(g, t, x, l, lc, k, F, rue, P) {
    const h = max(0, t.v) * k,
      yt = rue - h,
      hb = max(0, min(t.v, t.bas)) * k,
      yb = rue - hb,
      al = t.al == null ? 1 : t.al;
    if (t.v < 0) {
      g.globalAlpha = al;
      sousSol(g, x, l, t.v * k, rue);
      g.globalAlpha = 1;
      return;
    }
    g.globalAlpha = al;
    if (hb > 0.8) {
      const c = melange(P.fac[0], P.fac[1], 0.55),
        a = hasard(t.graine + 3);
      g.fillStyle = bandeau(g, 0, yb, 0, rue, [
        [0, css(melange(c, P.verre, 0.1))],
        [1, css(melange(c, P.fac[1], 0.7))]
      ]);
      g.fillRect(x, yb, l, hb);
      g.fillStyle = css(melange(c, P.cote[0], 0.3));
      g.beginPath();
      g.moveTo(x + l, yb);
      g.lineTo(x + l + lc, yb - lc * 0.6);
      g.lineTo(x + l + lc, rue);
      g.lineTo(x + l, rue);
      g.fill();
      // quelques lampes de chantier
      const n = max(1, round(l / 3.2));
      g.fillStyle = css(melange(P.verre, hex('#8fd8ff'), 0.5), 0.72);
      for (let y = rue - F * 1.4; y > yb + 2; y -= F)
        if (a() < 0.36) g.fillRect(x + 1 + floor(a() * n) * ((l - 1.6) / n), y, max(1.2, l * 0.16), F * 0.42);
    }
    const hv = yb - yt;
    if (hv > 0.8) {
      g.fillStyle = css(P.verre, 0.13);
      g.fillRect(x, yt, l, hv);
      g.strokeStyle = css(P.verre, 0.9);
      g.lineWidth = 0.8;
      g.strokeRect(x + 0.4, yt + 0.4, l - 0.8, hv);
      g.strokeStyle = css(P.verre, 0.42);
      g.lineWidth = 0.6;
      g.beginPath();
      for (let y = yt + F; y < yb - 1; y += F) {
        g.moveTo(x, y);
        g.lineTo(x + l, y);
      }
      const p = max(F * 2, l * 0.9);
      for (let y = yt; y < yb - p * 0.6; y += p) {
        const z = min(yb, y + p);
        g.moveTo(x, y);
        g.lineTo(x + l, z);
        g.moveTo(x + l, y);
        g.lineTo(x, z);
      }
      g.stroke();
    } else if (h > 1) {
      g.fillStyle = css(P.verre, 0.9);
      g.fillRect(x, yt, l, 1);
    }
    dus(g, t, x, l, yt, k, al);
    g.globalAlpha = 1;
    if (t.gagne > 0) {
      const hg = min(h, t.gagne * k);
      g.globalAlpha = al;
      g.fillStyle = 'rgba(255,214,120,.34)';
      g.fillRect(x, yt, l, hg);
      g.strokeStyle = 'rgba(255,226,150,1)';
      g.lineWidth = 1.1;
      g.strokeRect(x, yt, l, hg);
    }
    g.globalAlpha = 1;
  }
  // ce qui va être prélevé : des étages en pointillé, encore là, déjà promis
  function dus(g, t, x, l, yt, k, al) {
    let y = yt;
    (t.du || []).forEach((p) => {
      const h = p.m * k;
      if (h < 1.4) return;
      g.fillStyle = p.c;
      g.globalAlpha = al * 0.24;
      g.fillRect(x, y - h, l, h);
      g.globalAlpha = al * 0.95;
      g.strokeStyle = p.c;
      g.lineWidth = 0.9;
      g.setLineDash([2, 1.8]);
      g.strokeRect(x + 0.5, y - h + 0.5, l - 1, max(0.5, h - 1));
      g.setLineDash([]);
      y -= h;
    });
    g.globalAlpha = 1;
  }
  // sous zéro : il n'y a plus de tour, seulement un sous-sol éclairé en rouge
  function sousSol(g, x, l, h, rue) {
    const p = min(42, -h * 0.6 + 2);
    g.fillStyle = bandeau(g, 0, rue, 0, rue + p, [
      [0, 'rgba(255,108,92,.95)'],
      [1, 'rgba(150,30,50,.75)']
    ]);
    g.fillRect(x, rue + 0.5, l, p);
    g.fillStyle = 'rgba(255,220,205,.9)';
    for (let y = rue + 4; y < rue + p - 2; y += 5) g.fillRect(x + l * 0.2, y, l * 0.6, 1.2);
    g.strokeStyle = 'rgba(255,150,132,.9)';
    g.lineWidth = 0.9;
    g.setLineDash([2, 2]);
    g.strokeRect(x + 0.5, rue - 9, l - 1, 9);
    g.setLineDash([]);
  }
  // sur les toits : une antenne, une citerne, un jardin
  function toits(g, x, yt, l, a, P, occupe) {
    if (occupe || l < 6) return;
    const t = a(),
      c = css(melange(P.fac[1], P.toit, 0.25));
    g.fillStyle = c;
    if (t < 0.24) {
      const h = 5 + a() * 14;
      g.fillRect(x + l * (0.3 + a() * 0.4), yt - h, 0.9, h);
      g.fillStyle = 'rgba(255,120,105,.95)';
      g.fillRect(x + l * 0.3, yt - 1, 0, 0);
    } else if (t < 0.42) {
      const w = min(l * 0.42, 9);
      g.fillRect(x + l * 0.16, yt - w * 0.5, w, w * 0.5);
      g.fillRect(x + l * 0.16 + w * 0.2, yt - w * 0.75, w * 0.6, w * 0.3);
    } else if (t < 0.56) {
      g.fillStyle = css(melange(hex('#2f8f6a'), P.fac[1], P.nuit * 0.72));
      const n = max(2, round(l / 4));
      for (let i = 0; i < n; i++) {
        g.beginPath();
        g.arc(x + (l * (i + 0.6)) / (n + 0.2), yt - 0.8, 1.1 + a() * 1.3, PI, 0);
        g.fill();
      }
    } else if (t < 0.64 && l > 9) {
      g.fillRect(x + l * 0.2, yt - 2.4, l * 0.6, 2.4);
    }
  }
  /* ---------- la rue, et la ville qui s'y reflète ---------- */
  // le reflet : la ville retournée, écrasée et adoucie en la passant par une petite image
  function reflet(g, cv, L, rue, H, P, d, y0) {
    const hr = min(150, H - rue - 18),
      h = min(rue - y0, 300);
    if (hr < 8 || h < 8) return;
    const z = toile((L * d) / 3, 96),
      y = z.getContext('2d');
    y.setTransform(1, 0, 0, -1, 0, z.height);
    y.drawImage(cv, 0, (rue - y0 - h) * d, cv.width, h * d, 0, 0, z.width, z.height);
    g.globalAlpha = bor(0.35 + P.nuit * 0.5 + P.rive[1] * 0.2, 0.35, 0.8);
    g.drawImage(z, 0, rue + 18, L, hr);
    g.globalAlpha = 1;
  }
  // La chaussée, les palmiers, les réverbères, l'eau de pluie qui brille : une image de largeur p, répétée.
  // o : {p, l, h (hauteur de la toile), t (ce qui dépasse au-dessus de la rue), d, P, e, nuit (la couleur du bas de l'écran)}
  function rue(cv, o) {
    repeter(cv, o, (g) => {
      const {p, h, t, P, e, nuit} = o,
        r = 18;
      const a = hasard(9);
      g.fillStyle = css(P.sol[1], 0.3);
      for (let i = 0; i < p / 5; i++) {
        const x = a() * p,
          y = t + r + 2 + Math.pow(a(), 1.4) * min(150, h - t - r),
          l = 30 + a() * 110,
          hh = 0.8 + a();
        g.fillRect(x, y, l, hh);
        g.fillRect(x - p, y, l, hh);
      }
      g.fillStyle = bandeau(g, 0, t + r, 0, h, [
        [0, css(nuit, 0.1)],
        [0.46, css(nuit, 0.76)],
        [0.8, css(nuit, 1)],
        [1, css(nuit, 1)]
      ]);
      g.fillRect(0, t + r, p, h - t - r);
      g.fillStyle = bandeau(g, 0, t, 0, t + r, [
        [0, css(melange(P.rue, [255, 255, 255], 0.16))],
        [0.14, css(P.rue)],
        [1, css(melange(P.rue, nuit, 0.55))]
      ]);
      g.fillRect(0, t, p, r);
      g.fillStyle = css(melange(P.toit, [255, 226, 176], 0.6), 0.9);
      g.fillRect(0, t - 0.5, p, 1);
      g.fillStyle = 'rgba(255,232,186,.55)';
      for (let x = 0; x < p; x += 16) g.fillRect(x, t + 9, 7, 0.9);
      const b = hasard(8),
        feuille = css(melange(hex('#1f6b52'), hex('#0b0819'), bor(0.25 + P.nuit * 0.8, 0, 1))),
        tronc = css(melange(hex('#5a4038'), hex('#0b0819'), bor(0.3 + P.nuit * 0.8, 0, 1)));
      for (let x0 = 0; x0 < p - 1; x0 += 52 * e) {
        const x = x0 + (14 + b() * 10) * e,
          ht = (13 + b() * 6) * e;
        g.strokeStyle = tronc;
        g.lineWidth = 1.2 * e;
        g.beginPath();
        g.moveTo(x, t);
        g.quadraticCurveTo(x + 1.6 * e, t - ht * 0.5, x + 0.6 * e, t - ht);
        g.stroke();
        g.strokeStyle = feuille;
        g.lineWidth = 1.25 * e;
        g.beginPath();
        for (let f = 0; f < 7; f++) {
          const an = PI * (1.05 + 0.15 * f);
          g.moveTo(x + 0.6 * e, t - ht);
          g.quadraticCurveTo(x + cos(an) * 5.4 * e, t - ht + sin(an) * 6.6 * e, x + cos(an) * 9.8 * e, t - ht + (sin(an) * 4 + 4.4) * e);
        }
        g.stroke();
        const xl = x0 + 42 * e;
        g.strokeStyle = css(melange(P.rue, [20, 16, 40], 0.4));
        g.lineWidth = e;
        g.beginPath();
        g.moveTo(xl, t);
        g.lineTo(xl, t - 11 * e);
        g.lineTo(xl + 3 * e, t - 12 * e);
        g.stroke();
        if (P.feux > 0.15) {
          const f = min(1, P.feux * 2);
          g.save();
          g.globalCompositeOperation = 'lighter';
          halo(g, xl + 3 * e, t - 11 * e, 7 * e, [
            [0, 'rgba(255,222,150,' + 0.9 * f + ')'],
            [0.3, 'rgba(255,200,120,' + 0.4 * f + ')'],
            [1, 'rgba(255,180,100,0)']
          ]);
          g.restore();
        }
      }
    });
  }
  // La tour choisie, seule sur sa toile : tout en or, avec sa flèche. Rend la marge à gauche et la hauteur du toit.
  function elue(cv, o) {
    const {t, d, P, rue, k, H} = o,
      l = t.l * 0.8,
      lc = min(t.l * 0.28, 9),
      m = 26,
      L = l + lc + m * 2,
      y0 = o.haut,
      g = cv.getContext('2d'),
      F = etage(k) * k,
      h = max(0, t.v) * k,
      yt = rue - h;
    cv.width = round(L * d);
    cv.height = round((H - y0) * d);
    g.setTransform(d, 0, 0, d, 0, -y0 * d);
    if (t.v < 0) {
      sousSol(g, m, l, t.v * k, rue);
      g.strokeStyle = '#ffe3dc';
      g.lineWidth = 1.4;
      g.strokeRect(m - 1, rue + 0.5, l + 2, min(42, -t.v * k * 0.6 + 2));
      return {l: L, m, yt: rue};
    }
    partis(g, t, m, l, yt, k, F);
    if (t.genre === 'futur') dus(g, t, m, l, yt, k, 1);
    if (h > 0.6) corps(g, m, yt, l, h, lc, rue, P, garnir(o.l0 * 0.8, ceil(o.hx) + 2, d, F, P).or, d, true);
    const pile = (t.parti || []).concat(t.genre === 'futur' ? t.du || [] : []).reduce((s, p) => s + p.m, 0) * k;
    if (pile < 3) {
      g.fillStyle = '#fff6dc';
      g.fillRect(m + l / 2 - 0.6, yt - 16, 1.2, 16);
      g.beginPath();
      g.arc(m + l / 2, yt - 16, 1.8, 0, 7);
      g.fill();
    }
    reflet(g, cv, L, rue, H, P, d, y0);
    return {l: L, m, yt};
  }
  window.VILLE = {
    motsDe,
    boitesDe,
    degage,
    couleurs,
    ciel,
    nuages,
    lointain,
    milieu,
    tuile,
    rue,
    elue,
    etage,
    css,
    hex,
    melange,
    halo,
    bandeau,
    hasard,
    toile,
    nappe,
    bor,
    mixe
  };
})();
