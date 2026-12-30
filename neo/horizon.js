'use strict';
/* L'horizon : la ville où l'on voyage dans le temps. Un jour, une tour ; sa hauteur, ton solde du soir ; la rue, 0 €. De ta première opération à 2034.
   Glisser = changer de jour, pincer = changer d'échelle, toucher = ouvrir. Chaque étage de couleur est une vraie opération, une vraie échéance ou une vraie paye.
   La règle qui garde le téléphone fluide : chaque couche est peinte une fois (voir ville.js), puis le navigateur la fait glisser.
   Rien n'est redessiné quand la page défile, ni quand rien ne bouge. */
(function () {
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    NEO = window.NEO,
    VILLE = window.VILLE,
    GWADA = {lat: 16.25, lon: -61.55, dec: 4 * 36e5}; // centre de la Guadeloupe, UTC−4 toute l'année
  const bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f,
    doux = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    poser = (e, t) => {
      if (e._t !== t) e.style.transform = e._t = t;
    };
  // cinq groupes, plus l'or de l'argent reçu et le gris de l'épargne : distincts deux à deux, daltoniens compris
  const TEINTE = {
      'Charges fixes': '#3dacff',
      'Vie courante': '#46f0d2',
      Plaisirs: '#ff8a72',
      'Projets et dettes': '#8f66ef',
      Autres: '#d65ca0'
    },
    DU = '#ff7a66',
    ESSAI = '#ffffff', // le prix qu'on essaie, posé en blanc sur le toit d'aujourd'hui
    NUIT = [11, 10, 28]; // la couleur de toute la page sous la ville (--nuit-f)
  const S = {
    T: null,
    c: 0, // le jour sous le repère
    w: 36, // le nombre de jours visibles
    ct: null,
    wt: null,
    v: 0,
    L: 390,
    H: 844,
    Hh: 844,
    sol: 664,
    bx: 0.38,
    vm: 0, // le solde qui tient dans la hauteur
    g: 0, // l'ouverture : les tours montent de la rue
    m: 1,
    def: 0, // le chemin parcouru, en points
    V: null,
    meteo: null,
    jour: -1,
    prise: false,
    occ: [],
    d: 1
  };
  let monte = false,
    scene = null, // les couches
    P = null, // les couleurs de l'heure
    jeu = null, // les tours affichées
    neuf = null, // celles qui se préparent, à une autre échelle
    sales = {}, // les couches à repeindre
    camions = [],
    fanions = [],
    raf = 0,
    der = 0,
    mesureT = null;
  // téléphone couché : le texte prend la gauche, alors plus de jours à droite, pour que la prochaine paye reste en vue
  const ZOOMS = () => (S.L > 900 ? {sem: 24, mois: 66, an: 400} : S.couche ? {sem: 18, mois: 60, an: 400} : {sem: 13, mois: 36, an: 372});

  /* ---------- montage et mesures ---------- */
  function monter() {
    if (monte) return;
    monte = true;
    const f = $('vi-scene'),
      couche = (nom, id) => {
        const e = document.createElement(nom);
        e.id = id;
        f.appendChild(e);
        return e;
      };
    scene = {
      el: f,
      ciel: couche('canvas', 'vi-ciel'),
      nues: couche('canvas', 'vi-nues'),
      loin: couche('canvas', 'vi-loin'),
      mi: couche('canvas', 'vi-mi'),
      pluie: couche('div', 'vi-pluie'),
      ech: couche('div', 'vi-ech'),
      tours: couche('div', 'vi-tours'),
      rayon: couche('i', 'vi-rayon'),
      chif: couche('div', 'vi-chif'),
      rue: couche('canvas', 'vi-rue'),
      cams: couche('div', 'vi-cams'),
      dates: couche('div', 'vi-dates'),
      mots: couche('div', 'vi-mots')
    };
    mesurer();
    addEventListener('resize', () => {
      const h = S.Hh,
        l = S.L;
      mesurer();
      if (S.Hh !== h || S.L !== l) refaire();
      reveiller();
    });
    document.addEventListener('visibilitychange', () => {
      der = 0;
      if (!document.hidden) reveiller();
    });
    // la ville sortie de l'écran : ses camionnettes et ses nuages s'arrêtent
    if (window.IntersectionObserver)
      new IntersectionObserver((L) => {
        f.classList.toggle('vi-dort', !L[L.length - 1].isIntersecting);
      }).observe($('n-heros'));
    gestes($('n-heros'));
    document.querySelectorAll('#n-zooms [data-z]').forEach((b) => {
      b.onclick = () => zoomer(b.dataset.z);
    });
    $('n-ici').onclick = () => {
      aller(S.T.auj);
    };
    $('n-date').onclick = choisirDate;
    $('n-meteo').onclick = ficheCiel;
    $('n-aide').innerHTML = NEO.svg(
      '<path d="M8.600 9.200a3.500 3.500 0 116 2.500c-1.400 1.300-2.600 1.700-2.600 3.500M12 18.600h.01"/>',
      22
    );
    $('n-aide').onclick = () => (NEO.espace === 'explorer' && NEO.constellation ? NEO.constellation.legende() : legende());
    astuce();
    if (document.fonts && document.fonts.load)
      Promise.all([document.fonts.load('600 13px Instrument'), document.fonts.load('700 40px Bricolage')])
        .then(() => {
          S.zt = null;
          S.cleM = '';
          if (jeu) jeu.dates.clear();
          vider(scene.dates);
          reveiller();
        })
        .catch(() => {});
  }
  const vider = (e) => {
    while (e.firstChild) e.removeChild(e.firstChild);
  };
  function mesurer() {
    const he = $('n-heros');
    if (!he.offsetHeight && S.V) return; // l'accueil est caché : ses mesures d'avant restent justes
    S.L = document.documentElement.clientWidth || innerWidth;
    S.H = S.Hh = Math.max(240, he.offsetHeight || innerHeight);
    const rg = $('n-regle');
    S.sol = Math.round(rg && rg.offsetTop ? rg.offsetTop : S.Hh - 172);
    S.d = Math.min(devicePixelRatio || 1, 2);
    S.couche = NEO.couche();
    S.bx = S.couche ? 0.62 : S.L > 900 ? 0.42 : 0.38;
    S.e = S.L > 900 ? 1.5 : S.couche ? 0.8 : 1; // la taille du décor
    const dk = $('n-dock');
    S.bord = dk && (S.couche || S.L > 899) ? dk.offsetLeft + dk.offsetWidth + 12 : 6; // à gauche, la place de la barre
    texte();
    S.zt = null;
    S.cleM = '';
  }
  // le bas du texte et de son alerte : les tours et leurs étiquettes restent dessous
  function texte() {
    const t = document.querySelector('.n-ciel'),
      j = S.ct != null ? S.ct : S.c;
    if (!t || NEO.espace !== 'maintenant' || (S.T && Math.round(j) !== S.T.auj)) return; // l'alerte n'est là qu'aujourd'hui : la hauteur de la ville ne bouge pas quand on voyage
    let y = 0;
    [...t.children].forEach((e) => {
      if (e.offsetHeight && !e.classList.contains('ouvert')) y = Math.max(y, t.offsetTop + e.offsetTop + e.offsetHeight);
    });
    if (y) S.tx = y;
  }
  function refaire() {
    sales = {ciel: 1, rue: 1, nues: 1, loin: 1, mi: 1, tours: 1};
    S.cleM = '';
  }
  function reveiller() {
    if (!raf && monte && !document.hidden) raf = requestAnimationFrame(image);
  }
  function image(t) {
    raf = 0;
    if (document.hidden || NEO.espace !== 'maintenant') {
      der = 0;
      return;
    }
    const dt = der ? Math.min(0.05, Math.max(0.001, (t - der) / 1000)) : 0.016,
      encore = pas(dt);
    der = encore ? t : 0;
    if (encore) reveiller();
  }

  /* ---------- la vue : ce qu'on regarde ---------- */
  function vue() {
    const N = S.T ? S.T.N : 1,
      w = S.w;
    let j0 = S.c - S.bx * w;
    if (w >= N) j0 = (N - w) / 2;
    else j0 = bor(j0, -0.05 * w, N - 1 - 0.95 * w);
    // la plus haute tour laisse la place du texte, et d'un ou deux noms au-dessus d'elle
    const place = S.sol - (S.tx || S.Hh * 0.34);
    const haut = S.sol - bor(place - (S.couche ? 20 : 66), S.couche ? 90 : 120, S.Hh * 0.46);
    return {j0, w, haut, zero: S.sol};
  }
  function camera(espace) {
    if (espace === 'maintenant' || NEO.espace === 'maintenant') {
      if (monte) mesurer();
      if (S.T) cielDuJour(Math.round(S.c));
      reveiller();
    }
  }
  // un prix à l'essai (neo/prix.js) : aujourd'hui et la suite descendent d'autant ; 0 remet la ville comme elle est
  function essayer(prix) {
    const v = prix > 0 ? prix : 0;
    if (v === (S.moins || 0)) return;
    S.moins = v;
    S.niv = 0;
    reveiller();
  }
  // La page défile : la ville est posée dans la page, le navigateur la fait glisser tout seul. Rien à faire ici, et c'est voulu.
  function defiler() {}

  /* ---------- le découpage : un jour, une semaine, un mois ou un trimestre par tour ---------- */
  const FINE = 6.5; // en dessous, une tour ne se lit plus
  const genre = (ppj) => (ppj >= FINE ? 'jour' : ppj * 7 >= FINE ? 'semaine' : ppj * 30.4 >= FINE ? 'mois' : 'trimestre'),
    JOURS = {jour: 1, semaine: 7, mois: 30.4, trimestre: 91.3};
  function plan(g) {
    const T = S.T;
    // un prix à l'essai : les tours d'aujourd'hui et d'après sont refaites, celles d'hier ne changent pas
    if (S.moins && (!T.essai || T.essai.prix !== S.moins)) T.essai = {prix: S.moins, plans: {}};
    const L = S.moins ? T.essai.plans : (T.plans = T.plans || {});
    if (L[g]) return L[g];
    const b = B(),
      deb = [0];
    if (g === 'jour') for (let i = 1; i < T.N; i++) deb.push(i);
    else if (g === 'semaine') {
      const w = b.wd(T.date(0));
      for (let i = (8 - w) % 7 || 7; i < T.N; i += 7) deb.push(i);
    } else
      for (let m = b.nextM(T.date(0).slice(0, 7)); m + '-01' <= T.date(T.N - 1); m = b.nextM(m))
        if (g === 'mois' || (+m.slice(5) - 1) % 3 === 0) deb.push(T.idx(m + '-01'));
    return (L[g] = {g, deb, n: deb.length, cols: new Array(deb.length), moins: S.moins});
  }
  function colDe(p, i) {
    // la tour qui contient le jour i
    if (p.g === 'jour') return bor(Math.round(i), 0, p.n - 1);
    let a = 0,
      z = p.n - 1;
    while (a < z) {
      const m = (a + z + 1) >> 1;
      if (p.deb[m] <= i) a = m;
      else z = m - 1;
    }
    return a;
  }
  // ce qui sort et ce qui entre, hors virements entre tes comptes
  const sortie = (o) => o.montant < 0 && o.k !== 'interne' && o.k !== 'epargne_out',
    entree = (o) => o.montant > 0 && o.k !== 'interne' && o.k !== 'epargne_in';
  function colonne(p, c) {
    if (p.cols[c]) return p.cols[c];
    const T = S.T,
      a = p.deb[c],
      z = (c + 1 < p.n ? p.deb[c + 1] : T.N) - 1,
      jour = p.g === 'jour',
      futur = a > T.auj,
      e = futur ? z : Math.min(z, T.auj), // la période en cours s'arrête à ce soir
      moins = p.moins && e >= T.auj ? p.moins : 0,
      t = {
        a,
        z,
        e,
        v: T.A[e] - moins,
        bas: T.Bas[e] - moins,
        genre: futur ? 'futur' : jour && a > T.vu ? 'muet' : 'su',
        graine: c,
        fin: false,
        parti: [],
        du: [],
        gagne: 0,
        ici: false
      };
    if (jour) {
      const w = B().wd(T.date(a));
      t.fin = w === 0 || w === 6;
      t.ici = a === T.auj;
      if (futur) {
        (T.obl[a] || []).forEach((o) => {
          const m = Math.abs(o.montant);
          if (o.type === 'paye') t.gagne += m;
          else if (m >= 0.5) t.du.push({m, c: DU, o});
        });
      } else
        (T.ops[a] || []).forEach((o) => {
          if (sortie(o)) t.parti.push({m: -o.montant, c: TEINTE[o.grp] || TEINTE.Autres, o});
          else if (entree(o)) t.gagne += o.montant;
        });
      t.parti.sort((x, y) => x.m - y.m);
      t.du.sort((x, y) => x.m - y.m);
    } else if (p.g === 'semaine') {
      t.fin = +T.date(e).slice(5, 7) % 2 === 0; // un mois sur deux dans l'autre teinte : on lit les mois
      const G = {};
      let d = 0;
      for (let i = a; i <= z; i++) {
        if (i > T.auj)
          (T.obl[i] || []).forEach((o) => {
            if (o.type === 'paye') t.gagne += Math.abs(o.montant);
            else d += Math.abs(o.montant);
          });
        else
          (T.ops[i] || []).forEach((o) => {
            if (sortie(o)) G[TEINTE[o.grp] ? o.grp : 'Autres'] = (G[TEINTE[o.grp] ? o.grp : 'Autres'] || 0) - o.montant;
            else if (entree(o)) t.gagne += o.montant;
          });
      }
      Object.keys(TEINTE).forEach((k) => {
        if (G[k]) t.parti.push({m: G[k], c: TEINTE[k]});
      });
      if (d) t.du.push({m: d, c: DU});
      if (futur) t.gagne = 0;
    } else t.fin = +T.date(e).slice(0, 4) % 2 === 0; // une année sur deux
    if (moins && a <= T.auj) t.parti.push({m: moins, c: ESSAI, essai: 1}); // ce qu'il coûterait, posé sur le toit d'aujourd'hui
    t.pile = t.parti.reduce((s, x) => s + x.m, 0) + t.du.reduce((s, x) => s + x.m, 0);
    t.pic = Math.max(0, t.v) + t.pile;
    return (p.cols[c] = t);
  }
  // Le haut de l'échelle avance par crans : la ville ne respire pas à chaque pas. Un cran plus bas ne vient que s'il y a vraiment la place.
  const CRANS = [1, 1.25, 1.6, 2, 2.5, 3.2, 4, 5, 6.4, 8];
  const cran = (v) => {
    const e = Math.pow(10, Math.floor(Math.log10(v))),
      k = CRANS.find((x) => x * e >= v * 0.9999);
    return (k || 10) * e;
  };
  function plafond(V) {
    const p = plan(genre(S.L / V.w)),
      a = colDe(p, bor(Math.floor(V.j0), 0, S.T.N - 1)),
      z = colDe(p, bor(Math.ceil(V.j0 + V.w), 0, S.T.N - 1));
    let m = 250;
    for (let c = a; c <= z; c++) {
      const t = colonne(p, c).pic;
      if (t > m) m = t;
    }
    const n = cran(m);
    if (S.niv && n < S.niv && m > n * 0.94) return S.niv;
    return (S.niv = n);
  }

  /* ---------- une image de plus : fait avancer le voyage, puis fait glisser les couches ---------- */
  function pas(dt) {
    if (!S.T || !scene) return false;
    const T = S.T,
      N = T.N;
    let bouge = false;
    if (S.ct != null) {
      const f = NEO.reduit ? 1 : 1 - Math.exp(-dt * 6.5);
      S.c += (S.ct - S.c) * f;
      if (Math.abs(S.ct - S.c) < 0.004 * Math.min(S.w, 60)) {
        S.c = S.ct;
        S.ct = null;
      }
      bouge = true;
    } else if (!S.prise && Math.abs(S.v) > 0.01) {
      S.c = bor(S.c + S.v * dt, 0, N - 1);
      S.v *= Math.exp(-dt * 3.4);
      if (Math.abs(S.v) < Math.max(0.9, S.w * 0.02) || S.c <= 0 || S.c >= N - 1) {
        S.v = 0;
        S.ct = bor(Math.round(S.c), 0, N - 1);
      }
      bouge = true;
    }
    if (S.wt != null) {
      const f = NEO.reduit ? 1 : 1 - Math.exp(-dt * 6);
      S.w = Math.exp(mixe(Math.log(S.w), Math.log(S.wt), f));
      if (Math.abs(S.w / S.wt - 1) < 0.002) {
        S.w = S.wt;
        S.wt = null;
      }
      bouge = true;
    }
    if (S.g < 1 && jeu) {
      S.g = NEO.reduit ? 1 : Math.min(1, S.g + dt / 1.1);
      bouge = true;
    }
    const V = vue(),
      av = S.V;
    if (av) {
      const dj = V.j0 + S.bx * V.w - (av.j0 + S.bx * av.w); // le voyage seul : pincer ne fait pas défiler le décor
      S.def += (dj * S.L) / V.w;
    }
    const but = plafond(V);
    if (!S.vm || NEO.reduit || !av) S.vm = but;
    else if (S.vm !== but) {
      S.vm += (but - S.vm) * (1 - Math.exp(-dt * 7));
      if (Math.abs(S.vm / but - 1) < 0.002) S.vm = but;
      else bouge = true;
    }
    S.V = V;
    S.k = (S.sol - V.haut) / S.vm;
    if (S.prise) bouge = true;
    if (S.auto && (S.prise || S.ct !== T.auj)) S.auto = false;
    const j = S.auto ? T.auj : Math.round(S.c);
    if (j !== S.jour) {
      S.jour = j;
      textes(j);
      if (NEO.son) NEO.son.suivre(j);
    }
    const reste = travailler(bouge);
    placer(V);
    if (!bouge && !reste) {
      enseignes();
      return false;
    }
    if (bouge && jeu && S.cleM && Math.abs(S.c - S.cM) > S.w * 0.42 && S.wt == null) enseignes();
    return true;
  }
  // tout glisse : aucune couche n'est repeinte ici
  function placer(V) {
    const ppj = S.L / V.w,
      X = (i) => (i - V.j0) * ppj,
      net = (x) => (S.fixe ? Math.round(x * S.d) / S.d : x),
      mod = (x, p) => ((x % p) + p) % p;
    S.fixe = S.ct == null && S.wt == null && !S.prise && Math.abs(S.v) < 0.01;
    const s = scene,
      g = doux(S.g);
    poser(s.loin, 'translate3d(' + (-mod(S.def * 0.05, s.loin._p || 1)).toFixed(2) + 'px,0,0)');
    poser(s.mi, 'translate3d(' + (-mod(S.def * 0.2, s.mi._p || 1)).toFixed(2) + 'px,0,0)');
    poser(s.rue, 'translate3d(' + net(-mod(S.def, s.rue._p || 1)).toFixed(2) + 'px,0,0)');
    [jeu, neuf].forEach((q) => {
      if (!q) return;
      const sx = ppj / q.ppj,
        sy = (S.k / q.k) * Math.max(0.001, g);
      poser(
        q.el,
        'translate3d(' +
          net(X(q.o)).toFixed(3) +
          'px,0,0)' +
          (Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4 ? '' : ' scale(' + sx.toFixed(5) + ',' + sy.toFixed(5) + ')')
      );
    });
    if (jeu) {
      const memes = Math.abs(ppj / jeu.ppj - 1) < 0.004;
      poser(s.dates, 'translate3d(' + net(X(jeu.o)).toFixed(3) + 'px,0,0)');
      s.dates.classList.toggle('vi-loin', !memes);
      s.mots.classList.toggle('vi-loin', !memes || g < 0.9);
      if (S.oM != null) poser(s.mots, 'translate3d(' + net(X(S.oM)).toFixed(3) + 'px,0,0)');
      const t = elueDe(jeu),
        y = S.sol - Math.max(0, t.v) * S.k * g;
      poser(s.rayon, 'translate3d(' + net(X(t.a) + (t.z - t.a + 1) * ppj * 0.44).toFixed(2) + 'px,' + y.toFixed(1) + 'px,0)');
    }
    echelle(V);
    const pd = $('n-date');
    if (pd) {
      const l = (pd._l || 56) + 8,
        x = bor(X(S.c) + (ppj >= FINE ? ppj * 0.44 : 0), l, S.L - l);
      poser(pd, 'translate3d(' + x.toFixed(1) + 'px,0,0) translateX(-50%)');
    }
  }
  // les repères de hauteur : une ligne fine derrière les tours, son montant devant
  const ronds = (m) => {
    const c = m / 2.6,
      e = Math.pow(10, Math.floor(Math.log10(c))),
      k = c / e;
    return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * e;
  };
  function echelle() {
    const p = ronds(S.niv || S.vm),
      cle = [p, S.k.toFixed(5), S.sol, S.tx, NEO.pref.discret, S.bord].join();
    if (cle === S.cleE) return;
    S.cleE = cle;
    const L = [];
    for (let v = p; v * S.k < S.sol - (S.tx || 0) - 18 && L.length < 5; v += p) L.push(v);
    const y = (v) => (S.sol - v * S.k).toFixed(1);
    scene.chif.innerHTML = L.map(
      (v) => '<b style="transform:translate3d(' + (S.bord + (S.L > 900 ? 4 : 0)) + 'px,' + y(v) + 'px,0)">' + euro(v) + '</b>'
    ).join('');
    scene.ech.innerHTML = L.map((v) => '<i style="transform:translate3d(0,' + y(v) + 'px,0)"></i>').join('');
  }

  /* ---------- les tours : peintes par tuiles, une ou deux par image ---------- */
  function ouvrirJeu(ppj, k) {
    const g = genre(ppj),
      p = plan(g),
      el = document.createElement('div');
    el.className = 'vi-jeu';
    el.style.transformOrigin = '0 ' + S.sol + 'px';
    const n = Math.max(2, Math.round(bor(S.L * 0.5, 180, 460) / (ppj * JOURS[g])));
    return {
      g,
      p,
      el,
      n,
      ppj,
      k,
      o: Math.round(S.c),
      tuiles: new Map(),
      dates: new Map(),
      or: null,
      orJ: -1,
      cle: S.T.cle + '|' + S.pal + '|' + (S.moins || 0),
      moins: S.moins || 0,
      hx: S.sol - S.V.haut
    };
  }
  function fermerJeu(q, doucement) {
    const fin = () => {
      q.tuiles.forEach((t) => (t.cv.width = 0)); // un vieil iPhone garde sinon la place des toiles jetées
      q.el.remove();
    };
    if (doucement) setTimeout(fin, 240);
    else fin();
  }
  const cadre = (q) => {
    // les tuiles à l'écran, à l'échelle de ce jeu ou à la nouvelle
    const V = S.V,
      a = colDe(q.p, bor(Math.floor(V.j0), 0, S.T.N - 1)),
      z = colDe(q.p, bor(Math.ceil(V.j0 + V.w), 0, S.T.N - 1));
    return [Math.floor(a / q.n), Math.floor(z / q.n)];
  };
  const bordDe = (q, c) => {
    const i = c >= q.p.n ? S.T.N : q.p.deb[c];
    return Math.round((i - q.o) * q.ppj * S.d) / S.d;
  };
  function peindre(q, n) {
    const c0 = n * q.n,
      c1 = Math.min(q.p.n, c0 + q.n);
    if (c0 < 0 || c0 >= q.p.n) return;
    const x0 = bordDe(q, c0),
      l = bordDe(q, c1) - x0 + (c1 < q.p.n ? 1 : 12),
      tours = [];
    let pic = 0;
    for (let c = Math.max(0, c0 - 1); c <= Math.min(q.p.n - 1, c1); c++) {
      const t = colonne(q.p, c),
        x = (t.a - q.o) * q.ppj - x0;
      if (t.pic > pic) pic = t.pic;
      tours.push(
        Object.assign({}, t, {
          x,
          l: (t.z - t.a + 1) * q.ppj,
          al: t.genre === 'futur' ? bor(1 - ((t.a - S.T.auj) / Math.max(60, S.w)) * 0.5, 0.42, 1) : 1
        })
      );
    }
    const haut = Math.round(Math.max(S.sol - S.Hh * 1.4, S.sol - pic * q.k - 26)),
      cv = document.createElement('canvas');
    VILLE.tuile(cv, {l, H: S.Hh, haut, d: S.d, P, rue: S.sol, k: q.k, tours, l0: q.ppj * JOURS[q.g], hx: Math.max(q.hx, pic * q.k)});
    cv.style.cssText = 'left:' + x0 + 'px;top:' + haut + 'px;width:' + l + 'px;height:' + (S.Hh - haut) + 'px';
    const av = q.tuiles.get(n);
    if (av) {
      av.cv.width = 0;
      av.cv.remove();
    }
    q.tuiles.set(n, {cv, pic, haut, x0, l});
    q.el.insertBefore(cv, q.or);
  }
  // la tour que tu regardes : le solde du jour exact, même quand une tour vaut une semaine
  function elueDe(q) {
    const j = bor(S.jour < 0 ? Math.round(S.c) : S.jour, 0, S.T.N - 1),
      t = colonne(q.p, colDe(q.p, j));
    if (q.g === 'jour') return t;
    const m = q.p.moins && j >= S.T.auj ? q.p.moins : 0;
    return Object.assign({}, t, {
      v: S.T.A[j] - m,
      bas: S.T.Bas[j] - m,
      parti: m && j === S.T.auj ? [{m, c: ESSAI, essai: 1}] : [],
      du: [],
      gagne: 0,
      genre: j > S.T.auj ? 'futur' : 'su'
    });
  }
  function dorer(q) {
    const t = elueDe(q),
      l = (t.z - t.a + 1) * q.ppj;
    if (!q.or) {
      q.or = document.createElement('canvas');
      q.or.className = 'vi-or';
      q.el.appendChild(q.or);
    }
    const haut = Math.round(Math.max(S.sol - S.Hh * 1.4, S.sol - t.pic * q.k - 26, 0)),
      r = VILLE.elue(q.or, {
        t: Object.assign({}, t, {l}),
        d: S.d,
        P,
        rue: S.sol,
        k: q.k,
        H: S.Hh,
        haut,
        l0: q.ppj * JOURS[q.g],
        hx: Math.max(q.hx, t.pic * q.k)
      });
    q.or.style.cssText =
      'left:' +
      ((t.a - q.o) * q.ppj + l * 0.04 - r.m).toFixed(2) +
      'px;top:' +
      haut +
      'px;width:' +
      r.l +
      'px;height:' +
      (S.Hh - haut) +
      'px';
    q.orJ = S.jour;
  }
  /* Ce qu'il reste à peindre, le plus utile d'abord. Pendant un geste, six millièmes de seconde par image et pas plus. */
  function travailler(bouge) {
    if (!P) return false;
    const t0 = performance.now(),
      fin = bouge && S.g >= 1 ? 6 : 14;
    let n = 0;
    for (;;) {
      const f = prochain(bouge);
      if (!f) return false;
      f();
      if (++n > 60 || performance.now() - t0 > fin) return true;
    }
  }
  function prochain(bouge) {
    const V = S.V,
      ppj = S.L / (S.wt || S.w),
      k = (S.sol - V.haut) / S.niv;
    if (sales.ciel) return () => peindreCiel();
    if (sales.rue) return () => peindreRue();
    // une autre échelle, d'autres chiffres, une autre lumière : un nouveau jeu se prépare, l'ancien reste à l'écran
    const cle = S.T.cle + '|' + S.pal + '|' + (S.moins || 0),
      juste = (q) => q && q.cle === cle && !sales.tours,
      ecart = (q) => Math.abs(Math.log(ppj / q.ppj)),
      bon = (q) =>
        juste(q) && (bouge ? ecart(q) < 0.24 && Math.abs(Math.log(k / q.k)) < 0.5 : ecart(q) < 1e-6 && Math.abs(k / q.k - 1) < 1e-4);
    if (neuf && !bon(neuf)) {
      fermerJeu(neuf);
      neuf = null;
    }
    if (!neuf && !bon(jeu)) {
      neuf = ouvrirJeu(ppj, k);
      sales.tours = 0;
      neuf.el.classList.add('vi-vient');
      scene.tours.appendChild(neuf.el);
    }
    const q = neuf || jeu,
      [a, z] = cadre(q),
      manque = (x, y) => {
        for (let i = Math.max(0, x); i <= Math.min(Math.floor((q.p.n - 1) / q.n), y); i++) if (!q.tuiles.has(i)) return i;
        return -1;
      };
    // du milieu vers les bords
    let i = manque(a, z);
    if (i >= 0) return () => peindre(q, i);
    if (q.orJ !== S.jour) return () => dorer(q);
    if (neuf) {
      const ici = S.L / S.w;
      if (jeu && S.wt != null && Math.abs(Math.log(ici / jeu.ppj)) < Math.abs(Math.log(ici / neuf.ppj))) return null; // on attend d'être plus près de la nouvelle échelle
      return () => {
        const av = jeu,
          doucement = av && (Math.abs(Math.log(av.ppj / neuf.ppj)) > 0.02 || av.moins !== neuf.moins) && !NEO.reduit;
        neuf.el.classList.toggle('vi-fondu', !!doucement);
        neuf.el.classList.remove('vi-vient');
        jeu = neuf;
        neuf = null;
        vider(scene.dates);
        if (av) fermerJeu(av, true);
        S.cleM = '';
      };
    }
    i = manqueDate(jeu, a, z);
    if (i != null) return () => dater(jeu, i);
    i = manque(a - 1, z + 1);
    if (i >= 0) return () => peindre(q, i);
    i = manqueDate(jeu, a - 1, z + 1);
    if (i != null) return () => dater(jeu, i);
    for (const x of ['loin', 'mi', 'nues']) if (sales[x] && !(bouge && S.g >= 1)) return () => peindreFond(x);
    if (!bouge) {
      // les tuiles parties loin rendent leur mémoire
      for (const [n, t] of jeu.tuiles)
        if (n < a - 2 || n > z + 2)
          return () => {
            t.cv.width = 0;
            t.cv.remove();
            jeu.tuiles.delete(n);
            const r = jeu.dates.get(n);
            if (r) r.remove();
            jeu.dates.delete(n);
          };
    }
    return null;
  }

  /* ---------- les dates, sous la rue ---------- */
  function manqueDate(q, a, z) {
    for (let i = Math.max(0, a); i <= Math.min(Math.floor((q.p.n - 1) / q.n), z); i++) if (!q.dates.has(i)) return i;
    return null;
  }
  function dater(q, n) {
    const T = S.T,
      b = B(),
      c0 = n * q.n,
      c1 = Math.min(q.p.n, c0 + q.n),
      x0 = bordDe(q, c0),
      l = bordDe(q, c1) - x0,
      ppj = q.ppj,
      jour = ppj >= FINE ? ppj * 0.44 : 0, // le chiffre est sous le milieu de sa tour
      cv = document.createElement('canvas'),
      g = cv.getContext('2d'),
      d = S.d,
      m = Math.ceil(26 / ppj),
      a = Math.max(0, q.p.deb[c0] - m),
      z = Math.min(T.N - 1, (c1 < q.p.n ? q.p.deb[c1] : T.N) + m),
      X = (i) => (i - q.o) * ppj - x0 + jour;
    cv.width = Math.round(l * d);
    cv.height = Math.round(28 * d);
    cv.style.cssText = 'left:' + x0 + 'px;top:' + (S.sol + 24) + 'px;width:' + l + 'px;height:28px';
    g.setTransform(d, 0, 0, d, 0, 0);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    const tr = (x, h, al) => {
        g.globalAlpha = al;
        g.fillStyle = '#fff';
        g.fillRect(x - 0.5, 0, 1, h);
      },
      tx = (x, s, gr, al) => {
        g.globalAlpha = al;
        g.fillStyle = '#fff';
        g.font = F(13, gr);
        g.fillText(s, x, 15);
      };
    if (ppj >= 5) {
      const pasJ = ppj >= 26 ? 1 : ppj >= 13 ? 2 : ppj * 7 >= 40 ? 7 : 14;
      for (let i = a; i <= z; i++) {
        const iso = T.date(i),
          j = +iso.slice(8),
          x = X(i);
        tr(x, j === 1 ? 6 : 3, j === 1 ? 0.95 : 0.4);
        if (j === 1) tx(x, b.MOIS[+iso.slice(5, 7) - 1], 800, 1);
        else if (
          pasJ >= 7
            ? b.wd(iso) === 1 && (pasJ === 7 || Math.floor(T.idx(iso) / 7) % 2 === 0) && j > 3 && j < 29
            : j % pasJ === 1 % pasJ && j > 1 && (pasJ === 1 || j < 31)
        )
          tx(x, String(j), 500, 0.9);
      }
    } else {
      const pm = ppj * 30.4,
        an = pm < 9;
      for (let k = T.date(a).slice(0, 7); k + '-01' <= T.date(z); k = b.nextM(k)) {
        const i = T.idx(k + '-01');
        if (i < 0) continue;
        const n2 = +k.slice(5),
          x = X(i);
        if (an) {
          if (n2 === 1) {
            tr(x, 6, 0.95);
            const pasA = ppj * 365 < 38 ? 2 : 1;
            if (+k.slice(0, 4) % pasA === 0) tx(x, ppj * 365 < 46 ? "'" + k.slice(2, 4) : k.slice(0, 4), 700, 1);
          }
        } else {
          tr(x, n2 === 1 ? 6 : 3, n2 === 1 ? 0.95 : 0.45);
          const s = pm < 24 ? 3 : pm < 40 ? 2 : 1;
          if (n2 === 1) tx(x, k.slice(0, 4), 800, 1);
          else if ((n2 - 1) % s === 0) tx(x, b.MOIS[n2 - 1], 500, 0.9);
        }
      }
    }
    scene.dates.appendChild(cv);
    q.dates.set(n, cv);
  }

  /* ---------- le ciel, la rue et la ville au loin ---------- */
  function peindreCiel() {
    sales.ciel = 0;
    const A = S.astres;
    if (!A) return;
    VILLE.ciel(scene.ciel, {
      L: S.L,
      H: S.Hh,
      d: S.d,
      P,
      rue: S.sol,
      etoiles: A.etoiles,
      nuages: A.nuages,
      soleil: A.soleil,
      lune: A.lune
    });
  }
  function peindreRue() {
    sales.rue = 0;
    const p = Math.round(52 * S.e) * 8,
      t = Math.round(27 * S.e),
      e = scene.rue,
      h = S.Hh - S.sol + t;
    VILLE.rue(e, {p, l: S.L + p, h, t, d: S.d, P, e: Math.round(52 * S.e) / 52, nuit: NUIT});
    e._p = p;
    e.style.width = S.L + p + 'px';
    e.style.height = h + 'px';
    e.style.top = S.sol - t + 'px';
    scene.cams.style.top = S.sol + 'px';
    scene.rayon.style.setProperty('--l', Math.round(150 * S.e) + 'px');
  }
  function peindreFond(x) {
    sales[x] = 0;
    const e = scene[x];
    if (x === 'nues') {
      VILLE.nuages(e, {L: S.L, H: S.Hh, P, rue: S.sol, nuages: S.astres.nuages, soleil: S.astres.soleil, graine: 3});
      e.style.cssText +=
        ';width:' + Math.round(S.L * 1.24) + 'px;left:' + Math.round(-S.L * 0.12) + 'px;height:' + Math.round(S.sol * 0.84) + 'px';
      e.classList.add('vi-la');
      return;
    }
    const loin = x === 'loin',
      p = Math.max(360, S.L),
      h = Math.round((loin ? 186 : 122) * S.e);
    VILLE[loin ? 'lointain' : 'milieu'](e, {p, l: S.L + p, h, d: loin ? Math.min(S.d, 1.5) : S.d, P, e: S.e});
    e._p = p;
    e.style.width = S.L + p + 'px';
    e.style.height = h + 'px';
    e.style.top = S.sol - h + 'px';
    e.classList.add('vi-la');
    if (S.V) placer(S.V);
  }

  /* ---------- les grandes dates ---------- */
  function reperes() {
    // toutes calculées par le moteur
    const T = S.T;
    if (T.rep) return T.rep;
    const M = T.M,
      L = [];
    const dett = B()
      .dues(M, 'dette')
      .reduce((m, x) => (m && m > x.d ? m : x.d), null);
    let hi = 0,
      lo = 0;
    for (let i = 0; i <= T.auj; i++) {
      if (T.A[i] > T.A[hi]) hi = i;
      if (T.A[i] < T.A[lo]) lo = i;
    }
    let fl = T.auj;
    for (let i = T.auj; i < T.N; i++) if (T.A[i] < T.A[fl]) fl = i;
    L.push(
      {i: 0, nom: 'Première opération connue'},
      {i: hi, nom: 'Ton plus haut'},
      {i: lo, nom: 'Ton plus bas'},
      {i: T.paye, nom: 'Prochaine paye'},
      {i: fl, nom: 'Le creux à venir'}
    );
    if (dett) L.push({i: T.idx(dett), nom: 'Fin de tes dettes'});
    if (M.traj && M.traj.hireM) L.push({i: T.idx(M.traj.hireM + '-01'), nom: 'Embauche espérée'});
    if (NEO.contrats)
      NEO.contrats.evenements().forEach((x) => L.push({i: T.idx(x.date), nom: x.nom.charAt(0).toUpperCase() + x.nom.slice(1)}));
    L.push({i: T.N - 1, nom: 'Fin 2034'});
    return (T.rep = L.filter((r) => r.i >= 0 && r.i < T.N).sort((x, y) => x.i - y.i));
  }

  /* ---------- les noms au-dessus des toits ---------- */
  // ce que les étiquettes ne doivent jamais couvrir : le grand chiffre et ses phrases, l'astuce de la première visite
  function zones() {
    if (!S.zt) {
      texte();
      S.zt = [];
      S.zp = [];
      const r = $('n-heros').getBoundingClientRect();
      ['n-etiq', 'n-grand', 'n-sous', 'n-sous2', 'n-vigie', 'n-prix'].forEach((id) => {
        const e = $(id);
        if (!e || !e.firstChild) return;
        const g = document.createRange();
        g.selectNodeContents(e);
        const q = g.getBoundingClientRect(),
          x = q.left - r.left,
          y = q.top - r.top;
        if (q.width) {
          S.zt.push([x - 6, y - 8, q.width + 12, q.height + 12]);
          if (id === 'n-grand' || id === 'n-sous2')
            S.zp.push([
              x + q.width / 2,
              y + q.height / 2,
              q.width / 2 + 6,
              Math.max(24, q.height / 2 + 4),
              id === 'n-grand' ? 'ici' : 'ligne'
            ]);
        }
      });
      if (S.couche) S.zt.push([0, 0, S.L, 54]);
      else if (S.L < 700 && S.zt.length) S.zt.push([0, 0, S.L, Math.max(...S.zt.map((z) => z[1] + z[3]))]); // sur téléphone, aucune étiquette ne monte dans l'en-tête
      const a = $('n-depuis');
      if (a && !a.hidden) {
        const q = a.getBoundingClientRect();
        S.zt.push([q.left - r.left, q.top - r.top, q.width, q.height]);
      }
    }
    return S.zt.slice();
  }
  const F = (t, g) => (g || 600) + ' ' + t + 'px Instrument,system-ui,sans-serif';
  const large = (t, g) => {
    if (!mesureT) mesureT = document.createElement('canvas').getContext('2d');
    mesureT.font = F(13, g);
    return mesureT.measureText(t).width;
  };
  // un nom d'étiquette : des mots entiers, jamais coupés au milieu ; plus de place sur un grand écran
  const nu = (s) =>
      String(s || '')
        .replace(/\s*\([^)]*\)/g, '')
        .trim(),
    place = () => (S.L > 900 ? 30 : 19),
    court = (s) => {
      s = nu(s);
      const n = s.length;
      while (s.length > place() && /\s/.test(s)) s = s.replace(/[\s+,:]+[^\s]*$/, '');
      return s.length < n ? s.replace(/(\s+(de|des|du|la|le|les|et|en|à|au|aux|sur|pour|chez|par))+$/i, '') : s;
    },
    PARENTS = {Maman: 'Ta mère', Papa: 'Ton père'},
    courtDue = (o) => {
      if (o.type === 'dette' && o.e && o.e.beneficiaire) return PARENTS[o.e.beneficiaire] || court(o.e.beneficiaire);
      const s = nu(o.label);
      if (s.length <= place()) return s;
      if (o.e && o.e.beneficiaire) return court(o.e.beneficiaire);
      return nu(o.cat) && nu(o.cat).length <= place() ? nu(o.cat) : court(s);
    },
    euro = (v) => (NEO.pref.discret ? '•••' : B().eur0(v));
  // ce qui mérite un nom à cette échelle : les échéances d'abord, puis les plus gros achats
  function aNommer(a, z) {
    const T = S.T,
      b = B(),
      w = S.V.w,
      grand = S.L > 900,
      L = [];
    fanions = NEO.jalons ? NEO.jalons.mer().filter((r) => r.i >= a - 2 && r.i <= z + 2) : [];
    fanions.forEach((r) =>
      L.push({
        id: 'f' + r.id,
        i: r.i,
        t1: court(r.nom),
        t2: '',
        bord: 'rgba(183,240,107,.8)',
        fanion: 1,
        rang: 3e6,
        act: () => NEO.jalons.ouvrir(r.id)
      })
    );
    let nd = 0;
    const D = [];
    for (let i = Math.max(a, T.auj + 1); i <= z; i++)
      (T.obl[i] || []).forEach((o, k) => {
        const paye = o.type === 'paye',
          m = Math.abs(o.montant);
        if (w > 75 && !(w < 500 && m >= 250 && !paye)) return;
        if (m < 10 && !paye) return;
        D.push({
          id: 'd' + o.date + (o.nu || o.label) + k,
          i,
          t1: (paye ? '+' : '−') + euro(m),
          t2: paye ? 'paye' : courtDue(o),
          bord: paye ? 'rgba(255,211,106,.75)' : 'rgba(255,122,102,.75)',
          rang: paye ? 1e6 : m,
          act: () => NEO.ficheEcheance && NEO.ficheEcheance(o, i)
        });
      });
    if (w > 75)
      reperes().forEach((r) => {
        if (w > 700 && r.i === T.paye) return; // à l'échelle d'une vie, la prochaine paye se confond avec aujourd'hui
        if (r.i >= a && r.i <= z && r.i > T.auj)
          D.push({id: 'r' + r.i + r.nom, i: r.i, t1: r.nom, t2: '', bord: 'rgba(255,199,102,.8)', rang: 2e6, act: () => aller(r.i)});
      });
    D.sort((x, y) => y.rang - x.rang || x.i - y.i);
    D.forEach((x) => {
      if (nd++ < (grand ? 12 : 5)) L.push(x);
    });
    const E = [],
      mini = w > 700 ? 250 : w > 75 ? 90 : Math.max(20, S.niv * 0.035),
      nb = w > 700 ? (grand ? 3 : 0) : grand ? 6 : fanions.length ? 1 : 3; // plus on voit loin, moins on nomme d'achats
    for (let i = a; i <= Math.min(z, T.auj); i++)
      (T.ops[i] || []).forEach((o, k) => {
        if (sortie(o) && -o.montant >= mini) E.push({o, i, k, m: -o.montant});
      });
    E.sort((x, y) => y.m - x.m);
    E.slice(0, nb).forEach((x) =>
      L.push({
        id: 'o' + x.o.date + x.o.libelle + x.o.montant + x.k,
        i: x.i,
        t1: '−' + euro(x.m),
        t2: court(nomOp(x.o)),
        bord: (TEINTE[x.o.grp] || TEINTE.Autres) + 'cc',
        rang: 0,
        act: () => ficheOp(x.o)
      })
    );
    return {L, b};
  }
  let motsL = []; // les étiquettes posées
  function enseignes() {
    const V = S.V,
      T = S.T,
      q = jeu,
      s = scene;
    if (!q || S.g < 1) return;
    const Z = zones(),
      ppj = S.L / V.w,
      cle = [
        T.cle,
        V.j0.toFixed(2),
        V.w.toFixed(2),
        S.k.toFixed(4),
        S.sol,
        S.jour,
        S.tx,
        NEO.pref.discret,
        NEO.neuves ? NEO.neuves.size : 0,
        S.bord,
        S.cleF
      ].join();
    if (cle === S.cleM) return;
    S.cleM = cle;
    S.cM = S.c;
    const meme = S.pM && Math.abs(S.pM / ppj - 1) < 1e-6 && Math.abs(S.oM - S.c) * ppj < 6e4;
    if (!meme) {
      vider(s.mots);
      motsL = [];
      S.oM = Math.round(S.c);
      S.pM = ppj;
    }
    const X = (i) => (i - V.j0) * ppj,
      X0 = X(S.oM),
      a = Math.max(0, Math.floor(V.j0) - 1),
      z = Math.min(T.N - 1, Math.ceil(V.j0 + V.w) + 1),
      centre = (t) => X(t.a) + (t.z - t.a + 1) * ppj * 0.44,
      toit = (t) => S.sol - (Math.max(0, t.v) + (t.pile * S.k > 3 ? t.pile : 0)) * S.k,
      {L} = aNommer(a, z),
      h = 25,
      N = [];
    // la flèche d'or garde sa place
    {
      const t = elueDe(q),
        x = centre(t);
      Z.push([x - 9, S.sol - Math.max(0, t.v) * S.k - 24, 18, 26]);
    }
    [...s.chif.children].forEach((e) => {
      const m = e._t0 || (e._t0 = e.style.transform.match(/([\d.]+)px, *([\d.]+)px/));
      if (m) Z.push([+m[1], +m[2] - 25, 16 + 8 * e.textContent.length, 20]); // la vraie taille de l'étiquette (neo.css)
    });
    const tour = (i) => colonne(q.p, colDe(q.p, i));
    L.forEach((u) => {
      const t = tour(u.i),
        x = centre(t);
      if (x < 4 || x > S.L - 4) return;
      u.x = x;
      u.y = toit(t) - (u.fanion ? 30 : 0);
      if (u.fanion) Z.push([x - 5, u.y, 28, 32]);
      N.push(u);
    });
    const plus = S.L < 700 ? (S.tx || 0) + 4 : 58; // sur un écran large, le ciel est libre à côté du texte
    const pose = N.filter((u) => {
      const w1 = large(u.t1, 700),
        l = Math.ceil(w1 + (u.t2 ? large(u.t2, 500) + 6 : 0) + 19);
      let y0 = u.y - 9 - h;
      for (let k = 0; k < 11 && y0 > plus; k++) {
        // à chaque étage : au-dessus de sa tour, sinon à sa droite, sinon à sa gauche
        for (const g of [l / 2, 14, l - 14]) {
          const x0 = bor(u.x - g, S.bord, S.L - l - 6);
          if (u.x < x0 - 30 || u.x > x0 + l + 30) continue; // trop loin de son point : elle ne dirait plus de qui elle parle
          if (Z.some((r) => x0 < r[0] + r[2] + 4 && x0 + l + 4 > r[0] && y0 < r[1] + r[3] + 3 && y0 + h + 3 > r[1])) continue;
          Z.push([x0, y0, l, h]);
          Object.assign(u, {x0, y0, l, h});
          return true;
        }
        y0 -= h + 4;
      }
      return !!u.fanion;
    });
    S.occ = Z;
    // les étiquettes déjà là glissent à leur nouvelle place, les autres paraissent
    const av = new Map(motsL.map((u) => [u.id, u]));
    let tiges = '';
    pose.forEach((u) => {
      const o = av.get(u.id);
      if (u.l) {
        u.el = o && o.el;
        if (!u.el) {
          u.el = document.createElement('span');
          u.el.className = 'vi-mot';
          s.mots.appendChild(u.el);
        }
        const t = '<b>' + B().esc(u.t1) + '</b>' + (u.t2 ? ' ' + B().esc(u.t2) : '');
        if (u.el._h !== t) u.el.innerHTML = u.el._h = t;
        u.el.style.width = u.l + 'px';
        u.el.style.borderColor = u.bord;
        poser(u.el, 'translate3d(' + (u.x0 - X0).toFixed(1) + 'px,' + u.y0.toFixed(1) + 'px,0)');
        const xt = bor(u.x, u.x0 + 12, u.x0 + u.l - 12); // une étiquette retenue par le bord : la tige rejoint sa tour en biais
        if (u.y - u.y0 - h > 2)
          tiges += 'M' + (xt - X0).toFixed(1) + ' ' + (u.y0 + h).toFixed(1) + 'L' + (u.x - X0).toFixed(1) + ' ' + (u.y - 1).toFixed(1);
      } else u.el = null;
      if (u.fanion) {
        u.fel = o && o.fel;
        if (!u.fel) {
          u.fel = document.createElement('span');
          u.fel.className = 'vi-fan';
          u.fel.innerHTML =
            '<svg viewBox="0 0 26 32" width="26" height="32" aria-hidden="true"><path d="M2 32V1" stroke="#fff" stroke-width="2"/><path d="M3 2h20l-4.500 6.500L23 15H3z" fill="#b7f06b"/></svg>';
          s.mots.appendChild(u.fel);
        }
        poser(u.fel, 'translate3d(' + (u.x - 2 - X0).toFixed(1) + 'px,' + u.y.toFixed(1) + 'px,0)');
      }
      av.delete(u.id);
    });
    av.forEach((u) => [u.el, u.fel].forEach((e) => e && e.remove()));
    // les achats arrivés depuis ta dernière visite : un anneau qui bat
    const nv = [];
    if (NEO.neuves && NEO.neuves.size && q.g === 'jour')
      for (let i = a; i <= Math.min(z, T.auj); i++) {
        const t = colonne(q.p, i);
        let y = S.sol - Math.max(0, t.v) * S.k;
        t.parti.forEach((p) => {
          const hp = p.m * S.k;
          if (NEO.neuves.has(p.o)) nv.push([centre(t) - X0, y - hp / 2, p.c]);
          y -= hp;
        });
      }
    let tg = s.mots.querySelector('svg.vi-tiges');
    if (!tg) {
      s.mots.insertAdjacentHTML('afterbegin', '<svg class="vi-tiges" width="1" height="1" aria-hidden="true"><path/></svg>');
      tg = s.mots.firstChild;
    }
    tg.firstChild.setAttribute('d', tiges || 'M0 0');
    s.mots.querySelectorAll('.vi-neuf').forEach((e) => e.remove());
    nv.slice(0, 12).forEach((n) =>
      s.mots.insertAdjacentHTML(
        'beforeend',
        '<i class="vi-neuf" style="left:' + n[0].toFixed(1) + 'px;top:' + n[1].toFixed(1) + 'px;--c:' + n[2] + '"></i>'
      )
    );
    motsL = pose;
    allumer(q, a, z, X0);
    placer(V);
  }
  // quelques fenêtres qui s'allument et s'éteignent : la ville vit, sans une seule image redessinée
  function allumer(q, a, z, X0) {
    scene.mots.querySelectorAll('.vi-lum').forEach((e) => e.remove());
    if (NEO.reduit || P.feux < 0.12 || q.g !== 'jour') return;
    const r = VILLE.hasard(Math.round(S.c) + 5),
      F0 = VILLE.etage(S.k) * S.k,
      l = (S.L / S.V.w) * 0.8,
      n = l < 13 ? 3 : l < 26 ? Math.round(l / 3.9) : Math.round(l / 5.4),
      pasF = (l - 1.6) / n;
    let h = '';
    for (let k = 0; k < (S.L > 900 ? 26 : 13); k++) {
      const i = Math.round(mixe(a + 1, Math.min(z, S.T.auj) - 1, r())),
        t = colonne(q.p, bor(i, 0, q.p.n - 1)),
        et = Math.floor((t.v * S.k) / F0);
      if (t.genre !== 'su' || et < 4 || i === S.jour) continue;
      const e = 1 + Math.floor(r() * (et - 1)),
        x = (i - S.V.j0) * (S.L / S.V.w) + (l / 0.8) * 0.04 + 0.8 + (Math.floor(r() * n) + 0.19) * pasF - X0,
        y = S.sol - (e + 0.74) * F0;
      h +=
        '<i class="vi-lum" style="left:' +
        x.toFixed(1) +
        'px;top:' +
        y.toFixed(1) +
        'px;width:' +
        (pasF * 0.62).toFixed(1) +
        'px;height:' +
        (F0 * 0.48).toFixed(1) +
        'px;animation-duration:' +
        (6 + r() * 11).toFixed(1) +
        's;animation-delay:-' +
        (r() * 14).toFixed(1) +
        's"></i>';
    }
    scene.mots.insertAdjacentHTML('beforeend', h);
  }

  /* ---------- tes abonnements : des camionnettes de livraison dans la rue ---------- */
  function garer(T) {
    const pp = {'payé': '#9fe8ff', 'attendu': '#ffd36a', 'pas vu': '#ff9d87'};
    camions = T.M.fixes
      .slice()
      .sort((x, y) => y.montant - x.montant)
      .slice(0, 9)
      .map((r, k) => ({
        r,
        col: pp[r.statut] || '#9fe8ff',
        l: Math.round(bor(15 + Math.sqrt(r.montant) * 1.45, 17, 34) * (S.L > 900 ? 1.3 : 1)),
        k
      }));
    const cle = camions.map((c) => c.r.nom + c.r.montant + c.r.statut).join() + S.L;
    if (scene.cams._cle === cle) return;
    scene.cams._cle = cle;
    scene.cams.innerHTML = camions
      .map((c) => {
        const droite = c.k % 2 === 0,
          duree = 34 + ((c.k * 37) % 23) + (S.L > 900 ? 34 : 0);
        return (
          '<i class="vi-cam' +
          (droite ? '' : ' vi-ret') +
          '" style="--l:' +
          c.l +
          'px;--t:' +
          duree +
          's;--dl:-' +
          ((c.k * 173) % duree) +
          's"><svg viewBox="0 0 30 17" width="' +
          c.l +
          '" height="' +
          Math.round((c.l * 17) / 30) +
          '" aria-hidden="true"><path d="M1 3.200A2.200 2.200 0 013.200 1H18v12H1z" fill="' +
          c.col +
          '"/><path d="M18.700 4h5.100c.9 0 1.700.5 2.100 1.200l2.300 4c.3.4.4.9.4 1.400V13h-9.900z" fill="#fff"/><path d="M20.200 5.500h3.400l2 3.700h-5.400z" fill="#26305a"/><path d="M1 9.500h17v1.300H1z" fill="#fff" opacity=".55"/><circle cx="6.500" cy="13.600" r="2.700" fill="#0b0a1c"/><circle cx="23" cy="13.600" r="2.700" fill="#0b0a1c"/><circle cx="6.500" cy="13.600" r="1" fill="#8f8aa8"/><circle cx="23" cy="13.600" r="1" fill="#8f8aa8"/></svg></i>'
        );
      })
      .join('');
    [...scene.cams.children].forEach((e, k) => (camions[k].el = e));
  }

  /* ---------- ce qui se touche ---------- */
  function cibles() {
    const C = [];
    if (!S.T) return C;
    // le grand chiffre et sa ligne se touchent dès la première image, sans attendre que les étiquettes soient posées :
    // sinon un appui trop rapide changeait de jour au lieu d'ouvrir la preuve
    if (NEO.preuve) {
      if (!S.zt) {
        zones();
        S.zt = null;
      }
      S.zp.forEach((z) => C.push({x: z[0], y: z[1], rx: z[2], ry: z[3], n: 4, act: () => NEO.preuve(z[4])}));
    }
    if (!S.V || !jeu) return C;
    const V = S.V,
      T = S.T,
      ppj = S.L / V.w,
      X = (i) => (i - V.j0) * ppj;
    if (S.oM != null) {
      const X0 = X(S.oM);
      motsL.forEach((u) => {
        if (u.l)
          C.push({x: X0 + (u.el ? parseFloat(u.el._t.slice(12)) : 0) + u.l / 2, y: u.y0 + u.h / 2, rx: u.l / 2, ry: 20, n: 3, act: u.act});
        if (u.fanion && u.fel) C.push({x: X0 + parseFloat(u.fel._t.slice(12)) + 10, y: u.y + 14, r: 24, n: 3, act: u.act});
      });
    }
    if (jeu.g === 'jour')
      for (let i = Math.max(0, Math.floor(V.j0)); i <= Math.min(T.N - 1, Math.ceil(V.j0 + V.w)); i++) {
        const t = colonne(jeu.p, i),
          x = X(i) + ppj * 0.44;
        let y = S.sol - Math.max(0, t.v) * S.k;
        (t.genre === 'futur' ? t.du : t.parti).forEach((p) => {
          const h = p.m * S.k;
          if (h >= 9)
            C.push({
              x,
              y: y - h / 2,
              rx: Math.max(ppj * 0.4, 7),
              ry: h / 2 + 3,
              n: 2,
              act: () => (t.genre === 'futur' ? ficheDue(p.o, i) : ficheOp(p.o))
            });
          y -= h;
        });
      }
    const r = $('n-heros').getBoundingClientRect();
    camions.forEach((c) => {
      if (!c.el) return;
      const q = c.el.getBoundingClientRect();
      if (q.width && q.right > 0 && q.left < S.L)
        C.push({x: q.left - r.left + q.width / 2, y: q.top - r.top + q.height / 2, r: 21, n: 2, act: () => ficheAbo(c.r)});
    });
    const t = elueDe(jeu),
      h = Math.max(0, t.v) * S.k;
    C.push({
      x: X(t.a) + (t.z - t.a + 1) * ppj * 0.44,
      y: S.sol - h / 2,
      rx: Math.max(12, (t.z - t.a + 1) * ppj * 0.45),
      ry: h / 2 + 14,
      n: 1,
      act: () => ficheJour(Math.round(S.c))
    });
    return C;
  }
  Object.defineProperty(S, 'cibles', {get: cibles});

  /* ---------- gestes ---------- */
  // l'heure du geste lui-même : sur un téléphone chargé, la page peut le traiter une seconde plus tard, et un simple toucher serait pris pour un appui long
  const heureDe = (e) => NEO.heureDe(e);
  function gestes(el) {
    const P = new Map();
    let x0 = 0,
      c0 = 0,
      t0 = 0,
      bouge = false,
      dx = 0,
      tx = 0,
      pince = null,
      vx = 0;
    const fixe = () => S.w >= S.T.N * 0.8,
      auJ = (x) => S.V.j0 + (x / S.L) * S.V.w;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button,a,input') || !S.T || e.button > 0) return;
      P.set(e.pointerId, {x: e.clientX, y: e.clientY});
      try {
        el.setPointerCapture(e.pointerId);
      } catch (x) {}
      S.ct = null;
      S.v = 0;
      if (P.size === 1) {
        x0 = tx = e.clientX;
        c0 = S.c;
        t0 = heureDe(e);
        bouge = false;
        vx = 0;
        S.prise = true;
      }
      if (P.size === 2) {
        const [a, b] = [...P.values()];
        pince = {d: Math.hypot(a.x - b.x, a.y - b.y), w: S.w, m: (a.x + b.x) / 2, j: auJ((a.x + b.x) / 2)};
        bouge = true;
        S.wt = null;
      }
      reveiller();
    });
    el.addEventListener('pointermove', (e) => {
      if (!P.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && S.T && !raf)
          el.style.cursor = viser(e.clientX, e.clientY - el.getBoundingClientRect().top) ? 'pointer' : 'grab';
        return;
      }
      P.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if (pince && P.size >= 2) {
        const [a, b] = [...P.values()],
          d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
        echelleA(bor((pince.w * pince.d) / d, 6, S.T.N + 60), (a.x + b.x) / 2, pince.j);
        reveiller();
        return;
      }
      dx = e.clientX - x0;
      if (!bouge && Math.abs(dx) > 6) {
        bouge = true;
        if (NEO.surVoyage) NEO.surVoyage();
        x0 = e.clientX;
        c0 = S.c;
        dx = 0;
        el.style.cursor = 'grabbing';
        astuceVue();
      }
      if (!bouge) return;
      const t = heureDe(e),
        dtm = Math.max(1, t - (el._t || t - 16));
      vx = mixe(vx, ((e.clientX - tx) / dtm) * 1000, 0.45);
      tx = e.clientX;
      el._t = t;
      S.c = fixe() ? bor(auJ(e.clientX), 0, S.T.N - 1) : bor(c0 - (dx / S.L) * S.w, 0, S.T.N - 1);
      reveiller();
    });
    const fin = (e) => {
      if (!P.has(e.pointerId)) return;
      P.delete(e.pointerId);
      if (pince && P.size < 2) {
        pince = null;
        const r = [...P.values()][0];
        if (r) {
          x0 = tx = r.x;
          c0 = S.c;
          return;
        }
      }
      if (P.size) return;
      S.prise = false;
      el.style.cursor = '';
      if (!bouge && e.type === 'pointerup' && heureDe(e) - t0 < 500) toucher(e.clientX, e.clientY - el.getBoundingClientRect().top);
      else if (bouge && !fixe() && heureDe(e) - (el._t || 0) < 80) {
        S.v = (-vx / S.L) * S.w;
        if (NEO.reduit || Math.abs(S.v) < S.w * 0.04) {
          S.v = 0;
          S.ct = Math.round(S.c);
        }
      } else S.ct = Math.round(S.c);
      reveiller();
    };
    ['pointerup', 'pointercancel'].forEach((t) => el.addEventListener(t, fin));
    el.addEventListener(
      'touchend',
      (e) => {
        if (S.agi && heureDe(e) - S.agi < 700 && e.cancelable) e.preventDefault(); // sinon le clic qui suit refermerait la fiche à peine ouverte
        S.agi = 0;
      },
      {passive: false}
    );
    el.addEventListener(
      'wheel',
      (e) => {
        if (!S.T) return;
        if (e.ctrlKey) {
          e.preventDefault();
          const j = auJ(e.clientX);
          S.wt = null;
          echelleA(bor(S.w * Math.exp(e.deltaY * 0.008), 6, S.T.N + 60), e.clientX, j);
          reveiller();
        } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
          e.preventDefault();
          S.ct = null;
          S.c = bor(S.c + ((e.deltaX || e.deltaY) / S.L) * S.w * 1.1, 0, S.T.N - 1);
          clearTimeout(el._w);
          el._w = setTimeout(() => {
            S.ct = Math.round(S.c);
            reveiller();
          }, 160);
          reveiller();
        }
      },
      {passive: false}
    );
  }
  function echelleA(w, x, j) {
    S.w = w;
    S.c = bor(j + (S.bx - x / S.L) * w, 0, S.T.N - 1);
    marquerZoom();
  }
  function viser(x, y) {
    let m = null;
    S.cibles.forEach((c) => {
      const dx = x - c.x,
        dy = y - c.y,
        ok = c.rx ? Math.abs(dx) <= c.rx + 4 && Math.abs(dy) <= c.ry : dx * dx + dy * dy <= c.r * c.r;
      if (ok && (!m || c.n > m.n || (c.n === m.n && dx * dx + dy * dy < m.d))) m = {n: c.n, d: dx * dx + dy * dy, act: c.act};
    });
    return m;
  }
  function toucher(x, y) {
    const c = viser(x, y);
    if (c) {
      S.agi = performance.now();
      c.act();
      return;
    }
    // ailleurs : la tour sous le doigt devient la tienne
    const j = S.V.j0 + (x / S.L) * S.V.w;
    aller(bor(S.L / S.V.w >= FINE ? Math.floor(j + 0.06) : Math.round(j), 0, S.T.N - 1));
  }
  function aller(i, w) {
    S.v = 0;
    S.ct = bor(Math.round(i), 0, S.T.N - 1);
    if (w) S.wt = w;
    if (NEO.reduit) {
      S.c = S.ct;
      S.ct = null;
      if (w) {
        S.w = w;
        S.wt = null;
      }
    }
    marquerZoom();
    reveiller();
  }
  function zoomer(z) {
    const Z = ZOOMS();
    S.wt = z === 'vie' ? S.T.N + 60 : Z[z];
    if (NEO.reduit) {
      S.w = S.wt;
      S.wt = null;
    }
    marquerZoom(z);
    reveiller();
  }
  function marquerZoom(z) {
    const w = S.wt || S.w,
      Z = ZOOMS();
    if (!z) z = w > 1500 ? 'vie' : w > Z.mois * 2.5 ? 'an' : w > Z.sem * 1.7 ? 'mois' : 'sem';
    document.querySelectorAll('#n-zooms [data-z]').forEach((b) => {
      const on = b.dataset.z === z;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function touche(e) {
    const T = S.T;
    if (!T) return;
    const p = {ArrowLeft: -1, ArrowRight: 1, PageUp: 30, PageDown: -30}[e.key],
      c = S.ct != null ? S.ct : Math.round(S.c);
    if (p) {
      e.preventDefault();
      aller(c + p * (e.shiftKey ? 7 : 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      aller(T.auj);
    } else if (e.key === 'End') {
      e.preventDefault();
      aller(T.N - 1);
    } else if (e.key === 'Enter' && e.target.id === 'n-heros') {
      e.preventDefault();
      NEO.preuve('ici');
    } else if (e.key === '+' || e.key === '=') {
      S.wt = Math.max(6, (S.wt || S.w) / 1.6);
      marquerZoom();
      reveiller();
    } else if (e.key === '-') {
      S.wt = Math.min(T.N + 60, (S.wt || S.w) * 1.6);
      marquerZoom();
      reveiller();
    }
  }

  /* ---------- les mots et les chiffres du jour choisi ---------- */
  const aVille = (v) => (/^Les /.test(v) ? 'aux ' + v.slice(4) : /^Le /.test(v) ? 'au ' + v.slice(3) : 'à ' + v);
  const nomOp = (o) => (NEO.joli ? NEO.joli(o) : o.libelle),
    CHEV = NEO.svg('<path d="M7 10l5 5 5-5"/>', 17);
  // les mêmes mots pour l'accueil et pour le mode phare : l'étiquette, le grand chiffre, et ce qu'il veut dire
  function mots(i) {
    const T = S.T,
      b = B(),
      M = T.M,
      F = M.fdm,
      auj = i === T.auj,
      E = T.etat(i),
      d = E.date,
      p = NEO.prix;
    let etiq, v, fmt, sous, s2;
    if (auj) {
      if (M.vieux && M.payPerdue) {
        // muette depuis plus d'une paye : seul le solde de ce jour-là veut encore dire quelque chose
        etiq = 'Le ' + b.fj(M.vuLe) + ', tu avais';
        v = M.solde;
        sous = "ta banque n'a rien envoyé depuis";
      } else if (M.vieux) {
        // ta banque se tait : le dernier chiffre sûr, avec sa date, jamais montré comme celui du jour
        etiq = 'Le ' + b.fj(M.vuLe) + (F.reste >= 0 ? ', il te restait' : ', il allait te manquer');
        v = Math.abs(F.reste);
        sous = "ta banque n'a rien envoyé depuis";
      } else if (F.reste >= 0) {
        etiq = 'Tu peux dépenser';
        v = F.parJour;
        sous = b.parJourDit(M) + M.payJusqua;
      } else {
        const q = b.manque(M);
        etiq = q ? q.etiq : 'Il va te manquer';
        v = -F.reste;
        sous = q ? q.sous : M.payDici;
      }
      // en une ligne sur un téléphone ; des promesses plus grosses que le solde n'en font pas partie
      const dont = F.tot > M.solde ? '' : 'dont ',
        A = M.audit,
        // jamais « en banque » : tant qu'un paiement par carte n'est pas débité, ta banque dit un autre chiffre. Sur un grand écran, je le montre à côté
        tuAs = (M.solde < 0 ? 'Tu es à ' : 'Tu as ') + p(M.solde),
        appli = S.L >= 1200 && A && A.explique && Math.abs(A.banque - M.solde) > 0.004 ? ' (' + b.banqueDit(M, p) + ')' : '';
      s2 = M.vieux
        ? M.payPerdue
          ? 'Donne ton solde : tout repart juste'
          : p(M.solde) + ' ce jour-là, ' + (F.tot ? dont + p(F.tot) + ' promis' : 'rien de promis')
        : S.L < 420 || S.couche
          ? (S.L < 350 ? p(M.solde) : tuAs) + ', ' + (F.tot ? dont + p(F.tot) + ' promis' : 'rien de promis')
          : tuAs + appli + ', ' + (F.tot ? dont + p(F.tot) + ' déjà promis' : "rien à payer d'ici là");
    } else if (E.muet) {
      // un jour que ta banque n'a jamais montré : le dernier solde, avec sa date, et rien d'inventé
      etiq = b.fjj(d) + ' ' + d.slice(0, 4);
      v = E.solde;
      sous = 'ton solde du ' + b.fj(M.vuLe) + ', le dernier connu';
      s2 = "Ta banque n'a rien montré de ce jour-là";
    } else if (!E.futur) {
      etiq = b.fjj(d) + ' ' + d.slice(0, 4);
      v = E.solde;
      sous = (v < 0 ? 'sous zéro ce soir-là' : 'ce que tu avais ce soir-là') + (E.ville ? ', ' + b.esc(aVille(E.ville)) : '');
      s2 = (E.jour ? p(E.jour) + ' sortis ce jour-là · ' : "Rien n'est sorti ce jour-là · ") + p(E.depMois) + ' depuis le 1er';
    } else {
      etiq = b.fjj(d) + ' ' + d.slice(0, 4);
      v = T.A[i];
      const pr = i < T.paye;
      if (i > T.paye + 370) fmt = b.eur0;
      sous = pr ? b.esc(F.scen[0].nom) : 'si tu tiens tes enveloppes';
      s2 = M.aveugle
        ? 'Calculé depuis ton solde du ' + b.fj(M.vuLe)
        : p(T.Bas[i], {rond: i > T.paye + 370}) +
          ' ' +
          (pr ? b.esc(F.scen[1].nom) : 'si tu gardes ton rythme actuel') +
          (E.age ? ' · tu auras ' + E.age + ' ans' : '');
    }
    return {
      etiq: etiq.charAt(0).toUpperCase() + etiq.slice(1),
      v,
      fmt: fmt || b.eur,
      sous,
      s2,
      d,
      auj,
      neg: v < 0 || (auj && F.reste < 0 && !(M.vieux && M.payPerdue))
    };
  }
  function textes(i) {
    const T = S.T,
      b = B(),
      M = T.M,
      {etiq, v, fmt, sous, s2, d, auj, neg} = mots(i);
    $('n-etiq').textContent = etiq;
    const g = $('n-grand');
    if (S.prise || S.ct != null || Math.abs(S.v) > 0.01) {
      g._n = (g._n || 0) + 1;
      g._v = v;
      g.textContent = fmt(v);
    } else NEO.compter(g, v, fmt);
    g.classList.toggle('n-neg', neg);
    $('n-sous').innerHTML = sous;
    $('n-sous2').innerHTML = '<span>' + s2 + '</span>' + CHEV;
    S.zt = null;
    $('n-date').querySelector('span').textContent = auj
      ? "Aujourd'hui"
      : b.JOURS[b.wd(d)] + ' ' + b.fjs(d) + (d.slice(0, 4) !== M.today.slice(0, 4) ? ' ' + d.slice(0, 4) : '');
    $('n-date')._l = $('n-date').offsetWidth / 2;
    $('n-ici').hidden = auj;
    const vg = $('n-vigie');
    if (vg) vg.hidden = !auj || !vg.firstChild;
    if (NEO.prixVite) NEO.prixVite.jour(auj);
    // ce qu'une synthèse vocale entend à chaque jour
    $('n-dit').textContent =
      b.fjj(d) + ' ' + d.slice(0, 4) + ' : ' + (NEO.pref.discret ? 'montant caché' : b.eur(v)) + ' ' + sous.replace(/<[^>]+>/g, '');
    clearTimeout(S.att);
    S.att = setTimeout(() => {
      const s = $('b-jour');
      if (s && s._o) s._o.maj(s, i);
      cielDuJour(i);
    }, 140);
  }
  function ficheJour(i) {
    NEO.feuille({
      titre: titreJour(i),
      html:
        '<div class="n-jour">' + (NEO.jourHTML ? NEO.jourHTML(i) : '') + '</div>' + (NEO.jalons ? NEO.jalons.boutonJour(S.T.date(i)) : '')
    });
  }
  const titreJour = (i) => {
    const b = B(),
      d = S.T.date(i),
      t = b.fjj(d) + ' ' + d.slice(0, 4);
    return i === S.T.auj ? "Aujourd'hui, " + b.fjj(d) : t.charAt(0).toUpperCase() + t.slice(1);
  };
  const ficheOp = (o) => NEO.ficheOperation && NEO.ficheOperation(o),
    ficheDue = (o, i) => NEO.ficheEcheance && NEO.ficheEcheance(o, i),
    ficheAbo = (r) => NEO.ficheAbonnement && NEO.ficheAbonnement(r);
  function choisirDate() {
    const T = S.T,
      b = B(),
      i = Math.round(S.c);
    const L = reperes()
      .concat(NEO.jalons ? NEO.jalons.mer() : [], [{i: Math.max(0, T.auj - 365), nom: 'Il y a un an jour pour jour'}])
      .sort((x, y) => x.i - y.i);
    NEO.feuille({
      titre: 'Où veux-tu aller ?',
      html:
        '<label class="n-champ"><span>Une date précise</span><input type="date" id="n-saut" min="' +
        T.date(0) +
        '" max="' +
        T.date(T.N - 1) +
        '" value="' +
        T.date(i) +
        '"></label><div class="n-liste">' +
        L.map((r) =>
          NEO.ligne(b.esc(r.nom), NEO.prix(T.A[r.i], {rond: r.i > T.paye + 370}), {
            sous: b.fjj(T.date(r.i)) + ' ' + T.date(r.i).slice(0, 4),
            puce: r.id ? '#b7f06b' : null,
            act: 'jour',
            data: ' data-j="' + T.date(r.i) + '"'
          })
        ).join('') +
        '</div>',
      apres: (c) => {
        c.querySelector('#n-saut').onchange = (e) => {
          const v = e.target.value;
          if (/^\d{4}-\d{2}-\d{2}$/.test(v)) NEO.fermer(() => aller(T.idx(v)));
        };
      }
    });
  }

  // première visite : c'est la poignée elle-même qui montre le geste, sans rien couvrir ; puis plus jamais une fois compris
  let tAst = 0;
  function inviter(v) {
    const d = $('n-date');
    if (d.classList.contains('invite') === v) return;
    d.classList.toggle('invite', v);
    d.querySelector('span').innerHTML = v ? '<i></i>Glisse pour voyager' : "Aujourd'hui";
    d._l = d.offsetWidth / 2;
    S.zt = null;
    reveiller();
  }
  function astuce() {
    const v = NEO.ls('neo-astuce') || 0;
    if (v >= 4) return;
    NEO.ls('neo-astuce', v + 1);
    tAst = setTimeout(() => {
      if (S.prise || scrollY > 40 || Math.round(S.c) !== S.T.auj) return;
      inviter(true);
      tAst = setTimeout(() => inviter(false), 9000);
    }, 2600);
  }
  const taire = () => {
    clearTimeout(tAst);
    inviter(false);
    const v = NEO.ls('neo-astuce') || 0;
    if (v < 9) NEO.ls('neo-astuce', Math.max(0, v - 1));
  };
  function astuceVue() {
    NEO.ls('neo-astuce', 9);
    clearTimeout(tAst);
    inviter(false);
  }
  function legende() {
    const d = (s) => '<svg viewBox="0 0 52 44" aria-hidden="true">' + s + '</svg>',
      tour = (x, y, c) =>
        '<path d="M' +
        x +
        ' ' +
        y +
        'h11V44H' +
        x +
        'z" fill="' +
        c +
        '"/><path d="M' +
        (x + 11) +
        ' ' +
        y +
        'l3-2.500V44h-3z" fill="' +
        c +
        '" opacity=".55"/>',
      f = (x, y) => '<path d="M' + x + ' ' + y + 'h2v2.500h-2zM' + (x + 3.5) + ' ' + y + 'h2v2.500h-2z" fill="#ffd58a"/>',
      E = B().eur0(VILLE.etage(S.k)),
      par = {
        jour:
          'Une tour, un jour. Sa hauteur, ton solde ce soir-là : un étage fait ' +
          E +
          ". La rue, c'est 0 €. Le week-end, la façade est plus claire.",
        semaine:
          'Ici, une tour vaut une semaine : sa hauteur est ton solde du dernier soir, un étage fait ' +
          E +
          ". La rue, c'est 0 €. Un mois sur deux est plus clair.",
        mois:
          'Ici, une tour vaut un mois : sa hauteur est ton solde du dernier soir, un étage fait ' +
          E +
          ". La rue, c'est 0 €. Une année sur deux est plus claire.",
        trimestre:
          'Ici, une tour vaut trois mois : sa hauteur est ton solde du dernier soir, un étage fait ' +
          E +
          ". La rue, c'est 0 €. Une année sur deux est plus claire."
      }[jeu ? jeu.g : 'jour'],
      L = [
        [
          'Les tours',
          par,
          d(
            tour(3, 14, '#4a3a7d') +
              f(5.5, 19) +
              f(5.5, 27) +
              tour(19, 6, '#4a3a7d') +
              f(21.5, 11) +
              f(21.5, 27) +
              f(21.5, 19) +
              tour(35, 22, '#6b4f96') +
              f(37.5, 27)
          )
        ],
        [
          'La tour dorée',
          'Le jour que tu regardes. Touche-la pour tout savoir de ce jour-là.',
          d(
            '<path d="M25 2v9" stroke="#fff6dc" stroke-width="1.600"/><circle cx="25" cy="2.500" r="2" fill="#fff"/>' +
              tour(18, 11, '#ffc766') +
              '<path d="M21 17h5v3h-5zM21 25h5v3h-5zM21 33h5v3h-5z" fill="#8a4a2c"/>'
          )
        ],
        [
          'Les étages de couleur',
          "Ce que tu as payé ce jour-là : des étages partis, encore visibles au-dessus du toit. Plus il y en a, plus tu as payé. Les étages d'or : l'argent reçu.",
          d(
            tour(8, 24, '#4a3a7d') +
              '<path d="M8.500 12h10v11.500h-10z" fill="#46f0d2" fill-opacity=".35" stroke="#46f0d2"/><path d="M8.500 4h10v7.500h-10z" fill="#ff8a72" fill-opacity=".35" stroke="#ff8a72"/>' +
              tour(29, 6, '#4a3a7d') +
              '<path d="M29.500 6.500h10V22h-10z" fill="#ffd678" fill-opacity=".45" stroke="#ffe296"/>'
          )
        ],
        [
          'Les étages en pointillé',
          'Rouges : ce qui va être prélevé. Dorés : ta paye.',
          d(
            tour(20, 24, '#3a3470') +
              '<path d="M20.500 8h10v15.500h-10z" fill="#ff7a66" fill-opacity=".25" stroke="#ff7a66" stroke-dasharray="2.500 2"/>'
          )
        ],
        [
          'Le chantier de demain',
          'En béton : ce qui te reste si tu gardes ton rythme actuel. En verre : ce que tu gagnes en tenant tes enveloppes.',
          d(
            '<path d="M18 24h13v20H18z" fill="#3a3470"/><path d="M18.500 5h12v19h-12z" fill="#9fd4ff" fill-opacity=".16" stroke="#b4e4ff"/><path d="M18.500 14.500h12M18.500 5l12 9.500M30.500 5l-12 9.500M18.500 14.500L30.500 24M30.500 14.500L18.500 24" stroke="#b4e4ff" stroke-width=".8" opacity=".7"/>'
          )
        ],
        [
          'Les camionnettes',
          'Tes abonnements, livrés chaque mois. Bleue : payé ce mois-ci. Dorée : attendu. Rouge : pas vu. Touche-les.',
          d(
            '<g transform="translate(4 12) scale(1.500)"><path d="M1 3.200A2.200 2.200 0 013.200 1H18v12H1z" fill="#9fe8ff"/><path d="M18.700 4h5.100c.9 0 1.700.5 2.100 1.200l2.300 4c.3.4.4.9.4 1.400V13h-9.900z" fill="#fff"/><path d="M20.200 5.500h3.400l2 3.700h-5.400z" fill="#26305a"/><circle cx="6.500" cy="13.600" r="2.700" fill="#8f8aa8"/><circle cx="23" cy="13.600" r="2.700" fill="#8f8aa8"/></g>'
          )
        ],
        [
          'Les drapeaux',
          'Tes repères de vie, plantés sur le toit du jour où quelque chose a changé.',
          d(tour(16, 26, '#4a3a7d') + '<path d="M20 26V6" stroke="#fff" stroke-width="2"/><path d="M21 7h17l-4 5 4 5H21z" fill="#b7f06b"/>')
        ],
        [
          'Le ciel',
          'Le vrai ciel de la Guadeloupe : soleil, lune, étoiles et nuages du moment.',
          d('<circle cx="34" cy="16" r="9" fill="#ffd36a"/><path d="M8 34a7 7 0 010-14 10 10 0 0119 2 6 6 0 011 12z" fill="#fff"/>')
        ]
      ];
    NEO.feuille({
      titre: 'Lire ta ville',
      html:
        '<div class="n-leg">' +
        L.map((x) => '<div>' + x[2] + '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div></div>').join('') +
        '</div><h3>Couleur des étages</h3><ul class="n-pts">' +
        Object.keys(TEINTE)
          .map((k) => '<li><i style="--p:' + TEINTE[k] + '"></i>' + k + '</li>')
          .join('') +
        '</ul><h3>Les gestes</h3><div class="n-liste">' +
        NEO.ligne('Glisser', 'changer de jour') +
        NEO.ligne('Pincer', "changer d'échelle") +
        NEO.ligne('Toucher', 'une tour : y aller ; un étage : son détail') +
        NEO.ligne('Descendre', 'tout le reste, sous la ville') +
        (S.L > 900 ? NEO.ligne('Flèches du clavier', 'un jour ; avec Maj, une semaine') + NEO.ligne('+ et −', "changer d'échelle") : '') +
        '</div><p class="n-note">Les chiffres écrits sont toujours ceux du jour exact, même quand une tour vaut une semaine ou un mois.</p><div class="n-liste">' +
        NEO.ligne('Les mots compliqués', '', {sous: 'Médiane, brut, découvert… expliqués avec tes chiffres', act: 'mots'}) +
        '</div>'
    });
  }

  /* ---------- le vrai ciel ---------- */
  function instant(i) {
    const T = S.T,
      n = Date.now();
    return i == null || !T || i === T.auj ? n : n + (i - T.auj) * 864e5;
  }
  const RD = Math.PI / 180,
    teinteEtoile = (bv) => (bv < 0 ? [196, 212, 255] : bv < 0.5 ? [240, 245, 255] : bv < 1 ? [255, 241, 216] : [255, 208, 164]);
  // le ciel de chez toi un jour donné, pour une scène de n'importe quelle taille : Z = {L, sol, e}
  function cielDe(i, Z) {
    const A = window.ASTRES,
      auj = !S.T || i == null || i === S.T.auj,
      m = auj && S.meteo ? {nuages: S.meteo.nuages, pluie: S.meteo.pluie} : {nuages: 0.34, pluie: 0},
      t = instant(i),
      s = A.soleil(t, GWADA.lat, GWADA.lon),
      l = A.lune(t, GWADA.lat, GWADA.lon),
      yh = Z.sol - 46 * Z.e, // l'horizon, derrière les immeubles
      cote = (az, el) => Math.sin(az * RD) * Math.cos(el * RD),
      haut = (el) => yh * (1 - 0.84 * Math.sin(el * RD)),
      jr = bor((s.el + 6) / 10, 0, 1);
    return {
      m,
      el: s.el,
      pal: [Math.round(s.el / 1.5), Math.round(m.nuages * 8), Math.round(m.pluie * 6)].join(),
      // la hauteur est vraie ; de gauche à droite, le soleil reste dans le tiers droit pour ne jamais passer derrière le chiffre
      soleil: [(0.8 + 0.1 * cote(s.az, s.el)) * Z.L, haut(s.el)],
      lune: {on: l.el > 0.5, xy: [mixe(0.78 + 0.1 * cote(l.az, l.el), 0.15, jr) * Z.L, haut(l.el)], phase: l.phase},
      etoiles: () =>
        A.etoiles(t, GWADA.lat, GWADA.lon)
          .map((e) => ({x: (0.5 + e.az / 156) * Z.L, y: yh * (1 - e.el / 74), m: Math.max(0, e.mag), c: teinteEtoile(e.bv)}))
          .filter((e) => e.x > -4 && e.x < Z.L + 4 && e.y > -4 && e.y < yh)
    };
  }
  function cielDuJour(i) {
    if (!window.ASTRES || !scene) return;
    const c = cielDe(i, {L: S.L, sol: S.sol, e: S.e}),
      Z = VILLE.motsDe($('n-heros'), [$('n-etiq'), $('n-grand'), $('n-sous'), $('n-sous2')], [$('n-dock')]),
      boites = VILLE.boitesDe($('n-heros'), [$('n-vigie'), $('n-px-b')], $('n-tete').querySelectorAll('button')),
      lune = VILLE.degage(c.lune.xy, 13, Z, S.L, boites);
    c.soleil = VILLE.degage(c.soleil, 17, Z, S.L, boites) || c.soleil;
    if (lune) c.lune.xy = lune;
    else c.lune.on = false;
    const m = c.m,
      cle = [c.pal, Math.round(c.el * 3), c.soleil.concat(c.lune.xy).map((x) => Math.round(x / 3)), S.L, S.Hh, S.sol].join();
    if (cle === S.cleC) return;
    S.cleC = cle;
    if (c.pal !== S.pal || !P) {
      S.pal = c.pal;
      S.P = P = VILLE.couleurs(c.el, m);
      Object.assign(sales, {rue: 1, loin: 1, mi: 1, nues: 1});
      scene.el.classList.toggle('vi-pleut', m.pluie > 0.03);
      scene.el.style.setProperty('--pl', bor(0.25 + m.pluie, 0, 0.9).toFixed(2));
      document.documentElement.style.setProperty('--nuit', P.nuit.toFixed(2));
      $('n-date').style.setProperty('--sol', VILLE.css(VILLE.melange(P.sol[0], NUIT, 0.4))); // la couleur derrière les dates, à cette heure
    }
    S.astres = {soleil: c.soleil, lune: c.lune, nuages: m.nuages, etoiles: P.nuit > 0.02 ? c.etoiles() : []};
    sales.ciel = 1;
    reveiller();
  }
  async function meteo() {
    const c = NEO.ls('neo-meteo');
    if (c && Date.now() - c.at < 30 * 6e4) {
      S.meteo = c;
      ecrireMeteo();
      return;
    }
    if (c && Date.now() - c.at < 6 * 36e5) {
      S.meteo = c;
      ecrireMeteo();
    }
    try {
      const r = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=16.25&longitude=-61.55&current=temperature_2m,cloud_cover,precipitation,wind_speed_10m,weather_code&daily=sunrise,sunset&timezone=America%2FGuadeloupe&forecast_days=1',
        {referrerPolicy: 'no-referrer'}
      );
      if (!r.ok) return;
      const d = await r.json(),
        a = d.current;
      if (!a || typeof a.temperature_2m !== 'number') return;
      S.meteo = {
        at: Date.now(),
        t: a.temperature_2m,
        nuages: bor((a.cloud_cover || 0) / 100, 0, 1),
        pluie: bor((a.precipitation || 0) / 3, 0, 1),
        vent: bor((a.wind_speed_10m || 0) / 45, 0, 1),
        kmh: Math.round(a.wind_speed_10m || 0),
        code: a.weather_code,
        mm: a.precipitation || 0
      };
      NEO.ls('neo-meteo', S.meteo);
      ecrireMeteo();
      if (NEO.monde) NEO.monde.relire();
      if (S.T) cielDuJour(Math.round(S.c));
    } catch (e) {}
  }
  const CODES = [
      [0, 'grand soleil', 'nuit claire'],
      [1, 'beau temps', 'nuit claire'],
      [2, 'quelques nuages', 'quelques nuages'],
      [3, 'couvert', 'couvert'],
      [48, 'brume', 'brume'],
      [57, 'bruine', 'bruine'],
      [67, 'pluie', 'pluie'],
      [77, 'pluie', 'pluie'],
      [82, 'averses', 'averses'],
      [99, 'orage', 'orage']
    ],
    motMeteo = (c, nuit) => {
      const x = CODES.find((k) => c <= k[0]);
      return x ? x[nuit ? 2 : 1] : '';
    };
  function ecrireMeteo() {
    const e = $('n-meteo'),
      m = S.meteo;
    if (!e) return;
    e.hidden = !m;
    if (m) {
      e.innerHTML =
        Math.round(m.t) + '° <span class="n-mm">' + motMeteo(m.code, P && P.nuit > 0.5) + '</span><i class="u-sr">, le ciel dehors</i>';
    }
  }
  function ficheCiel() {
    const t = Date.now(),
      A = window.ASTRES,
      lc = A.leverCoucher(t, GWADA.lat, GWADA.lon, GWADA.dec),
      h = (x) => (x ? B().quelleHeure(x) : '—'),
      l = A.lune(t, GWADA.lat, GWADA.lon),
      m = S.meteo;
    let pl = t;
    for (let k = 0; k < 30 * 24; k++) {
      const a = A.lune(pl, GWADA.lat, GWADA.lon).phase,
        z = A.lune(pl + 36e5, GWADA.lat, GWADA.lon).phase;
      if (a < 0.5 && z >= 0.5) break;
      pl += 36e5;
    }
    NEO.feuille({
      titre: 'Le ciel au-dessus de toi',
      html:
        '<p>Les couleurs, la hauteur du soleil et de la lune, sa phase et les étoiles sont calculées pour la Guadeloupe, à la minute. Le ciel suit aussi le jour que tu choisis. Seule liberté : le soleil reste à droite, pour ne pas passer derrière ton chiffre.</p><div class="n-liste">' +
        NEO.ligne('Lever du soleil', h(lc.lever)) +
        NEO.ligne('Coucher du soleil', h(lc.coucher)) +
        NEO.ligne('Lune', A.nomPhase(l.phase), {sous: Math.round(l.eclat * 100) + ' % éclairée'}) +
        NEO.ligne('Prochaine pleine lune', B().fj(new Date(pl - GWADA.dec).toISOString().slice(0, 10))) +
        (m
          ? NEO.ligne('Température', String(m.t).replace('.', ',') + ' °C') +
            NEO.ligne('Vent', m.kmh + ' km/h') +
            NEO.ligne('Nuages', Math.round(m.nuages * 100) + ' %') +
            (m.mm ? NEO.ligne('Pluie', String(m.mm).replace('.', ',') + ' mm') : '')
          : '') +
        '</div><p class="n-note">' +
        (m
          ? 'Météo : Open-Meteo, relevée ' +
            (Date.now() - m.at < 9e4 ? "à l'instant" : 'il y a ' + Math.round((Date.now() - m.at) / 6e4) + ' min') +
            ', au centre de la Guadeloupe.'
          : "La météo n'est pas arrivée : le ciel montre des nuages neutres.") +
        ' Étoiles : catalogue d3-celestial.</p>'
    });
  }
  function donnees(T) {
    const avant = S.T,
      prem = !avant;
    T.cle = S.nT = (S.nT || 0) + 1;
    S.T = T;
    monter();
    garer(T);
    if (prem) {
      const dep = NEO.partir ? NEO.partir(T) : null;
      S.c = T.auj;
      if (dep != null && dep < T.auj && !NEO.reduit) {
        S.c = dep;
        S.ct = T.auj;
        S.auto = true;
      }
      S.w = ZOOMS().mois;
      S.g = NEO.reduit || (window.ECLAIR && window.ECLAIR.photo) ? 1 : 0; // la photo montrait déjà la ville debout : elle ne repousse pas
      marquerZoom('mois');
      refaire();
      cielDuJour(T.auj);
      meteo();
      setInterval(() => {
        if (!document.hidden) {
          meteo();
          cielDuJour(Math.round(S.c));
        }
      }, 6e4);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          meteo();
          cielDuJour(Math.round(S.c));
        }
        S.absent = document.hidden;
      });
    } else if (avant.auj !== T.auj) {
      /* un autre jour a commencé, page ouverte : la tour restée à aujourd'hui part pour le nouveau, et toute page
         rouverte le lendemain revient à aujourd'hui. Sinon le grand chiffre du matin serait celui d'hier. */
      if (S.absent || (!S.prise && (S.ct == null ? Math.round(S.c) : S.ct) === avant.auj)) {
        S.v = 0;
        S.ct = T.auj;
        S.auto = true;
        if (NEO.reduit || Math.abs(S.c - T.auj) > 400) {
          S.c = T.auj;
          S.ct = null;
          S.auto = false;
        }
      }
    }
    S.jour = -1;
    S.niv = 0;
    S.cleM = '';
    reveiller();
  }
  // Une petite image de la ville au repos, pour la prochaine ouverture. null si elle bouge encore.
  function photo(l) {
    if (!jeu || neuf || !S.V || S.g < 1 || S.ct != null || S.wt != null || raf) return null;
    const c = document.createElement('canvas'),
      g = c.getContext('2d'),
      q = l / S.L,
      ppj = S.L / S.V.w,
      x0 = (jeu.o - S.V.j0) * ppj,
      mod = (e, f) => -((((S.def * f) % e._p) + e._p) % e._p),
      pose = (e, x, y, w, h) => e.width && g.drawImage(e, x, y, w, h);
    c.width = Math.round(l);
    c.height = Math.round(S.Hh * q);
    g.scale(q, q);
    pose(scene.ciel, 0, 0, S.L, S.Hh);
    pose(scene.nues, -S.L * 0.12, 0, S.L * 1.24, S.sol * 0.84);
    [
      [scene.loin, 0.05],
      [scene.mi, 0.2]
    ].forEach(([e, f]) => {
      const h = parseFloat(e.style.height);
      if (e._p) pose(e, mod(e, f), S.sol - h, S.L + e._p, h);
    });
    jeu.tuiles.forEach((t) => {
      const x = x0 + t.x0;
      if (x < S.L && x + t.l > 0) pose(t.cv, x, t.haut, t.l, S.Hh - t.haut);
    });
    if (jeu.or)
      pose(
        jeu.or,
        x0 + parseFloat(jeu.or.style.left),
        parseFloat(jeu.or.style.top),
        parseFloat(jeu.or.style.width),
        parseFloat(jeu.or.style.height)
      );
    if (scene.rue._p)
      pose(scene.rue, mod(scene.rue, 1), parseFloat(scene.rue.style.top), S.L + scene.rue._p, parseFloat(scene.rue.style.height));
    return c;
  }
  window.HORIZON = {
    S,
    mots,
    meteo,
    motMeteo,
    ficheJour,
    taire,
    legende,
    donnees,
    camera,
    defiler,
    essayer,
    aller,
    zoomer,
    touche,
    rafraichir() {
      S.jour = -1;
      S.cleM = '';
      S.cleE = '';
      reveiller();
    },
    reperes,
    titreJour,
    nomOp,
    aVille,
    TEINTE,
    cielDuJour,
    cielDe,
    LIEU: GWADA,
    // le jour i en tour, camionnettes comprises, pour une autre scène
    tourDuJour: (i) => colonne(plan('jour'), i),
    camions: () => scene.cams.innerHTML,
    vue,
    viser,
    toucher,
    reveiller,
    mesurer,
    photo,
    // pour les essais : ce qui est peint, et où
    dedans: () => ({jeu, neuf, sales, camions, scene, motsL, repos: !raf}),
    colonne: (i) => colonne(jeu.p, colDe(jeu.p, i))
  };
})();
