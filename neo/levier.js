'use strict';
/* Le levier salaire : tu tournes la manette en laiton d'un vieil ascenseur, le salaire d'embauche change, et ta ville de 2034 monte.
   La courbe est celle de tout le site (B.simuler) : même hypothèse, mêmes dates, un seul chiffre bouge. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    A = () => window.BUDGET_PLUS_API,
    AP = () => window.APPELS,
    $ = (id) => document.getElementById(id);
  if (!NEO || !window.APPELS) return;
  const P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    M = () => NEO.M,
    esc = (t) => B().esc(t),
    bor = (v, a, z) => Math.max(a, Math.min(z, v)),
    NB = '\u00a0';
  const LO = 1600,
    HI = 2800,
    PAS = 10,
    AM = (110 * Math.PI) / 180,
    HAUT = 110000,
    angle = (v) => ((bor(v, LO, HI) - LO) / (HI - LO)) * 2 * AM - AM,
    sig = (v) => (v > 0 ? '+' : '\u2212');
  let NET = null,
    VIE = null,
    mois = null,
    L = null,
    cache = null,
    G = null,
    RAF = 0,
    T = null,
    OBS = null;

  /* ---------- les chiffres ---------- */
  const base = () => B().simDefaut(M()),
    hypo = () => B().n(base().embauche) || 2000;
  function serie(v, vie) {
    // le salaire ne change que les mois d'après l'embauche, en ligne droite : deux calculs complets suffisent pour toutes les positions
    const h = vie != null ? vie : VIE != null ? VIE : B().n(base().hausse);
    if (!cache || cache.M !== M()) cache = {M: M(), S: {}};
    const c =
        cache.S[h] ||
        (cache.S[h] = (() => {
          const f = (x) => B().simuler(M(), Object.assign(base(), {embauche: x, hausse: h})).traj,
            a = f(LO),
            z = f(HI);
          return {m: a.months, a: a.A, z: z.A, hire: a.hireM};
        })()),
      k = (v - LO) / (HI - LO);
    return {m: c.m, A: c.a.map((x, i) => B().r2(x + (c.z[i] - x) * k)), hire: c.hire};
  }
  const fin = (v, vie) => {
      const s = serie(v, vie);
      return s.A[s.A.length - 1];
    },
    brutAn = (v) => A().brutAn(v),
    parEuro = () => B().r2((fin(HI) - fin(LO)) / (HI - LO));
  const atteint = (s, v) => {
    const i = s.m.findIndex((m, k) => m >= s.hire && s.A[k] >= v);
    return i < 0 ? null : s.m[i];
  };
  function reperes() {
    // les salaires qui comptent, avec d'où ils viennent
    const dix = (brut) => Math.round(A().netVerse(brut * 12) / 10) * 10,
      ic = A().SYNTEC && A().SYNTEC.ic[1],
      j = (M().D.veille || []).find((v) => /salaire-junior/.test(v.id)),
      d = (j && j.donnees) || {},
      bas = B().n(d.brut_bas),
      haut = B().n(d.brut_haut),
      R = [];
    if (ic)
      R.push({v: dix(ic[1]), t: 'Minimum cadre débutant', s: 'Convention Syntec, position 1.2 : ' + B().eur0(ic[1]) + ' brut par mois'});
    R.push({v: hypo(), t: 'Hypothèse de ta page', s: 'Le salaire que je suppose partout, en attendant ta vraie offre'});
    if (bas && haut)
      R.push(
        {
          v: dix(bas),
          t: 'Marché junior, bas',
          s: "Repère national pour 0 à 2 ans d'expérience : " + B().eur0(bas) + ' brut par mois',
          u: j.lien
        },
        {v: dix(haut), t: 'Marché junior, haut', s: 'Même source, haut de la fourchette : ' + B().eur0(haut) + ' brut par mois', u: j.lien}
      );
    R.push({v: 2400, t: 'Ta cible', s: "Celle de ton dossier d'embauche"});
    return R.sort((a, b) => a.v - b.v);
  }

  /* ---------- le cadran, peint une fois ---------- */
  function cadran() {
    const S = 1024,
      cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const c = cv.getContext('2d'),
      u = S / 1.76,
      O = S / 2,
      pt = (t, r) => [O + Math.sin(t) * r * u, O - Math.cos(t) * r * u],
      arc = (a, z, r, l, col) => {
        c.beginPath();
        c.arc(O, O, r * u, a - Math.PI / 2, z - Math.PI / 2);
        c.lineWidth = l * u;
        c.strokeStyle = col;
        c.stroke();
      };
    const g = c.createRadialGradient(O * 0.8, O * 0.7, 40, O, O, S * 0.52);
    g.addColorStop(0, '#fbf5e4');
    g.addColorStop(0.7, '#f1e6cb');
    g.addColorStop(1, '#d9c69d');
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    const R = reperes(),
      mini = R.find((x) => /Minimum/.test(x.t)),
      bas = R.find((x) => /bas$/.test(x.t)),
      haut = R.find((x) => /haut$/.test(x.t));
    if (mini) arc(angle(LO), angle(mini.v), 0.822, 0.055, '#a8331f');
    if (bas && haut) arc(angle(bas.v), angle(haut.v), 0.822, 0.055, '#1d7a58');
    arc(-AM, AM, 0.79, 0.006, '#2a1a10');
    arc(-AM, AM, 0.855, 0.006, '#2a1a10');
    c.strokeStyle = '#2a1a10';
    c.fillStyle = '#22140c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let v = LO; v <= HI; v += 20) {
      const t = angle(v),
        k = v % 200 === 0 ? 0.745 : v % 100 === 0 ? 0.762 : 0.777,
        a = pt(t, k),
        z = pt(t, v % 100 === 0 ? 0.855 : 0.79);
      c.lineWidth = v % 100 === 0 ? 6 : 3;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(z[0], z[1]);
      c.stroke();
    }
    const pol = getComputedStyle(document.documentElement).getPropertyValue('--titre') || 'sans-serif';
    c.font = '700 58px ' + pol;
    for (let v = LO; v <= HI; v += 200) {
      const q = pt(angle(v), 0.632);
      c.fillText(v.toLocaleString('fr-FR'), q[0], q[1]);
    }
    const courbe = (t, a0, r, f, col) => {
      c.font = f;
      c.fillStyle = col;
      const l = [...t].map((x) => c.measureText(x).width + 5),
        tot = l.reduce((x, y) => x + y, 0),
        R = r * u;
      let a = a0 - tot / 2 / R;
      [...t].forEach((x, i) => {
        a += l[i] / 2 / R;
        c.save();
        c.translate(O + Math.sin(a) * R, O - Math.cos(a) * R);
        c.rotate(a);
        c.fillText(x, 0, 0);
        c.restore();
        a += l[i] / 2 / R;
      });
    };
    [
      [LO, 1950, 'BAS'],
      [1950, 2300, 'MILIEU'],
      [2300, HI, 'TOIT']
    ].forEach((s, i) => {
      const a = angle(s[0]),
        z = angle(s[1]);
      if (i) {
        const p = pt(a, 0.3),
          q = pt(a, 0.52);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.lineTo(q[0], q[1]);
        c.stroke();
      }
      courbe(s[2], (a + z) / 2, 0.415, '700 54px ' + pol, '#7a1f12');
    });
    arc(-AM, AM, 0.3, 0.005, '#2a1a10');
    arc(-AM, AM, 0.52, 0.005, '#2a1a10');
    c.fillStyle = '#22140c';
    c.font = '700 46px ' + pol;
    c.fillText('VERSÉ PAR MOIS', O, O + 0.5 * u);
    c.font = '600 34px ' + pol;
    c.fillText("à l'embauche, en euros", O, O + 0.6 * u);
    const h = angle(hypo()),
      q = pt(h, 0.7),
      a = pt(h - 0.035, 0.748),
      z = pt(h + 0.035, 0.748);
    c.fillStyle = '#a8331f';
    c.beginPath();
    c.moveTo(q[0], q[1]);
    c.lineTo(a[0], a[1]);
    c.lineTo(z[0], z[1]);
    c.fill();
    return cv;
  }
  // la lumière du moment : le jour, le soir ou la lampe
  function lumiere(E) {
    const hs = window.ASTRES ? window.ASTRES.soleil(Date.now(), 16.25, -61.55).el : 40,
      n = bor((4 - hs) / 11, 0, 1),
      c = window.MATIERES
        ? window.MATIERES.teintes(hs)
        : [
            [0.2, 0.45, 0.78],
            [0.72, 0.86, 0.95],
            [1, 0.95, 0.85]
          ];
    E.nuit = n;
    E.teintes = [c[0], c[1]];
    E.lumiere = [-0.5, 0.78, 0.74];
    E.lampe = [1.02 + 0.1 * n, 0.95 - 0.2 * n, 0.84 - 0.42 * n];
  }

  /* ---------- la manette ---------- */
  function monter(z) {
    const cv = z.querySelector('#lv-gl'),
      w = Math.round(cv.clientWidth),
      d = Math.min(window.devicePixelRatio || 1, 2);
    G = {cv, w, d, ech: 1, a: angle(NET), va: 0, E: {angle: angle(NET), px: 0, py: 0}, passe: 0, vu: true};
    lumiere(G.E);
    cv.width = cv.height = Math.round(w * d);
    G.face = cadran();
    try {
      G.t = window.MANETTE ? window.MANETTE.creer(cv, G.face) : null;
    } catch (e) {
      G.t = null;
    }
    if (!G.t) {
      if (cv.getContext && !cv.getContext('2d')) {
        const n = cv.cloneNode(false);
        cv.replaceWith(n);
        G.cv = n;
      }
    } else {
      G.t.revenu = () => {
        G.passe = 0;
        lancer();
      };
      const t0 = performance.now();
      G.t.dessiner(G.E, 0);
      G.t.lire();
      G.lent = performance.now() - t0 > 45;
    }
    if (document.fonts && document.fonts.status !== 'loaded')
      document.fonts.ready.then(() => {
        if (!G || G.cv !== $('lv-gl')) return;
        G.face = cadran();
        if (G.t) G.t.face(G.face);
        G.passe = 0;
        lancer();
      });
    prise();
    lancer();
  }
  function taille(k) {
    const n = Math.round(G.w * G.d * k);
    if (G.cv.width !== n) {
      G.cv.width = G.cv.height = n;
      G.passe = 0;
    }
  }
  function image() {
    // le levier suit la consigne comme une pièce lourde ; à l'arrêt, l'image s'affine puis tout s'arrête
    RAF = 0;
    if (!G || !G.cv.isConnected) return;
    if (!G.vu) return;
    const but = angle(NET);
    if (NEO.reduit) {
      G.a = but;
      G.va = 0;
    } else {
      const t = performance.now();
      let dt = Math.min(0.12, G.t0 ? (t - G.t0) / 1000 : 0.016);
      G.t0 = t;
      for (; dt > 0; dt -= 0.008) {
        const h = Math.min(0.008, dt);
        G.va += ((but - G.a) * 190 - G.va * 19) * h;
        G.a += G.va * h;
      }
    }
    const bouge = Math.abs(but - G.a) > 0.0008 || Math.abs(G.va) > 0.01;
    if (!bouge) {
      G.a = but;
      G.va = 0;
      G.t0 = 0;
    }
    G.E.angle = G.a;
    G.E.px = G.a / AM;
    if (bouge || G.vue !== G.a) G.passe = 0;
    G.vue = G.a;
    if (G.t && !G.t.perdue()) {
      taille(bouge && G.lent ? 0.55 : 1);
      G.t.dessiner(G.E, G.passe);
      G.passe++;
    } else {
      plat();
      G.passe = 99;
    }
    prise();
    ville();
    if (bouge || (G.t && G.passe < (NEO.reduit || G.lent ? 4 : G.t.PASSES))) RAF = requestAnimationFrame(image);
  }
  function lancer() {
    if (!RAF && G) RAF = requestAnimationFrame(image);
  }
  function prise() {
    // la zone à saisir suit la poignée
    const p = $('lv-prise');
    if (!p || !G) return;
    const q = G.t
      ? window.MANETTE.projeter(G.E, [Math.sin(G.a) * 1.46, Math.cos(G.a) * 1.46, 0.155], G.w, G.w)
      : [G.w / 2 + (Math.sin(G.a) * 1.46 * G.w) / 3.5, G.w * 0.53 - (Math.cos(G.a) * 1.46 * G.w) / 3.5];
    p.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)';
  }
  function plat() {
    // sans 3D : le même cadran, dessiné à plat
    const c = G.cv.getContext('2d'),
      W = G.cv.width,
      u = W / 3.5,
      O = W / 2;
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, W);
    c.translate(0, W * 0.03);
    const or = (r) => {
      const g = c.createLinearGradient(O - r, O - r, O + r * 0.6, O + r);
      ['#fff1b8', '#e8b650', '#8a5716', '#f0c662', '#6d4110'].forEach((x, i) => g.addColorStop(i / 4, x));
      return g;
    };
    c.fillStyle = or(u * 0.4);
    c.beginPath();
    c.moveTo(O - u * 0.2, O + u * 0.9);
    c.lineTo(O + u * 0.2, O + u * 0.9);
    c.lineTo(O + u * 0.32, W);
    c.lineTo(O - u * 0.32, W);
    c.fill();
    c.fillStyle = or(u);
    c.beginPath();
    c.arc(O, O, u * 1.03, 0, 7);
    c.fill();
    c.save();
    c.beginPath();
    c.arc(O, O, u * 0.87, 0, 7);
    c.clip();
    c.drawImage(G.face, O - u * 0.88, O - u * 0.88, u * 1.76, u * 1.76);
    c.restore();
    c.save();
    c.translate(O, O);
    c.rotate(G.a);
    c.shadowColor = 'rgba(40,20,5,.5)';
    c.shadowBlur = u * 0.06;
    c.shadowOffsetY = u * 0.04;
    c.fillStyle = '#d9a441';
    c.beginPath();
    c.rect(-u * 0.03, -u * 0.51, u * 0.06, u * 0.51);
    c.rect(-u * 0.026, -u * 1.34, u * 0.052, u * 0.59);
    c.fill();
    c.lineWidth = u * 0.042;
    c.strokeStyle = '#d9a441';
    c.beginPath();
    c.arc(0, -u * 0.632, u * 0.146, 0, 7);
    c.stroke();
    c.fillStyle = '#5b2413';
    c.beginPath();
    c.ellipse(0, -u * 1.53, u * 0.085, u * 0.18, 0, 0, 7);
    c.fill();
    c.fillStyle = or(u * 0.2);
    c.beginPath();
    c.arc(0, 0, u * 0.165, 0, 7);
    c.fill();
    c.restore();
  }

  /* ---------- ta ville de 2034 : une tour par mois, sa hauteur est ton argent ce mois-là ---------- */
  const X = (i, n, W) => 6 + ((W - 12) * i) / (n - 1),
    Yv = (v, H) => H - 24 - ((H - 40) * bor(v, -4000, HAUT)) / HAUT,
    // toujours les mêmes fenêtres allumées au même endroit
    grain = (n) => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
  function ville() {
    const cv = $('lv-toile');
    if (!cv || !L) return;
    const W = cv.clientWidth,
      H = cv.clientHeight,
      d = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * d)) {
      cv.width = Math.round(W * d);
      cv.height = Math.round(H * d);
    }
    const c = cv.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, W, H);
    const s = serie(LO + (G ? (G.a + AM) / 2 / AM : 0) * (HI - LO)),
      r = serie(hypo(), B().n(base().hausse)),
      n = s.A.length,
      rue = Yv(0, H),
      pas = (W - 12) / (n - 1),
      l = Math.max(1.6, pas - (pas > 5 ? 1.4 : 0.9)),
      k = mois == null ? n - 1 : mois,
      y = s.A.map((v) => Yv(v, H));
    c.font = '500 14px ' + (getComputedStyle(cv).fontFamily || 'sans-serif');
    c.textBaseline = 'middle';
    for (let v = 20000; v <= 100000; v += 20000) {
      const q = Math.round(Yv(v, H)) + 0.5;
      c.strokeStyle = 'rgba(222,217,244,.16)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, q);
      c.lineTo(W, q);
      c.stroke();
      c.fillStyle = '#cecadc';
      if (!document.documentElement.classList.contains('n-discret')) c.fillText(B().eur0(v), 4, q - 10);
    }
    // les tours : un seul tracé par couleur
    const g = c.createLinearGradient(0, Yv(HAUT * 0.75, H), 0, rue);
    g.addColorStop(0, '#a99bff');
    g.addColorStop(0.55, '#6f5fd6');
    g.addColorStop(1, '#3f3390');
    const tour = (i) => c.rect(X(i, n, W) - l / 2, Math.min(y[i], rue - 1), l, Math.max(1, Math.abs(rue - y[i])));
    c.fillStyle = g;
    c.beginPath();
    y.forEach((q, i) => q <= rue && i !== k && tour(i));
    c.fill();
    // les fenêtres allumées
    c.fillStyle = 'rgba(255,222,160,.62)';
    c.beginPath();
    y.forEach((q, i) => {
      for (let f = 0, h = q + 4; h < rue - 3; h += 7, f++)
        if (grain(i * 57 + f) > 0.52) c.rect(X(i, n, W) - Math.min(1.1, l * 0.3), h, Math.min(2.2, l * 0.6), 2.4);
    });
    c.fill();
    // sous zéro : le sous-sol
    c.fillStyle = '#ff8d78';
    c.beginPath();
    y.forEach((q, i) => q > rue && c.rect(X(i, n, W) - l / 2, rue, l, Math.max(2, q - rue)));
    c.fill();
    // la tour du mois regardé
    c.fillStyle = '#ffc766';
    c.beginPath();
    c.rect(X(k, n, W) - Math.max(l, 3) / 2, Math.min(y[k], rue - 1), Math.max(l, 3), Math.max(1, Math.abs(rue - y[k])));
    c.fill();
    c.fillStyle = 'rgba(222,217,244,.75)';
    c.fillRect(0, rue, W, 1.4);
    // l'hypothèse de la page
    c.strokeStyle = '#ffd36a';
    c.lineWidth = 2;
    c.setLineDash([5, 5]);
    c.beginPath();
    r.A.forEach((v, i) => (i ? c.lineTo(X(i, n, W), Yv(v, H)) : c.moveTo(X(0, n, W), Yv(v, H))));
    c.stroke();
    c.setLineDash([]);
    const he = s.m.indexOf(s.hire);
    if (he > 0) {
      const x = Math.round(X(he, n, W)) + 0.5;
      c.strokeStyle = 'rgba(255,255,255,.55)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, H - 24);
      c.lineTo(x, H * 0.52);
      c.stroke();
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.fillText('embauche', x, H * 0.52 - 11);
    }
    c.fillStyle = '#ebe8f7';
    c.textAlign = 'center';
    const saut = W < 420 ? 2 : 1;
    s.m.forEach((m, i) => {
      if (m.slice(5) === '01' && (+m.slice(0, 4) - 2027) % saut === 0) c.fillText(m.slice(0, 4), Math.max(20, X(i, n, W)), H - 10);
    });
    c.textAlign = 'left';
    const b = $('lv-tete');
    if (b) b.style.transform = 'translate(' + bor(X(k, n, W), 9, W - 9).toFixed(1) + 'px,' + Math.min(y[k], rue).toFixed(1) + 'px)';
  }

  /* ---------- ce qui se lit ---------- */
  // le salaire d'embauche ne change rien aux mois d'avant : le creux qui le précède reste à passer
  function creux() {
    const r = NEO.creux && NEO.creux.phrase();
    return r
      ? '<button type="button" class="l-creux" data-act="creux">' +
          NEO.svg('<path d="M12 4l9 16H3zM12 10v4M12 17v.1"/>', 20) +
          '<span>' +
          r.t +
          '</span>' +
          NEO.svg('<path d="M9 6l6 6-6 6"/>', 18) +
          '</button>'
      : '';
  }
  function dire() {
    const v = NET,
      s = serie(v),
      r = serie(hypo(), B().n(base().hausse)),
      n = s.A.length,
      f = s.A[n - 1],
      e = B().r2(f - r.A[n - 1]),
      z = $('lv-cad'),
      b = B();
    $('lv-net').innerHTML = P0(v);
    $('lv-brut').innerHTML = 'versés par mois<br>' + P0(brutAn(v)) + ' brut par an';
    $('lv-fin').innerHTML = P0(f);
    $('lv-ec').innerHTML =
      Math.abs(e) < 0.5
        ? "C'est l'hypothèse de toute ta page"
        : '<b class="' + (e > 0 ? 'plus' : 'moins') + '">' + sig(e) + P0(Math.abs(e)) + "</b> par rapport à l'hypothèse de ta page";
    z.setAttribute('aria-valuenow', v);
    z.setAttribute('aria-valuetext', b.eur0(v) + ' net par mois, ' + b.eur0(f) + ' fin 2034');
    const k = mois == null ? n - 1 : mois,
      m = s.m[k],
      q = b.r2(s.A[k] - r.A[k]),
      zm = $('lv-ville'),
      txt = b.fml(m).replace(/^./, (c) => c.toUpperCase());
    $('lv-mois').innerHTML =
      '<b>' + txt + '</b><span>' + P0(s.A[k]) + (Math.abs(q) >= 0.5 ? ' <small>' + sig(q) + P0(Math.abs(q)) + '</small>' : '') + '</span>';
    zm.setAttribute('aria-valuenow', k);
    zm.setAttribute('aria-valuetext', txt + ' : ' + b.eur0(s.A[k]));
    document.querySelectorAll('#b-levier [data-act="lv-rep"]').forEach((x) => {
      x.classList.toggle('on', +x.dataset.v === v);
      x.setAttribute('aria-pressed', +x.dataset.v === v);
    });
    $('lv-avance').innerHTML = avance(s, r);
    const im = Math.round((brutAn(v) * A().ECO.netBrut - v * 12) / 10) * 10;
    $('lv-impot').innerHTML =
      im > 0
        ? "L'impôt est déjà retiré de ces chiffres : environ " +
          P0(im) +
          ' par an à ce salaire, calculé pour une part, sans enfant compté, avec la réduction de 30' +
          NB +
          '% de Guadeloupe.'
        : "À ce salaire, pas d'impôt sur le revenu à prévoir.";
  }
  function avance(s, r) {
    // chaque palier, et le temps gagné ou perdu
    const b = B(),
      L0 = [5000, 10000, 20000, 30000, 50000, 75000, 100000],
      dit = (m) => (m ? b.MOIS[+m.slice(5) - 1] + ' ' + m.slice(0, 4) : 'après 2034'),
      ec = (a, z) => (+a.slice(0, 4) - +z.slice(0, 4)) * 12 + +a.slice(5) - +z.slice(5);
    return L0.map((v) => {
      const a = atteint(s, v),
        z = atteint(r, v);
      if (!a && !z) return '';
      const e = a && z ? ec(z, a) : null;
      return (
        '<li><b>' +
        P0(v) +
        '</b><span>' +
        dit(a) +
        '</span><em class="' +
        (a && (e == null || e > 0) ? 'plus' : e === 0 ? '' : 'moins') +
        '">' +
        (e == null
          ? a
            ? 'atteint'
            : 'manqué'
          : e === 0
            ? 'comme prévu'
            : b.plural(Math.abs(e), 'mois', 'mois') + (e > 0 ? ' plus tôt' : ' plus tard')) +
        '</em></li>'
      );
    }).join('');
  }
  function regler(v, doux) {
    v = bor(Math.round(v / PAS) * PAS, LO, HI);
    if (doux !== 'rep' && v === NET) return;
    NET = v;
    NEO.ls('levier', v === hypo() ? 0 : v);
    dire();
    lancer();
  }

  /* ---------- la carte du module ---------- */
  function rendre() {
    const b = B(),
      H = hypo();
    if (NET == null) NET = +NEO.ls('levier') || H;
    if (VIE == null) VIE = b.n(base().hausse);
    L = serie(NET);
    const e1 = parEuro(),
      R = reperes(),
      pr = brutAn(NET) + 40,
      VI = [0, 15, 30, 50],
      S0 = AP().SOURCES;
    const src = (k, t) => '<a href="' + esc(S0[k][1]) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>';
    return (
      '<div class="n-carte at-carte lv-carte"><header><h2>Le levier salaire</h2><p class="n-note">Pousse le levier : chaque euro de plus par mois à l\'embauche vaut ' +
      P0(e1) +
      ' de plus fin 2034.</p></header><div class="lv-g"><div class="lv-a"><div class="lv-cad" id="lv-cad" tabindex="0" role="slider" aria-label="Salaire net à l\'embauche" aria-valuemin="' +
      LO +
      '" aria-valuemax="' +
      HI +
      '"><canvas id="lv-gl"></canvas><i class="lv-prise" id="lv-prise"></i></div><div class="lv-lu"><button type="button" data-act="lv-pas" data-k="-10" aria-label="10 € de moins">\u2212</button><p><b id="lv-net"></b><span id="lv-brut"></span></p><button type="button" data-act="lv-pas" data-k="10" aria-label="10 € de plus">+</button></div><div class="lv-rep" role="group" aria-label="Salaires repères">' +
      R.map((x) => '<button type="button" data-act="lv-rep" data-v="' + x.v + '"><b>' + P0(x.v) + '</b>' + esc(x.t) + '</button>').join(
        ''
      ) +
      '</div></div>' +
      '<div class="lv-b"><p class="lv-fin"><b id="lv-fin"></b><span>sur ton compte fin 2034<em id="lv-ec"></em></span></p>' +
      creux() +
      '<div class="lv-ville" id="lv-ville" tabindex="0" role="slider" aria-label="Le mois regardé" aria-valuemin="0" aria-valuemax="' +
      (L.A.length - 1) +
      '"><canvas id="lv-toile"></canvas><i class="lv-tete" id="lv-tete"></i></div><p class="lv-mois" id="lv-mois" aria-live="polite"></p><p class="at-cle"><span><i class="lv-k1"></i>avec ton levier</span><span><i class="lv-k2"></i>l\'hypothèse de ta page</span></p></div>' +
      '<div class="lv-c"><h3>Quand chaque palier est atteint</h3><ul class="lv-av" id="lv-avance"></ul></div><div class="lv-d"><h3>Ton train de vie une fois embauché</h3><p class="n-note">Le vrai piège n\'est pas le salaire, c\'est ce qui augmente avec lui.</p><div class="w-duree at-t" role="group" aria-label="Hausse des dépenses de tous les jours">' +
      VI.map(
        (x) =>
          '<button type="button" data-act="lv-vie" data-v="' +
          x +
          '" aria-pressed="' +
          (x === VIE) +
          '"' +
          (x === VIE ? ' class="on"' : '') +
          '>' +
          (x ? '+' + x + NB + '%' : 'Pareil') +
          '</button>'
      ).join('') +
      '</div><p class="n-note lv-imp" id="lv-impot"></p></div>' +
      '<div class="lv-e"><h3>Comment aller chercher plus</h3><ul class="lv-f"><li><b>Donne un chiffre précis.</b> Dis ' +
      P0(pr) +
      ' brut par an plutôt que ' +
      P0(Math.round(pr / 1000) * 1000) +
      ' : la contre-offre reste plus près. ' +
      src('precis', 'Étude de Columbia') +
      '</li><li><b>Ou une fourchette vers le haut.</b> Ta cible en bas, un peu plus en haut. ' +
      src('fourchette', 'Étude de Columbia') +
      '</li><li><b>Fais écrire une date de révision.</b> Une promesse sans date ne vaut rien.</li></ul><div class="fp-bts"><button type="button" class="d-bt fort" data-act="ap-ouvrir" data-sc="embauche">T\'entraîner à l\'entretien</button><button type="button" class="d-bt" data-act="dossier" data-v="conseil" data-ancre="p-dossier">Noter ce que je livre</button></div><details class="fp-let"><summary>D\'où viennent les repères</summary>' +
      R.map(
        (x) =>
          '<p class="lv-src"><b>' +
          P0(x.v) +
          ', ' +
          esc(x.t.toLowerCase()) +
          '.</b> ' +
          NEO.texte(x.s) +
          '.' +
          (x.u && /^https:/.test(x.u) ? ' <a href="' + esc(x.u) + '" target="_blank" rel="noopener noreferrer">La source</a>' : '') +
          '</p>'
      ).join('') +
      '<p class="lv-src">Net veut dire versé sur ton compte, impôt à la source déjà retiré. Avant impôt, je compte ' +
      Math.round(A().ECO.netBrut * 100) +
      NB +
      '% du brut.</p></details></div></div></div>'
    );
  }
  function apres(s) {
    const z = s.querySelector('#lv-cad'),
      m = s.querySelector('#lv-ville');
    if (!z) return;
    cancelAnimationFrame(RAF);
    RAF = 0;
    monter(z);
    dire();
    let pris = false,
      av = 0;
    const ou = (ev) => {
      const r = G.cv.getBoundingClientRect(),
        x = ev.clientX - r.left,
        y = ev.clientY - r.top,
        q = G.t ? window.MANETTE.viser(G.E, x, y, r.width, r.height) : [x - r.width / 2, r.height * 0.53 - y],
        t = Math.atan2(q[0], q[1]);
      return LO + ((HI - LO) * ((Math.abs(t) > AM ? (av > 0 ? AM : -AM) : t) + AM)) / 2 / AM;
    };
    const p = s.querySelector('#lv-prise');
    p.addEventListener('pointerdown', (ev) => {
      pris = true;
      av = G.a;
      try {
        p.setPointerCapture(ev.pointerId);
      } catch (e) {}
      ev.preventDefault();
      z.focus({preventScroll: true});
    });
    p.addEventListener('pointermove', (ev) => {
      if (!pris) return;
      const v = ou(ev);
      av = angle(v);
      regler(v);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      p.addEventListener(t, () => {
        pris = false;
      })
    );
    z.addEventListener('click', (ev) => {
      if (ev.target === p) return;
      av = G.a;
      regler(ou(ev));
    });
    z.addEventListener('keydown', (ev) => {
      const d = {ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 100, PageDown: -100}[ev.key],
        v = d ? NET + d : ev.key === 'Home' ? LO : ev.key === 'End' ? HI : null;
      if (v == null) return;
      ev.preventDefault();
      ev.stopPropagation();
      regler(v);
    });
    const om = (ev) => {
      const r = m.getBoundingClientRect(),
        n = L.A.length,
        k = Math.round(bor((ev.clientX - r.left - 6) / (r.width - 12), 0, 1) * (n - 1));
      if (k !== mois) {
        mois = k;
        dire();
        ville();
      }
    };
    let pm = false;
    m.addEventListener('pointerdown', (ev) => {
      pm = true;
      if (ev.pointerType === 'mouse')
        try {
          m.setPointerCapture(ev.pointerId);
        } catch (e) {}
      om(ev);
    });
    m.addEventListener('pointermove', (ev) => {
      if (pm) om(ev);
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      m.addEventListener(t, () => {
        pm = false;
      })
    );
    m.addEventListener('keydown', (ev) => {
      const n = L.A.length,
        k = mois == null ? n - 1 : mois,
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12}[ev.key],
        v = d ? bor(k + d, 0, n - 1) : ev.key === 'Home' ? 0 : ev.key === 'End' ? n - 1 : null;
      if (v == null) return;
      ev.preventDefault();
      ev.stopPropagation();
      mois = v;
      dire();
      ville();
    });
    if (OBS) OBS.disconnect();
    if (window.IntersectionObserver) {
      OBS = new IntersectionObserver(
        (L1) => {
          if (!G) return;
          G.vu = L1[L1.length - 1].isIntersecting;
          if (G.vu) lancer();
        },
        {rootMargin: '80px'}
      );
      OBS.observe(z.closest('.lv-carte'));
    }
  }
  Object.assign(NEO.ACTES, {
    'lv-pas': (b) => regler(NET + +b.dataset.k),
    'lv-rep': (b) => {
      NET = +b.dataset.v;
      NEO.ls('levier', NET === hypo() ? 0 : NET);
      dire();
      lancer();
    },
    'lv-vie': (b) => {
      VIE = +b.dataset.v;
      b.parentNode.querySelectorAll('button').forEach((x) => {
        const o = x === b;
        x.classList.toggle('on', o);
        x.setAttribute('aria-pressed', o);
      });
      dire();
      ville();
    }
  });
  window.addEventListener('resize', () => {
    if (!G || !G.cv.isConnected) return;
    clearTimeout(T);
    T = setTimeout(() => {
      if (!G || !G.cv.isConnected) return;
      const w = Math.round(G.cv.clientWidth);
      if (w && w !== G.w) {
        G.w = w;
        taille(1);
      }
      G.passe = 0;
      lancer();
      ville();
    }, 160);
  });
  NEO.module('gagner', {id: 'levier', ordre: 20, large: true, haut: 900, rendre, apres});
  NEO.levier = {regler, serie, fin, etat: () => ({net: NET, vie: VIE, mois, G}), reperes, atteint, brutAn, parEuro};
})();
