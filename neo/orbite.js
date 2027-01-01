'use strict';
/* L'orbite des abonnements : chaque abonnement est une planète. Un tour = d'un prélèvement au suivant, et le passage devant toi = le jour où il est payé.
   Glisser sur la frise fait tourner le temps, de ton premier mois à dans un an : les orbites apparaissent, grossissent (hausse de prix) et s'éteignent.
   NEO.abos(M) retrouve les abonnements dans les opérations ; rien n'est écrit à la main. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    num = (d) => window.TEMPS.num(d),
    iso = (j) => window.TEMPS.iso(j);
  const bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f;
  // huit teintes bien séparées, données dans l'ordre d'apparition : un abonnement garde la sienne toute sa vie
  const TEINTES = ['#4f9dea', '#f08a4b', '#35d6b4', '#ffd36a', '#e879b9', '#8fce5a', '#a693ff', '#ff7d72'];

  /* ---------- retrouver les abonnements ---------- */
  const HORS = new Set([
    'Courses',
    'Restauration rapide',
    'Tabac',
    'Essence',
    'Sorties et loisirs',
    "Retraits d'espèces",
    'Virements à des proches',
    'Remboursement',
    'Shopping et équipement',
    'À identifier',
    'Voyages',
    'Cadeaux',
    "Jeux d'argent et crypto",
    'Santé',
    'Coiffeur et vêtements',
    'Études',
    'Entretien voiture'
  ]);
  const VARIE = new Set(['Logement et énergie']); // une facture d'énergie tombe tous les mois sans jamais coûter pareil
  // un paiement prolonge une chaîne s'il tombe un mois (ou deux) après le dernier, à un prix proche ; renvoie un coût, ou l'infini
  function accroche(chaine, x) {
    const d = chaine[chaine.length - 1],
      trou = x.j - d.j,
      ecart = Math.abs(x.v - d.v) / -d.v,
      usd = /USD/.test(x.o.libelle || '');
    const rythme =
      trou >= 20 && trou <= 41
        ? Math.abs(trou - 30.4) / 11
        : trou >= 50 && trou <= 72
          ? 1.2 + Math.abs(trou - 61) / 11
          : trou > 72 && trou <= 190 && chaine.length >= 3 && ecart < 0.08
            ? 2.4
            : Infinity;
    const prix =
      ecart < 0.002
        ? 0
        : ecart < 0.075
          ? 0.35
          : ecart < 0.16 && usd
            ? 0.6
            : VARIE.has(x.cat) && Math.abs(trou - 30.4) < 6 && -x.v > 20
              ? 0.8
              : chaine.length >= 3 && ecart < 0.65
                ? 1.6
                : Infinity;
    return rythme + prix;
  }
  function regulier(c) {
    // au moins trois fois, et presque toujours le même prix d'une fois sur l'autre
    if (c.length < 3) return false;
    let memes = 0;
    for (let i = 1; i < c.length; i++) if (Math.abs(c[i].v - c[i - 1].v) / -c[i].v < 0.075) memes++;
    if (memes / (c.length - 1) < 0.6 && !(VARIE.has(c[0].cat) && c.length >= 5)) return false;
    return c[0].cat !== 'Transports' || (c.length >= 4 && -c[0].v >= 5 && c.every((x) => Math.abs(x.v - c[0].v) < 0.01)); // un billet de train n'est pas un abonnement
  }
  const racine = (x) => (x.cle || x.nom).split(' ')[0];
  function chaines(M) {
    const X = NEO.base(M),
      G = {};
    X.L.forEach((x) => {
      if (
        x.v >= 0 ||
        x.k !== 'depense' ||
        HORS.has(x.cat) ||
        /^Virements? /.test(x.cat) ||
        (x.cat === 'Frais bancaires' && !/COTIS|EUROCOMPTE|EUC JEUNE|COMPTE JEUNE/i.test(x.o.libelle || ''))
      )
        return;
      const k = racine(x);
      (G[k] = G[k] || []).push(x);
    });
    let R = [];
    Object.keys(G).forEach((k) => {
      const C = [];
      G[k].forEach((x) => {
        let ou = null,
          mieux = 3;
        C.forEach((c) => {
          const s = accroche(c, x);
          if (s < mieux) {
            mieux = s;
            ou = c;
          }
        });
        if (ou) ou.push(x);
        else C.push([x]);
      });
      R = R.concat(C.filter(regulier).map((L) => ({L})));
    });
    // la suite d'un même contrat : même enseigne (ou même poste au même prix), qui reprend quand l'autre s'arrête
    R.sort((a, b) => a.L[0].j - b.L[0].j);
    for (let i = 0; i < R.length; i++) {
      const b = R[i],
        a = R.slice(0, i)
          .filter((a) => {
            const f = a.L[a.L.length - 1],
              d = b.L[0],
              t = d.j - f.j;
            const meme = Math.abs(f.v - d.v) < 0.02;
            return t >= 10 && (racine(f) === racine(d) ? t <= (meme ? 300 : 75) : t <= 75 && f.cat === d.cat && meme);
          })
          .sort((p, q) => q.L[q.L.length - 1].j - p.L[p.L.length - 1].j)[0];
      if (a) {
        a.L = a.L.concat(b.L);
        R.splice(i--, 1);
      }
    }
    return R;
  }
  // les prix successifs : un prix vu au moins deux fois fait foi, une facture un peu plus haute (hors forfait) s'y rattache
  function paliers(s) {
    const n = {};
    s.L.forEach((x) => {
      n[-x.v] = (n[-x.v] || 0) + 1;
    });
    const sur = Object.keys(n)
        .filter((v) => n[v] > 1)
        .map(Number),
      T = [],
      varie = s.L.every((x) => VARIE.has(x.cat)) && !sur.length;
    s.L.forEach((x, i) => {
      const v = -x.v,
        p = T[T.length - 1],
        usd = /USD/.test(x.o.libelle || '') || (p && p.usd),
        dernier = i === s.L.length - 1;
      let r = sur.includes(v) ? v : sur.slice().sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0];
      if (r == null || Math.abs(r - v) / v > 0.075) {
        // un prix en dollars bouge un peu chaque mois ; cinq fois plus cher, c'est une autre formule
        if (p && !(dernier && s.vit) && !(usd && Math.abs(p.v - v) / v > 0.16)) {
          if (varie || usd) {
            p.n++;
            p.b = x.date;
            p.v = v;
          }
          return;
        }
        r = v;
      }
      if (p && (Math.abs(p.v - r) < 0.005 || (usd && Math.abs(p.v - r) / r < 0.16))) {
        p.v = r;
        p.n++;
        p.b = x.date;
      } else T.push({v: r, a: x.date, b: x.date, n: 1, usd});
    });
    return T;
  }
  const memo = new WeakMap();
  function abos(M) {
    M = M || NEO.M;
    if (memo.has(M)) return memo.get(M);
    const b = B(),
      auj = num(M.today),
      vu = num(M.connuLe), // un prélèvement que je ne peux pas voir n'est pas un abonnement arrêté
      A4 = window.BUDGET_PLUS4_API,
      X = NEO.base(M),
      C = chaines(M),
      R = [];
    // ceux qui tournent : tes prélèvements suivis (M.rec) donnent le nom, le jour et le prix d'aujourd'hui, les mêmes que partout ailleurs
    M.rec.forEach((r, k) => {
      const L = C.filter(
        (c) =>
          !c.pris &&
          c.L[c.L.length - 1].cat === r.cat &&
          vu - c.L[c.L.length - 1].j <= 75 &&
          Math.abs(c.L[c.L.length - 1].v + r.montant) <= Math.max(0.05, r.montant * 0.02) &&
          // deux prélèvements au même prix : chacun garde les siens, reconnus à leur jour
          (!r.jumeau || Math.abs(+c.L[c.L.length - 1].date.slice(8) - r.jour) <= 8)
      );
      const c = L.sort(
        (p, q) => Math.abs(+p.L[p.L.length - 1].date.slice(8) - r.jour) - Math.abs(+q.L[q.L.length - 1].date.slice(8) - r.jour)
      )[0];
      if (!c) return;
      c.pris = true;
      R.push({nom: r.libelle, cat: r.cat, L: c.L, rec: k, jour: r.jour, vit: true, an: false});
    });
    // celles que tu as annoncées et qui ont commencé : elles tournent aussi, même vues une seule fois
    const neuves = M.fixes.filter((r) => r.annonce),
      deNeuve = (x) => neuves.some((r) => r.cat === x.cat && x.mois >= String(r.annonce.debut).slice(0, 7));
    C.filter((c) => !c.pris && !deNeuve(c.L[c.L.length - 1])).forEach((c) => {
      const d = c.L[c.L.length - 1],
        brut = d.o.libelle || '';
      R.push({
        nom: d.nom + (/FIBRE/i.test(brut) ? ' (fibre)' : /MOBILE/i.test(brut) && !/mobile/i.test(d.nom) ? ' (mobile)' : ''),
        cat: d.cat,
        L: c.L,
        rec: -1,
        jour: +d.date.slice(8),
        vit: false,
        an: false
      });
    });
    // la formule d'avant, trop courte pour faire une série : même enseigne, même poste, un mois plus tôt, à un autre prix
    const dedans = new Set([].concat(...C.map((c) => c.L)));
    R.filter((s) => s.rec >= 0 && s.L[0].cat === s.cat).forEach((s) => {
      for (let av = 1; av;) {
        const d = s.L[0];
        av = X.L.filter(
          (x) =>
            x.v < 0 &&
            x.k === 'depense' &&
            x.cat === d.cat &&
            racine(x) === racine(d) &&
            d.j - x.j >= 20 &&
            d.j - x.j <= 41 &&
            !dedans.has(x)
        ).pop();
        if (av) {
          s.L = [av].concat(s.L);
          dedans.add(av);
        }
      }
    });
    const Ab = A4.abonnements(M),
      parAn = Ab.parAn.map((a) => [a, Ab.annuels.includes(a)]); // tous, même arrêtés depuis longtemps : une année finie garde son total
    parAn.forEach(([a, vit]) => {
      const L = a.ops.map((o) => X.L.find((x) => x.o === o || (x.date === o.date && x.v === o.montant))).filter(Boolean);
      if (!L.length) return;
      for (let av = 1; av;) {
        av = X.L.filter((x) => x.v < 0 && racine(x) === racine(L[0]) && L[0].j - x.j >= 330 && L[0].j - x.j <= 400).pop();
        if (av) L.unshift(av);
      } // les années d'avant
      R.push({nom: a.nom, cat: a.cat, L, rec: -1, jour: +a.dernier.slice(8), vit, an: true});
    });
    // ceux qui arrivent : une charge fixe avec une date de début et un jour de prélèvement
    (M.D.enveloppes || []).forEach((v) => {
      const neuve = neuves.find((r) => r.annonce === v);
      if (v.type !== 'fixe' || !v.debut || !v.jour || (v.debut <= M.cur && !neuve)) return;
      const L = neuve ? X.L.filter((x) => x.v < 0 && deNeuve(x) && x.cat === v.categorie && -x.v >= b.n(v.budget) / 2) : [];
      R.push(
        Object.assign(
          {nom: v.categorie, cat: v.categorie, L, rec: -1, jour: v.jour, env: v, vit: true, an: false},
          // rien de passé encore : elle arrive, au plus tôt demain
          L.length ? {} : {futur: neuve ? Math.max(auj + 1, num(neuve.expected)) : num(b.dateEnv(v, v.debut)), prixF: b.n(v.budget)}
        )
      );
    });
    R.forEach((s) => {
      s.ja = s.futur || s.L[0].j;
      s.jb = s.futur ? s.futur - 1 : s.L[s.L.length - 1].j;
    });
    R.sort((p, q) => p.ja - q.ja || (p.nom < q.nom ? -1 : 1));
    R.forEach((s, k) => {
      s.k = k;
      s.coul = TEINTES[k % TEINTES.length];
      s.total = b.r2(b.sum(s.L, (x) => -x.v));
      s.paliers = s.futur ? [{v: s.prixF, n: 0}] : paliers(s);
      s.fin = s.vit ? Infinity : s.an ? Math.min(s.jb + 365, auj - 1) : s.jb + 30; // un mois payé reste un mois payé ; un an résilié ne compte plus dans ton total d'aujourd'hui
      s.trous = [];
      if (!s.an) for (let i = 1; i < s.L.length; i++) if (s.L[i].j - s.L[i - 1].j > 75) s.trous.push([s.L[i - 1].j + 30, s.L[i].j]);
    });
    // deux abonnements au même nom court : le jour les distingue
    const N = {};
    R.forEach((s) => {
      s.court = court(s.nom);
      if (s.vit) (N[s.court] = N[s.court] || []).push(s);
    });
    Object.values(N).forEach((L) => {
      if (L.length > 1)
        L.forEach((s) => {
          s.court += ' (le ' + s.jour + ')';
          s.double = L.length;
        });
    });
    // deux prélèvements au même prix chez la même enseigne : à regarder ensemble
    R.forEach((s) => {
      const r = s.vit && s.rec >= 0 && M.rec[s.rec].jumeau;
      if (r && R.some((z) => z.vit && z.rec >= 0 && M.rec[z.rec] === r)) s.double = 2;
    });
    memo.set(M, R);
    return R;
  }
  const court = (n) =>
    n
      .replace(/^Apple.*iCloud.*(2,99|celui du).*$/, 'iCloud')
      .replace(/ \(fibre\)$/, ' fibre')
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/, celui du (\d+)$/, ' (le $1)')
      .replace(/^Cotisation .*/i, 'Cotisation du compte')
      .replace(/^Assurance auto$/, 'Assurance auto');
  // son jour dans le mois m : sa vraie règle (« le 5, ou le jour ouvré suivant ») dès que je la connais
  const dansMois = (s, m) => {
    const b = B();
    if (s.rec >= 0) return num(b.datePrevue(NEO.M.rec[s.rec], m));
    if (s.env) return num(b.dateEnv(s.env, m));
    return num(m + '-' + String(Math.min(s.jour, b.dim(m))).padStart(2, '0'));
  };
  // ce que je sais de lui ce mois-ci : suivi sur tes relevés, ou annoncé et commencé
  const recDe = (s) => (s.rec >= 0 ? NEO.M.rec[s.rec] : (s.env && NEO.M.fixes.find((r) => r.annonce === s.env)) || null);
  const leJourDe = (s) => (s.rec >= 0 ? B().quandRec(NEO.M.rec[s.rec], 1) : 'le ' + (s.jour === 1 ? '1er' : s.jour) + ' du mois');
  const prochain = (s, j) => {
    if (s.futur && j < s.futur) return s.futur; // le premier prélèvement après le jour j : celui de ta banque s'il est connu, sinon sa date prévue du mois suivant
    for (const x of s.L) if (x.j > j) return x.j;
    if (!s.vit) return null;
    if (s.an) {
      let d = s.jb;
      while (d <= j) d += 365;
      return d;
    }
    const b = B();
    let m = iso(Math.max(j, s.jb)).slice(0, 7);
    for (let i = 0; i < 4; i++, m = b.nextM(m)) {
      const d = dansMois(s, m);
      if (d > j && d > s.jb + 14) return d;
    }
    return null;
  };
  const precedent = (s, j) => {
    let r = null;
    for (const x of s.L) if (x.j <= j) r = x.j;
    if (r != null && j <= s.jb + 14) return r;
    if (!s.vit) return r;
    if (s.an) {
      let d = s.jb;
      while (d + 365 <= j) d += 365;
      return d;
    }
    const b = B();
    let m = iso(j).slice(0, 7);
    for (let i = 0; i < 3; i++, m = b.prevM(m)) {
      const d = dansMois(s, m);
      if (d <= j) return Math.max(d, s.jb);
    }
    return s.jb;
  };
  const prix = (s, j) => {
    if (s.futur) return s.prixF;
    if (j > s.jb && s.rec >= 0) return NEO.M.rec[s.rec].montant;
    let v = -s.L[0].v;
    for (const x of s.L) if (x.j <= j) v = -x.v;
    return v;
  };
  const tourne = (s, j) => j >= s.ja && j < s.fin && !s.trous.some((t) => j >= t[0] && j < t[1]);
  const parMois = (s, j) => prix(s, j) / (s.an ? 12 : 1);
  Object.assign(NEO, {abos});

  /* ---------- la scène ---------- */
  const S = {j: 0, L: 360, H: 340, d: 2, sel: -1, vu: false, jeu: 0, sort: null, flash: {}};
  let el,
    cv,
    c,
    D = null,
    raf = 0,
    dernier = 0,
    places = [];
  function preparer() {
    const M = NEO.M;
    if (D && D.M === M) return;
    const R = abos(M),
      auj = num(M.today),
      j0 = num(M.months[0] + '-01'),
      j1 = auj + 365;
    const V = [];
    let mx = 1;
    for (let j = j0; j <= j1; j++) {
      let t = 0;
      R.forEach((s) => {
        if (tourne(s, j)) t += parMois(s, j);
      });
      const v = B().r2(t);
      if (!V.length || Math.abs(V[V.length - 1].v - v) > 0.004) V.push({j, v});
      mx = Math.max(mx, v);
    }
    // les orbites : les moins chers près du centre, et chacun garde la sienne
    const O = R.slice().sort((p, q) => Math.max(...p.paliers.map((x) => x.v)) - Math.max(...q.paliers.map((x) => x.v)) || p.k - q.k);
    D = {M, R, O, auj, j0, j1, V, mx};
    S.j = bor(S.j || auj, j0, j1);
    if (!S.tenu) S.j = auj;
  }
  const total = (j) => {
    let v = 0;
    for (const p of D.V) {
      if (p.j > j) break;
      v = p.v;
    }
    return v;
  };
  const actifs = (j) => D.O.filter((s) => tourne(s, j));
  const rayon = () => Math.min(S.L * 0.45, S.L / 2 - 36, 330);
  function placer() {
    // où est chaque planète ce jour-là ; l'angle zéro est devant toi, le jour du prélèvement
    const A = actifs(Math.floor(S.j)),
      large = S.L > 560,
      R1 = rayon(),
      R0 = large ? 118 : 74,
      k = bor((S.H - 150) / (2.3 * R1), 0.4, 0.62),
      cy = S.H * (large ? 0.47 : 0.45);
    S.k = k;
    S.cx = S.L / 2;
    S.cy = cy;
    places = A.map((s, i) => {
      const j = Math.floor(S.j),
        p = precedent(s, j),
        n = prochain(s, j),
        f = n == null ? 0.5 : (S.j - p) / Math.max(1, n - p),
        r = A.length > 1 ? mixe(R0, R1, i / (A.length - 1)) : (R0 + R1) / 2,
        a = bor(f, 0, 0.9999) * Math.PI * 2,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        w = 1 + (0.26 * z) / R1;
      return {
        s,
        r,
        a,
        f,
        n,
        p,
        x: S.cx + x * w,
        y: cy + z * k * w,
        z,
        t: (4.5 + 2.35 * Math.sqrt(prix(s, j))) * (large ? 1.15 : 0.92) * w,
        w
      };
    });
  }
  function anneau(p, a0, a1) {
    c.beginPath();
    const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * 22)),
      R1 = rayon();
    for (let i = 0; i <= n; i++) {
      const a = mixe(a0, a1, i / n),
        z = Math.cos(a) * p.r,
        w = 1 + (0.26 * z) / R1,
        x = S.cx + Math.sin(a) * p.r * w,
        y = S.cy + z * S.k * w;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
  }
  function planete(p) {
    const s = p.s,
      t = p.t,
      sx = S.cx - p.x,
      sy = S.cy - p.y,
      l = Math.hypot(sx, sy) || 1,
      ux = sx / l,
      uy = sy / l,
      h = c.createRadialGradient(p.x, p.y, t * 0.7, p.x, p.y, t * 2.3);
    h.addColorStop(0, s.coul + '55');
    h.addColorStop(1, s.coul + '00');
    c.fillStyle = h;
    c.beginPath();
    c.arc(p.x, p.y, t * 2.3, 0, 7);
    c.fill();
    const g = c.createRadialGradient(p.x + ux * t * 0.5, p.y + uy * t * 0.5, t * 0.08, p.x + ux * t * 0.2, p.y + uy * t * 0.2, t * 1.35);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.22, s.coul);
    g.addColorStop(0.62, s.coul);
    g.addColorStop(1, '#090714');
    c.fillStyle = g;
    c.beginPath();
    c.arc(p.x, p.y, t, 0, 7);
    c.fill();
    if (s.an) {
      c.strokeStyle = 'rgba(255,255,255,.55)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(p.x, p.y, t * 1.7, t * 0.5, -0.35, 0.35, Math.PI * 2 - 0.35 - Math.PI * 0.0);
      c.stroke();
    } // un anneau : il se paie une fois par an
    if (S.sel === s.k) {
      c.strokeStyle = '#fff';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(p.x, p.y, t + 6, 0, 7);
      c.stroke();
    }
  }
  function dessiner() {
    placer();
    c.setTransform(S.d, 0, 0, S.d, 0, 0);
    c.clearRect(0, 0, S.L, S.H);
    const R1 = rayon(),
      dx = S.cx,
      dy = S.cy;
    // la porte des prélèvements, devant toi
    const gy = dy + R1 * S.k * 1.26,
      porte = c.createLinearGradient(0, dy, 0, gy + 26);
    porte.addColorStop(0, 'rgba(70,240,210,0)');
    porte.addColorStop(0.55, 'rgba(70,240,210,.16)');
    porte.addColorStop(1, 'rgba(70,240,210,.02)');
    c.fillStyle = porte;
    c.beginPath();
    c.moveTo(dx - 10, dy);
    c.lineTo(dx + 10, dy);
    c.lineTo(dx + 30, gy + 26);
    c.lineTo(dx - 30, gy + 26);
    c.closePath();
    c.fill();
    places.forEach((p) => {
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(200,193,230,.17)';
      anneau(p, 0, Math.PI * 2);
      c.stroke(); // l'orbite, puis la traîne depuis le dernier prélèvement
      for (let i = 0; i < 12; i++) {
        const a0 = p.a - Math.min(p.a, 1.5) * (1 - i / 12),
          a1 = p.a - Math.min(p.a, 1.5) * (1 - (i + 1) / 12);
        anneau(p, a0, a1);
        c.strokeStyle =
          p.s.coul +
          Math.round(20 + 190 * Math.pow((i + 1) / 12, 1.7))
            .toString(16)
            .padStart(2, '0');
        c.lineWidth = 1 + (2.2 * (i + 1)) / 12;
        c.stroke();
      }
    });
    const soleil = c.createRadialGradient(dx, dy, 0, dx, dy, S.L > 560 ? 120 : 82);
    soleil.addColorStop(0, 'rgba(255,238,200,.30)');
    soleil.addColorStop(0.45, 'rgba(255,211,106,.13)');
    soleil.addColorStop(1, 'rgba(255,211,106,0)');
    const L = places.slice().sort((a, b) => a.z - b.z);
    L.filter((p) => p.z < 0).forEach(planete);
    c.fillStyle = soleil;
    c.beginPath();
    c.arc(dx, dy, S.L > 560 ? 120 : 82, 0, 7);
    c.fill();
    L.filter((p) => p.z >= 0).forEach(planete);
    // l'éclat du paiement, au moment où une planète passe la porte
    const t = performance.now();
    Object.keys(S.flash).forEach((k) => {
      const f = S.flash[k],
        q = (t - f.t) / 900,
        p = places.find((x) => x.s.k === +k);
      if (q >= 1 || !p) {
        delete S.flash[k];
        return;
      }
      const y = dy + p.r * S.k * (1 + (0.26 * p.r) / R1);
      c.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - q)).toFixed(2) + ')';
      c.lineWidth = 2.5 * (1 - q) + 0.5;
      c.beginPath();
      c.ellipse(dx, y, 10 + q * 46, (10 + q * 46) * S.k, 0, 0, 7);
      c.stroke();
    });
    noms();
  }
  function noms() {
    // le nom et le délai de chaque planète, sans que deux étiquettes se touchent
    const z = $('o-noms'),
      Q = [[S.cx - 62, S.cy - 34, 124, 68]];
    if (S.cleN !== places.map((p) => p.s.k).join()) {
      S.cleN = places.map((p) => p.s.k).join();
      z.innerHTML = places
        .map(
          (p) =>
            '<button type="button" class="x-nom o-nom" data-act="o-planete" data-k="' +
            p.s.k +
            '"><b>' +
            e(p.s.court) +
            '</b><small></small></button>'
        )
        .join('');
    }
    places
      .map((p, i) => ({p, b: z.children[i]}))
      .sort((a, b) => (b.p.s.k === S.sel) - (a.p.s.k === S.sel) || b.p.t - a.p.t)
      .forEach(({p, b}) => {
        const n = p.n == null ? '' : Math.ceil(p.n - S.j - 1e-6),
          t = p.n == null ? 'arrêté' : p.f < 0.0001 ? 'payé ce jour' : n <= 0 ? 'ce jour' : n === 1 ? 'demain' : 'dans ' + n + ' j';
        if (b._t !== t) {
          b._t = t;
          b.lastChild.textContent = t;
          b._l = b.offsetWidth;
          b._h = b.offsetHeight;
        }
        const l = b._l || (b._l = b.offsetWidth),
          h = b._h || (b._h = b.offsetHeight);
        let ok = false;
        for (const [x, y] of [
          [p.x - l / 2, p.y + p.t + 3],
          [p.x - l / 2, p.y - p.t - h - 3],
          [p.x + p.t + 6, p.y - h / 2],
          [p.x - p.t - l - 6, p.y - h / 2]
        ]) {
          if (
            x < 4 ||
            x + l > S.L - 4 ||
            y < 2 ||
            y + h > S.H - 2 ||
            Q.some((q) => x < q[0] + q[2] && x + l > q[0] && y < q[1] + q[3] && y + h > q[1])
          )
            continue;
          Q.push([x, y, l, h]);
          b.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
          ok = true;
          break;
        }
        b.classList.toggle('cache', !ok);
      });
  }

  /* ---------- dire ---------- */
  const quand = (j) => {
    const d = iso(j),
      b = B();
    return j === D.auj ? "aujourd'hui" : 'le ' + b.fj(d) + ' ' + d.slice(0, 4);
  };
  function dire() {
    const j = Math.floor(S.j),
      v = total(j),
      n = actifs(j).length,
      fut = j > D.auj;
    NEO.compter($('o-total'), v, (x) => B().eur0(x));
    $('o-quand').textContent =
      (j === D.auj ? "Aujourd'hui" : B().fj(iso(j)) + ' ' + iso(j).slice(0, 4)) + ' · ' + B().plural(n, 'abonnement');
    const t = $('o-tete');
    if (t) t.style.left = (((S.j - D.j0) / (D.j1 - D.j0)) * 100).toFixed(3) + '%';
    const z = $('o-frise');
    z.setAttribute('aria-valuenow', String(j - D.auj));
    z.setAttribute('aria-valuetext', $('o-quand').textContent + ', ' + B().eur0(v) + ' par mois');
    let p = 0,
      k = 0;
    if (fut)
      D.R.forEach((s) => {
        let d = D.auj;
        for (let i = 0; i < 40; i++) {
          d = prochain(s, d);
          if (d == null || d > j) break;
          p += prix(s, d);
          k++;
        }
      });
    $('o-cumul').innerHTML =
      fut && !k
        ? "Rien de prélevé d'ici là"
        : fut
          ? "D'ici là : <b>" + P(p, {rond: p > 400}) + '</b> prélevés en ' + B().plural(k, 'fois')
          : j < D.auj
            ? (() => {
                const x = v - total(D.auj);
                return Math.abs(x) < 1
                  ? "Autant par mois qu'aujourd'hui"
                  : '<b>' + P(Math.abs(x), {rond: 1}) + '</b> de ' + (x > 0 ? 'plus' : 'moins') + " par mois qu'aujourd'hui";
              })()
            : 'Soit <b>' + P(v * 12, {rond: 1}) + '</b> par an';
  }
  function aller(j, o) {
    const av = Math.floor(S.j);
    S.j = bor(j, D.j0, D.j1 + 0.999);
    S.tenu = Math.floor(S.j) !== D.auj;
    const ap = Math.floor(S.j);
    if (!(o && o.film)) arreter();
    if (ap > av && ap - av < 9)
      D.R.forEach((s) => {
        const n = prochain(s, av);
        if (n != null && n <= ap) S.flash[s.k] = {t: performance.now()};
      });
    dire();
    reveiller();
  }
  function image(t) {
    raf = 0;
    if (!S.vu || document.hidden) {
      dernier = 0;
      return;
    }
    const dt = dernier ? Math.min(0.12, (t - dernier) / 1000) : 0.016;
    dernier = t;
    if (S.jeu) {
      const but = S.but == null ? D.j1 : S.but,
        v = S.but == null ? 13 : Math.max(20, Math.abs(but - S.j) * 3.4);
      let j = S.j + Math.sign(but - S.j) * v * dt;
      if ((but - S.j) * (but - j) <= 0) {
        j = but;
        aller(j, {film: 1});
        arreter();
      } else aller(j, {film: 1});
    }
    dessiner();
    if (S.jeu || Object.keys(S.flash).length) reveiller();
    else dernier = 0;
  }
  function reveiller() {
    if (!raf && S.vu) raf = requestAnimationFrame(image);
  }
  function arreter() {
    if (!S.jeu) return;
    S.jeu = 0;
    S.but = null;
    marquer();
  }
  function jouer() {
    if (S.jeu) {
      arreter();
      return;
    }
    if (S.j >= D.j1 - 1) S.j = D.auj;
    S.jeu = 1;
    S.but = null;
    marquer();
    reveiller();
  }
  function marquer() {
    const b = $('o-jouer');
    b.innerHTML = NEO.svg(S.jeu ? '<path d="M8 5.5v13M16 5.5v13"/>' : '<path d="M8 5l11 7-11 7z"/>', 22);
    b.classList.toggle('on', !!S.jeu);
    b.setAttribute('aria-label', S.jeu ? 'Mettre en pause' : "Faire tourner l'année qui vient");
  }

  /* ---------- la liste et la fiche ---------- */
  const trajet = (s) => (s.paliers.length < 2 ? '' : s.paliers.map((p) => B().eur(p.v)).join(' → '));
  function liste() {
    const V = D.R.filter((s) => s.vit && !s.futur).sort((p, q) => parMois(q, D.auj) - parMois(p, D.auj)),
      F = D.R.filter((s) => !s.vit).sort((p, q) => q.jb - p.jb),
      b = B(),
      t = b.sum(D.R, (s) => s.total),
      // un mois qui commence ne compte qu'une fois son premier abonnement payé
      mo = NEO.M.months.filter((m) => m < NEO.M.cur || D.R.some((s) => s.L.some((x) => x.date.slice(0, 7) === m))).length;
    const quandP = (s) => {
      // attendu ce mois-ci et pas encore vu : je le dis, au lieu de sauter au mois suivant
      const r = recDe(s);
      if (r && !r.paid && r.expected <= NEO.M.today)
        return r.expected === NEO.M.today
          ? "attendu aujourd'hui"
          : 'prévu le ' + b.fj(r.expected) + (NEO.M.vieux ? ', à vérifier' : r.statut === 'pas vu' ? ', pas vu' : ', pas encore vu');
      const n = prochain(s, D.auj);
      return n == null ? '' : n - D.auj === 1 ? 'demain' : 'dans ' + b.plural(n - D.auj, 'jour');
    };
    // ce qui mérite ton attention : une charge qui arrive, deux abonnements jumeaux
    const A = D.R.filter((s) => s.futur).sort((p, q) => p.futur - q.futur)[0],
      sansJour = (s) => s.nom.replace(/,? celui du \d+$/, ''),
      chezQui = (s) => (s.L.length ? s.L[s.L.length - 1].cle : ''),
      paires = [],
      le = (s) => (s.jour === 1 ? '1er' : s.jour),
      avis = [];
    if (A)
      avis.push(
        '<b>' +
          e(s0(A.court)) +
          '</b> commence ' +
          (A.futur - D.auj === 1 ? 'demain' : 'dans ' + b.plural(A.futur - D.auj, 'jour')) +
          ' : ton total passera de ' +
          P(total(D.auj), {rond: 1}) +
          ' à ' +
          P(total(A.futur), {rond: 1}) +
          ' par mois.'
      );
    D.R.filter((s) => s.double).forEach((s) => {
      const g = paires.find((L) => chezQui(L[0]) === chezQui(s) && Math.abs(prix(L[0], D.auj) - prix(s, D.auj)) < 0.05);
      if (g) g.push(s);
      else paires.push([s]);
    });
    paires.forEach((J) => {
      // un jumeau absent à son dernier rendez-vous ne « tourne » plus en même temps que l'autre
      const absents = NEO.M.vieux ? [] : J.filter((s) => s.rec >= 0 && b.manquant(NEO.M, NEO.M.rec[s.rec]));
      if (J.length < 2) return;
      avis.push(
        '<b>' +
          (J.length === 2 ? 'Deux' : J.length) +
          ' prélèvements ' +
          e(court(sansJour(J[0]))) +
          '</b> au même prix ' +
          (absents.length ? 'passaient chaque mois' : 'tournent en même temps') +
          ' (le ' +
          J.map(le).join(' et le ') +
          '). ' +
          (!absents.length
            ? "S'il y en a un de trop, c'est " + P(prix(J[0], D.auj) * 12, {rond: 1}) + ' par an.'
            : absents
                .map((s) => 'Celui du ' + le(s) + " n'est plus passé depuis le " + b.fj(iso(s.jb)) + ' : il est peut-être arrêté.')
                .join(' '))
      );
    });
    return (
      (avis.length ? '<div class="o-avis">' + avis.map((x) => '<p>' + x + '</p>').join('') + '</div>' : '') +
      '<h3>Ce qui tourne en ce moment</h3>' +
      V.map((s) =>
        NEO.ligne(NEO.texte(s.nom), P(prix(s, D.auj)), {
          puce: s.coul,
          act: 'o-fiche',
          data: ' data-k="' + s.k + '"',
          sous:
            (s.an ? 'Une fois par an, ' : maj(leJourDe(s)) + ', ') +
            e(quandP(s)) +
            (s.paliers.length > 1 ? '. Avant : ' + P(s.paliers[s.paliers.length - 2].v) : ''),
          dsous: s.an ? 'par an' : 'par mois'
        })
      ).join('') +
      (D.R.some((s) => s.futur)
        ? '<h3>Ce qui arrive</h3>' +
          D.R.filter((s) => s.futur)
            .map((s) =>
              NEO.ligne(NEO.texte(s.nom), P(s.prixF), {
                puce: s.coul,
                sous: 'À partir du ' + b.fj(iso(s.futur)) + ' ' + iso(s.futur).slice(0, 4) + ', puis chaque mois',
                dsous: 'par mois'
              })
            )
            .join('')
        : '') +
      (F.length
        ? '<h3>Éteints</h3>' +
          F.map((s) =>
            NEO.ligne(NEO.texte(s.nom), P(s.total, {rond: 1}), {
              puce: '#756f8c',
              act: 'o-fiche',
              data: ' data-k="' + s.k + '"',
              sous: e(maj(b.deM(s.L[0].date.slice(0, 7)))) + ' à ' + e(moisA(s.L[s.L.length - 1].date)) + ', ' + prixVu(s),
              dsous: 'en tout'
            })
          ).join('')
        : '') +
      '<p class="n-note">En ' +
      b.plural(mo, 'mois') +
      ', ces ' +
      D.R.filter((s) => !s.futur).length +
      " abonnements t'ont coûté " +
      P(t, {rond: 1}) +
      ". Je les reconnais à leur rythme : même enseigne, un mois d'écart, prix proche, au moins trois fois.</p>"
    );
  }
  const s0 = (t) => (/^Assurance/.test(t) ? 'Ton assurance' + t.slice(9) : t);
  const moisA = (d) => B().fml(d.slice(0, 7));
  const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // une facture qui bouge (électricité, internet) n'a pas un prix : le plus bas, le plus haut
  const prixVu = (s) => {
    const V = s.L.map((x) => -x.v),
      a = Math.min(...V),
      z = Math.max(...V),
      par = s.an ? ' par an' : ' par mois';
    return z - a > z * 0.05 ? 'entre ' + P(a) + ' et ' + P(z) + par : P(V[V.length - 1]) + par;
  };
  function fiche(k) {
    const s = D.R[k],
      b = B();
    if (!s || s.futur) return;
    const suivi = recDe(s);
    if (suivi && NEO.ficheAbonnement) {
      NEO.ficheAbonnement(suivi);
      return;
    }
    const par = {};
    s.L.forEach((x) => {
      par[x.mois] = (par[x.mois] || 0) - x.v;
    });
    const ms = [];
    for (let m = s.L[0].mois; m <= s.L[s.L.length - 1].mois; m = b.nextM(m)) ms.push(m);
    NEO.feuille({
      id: 'abo-' + k,
      titre: e(s.nom),
      html:
        '<p class="n-phrase">' +
        (s.vit
          ? 'Prélevé une fois par an, prochain vers le ' + b.fj(iso(prochain(s, D.auj))) + ' ' + iso(prochain(s, D.auj)).slice(0, 4) + '.'
          : 'Arrêté : dernier paiement le ' + b.fj(s.L[s.L.length - 1].date) + ' ' + s.L[s.L.length - 1].date.slice(0, 4) + '.') +
        " Il t'a coûté <b>" +
        P(s.total) +
        '</b> en ' +
        b.plural(s.L.length, 'paiement') +
        '.</p>' +
        (s.an || ms.length < 2 ? '' : NEO.graphe({t: 'mois', L: ms.map((m) => ({m, v: b.r2(par[m] || 0)}))})) +
        (s.paliers.length > 1 ? '<p>Son prix : ' + e(trajet(s)) + '.</p>' : '') +
        '<div class="n-liste">' +
        s.L.slice()
          .reverse()
          .map((x) => NEO.ligneOp(x.o, {date: 1}))
          .join('') +
        '</div>'
    });
  }

  /* ---------- montage ---------- */
  function mesurer() {
    const z = $('o-scene');
    if (!z || !z.offsetWidth) return;
    S.L = z.offsetWidth;
    S.H = z.offsetHeight;
    S.d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(S.L * S.d);
    cv.height = Math.round(S.H * S.d);
    S.cleN = '';
  }
  function frise() {
    // le total par mois, de ton premier mois à dans un an : c'est aussi le curseur
    const n = D.j1 - D.j0,
      W = 1000,
      H = 100,
      X = (j) => (((j - D.j0) / n) * W).toFixed(1),
      Y = (v) => (H - (v / D.mx) * 88).toFixed(1),
      tr = (a, z) => {
        let d = '',
          y = null;
        D.V.forEach((p, i) => {
          const f = (D.V[i + 1] || {j: D.j1}).j;
          if (f <= a || p.j >= z) return;
          const x0 = Math.max(a, p.j),
            x1 = Math.min(z, f);
          d += (y == null ? 'M' + X(x0) + ' ' + Y(p.v) : 'V' + Y(p.v)) + 'H' + X(x1);
          y = p.v;
        });
        return d;
      };
    const an = [];
    for (let y = +iso(D.j0).slice(0, 4) + 1; num(y + '-01-01') < D.j1; y++) an.push(y);
    $('o-frise').innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true"><path class="o-aire" d="' +
      tr(D.j0, D.auj) +
      'V' +
      H +
      'H' +
      X(D.j0) +
      'Z"/><path class="o-vrai" d="' +
      tr(D.j0, D.auj) +
      '"/><path class="o-suite" d="' +
      tr(D.auj, D.j1) +
      '"/></svg>' +
      an.map((y) => '<em style="left:' + (((num(y + '-01-01') - D.j0) / n) * 100).toFixed(2) + '%">' + y + '</em>').join('') +
      '<i class="o-auj" style="left:' +
      (((D.auj - D.j0) / n) * 100).toFixed(2) +
      '%"></i><u id="o-tete"></u>';
  }
  function gestes() {
    const z = $('o-frise'),
      met = (ev) => {
        const r = z.getBoundingClientRect(),
          f = bor((ev.clientX - r.left) / r.width, 0, 1),
          j = mixe(D.j0, D.j1, f),
          px = (D.j1 - D.j0) / r.width;
        aller(Math.abs(j - D.auj) < px * 7 ? D.auj : j);
      };
    let tire = false;
    z.addEventListener('pointerdown', (ev) => {
      tire = true;
      try {
        z.setPointerCapture(ev.pointerId);
      } catch (x) {}
      met(ev);
    });
    z.addEventListener('pointermove', (ev) => {
      if (tire) met(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      z.addEventListener(t, () => {
        tire = false;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowRight: 1, PageUp: 30, PageDown: -30}[ev.key];
      if (d == null && ev.key !== 'Home' && ev.key !== 'End') return;
      ev.preventDefault();
      ev.stopPropagation();
      aller(ev.key === 'Home' ? D.j0 : ev.key === 'End' ? D.j1 : Math.floor(S.j) + d);
    });
    // sur la scène : glisser sur le côté fait tourner le temps, toucher une planète la choisit
    const s = $('o-scene');
    let d0 = null;
    s.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      d0 = {x: ev.clientX, y: ev.clientY, j: S.j, mv: false};
    });
    s.addEventListener(
      'pointermove',
      (ev) => {
        if (!d0) return;
        const dx = ev.clientX - d0.x;
        if (!d0.mv && Math.abs(dx) > 7) d0.mv = true;
        if (d0.mv) aller(d0.j + (dx * 30) / Math.max(260, S.L * 0.8));
      },
      {passive: true}
    );
    const fin = (ev) => {
      const d = d0;
      d0 = null;
      if (!d || d.mv || ev.type === 'pointercancel') return;
      const r = s.getBoundingClientRect(),
        x = ev.clientX - r.left,
        y = ev.clientY - r.top;
      let m = -1,
        q = 26;
      places.forEach((p) => {
        const k = Math.max(0, Math.hypot(p.x - x, p.y - y) - p.t);
        if (k < q) {
          q = k;
          m = p.s.k;
        }
      });
      choisir(m);
    };
    s.addEventListener('pointerup', fin);
    s.addEventListener('pointercancel', fin);
  }
  function choisir(k) {
    if (k >= 0 && S.sel === k) {
      fiche(k);
      return;
    }
    S.sel = k;
    const l = $('o-lu');
    l.hidden = k < 0;
    if (k >= 0) {
      const s = D.R[k],
        j = Math.floor(S.j),
        n = prochain(s, j);
      l.innerHTML =
        '<i style="--p:' +
        s.coul +
        '"></i><span><b>' +
        e(s.nom) +
        '</b><small>' +
        (n == null ? 'dernier paiement ' + e(quand(s.jb)) : (s.futur === n ? 'premier prélèvement ' : 'prélevé ') + e(quand(n))) +
        '</small></span><strong>' +
        P(prix(s, j)) +
        '</strong>' +
        NEO.svg(NEO.IC.suite, 18);
    }
    reveiller();
  }
  function monter(n) {
    el = n;
    el.innerHTML =
      '<div class="n-carte o-carte"><header><h2>L\'orbite de tes abonnements</h2><p class="n-note">Chaque planète fait un tour entre deux prélèvements. Devant toi : elle est payée. Glisse pour faire tourner le temps.</p></header>' +
      '<div class="o-scene" id="o-scene"><canvas id="o-cv" aria-hidden="true"></canvas><div class="o-centre"><b class="n-m" id="o-total"></b><small>par mois</small></div><div class="x-noms" id="o-noms"></div><button type="button" class="x-lu o-lu" id="o-lu" data-act="o-ouvrir" hidden></button></div>' +
      '<div class="o-dit"><span id="o-quand"></span><span id="o-cumul"></span></div><div class="o-temps"><button type="button" class="t-jouer" id="o-jouer" data-act="o-jouer"></button><div class="o-frise" id="o-frise" tabindex="0" role="slider" aria-label="Le total de tes abonnements par mois, jour par jour" aria-valuemin="-1200" aria-valuemax="365"></div></div><div class="o-liste" id="o-liste"></div></div>';
    cv = $('o-cv');
    c = cv.getContext('2d');
    gestes();
    marquer();
    const voir = (v) => {
      S.vu = v && NEO.espace === 'explorer';
      if (S.vu) {
        mesurer();
        reveiller();
      } else arreter();
    };
    if ('IntersectionObserver' in window)
      new IntersectionObserver((L) => voir(L[L.length - 1].isIntersecting), {rootMargin: '40px'}).observe($('o-scene'));
    else voir(true);
    let t = 0;
    addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        mesurer();
        reveiller();
      }, 120);
    });
    document.addEventListener('visibilitychange', reveiller);
  }
  function rendre(n) {
    if (!abos(NEO.M).length) {
      n.hidden = true;
      return;
    }
    n.hidden = false;
    const neuf = !el || !el.isConnected || el !== n;
    if (neuf) monter(n);
    preparer();
    frise();
    mesurer();
    $('o-liste').innerHTML = liste();
    choisir(-1);
    dire();
    if (S.vu) dessiner();
  }
  Object.assign(NEO.ACTES, {
    'o-jouer': jouer,
    'o-fiche': (b) => fiche(+b.dataset.k),
    'o-planete': (b) => choisir(+b.dataset.k),
    'o-ouvrir': () => {
      if (S.sel >= 0) fiche(S.sel);
    }
  });
  NEO.module('explorer', {
    id: 'orbite',
    ordre: 32,
    large: 1,
    rendre,
    cadran: {
      nom: "L'orbite de tes abonnements",
      signe:
        '<circle cx="12" cy="12" r="2.600"/><ellipse cx="12" cy="12" rx="9" ry="4.600" transform="rotate(-24 12 12)"/><path d="M19.700 7.300h.01"/>',
      lire(M) {
        if (!abos(M).length) return null;
        preparer();
        return [NEO.prix(total(D.auj), {rond: 1}), 'prélevés par mois'];
      }
    }
  });
  NEO.orbite = {
    S,
    get D() {
      return D;
    },
    aller,
    jouer,
    prochain,
    precedent,
    prix,
    tourne,
    total,
    une() {
      S.jeu = 0;
      mesurer();
      dessiner();
    }
  };
})();
