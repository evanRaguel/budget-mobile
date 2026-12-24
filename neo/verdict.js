'use strict';
/* « Deux moteurs, un verdict » : le mur des chiffres.
   Chaque lumière est un chiffre de la page, refait par le deuxième moteur (moteur/juge.js), qui compte autrement.
   Elle s'allume quand les deux tombent sur le même centime. Touche-la : les deux résultats, et les deux façons de compter.
   Tu peux aussi essayer de tromper le premier moteur : le juge montre ce qui devient faux, puis cherche le coupable.
   Un désaccord, un vrai, se voit partout : ici, dans « À savoir maintenant » et dans la tâche de ton agent. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    G = () => window.JUGE,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    NB = '\u00a0',
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  const TEINTES = {or: [255, 219, 138], ciel: [124, 196, 255], corail: [255, 141, 120], mer: [70, 240, 210], mauve: [201, 173, 255]};
  const ROUGE = [255, 92, 72],
    NIV = 6;

  /* ---------- 1. faire juger ---------- */
  const jourLocal = (s) =>
    new Intl.DateTimeFormat('en-CA', {timeZone: B().TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(s));
  const lire = (t) => window.MARCHANDS.lire(t);
  function entrees(M, T, X) {
    const b = B(),
      regles = {groupes: b.GROUPES, projets: b.PROJETS, quotidien: b.QUOTIDIEN, gains: b.REVENUS, enfant: b.PERSO.enfant};
    return {
      brut: b.brut(),
      envois: M.D.events || [],
      banque: b.BANQ,
      jour: M.today,
      regles,
      dateDe: jourLocal,
      lireLibelle: window.MARCHANDS ? lire : null,
      M,
      T,
      X
    };
  }
  let vu = null; // {M, rep, J | panne}
  function juger() {
    const M = NEO.M,
      X = NEO.base(M);
    if (vu && vu.M === M && vu.rep === X.rep) return vu.J;
    vu = {M, rep: X.rep, J: null};
    try {
      vu.J = G().juger(entrees(M, NEO.T, X));
    } catch (x) {
      console.error('juge', x);
      vu.panne = String((x && x.message) || x);
    }
    return vu.J;
  }
  const pret = () => !!(vu && vu.M === NEO.M && (vu.J || vu.panne));
  // de quoi écrire les nombres dans les explications du juge
  const ecrire = {
    eur: (v) => B().eur(v),
    date: (d) => B().fj(d) + ' ' + d.slice(0, 4),
    mois: (m) => B().fml(m),
    nb: (n, m) => B().plural(n, m)
  };
  const valeur = (v, u) =>
    v == null
      ? 'rien'
      : u === 'e'
        ? P(v)
        : u === 'n'
          ? nf(v)
          : v === true
            ? 'oui'
            : v === false
              ? 'non'
              : /^\d{4}-\d\d-\d\d$/.test(v)
                ? B().fj(v)
                : /^\d{4}-\d\d$/.test(v)
                  ? B().fml(v)
                  : e(v);
  const verdict = (J) => (J.ko ? B().plural(J.ko, 'désaccord') : '0 désaccord').replace(/^(\d+)/, (n) => nf(+n));

  /* ---------- 2. le mur : où est chaque lumière ---------- */
  const S = {
    J: null,
    juste: null,
    fam: null,
    sel: 0,
    L: [],
    W: 0,
    H: 0,
    k: 2,
    p: 0,
    cols: 0,
    zone: null,
    toile: null,
    fond: null,
    t0: 0,
    de: null,
    tour: null,
    raf: 0,
    loupe: null,
    chasse: null,
    flash: []
  };
  // une liste à plat : une case par chiffre, avec sa famille, sa force et sa couleur
  function cases(J) {
    const L = [];
    J.familles.forEach((f, a) => {
      const mx = f.v1.reduce((m, v, k) => (f.u[k] === 'e' ? Math.max(m, Math.abs(v || 0)) : m), 1),
        faux = new Set(f.faux),
        rouge = f.id === 'soldes' || f.id === 'futurA' || f.id === 'futurB';
      f.v1.forEach((v, k) => {
        const force = f.u[k] === 'e' ? Math.log1p(Math.abs(v || 0)) / Math.log1p(mx) : 0.7;
        L.push({
          f,
          a,
          k,
          faux: faux.has(k),
          n: Math.round(bor(force, 0, 1) * (NIV - 1)),
          c: rouge && v < 0 ? ROUGE : TEINTES[f.teinte],
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          x0: 0,
          y0: 0,
          w0: 0,
          h0: 0
        });
      });
    });
    return L;
  }
  const encre = (c) => 'rgba(' + c.c.join(',') + ',' + (0.22 + (0.78 * c.n) / (NIV - 1)).toFixed(2) + ')';
  // le mur entier : les chiffres à la suite, comme les lignes d'une page
  function enMur(L, W, H) {
    let cols = Math.max(1, Math.floor(W / Math.sqrt((W * H) / L.length)));
    while (Math.ceil(L.length / cols) * (W / cols) > H) cols++;
    const p = W / cols,
      g = p > 7 ? 1.4 : p > 4.5 ? 1 : 0.7;
    L.forEach((c, i) => {
      c.x = (i % cols) * p;
      c.y = Math.floor(i / cols) * p;
      c.w = c.h = p - g;
    });
    return {cols, p, H: Math.ceil(L.length / cols) * p};
  }
  const INI = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const COL = {
    paye: 'Paye',
    fixe: 'Fixes',
    ech: 'Échéances',
    det: 'Dettes',
    sorti: 'Tout ce qui sort',
    finA: 'Fin, plan tenu',
    finB: 'Fin, ton rythme'
  };
  const NOMS = {
    salaire: 'Salaire',
    extra: 'Revenus en plus',
    aides: 'Aides',
    prets: 'Prêts reçus',
    epargneIn: "Venu de l'épargne",
    epargneOut: 'Mis de côté',
    dep: 'Dépensé',
    projets: 'Projets',
    dettes: 'Dettes rendues',
    nb: 'Achats (nombre)'
  };
  /* une famille, rangée comme ça se lit : un jour par colonne et un mois par ligne, un poste par ligne et un mois par colonne… */
  function enTable(f, L, W, C) {
    const T = {H: 0, x: [], y: [], libre: false},
      cle = (c) => f.cle[c.k],
      petit = W < 520;
    const grille = (gauche, haut, cols, ligneH, col, ligne) => {
      const w = (W - gauche) / cols;
      L.forEach((c) => {
        const a = col(c),
          b = ligne(c);
        c.x = gauche + a * w;
        c.y = haut + b * ligneH;
        c.w = w - Math.min(1.5, w * 0.16);
        c.h = ligneH - Math.min(1.5, ligneH * 0.16);
        T.H = Math.max(T.H, c.y + ligneH);
      });
      return w;
    };
    if (['soldes', 'depense', 'tombe', 'futurA', 'futurB'].includes(f.id)) {
      const m0 = Math.min(...L.map((c) => C.jours[cle(c)[0]].m)),
        n = Math.max(...L.map((c) => C.jours[cle(c)[0]].m)) - m0 + 1,
        h = n > 50 ? 10 : petit ? 14 : 16,
        envers = f.id === 'soldes' || f.id === 'depense',
        rg = (m) => (envers ? n - 1 - m : m),
        w = grille(
          54,
          22,
          31,
          h,
          (c) => C.jours[cle(c)[0]].j - 1,
          (c) => rg(C.jours[cle(c)[0]].m - m0)
        ); // le mois en cours est toujours en haut
      [1, 5, 10, 15, 20, 25, 30].forEach((j) => T.x.push({t: String(j), x: 54 + (j - 0.5) * w}));
      const pas = Math.ceil(17 / h);
      for (let m = 0; m < n; m++) {
        const nom = C.mois[m0 + m].nom,
          j = +nom.slice(5),
          an = j === 1,
          k = rg(m);
        if (an || (j - 1) % (pas <= 2 ? 3 : 6) === 0)
          T.y.push({t: an ? nom.slice(0, 4) : B().MOIS[j - 1], y: 22 + (k + 0.5) * h, fort: an});
      }
    } else if (f.id === 'postes' || f.id === 'mois') {
      const nom = (c) => {
          const x = cle(c);
          return f.id === 'postes' ? x[1] : x[1] === 'groupe' ? x[2] : NOMS[x[1]];
        },
        tot = new Map();
      L.forEach((c) => tot.set(nom(c), (tot.get(nom(c)) || 0) + (f.u[c.k] === 'e' ? Math.abs(f.v1[c.k] || 0) : 0)));
      const R = Array.from(tot.keys()).sort((a, b) => tot.get(b) - tot.get(a)),
        m0 = Math.min(...L.map((c) => cle(c)[0])),
        n = Math.max(...L.map((c) => cle(c)[0])) - m0 + 1,
        g = petit ? 132 : 250,
        w = grille(
          g,
          22,
          n,
          22,
          (c) => cle(c)[0] - m0,
          (c) => R.indexOf(nom(c))
        );
      R.forEach((t, k) => T.y.push({t, y: 22 + (k + 0.5) * 22, large: g - 8}));
      for (let m = 0; m < n; m++) {
        const x = C.mois[m0 + m].nom;
        if (x.slice(5) === '01') T.x.push({t: x.slice(0, 4), x: g + (m + 0.5) * w});
      }
    } else if (f.id === 'clotures') {
      const a0 = Math.min(...L.map((c) => +C.mois[cle(c)[0]].nom.slice(0, 4))),
        h = petit ? 34 : 44,
        w = grille(
          54,
          24,
          12,
          h,
          (c) => +C.mois[cle(c)[0]].nom.slice(5) - 1,
          (c) => +C.mois[cle(c)[0]].nom.slice(0, 4) - a0
        );
      INI.forEach((t, k) => T.x.push({t, x: 54 + (k + 0.5) * w}));
      for (let k = 0; 24 + k * h < T.H; k++) T.y.push({t: String(a0 + k), y: 24 + (k + 0.5) * h, fort: 1});
    } else if (f.id === 'regles') {
      const K = Object.keys(COL).filter((k) => L.some((c) => cle(c)[1] === k)),
        m0 = Math.min(...L.map((c) => cle(c)[0])),
        g = 54,
        w = grille(
          g,
          petit ? 44 : 26,
          K.length,
          11,
          (c) => K.indexOf(cle(c)[1]),
          (c) => cle(c)[0] - m0
        ),
        y0 = petit ? 44 : 26;
      K.forEach((k, i) => T.x.push({t: COL[k], x: g + (i + 0.5) * w, large: w - 4}));
      for (let m = 0; y0 + m * 11 < T.H; m++) {
        const nom = C.mois[m0 + m].nom;
        if (nom.slice(5) === '01' || m === 0) T.y.push({t: nom.slice(0, 4), y: y0 + (m + 0.5) * 11, fort: 1});
      }
    } else {
      // les enseignes et les petites familles : des dalles, les plus grosses d'abord
      const n = L.length,
        w0 = n > 200 ? (petit ? 13 : 20) : petit ? 44 : 60,
        cols = Math.max(1, Math.floor(W / w0)),
        w = W / cols,
        O = L.slice().sort((p, q) => (n > 200 ? q.n - p.n || p.k - q.k : p.k - q.k));
      O.forEach((c, i) => {
        c.x = (i % cols) * w;
        c.y = Math.floor(i / cols) * w;
        c.w = c.h = w - 2;
        T.H = Math.max(T.H, c.y + w);
      });
    }
    return T;
  }

  /* ---------- 3. le mur : dessiner ---------- */
  function mesurer() {
    const z = S.zone;
    if (!z || !z.clientWidth) return false;
    const W = z.clientWidth - 24,
      H = Math.max(120, z.clientHeight - 12);
    S.W = W;
    S.L.forEach((c) => {
      c.x0 = c.x;
      c.y0 = c.y;
      c.w0 = c.w;
      c.h0 = c.h;
    });
    if (S.fam == null) {
      const m = enMur(S.L, W, H);
      S.cols = m.cols;
      S.p = m.p;
      S.H = m.H;
      S.T = null;
    } else {
      const f = S.J.familles[S.fam];
      S.T = enTable(
        f,
        S.L.filter((c) => c.a === S.fam),
        W,
        S.J.livre.C
      );
      S.H = S.T.H + 4;
      S.p = 99;
    }
    S.k = Math.min(3, window.devicePixelRatio || 1);
    if (W * S.H * S.k * S.k > 9e6) S.k = Math.max(1, Math.sqrt(9e6 / (W * S.H)));
    const t = S.toile;
    t.width = Math.round(W * S.k);
    t.height = Math.round(S.H * S.k);
    t.style.width = W + 'px';
    t.style.height = S.H + 'px';
    S.fond = null;
    return true;
  }
  const visibles = () => (S.fam == null ? S.L : S.L.filter((c) => c.a === S.fam));
  const vitesse = (x) => 1 - Math.pow(1 - bor(x, 0, 1), 3);
  // p : avancée du passage du juge (0 → 1) ; q : avancée d'un changement de vue (0 → 1)
  function peindre(x, p, q) {
    const k = S.k,
      V = visibles(),
      lots = new Map();
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, S.W, S.H);
    const n = V.length,
      rect = (c) => {
        if (q >= 1) x.fillRect(c.x, c.y, c.w, c.h);
        else {
          const a = vitesse(q * 1.35 - (0.35 * (c.k % 97)) / 97);
          x.fillRect(c.x0 + (c.x - c.x0) * a, c.y0 + (c.y - c.y0) * a, c.w0 + (c.w - c.w0) * a, c.h0 + (c.h - c.h0) * a);
        }
      };
    const eteints = [],
      eclairs = [],
      rouges = [];
    V.forEach((c, i) => {
      const t = p >= 1 ? -1 : (i / n) * 0.86 + (((i * 7919) % 101) / 101) * 0.1;
      if (p < 1 && p < t) eteints.push(c);
      else if (c.faux && (!S.chasse || c.vague <= S.chasse)) rouges.push(c);
      else if (p < 1 && p - t < 0.035) eclairs.push(c);
      else {
        const s = encre(c);
        let l = lots.get(s);
        if (!l) lots.set(s, (l = []));
        l.push(c);
      }
    });
    x.fillStyle = 'rgba(134,206,238,.10)';
    eteints.forEach(rect);
    if (S.tour && rouges.length) x.globalAlpha = 0.32; // pendant un essai, seules les erreurs ressortent
    lots.forEach((l, s) => {
      x.fillStyle = s;
      l.forEach(rect);
    });
    x.globalAlpha = 1;
    x.fillStyle = '#fff';
    eclairs.forEach(rect);
    if (rouges.length) {
      const g = S.p < 8 ? 1.2 : 0;
      x.fillStyle = '#ff5c48';
      rouges.forEach((c) => {
        if (g && q >= 1) x.fillRect(c.x - g / 2, c.y - g / 2, c.w + g, c.h + g);
        else rect(c);
      });
    }
    if (S.T && q >= 1) {
      x.font = '600 13px ' + (getComputedStyle(document.body).fontFamily || 'sans-serif');
      x.textBaseline = 'middle';
      x.textAlign = 'left';
      S.T.y.forEach((r) => {
        x.fillStyle = r.fort ? '#eaf5fb' : '#a9c3d2';
        x.fillText(couper(x, r.t, r.large || 48), 0, r.y);
      });
      x.textAlign = 'center';
      x.fillStyle = '#a9c3d2';
      S.T.x.forEach((r) =>
        (r.large ? enDeux(x, r.t, r.large) : [r.t]).forEach((t, i, A) =>
          x.fillText(t, r.x, 10 + i * 15 + (A.length === 1 && r.large && S.W < 520 ? 15 : 0))
        )
      );
    }
  }
  function couper(x, t, w) {
    if (x.measureText(t).width <= w) return t;
    let s = t;
    while (s.length > 3 && x.measureText(s + '…').width > w) s = s.slice(0, -1);
    return s.trim() + '…';
  }
  function enDeux(x, t, w) {
    if (x.measureText(t).width <= w) return [t];
    const m = t.split(' ');
    for (let k = m.length - 1; k > 0; k--) {
      const a = m.slice(0, k).join(' ');
      if (x.measureText(a).width <= w) return [a, couper(x, m.slice(k).join(' '), w)];
    }
    return [couper(x, t, w)];
  }

  const calme = () => NEO.reduit;
  function image(t) {
    S.raf = 0;
    if (!S.toile || !S.toile.isConnected) return;
    const x = S.toile.getContext('2d');
    const p = calme() ? 1 : bor((t - S.t0) / 1900, 0, 1),
      q = S.de == null || calme() ? 1 : bor((t - S.de) / 720, 0, 1),
      chasse = S.chasse;
    if (S.tour && S.chasseDe != null) S.chasse = calme() ? 1e9 : Math.max(0.001, (t - S.chasseDe) / 1100);
    const bouge = p < 1 || q < 1 || (S.tour && chasse != null && chasse < 1.2);
    if (bouge) {
      peindre(x, p, q);
      S.fond = null;
    } else {
      if (!S.fond) {
        peindre(x, 1, 1);
        S.fond = document.createElement('canvas');
        S.fond.width = S.toile.width;
        S.fond.height = S.toile.height;
        S.fond.getContext('2d').drawImage(S.toile, 0, 0);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, S.toile.width, S.toile.height);
      x.drawImage(S.fond, 0, 0);
      x.setTransform(S.k, 0, 0, S.k, 0, 0);
      scintiller(x, t);
      viser(x);
    }
    compter(p);
    if (bouge || (!calme() && !document.hidden)) S.raf = NEO.raf(bouge || S.presse ? image : lent);
  }
  // au repos, quelques lumières se rallument : le juge repasse. Vingt images par seconde suffisent
  let dernier = 0;
  function lent(t) {
    if (t - dernier < 48) {
      S.raf = NEO.raf(lent);
      return;
    }
    dernier = t;
    image(t);
  }
  const relancer = () => {
    if (!S.raf && S.toile) S.raf = NEO.raf(image);
  };
  function scintiller(x, t) {
    if (calme()) return;
    const V = visibles();
    if (!V.length) return;
    if (S.flash.length < 26 && Math.random() < 0.6) S.flash.push({c: V[Math.floor(Math.random() * V.length)], t});
    S.flash = S.flash.filter((f) => t - f.t < 900);
    S.flash.forEach((f) => {
      const a = Math.sin(((t - f.t) / 900) * Math.PI);
      x.fillStyle = 'rgba(255,255,255,' + (a * 0.8).toFixed(2) + ')';
      x.fillRect(f.c.x, f.c.y, f.c.w, f.c.h);
    });
  }
  function viser(x) {
    const c = S.L[S.sel];
    if (!c || (S.fam != null && c.a !== S.fam)) return;
    if (S.loupe && S.p < 12) {
      // une loupe suit le doigt : les lumières y sont assez grosses pour en choisir une
      const R = 54,
        z = 24 / S.p,
        lx = bor(S.loupe.x, R, S.W - R),
        ly = S.loupe.y > R * 2 + 26 ? S.loupe.y - R - 26 : S.loupe.y + R + 26,
        cx = c.x + c.w / 2,
        cy = c.y + c.h / 2;
      x.save();
      x.beginPath();
      x.arc(lx, ly, R, 0, 7);
      x.fillStyle = '#041a2c';
      x.fill();
      x.clip();
      const r = Math.ceil(R / z / S.p) + 1,
        i0 = S.L.indexOf(c);
      for (let b = -r; b <= r; b++)
        for (let a = -r; a <= r; a++) {
          const d = S.L[i0 + b * S.cols + a];
          if (!d || Math.abs(d.x - c.x) > r * S.p * 1.5) continue;
          x.fillStyle = d.faux ? '#ff5c48' : encre(d);
          x.fillRect(lx + (d.x - cx) * z, ly + (d.y - cy) * z, d.w * z, d.h * z);
        }
      x.strokeStyle = '#fff';
      x.lineWidth = 2.5;
      x.strokeRect(lx - (c.w * z) / 2 - 2, ly - (c.h * z) / 2 - 2, c.w * z + 4, c.h * z + 4);
      x.restore();
      x.beginPath();
      x.arc(lx, ly, R, 0, 7);
      x.strokeStyle = 'rgba(255,255,255,.75)';
      x.lineWidth = 2;
      x.stroke();
    }
    const g = S.p < 12 ? 3 : 2;
    x.strokeStyle = '#04111f';
    x.lineWidth = 5;
    x.strokeRect(c.x - g, c.y - g, c.w + g * 2, c.h + g * 2);
    x.strokeStyle = '#fff';
    x.lineWidth = 2;
    x.strokeRect(c.x - g, c.y - g, c.w + g * 2, c.h + g * 2);
  }
  let dit = -1;
  function compter(p) {
    const el = $('ju-n');
    if (!el) return;
    const n = p >= 1 ? S.J.n : Math.round(S.J.n * Math.min(1, p / 0.96));
    if (n === dit) return;
    dit = n;
    el.textContent = nf(n);
  }

  /* ---------- 4. la case choisie, en clair ---------- */
  function lecture() {
    const el = $('ju-lu'),
      c = S.L[S.sel];
    if (!el || !c || S.panneau) return;
    const f = c.f,
      d = G().dire(S.J, f, c.k, ecrire),
      u = f.u[c.k],
      bon = !c.faux;
    const act = d.poste
      ? ['Voir ces opérations', 'poste', ' data-c="' + e(d.poste[0]) + '" data-m="' + d.poste[1] + '"']
      : d.march
        ? ['Voir cette enseigne', 'march', ' data-k="' + e(d.march) + '"']
        : d.jour
          ? ['Aller à ce jour', 'jour', ' data-j="' + d.jour + '"']
          : d.mois
            ? ['Le bilan de ce mois', 'demander', ' data-q="bilan ' + e(B().fml(d.mois)) + '"']
            : null;
    el.innerHTML =
      '<p class="ju-nom"><i style="background:rgb(' +
      c.c.join(',') +
      ')"></i>' +
      e(d.nom) +
      '</p>' +
      '<div class="ju-deux' +
      (bon ? '' : ' faux') +
      '"><p><small>Moteur 1</small><b>' +
      valeur(f.v1[c.k], u) +
      '</b></p><span aria-label="' +
      (bon ? "d'accord" : "pas d'accord") +
      '">' +
      (bon ? '=' : '≠') +
      '</span><p><small>Moteur 2</small><b>' +
      valeur(f.v2[c.k], u) +
      '</b></p></div>' +
      dessin(c) +
      '<ol class="ju-com"><li>' +
      NEO.texte(d.un) +
      '</li><li>' +
      NEO.texte(d.deux) +
      '</li></ol>' +
      (act ? '<button type="button" class="ju-voir" data-act="' + act[1] + '"' + act[2] + '>' + act[0] + '</button>' : '');
    if (S.toile) {
      S.toile.setAttribute('aria-valuenow', S.sel + 1);
      S.toile.setAttribute(
        'aria-valuetext',
        d.nom +
          ' : ' +
          el.querySelector('.ju-deux b').textContent +
          (bon ? ", les deux moteurs sont d'accord" : ", les deux moteurs ne sont pas d'accord")
      );
    }
  }
  /* Les deux chemins, dessinés : le premier moteur avance, le second recule, et ils se rejoignent sur la case choisie. Pour un poste, le premier
   empile les opérations, le second lit le compteur au début et à la fin du mois. */
  const large = () => !!(window.matchMedia && window.matchMedia('(min-width:900px)').matches);
  function dessin(c) {
    if (!large() || c.faux) return '';
    const f = c.f,
      L = S.J.livre,
      C = L.C,
      cle = f.cle[c.k],
      W = 356,
      H = 132,
      svg = (t, a, b) =>
        '<figure class="ju-des"><svg viewBox="0 0 ' +
        W +
        ' ' +
        H +
        '" aria-hidden="true">' +
        t +
        '</svg><figcaption><span class="un">' +
        a +
        '</span><span class="de">' +
        b +
        '</span></figcaption></figure>';
    if (/^(soldes|futurA|futurB)$/.test(f.id)) {
      const i = cle[0],
        M = C.mois[C.jours[i].m],
        S1 = f.id === 'soldes' ? L.soldes : f.id === 'futurA' ? L.futurA : L.futurB,
        a = Math.max(M.premier - 1, f.id === 'soldes' ? L.zero : L.auj + 1),
        z = f.id === 'soldes' ? Math.min(M.dernier, L.auj) : M.dernier,
        V = [];
      for (let k = a; k <= z; k++) V.push(S1[k]);
      const lo = Math.min(0, ...V),
        hi = Math.max(1, ...V),
        X = (k) => 8 + (z > a ? (k - a) / (z - a) : 0) * (W - 16),
        Y = (v) => H - 12 - ((v - lo) / (hi - lo)) * (H - 28),
        trait = (p, q) => {
          let t = 'M' + X(p).toFixed(1) + ' ' + Y(V[p - a]).toFixed(1);
          for (let k = p + 1; k <= q; k++) t += 'H' + X(k).toFixed(1) + 'V' + Y(V[k - a]).toFixed(1);
          return t;
        };
      return svg(
        '<path d="M8 ' +
          Y(0).toFixed(1) +
          'H' +
          (W - 8) +
          '" class="zero"/><path d="' +
          trait(a, i) +
          '" class="un"/>' +
          (f.id === 'soldes' ? '<path d="' + trait(i, z) + '" class="de"/>' : '<path d="' + trait(i, z) + '" class="su"/>') +
          '<circle cx="' +
          X(i).toFixed(1) +
          '" cy="' +
          Y(V[i - a]).toFixed(1) +
          '" r="6"/>',
        f.id === 'soldes' ? 'Le premier avance' : 'Les deux avancent, chacun à sa façon',
        f.id === 'soldes' ? 'Le second recule' : ''
      );
    }
    if (f.id !== 'postes') return '';
    const [m, cat] = cle,
      M = C.mois[m],
      O = L.lignes.filter((x) => x.m === m && x.cat === cat && 'DJ'.includes(x.compte[0]));
    if (!O.length) return '';
    const tot = O.reduce((s, x) => s + Math.abs(x.c), 0) || 1,
      X = (i) => 8 + ((i - M.premier) / M.nb) * (W - 16),
      hi = Math.max(
        1,
        O.reduce((s, x) => s - x.c, 0),
        ...O.map((x) => -x.c)
      );
    let v = 0,
      t = 'M8 ' + (H - 40),
      k = 8,
      piles = '';
    const Y = (y) => H - 40 - (y / hi) * (H - 58);
    O.forEach((x) => {
      v -= x.c;
      t += 'H' + X(x.i + 0.5).toFixed(1) + 'V' + Y(v).toFixed(1);
      const w = Math.max(2, (Math.abs(x.c) / tot) * (W - 16));
      piles +=
        '<rect x="' +
        k.toFixed(1) +
        '" y="' +
        (H - 24) +
        '" width="' +
        Math.max(1, w - 2).toFixed(1) +
        '" height="16" rx="3" class="' +
        (x.c < 0 ? 'pu' : 'pr') +
        '"/>';
      k += w;
    });
    return svg('<path d="' + t + 'H' + (W - 8) + '" class="de"/>' + piles, 'Le premier empile', 'Le second lit le compteur');
  }
  function choisir(i, o) {
    if (i < 0 || i >= S.L.length) return;
    S.sel = i;
    if (S.panneau && !(o && o.garde)) essai(false);
    lecture();
    relancer();
  }
  // la case la plus proche d'un point de la toile
  function sous(x, y) {
    if (S.fam == null) {
      const a = bor(Math.floor(x / S.p), 0, S.cols - 1),
        b = Math.max(0, Math.floor(y / S.p));
      return Math.min(S.L.length - 1, b * S.cols + a);
    }
    let m = -1,
      d = 1e9;
    S.L.forEach((c, i) => {
      if (c.a !== S.fam) return;
      const u = Math.max(c.x - x, 0, x - c.x - c.w),
        v = Math.max(c.y - y, 0, y - c.y - c.h),
        q = u * u + v * v;
      if (q < d) {
        d = q;
        m = i;
      }
    });
    return m;
  }
  function toucher(t) {
    const pos = (ev) => {
      const r = t.getBoundingClientRect();
      return {x: ev.clientX - r.left, y: ev.clientY - r.top};
    };
    const la = (ev) => {
      const p = pos(ev);
      S.loupe = S.fam == null ? p : null;
      choisir(sous(p.x, p.y));
    };
    t.addEventListener('pointerdown', (ev) => {
      S.presse = true;
      try {
        if (S.fam == null) t.setPointerCapture(ev.pointerId);
      } catch (x) {}
      la(ev);
    });
    t.addEventListener('pointermove', (ev) => {
      if (S.presse || ev.pointerType === 'mouse') la(ev);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) =>
      t.addEventListener(n, () => {
        S.presse = false;
        if (S.loupe) {
          S.loupe = null;
          relancer();
        }
      })
    );
    t.addEventListener('keydown', (ev) => {
      const V = visibles(),
        i = V.indexOf(S.L[S.sel]),
        c = S.L[S.sel];
      let j = null;
      if (ev.key === 'ArrowRight') j = i + 1;
      else if (ev.key === 'ArrowLeft') j = i - 1;
      else if (ev.key === 'Home') j = 0;
      else if (ev.key === 'End') j = V.length - 1;
      else if (/^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(ev.key)) {
        const bas = /Down/.test(ev.key),
          saut = /Page/.test(ev.key) ? 7 : 1,
          h = (S.fam == null ? S.p : c.h) * saut;
        let m = null,
          d = 1e9;
        V.forEach((o, k) => {
          const v = (o.y - c.y) * (bas ? 1 : -1);
          if (v < h * 0.6) return;
          const q = Math.abs(o.x - c.x) * 3 + Math.abs(v - h);
          if (q < d) {
            d = q;
            m = k;
          }
        });
        j = m == null ? i : m;
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        const v = document.querySelector('.ju-voir');
        if (v) v.click();
        ev.preventDefault();
        return;
      } else return;
      ev.preventDefault();
      ev.stopPropagation();
      j = bor(j, 0, V.length - 1);
      choisir(S.L.indexOf(V[j]));
      const z = S.zone,
        y = V[j].y;
      if (S.fam != null && (y < z.scrollTop + 20 || y > z.scrollTop + z.clientHeight - 50)) z.scrollTop = y - z.clientHeight / 2;
    });
  }
  function famille(a) {
    if (!S || !S.zone) return; // touché avant que le mur soit dessiné
    if (S.fam === a) a = null;
    S.fam = a;
    const f = a == null ? null : S.J.familles[a];
    document.querySelectorAll('.ju-fam button').forEach((b) => {
      const on = b.dataset.f === (a == null ? '' : String(a));
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (on) NEO.centrer(b);
    });
    S.zone.scrollTop = 0;
    S.zone.classList.toggle('table', a != null);
    if (!mesurer()) return;
    S.de = performance.now();
    S.loupe = null;
    S.flash = [];
    if (f && S.L[S.sel].a !== a) {
      const V = visibles(),
        haut = Math.min(...V.map((c) => c.y)),
        avenir = /^(tombe|futur)/.test(f.id),
        R = V.filter((c) => c.y === haut);
      S.sel = S.L.indexOf(avenir || !S.T.y.length ? R[0] : R.reduce((p, c) => (c.x > p.x ? c : p), R[0]));
    }
    $('ju-quoi').textContent = f ? f.nom + ' : ' + f.quoi + '.' : 'Une lumière par chiffre. Touche-la, ou choisis une famille.';
    lecture();
    relancer();
  }

  /* ---------- 5. essaie de le tromper ---------- */
  const TOURS = {
    perdre: ['Perdre une opération', "comme si le moteur l'avait oubliée"],
    doubler: ['La compter deux fois', 'comme un doublon jamais vu'],
    centime: ['Ajouter 1 centime', 'la plus petite erreur possible'],
    ranger: ['La ranger ailleurs', 'le bon montant, dans le mauvais poste']
  };
  function saboter(tour) {
    const b = B(),
      M = NEO.M,
      D = JSON.parse(JSON.stringify(M.D)),
      O = [],
      t0 = performance.now();
    (D.historique || []).forEach((h) => (h.operations || []).forEach((o) => O.push({o, L: h.operations})));
    (D.transactions || []).forEach((o) => {
      if (o.source !== 'page' && !o.provisoire && !o.reconnue && !o.vue) O.push({o, L: D.transactions});
    });
    const C = O.filter((x) => {
        const v = -b.n(x.o.montant),
          c = x.o.categorie || '';
        return v >= 4 && v <= 160 && !b.isInterne(c) && !/^prêt|remboursement|identifier/i.test(c) && x.o.libelle;
      }),
      c = C[Math.floor(Math.random() * C.length)],
      o = c.o,
      v = b.n(o.montant);
    const vraie = {date: o.date, libelle: o.libelle, montant: v, cat: o.categorie, tour};
    if (tour === 'perdre') c.L.splice(c.L.indexOf(o), 1);
    else if (tour === 'doubler') c.L.push(Object.assign({}, o, o.id ? {id: o.id + '-bis'} : {}));
    else if (tour === 'centime') o.montant = b.r2(v - 0.01);
    else {
      const A = ['Courses', 'Santé', 'Transports', 'Sorties et loisirs', 'Restauration rapide', 'Frais bancaires'].filter(
        (x) => x !== o.categorie
      );
      vraie.vers = o.categorie = A[Math.floor(Math.random() * A.length)];
    }
    const M2 = b.rejouer(D, 1), // tel quel : la page ne doit pas réparer elle-même ce que je viens d'abîmer
      T2 = window.TEMPS.construire(M2),
      J2 = G().comparer(M2, T2, NEO.indexer(M2), S.juste.livre),
      P2 = G().enqueter(J2);
    return {tour, vraie, J: J2, pistes: P2, ms: performance.now() - t0};
  }
  // ce que le juge a compris, sans rien savoir de ce que j'ai abîmé
  function accuse(p) {
    if (!p) return {t: "Il voit que c'est faux, mais il ne trouve pas d'où ça vient.", bon: null};
    const x = p.ligne,
      le = p.i != null,
      quand = le ? ecrire.date(S.juste.livre.C.jours[p.i].date) : B().fml(S.juste.livre.C.mois[p.m].nom),
      nom = x ? ' « ' + e(NEO.joli({libelle: x.o.lib})) + ' »' : '',
      eu = P((p.c / 100) * Math.sign(p.c || 1));
    if (p.genre === 'poste')
      return {
        t:
          '<b>' +
          e(p.cat || 'Un poste') +
          '</b> est faux de <b>' +
          P(Math.abs(p.c) / 100) +
          '</b> en ' +
          quand +
          (x ? ' :' + nom : '') +
          '.',
        x,
        parmi: p.parmi
      };
    if (p.genre === 'perdue' || p.genre === 'double') {
      const perdue = p.genre === 'perdue',
        ou = (le ? 'le ' : 'en ') + quand + ' :' + nom + ', dans ' + e(x.cat),
        n = le ? 0 : (p.parmi || []).length;
      return {
        t:
          (perdue
            ? 'Il manque <b>' + eu + '</b> ' + ou + ". Le premier moteur l'a oubliée."
            : 'Le premier moteur compte <b>' + eu + '</b> de trop ' + ou + ', a été comptée deux fois.') +
          (n > 1 ? ' Il hésite entre ' + B().plural(n, 'passage') + ' au même prix.' : ''),
        x: le ? x : null,
        parmi: p.parmi
      };
    }
    if (p.genre === 'range') {
      const R = p.parmi || [],
        hesite = !x && R.length ? '. Il hésite entre ' + B().plural(R.length, 'opération') + ' du même prix' : '';
      return {
        t:
          '<b>' +
          eu +
          '</b> ' +
          (le ? 'du ' + quand : B().deM(S.juste.livre.C.mois[p.m].nom)) +
          ' sont passés ' +
          B().deN(e(p.de)) +
          ' à ' +
          e(p.vers) +
          (x ? ' :' + nom : hesite) +
          '. Ton solde, lui, reste juste.',
        x,
        parmi: R
      };
    }
    return {
      t:
        'Tout est faux de <b>' +
        P(Math.abs(p.c) / 100) +
        '</b> à partir du ' +
        quand +
        (x
          ? ' :' + nom + ', dans ' + e(x.cat)
          : p.parmi && p.parmi.length
            ? '. Il hésite entre ' + B().plural(p.parmi.length, 'opération') + ' de ce jour-là'
            : '') +
        '.',
      x,
      parmi: p.parmi
    };
  }
  function essayer(tour) {
    const el = $('ju-lu');
    essai(true);
    el.innerHTML = '<p class="ju-attend">Je glisse une erreur dans le premier moteur…</p>';
    setTimeout(() => {
      let R;
      try {
        R = saboter(tour);
      } catch (x) {
        console.error(x);
        el.innerHTML = "<p class=\"ju-attend\">L'essai n'a pas marché. Rien n'a changé dans tes données.</p>";
        return;
      }
      S.tour = R;
      S.J = R.J;
      S.L = cases(R.J);
      const a = accuse(R.pistes[0]),
        v = R.vraie,
        meme =
          a.x &&
          a.x.o.date === String(v.date).slice(0, 10) &&
          Math.abs(a.x.c - Math.round(v.montant * 100)) < 0.5 &&
          a.x.o.lib === String(v.libelle),
        parmi = !meme && (a.parmi || []).some((x) => x.o.lib === String(v.libelle));
      const coup =
        '« ' + e(NEO.joli({libelle: v.libelle})) + ' » du ' + ecrire.date(String(v.date).slice(0, 10)) + ', ' + P(Math.abs(v.montant));
      // la vague d'erreurs part du jour abîmé
      let i0 = S.L.findIndex((c) => c.faux);
      const F = S.L.filter((c) => c.faux);
      F.forEach((c, i) => {
        c.vague = i / F.length;
      });
      S.fam = null;
      document.querySelectorAll('.ju-fam button').forEach((b) => {
        b.classList.toggle('on', b.dataset.f === '');
      });
      S.zone.classList.remove('table');
      mesurer();
      S.chasseDe = performance.now();
      S.chasse = 0;
      if (i0 >= 0) S.sel = i0;
      entete();
      $('ju-quoi').textContent = F.length ? 'En rouge, tout ce que cette erreur rend faux.' : '';
      el.innerHTML =
        '<p class="ju-nom">' +
        (F.length ? 'Attrapé en ' + (R.ms < 950 ? Math.round(R.ms) + NB + 'ms' : B().dec(R.ms / 1000) + NB + 's') : 'Raté') +
        '</p><p class="ju-coup">' +
        a.t +
        '</p><p class="n-note">' +
        (meme ? "C'est bien l'erreur que j'avais glissée. " : (parmi ? 'La bonne est dedans : ' : "J'avais abîmé ") + coup + '. ') +
        'Tes vraies données n\'ont pas bougé.</p><div class="d-boutons"><button type="button" class="d-bt fort" data-act="ju-tromper">Une autre erreur</button><button type="button" class="d-bt" data-act="ju-ranger">Tout remettre en ordre</button></div>';
      relancer();
    }, 60);
  }
  const essai = (on) => {
    S.panneau = on;
    const z = $('ju');
    if (z) z.classList.toggle('essai', on);
  };
  function proposer() {
    const el = $('ju-lu');
    if (S.tour) remettre(true);
    essai(true);
    el.innerHTML =
      '<p class="ju-nom">Essaie de le tromper</p><p class="n-note">Je prends une de tes opérations au hasard et j\'abîme le premier moteur, en mémoire seulement. Le juge n\'est pas prévenu.</p><div class="ju-tours">' +
      Object.keys(TOURS)
        .map(
          (k) =>
            '<button type="button" data-act="ju-essai" data-t="' +
            k +
            '"><b>' +
            TOURS[k][0] +
            '</b><span>' +
            TOURS[k][1] +
            '</span></button>'
        )
        .join('') +
      '</div><div class="d-boutons"><button type="button" class="d-bt" data-act="ju-ranger">Laisser tomber</button></div>';
    const b = el.querySelector('button');
    if (b && window.matchMedia && matchMedia('(hover:hover)').matches) b.focus({preventScroll: true});
  }
  function remettre(muet) {
    S.tour = null;
    S.chasse = null;
    S.chasseDe = null;
    essai(false);
    S.J = S.juste;
    S.L = cases(S.J);
    S.sel = Math.min(S.sel, S.L.length - 1);
    entete();
    if (!muet) {
      S.t0 = performance.now();
      dit = -1;
    }
    mesurer();
    famille(null);
  }

  /* ---------- 6. la grande vue ---------- */
  function entete() {
    const J = S.J,
      v = $('ju-v');
    if (!v) return;
    v.innerHTML = J.ko ? '<b>' + nf(J.ko) + '</b> ' + (J.ko > 1 ? 'sont faux' : 'est faux') : 'refaits, <b>0 désaccord</b>';
    $('ju').classList.toggle('ko', !!J.ko);
  }
  function ouvrir(o) {
    const J = juger();
    if (!J) {
      B().toast("Le deuxième moteur n'a pas pu tout refaire.");
      return;
    }
    Object.assign(S, {
      J,
      juste: J,
      L: cases(J),
      fam: null,
      sel: 0,
      tour: null,
      chasse: null,
      chasseDe: null,
      panneau: false,
      loupe: null,
      flash: [],
      de: null
    });
    dit = -1;
    const bt = (f, a) =>
      '<button type="button" data-act="ju-fam" data-f="' +
      a +
      '" aria-pressed="false"><i style="background:rgb(' +
      TEINTES[f.teinte].join(',') +
      ')"></i>' +
      e(f.nom) +
      ' <small>' +
      nf(f.v1.length) +
      '</small></button>';
    NEO.feuille({
      id: 'verdict',
      titre: 'Deux moteurs, un verdict',
      plein: true,
      classe: 'n-ju',
      entete: ' ',
      html:
        '<div class="ju" id="ju"><div class="ju-tete"><h2><span id="ju-n">0</span> chiffres</h2><p id="ju-v"></p></div>' +
        '<div class="ju-fam" role="group" aria-label="Familles de chiffres"><button type="button" data-act="ju-fam" data-f="" class="on" aria-pressed="true">Tout le mur</button>' +
        J.familles.map(bt).join('') +
        '</div><p class="ju-quoi" id="ju-quoi">Une lumière par chiffre. Touche-la, ou choisis une famille.</p>' +
        '<div class="ju-mur" id="ju-mur"><canvas id="ju-toile" tabindex="0" role="slider" aria-label="Le mur des chiffres" aria-valuemin="1" aria-valuemax="' +
        J.n +
        '" aria-valuenow="1"></canvas></div><div class="ju-cote"><div class="ju-lu" id="ju-lu" aria-live="polite"></div><div class="ju-bas"><button type="button" class="d-bt" data-act="ju-hasard">Au hasard</button><button type="button" class="d-bt" data-act="ju-tromper"><span class="ju-l">Essaie de le tromper</span><span class="ju-c">Le tromper</span></button><button type="button" class="d-bt" data-act="ju-balance"><span class="ju-l">Le grand livre</span><span class="ju-c">Grand livre</span></button></div></div></div>',
      apres: () => {
        S.zone = $('ju-mur');
        S.toile = $('ju-toile');
        S.t0 = performance.now() + 160;
        toucher(S.toile);
        entete();
        const go = () => {
          if (!mesurer()) {
            requestAnimationFrame(go);
            return;
          }
          relancer();
        };
        go();
        lecture();
        if (window.ResizeObserver) {
          S.ro = new ResizeObserver(() => {
            const w = S.zone && S.zone.clientWidth - 24;
            if (w > 0 && Math.abs(w - S.W) > 1) {
              mesurer();
              relancer();
            }
          });
          S.ro.observe(S.zone);
        }
        if (o && o.tromper) proposer();
        else if (o && o.faux) {
          const i = S.L.findIndex((c) => c.faux);
          if (i >= 0) choisir(i);
        }
      },
      fermee: () => {
        if (S.raf) NEO.caf(S.raf);
        S.raf = 0;
        if (S.ro) S.ro.disconnect();
        S.toile = S.zone = S.fond = null;
        S.L = [];
      }
    });
  }
  function hasard() {
    // la sélection saute de plus en plus lentement, puis s'arrête
    if (S.panneau && S.tour) return;
    essai(false);
    const V = visibles(),
      n = calme() ? 1 : 13;
    let k = 0;
    const un = () => {
      if (!S.toile) return;
      const c = V[Math.floor(Math.random() * V.length)];
      choisir(S.L.indexOf(c));
      if (S.fam != null && S.zone) {
        const z = S.zone;
        if (c.y < z.scrollTop || c.y > z.scrollTop + z.clientHeight - 40) z.scrollTop = c.y - z.clientHeight / 2;
      }
      if (++k < n) setTimeout(un, 26 + k * k * 1.5);
    };
    un();
  }

  /* ---------- 7. le grand livre : la comptabilité en partie double ---------- */
  const GENRES = [
    ['G', 'Ce qui entre'],
    ['D', 'Tes dépenses'],
    ['J', 'Tes projets'],
    ['P', 'Prêts et dettes'],
    ['E', 'Ton épargne'],
    ['B', 'Ta banque'],
    ['O', 'Au tout début']
  ];
  const plateau = (t, v, c) =>
    '<g class="' + c + '"><path d="M0 0L-34 46H34Z" class="fil"/><path d="M-40 46H40Q36 62 0 62T-40 46Z" class="plat"/></g>';
  function balance() {
    const J = S.juste || juger(),
      L = J.livre,
      T = L.balance(),
      eur = (c) => P(c / 100),
      egal = T.debit === T.credit;
    let h =
      '<p class="d-phrase">Chaque euro est écrit <b>deux fois</b> : là où il part, et là où il arrive. Si un seul se perdait, la balance pencherait.</p><div class="ju-bal" role="img" aria-label="Balance en équilibre"><svg viewBox="0 0 320 128" aria-hidden="true"><path d="M160 20V112M124 114H196" class="pied"/><g class="fleau"><path d="M60 26H260" class="barre"/><g transform="translate(60 26)">' +
      plateau('', 0, 'g') +
      '</g><g transform="translate(260 26)">' +
      plateau('', 0, 'd') +
      '</g></g><circle cx="160" cy="24" r="6" class="axe"/></svg><div><p><small>Débit</small><b>' +
      eur(T.debit) +
      '</b></p><span>' +
      (egal ? '=' : '≠') +
      '</span><p><small>Crédit</small><b>' +
      eur(T.credit) +
      '</b></p></div></div><p class="n-note">' +
      (egal ? 'Au centime près, depuis le ' + ecrire.date(L.C.jours[L.zero].date) + '. ' : '') +
      'Débit : ce qui entre dans un compte. Crédit : ce qui en sort.</p>';
    GENRES.forEach(([g, nom]) => {
      const X = T.comptes.filter((y) => y.genre === g).sort((a, b) => Math.abs(b.d - b.k) - Math.abs(a.d - a.k));
      if (!X.length) return;
      h +=
        '<h3>' +
        nom +
        '</h3><div class="n-liste">' +
        X.map((y) =>
          NEO.ligne(e(y.nom), eur(Math.abs(y.d - y.k)), {
            sous: g === 'O' ? 'ce que tu avais au premier jour' : 'débit ' + eur(y.d) + ', crédit ' + eur(y.k),
            act: g === 'O' ? '' : 'ju-compte',
            data: ' data-k="' + e(y.cle) + '"'
          })
        ).join('') +
        '</div>';
    });
    NEO.feuille({
      id: 'ju-balance',
      titre: 'Le grand livre',
      classe: 'n-jub',
      html:
        h +
        '<div class="d-boutons"><button type="button" class="d-bt" data-act="valise" data-f="xlsx">L\'emporter dans un tableur</button></div>'
    });
  }
  function compte(cle) {
    const L = (S.juste || juger()).livre,
      y = L.comptes.get(cle);
    if (!y) return;
    const C = L.C,
      eur = (c) => P(c / 100),
      banque = cle === 'B',
      X = banque ? L.lignes : y.lignes,
      sens = banque || ('GEP'.includes(y.genre) && y.k > y.d) ? -1 : 1;
    const M = [];
    for (let m = L.mois0; m <= L.moisCur; m++)
      M.push({
        m: C.mois[m].nom,
        v: banque ? (y.debit[m + 1] - y.credit[m + 1]) / 100 : Math.max(0, (sens * (L.debit(cle, m) - L.credit(cle, m))) / 100)
      });
    let cpt = banque ? y.d - y.k : y.d - y.k;
    const rang = X.slice(-60)
      .reverse()
      .map((x) => {
        const apres = cpt;
        cpt += banque ? -x.c : x.c;
        return NEO.ligne(e(NEO.joli({libelle: x.o.lib})), eur(Math.abs(x.c)), {
          sous: ecrire.date(C.jours[x.vrai].date) + ', ' + ((banque ? x.c > 0 : x.c < 0) ? 'débit' : 'crédit'),
          dsous: 'compteur ' + eur(Math.abs(apres))
        });
      })
      .join('');
    NEO.feuille({
      id: 'ju-compte-' + cle,
      titre: e(y.nom),
      html:
        '<p class="n-gros">' +
        eur(Math.abs(y.d - y.k)) +
        '<small>' +
        (banque ? ' sur ton compte, dépenses dites comprises' : ' au compteur') +
        '</small></p>' +
        (banque ? '' : NEO.graphe({t: 'mois', L: M})) +
        '<p class="n-note">' +
        B().plural(X.length, 'écriture') +
        '. Débit ' +
        eur(y.d) +
        ', crédit ' +
        eur(y.k) +
        '.</p><h3>' +
        (X.length > 60 ? 'Les 60 dernières écritures' : 'Chaque écriture') +
        '</h3><div class="n-liste">' +
        rang +
        '</div>' +
        (banque
          ? ''
          : '<div class="d-boutons"><button type="button" class="d-bt" data-act="ju-ops" data-k="' +
            e(cle) +
            '">Voir ces opérations</button></div>')
    });
  }

  /* ---------- 8. sur la page ---------- */
  Object.assign(NEO.ACTES, {
    verdict: () => ouvrir(),
    'verdict-faux': () => ouvrir({faux: 1}),
    'verdict-tromper': () => ouvrir({tromper: 1}),
    'ju-fam': (b) => {
      if (S.tour) remettre(true);
      famille(b.dataset.f === '' ? null : +b.dataset.f);
    },
    'ju-hasard': hasard,
    'ju-tromper': proposer,
    'ju-essai': (b) => essayer(b.dataset.t),
    'ju-ranger': () => remettre(),
    'ju-balance': balance,
    'ju-compte': (b) => compte(b.dataset.k),
    'ju-ops': (b) => {
      const k = b.dataset.k,
        cat = k.slice(1);
      NEO.feuilleOps(
        NEO.base(NEO.M).L.filter((x) => x.cat === cat),
        cat
      );
    }
  });
  NEO.module('agent', {
    id: 'juge',
    ordre: 6,
    haut: 420,
    cadran: () => ({v: pret() && vu.J ? verdict(vu.J) : '…', t: 'entre deux moteurs'}),
    rendre: () => {
      if (!G()) return '';
      const J = pret() ? vu.J : null;
      return (
        '<div class="n-carte d-carte ju-carte' +
        (J && J.ko ? ' ko' : '') +
        '"><header><div><h2>Deux moteurs, un verdict</h2><p class="n-note">Un deuxième moteur refait chaque chiffre de ta page, autrement. S\'ils ne tombent pas d\'accord, je te le dis.</p></div></header>' +
        '<button type="button" class="ju-mini" data-act="verdict"><canvas id="ju-mini" aria-hidden="true"></canvas><span class="ju-mt">' +
        (J
          ? '<b>' + nf(J.n) + ' chiffres</b><em>' + verdict(J) + '</em>'
          : vu && vu.panne
            ? '<b>Le deuxième moteur est en panne</b>'
            : '<b>Le juge refait tout…</b>') +
        '<i class="u-sr"> Ouvrir le mur des chiffres</i></span></button><div class="d-boutons"><button type="button" class="d-bt" data-act="verdict-tromper">Essaie de le tromper</button><button type="button" class="d-bt" data-act="ju-balance">Le grand livre</button></div></div>'
      );
    },
    apres: (s) => {
      if (!pret()) {
        setTimeout(passer, 60);
        return;
      }
      mini(s.querySelector('#ju-mini'));
    }
  });
  function mini(t) {
    if (!t || !vu || !vu.J) return;
    const W = t.parentNode.clientWidth,
      H = t.parentNode.clientHeight;
    if (!W || !H) return;
    const k = Math.min(2, window.devicePixelRatio || 1),
      L = cases(vu.J),
      x = t.getContext('2d');
    t.width = W * k;
    t.height = H * k;
    x.setTransform(k, 0, 0, k, 0, 0);
    enMur(L, W, H + 6);
    const lots = new Map();
    L.forEach((c) => {
      const s = c.faux ? '#ff5c48' : encre(c);
      if (!lots.has(s)) lots.set(s, []);
      lots.get(s).push(c);
    });
    lots.forEach((l, s) => {
      x.fillStyle = s;
      l.forEach((c) => x.fillRect(c.x, c.y, c.w, c.h));
    });
  }
  // le jugement se fait après l'ouverture de la page, quand elle ne fait plus rien
  function passer() {
    if (!NEO.M || NEO.M.D.sim || pret()) return;
    const avant = vu && vu.J ? vu.J.ko : 0,
      J = juger();
    NEO.salir('agent', 'juge');
    if ((J && J.ko) || avant || !J) {
      NEO.vigieOublier('moteurs');
      NEO.salir('maintenant', 'vigie');
      if (window.HORIZON && window.HORIZON.rafraichir) window.HORIZON.rafraichir();
    }
  }
  NEO.apres.push((M) => {
    setTimeout(() => {
      if (NEO.M !== M) return;
      if (window.requestIdleCallback) window.requestIdleCallback(() => passer(), {timeout: 4000});
      else passer();
    }, 4500);
  });
  NEO.veilleur(
    'moteurs',
    'Deux moteurs, un verdict',
    "Un deuxième moteur, écrit autrement, refait tous les chiffres de la page. Je te préviens s'il en trouve un seul différent.",
    () => {
      if (!pret()) return {calme: 'Le deuxième moteur est en train de tout refaire.'};
      if (!vu.J)
        return {
          niveau: 'attention',
          titre: 'Mon deuxième moteur est en panne',
          phrase: 'Tes chiffres ne sont plus contrôlés deux fois. Ils restent ceux du premier moteur.',
          eur: 0,
          j: 0,
          sur: 1,
          cle: 'moteurs-panne'
        };
      const J = vu.J;
      if (!J.ko) return {calme: nf(J.n) + ' chiffres refaits par un autre moteur, aucun désaccord.'};
      const f = J.familles.find((x) => x.faux.length),
        d = G().dire(J, f, f.faux[0], ecrire);
      return {
        niveau: 'urgent',
        titre: "Mes deux moteurs ne sont pas d'accord",
        phrase:
          nf(J.ko) +
          ' chiffre' +
          (J.ko > 1 ? 's' : '') +
          ' sur ' +
          nf(J.n) +
          ' ne tombe' +
          (J.ko > 1 ? 'nt' : '') +
          ' pas pareil, à commencer par « ' +
          d.nom +
          " ». Ne te fie pas à ce chiffre pour l'instant.",
        eur: Math.abs((f.v1[f.faux[0]] || 0) - (f.v2[f.faux[0]] || 0)) || 0,
        j: 0,
        sur: 1,
        cle: 'moteurs-' + J.ko,
        tete: 1,
        actions: [['Voir lesquels', 'verdict-faux']]
      };
    },
    () => "Rejoué sur 500 jours de ton passé avant d'être mis en ligne."
  );
  if (NEO.touches)
    NEO.touches.push({
      k: 'm',
      n: 'Le mur des chiffres',
      court: 'Verdict',
      d: 'Tous les chiffres de la page, refaits par un deuxième moteur.',
      f: () => ouvrir(),
      g: 'voir'
    });
  if (NEO.trouvables)
    NEO.trouvables.push((M, plus) => {
      plus('geste', 'Le grand livre', 'Comptabilité', () => NEO.fermer(() => balance()), {
        m: 'balance comptable partie double debit credit expert comptable',
        d: 'Chaque euro écrit deux fois : là où il part, là où il arrive.',
        w: 5
      });
      plus('geste', 'Essaie de le tromper', 'Deux moteurs', () => NEO.fermer(() => ouvrir({tromper: 1})), {
        m: 'erreur sabotage bug piege',
        d: "J'abîme un chiffre en secret, le juge le retrouve.",
        w: 4
      });
    });
  NEO.verdict = {
    juger,
    pret,
    ouvrir,
    balance,
    compte,
    saboter,
    accuse,
    etat: S,
    texte: verdict,
    nf,
    vu: () => vu,
    oublier: () => {
      vu = null;
    }
  };
})();
