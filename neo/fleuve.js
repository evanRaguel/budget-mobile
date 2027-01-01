'use strict';
/* Le fleuve : à gauche les sources, à droite là où l'argent est parti. Chaque bras est exact : il vient du grand livre (livre.js), au centime.
   Il suit la sélection d'Explorer : un poste choisi montre ses enseignes et qui les a payées ; un argent reçu choisi montre ce qu'il est devenu.
   Les gouttes sont dessinées ; les noms et les montants sont de vrais boutons, floutés en mode discret. */
(function () {
  const NEO = window.NEO,
    F = NEO.filtre,
    C = window.CERVEAU,
    H = window.TEMPS,
    B = () => window.BUDGET;
  const $ = (id) => document.getElementById(id),
    esc = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    mixe = (a, b, f) => a + (b - a) * f;
  const SO = NEO.SOURCES,
    GRIS = '#b1b0b8',
    DUREE = 520;
  const Z = {
    g: [],
    d: [],
    b: new Map(),
    t0: 0,
    src: null,
    gouttes: [],
    vu: false,
    raf: 0,
    der: 0,
    fond: null,
    sale: true,
    W: 0,
    H: 0,
    dpr: 1,
    tot: 0
  };
  let zone, cv, ctx, noms;

  /* ---------- les flux de la sélection ---------- */
  function flux() {
    const X = NEO.base(NEO.M),
      G = NEO.livre(),
      S = F.etat(),
      recu = F.recu(),
      march = S.ents.some((x) => x.t === 'march'),
      nomme = S.ents.some((x) => x.t !== 'grp') || S.mots.length > 0;
    const seulPer = !S.ents.length && !S.mots.length && S.min == null && S.max == null && !S.wd && !S.type && !S.enLigne && !S.sens,
      dim = recu || !nomme ? 'cat' : march ? 'an' : 'march',
      R = new Map();
    const cle = dim === 'an' ? (x) => x.an : dim === 'march' ? (x) => x.cle || 'autre' : (x) => (x.k === 'epargne_out' ? '>' : x.cat);
    const vers = (x) => {
      const k = cle(x);
      let r = R.get(k);
      if (!r) {
        r = {k, x, f: {}};
        r.nom =
          dim === 'an'
            ? x.an
            : dim === 'march'
              ? x.cle
                ? X.marchands[x.cle].nom
                : 'Sans nom'
              : k === '>'
                ? 'Tes autres comptes'
                : F.nomCourt(k);
        r.teinte = k === '>' ? GRIS : window.HORIZON.TEINTE[x.grp] || window.HORIZON.TEINTE.Autres;
        R.set(k, r);
      }
      return r;
    };
    const ajoute = (x, p) => {
      const r = vers(x);
      r.f[p.s] = (r.f[p.s] || 0) + p.c;
    };
    let restes = [];
    if (recu) {
      // l'argent choisi, et ce qu'il est devenu
      const lots = new Set();
      F.liste().forEach((x) => {
        const en = G.entree[x.i];
        if (en) lots.add(en.s + '|' + x.j);
      });
      X.L.forEach((x) =>
        (G.parts[x.i] || []).forEach((p) => {
          if (lots.has(p.s + '|' + p.j)) ajoute(x, p);
        })
      );
      restes = G.restes.filter((l) => lots.has(l.s + '|' + l.j));
    } else {
      (seulPer ? (S.per[0] ? X.L.filter((x) => x.date >= S.per[0].a && x.date <= S.per[0].b) : X.L) : F.liste()).forEach((x) =>
        (G.parts[x.i] || []).forEach((p) => ajoute(x, p))
      );
      if (seulPer && !S.per[0]) restes = G.restes;
    }
    // un remboursement efface d'abord ce que la même source avait payé, puis les autres
    let D = [];
    R.forEach((r) => {
      let moins = 0;
      for (const s in r.f)
        if (r.f[s] < 0) {
          moins -= r.f[s];
          delete r.f[s];
        }
      Object.keys(r.f)
        .sort((x, y) => r.f[y] - r.f[x])
        .forEach((s) => {
          const u = Math.min(moins, r.f[s]);
          r.f[s] -= u;
          moins -= u;
          if (!r.f[s]) delete r.f[s];
        });
      r.v = Object.values(r.f).reduce((x, y) => x + y, 0);
      if (r.v > 0) D.push(r);
    });
    if (dim === 'an') D.sort((x, y) => (x.k < y.k ? -1 : 1));
    else D.sort((x, y) => (x.k === '>') - (y.k === '>') || y.v - x.v);
    const max = 11;
    if (D.length > max) {
      const gros = D.filter((r) => r.k !== '>'),
        garde = gros.slice(0, max - 1),
        petits = gros.slice(max - 1),
        a = {k: '+', nom: petits.length + (dim === 'march' ? ' autres enseignes' : ' autres postes'), teinte: GRIS, f: {}, v: 0, petits};
      petits.forEach((r) => {
        a.v += r.v;
        for (const s in r.f) a.f[s] = (a.f[s] || 0) + r.f[s];
      });
      D = garde.concat(
        a,
        D.filter((r) => r.k === '>')
      );
    }
    if (restes.length) {
      const a = {k: '=', nom: 'Encore là', teinte: '#46f0d2', f: {}, v: 0};
      restes.forEach((l) => {
        a.v += l.c;
        a.f[l.s] = (a.f[l.s] || 0) + l.c;
      });
      D.push(a);
    }
    const T = {};
    D.forEach((r) => {
      for (const s in r.f) T[s] = (T[s] || 0) + r.f[s];
    });
    const Gs = Object.keys(T)
      .sort((x, y) => T[y] - T[x])
      .map((s) => ({k: s, nom: SO[s][0], teinte: SO[s][1], v: T[s]}));
    return {g: Gs, d: D, dim, recu, tot: Gs.reduce((s, x) => s + x.v, 0), reste: restes.reduce((s, l) => s + l.c, 0)};
  }

  /* ---------- la place de chaque bras ---------- */
  function ranger() {
    const N = flux(),
      L = zone.clientWidth,
      slot = 46,
      utile = L > 400 ? 380 : 320,
      k = N.tot ? utile / N.tot : 0,
      haut = (x) => Math.max(slot, x.v * k + 10);
    const hd = N.d.reduce((s, x) => s + haut(x), 0),
      hg = N.g.reduce((s, x) => s + haut(x), 0),
      T = Math.max(hd, hg, 120),
      poser = (A, h) => {
        const jeu = A.length > 1 ? (T - h) / (A.length - 1) : 0;
        let y = A.length > 1 ? 0 : (T - h) / 2;
        A.forEach((x) => {
          const s = haut(x),
            t = Math.max(1.5, x.v * k);
          x.c = y + s / 2;
          x.y = x.c - t / 2;
          x.t = t;
          x.s = s;
          y += s + jeu;
        });
      };
    poser(N.d, hd);
    poser(N.g, hg);
    const og = {},
      bras = new Map();
    N.g.forEach((x) => {
      og[x.k] = x.y;
    });
    N.d.forEach((r) => {
      let y = r.y;
      N.g.forEach((s) => {
        const c = r.f[s.k];
        if (!c) return;
        const t = c * k;
        bras.set(s.k + '>' + r.k, {s, r, c, g: og[s.k], d: y, tg: t, td: t, a: 1});
        og[s.k] += t;
        y += t;
      });
    });
    const t = performance.now(),
      av = avancement(t); // on part d'où on en est
    const de = new Map();
    Z.b.forEach((b, id) => {
      const e = b.etat ? b.etat(av) : null;
      if (e) de.set(id, e);
    });
    bras.forEach((b, id) => {
      b.de = de.get(id) || {g: b.g + b.tg / 2, d: b.d + b.td / 2, tg: 0, td: 0, a: 0};
      b.vers = {g: b.g, d: b.d, tg: b.tg, td: b.td, a: 1};
    });
    de.forEach((e, id) => {
      if (!bras.has(id) && e.a > 0.02) {
        const o = Z.b.get(id);
        bras.set(id, {s: o.s, r: o.r, c: 0, mort: true, de: e, vers: {g: e.g + e.tg / 2, d: e.d + e.td / 2, tg: 0, td: 0, a: 0}});
      }
    });
    bras.forEach((b) => {
      b.etat = (f) => ({
        g: mixe(b.de.g, b.vers.g, f),
        d: mixe(b.de.d, b.vers.d, f),
        tg: mixe(b.de.tg, b.vers.tg, f),
        td: mixe(b.de.td, b.vers.td, f),
        a: mixe(b.de.a, b.vers.a, f)
      });
    });
    Object.assign(Z, {g: N.g, d: N.d, b: bras, t0: t, dim: N.dim, recu: N.recu, tot: N.tot, reste: N.reste, H: Math.ceil(T), W: L});
    if (Z.src && !N.g.some((x) => x.k === Z.src)) Z.src = null;
    const d = Math.min(2, window.devicePixelRatio || 1);
    zone.style.height = Z.H + 'px';
    const w = Math.round(L * d),
      h = Math.round(Z.H * d);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    Z.dpr = d;
    Z.sale = true;
    semer();
    etiquettes();
    reveiller();
  }
  const avancement = (t) => {
    if (!Z.t0 || NEO.reduit) return 1;
    const k = bor((t - Z.t0) / DUREE, 0, 1);
    return 1 - Math.pow(1 - k, 3);
  };
  const vif = (b) => !Z.src || b.s.k === Z.src;

  /* ---------- dessiner ---------- */
  const rgba = (h, a) =>
    'rgba(' + parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16) + ',' + a + ')';
  function lit(c, f) {
    // le lit du fleuve : les bras, puis les deux rives
    const x0 = 5,
      x1 = Z.W - 5,
      m = (x0 + x1) / 2;
    Z.b.forEach((b) => {
      const e = b.etat(f);
      if (e.a < 0.02) return;
      const a = e.a * (vif(b) ? 1 : 0.13),
        g = c.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, rgba(b.s.teinte, 0.34 * a));
      g.addColorStop(0.36, rgba(b.s.teinte, 0.62 * a));
      g.addColorStop(0.66, rgba(b.r.teinte, 0.56 * a));
      g.addColorStop(1, rgba(b.r.teinte, 0.3 * a));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x0, e.g);
      c.bezierCurveTo(m, e.g, m, e.d, x1, e.d);
      c.lineTo(x1, e.d + Math.max(0.8, e.td));
      c.bezierCurveTo(m, e.d + Math.max(0.8, e.td), m, e.g + Math.max(0.8, e.tg), x0, e.g + Math.max(0.8, e.tg));
      c.closePath();
      c.fill();
    });
    const G = {},
      D = {};
    Z.b.forEach((b) => {
      if (b.mort) return;
      const e = b.etat(f),
        a = e.a * (vif(b) ? 1 : 0.25),
        pose = (O, k, y, t, teinte) => {
          const q = (O[k] = O[k] || {y: Infinity, z: -Infinity, teinte, a: 0});
          q.y = Math.min(q.y, y);
          q.z = Math.max(q.z, y + t);
          q.a = Math.max(q.a, a);
        };
      pose(G, b.s.k, e.g, e.tg, b.s.teinte);
      pose(D, b.r.k, e.d, e.td, b.r.teinte);
    });
    [
      [G, 0],
      [D, Z.W - 5]
    ].forEach(([O, x]) => {
      for (const k in O) {
        const q = O[k];
        c.globalAlpha = q.a;
        c.fillStyle = q.teinte;
        c.fillRect(x, q.y, 5, Math.max(1.5, q.z - q.y));
      }
    });
    c.globalAlpha = 1;
  }
  function semer() {
    // des gouttes dans chaque bras, d'autant plus nombreuses que le bras est gros
    const V = [...Z.b.values()].filter((b) => !b.mort && vif(b)),
      n = Z.W > 400 ? 260 : 170,
      tot = V.reduce((s, b) => s + Math.pow(b.c, 0.7), 0) || 1;
    Z.gouttes = [];
    V.forEach((b) => {
      const k = Math.max(1, Math.round((n * Math.pow(b.c, 0.7)) / tot));
      for (let i = 0; i < k; i++)
        Z.gouttes.push({b, t: Math.random(), u: 0.1 + 0.8 * Math.random(), v: 0.1 + 0.13 * Math.random(), r: 0.7 + 0.9 * Math.random()});
    });
  }
  function image(t) {
    Z.raf = 0;
    if (!cv || !cv.isConnected || !Z.vu) return;
    const f = avancement(t),
      d = Z.dpr,
      dt = Math.min(0.05, Z.der ? (t - Z.der) / 1000 : 0.016),
      bouge = f < 1;
    Z.der = t;
    if (bouge || Z.sale) {
      if (!Z.fond) Z.fond = document.createElement('canvas');
      if (Z.fond.width !== cv.width || Z.fond.height !== cv.height) {
        Z.fond.width = cv.width;
        Z.fond.height = cv.height;
      }
      const c = Z.fond.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      c.setTransform(d, 0, 0, d, 0, 0);
      lit(c, f);
      Z.sale = bouge;
      if (!bouge)
        Z.b.forEach((b, id) => {
          if (b.mort) Z.b.delete(id);
        });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(Z.fond, 0, 0);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const x0 = 5,
      x1 = Z.W - 5,
      m = (x0 + x1) / 2;
    ctx.fillStyle = '#fff';
    Z.gouttes.forEach((g) => {
      g.t += g.v * dt;
      if (g.t > 1) {
        g.t -= 1;
        g.u = 0.1 + 0.8 * Math.random();
      }
      const e = g.b.etat(f),
        s = g.t,
        i = 1 - s,
        a = e.g + e.tg * g.u,
        z = e.d + e.td * g.u,
        k0 = i * i * i,
        k1 = 3 * i * i * s,
        k2 = 3 * i * s * s,
        k3 = s * s * s,
        x = k0 * x0 + (k1 + k2) * m + k3 * x1,
        y = (k0 + k1) * a + (k2 + k3) * z;
      ctx.globalAlpha = 0.85 * Math.min(1, s * 5, (1 - s) * 5) * e.a;
      ctx.beginPath();
      ctx.arc(x, y, g.r, 0, 7);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if ((!NEO.reduit && performance.now() - Z.eveil < 20000) || bouge) Z.raf = requestAnimationFrame(image);
    else Z.der = 0;
  }
  function reveiller() {
    Z.eveil = performance.now();
    if (!Z.raf && Z.vu && !document.hidden) {
      Z.der = 0;
      Z.raf = requestAnimationFrame(image);
    }
  }

  /* ---------- les noms : de vrais boutons, qui glissent avec les bras ---------- */
  const parS = (s, r) => (r.f[s] || 0) / 100;
  function etiquettes() {
    const vus = new Set(),
      poser = (cote, x, v, note) => {
        const id = 'f' + cote + x.k;
        vus.add(id);
        let e = noms.querySelector('[data-id="' + CSS.escape(id) + '"]');
        const nv = !e;
        if (nv) {
          e = document.createElement('button');
          e.type = 'button';
          e.className = 'v-nom v-' + cote;
          e.dataset.id = id;
          e.dataset.act = 'v-' + cote;
          e.dataset.k = x.k;
          noms.appendChild(e);
        }
        e.style.height = x.s + 'px';
        e.style.transform = 'translate3d(0,' + (x.c - x.s / 2).toFixed(1) + 'px,0)';
        e.innerHTML =
          '<b>' + esc(x.nom) + '</b><span>' + P(v, {rond: Math.abs(v) >= 100}) + (note ? ' <i>' + note + '</i>' : '') + '</span>';
        const on = cote === 'g' ? Z.src === x.k : F.choisi(Z.dim === 'an' ? 'per' : Z.dim, Z.dim === 'an' ? C.aPer(x.k) : x.k);
        e.classList.toggle('on', on);
        e.classList.toggle('loin', cote === 'g' ? !!Z.src && !on : !!Z.src && !v);
        e.setAttribute('aria-pressed', String(on));
        e.disabled = cote === 'd' && x.k === '>';
        if (nv) {
          e.style.opacity = '0';
          e.getBoundingClientRect();
          e.style.opacity = '';
        }
      };
    const pc = (v) => (Z.tot ? ((v * 100) / Z.tot < 1 ? '< 1' : Math.round((v * 100) / Z.tot)) + ' %' : '');
    Z.g.forEach((x) => poser('g', x, x.v / 100, pc(x.v)));
    Z.d.forEach((x) => poser('d', x, Z.src ? parS(Z.src, x) : x.v / 100, ''));
    [...noms.children].forEach((e) => {
      if (!vus.has(e.dataset.id)) e.remove();
    });
  }

  /* ---------- ce qu'il raconte ---------- */
  function phrase() {
    const S = F.etat(),
      su = C.sujet(S, false),
      per = S.per[0] ? S.per[0].nom : '',
      s = Z.src && Z.g.find((x) => x.k === Z.src),
      prem = Z.g[0];
    if (!prem) return "Rien n'est parti avec cette sélection.";
    const ou = (x) =>
        Z.d
          .filter((r) => r.k !== '=' && r.k !== '+' && r.f[x])
          .sort((p, q) => q.f[x] - p.f[x])
          .slice(0, 2)
          .map((r) => '<b>' + esc(r.nom) + '</b> ' + P(parS(x, r), {rond: 1}))
          .join(', '),
      reste = (x) => {
        const r = Z.d.find((y) => y.k === '=');
        return r && r.f[x] ? ' Il en reste ' + P(r.f[x] / 100, {rond: 1}) + ' sur ton compte.' : '';
      };
    if (s) return '<b>' + esc(s.nom) + '</b>, ' + P(s.v / 100, {rond: 1}) + ' : surtout ' + ou(s.k) + '.' + reste(s.k);
    if (Z.recu) return 'Ce que cet argent est devenu : surtout ' + ou(prem.k) + '.' + reste(prem.k);
    const pc = Math.round((prem.v / Z.tot) * 100);
    return (
      (su || per ? 'Ce qui a payé ' + (su ? 'tes dépenses ' + esc(su) : 'ce que tu as sorti ' + esc(per)) : 'Ce qui a tout payé') +
      ' : ' +
      (pc >= 100 ? 'uniquement ' : "d'abord ") +
      '<b>' +
      esc(prem.nom.toLowerCase()) +
      '</b>' +
      (pc >= 100 ? '' : ', ' + pc + ' %') +
      '.'
    );
  }
  // tout ce qui est entré n'est pas gagné : ta paye et tes aides d'un côté, tes autres comptes, les prêts et ce qu'on t'a rendu de l'autre
  function dArrive(R, rendu, cpt) {
    const e = P,
      L = [
        [R.recu, "de payes, d'aides et de virements reçus"],
        [B().r2(R.entre + cpt / 100), 'venus de tes autres comptes'],
        [R.prets, 'prêtés'],
        [rendu / 100, "qu'on t'a rendus"]
      ],
      la = B().r2(Z.tot / 100 - B().sum(L, (x) => x[0]));
    if (la > 0.004) L.push([la, 'déjà là au départ']);
    const T = L.filter((x) => x[0] > 0.004).map((x) => e(x[0]) + ' ' + x[1]);
    return T.length > 1 ? T.slice(0, -1).join(', ') + ' et ' + T[T.length - 1] : T.join('');
  }
  function balance() {
    // l'équation, au centime, seulement quand rien n'est filtré
    if (F.actif() || !Z.reste) return '';
    const X = NEO.base(NEO.M),
      R = NEO.bilan(X.L),
      e = P,
      sorti = Z.tot - Z.reste,
      dep = Math.round(R.dep * 100),
      pd = Math.round((R.projets + R.dettes) * 100),
      cpt = (Z.d.find((x) => x.k === '>') || {v: 0}).v,
      rendu = sorti - dep - pd - cpt;
    return (
      '<div class="v-eq"><div><span>Arrivé</span><b>' +
      e(Z.tot / 100) +
      '</b></div><div><span>Parti</span><b><i>=</i> ' +
      e(sorti / 100) +
      '</b></div><div><span>Encore là</span><b><i>+</i> ' +
      e(Z.reste / 100) +
      '</b></div></div><p class="n-note">Arrivé : ' +
      dArrive(R, Math.max(0, rendu), cpt) +
      '.</p><p class="n-note">Parti : ' +
      e(dep / 100) +
      ' de dépenses' +
      (pd ? ', ' + e(pd / 100) + ' de projets et dettes' : '') +
      (cpt ? ', ' + e(cpt / 100) + ' vers tes autres comptes' : '') +
      (rendu > 0 ? ', et ' + e(rendu / 100) + " qu'on t'a rendus ensuite" : '') +
      '.</p>'
    );
  }
  const jours = (a) => {
    const b = B(),
      k = Math.round(Math.abs(a));
    return b.plural(k, 'jour');
  };
  // l'âge de ton argent, mois par mois ; un mois où rien n'est encore sorti n'en a pas
  const ages = (M) => {
    const X = NEO.base(M);
    return M.months
      .filter((m) => m <= M.cur)
      .map((m) => ({m, a: NEO.ageArgent(X.mois[m] || [])}))
      .filter((x) => x.a != null);
  };
  function vieil() {
    const M = NEO.M,
      b = B(),
      A = ages(M);
    if (A.length < 3) return '';
    const c = A[A.length - 1],
      y = A.find((x) => x.m === +c.m.slice(0, 4) - 1 + c.m.slice(4)),
      p = F.etat().per[0],
      on = p && p.un ? p.a.slice(0, 7) : c.m,
      z = A.find((x) => x.m === on) || c;
    const dit = (a) => (a < -0.5 ? jours(a) + " avant d'arriver" : a < 0.5 ? 'le jour même' : jours(a));
    const phrase =
      z.a < -0.5
        ? 'dépensé en moyenne ' + jours(z.a) + " avant d'arriver : tu étais à découvert"
        : z.a < 0.5
          ? 'dépensé le jour où il arrive'
          : 'il a dormi ' + jours(z.a) + " avant d'être dépensé";
    return (
      '<div class="v-age"><h3>L\'âge de ton argent</h3><p class="v-gros">' +
      (z.a < 0.5 ? '0 jour' : jours(z.a)) +
      '</p><p class="n-note">' +
      maj(b.fml(z.m)) +
      (z.m === M.cur ? ", pour l'instant" : '') +
      ' : ' +
      phrase +
      '.' +
      (z === c && y ? ' Il y a un an : ' + dit(y.a) + '.' : '') +
      " Plus il est vieux, plus tu as d'avance : 30 jours, c'est un mois entier devant toi.</p>" +
      NEO.graphe({
        t: 'mois',
        jours: 1,
        L: A.map((x) => ({
          m: x.m,
          v: Math.max(0, Math.round(x.a)),
          on: x.m === z.m,
          enCours: x.m === M.cur,
          dit: x.a < -0.5 ? jours(x.a) + ' de retard' : null,
          act: () => F.basculer('per', C.mPer(x.m))
        }))
      }) +
      '</div>'
    );
  }
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- le module ---------- */
  NEO.module('explorer', {
    id: 'fleuve',
    ordre: 30,
    haut: 900,
    cadran: {
      nom: 'Le fleuve de ton argent',
      signe: '<path d="M3 7c4 0 5 3 9 3s5-3 9-3M3 12c4 0 5 3 9 3s5-3 9-3M3 17c4 0 5 3 9 3s5-3 9-3"/>',
      lire(M) {
        // le premier du mois, avant tout paiement : le dernier mois connu, et son nom
        const x = ages(M).pop();
        return x
          ? [
              x.a < 0.5 ? '0 jour' : jours(x.a),
              "chez toi, avant d'être dépensé" + (x.m === M.cur ? '' : ', en ' + B().MOISL[+x.m.slice(5) - 1])
            ]
          : null;
      }
    },
    rendre: (el) => {
      if (!el._pret) {
        el._pret = true;
        el.innerHTML = NEO.bloc(
          'Le fleuve',
          '<span id="v-note"></span>',
          '<div class="v-zone" id="v-zone"><canvas aria-hidden="true"></canvas><div class="v-noms" role="group" aria-label="Sources et dépenses"></div></div><div id="v-bal"></div><div id="v-age"></div><p class="d-source">Règle : l\'euro arrivé le premier est dépensé le premier.</p>'
        );
        zone = $('v-zone');
        cv = zone.querySelector('canvas');
        ctx = cv.getContext('2d');
        noms = zone.querySelector('.v-noms');
        new IntersectionObserver(
          (L) => {
            Z.vu = L[0].isIntersecting;
            if (Z.vu) reveiller();
          },
          {rootMargin: '80px 0px'}
        ).observe(zone);
        cv.addEventListener('click', toucher);
        zone.addEventListener('pointermove', (ev) => {
          if (ev.pointerType === 'mouse') cv.style.cursor = brasA(ev) ? 'pointer' : '';
        });
      }
      tout();
    }
  });
  function brasA(ev) {
    const r = cv.getBoundingClientRect(),
      x = ev.clientX - r.left,
      y = ev.clientY - r.top,
      s = bor((x - 5) / (Z.W - 10), 0, 1);
    let t = s;
    for (let i = 0; i < 6; i++) {
      const u = 1 - t,
        X = 1.5 * u * u * t + 1.5 * u * t * t + t * t * t;
      t = bor(t + (s - X) / Math.max(0.2, 1.5 * u * u + 1.5 * t * t + 0.001), 0, 1);
    }
    const u = 1 - t,
      a = u * u * u + 3 * u * u * t;
    let R = null;
    Z.b.forEach((b) => {
      if (b.mort) return;
      const h = b.vers.g * a + b.vers.d * (1 - a),
        e = b.vers.tg;
      if (y >= h - 3 && y <= h + e + 3 && (!R || b.c > R.c)) R = b;
    });
    return R;
  }
  function toucher(ev) {
    const b = brasA(ev);
    if (!b) {
      if (Z.src) choisir(null);
      return;
    }
    if (Z.src === b.s.k) {
      choisir(null);
      return;
    }
    choisir(b.s.k);
  }
  function choisir(s) {
    Z.src = s;
    Z.sale = true;
    semer();
    etiquettes();
    $('v-note').innerHTML = phrase();
    reveiller();
  }
  function tout() {
    if (!zone || !zone.isConnected || !zone.clientWidth) return;
    ranger();
    $('v-note').innerHTML = phrase();
    $('v-bal').innerHTML = balance();
    $('v-age').innerHTML = vieil();
  }
  Object.assign(NEO.ACTES, {
    'v-g': (b) => choisir(Z.src === b.dataset.k ? null : b.dataset.k),
    'v-d': (b) => {
      const k = b.dataset.k;
      if (k === '=') {
        restes();
        return;
      }
      if (k === '+') {
        petits();
        return;
      }
      if (Z.dim === 'an') F.basculer('per', C.aPer(k));
      else if (Z.recu) {
        F.poser('sens', null);
        F.basculer(Z.dim, k);
      } else F.basculer(Z.dim, k);
    },
    'v-petit': (b) => {
      const k = b.dataset.k;
      NEO.fermer(() => F.basculer(Z.dim, k));
    }
  });
  function restes() {
    // d'où vient l'argent qui est encore sur le compte
    const G = NEO.livre(),
      b = B();
    NEO.feuille({
      id: 'v-restes',
      titre: P(G.solde / 100) + ' encore là',
      html:
        '<p class="n-note">L\'argent que tu as aujourd\'hui, et le jour où il est arrivé.</p><div class="n-liste">' +
        G.restes
          .map((l) =>
            NEO.ligne(esc(SO[l.s][0]), P(l.c / 100), {
              puce: SO[l.s][1],
              sous: 'arrivé ' + esc(b.fjj(H.iso(l.j))) + ' ' + H.iso(l.j).slice(0, 4)
            })
          )
          .join('') +
        '</div>'
    });
  }
  function petits() {
    const r = Z.d.find((x) => x.k === '+');
    if (!r) return;
    NEO.feuille({
      id: 'v-petits',
      titre: r.nom,
      html:
        '<div class="n-liste">' +
        r.petits
          .slice(0, 60)
          .map((x) => NEO.ligne(esc(x.nom), P(x.v / 100), {puce: x.teinte, act: 'v-petit', data: ' data-k="' + esc(x.k) + '"'}))
          .join('') +
        '</div>' +
        (r.petits.length > 60 ? '<p class="n-note">Et ' + (r.petits.length - 60) + ' autres, plus petits.</p>' : '')
    });
  }
  // pour une fiche : l'argent qui a payé cette opération
  NEO.payePar = (i) => {
    const b = B(),
      X = NEO.base(NEO.M).L[i],
      L = (NEO.livre().parts[i] || []).filter((p) => p.c > 0).sort((x, y) => y.c - x.c);
    if (!X || X.v >= 0 || !L.length) return '';
    return L.slice(0, 4)
      .map((p) => {
        const d = X.j - p.j;
        return (
          esc(SO[p.s][0]) +
          (p.s === 'depart' || p.s === 'avenir' || p.s === 'annule'
            ? ''
            : ' ' + (d === 0 ? 'du jour même' : d > 0 ? 'du ' + esc(b.fj(H.iso(p.j))) : 'arrivé ' + jours(d) + ' plus tard')) +
          (L.length > 1 ? ' (' + P(p.c / 100) + ')' : '')
        );
      })
      .join(', ');
  };
  F.sur(() => {
    const z = $('b-fleuve');
    if (!z || !z._pret) return;
    if (z._vu !== false && NEO.espace === 'explorer') tout();
    else z._sale = true;
  });
  document.addEventListener('visibilitychange', reveiller);
  let att = 0;
  addEventListener('resize', () => {
    clearTimeout(att);
    att = setTimeout(() => {
      if (zone && zone.isConnected && zone.clientWidth && NEO.M && zone.clientWidth !== Z.W) tout();
    }, 180);
  });
  NEO.fleuve = {Z, flux, choisir, tout};
})();
