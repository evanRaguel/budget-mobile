'use strict';
/* L'horizon : la mer où l'on voyage dans le temps. Un jour par vague, de ta première opération à 2034.
   Glisser = changer de jour, pincer = changer d'échelle, toucher = ouvrir. Tout ce qui flotte est une vraie opération, une vraie échéance ou un vrai abonnement. */
(function () {
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    NEO = window.NEO,
    MER = window.MER,
    GWADA = {lat: 16.25, lon: -61.55, dec: 4 * 36e5}; // centre de la Guadeloupe, UTC−4 toute l'année
  const bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f,
    doux = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  // cinq groupes, plus l'or de l'argent reçu et le gris de l'épargne : distincts deux à deux, daltoniens compris
  const TEINTE = {
    'Charges fixes': '#3dacff',
    'Vie courante': '#46f0d2',
    Plaisirs: '#ff8a72',
    'Projets et dettes': '#8f66ef',
    Autres: '#d65ca0'
  };
  const S = {
    T: null,
    c: 0,
    w: 36,
    ct: null,
    wt: null,
    v: 0,
    L: 390,
    H: 844,
    bx: 0.38,
    vm: 0,
    g: 0,
    y: 0,
    def: 0,
    j0: 0,
    V: null,
    de: null,
    m: 1,
    meteo: null,
    jour: -1,
    prise: false,
    cibles: [],
    cle: '',
    d: 1
  };
  let ctx,
    cd,
    PA,
    PB,
    va,
    vb,
    fa,
    fb,
    barque = null,
    bulles = [],
    etiqs = [], // les étiquettes placées, dessinées toutes ensemble à la fin
    cleB = '',
    poissons = [],
    jalons = [],
    fanions = [],
    monte = false,
    simple = false,
    tSimple = 0,
    dSimple = 0;
  const ZOOMS = () => (S.L > 900 ? {sem: 24, mois: 66, an: 400} : {sem: 13, mois: 36, an: 372});

  /* ---------- montage et mesures ---------- */
  function monter() {
    if (monte) return;
    monte = true;
    cd = $('n-dessus');
    ctx = cd.getContext && cd.getContext('2d');
    const N = MER ? MER.NB : 1024;
    va = new Float32Array(N);
    vb = new Float32Array(N);
    fa = new Float32Array(N);
    fb = new Float32Array(N);
    const ok =
      MER &&
      MER.monter($('n-mer'), {
        calme: NEO.reduit,
        lenteur: NEO.lenteur,
        avant: pas,
        surImage: dessus,
        perdu: () => {
          simple = true;
          $('neo').classList.add('n-simple');
          S.cle = '';
          reveiller();
        }
      });
    simple = !ok;
    if (simple) {
      $('neo').classList.add('n-simple');
      boucle();
    }
    mesurer();
    addEventListener('resize', () => {
      mesurer();
      reveiller();
    });
    gestes($('n-heros'));
    chargerBarque();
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
        .then(reveiller)
        .catch(() => {});
  }
  function mesurer() {
    S.L = document.documentElement.clientWidth || innerWidth;
    S.H = Math.max(240, (cd && cd.clientHeight) || innerHeight);
    S.Hh = Math.max(240, $('n-heros').offsetHeight || innerHeight);
    const rg = $('n-regle');
    S.sol = rg && rg.offsetTop ? rg.offsetTop : S.Hh - 172;
    S.d = Math.min(devicePixelRatio || 1, 2);
    if (cd) {
      cd.width = Math.round(S.L * S.d);
      cd.height = Math.round(S.H * S.d);
    }
    S.couche = NEO.couche();
    S.bx = S.couche ? 0.62 : S.L > 900 ? 0.42 : 0.38;
    S.mat = bor(S.H * 0.138, S.couche ? 60 : S.H < 600 ? 66 : 84, 150); // la hauteur du bateau
    const dk = $('n-dock');
    S.bord = dk && (S.couche || S.L > 899) ? dk.offsetLeft + dk.offsetWidth + 12 : 6; // à gauche, la place de la barre
    texte();
    S.cle = '';
    cleB = '';
    S.zt = null;
  }
  // le bas du texte et de son alerte : la voile du bateau reste dessous
  function texte() {
    const t = document.querySelector('.n-ciel'),
      j = S.ct != null ? S.ct : S.c;
    if (!t || NEO.espace !== 'maintenant' || (S.T && Math.round(j) !== S.T.auj)) return; // l'alerte n'est là qu'aujourd'hui : la hauteur de l'eau ne bouge pas quand on voyage
    S.tx = 0;
    [...t.children].forEach((e) => {
      if (e.offsetHeight && t.offsetLeft + e.offsetLeft + e.offsetWidth > S.L * S.bx - S.mat * 0.5)
        S.tx = Math.max(S.tx, t.offsetTop + e.offsetTop + e.offsetHeight);
    });
  }
  function reveiller() {
    if (simple) {
      if (!tSimple) boucle();
    } else if (MER) MER.reveiller();
  }
  function boucle() {
    const f = (t) => {
      tSimple = 0;
      if (document.hidden) return;
      const dt = Math.min(0.05, dSimple ? (t - dSimple) / 1000 : 0.016),
        encore = pas(dt);
      dSimple = t;
      fondSimple();
      dessus(t / 1000, dt, true);
      if (encore) tSimple = requestAnimationFrame(f);
      else dSimple = 0;
    };
    tSimple = requestAnimationFrame(f);
  }

  /* ---------- la vue : ce que la caméra regarde ---------- */
  function vue() {
    const H = S.H,
      f = S.Hh / H,
      z0 = S.sol / H,
      T = S.T,
      N = T ? T.N : 1;
    const w = S.w;
    let j0 = S.c - S.bx * w;
    if (w >= N) j0 = (N - w) / 2;
    else j0 = bor(j0, -0.05 * w, N - 1 - 0.95 * w);
    // la voile reste sous le texte et son alerte, tant que la courbe garde assez de hauteur pour se lire
    const haut = Math.max(
      (S.couche ? 0.4 : 0.475) * f,
      z0 - 0.4,
      S.txv ? Math.min((S.txv + 6 + S.mat * 0.9) / H, z0 - (H < 600 ? 98 : 118) / H) : 0
    );
    const base = {plong: 0, dore: 0, zero: z0, haut, hz: (S.couche ? 0.33 : 0.405) * f, prof: 0, barque: 1, regle: 1, j0, w};
    if (NEO.espace === 'explorer') return Object.assign(base, {plong: -0.62, prof: 0, haut: 0.62, zero: 1.02, barque: 0, regle: 0}); // on lève les yeux : le ciel, puis la mer quand on descend
    if (NEO.espace === 'futur') {
      const a = T ? T.auj - 40 : 0,
        b = N + 60;
      return Object.assign(base, {plong: 0.06, haut: 0.5, zero: 0.8, barque: 0, regle: 0, j0: a, w: b - a});
    }
    if (NEO.espace === 'gagner') return Object.assign(base, {plong: 0.95, prof: 0.14, zero: 0.44, barque: 0, regle: 0, dore: 1});
    if (NEO.espace === 'agent') return Object.assign(base, {plong: -0.3, haut: 0.66, zero: 1.02, barque: 0, regle: 0});
    return base;
  }
  function camera() {
    S.de = S.V ? Object.assign({}, S.V) : null;
    S.m = S.de && !NEO.reduit ? 0 : 1;
    S.y = NEO.espace === 'explorer' && S.L >= 1100 ? 0 : scrollY || 0;
    if (S.T) cielDuJour(Math.round(S.c));
    reveiller();
  }
  // à partir de 1 100 px, le ciel d'Explorer reste fixe à côté des graphiques : la page défile, pas le décor
  function defiler(y) {
    S.y = NEO.espace === 'explorer' && S.L >= 1100 ? 0 : y;
    reveiller();
  }

  /* ---------- la courbe ---------- */
  function valeurs(j0, w) {
    // valeur de chaque colonne ; quand un jour fait moins de 4 points, moyenne glissante pour ne pas hacher
    const T = S.T,
      N = va.length,
      n = T.N,
      ppj = S.L / w,
      rs = ppj < 4 ? 6 / ppj - 1 : 0,
      prim = (P, X, x) => {
        const u = bor(x, 0, n),
          i = Math.min(n - 1, Math.floor(u));
        return P[i] + (u - i) * X[i];
      };
    let mx = 600,
      mn = 0;
    for (let k = 0; k < N; k++) {
      const x = j0 + (w * k) / (N - 1);
      let a, b;
      if (rs > 0.5) {
        const u = bor(x + 0.5 - rs, 0, n - 1),
          z = bor(x + 0.5 + rs, u + 1, n);
        a = (prim(PA, T.A, z) - prim(PA, T.A, u)) / (z - u);
        b = (prim(PB, T.Bas, z) - prim(PB, T.Bas, u)) / (z - u);
      } else {
        const u = bor(x, 0, n - 1),
          i = Math.floor(u),
          j = Math.min(n - 1, i + 1),
          f = u - i,
          e = f * f * (3 - 2 * f);
        a = T.A[i] + (T.A[j] - T.A[i]) * e;
        b = T.Bas[i] + (T.Bas[j] - T.Bas[i]) * e;
      }
      va[k] = a;
      vb[k] = b;
    }
    if (rs > 0.5) {
      adoucir(va, 9);
      adoucir(vb, 9);
    }
    for (let k = 0; k < N; k++) {
      const h = Math.max(va[k], vb[k]);
      if (h > mx) mx = h;
      if (vb[k] < mn) mn = vb[k];
    }
    return [mx, mn];
  }
  function adoucir(X, r) {
    const N = X.length,
      Y = adoucir.t || (adoucir.t = new Float32Array(N));
    for (let p = 0; p < 2; p++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += X[bor(k, 0, N - 1)];
      for (let i = 0; i < N; i++) {
        Y[i] = s / (2 * r + 1);
        s += X[Math.min(N - 1, i + r + 1)] - X[Math.max(0, i - r)];
      }
      X.set(Y);
    }
  }
  const yv = (v, V) => {
    const y = V.zero - (((V.zero - V.haut) * v) / S.vm) * S.g;
    return v < 0 ? Math.min(V.zero + 0.045, V.zero + (((V.zero - V.haut) * -v) / S.vm) * 0.6) : y;
  };

  // une image de plus : fait avancer le voyage, puis règle la scène
  function pas(dt) {
    if (!S.T) return false;
    const T = S.T,
      N = T.N;
    let bouge = false;
    if (S.txv == null || NEO.reduit || S.g < 0.05 || Math.abs(S.tx - S.txv) < 0.5) S.txv = S.tx;
    else {
      S.txv += (S.tx - S.txv) * (1 - Math.exp(-dt * 6));
      bouge = true;
    }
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
    if (S.g < 1) {
      S.g = NEO.reduit ? 1 : Math.min(1, S.g + dt / 1.25);
      bouge = true;
    }
    let V = vue();
    if (S.m < 1) {
      S.m = Math.min(1, S.m + dt / 0.95);
      const e = doux(S.m),
        D = S.de;
      for (const k in V) V[k] = k === 'w' ? Math.exp(mixe(Math.log(D.w), Math.log(V.w), e)) : mixe(D[k], V[k], e);
      bouge = true;
    }
    // défilement de la page : la caméra plonge, le fond s'éloigne puis revient tout en bas
    const s = Math.max(0, S.y) / S.H,
      tot = Math.max(0, (document.documentElement.scrollHeight - innerHeight) / S.H);
    V.surf = V.plong;
    V.plong += s;
    V.zeroV = V.zero - V.surf;
    const zs = Math.min(V.zero + s * 1.7, Math.max(0.86, 0.8) + Math.max(0, tot - s));
    V.zero0 = V.zero;
    V.zeroE = s > 0.002 ? (tot > 0.6 ? zs : V.zero + s) : V.zero;
    V.prof = Math.min(1, V.prof + s * 0.42);
    const dj = V.j0 - S.j0;
    if (S.V && Math.abs(dj) > 0) S.def += (dj / V.w) * (S.L / S.H);
    S.j0 = V.j0;
    const cle = [V.j0.toFixed(3), V.w.toFixed(3), V.haut.toFixed(4), V.zero0.toFixed(4), S.g.toFixed(3), T.cle].join();
    const mm = cle !== S.cle ? valeurs(V.j0, V.w) : S.mm;
    S.mm = mm;
    const vm0 = S.vm;
    S.vm = !S.vm || NEO.reduit ? mm[0] * 1.02 : S.vm + (mm[0] * 1.02 - S.vm) * (1 - Math.exp(-dt * 7));
    if (Math.abs(S.vm - vm0) / S.vm > 0.0005) bouge = true;
    S.V = V;
    if (cle !== S.cle || Math.abs(S.vm - vm0) / S.vm > 0.0005) {
      S.cle = cle;
      const g = doux(S.g);
      const sv = S.g;
      S.g = g;
      for (let k = 0; k < va.length; k++) {
        fa[k] = yv(va[k], V);
        fb[k] = yv(Math.min(va[k], vb[k]), V);
      }
      S.g = sv;
      S.gd = g;
      if (MER && !simple) hauteurs();
    }
    if (MER)
      Object.assign(MER.E, {
        hz: V.hz,
        zero: V.zeroE,
        now: (T.auj - V.j0) / V.w,
        sel: (S.c - V.j0) / V.w,
        plong: V.plong,
        def: S.def,
        prof: V.prof,
        fut: V.w < 130 ? 1 : 0.55,
        dore: V.dore,
        alerte: T.A[Math.round(bor(S.c, 0, N - 1))] < 0 ? 1 : 0
      });
    if (S.prise) bouge = true;
    if (S.auto && (S.prise || S.ct !== T.auj)) S.auto = false;
    const j = S.auto ? T.auj : Math.round(S.c);
    if (j !== S.jour) {
      S.jour = j;
      textes(j);
      if (NEO.son) NEO.son.suivre(j);
    }
    return bouge;
  }
  function hauteurs() {
    MER.hauteurs(fa, fb);
  }

  /* ---------- ce qui flotte, nage et repose ---------- */
  const sprites = {};
  function sprite(col) {
    if (sprites[col]) return sprites[col];
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    let d = g.createRadialGradient(64, 64, 20, 64, 64, 62);
    d.addColorStop(0, col + '30');
    d.addColorStop(0.72, col + '66');
    d.addColorStop(0.93, col + 'e6');
    d.addColorStop(1, col + '00');
    g.fillStyle = d;
    g.beginPath();
    g.arc(64, 64, 63, 0, 7);
    g.fill();
    d = g.createRadialGradient(44, 38, 1, 44, 38, 24);
    d.addColorStop(0, 'rgba(255,255,255,.95)');
    d.addColorStop(0.35, 'rgba(255,255,255,.35)');
    d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d;
    g.beginPath();
    g.arc(44, 38, 24, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(64, 64, 54, 0.5, 1.35);
    g.stroke();
    return (sprites[col] = c);
  }
  function preparer(V) {
    // les opérations visibles deviennent des bulles, les échéances des bouées
    const T = S.T,
      b = B(),
      a = Math.max(0, Math.floor(V.j0) - 1),
      z = Math.min(T.N - 1, Math.ceil(V.j0 + V.w) + 1),
      cle = [a, z, S.L, S.H, T.cle].join();
    if (cle === cleB) return;
    cleB = cle;
    bulles = [];
    const large = V.w > 75,
      ech = S.L > 900 ? 1.25 : 1;
    for (let i = a; i <= Math.min(z, T.auj); i++)
      (T.ops[i] || []).forEach((o, k) => {
        if (o.montant >= 0 || o.k === 'interne' || o.k === 'epargne_out') return;
        const m = -o.montant;
        if (large && m < (V.w > 700 ? 250 : 90)) return;
        bulles.push({
          i,
          o,
          m,
          r: bor(2.35 * Math.sqrt(m) * ech, 4, 40 * ech) * (large ? 0.52 : 1),
          jx: large ? 0 : ((b.hash(o.libelle + k) % 100) / 100 - 0.5) * 0.7,
          ph: (b.hash(o.libelle + o.date + k) % 628) / 100,
          col: TEINTE[o.grp] || TEINTE.Autres
        });
      });
    bulles.sort((x, y) => y.m - x.m);
    if (large) bulles = bulles.slice(0, S.L > 900 ? 22 : 11);
    else if (bulles.length > 90) bulles = bulles.slice(0, 90);
    const pile = {};
    bulles.forEach((u) => {
      u.dy = (pile[u.i] || 0) + u.r;
      pile[u.i] = u.dy + u.r * 0.75;
    });
    jalons = [];
    for (let i = Math.max(a, T.auj + 1); i <= z; i++)
      (T.obl[i] || []).forEach((o) => {
        const paye = o.type === 'paye',
          m = Math.abs(o.montant);
        if (V.w > 75 && !(V.w < 500 && m >= 250 && !paye)) return;
        if (m < 2.5) return;
        jalons.push({i, o, m, paye});
      });
    fanions = NEO.jalons ? NEO.jalons.mer().filter((r) => r.i >= a - 2 && r.i <= z + 2) : [];
    if (V.w > 75)
      reperes().forEach((r) => {
        if (V.w > 700 && r.i === T.paye) return; // à l'échelle d'une vie, la prochaine paye se confond avec aujourd'hui
        if (r.i >= a && r.i <= z && r.i > T.auj) jalons.push(Object.assign({rep: 1, m: 5000}, r));
      });
    jalons.sort((x, y) => (y.paye ? 9e3 : y.m) - (x.paye ? 9e3 : x.m));
  }
  function reperes() {
    // les grandes dates, toutes calculées par le moteur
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
  function chargerBarque() {
    const im = new Image();
    im.onload = () => {
      barque = im;
      reveiller();
    };
    im.src = image(NEO.equipage || 1);
  }
  const image = (n) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BARQUE(n));
  // un canot saintois : coque basse, grand-voile immense, foc ; « 2034 » dans la voile, c'est là qu'on va
  const BARQUE = (n) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 250" width="480" height="500"><defs><linearGradient id="v" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#dfe9f2"/><stop offset=".55" stop-color="#ffffff"/><stop offset="1" stop-color="#eaf2f7"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d3e2ee"/></linearGradient><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#dcd6c6"/></linearGradient></defs>' +
    '<path d="M118 14L126 206" stroke="#7a5333" stroke-width="4.200" stroke-linecap="round"/><path d="M14 186L128 190" stroke="#8a6040" stroke-width="3.600" stroke-linecap="round"/><path d="M116 18C70 58 28 124 12 184c36 4 78 6 112 4-2-60-4-116-8-170z" fill="url(#v)"/><path d="M57.500 103C43 124 29 148 20 168c34 3.500 72 5 103.600 4-.7-24-1.500-47-2.400-69-20 1.200-43 1-63.700 0z" fill="#ff6f5b"/><path d="M57.500 103c20.700 1 43.700 1.200 63.700 0l.3 8.500c-23 1.200-47 1-69.300-.2z" fill="#ffd36a"/><path d="M116 18C70 58 28 124 12 184" fill="none" stroke="#b9c9d6" stroke-width="1.200"/><path d="M92 44l28 4M73 68l48 4M36 142l86 2" stroke="#c4d3de" stroke-width="1" fill="none" opacity=".7"/><text x="77" y="151" font-family="Arial,sans-serif" font-weight="800" font-size="27" fill="#fff" text-anchor="middle" letter-spacing="-.5" transform="rotate(1.500 77 151)">2034</text>' +
    '<path d="M121 32c24 46 54 98 92 150-32 6-62 5-86-2-1-50-3-100-6-148z" fill="url(#f)" opacity=".96"/><path d="M121 32c24 46 54 98 92 150" fill="none" stroke="#b9c9d6" stroke-width="1.200"/><path d="M118 14l-20 5 20 6z" fill="#46f0d2"/>' +
    (n > 1 ? '<circle cx="61" cy="194" r="5" fill="#6b4630"/><path d="M54 214c0-9 3-14 7.500-14s7.500 5 7.500 14z" fill="#ffd36a"/>' : '') +
    '<circle cx="42" cy="184" r="7" fill="#6b4630"/><path d="M34.500 182c1-6 4-8 8-8s7 2 7.500 6z" fill="#ff6f5b"/><path d="M31 214c0-14 4-22 11-22s12 8 12 22z" fill="#1f6f9c"/><path d="M50 199l13 4" stroke="#6b4630" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M16 206c42 5 128 5 206-16l6-2c-9 24-28 40-58 44H58c-23-1-37-10-42-26z" fill="url(#c)"/><path d="M16 206c42 5 128 5 206-16l-4 9c-74 19-158 19-200 14z" fill="#12a89a"/><path d="M19.500 214c44 5 125 5 196-13l-3 5.500c-70 16-147 16-190 12z" fill="#ffd36a"/><path d="M58 232h112c8-1 15-3 21-6-50 5-110 5-154 0 6 4 13 6 21 6z" fill="#b9b19c" opacity=".7"/></svg>';

  /* ---------- dessin par-dessus la mer ---------- */
  // ce que les étiquettes ne doivent jamais couvrir : le grand chiffre et ses phrases, l'astuce de la première visite
  function zones() {
    const y = scrollY || 0;
    if (!S.zt || S.zy !== y) {
      if (!S.zt) {
        const h = S.tx;
        texte();
        if (S.tx !== h) reveiller();
      }
      S.zy = y;
      S.zt = [];
      S.zp = [];
      if (y < S.H * 0.6) {
        ['n-etiq', 'n-grand', 'n-sous', 'n-sous2', 'n-vigie'].forEach((id) => {
          const e = $(id);
          if (!e || !e.firstChild) return;
          const g = document.createRange();
          g.selectNodeContents(e);
          const q = g.getBoundingClientRect();
          if (q.width) {
            S.zt.push([q.left - 6, q.top - 8, q.width + 12, q.height + 12]);
            if (id === 'n-grand' || id === 'n-sous2')
              S.zp.push([q.left + q.width / 2, q.top + q.height / 2, q.width / 2 + 6, Math.max(24, q.height / 2 + 4)]);
          }
        });
        if (S.couche) S.zt.push([0, 0, S.L, 54]);
        else if (S.L < 700 && S.zt.length) S.zt.push([0, 0, S.L, Math.max(...S.zt.map((z) => z[1] + z[3]))]);
      }
    } // sur téléphone, aucune étiquette ne monte dans l'en-tête
    const L = S.zt.slice();
    ['n-depuis'].forEach((id) => {
      const a = $(id);
      if (a && !a.hidden) {
        const q = a.getBoundingClientRect();
        L.push([q.left, q.top, q.width, q.height]);
      }
    });
    return L;
  }
  const F = (t, g) => (g || 600) + ' ' + t + 'px Instrument,system-ui,sans-serif';
  function pastille(x, y, t1, t2, o) {
    // étiquette arrondie, évite les autres
    o = o || {};
    ctx.font = F(o.t || 13, 700);
    const a = ctx.measureText(t1).width;
    ctx.font = F(o.t || 13, 500);
    const b2 = t2 ? ctx.measureText(t2).width + 6 : 0,
      l = a + b2 + 18,
      h = 25;
    let y0 = y - h;
    for (let k = 0; k < (o.rangs || 9); k++) {
      // à chaque étage : au-dessus de son point, sinon à sa droite, sinon à sa gauche
      for (const g of [l / 2, 14, l - 14]) {
        const x0 = bor(x - g, S.bord, S.L - l - 6);
        if (x < x0 - 30 || x > x0 + l + 30) continue; // trop loin de son point : elle ne dirait plus de qui elle parle
        if (S.occ.some((r) => x0 < r[0] + r[2] + 4 && x0 + l + 4 > r[0] && y0 < r[1] + r[3] + 3 && y0 + h + 3 > r[1])) continue;
        S.occ.push([x0, y0, l, h]);
        etiqs.push({x, x0, y0, l, h, a, t1, t2, o});
        return [x0, y0, l, h];
      }
      y0 -= h + 4;
    }
    return null;
  }
  // toutes les tiges d'abord, les étiquettes ensuite : un trait ne barre jamais un nom
  function poserEtiquettes() {
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 1.5;
    etiqs.forEach((q) => {
      if (!q.o.tige || q.o.tige - q.y0 - q.h < 3) return;
      const x = bor(q.x, q.x0 + 12, q.x0 + q.l - 12); // une étiquette retenue par le bord : la tige rejoint son point en biais
      ctx.beginPath();
      ctx.moveTo(x, q.y0 + q.h);
      ctx.lineTo(q.x, q.o.tige);
      ctx.stroke();
    });
    etiqs.forEach((q) => {
      const {x0, y0, l, h, a, t1, t2, o} = q;
      ctx.fillStyle = o.fond || 'rgba(4,24,42,.84)';
      rond(x0, y0, l, h, 12.5);
      ctx.fill();
      if (o.bord) {
        ctx.strokeStyle = o.bord;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = o.encre || '#fff';
      ctx.font = F(o.t || 13, 700);
      ctx.fillText(t1, x0 + 9, y0 + h / 2 + 0.5);
      if (t2) {
        ctx.font = F(o.t || 13, 500);
        ctx.globalAlpha *= 0.86;
        ctx.fillText(t2, x0 + 9 + a + 6, y0 + h / 2 + 0.5);
        ctx.globalAlpha /= 0.86;
      }
    });
    etiqs.length = 0;
  }
  function rond(x, y, l, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, l, h, r);
    else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + l, y, x + l, y + h, r);
      ctx.arcTo(x + l, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + l, y, r);
    }
  }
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
  function dessus(t, dt, simpleMode) {
    if (!ctx || !S.V || !S.T) return;
    const V = S.V,
      T = S.T,
      L = S.L,
      H = S.H,
      W = S.H,
      d = S.d,
      plong = V.plong * H;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (!simpleMode) ctx.clearRect(0, 0, L, W);
    S.cibles.length = 0;
    etiqs.length = 0;
    S.occ = zones();
    if (plong > H * 0.98 && NEO.espace === 'maintenant') return;
    const X = (i) => ((i - V.j0) / V.w) * L,
      Yv = (v) => {
        const g = S.g;
        S.g = S.gd || 1;
        const y = yv(v, V);
        S.g = g;
        return y * H - plong;
      },
      onde = (x) => (MER && !simple && !NEO.reduit ? MER.onde(x / L, L, H) * H : 0),
      Ys = (x) => {
        const k = bor(x / L, 0, 1) * (va.length - 1),
          i = Math.floor(k);
        return mixe(fa[i], fa[Math.min(va.length - 1, i + 1)], k - i) * H - plong + onde(x);
      };
    const zy = V.zeroE * H,
      al = bor(V.regle, 0, 1);
    preparer(V);
    // abonnements : des poissons qui vivent dans ton argent
    if (V.barque > 0.02) poissonsDessus(t, Ys, zy, V.barque);
    // repères de hauteur
    if (al > 0.02) {
      ctx.globalAlpha = al * 0.8;
      ctx.font = F(12, 600);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      const xe = S.bord + (L > 900 ? 4 : 6);
      const p = echelle(S.vm);
      for (let v = p; v < S.vm; v += p) {
        const y = Yv(v);
        if (
          y > V.hz * H - plong + 22 &&
          y < zy - 14 &&
          !S.zt.some((z) => xe < z[0] + z[2] && xe + 40 > z[0] && y - 16 < z[1] + z[3] && y > z[1])
        ) {
          ctx.fillText(euro(v), xe, y - 8);
          ctx.globalAlpha = al * 0.28;
          ctx.fillRect(xe - 12, y, 46, 1);
          ctx.globalAlpha = al * 0.8;
        }
      }
      ctx.fillText('0 €', xe, zy - 9);
      ctx.globalAlpha = al * 0.45;
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, zy + 0.5);
      ctx.lineTo(L, zy + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (V.barque > 0.5 && al > 0.02) {
      const hb = S.mat,
        xb = X(S.c),
        yb = Ys(xb);
      S.occ.push([xb - hb * 0.42, yb - hb * 0.9, hb * 0.86, hb * 0.95]);
    }
    // dépenses passées : des bulles
    ctx.globalAlpha = Math.max(al, 0);
    if (al > 0.02) {
      const larges = V.w > 75,
        nb = V.w > 700 ? (L > 900 ? 3 : 0) : L > 900 ? 6 : fanions.length ? 1 : 3; // plus on voit loin, moins on nomme d'achats
      bulles.forEach((u, k) => {
        const x = X(u.i + u.jx);
        if (x < -50 || x > L + 50) return;
        const s = Ys(x),
          y = larges ? s - 12 - u.r : s + 9 + u.dy + Math.sin(t * 0.7 + u.ph) * 2.5;
        if (!larges && y > zy - u.r * 0.4) return;
        ctx.globalAlpha = al * 0.95;
        ctx.drawImage(sprite(u.col), x - u.r * 1.02, y - u.r * 1.02, u.r * 2.04, u.r * 2.04);
        if (NEO.neuves && NEO.neuves.has(u.o)) {
          ctx.strokeStyle = '#fff';
          for (let z = 0; z < 2; z++) {
            const f = NEO.reduit ? 0.3 : (t * 0.55 + u.ph + z * 0.5) % 1;
            ctx.globalAlpha = al * (1 - f) * 0.9;
            ctx.lineWidth = 2.2 - f;
            ctx.beginPath();
            ctx.arc(x, y, u.r + 1 + f * 15, 0, 7);
            ctx.stroke();
          }
          ctx.globalAlpha = al * 0.95;
        }
        S.cibles.push({x, y, r: Math.max(20, u.r + 5), n: 2, act: () => ficheOp(u)});
        if (u.r > 15 && !larges) {
          ctx.font = F(u.r > 24 ? 14 : 12, 700);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fff';
          ctx.shadowColor = 'rgba(0,30,50,.7)';
          ctx.shadowBlur = 4;
          ctx.fillText(euro(u.m), x, y + 1);
          ctx.shadowBlur = 0;
        } else if (larges && k < nb && x > 4 && x < L - 4) {
          const q = pastille(x, y - u.r - 5, euro(u.m), court(nomOp(u.o)), {tige: y - u.r, rangs: 4});
          if (q) S.cibles.push({x: q[0] + q[2] / 2, y: q[1] + q[3] / 2, rx: q[2] / 2, ry: 20, n: 3, act: () => ficheOp(u)});
        }
      });
      // aujourd'hui
      const xa = X(T.auj);
      if (Math.abs(S.c - T.auj) > 0.4 && xa > -5 && xa < L + 5) {
        ctx.globalAlpha = al * 0.7;
        ctx.setLineDash([2, 5]);
        ctx.strokeStyle = '#ffdb8a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(xa, Ys(xa));
        ctx.lineTo(xa, zy + 6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // tes repères de vie : un fanion planté dans l'eau, avant comme après aujourd'hui
      ctx.globalAlpha = al;
      fanions.forEach((r) => {
        const x = X(r.i);
        if (x < -30 || x > L + 30) return;
        const y = Ys(x) + Math.sin(t * 1.1 + r.i) * 1.5,
          act = () => NEO.jalons.ouvrir(r.id);
        fanion(x, y, t);
        S.occ.push([x - 5, y - 42, 32, 46]);
        S.cibles.push({x: x + 8, y: y - 22, r: 24, n: 3, act});
        const q = pastille(x, y - 45, court(r.nom), '', {bord: 'rgba(70,240,210,.7)', tige: y - 42});
        if (q) S.cibles.push({x: q[0] + q[2] / 2, y: q[1] + q[3] / 2, rx: q[2] / 2, ry: 20, n: 3, act});
      });
      // ce qui vient : des bouées
      ctx.globalAlpha = al;
      let nl = 0;
      const mxl = L > 900 ? 12 : 5,
        vis = [];
      jalons.forEach((u) => {
        const x = X(u.i);
        if (x < -20 || x > L + 20) return;
        const s = Ys(x) + Math.sin(t * 1.1 + u.i) * 1.5,
          r = u.rep ? 6 : u.paye ? 9 : bor(3 + Math.sqrt(u.m) * 0.28, 4.5, 11),
          col = u.paye ? '#ffd36a' : u.rep ? '#46f0d2' : '#ff7a66';
        bouee(x, s, r, col, u);
        S.occ.push([x - r, s - r, r * 2, r * 2]);
        vis.push([u, x, s, r, col]);
      });
      // la place est comptée : la paye d'abord, puis les plus gros montants
      const rang = (u) => (u.rep ? 2e6 : u.paye ? 1e6 : 0) + (u.m || 0);
      vis.sort((a, b) => rang(b[0]) - rang(a[0]) || a[0].i - b[0].i);
      vis.forEach(([u, x, s, r, col]) => {
        const act = () => (u.rep ? aller(u.i) : ficheDue(u));
        S.cibles.push({x, y: s, r: 22, n: 2, act});
        if (nl < mxl && (u.rep || u.paye || u.m >= 10)) {
          const q = pastille(
            x,
            s - r - 12,
            u.rep ? u.nom : (u.paye ? '+' : '−') + euro(u.m),
            u.rep ? '' : u.paye ? 'paye' : courtDue(u.o),
            {tige: s - r, bord: col + '99'}
          );
          if (q) {
            nl++;
            S.cibles.push({x: q[0] + q[2] / 2, y: q[1] + q[3] / 2, rx: q[2] / 2, ry: 20, n: 3, act});
          }
        }
      });
      poserEtiquettes();
    }
    // la règle du temps
    if (al > 0.02) regle(V, X, zy, al, L);
    // la barque
    if (V.barque > 0.02) {
      const x = X(S.c),
        y = Ys(x),
        e = Math.max(10, L * 0.03),
        pente = Math.atan2(Ys(x + e) - Ys(x - e), 2 * e),
        inc = bor(pente, -0.3, 0.3) + bor((-S.v / S.w) * 0.1, -0.16, 0.16) + (NEO.reduit ? 0 : Math.sin(t * 1.25) * 0.022),
        h = S.mat,
        lg = h * 0.96,
        nuit = MER ? MER.C.nuit : 0,
        ent = 1 - doux(S.g);
      ctx.globalAlpha = V.barque;
      ctx.save();
      ctx.translate(x - ent * (L * 0.5 + 80), y + 1);
      sillage(t, lg);
      ctx.rotate(inc);
      if (barque) {
        ctx.drawImage(barque, -lg * 0.52, -h * 0.905, lg, h);
        if (nuit > 0.15) {
          ctx.globalAlpha = V.barque * nuit * 0.42;
          ctx.globalCompositeOperation = 'source-atop';
          ctx.globalCompositeOperation = 'source-over';
          const g = ctx.createRadialGradient(-lg * 0.3, -h * 0.17, 1, -lg * 0.3, -h * 0.17, h * 0.42);
          g.addColorStop(0, 'rgba(255,205,110,.95)');
          g.addColorStop(0.25, 'rgba(255,180,80,.35)');
          g.addColorStop(1, 'rgba(255,170,70,0)');
          ctx.globalAlpha = V.barque * nuit * 0.8;
          ctx.fillStyle = g;
          ctx.fillRect(-lg, -h, lg * 1.6, h * 1.4);
        }
      }
      ctx.restore();
      S.cibles.push({x, y: y - h * 0.4, r: h * 0.42, n: 1, act: () => ficheJour(Math.round(S.c))});
    }
    if (V.barque > 0.5 && S.zp && NEO.preuve)
      S.zp.forEach((z) => S.cibles.push({x: z[0], y: z[1], rx: z[2], ry: z[3], n: 4, act: () => NEO.preuve('ici')}));
    ctx.globalAlpha = 1;
    const pd = $('n-date');
    if (pd) {
      const l = (pd._l || 56) + 8,
        x = bor(X(S.c), l, L - l);
      pd.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0) translateX(-50%)';
    }
  }
  const echelle = (m) => {
    const c = m / 2.6,
      e = Math.pow(10, Math.floor(Math.log10(c))),
      k = c / e;
    return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * e;
  };
  function sillage(t, l) {
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const p = (t * 0.55 + k / 3) % 1;
      ctx.globalAlpha *= 1;
      ctx.lineWidth = 2.2 - p * 1.4;
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * (1 - p) * 0.8;
      ctx.beginPath();
      ctx.moveTo(-l * (0.44 + p * 0.4), 3 + p * 2);
      ctx.quadraticCurveTo(-l * (0.3 + p * 0.35), -1.5, -l * (0.16 + p * 0.3), 3 + p * 3);
      ctx.stroke();
      ctx.restore();
    }
  }
  function fanion(x, y, t) {
    const h = 40,
      l = 23,
      v = NEO.reduit ? 0 : t * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(0,25,45,.35)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 10, 3, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -h);
    ctx.stroke();
    const o = (k) => Math.sin(v - k * 0.75) * k * 0.28;
    ctx.fillStyle = '#46f0d2';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    for (let k = 1; k <= 8; k++) ctx.lineTo((l * k) / 8, -h + o(k));
    ctx.lineTo(l * 0.76, -h + 7.5 + o(6));
    for (let k = 8; k >= 0; k--) ctx.lineTo((l * k) / 8, -h + 15 + o(k));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#46f0d2';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-5.9, -1.2, 11.8, 2.5);
    ctx.restore();
  }
  function bouee(x, y, r, col, u) {
    ctx.fillStyle = 'rgba(0,25,45,.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.7, r * 1.25, r * 0.34, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.fillRect(x - r * 0.98, y - r * 0.2, r * 1.96, r * 0.42);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.42, r * 0.24, 0, 7);
    ctx.fill();
    if (u.paye) {
      const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
      g.addColorStop(0, 'rgba(255,211,106,.55)');
      g.addColorStop(1, 'rgba(255,211,106,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.4, 0, 7);
      ctx.fill();
    }
  }
  function poissonsDessus(t, Ys, zy, al) {
    const L = S.L;
    poissons.forEach((p, k) => {
      const larg = L + 140,
        sens = k % 2 ? 1 : -1,
        x0 = ((((p.x0 + sens * t * p.vit) % larg) + larg) % larg) - 70,
        s = Ys(x0),
        creux = zy - s;
      if (creux < 46) {
        p.a = Math.max(0, (p.a || 0) - 0.05);
      } else p.a = Math.min(1, (p.a || 0) + 0.04);
      if (p.a < 0.02) return;
      const y = (p.y = mixe(p.y || s + 40, s + 26 + (creux - 44) * p.prof + Math.sin(t * 0.6 + k * 2) * 5, 0.06)),
        l = p.l,
        q = Math.sin(t * 5.5 + k) * 0.42;
      ctx.save();
      ctx.globalAlpha = al * p.a * 0.92;
      ctx.translate(x0, y);
      ctx.scale(sens, 1);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.moveTo(l * 0.52, 0);
      ctx.quadraticCurveTo(l * 0.18, -l * 0.3, -l * 0.3, -l * 0.03);
      ctx.lineTo(-l * 0.56, -l * (0.19 + q * 0.12));
      ctx.lineTo(-l * 0.46, l * q * 0.1);
      ctx.lineTo(-l * 0.56, l * (0.19 - q * 0.12));
      ctx.lineTo(-l * 0.3, l * 0.03);
      ctx.quadraticCurveTo(l * 0.18, l * 0.3, l * 0.52, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(l * 0.04, -l * 0.15, l * 0.055, l * 0.3);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(l * 0.31, -l * 0.035, l * 0.052, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#04243a';
      ctx.beginPath();
      ctx.arc(l * 0.32, -l * 0.035, l * 0.03, 0, 7);
      ctx.fill();
      ctx.restore();
      if (p.a > 0.5) S.cibles.push({x: x0, y, r: Math.max(20, l * 0.6), n: 2, act: () => fichePoisson(p.r)});
    });
  }
  function regle(V, X, zy, al, L) {
    const T = S.T,
      b = B(),
      ppj = L / V.w,
      y = zy + (L > 900 ? 18 : 16);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,25,40,.65)';
    ctx.shadowBlur = 5;
    const tr = (x, h, a) => {
        ctx.globalAlpha = al * a;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 0.5, zy + 1, 1, h);
      },
      tx = (x, s, g, a) => {
        ctx.globalAlpha = al * a;
        ctx.fillStyle = '#fff';
        ctx.font = F(13, g);
        ctx.fillText(s, x, y);
      };
    const a = Math.max(0, Math.floor(V.j0)),
      z = Math.min(T.N - 1, Math.ceil(V.j0 + V.w));
    if (ppj >= 5) {
      const pasJ = ppj >= 26 ? 1 : ppj >= 13 ? 2 : ppj * 7 >= 40 ? 7 : 14;
      for (let i = a; i <= z; i++) {
        const iso = T.date(i),
          j = +iso.slice(8),
          x = X(i);
        tr(x, j === 1 ? 9 : 4, j === 1 ? 0.95 : 0.45);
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
      let m = T.date(a).slice(0, 7);
      for (; m + '-01' <= T.date(z); m = b.nextM(m)) {
        const i = T.idx(m + '-01');
        if (i < a) continue;
        const k = +m.slice(5),
          x = X(i);
        if (an) {
          if (k === 1) {
            tr(x, 9, 0.95);
            const pasA = ppj * 365 < 38 ? 2 : 1;
            if (+m.slice(0, 4) % pasA === 0) tx(x, ppj * 365 < 46 ? "'" + m.slice(2, 4) : m.slice(0, 4), 700, 1);
          }
        } else {
          tr(x, k === 1 ? 9 : 5, k === 1 ? 0.95 : 0.5);
          const s = pm < 24 ? 3 : pm < 40 ? 2 : 1;
          if (k === 1) tx(x, m.slice(0, 4), 800, 1);
          else if ((k - 1) % s === 0) tx(x, b.MOIS[k - 1], 500, 0.9);
        }
      }
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  function fondSimple() {
    // sans puce graphique : même courbe, en aplats
    if (!ctx || !S.V) return;
    const V = S.V,
      L = S.L,
      H = S.H,
      W = S.H,
      d = S.d,
      p = V.plong * H,
      C = MER ? MER.E.c : null,
      n = fa.length - 1,
      // la courbe, un point sur quatre, et toujours le dernier : sans lui l'eau s'arrête avant le bord droit
      courbe = () => {
        for (let k = 0; k < n + 4; k += 4) ctx.lineTo((Math.min(k, n) / n) * L, fa[Math.min(k, n)] * H - p);
      },
      rgb = (c) => 'rgb(' + c.map((x) => Math.round(x * 255)).join(',') + ')';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    let g = ctx.createLinearGradient(0, -p, 0, V.hz * H - p);
    g.addColorStop(0, C ? rgb(C[0]) : '#1059b2');
    g.addColorStop(1, C ? rgb(C[1]) : '#97d3f0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, L, W);
    g = ctx.createLinearGradient(0, V.hz * H - p, 0, H - p);
    g.addColorStop(0, C ? rgb(C[4]) : '#0b80a6');
    g.addColorStop(1, C ? rgb(C[3]) : '#2bcdbf');
    ctx.fillStyle = g;
    ctx.fillRect(0, V.hz * H - p, L, W);
    g = ctx.createLinearGradient(0, V.haut * H - p, 0, H - p);
    g.addColorStop(0, C ? rgb(C[3]) : '#2bcdbf');
    g.addColorStop(0.5, C ? rgb(C[4]) : '#0b80a6');
    g.addColorStop(1, '#052a44');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, W);
    courbe();
    ctx.lineTo(L, W);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    courbe();
    ctx.stroke();
    g = ctx.createLinearGradient(0, V.zeroE * H, 0, V.zeroE * H + 160);
    g.addColorStop(0, '#b59b63');
    g.addColorStop(1, '#6d5a37');
    ctx.fillStyle = g;
    ctx.fillRect(0, V.zeroE * H, L, W);
  }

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
        if (e.pointerType === 'mouse' && S.T) el.style.cursor = viser(e.clientX, e.clientY + 0) ? 'pointer' : 'grab';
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
      if (!bouge && e.type === 'pointerup' && heureDe(e) - t0 < 500) toucher(e.clientX, e.clientY);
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
    aller(bor(Math.round(S.V.j0 + (x / S.L) * S.V.w), 0, S.T.N - 1));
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
        sous = 'par jour ' + M.payJusqua;
      } else {
        const q = b.manque(M);
        etiq = q ? q.etiq : 'Il va te manquer';
        v = -F.reste;
        sous = q ? q.sous : M.payDici;
      }
      // en une ligne sur un téléphone ; des promesses plus grosses que le solde n'en font pas partie
      const dont = F.tot > M.solde ? '' : 'dont ';
      s2 = M.vieux
        ? M.payPerdue
          ? 'Donne ton solde : tout repart juste'
          : p(M.solde) + ' ce jour-là, ' + dont + p(F.tot) + ' promis'
        : S.L < 420 || S.couche
          ? p(M.solde) + (S.L < 350 ? ', ' : ' en banque, ') + dont + p(F.tot) + ' promis'
          : p(M.solde) + ' sur ton compte, ' + dont + p(F.tot) + ' déjà promis';
    } else if (E.muet) {
      // un jour que ta banque n'a jamais montré : le dernier solde, avec sa date, et rien d'inventé
      etiq = b.fjj(d) + ' ' + d.slice(0, 4);
      v = E.solde;
      sous = 'ton solde du ' + b.fj(M.vuLe) + ', le dernier connu';
      s2 = "Ta banque n'a rien montré de ce jour-là";
    } else if (!E.futur) {
      etiq = b.fjj(d) + ' ' + d.slice(0, 4);
      v = E.solde;
      sous = 'sur ton compte ce soir-là' + (E.ville ? ', ' + b.esc(aVille(E.ville)) : '');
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
  const ficheOp = (u) => NEO.ficheOperation && NEO.ficheOperation(u.o),
    ficheDue = (u) => NEO.ficheEcheance && NEO.ficheEcheance(u.o, u.i),
    fichePoisson = (r) => NEO.ficheAbonnement && NEO.ficheAbonnement(r);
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
            puce: r.id ? '#46f0d2' : null,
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
      L = [
        [
          "L'eau",
          "Ton compte, jour après jour. Plus la mer est haute, plus tu as d'argent. Le sable, c'est 0 €.",
          d(
            '<path d="M0 26c10-16 18-6 28-10s16-10 24-6v34H0z" fill="#19a9b0"/><path d="M0 26c10-16 18-6 28-10s16-10 24-6" fill="none" stroke="#fff" stroke-width="2.500"/><path d="M0 38h52v6H0z" fill="#dcc07c"/>'
          )
        ],
        [
          'Le bateau',
          'Le jour que tu regardes. Touche-le pour tout savoir de ce jour-là.',
          '<img alt="" width="46" height="48" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BARQUE(NEO.equipage || 1)) + '">'
        ],
        [
          'Les bulles',
          'Tes dépenses. Plus elle est grosse, plus tu as payé.',
          d(
            '<circle cx="18" cy="24" r="13" fill="#46f0d2" fill-opacity=".45" stroke="#46f0d2" stroke-width="2"/><circle cx="39" cy="18" r="8" fill="#ff8d78" fill-opacity=".5" stroke="#ff8d78" stroke-width="2"/><circle cx="14" cy="19" r="3.500" fill="#fff" opacity=".8"/>'
          )
        ],
        [
          'Les bouées',
          'Rouges : ce qui va être prélevé. Dorée : ta paye. Vertes : tes grandes dates. Les fanions verts : tes repères de vie.',
          d(
            '<circle cx="12" cy="22" r="9" fill="#ff7a66"/><path d="M3 20.500h18v3.500H3z" fill="#fff"/><circle cx="31" cy="22" r="8" fill="#ffd36a"/><path d="M23 20.500h16v3.200H23z" fill="#fff"/><circle cx="46" cy="22" r="5" fill="#46f0d2"/>'
          )
        ],
        [
          'Les poissons',
          'Tes abonnements : ils vivent de ton argent. Bleu : payé ce mois-ci. Doré : attendu. Rouge : pas vu.',
          d(
            '<path d="M46 22C36 11 20 13 10 21L2 14l3 8-3 8 8-7c10 8 26 10 36-1z" fill="#9fe8ff"/><circle cx="38" cy="20" r="2.200" fill="#04243a"/>'
          )
        ],
        [
          'Le pointillé',
          'Où tu arrives si tu gardes ton rythme actuel. La ligne blanche : si tu tiens tes enveloppes.',
          d(
            '<path d="M2 12c14 2 26 4 48 2" fill="none" stroke="#fff" stroke-width="3"/><path d="M2 16c14 6 26 14 48 18" fill="none" stroke="#ffb09f" stroke-width="3" stroke-dasharray="4 5"/>'
          )
        ],
        [
          'Le ciel',
          'Le vrai ciel de la Guadeloupe : soleil, lune, étoiles, nuages et vent du moment.',
          d('<circle cx="34" cy="16" r="9" fill="#ffd36a"/><path d="M8 34a7 7 0 010-14 10 10 0 0119 2 6 6 0 011 12z" fill="#fff"/>')
        ]
      ];
    NEO.feuille({
      titre: 'Lire ta mer',
      html:
        '<div class="n-leg">' +
        L.map((x) => '<div>' + x[2] + '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div></div>').join('') +
        '</div><h3>Couleur des bulles</h3><ul class="n-pts">' +
        Object.keys(TEINTE)
          .map((k) => '<li><i style="--p:' + TEINTE[k] + '"></i>' + k + '</li>')
          .join('') +
        '</ul><h3>Les gestes</h3><div class="n-liste">' +
        NEO.ligne('Glisser', 'changer de jour') +
        NEO.ligne('Pincer', "changer d'échelle") +
        NEO.ligne('Toucher', 'ouvrir le détail') +
        NEO.ligne('Descendre', 'plonger sous le chiffre') +
        (S.L > 900 ? NEO.ligne('Flèches du clavier', 'un jour ; avec Maj, une semaine') + NEO.ligne('+ et −', "changer d'échelle") : '') +
        '</div><p class="n-note">En vue An et Vie, la ligne est adoucie pour rester lisible. Les chiffres écrits, eux, sont toujours ceux du jour exact.</p><div class="n-liste">' +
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
  function cielDuJour(i) {
    if (!MER || !window.ASTRES) return;
    const auj = !S.T || i == null || i === S.T.auj,
      m = auj && S.meteo ? {nuages: S.meteo.nuages, pluie: S.meteo.pluie, vent: S.meteo.vent} : {nuages: 0.34, pluie: 0, vent: 0.35};
    S.V && (MER.E.hz = S.V.hz);
    S.astres = MER.ciel(instant(i), GWADA.lat, GWADA.lon, m);
    MER.E.vraies = 1;
    if (NEO.espace === 'explorer')
      Object.assign(MER.E, {
        nuit: 1,
        nuages: 0.1,
        pluie: 0,
        vraies: 0,
        c: MER.teintes(-20),
        sol: [MER.E.sol[0], MER.E.hz * 1.5, -0.6],
        lun: [MER.E.lun[0], MER.E.lun[1], 0]
      });
    const n = MER.E.nuit; // dans Explorer, seules tes étoiles brillent
    document.documentElement.style.setProperty('--nuit', n.toFixed(2));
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
        Math.round(m.t) +
        '° <span class="n-mm">' +
        motMeteo(m.code, MER && MER.E.nuit > 0.5) +
        '</span><i class="u-sr">, le ciel dehors</i>';
    }
  }
  function ficheCiel() {
    const t = Date.now(),
      A = window.ASTRES,
      lc = A.leverCoucher(t, GWADA.lat, GWADA.lon, GWADA.dec),
      h = (x) => (x ? new Date(x - GWADA.dec).toISOString().slice(11, 16).replace(':', ' h ') : '—'),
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
    PA = new Float64Array(T.N + 1);
    PB = new Float64Array(T.N + 1);
    for (let i = 0; i < T.N; i++) {
      PA[i + 1] = PA[i] + T.A[i];
      PB[i + 1] = PB[i] + T.Bas[i];
    }
    monter();
    const fam = (T.M.D.profil && T.M.D.profil[0] && T.M.D.profil[0].famille) || {},
      eq = 1 + (fam.fils || fam.fille || (fam.enfants && fam.enfants.length) ? 1 : 0);
    if (eq !== (NEO.equipage || 1)) {
      NEO.equipage = eq;
      chargerBarque();
    }
    const pp = {'payé': '#9fe8ff', 'attendu': '#ffd36a', 'pas vu': '#ff9d87'};
    poissons = T.M.rec
      .slice()
      .sort((x, y) => y.montant - x.montant)
      .slice(0, 9)
      .map((r, k) => ({
        r,
        l: 17 + Math.sqrt(r.montant) * 2.1,
        vit: 7 + ((k * 37) % 11),
        x0: (k * 173) % 600,
        prof: ((k * 5 + 2) % 9) / 9,
        col: pp[r.statut] || '#9fe8ff'
      }));
    if (prem) {
      const dep = NEO.partir ? NEO.partir(T) : null;
      S.c = T.auj;
      if (dep != null && dep < T.auj && !NEO.reduit) {
        S.c = dep;
        S.ct = T.auj;
        S.auto = true;
      }
      S.w = ZOOMS().mois;
      S.g = NEO.reduit || (window.ECLAIR && window.ECLAIR.photo) ? 1 : 0; // la photo montrait déjà la mer pleine : elle ne remonte pas du fond
      marquerZoom('mois');
      cielDuJour(T.auj);
      if (MER) MER.tout();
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
      /* un autre jour a commencé, page ouverte : la barque restée à aujourd'hui part pour le nouveau, et toute page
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
    S.cle = '';
    cleB = '';
    reveiller();
  }
  window.HORIZON = {
    S,
    barque: () => image(1),
    mots,
    meteo,
    motMeteo,
    ficheJour,
    taire,
    legende,
    donnees,
    camera,
    defiler,
    aller,
    zoomer,
    touche,
    rafraichir() {
      S.jour = -1;
      cleB = '';
      reveiller();
    },
    reperes,
    titreJour,
    nomOp,
    aVille,
    TEINTE,
    cielDuJour,
    vue,
    viser,
    toucher,
    reveiller,
    mesurer,
    poissonsPrets() {
      poissons.forEach((p) => {
        p.a = 1;
      });
    }
  };
})();
