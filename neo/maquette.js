'use strict';
/* La maquette : une ville posée sur un plateau, vue de biais, qu'on fait tourner du doigt.
   Rien ici ne connaît tes comptes : « Futur » et « Gagner » donnent des immeubles, des couleurs et une lumière.
   Pas de 3D : dans cette vue sans fuite, une façade reste un parallélogramme. Une image de façade étirée suffit, le téléphone
   ne calcule presque rien, et rien n'est redessiné tant que la ville ne bouge pas. */
(function () {
  const V = window.VILLE;
  if (!V) return;
  const {css, hex, melange, hasard, halo, bandeau, bor, mixe, toile} = V;
  const {sin, cos, abs, max, min, round, floor, PI, hypot} = Math;

  /* ---------- les façades, peintes une fois par lumière ---------- */
  const TR = 20, // une travée et un étage de façade, en points d'image
    ET = 24,
    TRAVEES = 8,
    ETAGES = 18;
  // le crépi (jour, puis nuit), la forme des fenêtres, le toit
  const STYLES = [
    {jour: '#e9c7a2', nuit: '#4a3560', f: 'carre', toit: '#c96a4e'},
    {jour: '#dfe6ef', nuit: '#2c2c60', f: 'bande', toit: '#8d97b8'},
    {jour: '#f0a58f', nuit: '#5a2f56', f: 'balcon', toit: '#8d5a6d'},
    {jour: '#9db7d8', nuit: '#26305f', f: 'verre', toit: '#6f86b0'},
    {jour: '#f3dfae', nuit: '#54405c', f: 'haute', toit: '#b98a55'},
    {jour: '#b7a6dc', nuit: '#3a2c70', f: 'carre', toit: '#7b69ac'},
    {jour: '#a8cfc0', nuit: '#2b3f5c', f: 'balcon', toit: '#6b9a8b'},
    {jour: '#f7f1e6', nuit: '#453c68', f: 'haute', toit: '#c7b7a5'}
  ];
  const FEUX = ['#ffdf9a', '#ffc873', '#ffeec4', '#ffb27a', '#ffd6a0', '#bfe3ff'];
  function facade(st, P, ombre, n) {
    // ombre : 0 côté lumière, 1 de biais, 2 à l'ombre
    const c = toile(TRAVEES * TR, ETAGES * ET),
      g = c.getContext('2d'),
      al = hasard(n * 7 + 3),
      nu = P.nuit,
      base = melange(hex(st.jour), hex(st.nuit), max(nu, bor((14 - P.el) / 26, 0, 1) * 0.72)),
      lum = [1.1, 0.86, 0.62][ombre],
      teinte = melange(base, P.rive[0], (1 - nu) * [0.16, 0.05, 0][ombre] + nu * [0.1, 0.03, 0][ombre]).map((x) => bor(x * lum, 0, 255)),
      vitre = melange(P.vitre[0], P.ciel[3], 0.16 + 0.2 * (1 - nu)).map((x) => x * [1.05, 0.9, 0.74][ombre]),
      feux = bor(P.feux * 1.25, 0.03, 0.72);
    g.fillStyle = css(teinte);
    g.fillRect(0, 0, c.width, c.height);
    for (let e = 0; e < ETAGES; e++)
      for (let t = 0; t < TRAVEES; t++) {
        const x = t * TR,
          y = e * ET,
          on = al() < feux,
          coul = on ? hex(FEUX[floor(al() * FEUX.length)]) : vitre,
          [fx, fy, fl, fh] =
            st.f === 'bande'
              ? [0, 7, TR, 11]
              : st.f === 'verre'
                ? [1.5, 2.5, TR - 3, ET - 4]
                : st.f === 'haute'
                  ? [6, 5, 8, 15]
                  : [4.5, 6, 11, 11.5];
        g.fillStyle = on
          ? bandeau(g, 0, y + fy, 0, y + fy + fh, [
              [0, css(coul.map((v) => min(255, v * 1.03)))],
              [1, css(melange(coul, [255, 140, 80], 0.34))]
            ])
          : css(coul.map((v) => v * (0.9 + 0.2 * al())));
        g.fillRect(x + fx, y + fy, fl, fh);
        if (!on && nu < 0.6 && st.f !== 'bande') {
          g.fillStyle = css([255, 255, 255], 0.14);
          g.fillRect(x + fx, y + fy, fl * 0.42, fh);
        }
        if (st.f === 'balcon') {
          g.fillStyle = css(teinte.map((v) => min(255, v * 1.28)));
          g.fillRect(x + 2, y + ET - 6, TR - 4, 2);
          g.fillStyle = css(teinte.map((v) => v * 0.62));
          g.fillRect(x + 2, y + ET - 4, TR - 4, 3);
        }
      }
    g.fillStyle = css(
      teinte.map((v) => min(255, v * 1.2)),
      0.7
    );
    for (let e = 0; e <= ETAGES; e++) g.fillRect(0, e * ET - 1, c.width, st.f === 'bande' ? 2.4 : 1);
    return c;
  }
  let MATIERE = null,
    CHANTIER = null;
  // les matières de cette lumière : trois faces par style, un arbre, un palmier, un réverbère.
  // Fabriquées une façade à la fois, pour pouvoir être préparées entre deux gestes
  function matiere(P) {
    const cle = cleDe(P);
    if (MATIERE && MATIERE.cle === cle) return MATIERE;
    const G = preparer(P);
    while (!G.next().done);
    return MATIERE;
  }
  const cleDe = (P) => [round(P.el * 2), round(P.nuit * 20)].join();
  function* preparer(P) {
    const cle = cleDe(P);
    if (MATIERE && MATIERE.cle === cle) return;
    if (!CHANTIER || CHANTIER.cle !== cle) CHANTIER = {cle, F: STYLES.map(() => [])};
    const F = CHANTIER.F;
    for (let i = 0; i < STYLES.length; i++)
      for (let o = 0; o < 3; o++)
        if (!F[i][o]) {
          F[i][o] = facade(STYLES[i], P, o, i);
          yield;
        }
    if (MATIERE && MATIERE.cle === cle) return;
    MATIERE = finir(cle, F, P);
    CHANTIER = null;
  }
  function finir(cle, F, P) {
    const k = max(P.nuit, bor((14 - P.el) / 26, 0, 1) * 0.72),
      T = STYLES.map((s) => melange(hex(s.toit), [44, 36, 84], k * 0.72));
    const vert = melange([92, 158, 96], [34, 62, 78], k),
      arbre = toile(56, 72),
      a = arbre.getContext('2d');
    a.fillStyle = css(melange([110, 80, 60], [44, 32, 60], k));
    a.fillRect(26, 48, 4.5, 22);
    [
      [28, 34, 20, 1],
      [20, 40, 13, 0.86],
      [38, 41, 12, 0.8],
      [23, 26, 12, 1.22]
    ].forEach(([x, y, r, l]) => {
      a.fillStyle = css(vert.map((v) => bor(v * l, 0, 255)));
      a.beginPath();
      a.arc(x, y, r, 0, 7);
      a.fill();
    });
    const palme = toile(72, 92),
      p = palme.getContext('2d');
    p.strokeStyle = css(melange([140, 104, 74], [52, 40, 70], k));
    p.lineWidth = 4;
    p.beginPath();
    p.moveTo(34, 90);
    p.quadraticCurveTo(40, 60, 37, 34);
    p.stroke();
    for (let i = 0; i < 9; i++) {
      const an = -PI * 0.98 + (i / 8) * PI * 0.96 + 0.02,
        L = 30 + (i % 2) * 4;
      p.strokeStyle = css(vert.map((v) => bor(v * (0.8 + (i % 3) * 0.22), 0, 255)));
      p.lineWidth = 5;
      p.beginPath();
      p.moveTo(37, 33);
      p.quadraticCurveTo(37 + cos(an) * L * 0.62, 33 + sin(an) * L * 0.62 - 7, 37 + cos(an) * L, 33 + sin(an) * L + 11);
      p.stroke();
    }
    const lampe = toile(64, 64);
    halo(lampe.getContext('2d'), 32, 32, 32, [
      [0, css([255, 214, 140], 0.85)],
      [0.18, css([255, 196, 120], 0.4)],
      [0.5, css([255, 170, 96], 0.13)],
      [1, css([255, 170, 96], 0)]
    ]);
    return {cle, F, T, arbre, palme, lampe, vert, k, P};
  }

  /* ---------- une maquette sur une toile ---------- */
  function creer(cv) {
    const g = cv.getContext('2d'),
      C = {az: 0.6, el: 0.55, k: 3, cx: 0, cy: 0, cz: 0, ox: 0, oy: 0}, // le point (cx,cy,cz) est posé en (ox,oy) à l'écran
      O = {L: 0, H: 0, d: 1};
    let ca = 1,
      sa = 0,
      se = 0.5,
      ce = 0.87,
      M = null;
    const pret = () => {
      ca = cos(C.az);
      sa = sin(C.az);
      se = sin(C.el);
      ce = cos(C.el);
    };
    const X = (x, z) => C.ox + ((x - C.cx) * ca - (z - C.cz) * sa) * C.k,
      Y = (x, y, z) => C.oy + (((x - C.cx) * sa + (z - C.cz) * ca) * se - (y - C.cy) * ce) * C.k;
    const quad = (L, f) => {
      g.setTransform(O.d, 0, 0, O.d, 0, 0);
      g.beginPath();
      L.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0], p[2]), Y(p[0], p[1], p[2])));
      g.closePath();
      g.fillStyle = f;
      g.fill();
    };
    // la lumière vient de la gauche de l'écran : une face est claire, de biais ou à l'ombre selon l'angle
    const ombre = (nx, nz) => {
      const l = -(nx * ca - nz * sa) * 0.8 + (nx * sa + nz * ca) * 0.34;
      return l > 0.36 ? 0 : l > -0.18 ? 1 : 2;
    };
    // les deux faces visibles d'une boîte : [début, fin, normale], de gauche à droite à l'écran
    const faces = (x0, z0, x1, z1) => {
      const R = [];
      if (abs(ca) > 0.004) R.push(ca > 0 ? [x0, z1, x1, z1, 0, 1] : [x1, z0, x0, z0, 0, -1]);
      if (abs(sa) > 0.004) R.push(sa > 0 ? [x1, z1, x1, z0, 1, 0] : [x0, z0, x0, z1, -1, 0]);
      return R;
    };
    return {
      C,
      debut(L, H, d, P) {
        O.L = L;
        O.H = H;
        O.d = d;
        M = matiere(P);
        const w = round(L * d),
          h = round(H * d);
        if (cv.width !== w || cv.height !== h) {
          cv.width = w;
          cv.height = h;
        }
        pret();
        g.setTransform(d, 0, 0, d, 0, 0);
        g.globalAlpha = 1;
        g.clearRect(0, 0, L, H);
        return M;
      },
      pret,
      proj: (x, y, z) => [X(x, z), Y(x, y, z)],
      // le point du sol sous le doigt
      sol(px, py) {
        const u = (px - C.ox) / C.k,
          v = ((py - C.oy) / C.k - C.cy * ce) / se;
        return [C.cx + u * ca + v * sa, C.cz - u * sa + v * ca];
      },
      // plus c'est grand, plus c'est près de toi : on peint dans cet ordre
      pres: (x, z) => x * sa + z * ca,
      alpha(a) {
        g.globalAlpha = a;
      },
      plaque: (x0, z0, x1, z1, y, f) =>
        quad(
          [
            [x0, y, z0],
            [x1, y, z0],
            [x1, y, z1],
            [x0, y, z1]
          ],
          f
        ),
      quad,
      // la tranche d'une dalle : ses deux bords visibles
      tranche(x0, z0, x1, z1, y0, y1, c) {
        faces(x0, z0, x1, z1).forEach(([ax, az, bx, bz, nx, nz]) =>
          quad(
            [
              [ax, y1, az],
              [bx, y1, bz],
              [bx, y0, bz],
              [ax, y0, az]
            ],
            css(c.map((v) => v * [1.1, 0.86, 0.66][ombre(nx, nz)]))
          )
        );
      },
      // un immeuble : deux façades étirées et un toit. o : {st, etages, haut, toit, neon}
      boite(x0, z0, x1, z1, y0, h, o) {
        if (h <= 0) return;
        const st = o.st % STYLES.length,
          n = max(1, min(ETAGES, round(o.etages || h / 3)));
        faces(x0, z0, x1, z1).forEach(([ax, az, bx, bz, nx, nz], i) => {
          const l = hypot(bx - ax, bz - az),
            t = max(1, min(TRAVEES, round(o.travees || l / 2.6))),
            sw = t * TR,
            sh = n * ET,
            dx = X(bx, bz) - X(ax, az),
            dy = Y(bx, 0, bz) - Y(ax, 0, az),
            im = M.F[st][ombre(nx, nz)];
          g.setTransform((dx / sw) * O.d, (dy / sw) * O.d, 0, ((h * ce * C.k) / sh) * O.d, X(ax, az) * O.d, Y(ax, y0 + h, az) * O.d);
          g.drawImage(im, ((i * 3 + (o.graine || 0)) % (TRAVEES - t + 1)) * TR, 0, sw, sh, 0, 0, sw, sh);
        });
        const c = o.toit ? hex(o.toit) : M.T[st],
          y = y0 + h;
        this.plaque(x0, z0, x1, z1, y, css(c.map((v) => min(255, v * 1.24))));
        const m = min(x1 - x0, z1 - z0) * 0.09;
        this.plaque(x0 + m, z0 + m, x1 - m, z1 - m, y, css(c.map((v) => v * 0.9)));
      },
      // des faces d'une seule couleur : une cheminée, un socle, une cabine
      bloc(x0, z0, x1, z1, y0, h, c) {
        this.tranche(x0, z0, x1, z1, y0, y0 + h, c);
        this.plaque(x0, z0, x1, z1, y0 + h, css(c.map((v) => min(255, v * 1.26))));
      },
      pyramide(x0, z0, x1, z1, y0, h, c) {
        const mx = (x0 + x1) / 2,
          mz = (z0 + z1) / 2;
        // les quatre pans, du plus loin au plus près
        [
          [x0, z0, x1, z0, 0, -1],
          [x1, z0, x1, z1, 1, 0],
          [x1, z1, x0, z1, 0, 1],
          [x0, z1, x0, z0, -1, 0]
        ]
          .sort((a, b) => a[4] * sa + a[5] * ca - (b[4] * sa + b[5] * ca))
          .forEach(([ax, az, bx, bz, nx, nz]) =>
            quad(
              [
                [ax, y0, az],
                [bx, y0, bz],
                [mx, y0 + h, mz]
              ],
              css(c.map((v) => min(255, v * [1.24, 0.96, 0.7][ombre(nx, nz)])))
            )
          );
      },
      // un toit à deux pans, faîtage le long de x
      pente(x0, z0, x1, z1, y0, h, c) {
        const mz = (z0 + z1) / 2,
          pan = (z, nz) =>
            quad(
              [
                [x0, y0, z],
                [x1, y0, z],
                [x1, y0 + h, mz],
                [x0, y0 + h, mz]
              ],
              css(c.map((v) => min(255, v * [1.22, 0.98, 0.72][ombre(0, nz)])))
            ),
          pignon = (x, nx) =>
            quad(
              [
                [x, y0, z0],
                [x, y0, z1],
                [x, y0 + h, mz]
              ],
              css(c.map((v) => v * [1.05, 0.84, 0.6][ombre(nx, 0)]))
            );
        const L = [
          [() => pan(z0, -1), -ca],
          [() => pan(z1, 1), ca],
          [() => pignon(x0, -1), -sa],
          [() => pignon(x1, 1), sa]
        ];
        L.sort((a, b) => a[1] - b[1]).forEach((q) => q[0]());
      },
      ligne(a, b, c, l) {
        g.setTransform(O.d, 0, 0, O.d, 0, 0);
        g.strokeStyle = c;
        g.lineWidth = l;
        g.beginPath();
        g.moveTo(X(a[0], a[2]), Y(a[0], a[1], a[2]));
        g.lineTo(X(b[0], b[2]), Y(b[0], b[1], b[2]));
        g.stroke();
      },
      // une image toujours face à toi, posée par le pied
      image(im, x, y, z, h) {
        const t = h * C.k,
          l = (t * im.width) / im.height;
        g.setTransform(O.d, 0, 0, O.d, 0, 0);
        g.drawImage(im, X(x, z) - l / 2, Y(x, y, z) - t, l, t);
      },
      lueur(x, y, z, r, a, im) {
        if (a < 0.02) return;
        const t = r * C.k,
          b = g.globalAlpha;
        g.setTransform(O.d, 0, 0, O.d, 0, 0);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = b * a;
        g.drawImage(im || M.lampe, X(x, z) - t, Y(x, y, z) - t, 2 * t, 2 * t);
        g.globalAlpha = b;
        g.globalCompositeOperation = 'source-over';
      },
      rond(x, y, z, r, c) {
        g.setTransform(O.d, 0, 0, O.d, 0, 0);
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(X(x, z), Y(x, y, z), r * C.k, r * C.k * se, 0, 0, 7);
        g.fill();
      },
      cercle(x, y, z, r, c, l) {
        g.setTransform(O.d, 0, 0, O.d, 0, 0);
        g.strokeStyle = c;
        g.lineWidth = l;
        g.beginPath();
        g.ellipse(X(x, z), Y(x, y, z), r * C.k, r * C.k * se, 0, 0, 7);
        g.stroke();
      },
      // un disque dressé, face à toi : une horloge, une enseigne
      cadran(x, y, z, r, c) {
        g.setTransform(O.d, 0, 0, O.d, 0, 0);
        g.fillStyle = c;
        g.beginPath();
        g.arc(X(x, z), Y(x, y, z), r * C.k, 0, 7);
        g.fill();
      },
      // une image étirée sur un mur : (sx,sy,sw,sh) dans l'image, du point a au point b au sol, de y0 à y0 + h
      mur(im, sx, sy, sw, sh, ax, az, bx, bz, y0, h) {
        const dx = X(bx, bz) - X(ax, az),
          dy = Y(bx, 0, bz) - Y(ax, 0, az);
        if (h <= 0 || abs(dx) < 0.05 || sw < 0.5 || sh < 0.5) return;
        g.setTransform((dx / sw) * O.d, (dy / sw) * O.d, 0, ((h * ce * C.k) / sh) * O.d, X(ax, az) * O.d, Y(ax, y0 + h, az) * O.d);
        g.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      },
      faces,
      g,
      ombre
    };
  }
  // quelqu'un, debout dans la rue : toi. Peint une fois par lumière
  let QUI = null,
    QUI2 = null;
  function passant(P) {
    if (QUI && QUI2 === cleDe(P)) return QUI;
    QUI2 = cleDe(P);
    const c = toile(40, 84),
      g = c.getContext('2d'),
      n = max(P.nuit, bor((14 - P.el) / 26, 0, 1) * 0.72),
      q = (h) => css(melange(hex(h), [40, 32, 78], n * 0.34)),
      trait = (co, l, L) => {
        g.strokeStyle = q(co);
        g.lineWidth = l;
        g.beginPath();
        L.forEach((p, i) => g[i % 2 ? 'lineTo' : 'moveTo'](p[0], p[1]));
        g.stroke();
      },
      rond = (co, y, r, a) => {
        g.fillStyle = q(co);
        g.beginPath();
        g.arc(20, y, r, a, a ? 0 : 7);
        g.fill();
      };
    g.lineCap = 'round';
    trait('#3b3f7a', 8, [
      [15, 80],
      [17, 52],
      [26, 80],
      [23, 52]
    ]);
    trait('#ffb648', 17, [
      [20, 48],
      [20, 33]
    ]);
    trait('#ffb648', 6, [
      [13, 32],
      [8, 50],
      [27, 32],
      [33, 16]
    ]);
    rond('#8a5636', 14, 9, 0);
    rond('#2a1a20', 11, 9.4, PI);
    return (QUI = c);
  }
  window.MAQUETTE = {creer, preparer, passant, STYLES, ETAGES};
})();
