'use strict';
/* Le mode bureau : ta page posée sur un bureau, qui vit toute seule.
   La ville est celle de l'accueil, à l'heure et sous le ciel de chez toi. Devant, une tour par soir : aujourd'hui en doré, puis les
   45 jours qui viennent. Derrière, quatre grandes tours écrivent l'heure avec leurs fenêtres allumées ; une fois par minute, elles
   écrivent ce que tu peux dépenser par jour.
   Chaque couche est peinte une fois : rien n'est redessiné tant que l'heure, le ciel ou le jour choisi ne changent pas.
   Aucun chiffre n'est calculé ici : ils viennent de l'accueil (HORIZON.mots), du point du jour et des fiches. */
(function () {
  const NEO = window.NEO,
    VILLE = window.VILLE,
    B = () => window.BUDGET,
    HO = () => window.HORIZON,
    $ = (id) => document.getElementById(id);
  if (!NEO || !VILLE || !window.ASTRES || !window.HORIZON) return;
  const {max, min, abs, round, floor, sin, cos, hypot, ceil} = Math,
    borne = (v, a, z) => min(z, max(a, v)),
    AVANCE = 45,
    RYTHME = 9000,
    VEILLE = 5 * 6e4;

  const P = {
    on: false,
    el: null,
    L: 0,
    H: 0,
    d: 1,
    jour: 0,
    F: [],
    k: 0, // hauteur d'un euro, en points
    N: [],
    rang: 0, // la nouvelle affichée
    jusque: 0,
    force: 'heure',
    bouge: 0,
    passe: 0,
    auto: false,
    voulu: false
  };
  const ICO = {
    bureau:
      '<rect x="3" y="4" width="18" height="12.500" rx="2.200"/><path d="M12 16.500V20M8 20.500h8M7 13V9.500h2.600V13M11 13V7.200h2.600V13M15 13v-2.300h2.200V13"/>',
    plein: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    reduire: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
    aide: '<path d="M9.200 9.200a2.900 2.900 0 115 2c-1 .9-2.200 1.400-2.200 2.900M12 17.500v.1"/><circle cx="12" cy="12" r="9"/>'
  };
  const choisi = () => NEO.T.auj + P.jour;

  /* ---------- les chiffres en fenêtres : cinq de large, neuf de haut ---------- */
  const CH = {
    0: '01110 10001 10001 10001 10001 10001 10001 10001 01110',
    1: '00100 01100 10100 00100 00100 00100 00100 00100 11111',
    2: '01110 10001 00001 00001 00010 00100 01000 10000 11111',
    3: '11110 00001 00001 00001 01110 00001 00001 00001 11110',
    4: '00010 00110 01010 01010 10010 10010 11111 00010 00010',
    5: '11111 10000 10000 10000 11110 00001 00001 10001 01110',
    6: '00110 01000 10000 10000 11110 10001 10001 10001 01110',
    7: '11111 00001 00001 00010 00010 00100 00100 01000 01000',
    8: '01110 10001 10001 10001 01110 10001 10001 10001 01110',
    9: '01110 10001 10001 10001 01111 00001 00001 00010 01100',
    ' ': '00000 00000 00000 00000 00000 00000 00000 00000 00000'
  };
  Object.keys(CH).forEach((k) => (CH[k] = CH[k].split(' ').map((l) => [...l].map(Number))));
  // au-dessus du chiffre : des étages éteints, pas les mêmes d'une tour à l'autre, pour que les toits ne s'alignent pas
  const HAUTS = [2, 1, 3, 1],
    COL = 7,
    REPOS = {o: 0.055};

  /* ---------- la scène ---------- */
  const X = (j) => P.x0 + (j + P.avant) * P.ppj;
  function mesurer() {
    const z = $('bu-ville');
    if (!z) return false;
    const L = z.clientWidth,
      H = z.clientHeight,
      bas = P.el.querySelector('.fa-bas'),
      haut = P.el.querySelector('.fa-haut');
    if (!L || !H) return false;
    P.L = L;
    P.H = H;
    P.d = min(window.devicePixelRatio || 1, 2);
    P.ordi = L >= 900;
    P.couche = H < 520;
    P.e = borne(min(H / 860, L / (P.ordi ? 1300 : 400)), 0.55, 1.7);
    P.sol = round(H - bas.offsetHeight - (P.couche ? 22 : 34) - parseFloat(getComputedStyle(bas).bottom || 0));
    P.avant = P.ordi ? 6 : 2;
    P.x0 = 0;
    P.ppj = L / (P.avant + AVANCE + 1);
    // devant, les tours du compte ; derrière, l'horloge : elle prend ce qui reste au-dessus d'elles
    const court = !P.couche && H < 700; // petit téléphone : tout se resserre, l'heure reste lisible
    P.hj = P.sol * (P.couche ? 0.34 : P.ordi ? 0.3 : court ? 0.22 : 0.27);
    const y0 = P.couche ? 14 : haut.offsetTop + haut.offsetHeight + (court ? 4 : 20 * P.e),
      large = (L * (P.couche ? 0.5 : P.ordi ? 0.56 : 0.9)) / 33.4,
      place = (P.sol - P.hj - (P.couche ? 6 : court ? 36 : 58) - y0) / ((max(...HAUTS) + 9.6) * 1.17);
    P.u = max(4, min(large, place));
    P.v = P.u * 1.17;
    P.yc = y0 + (max(...HAUTS) + 0.3) * P.v; // le haut des chiffres
    if (P.ordi && place > large) P.yc += (place - large) * 4.6; // de la hauteur en trop : l'horloge descend un peu
    const w = 33.4 * P.u;
    P.xh = P.couche ? L * 0.47 - w / 2 : (L - w) / 2;
    // cinq bâtiments : deux tours, le pylône des deux points, deux tours
    let x = P.xh;
    P.B = [0, 1, 'p', 2, 3].map((k) => {
      const l = (k === 'p' ? 1.6 : 7.4) * P.u,
        b = {k, x, l};
      x += l + 0.55 * P.u;
      return b;
    });
    const T = NEO.T,
      pic = max.apply(
        null,
        Array.from({length: P.avant + AVANCE + 1}, (z2, j) => HO().tourDuJour(borne(T.auj - P.avant + j, 0, T.N - 1)).pic || 0)
      );
    P.k = P.hj / max(300, pic);
    return true;
  }
  const taille = (cv, x, y, l, h, d) => {
    cv.width = ceil(l * (d || P.d));
    cv.height = ceil(h * (d || P.d));
    cv.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + l + 'px;height:' + h + 'px';
    const g = cv.getContext('2d');
    g.setTransform(d || P.d, 0, 0, d || P.d, 0, 0);
    return g;
  };
  const q = (s) => P.el.querySelector(s);
  function peindreCiel() {
    const c = HO().cielDe(null, {L: P.L, sol: P.sol, e: P.e}),
      Z = VILLE.motsDe(P.el, [q('.fa-haut')], [q('.fa-cmd')]),
      lune = VILLE.degage(c.lune.xy, 13, Z, P.L);
    c.soleil = VILLE.degage(c.soleil, 17, Z, P.L) || c.soleil;
    if (lune) c.lune.xy = lune;
    else c.lune.on = false;
    const cle = [c.pal, round(c.el * 3), P.L, P.H, P.sol, round(c.soleil[0] / 6), c.lune.on && c.lune.xy.map((v) => round(v / 6))].join();
    if (cle === P.cleC) return false;
    P.cleC = cle;
    const neuf = P.pal !== c.pal + P.L + P.H + P.sol;
    P.C = VILLE.couleurs(c.el, c.m);
    VILLE.ciel(q('.bu-ciel'), {
      L: P.L,
      H: P.H,
      d: P.d,
      P: P.C,
      rue: P.sol,
      etoiles: P.C.nuit > 0.02 ? c.etoiles() : [],
      nuages: c.m.nuages,
      soleil: c.soleil,
      lune: c.lune
    });
    if (!neuf) return false;
    P.pal = c.pal + P.L + P.H + P.sol;
    P.el.classList.toggle('bu-pleut', c.m.pluie > 0.03);
    P.el.style.setProperty('--pl', borne(0.25 + c.m.pluie, 0, 0.9).toFixed(2));
    P.el.style.setProperty('--nuit', P.C.nuit.toFixed(2));
    const nu = q('.bu-nues');
    VILLE.nuages(nu, {L: P.L, H: P.H, P: P.C, rue: P.sol, nuages: c.m.nuages, soleil: c.soleil, graine: 5});
    nu.style.cssText += ';width:' + round(P.L * 1.24) + 'px;left:' + round(-P.L * 0.12) + 'px;height:' + round(P.sol * 0.84) + 'px';
    ['loin', 'mi'].forEach((x) => {
      const cv = q('.bu-' + x),
        h = round((x === 'loin' ? 186 : 122) * P.e);
      VILLE[x === 'loin' ? 'lointain' : 'milieu'](cv, {p: max(360, P.L), l: P.L, h, d: x === 'loin' ? min(P.d, 1.5) : P.d, P: P.C, e: P.e});
      cv.style.cssText = 'left:0;top:' + (P.sol - h) + 'px;width:' + P.L + 'px;height:' + h + 'px';
    });
    const r = q('.bu-rue'),
      t = round(27 * P.e),
      h = P.H - P.sol + t,
      pas = round(52 * P.e) * 8;
    VILLE.rue(r, {p: pas, l: P.L + pas, h, t, d: P.d, P: P.C, e: round(52 * P.e) / 52, nuit: VILLE.hex('#0b0a1c')});
    r.style.cssText = 'left:0;top:' + (P.sol - t) + 'px;width:' + (P.L + pas) + 'px;height:' + h + 'px';
    q('.bu-cams').style.top = P.sol + 'px';
    return true;
  }

  /* ---------- l'horloge ---------- */
  function peindreTours() {
    // les murs, les toits et les vitres éteintes : une fois par ciel
    const u = P.u,
      v = P.v,
      y0 = P.yc - (max(...HAUTS) + 2.6) * v,
      x0 = floor(P.xh - u),
      l = ceil(33.4 * u + 2 * u),
      h = ceil(P.sol - y0),
      g = taille(q('.bu-h'), x0, y0, l, h),
      C = P.C,
      sombre = VILLE.hex('#120e2c'),
      mur = C.fac.map((c) => c.map((n, i) => n + (sombre[i] - n) * (0.42 + 0.2 * (1 - C.nuit)))),
      css = VILLE.css;
    P.H0 = {x0, y0, l, h};
    P.B.forEach((b, n) => {
      const x = b.x - x0,
        py = b.k === 'p',
        yt = (py ? P.yc + 1.4 * v : P.yc - (HAUTS[b.k] + 0.3) * v) - y0,
        G = g.createLinearGradient(0, yt, 0, h);
      G.addColorStop(0, css(mur[0]));
      G.addColorStop(1, css(mur[1]));
      g.fillStyle = G;
      g.fillRect(x, yt, b.l, h - yt);
      // la tranche, à droite, et l'arête claire du côté du soleil
      g.fillStyle = css(sombre, 0.34);
      g.fillRect(x + b.l - 0.42 * u, yt, 0.42 * u, h - yt);
      g.fillStyle = css(C.toit, 0.75);
      g.fillRect(x, yt, b.l, max(1.5, 0.12 * v));
      // les toits
      g.fillStyle = css(mur[0]);
      if (py) {
        g.fillRect(x + b.l * 0.42, yt - 0.9 * v, b.l * 0.16, 0.9 * v);
        return;
      }
      if (b.k === 0) {
        g.fillRect(x + b.l * 0.3, yt - 0.55 * v, b.l * 0.4, 0.55 * v);
        g.fillRect(x + b.l * 0.48, yt - 1.9 * v, max(1.5, u * 0.12), 1.4 * v);
      } else if (b.k === 1) {
        g.fillRect(x + b.l * 0.12, yt - 0.4 * v, b.l * 0.76, 0.4 * v);
        g.fillRect(x + b.l * 0.24, yt - 0.8 * v, b.l * 0.52, 0.42 * v);
      } else if (b.k === 2) {
        g.beginPath();
        g.moveTo(x + b.l * 0.18, yt);
        g.lineTo(x + b.l * 0.5, yt - 1.5 * v);
        g.lineTo(x + b.l * 0.82, yt);
        g.fill();
      } else {
        g.fillRect(x + b.l * 0.16, yt - 0.3 * v, b.l * 0.68, 0.3 * v);
      }
      // les vitres éteintes, et sous le chiffre quelques voisins qui sont chez eux
      const r = VILLE.hasard(n * 71 + 9),
        rg = floor((h - (P.yc - y0)) / v);
      for (let i = -HAUTS[b.k]; i < rg; i++)
        for (let c = 0; c < COL; c++) {
          const vif = i > 9 && r() < 0.34 * (0.35 + 0.65 * C.nuit);
          g.fillStyle = vif
            ? 'rgba(255,214,140,' + (0.35 + 0.4 * r()).toFixed(2) + ')'
            : css([222, 214, 255], REPOS.o + 0.04 * (1 - C.nuit));
          g.fillRect(x + (c + 0.2 + 0.1) * u, P.yc - y0 + (i + 0.2) * v, u * 0.64, v * 0.62);
        }
    });
    P.fen = null; // les fenêtres allumées se repeignent
  }
  function lueur() {
    // le halo d'une fenêtre, peint une fois
    const n = ceil(P.u * 3.2 * P.d),
      cv = document.createElement('canvas');
    cv.width = cv.height = max(2, n);
    const g = cv.getContext('2d'),
      G = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    G.addColorStop(0, 'rgba(255,190,96,.42)');
    G.addColorStop(0.45, 'rgba(255,170,80,.15)');
    G.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = G;
    g.fillRect(0, 0, n, n);
    return cv;
  }
  // ce que les quatre tours écrivent : l'heure, ou ton chiffre par jour
  function ecritDe(quoi) {
    if (quoi === 'chiffre') {
      const m = HO().mots(NEO.T.auj);
      if (!m.neg && m.v >= 0 && m.v < 99.995 && /^Tu peux dépenser/.test(m.etiq) && !NEO.pref.discret) {
        const c = round(m.v * 100),
          t = String(floor(c / 100)).padStart(2, ' ') + String(c % 100).padStart(2, '0');
        return {t, p: ','};
      }
    }
    return {t: heure(Date.now()).replace(':', ''), p: ':'};
  }
  function allumer(quoi, doux) {
    const e = ecritDe(quoi),
      cle = e.t + e.p;
    P.ecran = e.p === ',' ? 'chiffre' : 'heure';
    P.el.classList.toggle('bu-euro', e.p === ',');
    if (P.dit === cle && P.fen) return;
    P.dit = cle;
    const neuf = !P.fen,
      r = VILLE.hasard(floor(Date.now() / 6e4) + 3);
    if (neuf) P.fen = Array.from({length: 4 * 45}, () => ({a: 0, z: 0, t0: 0}));
    [0, 1, 2, 3].forEach((n) => {
      const G = CH[e.t[n]] || CH[' '];
      for (let i = 0; i < 9; i++)
        for (let c = 0; c < 5; c++) {
          const f = P.fen[n * 45 + i * 5 + c],
            z = G[i][c];
          if (f.z !== z) {
            f.z = z;
            f.t0 = r() * 620 + n * 90;
          }
        }
    });
    if (NEO.reduit || !doux) {
      P.fen.forEach((f) => (f.a = f.z));
      peindreFenetres();
      return;
    }
    // une fenêtre après l'autre, une seconde en tout ; ensuite plus rien ne se redessine
    const t0 = performance.now();
    cancelAnimationFrame(P.anim);
    const pas = (t) => {
      if (!P.el || !P.fen) return;
      let reste = false;
      P.fen.forEach((f) => {
        if (f.a === f.z) return;
        const k = borne((t - t0 - f.t0) / 240, 0, 1);
        f.a = f.z ? k : 1 - k;
        if (k < 1) reste = true;
      });
      peindreFenetres();
      if (reste) P.anim = NEO.raf(pas);
    };
    P.anim = NEO.raf(pas);
  }
  function peindreFenetres() {
    if (P.haloU !== P.u) P.halo = lueur();
    P.haloU = P.u;
    const u = P.u,
      v = P.v,
      m = u * 1.7,
      x0 = P.B[0].x - m,
      y0 = P.yc - m,
      l = 33.4 * u + 2 * m,
      h = 9 * v + 2 * m,
      cv = q('.bu-f'),
      cle = [x0, y0, l, h].join();
    if (P.cleF !== cle) {
      P.cleF = cle;
      taille(cv, x0, y0, l, h);
    }
    const g = cv.getContext('2d');
    g.clearRect(0, 0, l, h);
    const T = P.B.filter((b) => b.k !== 'p'),
      ou = (n, i, c) => [T[n].x - x0 + (c + 1 + 0.3) * u, P.yc - y0 + (i + 0.2) * v];
    P.fen.forEach((f, k) => {
      if (f.a <= 0) return;
      const [x, y] = ou(floor(k / 45), floor((k % 45) / 5), k % 5);
      g.globalAlpha = f.a;
      g.drawImage(P.halo, x + u * 0.32 - u * 1.6, y + v * 0.31 - u * 1.6, u * 3.2, u * 3.2);
    });
    P.fen.forEach((f, k) => {
      if (f.a <= 0) return;
      const [x, y] = ou(floor(k / 45), floor((k % 45) / 5), k % 5);
      g.globalAlpha = f.a;
      g.fillStyle = '#ffe9b8';
      g.fillRect(x, y, u * 0.68, v * 0.64);
      g.fillStyle = '#fff8e6';
      g.fillRect(x, y, u * 0.68, v * 0.2);
    });
    g.globalAlpha = 1;
    // les deux lampes du pylône : les deux points de l'heure, ou la virgule du chiffre
    const p = P.B[2],
      r = max(3, u * 0.42);
    q('.bu-l1').style.cssText =
      'left:' + (p.x + p.l / 2 - r) + 'px;top:' + (P.yc + 2.9 * v - r) + 'px;width:' + 2 * r + 'px;height:' + 2 * r + 'px';
    q('.bu-l2').style.cssText =
      'left:' +
      (p.x + p.l / 2 - r) +
      'px;top:' +
      (P.yc + (P.ecran === 'chiffre' ? 8.5 : 6.1) * v - r) +
      'px;width:' +
      2 * r +
      'px;height:' +
      2 * r +
      'px';
    const d = P.B[4];
    q('.bu-enseigne').style.cssText =
      'left:' + (d.x + d.l / 2) + 'px;top:' + (P.yc - (HAUTS[3] + 0.62) * v) + 'px;font-size:' + max(14, 2.5 * v).toFixed(1) + 'px';
  }

  /* ---------- les tours du compte : hier, aujourd'hui, et les 45 soirs qui viennent ---------- */
  const tour = (i) => HO().tourDuJour(i);
  function peindreCompte() {
    const T = NEO.T,
      L = [];
    let pic = 0;
    for (let j = -P.avant; j <= AVANCE; j++) {
      const i = T.auj + j;
      if (i < 0 || i >= T.N) continue;
      const t = tour(i);
      pic = max(pic, t.pic);
      L.push(Object.assign({}, t, {x: X(j), l: P.ppj, al: t.genre === 'futur' ? borne(1 - (j / 60) * 0.5, 0.42, 1) : 1}));
    }
    P.haut = floor(P.sol - pic * P.k - 26);
    const cv = q('.bu-tours'),
      l = P.L;
    VILLE.tuile(cv, {l, H: P.H, haut: P.haut, d: P.d, P: P.C, rue: P.sol, k: P.k, tours: L, l0: P.ppj, hx: max(P.hj, pic * P.k)});
    cv.style.cssText = 'left:0;top:' + P.haut + 'px;width:' + l + 'px;height:' + (P.H - P.haut) + 'px';
  }
  function dorer() {
    const i = choisi(),
      t = tour(i),
      haut = floor(max(P.sol - t.pic * P.k - 26, 0)),
      cv = q('.bu-or'),
      r = VILLE.elue(cv, {
        t: Object.assign({}, t, {l: P.ppj}),
        d: P.d,
        P: P.C,
        rue: P.sol,
        k: P.k,
        H: P.H,
        haut,
        l0: P.ppj,
        hx: max(P.hj, t.pic * P.k)
      });
    cv.style.cssText =
      'left:' + (X(P.jour) + P.ppj * 0.04 - r.m).toFixed(2) + 'px;top:' + haut + 'px;width:' + r.l + 'px;height:' + (P.H - haut) + 'px';
    q('.bu-rayon').style.transform =
      'translate3d(' + (X(P.jour) + P.ppj * 0.44).toFixed(1) + 'px,' + (P.sol - max(0, t.v) * P.k).toFixed(1) + 'px,0)';
  }

  /* ---------- tes prochains paiements, nommés au-dessus de leur tour ---------- */
  function paiements() {
    const T = NEO.T,
      F = [];
    for (let i = T.auj; i <= min(T.N - 1, T.auj + AVANCE); i++)
      (T.obl[i] || []).forEach((o) => {
        const paye = o.type === 'paye' || o.montant < 0;
        F.push({
          o,
          i,
          paye,
          v: abs(o.montant),
          nom: paye
            ? 'Ta paye'
            : NEO.choseCourte(o.label)[0]
                .replace(/^Premier prélèvement /, '')
                .replace(/^./, (c) => c.toUpperCase()),
          teinte: paye ? '#ffd36a' : HO().TEINTE[B().groupOf(o.cat).nom] || HO().TEINTE.Autres
        });
      });
    return F;
  }
  function etiquettes() {
    const z = $('fa-noms'),
      b = B();
    z.innerHTML =
      '<svg class="bu-tiges" width="1" height="1" aria-hidden="true"><path/></svg>' +
      P.F.map(
        (f, k) =>
          '<button type="button" class="vi-mot bu-mot' +
          (f.paye ? ' or' : '') +
          '" data-fa="paiement" data-k="' +
          k +
          '" style="--c:' +
          f.teinte +
          '"><b>' +
          (f.paye ? '+' : '−') +
          NEO.prix(f.v, {rond: 1}) +
          '</b> ' +
          b.esc(f.nom) +
          '</button>'
      ).join('');
    [...z.querySelectorAll('button')].forEach((e, k) => (P.F[k].el = e));
    placerNoms();
  }
  function placerNoms() {
    // le plus proche d'abord, la paye toujours ; un nom sans place reste dans la rue, pas à l'écran
    const lim = P.couche ? 4 : P.ordi ? 9 : 5,
      plafond = P.couche ? 8 : P.yc + 9.6 * P.v,
      M = [];
    // téléphone couché : les noms vivent à côté de l'horloge ; ni eux ni la date ne se couvrent
    if (P.couche) {
      const a = q('.fa-haut');
      M.push(
        {x: P.xh, y: P.yc - P.v, l: 33.4 * P.u, h: 10.6 * P.v},
        {x: 0, y: 0, l: a.offsetLeft + a.offsetWidth, h: a.offsetTop + a.offsetHeight}
      );
    }
    let d = '',
      n = 0;
    const suite = P.F.filter((f) => f.paye)
      .slice(0, 1)
      .concat(P.F.filter((f) => !f.paye).sort((a, z) => a.i - z.i || z.v - a.v));
    P.F.forEach((f) => (f.el.hidden = true)); // une deuxième paye dans les 45 jours n'a pas d'étiquette
    suite.forEach((f) => {
      f.el.hidden = false;
      const l = f.el.offsetWidth,
        h = f.el.offsetHeight || 28,
        t = tour(f.i),
        cx = X(f.i - NEO.T.auj) + P.ppj * 0.44,
        x = borne(P.couche && cx < P.xh ? min(cx - l * 0.3, P.xh - l - 8) : cx - l * 0.3, 8, P.L - l - 8),
        ht = P.sol - max(0, t.v) * P.k;
      let y = ht - h - 14,
        ok = n < lim;
      for (let e = 0; ok && e < 14; e++) {
        const g = M.find((m) => x < m.x + m.l + 7 && x + l + 7 > m.x && y < m.y + m.h + 5 && y + h + 5 > m.y);
        if (!g) break;
        y = g.y - h - 5;
      }
      if (y < plafond) ok = false;
      f.el.hidden = !ok;
      if (!ok) return;
      n++;
      M.push({x, y, l, h});
      f.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      const px = borne(cx, x + 9, x + l - 9);
      d += 'M' + px.toFixed(1) + ' ' + (y + h).toFixed(1) + 'V' + (ht - 2).toFixed(1);
    });
    q('.bu-tiges path').setAttribute('d', d);
  }

  /* ---------- ce que la ville annonce ---------- */
  const net = (s) =>
    String(s || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ');
  const heure = (t) =>
    new Intl.DateTimeFormat('fr-FR', {timeZone: B().TZ, hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date(t));
  function nouvelles() {
    const M = NEO.M,
      T = NEO.T,
      b = B(),
      L = [],
      dire = (cle, titre, t, voir, i) => L.push({cle, titre, t, voir, i});
    const der = NEO.discussion && NEO.discussion.dernier && NEO.discussion.dernier();
    if (der) dire('claude', 'Claude', der, () => NEO.discussion.ouvrir());
    dire('vent', 'Le temps sur ton compte', NEO.son ? net(NEO.son.phraseVent(T.auj)) : '', () => NEO.preuve('ici'));
    const TITRES = {
      hier: 'Dernières dépenses',
      sortie: 'La prochaine grosse sortie',
      alerte: 'Ce que je surveille',
      paye: 'Ta paye',
      piste: 'À aller chercher',
      cap: 'Ton but'
    };
    (NEO.point ? NEO.point.composer(M, T) : []).forEach((p) => {
      if (TITRES[p.cle])
        dire(
          p.cle,
          TITRES[p.cle],
          p.t.replace(/ Bonne (soirée|journée)\.$/, ''),
          p.voir,
          p.cle === 'sortie' || p.cle === 'paye' ? p.j : null
        );
    });
    const S = M.stat[M.cur],
      H = NEO.habituel ? NEO.habituel(M, M.cur, (m) => M.stat[m].dep) : null;
    if (S && H && M.jourVu)
      dire(
        'mois',
        'Ce mois-ci',
        b.eur0(S.dep) + ' dépensés au ' + b.fj(M.connuLe) + ". Un mois entier d'habitude : " + b.eur0(H) + '.',
        () => NEO.demander("combien j'ai dépensé ce mois-ci")
      );
    const an = T.idx(b.addDays(M.today, -365));
    if (an > 0) {
      const E = T.etat(an);
      dire(
        'an',
        'Il y a un an',
        'Le ' +
          b.fj(E.date) +
          ' ' +
          E.date.slice(0, 4) +
          ', tu avais ' +
          b.eur(E.solde) +
          b.ceSoirLa(M, E.date, E.solde) +
          ' ' +
          (M.vieux ? 'Le ' + b.fj(M.vuLe) + ', ' : 'Ce soir, ') +
          b.eur(M.solde) +
          '.',
        () => NEO.demander("combien j'avais le " + b.fj(E.date) + ' ' + E.date.slice(0, 4))
      );
    }
    if (M.dettes && M.dettes.reste > 0) {
      const fin = [].concat
        .apply(
          [],
          M.dettes.list.map((d) => d.prochaines || [])
        )
        .map((e) => String(e.date).slice(0, 10))
        .sort()
        .pop();
      dire(
        'dettes',
        'Tes dettes',
        'Il te reste ' + b.eur(M.dettes.reste) + ' à rendre' + (fin ? ", et c'est fini le " + b.fj(fin) + ' ' + fin.slice(0, 4) : '') + '.',
        () => NEO.demander('combien je dois')
      );
    }
    const FI = window.FIL && window.FIL.liste(M)[0];
    if (FI)
      dire(
        'fil',
        'Dans les nouvelles',
        net(FI.titre) + '.',
        () => NEO.ACTES['fi-ouvrir'] && NEO.ACTES['fi-ouvrir']({dataset: {id: FI.id}})
      );
    const A = window.ASTRES,
      ou = HO().LIEU,
      n = Date.now(),
      s = A.leverCoucher(n, ou.lat, ou.lon, 4 * 36e5),
      lu = A.lune(n, ou.lat, ou.lon);
    if (s) {
      const h = (t) => heure(t).replace(':', ' h ');
      dire(
        'ciel',
        'Le ciel',
        (n < s.coucher ? 'Le soleil se couche à ' + h(s.coucher) : "Le soleil s'est couché à " + h(s.coucher)) +
          '. Lune : ' +
          A.nomPhase(lu.phase).toLowerCase() +
          ', éclairée à ' +
          round(lu.eclat * 100) +
          ' %.',
        null
      );
    }
    return L.filter((x) => x.t);
  }

  /* ---------- l'écran ---------- */
  const bt = (a, nom, ic, plus) =>
    '<button type="button" class="n-rond" data-fa="' +
    a +
    '" aria-label="' +
    nom +
    '"' +
    (plus || '') +
    '>' +
    NEO.svg(ic, 21) +
    '</button>';
  const peutPlein = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
    enPlein = () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    ordi = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
  const PAGE = () =>
    '<div class="fa" id="fa"><div class="bu-ville" id="bu-ville" data-libre role="slider" tabindex="0" aria-label="Avancer dans les jours" aria-valuemin="0" aria-valuemax="' +
    AVANCE +
    '">' +
    ['ciel', 'nues', 'loin', 'mi'].map((c) => '<canvas class="bu-' + c + '"></canvas>').join('') +
    '<i class="bu-pluie"></i><canvas class="bu-h"></canvas><canvas class="bu-f"></canvas><i class="bu-l bu-l1"></i><i class="bu-l bu-l2"></i><b class="bu-enseigne" aria-hidden="true">€</b>' +
    '<canvas class="bu-tours"></canvas><canvas class="bu-or"></canvas><i class="vi-rayon bu-rayon"></i><canvas class="bu-rue"></canvas><div class="bu-cams"></div></div>' +
    '<div class="fa-noms" id="fa-noms"></div>' +
    '<div class="fa-haut"><p class="u-sr" id="fa-h"></p><p class="fa-d" id="fa-d"></p><p class="fa-t" id="fa-t"></p></div>' +
    '<div class="fa-cmd">' +
    (NEO.son ? NEO.son.bouton('fa-son') : '') +
    (peutPlein() ? bt('plein', 'Plein écran', ICO.plein) : '') +
    bt('oeil', 'Cacher les montants', NEO.IC.oeil) +
    bt('aide', 'Ce que tu vois', ICO.aide, ' aria-expanded="false"') +
    bt('sortir', 'Quitter le mode bureau', NEO.IC.croix) +
    '</div>' +
    '<div class="fa-bas"><div class="fa-moi"><button type="button" class="fa-chiffre" data-fa="preuve"><span class="fa-e" id="fa-e"></span><b class="fa-g" id="fa-g"></b><span class="fa-s" id="fa-s"></span></button></div>' +
    '<div class="fa-dit"><button type="button" class="fa-n" id="fa-n" data-fa="voir"><small></small><span></span></button><button type="button" class="n-rond" data-fa="suiv" aria-label="Nouvelle suivante">' +
    NEO.svg(NEO.IC.suite, 20) +
    '</button></div><button type="button" class="fa-ici d-puce" data-fa="auj" hidden>Revenir à aujourd\'hui</button></div>' +
    '<div class="fa-aide" id="fa-aide" hidden></div></div>';
  const AIDE = () =>
    '<h3 tabindex="-1">Ce que tu vois</h3><p>Ta ville, sous le ciel de chez toi à cette minute.</p>' +
    "<h4>Les quatre grandes tours</h4><p>Leurs fenêtres allumées écrivent l'heure. Une fois par minute, elles écrivent ce que tu peux dépenser par jour, sauf si tu caches les montants.</p>" +
    '<h4>Les tours de devant</h4><p>Une tour par soir, et sa hauteur est ton solde. La rue est à 0 €, le sous-sol rouge est sous zéro. La dorée est aujourd\'hui ; à sa droite, les 45 jours qui viennent si tu tiens tes enveloppes.</p><ul class="fa-types">' +
    [
      ['Les étiquettes', 'tes prochains paiements'],
      ['Les camionnettes', 'tes abonnements'],
      ['Les fenêtres du bas', "les voisins, juste pour l'ambiance"],
      ['En bas à droite', 'une nouvelle toutes les 9 secondes']
    ]
      .map((t) => '<li><b>' + t[0] + '</b><span>' + t[1] + '</span></li>')
      .join('') +
    '</ul><p>Glisse sur les tours, ou prends les flèches, pour avancer dans les jours. Touche une tour pour sa journée.</p>' +
    (ordi()
      ? '<button type="button" class="co-regle" role="switch" id="fa-veille" data-fa="veille" aria-checked="' +
        !!NEO.ls('bureau-veille') +
        '"><span><b>S\'allumer tout seul</b><small>Après 5 minutes sans bouger, sur cet ordinateur. Un clic, et tu reviens où tu étais.</small></span><i></i></button>'
      : '') +
    '<p class="fa-fin">' +
    (navigator.wakeLock
      ? "L'écran reste allumé tant que ce mode est ouvert."
      : "Ton appareil peut éteindre l'écran tout seul : c'est lui qui décide.") +
    '</p><button type="button" class="d-bt" data-fa="aide">Fermer</button>';
  const quand = (j) => (j === 0 ? "aujourd'hui" : j === 1 ? 'demain' : 'dans ' + j + ' jours');
  function mots() {
    const i = choisi(),
      m = HO().mots(i),
      auj = m.auj,
      g = $('fa-g'),
      t = m.fmt(m.v);
    $('fa-e').textContent = auj ? m.etiq : m.etiq.replace(/ \d{4}$/, '') + ', ' + quand(P.jour);
    P.el.classList.toggle('voyage', !auj);
    if (g._t !== t) {
      g._t = t;
      g.innerHTML = '<span class="n-m">' + NEO.typo(t) + '</span>';
    }
    g.classList.toggle('n-neg', m.neg);
    $('fa-s').innerHTML = auj ? m.sous : 'sur ton compte ' + m.sous + ', ou ' + m.s2.replace(/ · tu auras .*$/, '');
    q('.fa-ici').hidden = auj;
    const s = $('bu-ville');
    s.setAttribute('aria-valuenow', P.jour);
    s.setAttribute('aria-valuetext', (auj ? "Aujourd'hui" : m.etiq) + ' : ' + (NEO.pref.discret ? 'montant caché' : t) + ' ' + net(m.sous));
  }
  let dite = '';
  function horloge() {
    const b = B(),
      n = Date.now(),
      h = heure(n);
    if (h === dite) return false;
    dite = h;
    $('fa-h').textContent = 'Il est ' + h.replace(':', ' h ');
    $('fa-d').textContent = b.fjj(NEO.M.today).replace(/^./, (c) => c.toUpperCase());
    const m = HO().S.meteo;
    $('fa-t').textContent = m
      ? round(m.t) + ' °C, ' + HO().motMeteo(m.code, P.C && P.C.nuit > 0.5) + (m.kmh >= 5 ? ', vent ' + m.kmh + ' km/h' : '')
      : '';
    const u = round(n / 6e4),
      dx = round(7 * sin(u * 0.7)),
      dy = round(5 * cos(u * 0.9));
    [q('.fa-haut'), q('.fa-bas')].forEach((e) => {
      e.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }); // jamais la même place deux minutes de suite : l'écran ne se marque pas
    const j = new Intl.DateTimeFormat('fr-CA', {timeZone: b.TZ}).format(new Date(n));
    if (j !== NEO.M.today) b.refresh();
    return true;
  }
  function annoncer(k, tout) {
    if (!P.N.length) return;
    P.rang = ((k % P.N.length) + P.N.length) % P.N.length;
    const x = P.N[P.rang],
      e = $('fa-n');
    if (!e) return;
    P.passe = performance.now();
    const ecrire = () => {
      if (!e.isConnected) return;
      e.querySelector('small').textContent = x.titre;
      e.querySelector('span').innerHTML = NEO.texte(x.t);
      e.disabled = !x.voir;
      e.classList.remove('part');
    };
    P.F.forEach((f) => {
      if (f.el) f.el.classList.toggle('dit', x.i != null && f.i === x.i && (x.cle === 'paye') === f.paye);
    });
    clearTimeout(P.ecrit);
    if (NEO.reduit || tout) ecrire();
    else {
      e.classList.add('part');
      P.ecrit = setTimeout(ecrire, 260);
    }
  }

  /* ---------- le battement : une fois par seconde, et presque toujours rien à faire ---------- */
  function battre() {
    if (!P.on || !P.el || document.hidden) return;
    const n = performance.now(),
      s = floor(Date.now() / 1000) % 60;
    if (horloge()) {
      if (peindreCiel()) refaire();
      if (floor(Date.now() / 6e4) % 5 === 0 && navigator.onLine !== false) {
        if (B().direct()) B().start();
        HO().meteo();
      }
    }
    allumer(n < P.jusque ? P.force : !NEO.reduit && s >= 36 && s < 46 && !P.jour ? 'chiffre' : 'heure', true); // rien à faire si c'est déjà écrit
    if (!P.lit && n - P.passe > RYTHME && $('fa-aide').hidden) annoncer(P.rang + 1);
    if (n - P.bouge > 5000 && $('fa-aide').hidden) P.el.classList.add('calme');
    if (P.jour && n - P.bouge > 45000) avancer(0, true); // laissée seule, la ville revient à ce soir
  }
  function refaire() {
    // une autre lumière ou une autre taille : les couches de devant se repeignent
    peindreTours();
    peindreCompte();
    dorer();
    if (P.fen) peindreFenetres();
    else allumer('heure');
  }
  function composer() {
    if (!mesurer()) return;
    P.cleC = P.pal = '';
    peindreCiel();
    refaire();
    q('.bu-cams').innerHTML = HO().camions();
    if (P.F.length && P.F[0].el) placerNoms();
  }

  /* ---------- les gestes ---------- */
  function detail(f) {
    if (!f) return;
    if (f.paye) NEO.demander('ce qui tombe après la paye');
    else NEO.ficheEcheance(f.o, f.i);
  }
  function remuer() {
    P.bouge = performance.now();
    if (P.el) P.el.classList.remove('calme');
  }
  function avancer(j, seule) {
    const n = borne(round(j), 0, AVANCE);
    if (!seule) remuer();
    const a = P.el && q('.fa-invite');
    if (a) a.remove();
    if (n === P.jour || !P.el) return;
    P.jour = n;
    dorer();
    mots();
    if (NEO.son) NEO.son.suivre(choisi(), true); // le vent est celui de ce soir-là
  }
  const jourSous = (x) => floor((x - P.x0) / P.ppj) - P.avant;
  function gestes(el) {
    const z = $('bu-ville');
    let id = null,
      x0 = 0,
      y0 = 0,
      t0 = 0,
      glisse = false;
    const x = (e) => e.clientX - z.getBoundingClientRect().left;
    z.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || id != null) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      t0 = NEO.heureDe(e);
      glisse = false;
      remuer();
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (!glisse && abs(e.clientX - x0) > 7) {
        glisse = true;
        try {
          z.setPointerCapture(id);
        } catch (y) {}
      }
      if (glisse) avancer(jourSous(x(e)));
    });
    const fin = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      if (glisse || e.type !== 'pointerup' || NEO.heureDe(e) - t0 > 600 || hypot(e.clientX - x0, e.clientY - y0) > 9) return;
      const r = z.getBoundingClientRect(),
        y = e.clientY - r.top,
        j = jourSous(x(e));
      if (P.auto) return NEO.fermer();
      if (y > P.yc - 3 * P.v && y < P.yc + 9.5 * P.v && x(e) > P.xh && x(e) < P.xh + 33.4 * P.u) {
        P.force = P.ecran === 'chiffre' ? 'heure' : 'chiffre'; // un doigt sur l'horloge : l'autre chiffre, huit secondes
        P.jusque = performance.now() + 8000;
        allumer(P.force, true);
        return;
      }
      if (y < P.sol + 14 && y > P.haut - 30 && j >= 0 && j <= AVANCE) {
        if (j === P.jour) HO().ficheJour(NEO.T.auj + j);
        else avancer(j);
      }
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    el.addEventListener(
      'wheel',
      (e) => {
        if (e.target.closest('.fa-aide')) return;
        e.preventDefault();
        P.roue = (P.roue || 0) + (abs(e.deltaX) > abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1);
        const n = P.roue > 0 ? floor(P.roue / 60) : -floor(-P.roue / 60);
        if (n) {
          P.roue -= n * 60;
          avancer(P.jour + n);
        }
      },
      {passive: false}
    );
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && hypot(e.movementX || 0, e.movementY || 0) > 1) remuer();
    });
    el.addEventListener('pointerdown', () => {
      remuer();
      el.classList.remove('clavier');
    });
    const n = $('fa-n');
    ['pointerenter', 'focus'].forEach((t) =>
      n.addEventListener(t, (e) => {
        if (t === 'focus' || e.pointerType === 'mouse') P.lit = true;
      })
    );
    ['pointerleave', 'blur'].forEach((t) =>
      n.addEventListener(t, () => {
        P.lit = false;
        P.passe = performance.now();
      })
    );
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fa]');
      if (!b || !el.contains(b)) return;
      remuer();
      FAIRE[b.dataset.fa](b);
    });
    el.addEventListener('keydown', (e) => {
      remuer();
      el.classList.add('clavier');
      const aide = !$('fa-aide').hidden;
      if (e.key === 'Escape') {
        if (aide) {
          e.stopPropagation();
          FAIRE.aide();
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target.id === 'fa-veille' && /^( |Enter)$/.test(e.key))) return;
      const p = {ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageUp: 7, PageDown: -7}[e.key],
        k = e.key.toLowerCase(),
        va = p ? P.jour + p : {Home: 0, End: AVANCE}[e.key],
        t = {f: peutPlein() && 'plein', s: NEO.son && 'son', n: 'suiv', o: 'oeil', '?': 'aide', h: 'aide'}[k];
      if (va != null && !aide) {
        e.preventDefault();
        avancer(va);
      } else if (e.key === 'Enter' && e.target.id === 'bu-ville') HO().ficheJour(choisi());
      else if (t) {
        e.preventDefault();
        FAIRE[t]();
      } else if (P.auto && e.key.length === 1 && e.key !== ' ') NEO.fermer();
    });
  }
  const FAIRE = {
    sortir: () => NEO.fermer(),
    auj: () => avancer(0),
    voir: () => {
      const x = P.N[P.rang];
      if (x && x.voir) x.voir();
    },
    paiement: (b) => detail(P.F[+b.dataset.k]),
    preuve: () => (P.jour ? HO().ficheJour(choisi()) : NEO.preuve('ici')),
    suiv: () => annoncer(P.rang + 1),
    son: () => NEO.son && NEO.son.basculer(),
    oeil: () => {
      const o = $('n-oeil');
      if (o) o.click();
      boutons();
      mots();
      P.dit = '';
      allumer('heure', true);
    },
    plein: () => {
      P.voulu = true;
      pleinEcran(!enPlein());
    },
    veille: (b) => {
      const v = !NEO.ls('bureau-veille');
      NEO.ls('bureau-veille', v ? 1 : 0);
      b.setAttribute('aria-checked', String(v));
    },
    aide: () => {
      const a = $('fa-aide'),
        b = q('[data-fa=aide]'),
        o = a.hidden;
      if (o) a.innerHTML = AIDE();
      a.hidden = !o;
      b.setAttribute('aria-expanded', String(o));
      (o ? a.querySelector('h3') : b).focus({preventScroll: true});
    }
  };
  function pleinEcran(v) {
    const d = document,
      e = d.documentElement;
    try {
      const r = v
        ? (e.requestFullscreen || e.webkitRequestFullscreen).call(e)
        : enPlein()
          ? (d.exitFullscreen || d.webkitExitFullscreen).call(d)
          : null;
      if (r && r.catch) r.catch(() => {});
    } catch (x) {}
  }
  function boutons() {
    if (!P.el) return;
    const o = q('.fa-cmd [data-fa=oeil]'),
      p = q('.fa-cmd [data-fa=plein]');
    o.innerHTML = NEO.svg(NEO.pref.discret ? NEO.IC.oeilferme : NEO.IC.oeil, 21);
    o.setAttribute('aria-pressed', String(!!NEO.pref.discret));
    o.setAttribute('aria-label', NEO.pref.discret ? 'Montrer les montants' : 'Cacher les montants');
    if (p) {
      p.innerHTML = NEO.svg(enPlein() ? ICO.reduire : ICO.plein, 21);
      p.setAttribute('aria-label', enPlein() ? 'Quitter le plein écran' : 'Plein écran');
    }
  }
  async function garder() {
    // l'écran reste allumé
    if (!P.on || !navigator.wakeLock || document.hidden) return;
    try {
      P.verrou = await navigator.wakeLock.request('screen');
    } catch (x) {}
  }

  /* ---------- entrer, suivre, sortir ---------- */
  function brancher(c, retour) {
    P.el = $('fa');
    dite = '';
    P.dit = '';
    P.cleF = '';
    P.ecran = 'heure';
    P.fen = null;
    P.jusque = 0;
    if (!retour) {
      P.jour = 0;
      P.rang = 0;
    }
    P.F = paiements();
    P.N = nouvelles();
    mots();
    horloge();
    annoncer(P.rang, true);
    composer();
    dite = '';
    horloge(); // la nuit est connue : le mot du ciel est juste
    etiquettes();
    boutons();
    gestes(P.el);
    remuer();
    garder();
    $('bu-ville').focus({preventScroll: true});
    if (NEO.son) NEO.son.suivre(choisi(), true);
    clearInterval(P.pouls);
    P.pouls = setInterval(battre, 1000);
    if (!NEO.reduit && !NEO.ls('bureau-vu')) {
      NEO.ls('bureau-vu', 1);
      const a = document.createElement('p');
      a.className = 'fa-invite';
      a.innerHTML = '<span>Glisse : une tour, un soir</span>';
      a.style.top = P.sol - (P.couche ? 34 : 12) + 'px';
      P.el.appendChild(a);
      setTimeout(() => a.remove(), 7000);
    }
  }
  function fermee() {
    P.on = false;
    clearInterval(P.pouls);
    clearTimeout(P.ecrit);
    cancelAnimationFrame(P.anim);
    if (P.el) P.el.querySelectorAll('canvas').forEach((x) => (x.width = 0)); // un vieil iPhone garde sinon la place des toiles jetées
    P.el = null;
    P.F = [];
    if (P.verrou) {
      try {
        P.verrou.release();
      } catch (x) {}
      P.verrou = null;
    }
    if (enPlein() && P.plein) pleinEcran(false);
    P.plein = false;
    P.auto = false;
  }
  function ouvrir(o) {
    o = o || {};
    if (!NEO.M || P.on) return;
    P.on = true;
    P.auto = !!o.auto;
    P.voulu = false;
    P.plein = false;
    if (!o.auto && ordi() && peutPlein() && !enPlein()) {
      P.plein = true;
      pleinEcran(true);
    } // un clic sur ordinateur : tout l'écran
    NEO.feuille({
      id: 'bureau',
      titre: 'Mode bureau',
      entete: '<h2 class="u-sr">Mode bureau</h2>',
      plein: true,
      classe: 'n-bureau',
      html: PAGE(),
      apres: brancher,
      fermee
    });
  }
  function suivre(M) {
    // des données fraîches : les tours et les nouvelles se refont, et ce qui vient d'arriver passe devant
    const L = M.ops || [],
      cle = (o) => o.id || o.date + o.montant + o.libelle,
      avant = P.ops;
    P.ops = {};
    L.forEach((o) => {
      const k = cle(o);
      P.ops[k] = (P.ops[k] || 0) + 1;
    }); // deux paiements jumeaux comptent pour deux
    if (!P.el || !P.el.isConnected) return;
    const vus = {},
      N = avant
        ? L.filter((o) => {
            const k = cle(o);
            vus[k] = (vus[k] || 0) + 1;
            return vus[k] > (avant[k] || 0) && o.date >= B().addDays(M.today, -7);
          })
        : [];
    P.F = paiements();
    P.N = nouvelles();
    N.slice(0, 3)
      .reverse()
      .forEach((o) =>
        P.N.unshift({
          cle: 'neuf',
          titre: "Ça vient d'arriver",
          t:
            (o.montant < 0 ? '' : '+') +
            B().eur(abs(o.montant)) +
            ' : ' +
            (NEO.joli ? NEO.joli(o) : o.libelle) +
            ', le ' +
            B().fj(o.date) +
            '.',
          voir: () => NEO.ficheOperation(o)
        })
      );
    dite = '';
    horloge();
    mots();
    composer();
    etiquettes();
    annoncer(N.length ? 0 : P.rang);
  }
  NEO.apres.push(suivre);
  let attend = 0;
  addEventListener('resize', () => {
    if (!P.el) return;
    clearTimeout(attend);
    attend = setTimeout(() => P.el && composer(), 120);
  });
  document.addEventListener('visibilitychange', () => {
    if (!P.on || document.hidden) return;
    garder();
    dite = '';
    battre();
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((t) =>
    document.addEventListener(t, () => {
      if (!P.on) return;
      if (enPlein()) P.plein = true;
      else if (P.plein && !P.voulu) {
        P.plein = false;
        NEO.fermer();
      }
      P.voulu = false;
      boutons();
    })
  ); // Échap quitte tout ; le bouton, seulement le plein écran

  // sur ordinateur, si tu l'as demandé : la ville s'allume quand tu t'éloignes
  if (NEO.ls('phare-veille') && NEO.ls('bureau-veille') == null) NEO.ls('bureau-veille', 1); // ton réglage d'avant est gardé
  let dernier = performance.now();
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach((t) =>
    addEventListener(
      t,
      () => {
        dernier = performance.now();
      },
      {passive: true, capture: true}
    )
  );
  const oisif = () =>
    !!NEO.ls('bureau-veille') &&
    !P.on &&
    !document.hidden &&
    performance.now() - dernier > (window.VEILLE_ESSAI || VEILLE) &&
    $('n-feuille').hidden &&
    $('classique').hidden &&
    !(NEO.discussion && NEO.discussion.etat.ouvert) &&
    !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  setInterval(() => {
    if (NEO.M && ordi() && oisif()) ouvrir({auto: true});
  }, 5000);

  NEO.ACTES.bureau = () => NEO.fermer(() => ouvrir());
  const h = $('n-son');
  if (h)
    h.insertAdjacentHTML(
      'afterend',
      '<button type="button" class="n-rond" id="n-bureau" data-act="bureau" data-nom="Bureau" aria-label="Ouvrir le mode bureau">' +
        NEO.svg(ICO.bureau, 22) +
        '</button>'
    );
  NEO.bureau = {
    ouvrir,
    etat: P,
    avancer,
    nouvelles,
    paiements,
    annoncer,
    allumer,
    ecritDe,
    battre,
    composer,
    suivre,
    actif: () => P.on,
    ICO,
    oisif
  };
})();
