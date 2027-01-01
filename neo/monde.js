'use strict';
/* L'espace Agent s'ouvre sur la Terre vue de l'espace, à l'heure qu'il est. Chaque trait est un organisme que ton agent lit, de la ville de son siège jusqu'à chez toi.
   En bas, la molette passe d'une source à l'autre, d'ouest en est : la Terre tourne vers elle et la carte dit ce qu'elle t'apprend.
   Rien n'est simulé : les impulsions rejouent de vraies lectures, et le chiffre qui voyage est celui que la source donne. */
(function () {
  const NEO = window.NEO;
  if (!NEO) return;
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    X = () => window.MESURES,
    NB = '\u00a0',
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    RAD = Math.PI / 180;
  const DEPART = {lat: 27, lon: -32, z: 1},
    VOL = 1.9,
    LONG = 46; // une impulsion dure 1,9 s ; deux villes à moins de 46 pixels partagent leur étiquette
  const TROP = 5.2,
    dit = (t) => B().esc(NEO.typo(t));
  const DESSIN = {
    paye: '<rect x="3" y="6.500" width="18" height="11" rx="2.200"/><circle cx="12" cy="12" r="2.500"/><path d="M6.300 12h.01M17.700 12h.01"/>',
    comptes: '<path d="M4 9.500L12 5l8 4.500M5.500 10v7M10 10v7M14 10v7M18.500 10v7M4 19.500h16"/>',
    voiture:
      '<path d="M4 16v-3.500l2-5.300A2 2 0 017.900 6h8.200a2 2 0 011.900 1.200l2 5.300V16M4 12.500h16M4 16h16v2.500h-2.500V16M6.500 16v2.500H4V16"/>',
    factures: '<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9 8.500h6M9 12.500h6"/>',
    prix: '<path d="M4 5h2.200l2 10.500h9.600L20 8H7"/><circle cx="9.500" cy="19" r="1.300"/><circle cx="16.500" cy="19" r="1.300"/>',
    aides: '<path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0112 7.500 4.300 4.300 0 0119.500 10c0 5.400-7.500 10-7.500 10z"/>',
    projets: '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
    '': '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>'
  };
  let el = null,
    cv = null,
    SC = null,
    boucle = 0,
    dernier = 0,
    lents = 0,
    premiere = true,
    plat = false;
  const I = {
    L: 0,
    H: 0,
    q: 1,
    lat: DEPART.lat,
    lon: DEPART.lon,
    z: 1,
    but: null,
    vol: null,
    elan: 0,
    theme: '',
    sel: -1,
    tour: 0,
    visible: true,
    touche: 0,
    trace: 1.01,
    compte: null,
    vire: false
  };
  let S = [],
    F = [],
    LX = [],
    A = [],
    ST = [],
    VT = [],
    TR = [],
    file = [],
    suivant = 0,
    dernPouls = -9,
    ondes = [],
    vols = [],
    GR = [],
    refaire = true, // les groupes d'étiquettes sont à refaire
    grAt = 0; // S sources, F celles du thème, LX lieux, A trajets
  const E = {L: 0, H: 0, d: 1, cam: {}, ondes: [0, 0, 0, 0], but: null, T: 0, trace: 1.01, ep: 2};

  /* ---------- les données ---------- */
  const lieu = (s) => (s.lieu && X().LIEUX[s.lieu]) || null;
  // toutes tes sources, le même compte ici, dans la barre et dans les veilleurs
  function lues(M) {
    const px = NEO.capteur ? NEO.capteur('prix', relire) : null,
      H = window.HORIZON && window.HORIZON.S && window.HORIZON.S.meteo;
    if (NEO.capteur) NEO.capteur('mesures', relire);
    return X().sources(M, {
      titres: window.MATIN ? window.MATIN.sites(M) : [],
      lus: ((NEO.capteur && NEO.capteur('titres', relire)) || {}).lu_le,
      prix: px && px.lu_le,
      meteo: H && H.at ? new Date(H.at).toISOString() : null
    });
  }
  function ranger(M) {
    const sel = I.sel >= 0 && F[I.sel] ? F[I.sel].id : null;
    S = lues(M).sort((a, c) => {
      const p = lieu(a),
        q = lieu(c);
      return (p ? p[1] : 999) - (q ? q[1] : 999) || (q ? q[0] : 0) - (p ? p[0] : 0) || a.nom.localeCompare(c.nom);
    });
    S.forEach((s) => {
      s.panne = s.L.some((x) => x.type === 'mesure') && s.L.filter((x) => x.type === 'mesure').every((x) => x.muette);
      s.chiffres = s.L.filter((x) => x.type === 'mesure' && x.v != null)
        .map((x) => {
          const m = X().trouver(M, x.id);
          return m ? m.nom + ' ' + X().ecrire(m, x.v) : '';
        })
        .filter(Boolean);
    });
    const P = new Map();
    S.forEach((s, i) => {
      const l = lieu(s);
      if (!l) return;
      let g = P.get(s.lieu);
      if (!g) P.set(s.lieu, (g = {k: s.lieu, lat: l[0], lon: l[1], nom: l[2], pays: l[3], p: window.GLOBE.vec(l[0], l[1]), L: []}));
      g.L.push(i);
    });
    const G = window.GLOBE,
      but = G.vec(X().LIEUX.guadeloupe[0], X().LIEUX.guadeloupe[1]);
    LX = [...P.values()];
    A = [];
    TR = [];
    S.forEach((s) => {
      s.arc = -1;
    });
    LX.forEach((g) => {
      const w = G.angle(g.p, but),
        n = g.L.length;
      if (w < 0.05) return;
      g.L.forEach((i, k) => {
        const u = n > 1 ? (k / (n - 1)) * 2 - 1 : 0,
          a = {a: g.p, z: but, haut: w * (0.2 + (0.07 * ((k * 7) % 5)) / 4), dv: u * Math.min(0.16, 0.02 * n) * w};
        S[i].arc = A.length;
        A.push(a);
        TR.push(G.trajet(a.a, a.z, a.haut, a.dv));
      });
    });
    E.but = but;
    filtrer();
    if (sel) {
      I.sel = F.findIndex((s) => s.id === sel);
    }
    if (SC)
      SC.poser(
        A,
        [{p: but, taille: 34}].concat(
          LX.filter((g) => G.angle(g.p, but) >= 0.05).map((g) => ({p: g.p, taille: 20 + 4 * Math.sqrt(g.L.length)}))
        )
      );
    etats();
  }
  // Les fichiers du robot et la météo arrivent juste après l'ouverture : le compte se refait, le même partout, sans rejouer le film.
  let relu = 0;
  function relire() {
    clearTimeout(relu);
    relu = setTimeout(() => {
      if (NEO.M && S.length) toutes();
    }, 40);
  }
  function toutes() {
    const L = lues(NEO.M);
    if (!S.length) return L;
    if (L.length !== S.length || L.some((x) => !S.some((y) => y.id === x.id && y.le === x.le))) {
      ranger(NEO.M);
      if (el) {
        themes();
        lire();
        molette();
        carte();
        reveiller();
      }
    }
    return S;
  }
  function filtrer() {
    F = I.theme ? S.filter((s) => s.th.includes(I.theme)) : S.slice();
    file = F.filter((s) => s.arc >= 0).sort((a, c) => String(c.le).localeCompare(String(a.le)) || c.L.length - a.L.length);
    suivant = 0;
  }
  function etats() {
    // l'éclat de chaque trait : tout, le thème choisi, ou une seule source
    const s = F[I.sel],
      dans = new Set(F.map((x) => x.arc));
    ST = A.map((_, i) => {
      const on = s && s.arc === i,
        d = dans.has(i),
        o = S.find((x) => x.arc === i);
      return [s ? (on ? 1 : d ? 0.15 : 0.05) : d ? (I.theme ? 0.62 : 0.42) : 0.05, on ? 1 : 0, ST[i] ? ST[i][2] : -1, o && o.panne ? 1 : 0];
    });
    VT = [[0, 2]].concat(
      LX.filter((g) => window.GLOBE.angle(g.p, E.but) >= 0.05).map((g) => {
        const on = s && s.lieu === g.k,
          d = g.L.some((i) => F.includes(S[i]));
        return [on ? 1 : 0, on ? 1 : d ? (s ? 0.5 : 0.9) : 0.16];
      })
    );
    if (SC && ST.length) SC.etats(ST, VT);
    refaire = true;
  }

  /* ---------- la caméra ---------- */
  const large = () => I.L >= 900 || NEO.couche(),
    R0 = () => (large() ? Math.min((I.L - 148) * 0.36, I.H * 0.44) : Math.min(I.L * 0.62, I.H * 0.4));
  let basT = 0,
    basV = null; // le bas du titre, mesuré puis suivi en douceur
  function cadrer() {
    const c = E.cam;
    c.lat = I.lat;
    c.lon = I.lon;
    c.R = R0() * I.z;
    c.cx = large() ? 148 + (I.L - 148) * 0.57 : I.L * 0.5;
    // sur un téléphone, les traits partent sous le titre : ils ne barrent jamais une phrase
    c.cy = large() ? I.H * 0.47 : Math.max(I.H * 0.49, Math.min((basV || 0) + R0() * 0.7, I.H * 0.62));
    c.H = I.H;
  }
  const court = (a, b) => {
    let d = (b - a) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  };
  const finFilm = () => {
    if (!I.film) return;
    I.film = false;
    I.vol = null;
    E.trace = 1.01;
    I.compte = null;
    lire();
  };
  function aller(lat, lon, z, o) {
    // un vol : on s'éloigne un peu, on tourne, on se rapproche
    o = o || {};
    if (!o.film) finFilm();
    lat = bor(lat, -60, 70);
    z = bor(z, 0.7, TROP);
    const dl = court(I.lon, lon),
      D = Math.hypot(lat - I.lat, dl * Math.cos(lat * RAD));
    I.elan = 0;
    if (NEO.reduit || o.net) {
      I.lat = lat;
      I.lon = I.lon + dl;
      I.z = z;
      I.vol = null;
    } else
      I.vol = {
        t: 0,
        d: o.d || bor(0.55 + D / 60 + Math.abs(Math.log(z / I.z)) * 0.3, 0.6, 1.7),
        a: [I.lat, I.lon, Math.log(I.z)],
        b: [lat, I.lon + dl, Math.log(z)],
        creux: bor((D - 12) / 110, 0, 0.6) * Math.min(1, Math.max(z, I.z) - 0.4)
      };
    reveiller();
  }
  const ZLIEU = (g) => (/^(France|Belgique|Luxembourg|Suisse|Angleterre|Italie|Allemagne)$/.test(g.pays) ? 4.2 : 1.9);
  function regarder(g) {
    const c = X().LIEUX.guadeloupe;
    if (!g) return;
    aller(g.lat - (2.5 / ZLIEU(g)) * 3, g.lon < c[1] ? g.lon : g.lon - 9 / ZLIEU(g), ZLIEU(g));
  }
  const ailleurs = () => Math.abs(court(I.lon, DEPART.lon)) > 6 || Math.abs(I.lat - DEPART.lat) > 5 || Math.abs(I.z - 1) > 0.08;

  /* ---------- lire : le titre, la molette, la carte ---------- */
  function lire() {
    if (!el) return;
    const n = F.length,
      Q = X().sante(NEO.M),
      D = I.theme ? Q.L.filter((m) => X().theme(m.groupe) === I.theme) : Q.L,
      sur = D.filter((m) => m.badge === 'sur').length,
      off = D.filter((m) => m.badge === 'officielle').length,
      reste = D.length - sur - off,
      th = X().THEMES.find((t) => t[0] === I.theme),
      v = I.compte == null ? n : I.compte;
    $('mo-etiq').textContent = th ? th[1] + ", vue d'ailleurs" : 'Ton agent lit pour toi';
    $('mo-grand').innerHTML = v + '<small>' + NB + (n > 1 ? 'sources' : 'source') + '</small>';
    $('mo-sous').textContent = D.length
      ? sur === D.length
        ? 'Les ' + sur + ' chiffres sont confirmés par deux organismes.'
        : sur + ' chiffre' + (sur > 1 ? 's' : '') + ' sur ' + D.length + ' confirmé' + (sur > 1 ? 's' : '') + ' par deux organismes.'
      : 'Pas de chiffre suivi ici, seulement des pages lues.';
    $('mo-petit').textContent =
      off && !reste
        ? (off > 1 ? 'Les ' + off + ' autres viennent' : 'Le dernier vient') + ' de ' + (off > 1 ? 'leur' : 'sa') + ' source officielle.'
        : reste
          ? reste + ' à recroiser.'
          : '';
    $('mo-centre').hidden = !ailleurs();
    titre();
  }
  function titre() {
    const t = $('mo-tete'),
      b = t ? t.offsetTop + t.offsetHeight : 0;
    if (b === basT) return;
    basT = b;
    reveiller();
  }
  function themes() {
    const z = $('mo-themes'),
      gx = z.scrollLeft;
    z.innerHTML = [['', 'Tout', S.length]]
      .concat(
        X()
          .THEMES.map((t) => [t[0], t[1], S.filter((s) => s.th.includes(t[0])).length])
          .filter((t) => t[2])
      )
      .map(
        (t) =>
          '<button type="button" data-act="mo-theme" data-k="' +
          t[0] +
          '" aria-pressed="' +
          (t[0] === I.theme) +
          '" class="' +
          (t[0] === I.theme ? 'on' : '') +
          '">' +
          t[1] +
          '<small>' +
          t[2] +
          '</small></button>'
      )
      .join('');
    z.scrollLeft = gx;
    const on = z.querySelector('.on');
    if (on) NEO.centrer(on);
  }
  function molette() {
    // un trait par source, d'ouest en est ; sa hauteur dit combien de choses elle t'apprend
    const z = $('mo-fil');
    if (!z || !z.clientWidth || !F.length) return;
    const L = z.clientWidth,
      H = z.clientHeight,
      g = 12,
      n = F.length,
      p = (L - 2 * g) / n,
      w = Math.max(1.4, Math.min(7, p * 0.52)),
      hi = Math.max(...F.map((s) => s.L.length)),
      bas = H - 25,
      haut = (s) => 7 + Math.sqrt(s.L.length / hi) * (bas - 17);
    const zone = (s) => {
        const l = lieu(s);
        return !l ? '' : l[1] < -50 ? 'Amérique' : l[3] === 'France' ? 'France' : l[1] > 8.5 ? 'plus loin' : 'Europe';
      },
      bloc = [
        ['Amérique', 'start'],
        ['France', 'middle']
      ]
        .map(([k, a]) => {
          const V = F.map((s, i) => [zone(s), i])
            .filter((q) => q[0] === k)
            .map((q) => q[1]);
          return V.length ? {k, a, x: a === 'start' ? g + V[0] * p : g + ((V[0] + V[V.length - 1] + 1) / 2) * p, n: V.length} : null;
        })
        .filter(Boolean);
    const am = bloc.find((b) => b.k === 'Amérique'),
      fr = bloc.find((b) => b.k === 'France');
    if (am && fr && fr.x - am.x < 96) fr.x = Math.min(L - 32, am.x + 104);
    z._p = p;
    z._g = g;
    const s = z.querySelector('svg');
    if (s) s.remove();
    z.insertAdjacentHTML(
      'afterbegin',
      '<svg width="' +
        L +
        '" height="' +
        H +
        '" viewBox="0 0 ' +
        L +
        ' ' +
        H +
        '" aria-hidden="true">' +
        F.map((q, i) => {
          const h = haut(q);
          return (
            '<rect x="' +
            (g + (i + 0.5) * p - w / 2).toFixed(1) +
            '" y="' +
            (bas - h).toFixed(1) +
            '" width="' +
            w.toFixed(1) +
            '" height="' +
            h.toFixed(1) +
            '" rx="' +
            (w / 2).toFixed(1) +
            '"' +
            (q.panne ? ' class="ko"' : '') +
            '/>'
          );
        }).join('') +
        bloc.map((b) => '<text x="' + b.x.toFixed(1) + '" y="' + (H - 7) + '" text-anchor="' + b.a + '">' + b.k + '</text>').join('') +
        '</svg>'
    );
    z.setAttribute('aria-valuemax', n);
    curseur();
  }
  function curseur() {
    const z = $('mo-fil'),
      c = $('mo-pouce');
    if (!z) return;
    [...z.querySelectorAll('rect')].forEach((r, i) => r.classList.toggle('on', i === I.sel));
    c.hidden = I.sel < 0;
    if (I.sel >= 0) c.style.transform = 'translateX(' + (z._g + (I.sel + 0.5) * z._p).toFixed(1) + 'px)';
    z.setAttribute('aria-valuenow', I.sel + 1);
    const s = F[I.sel];
    z.setAttribute(
      'aria-valuetext',
      s ? s.nom + ', ' + ouEst(s) + ' : ' + B().plural(s.L.length, 'chose lue', 'choses lues') : 'Aucune source choisie'
    );
  }
  const ouEst = (s) => {
    const l = lieu(s);
    return !l
      ? 'siège non trouvé'
      : l[2] === 'France'
        ? 'France, ville non trouvée'
        : l[2] + (l[3] !== l[2] && l[3] !== 'France' ? ', ' + l[3] : '');
  };
  const luLe = (s) =>
    !s.le ? 'date de lecture non notée' : s.age === 0 ? "lu aujourd'hui" : s.age === 1 ? 'lu hier' : 'lu le ' + B().fj(X().jourLu(s.le));
  const TYPES = {
    mesure: ['chiffre', 'chiffres'],
    fil: ['nouvelle', 'nouvelles'],
    piste: ['piste', 'pistes'],
    fiche: ['fiche', 'fiches'],
    calcul: ['calcul', 'calculs'],
    prix: ['indice de prix', 'indices de prix'],
    titre: ['titre ce matin', 'titres ce matin'],
    page: ['page de titres', 'pages de titres'],
    meteo: ['météo', 'météo']
  };
  function resume(s) {
    if (s.chiffres.length) return [...new Set(s.chiffres)].slice(0, 4).join(', ');
    const n = {};
    s.L.forEach((x) => {
      n[x.type] = (n[x.type] || 0) + 1;
    });
    const p = s.L[0];
    return s.L.length === 1
      ? p.type === 'piste'
        ? 'Piste : ' + p.t
        : p.t
      : Object.keys(n)
          .map((k) => n[k] + ' ' + TYPES[k][n[k] > 1 ? 1 : 0])
          .join(', ');
  }
  function carte() {
    const z = $('mo-lu'),
      s = F[I.sel];
    if (!s) {
      z.hidden = true;
      el.classList.remove('mo-tenu');
      return;
    }
    const l = lieu(s);
    z.hidden = false;
    el.classList.add('mo-tenu');
    z.innerHTML =
      '<em>' +
      NEO.svg(DESSIN[s.th.length === 1 ? s.th[0] : I.theme || s.th[0] || ''], 24) +
      '</em><span><b>' +
      dit(s.nom) +
      '</b><small>' +
      dit(ouEst(s) + (l && l[2] !== 'Guadeloupe' && l[2] !== 'France' ? ', où il est ' + X().heureLa(s.lieu) : '')) +
      '</small><small class="mo-ce">' +
      dit(resume(s)) +
      '</small></span>' +
      NEO.svg(NEO.IC.suite, 18);
  }
  function choisir(i, o) {
    // une source : la Terre va la voir
    o = o || {};
    i = i < 0 ? -1 : bor(i, 0, F.length - 1);
    if (i === I.sel && !o.force) return;
    I.sel = i;
    carte();
    curseur();
    etats();
    vols.forEach((v) => v.el.remove());
    vols = [];
    dernPouls = -9;
    const s = F[i],
      g = s && LX.find((x) => x.k === s.lieu);
    if (g && !o.reste) {
      if (o.suit && !NEO.reduit) {
        const z = ZLIEU(g);
        finFilm();
        I.vol = null;
        I.but = {lat: bor(g.lat - 7.5 / z, -60, 70), lon: g.lon < -55 ? g.lon : g.lon - 9 / z, z};
      } else {
        I.but = null;
        regarder(g);
      }
    }
    reveiller();
  }
  function tour(v) {
    // la visite : une source après l'autre, trois secondes et demie chacune
    I.tour = v ? performance.now() : 0;
    const b = $('mo-jouer');
    b.innerHTML = NEO.svg(v ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', 24);
    b.setAttribute('aria-label', v ? 'Arrêter la visite' : 'Visiter mes sources une par une');
    if (v) {
      choisir(I.sel < 0 || I.sel >= F.length - 1 ? 0 : I.sel + 1, {force: true});
      I.tour = performance.now();
    }
    reveiller();
  }

  /* ---------- les étiquettes sur la Terre ---------- */
  const PRES = (a, c) => Math.abs(a.lat - c.lat) < 0.7 && Math.abs(a.lon - c.lon) < 0.9;
  function nommer(g) {
    // le nom le plus juste pour un paquet de villes
    const L = g.L.slice().sort((a, c) => c.L.length - a.L.length),
      a = L[0],
      P = new Set(L.map((x) => x.pays)),
      k = (x) => L.some((y) => y.k === x);
    if (L.length === 1) return a.nom;
    if (P.size === 1)
      return a.pays !== 'France'
        ? a.pays
        : k('france')
          ? 'France'
          : k('paris')
            ? 'Paris et autour'
            : L.length === 2
              ? a.nom + ' et ' + L[1].nom
              : a.nom + ' et autour';
    if (L.every((x) => x.lon < -55 && x.lat < 25)) return 'Antilles';
    if (L.every((x) => x.lon < -65)) return 'Amérique du Nord';
    return P.has('France') ? (P.size > 4 ? 'France et Europe' : 'France et voisins') : 'Europe';
  }
  function grouper(K) {
    // les villes qui se touchent à l'écran partagent une étiquette
    const h0 = K.projeter(E.but),
      L = LX.map((g) => ({g, q: K.projeter(g.p)}))
        .filter((x) => x.q[2] && Math.hypot(x.q[0] - h0[0], x.q[1] - h0[1]) > LONG)
        .map((x) => ({g: x.g, x: x.q[0], y: x.q[1], n: x.g.L.filter((i) => F.includes(S[i])).length}))
        .filter((x) => x.n && x.g.k !== 'guadeloupe')
        .sort((a, c) => c.n - a.n),
      R = [],
      sel = F[I.sel];
    L.forEach((x) => {
      const h = R.find((r) => Math.hypot(r.x - x.x, r.y - x.y) < LONG);
      if (h) {
        h.L.push(x.g);
        h.n += x.n;
      } else R.push({x: x.x, y: x.y, L: [x.g], n: x.n});
    });
    R.forEach((r) => {
      r.cle = r.L.map((g) => g.k)
        .sort()
        .join(',');
      r.on = !!sel && r.L.some((g) => g.k === sel.lieu);
      const v = r.on ? r.L.find((g) => g.k === sel.lieu) : null;
      r.nom = v && r.L.length > 1 ? v.nom : nommer(r);
      r.p = (v || r.L[0]).p;
    });
    return R;
  }
  // les lignes du titre, telles qu'elles sont à l'écran : aucune étiquette ne passe dessus
  function lignesTitre(z) {
    const t = $('mo-tete'),
      cle = I.L + '|' + t.offsetHeight + '|' + t.textContent;
    if (t._c !== cle) {
      const o = z.getBoundingClientRect(),
        r = document.createRange();
      r.selectNodeContents(t);
      t._c = cle;
      t._r = [...r.getClientRects()].map((q) => [q.left - o.left - 10, q.top - o.top - 4, q.right - o.left + 10, q.bottom - o.top + 4]);
    }
    return t._r;
  }
  let volT = 0,
    PRIS = []; // les places prises par le titre, les boutons et les étiquettes : un chiffre en vol s'y efface
  function etiquettes(K, ms) {
    const z = $('mo-noms');
    if (!z) return;
    const cle = I.z.toFixed(2) + '|' + I.theme + '|' + I.sel + '|' + Math.round(I.lon / 3) + '|' + Math.round(I.lat / 3) + '|' + LX.length;
    if (refaire || (z._cle !== cle && (ms - grAt > 110 || !I.vol))) {
      refaire = false;
      z._cle = cle;
      grAt = ms;
      GR = grouper(K);
      const O = new Map([...z.querySelectorAll('.mo-nom')].map((n) => [n.dataset.k, n]));
      GR.forEach((r) => {
        let n = O.get(r.cle);
        if (!n) {
          n = document.createElement('button');
          n.type = 'button';
          n.className = 'mo-nom';
          n.dataset.act = 'mo-lieu';
          n.dataset.k = r.cle;
          z.appendChild(n);
        }
        O.delete(r.cle);
        const h = '<b>' + dit(r.nom) + '</b> <small>' + r.n + '</small>';
        if (n._h !== h) {
          n._h = h;
          n.innerHTML = h;
          n.setAttribute('aria-label', dit(r.nom) + ' ' + B().plural(r.n, 'source'));
          n._l = 0;
        }
        n.classList.toggle('on', r.on);
        r.el = n;
      });
      O.forEach((n) => n.remove());
    }
    const haut = $('mo-tete').offsetTop + $('mo-tete').offsetHeight,
      bas = (I.sel >= 0 ? $('mo-lu') : $('mo-pied')).offsetTop - 6,
      ou = el.querySelector('.mo-outils'),
      pris = (PRIS = [[ou.offsetLeft - 4, ou.offsetTop - 4, I.L, ou.offsetTop + ou.offsetHeight + 4]].concat(
        large() ? lignesTitre(z) : []
      ));
    const libre = (x, y, l, t) =>
      x >= 6 &&
      x + l <= I.L - 6 &&
      y > (large() ? 70 : haut + 4) &&
      y + t < bas &&
      !pris.some((r) => x < r[2] && x + l > r[0] && y < r[3] && y + t > r[1]);
    const placer = (n, p, dessous) => {
      // au-dessus de la ville, sinon à gauche, à droite ou en dessous ; rien si tout est pris
      if (!n) return;
      if (!n._l) {
        n._l = n.offsetWidth;
        n._t = n.offsetHeight;
      }
      const l = n._l,
        t = n._t,
        q = K.projeter(p),
        dedans = q[2] && q[0] > -10 && q[0] < I.L + 10;
      let o = null;
      if (dedans) {
        const mx = bor(q[0] - l / 2, 8, I.L - l - 8),
          C = [
            [mx, q[1] - 14 - t],
            [q[0] - l - 14, q[1] - t / 2],
            [q[0] + 14, q[1] - t / 2],
            [mx, q[1] + 14]
          ];
        if (dessous) C.unshift(C.pop());
        o = n._c != null && libre(...C[n._c], l, t) ? C[n._c] : null;
        if (!o) {
          const k = C.findIndex((c) => libre(c[0], c[1], l, t));
          n._c = k < 0 ? null : k;
          o = k < 0 ? null : C[k];
        }
      }
      n.classList.toggle('cache', !o);
      if (o) {
        pris.push([o[0] - 3, o[1] - 2, o[0] + l + 3, o[1] + t + 2]);
        n.style.transform = 'translate(' + o[0].toFixed(1) + 'px,' + o[1].toFixed(1) + 'px)';
      }
    };
    placer($('mo-toi'), E.but, true);
    GR.slice()
      .sort((a, c) => c.on - a.on || c.n - a.n)
      .forEach((r) => placer(r.el, r.p));
  }
  function pouls(T) {
    // une impulsion part toutes les 1,2 s : la lecture la plus récente d'abord ; le chiffre voyage avec elle
    ondes = ondes.filter((t) => T - t < 2.6);
    vols = vols.filter((v) => {
      if (T - v.t < VOL) return true;
      v.el.remove();
      return false;
    });
    ST.forEach((s, i) => {
      if (s[2] >= 0 && T - s[2] > VOL) {
        s[2] = -1;
        ondes.push(T);
        if (ondes.length > 4) ondes.shift();
        if (SC) SC.arc(i, s);
      }
    });
    const sel = F[I.sel],
      pas = sel ? 2.3 : 1.2;
    if ((I.vol && I.film) || T - dernPouls < pas || !file.length || dort()) return;
    const s = sel || file[suivant++ % file.length];
    dernPouls = T;
    if (s.arc < 0 || !ST[s.arc] || ST[s.arc][2] >= 0) return;
    ST[s.arc][2] = T;
    if (SC) SC.arc(s.arc, ST[s.arc]);
    if (s.chiffres.length && vols.length < 2) {
      s.k = ((s.k == null ? -1 : s.k) + 1) % s.chiffres.length;
      const n = document.createElement('span');
      n.className = 'mo-vol';
      n.textContent = NEO.typo(s.chiffres[s.k]);
      $('mo-vols').appendChild(n);
      vols.push({el: n, t: T, arc: s.arc, l: n.offsetWidth, h: n.offsetHeight, o: 0});
    }
  }
  function voler(K, T) {
    const vus = [],
      pas = 1 - Math.exp(-14 * bor(T - volT, 0, 0.3)); // le même fondu à 15 ou à 120 images par seconde
    volT = T;
    vols.forEach((v) => {
      const P = TR[v.arc],
        u = bor((T - v.t) / VOL, 0, 1) * window.GLOBE.NARC,
        i = Math.min(window.GLOBE.NARC - 1, Math.floor(u)),
        f = u - i,
        q = K.projeter([0, 1, 2].map((k) => P[i][k] * (1 - f) + P[i + 1][k] * f)),
        x = bor(q[0] - v.l / 2, 6, I.L - v.l - 6),
        y = q[1] - 34,
        // sur une étiquette ou sur l'autre chiffre, on ne lirait ni l'un ni l'autre : il s'efface, puis revient
        // (il commence un peu avant de la toucher)
        gene = [...PRIS, ...vus].some((r) => x < r[2] + 14 && x + v.l > r[0] - 14 && y < r[3] + 12 && y + v.h > r[1] - 12),
        o = q[2] && !gene ? bor(Math.min(u / 5, (window.GLOBE.NARC - u) / 5), 0, 1) : 0;
      v.o += (o - v.o) * pas;
      v.el.style.opacity = v.o.toFixed(2);
      v.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      if (o) vus.push([x, y, x + v.l, y + v.h]);
    });
  }

  /* ---------- la scène ---------- */
  function mesurer() {
    if (!el || !el.offsetWidth) return;
    I.L = E.L = el.offsetWidth;
    I.H = E.H = el.offsetHeight;
    E.d = Math.min(devicePixelRatio || 1, I.L > 900 ? 1.5 : 2) * I.q;
    [...$('mo-noms').children].forEach((n) => {
      n._l = 0;
    });
    titre();
  }
  function ciel() {
    const t = Date.now(),
      a = window.ASTRES;
    if (!a) {
      E.soleil = {lat: 0, lon: -40};
      E.sideral = 0;
      E.lune = 0.5;
      return;
    }
    E.soleil = a.sousSoleil(t);
    E.sideral = a.sideral(t);
    E.lune = a.lune(t, 16.25, -61.55).eclat;
  }
  const actif = () => I.visible && NEO.espace === 'agent' && !document.hidden,
    dort = () => !I.tour && performance.now() - I.touche > (large() ? 60000 : 25000);
  function avancer(dt, ms) {
    let b = false;
    if (basV == null || NEO.reduit || Math.abs(basT - basV) < 0.5) basV = basT;
    else {
      basV += (basT - basV) * (1 - Math.exp(-dt * 6));
      b = true;
    }
    if (I.vol) {
      const v = I.vol;
      v.t += dt;
      const u = bor(v.t / v.d, 0, 1),
        e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      I.lat = v.a[0] + (v.b[0] - v.a[0]) * e;
      I.lon = v.a[1] + (v.b[1] - v.a[1]) * e;
      I.z = Math.exp(v.a[2] + (v.b[2] - v.a[2]) * e) * (1 - (v.creux || 0) * Math.sin(Math.PI * e));
      if (I.film) {
        E.trace = bor((u - 0.22) / 0.72, 0, 1) * 1.01;
        I.compte = Math.round(F.length * bor((u - 0.1) / 0.8, 0, 1));
        lire();
      }
      if (u >= 1) {
        finFilm();
        I.vol = null;
        lire();
      }
      b = true;
    } else if (I.but) {
      const k = 1 - Math.exp(-dt * 6.5),
        g = I.but;
      I.lat += (g.lat - I.lat) * k;
      I.lon += court(I.lon, g.lon) * k;
      I.z *= Math.exp(Math.log(g.z / I.z) * k);
      if (Math.abs(g.lat - I.lat) + Math.abs(court(I.lon, g.lon)) + Math.abs(Math.log(g.z / I.z)) * 20 < 0.05) {
        I.but = null;
        lire();
      }
      b = true;
    } else if (Math.abs(I.elan) > 0.4) {
      I.lon += I.elan * dt;
      I.elan *= Math.exp(-dt * 2.6);
      b = true;
      if (Math.abs(I.elan) <= 0.4) {
        I.elan = 0;
        lire();
      }
    }
    if (I.tour && ms - I.tour > 3600) {
      if (I.sel >= F.length - 1) tour(false);
      else {
        choisir(I.sel + 1);
        I.tour = ms;
      }
    }
    I.lon = court(0, I.lon);
    return b;
  }
  function peindre(ms) {
    cadrer();
    E.T = NEO.reduit ? 20 : ms / 1000;
    const K = window.GLOBE.camera(E.cam);
    if (!NEO.reduit) {
      pouls(E.T);
      voler(K, E.T);
    }
    E.ondes = [0, 1, 2, 3].map((i) => (ondes[i] != null ? Math.max(0.01, E.T - ondes[i]) : 0));
    E.calme = NEO.reduit;
    E.ep = large() ? 2 : 1.8;
    if (SC) SC.dessiner(E);
    else if (plat) aPlat(K);
    etiquettes(K, ms);
  }
  function image(ms) {
    boucle = 0;
    if (!actif()) {
      dernier = 0;
      return;
    }
    if (NEO.enDefil()) {
      dernier = 0;
      boucle = requestAnimationFrame(image);
      return;
    }
    const calme = performance.now() - I.touche;
    if (dernier && calme > 9000 && !I.tour && ms - dernier < 30) {
      boucle = requestAnimationFrame(image);
      return;
    }
    const duree = dernier ? (ms - dernier) / 1000 : 0,
      dt = duree ? Math.min(duree > 0.25 ? 0.25 : 0.1, duree) : 0.016;
    dernier = ms;
    const b = avancer(dt, ms);
    peindre(ms);
    if (SC && (calme < 9000 || duree > 0.1)) {
      if (dt > 0.03) lents += NEO.lenteur(duree, I.q <= 0.5);
      else if (lents) lents -= 0.3;
      if (lents > 16 && I.q > 0.5) {
        I.q = Math.max(0.5, I.q * (duree > 0.25 ? 0.5 : 0.82));
        lents = 0;
        mesurer();
      }
    }
    if (NEO.reduit && !b) return;
    // personne n'y touche : plus de nouvelle impulsion, et le globe se repose quand la dernière est arrivée
    if (!b && dort() && !vols.length && !ondes.length && !ST.some((s) => s[2] >= 0)) {
      dernier = 0;
      return;
    }
    boucle = requestAnimationFrame(image);
  }
  function reveiller() {
    I.touche = performance.now();
    if (!boucle && actif() && S.length) boucle = requestAnimationFrame(image);
  }
  let COTES = null;
  function aPlat(K) {
    // sans 3D : la même Terre en deux dimensions, mêmes places, mêmes traits
    const c = cv.getContext('2d'),
      d = Math.min(devicePixelRatio || 1, 2),
      w = Math.round(I.L * d),
      h = Math.round(I.H * d);
    if (!c) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = '#030308';
    c.fillRect(0, 0, I.L, I.H);
    const C = E.cam,
      g = c.createRadialGradient(C.cx - C.R * 0.4, C.cy - C.R * 0.4, C.R * 0.1, C.cx, C.cy, C.R);
    g.addColorStop(0, '#564d9b');
    g.addColorStop(1, '#181336');
    c.beginPath();
    c.arc(C.cx, C.cy, C.R, 0, 7);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = 'rgba(179,167,230,.28)';
    c.stroke();
    if (!COTES) {
      const un = (s) => {
        const L = [];
        let i = 0,
          x = 0,
          y = 0;
        const v = () => {
          let r = 0,
            k = 0,
            q;
          do {
            q = s.charCodeAt(i++) - 63;
            r |= (q & 31) << k;
            k += 5;
          } while (q >= 32);
          return r & 1 ? ~(r >> 1) : r >> 1;
        };
        while (i < s.length) {
          x += v();
          y += v();
          L.push(window.GLOBE.vec(y / 10, x / 10));
        }
        return L;
      };
      COTES = (window.TERRE || []).map(un);
    }
    c.fillStyle = '#3f7a5c';
    COTES.forEach((L) => {
      let on = false;
      c.beginPath();
      L.forEach((p) => {
        const q = K.projeter(p);
        if (!q[2]) return;
        if (on) c.lineTo(q[0], q[1]);
        else {
          c.moveTo(q[0], q[1]);
          on = true;
        }
      });
      if (on) c.fill();
    });
    c.lineCap = 'round';
    TR.forEach((P, i) => {
      const s = ST[i];
      if (!s || s[0] < 0.1) return;
      c.beginPath();
      let on = false;
      P.forEach((p, k) => {
        if (k / 44 > E.trace) return;
        const q = K.projeter(p);
        if (!q[2]) {
          on = false;
          return;
        }
        if (on) c.lineTo(q[0], q[1]);
        else c.moveTo(q[0], q[1]);
        on = true;
      });
      c.strokeStyle = s[3] ? '#ff8d78' : s[1] ? '#fff' : 'rgba(120,240,225,' + (s[0] * 0.8).toFixed(2) + ')';
      c.lineWidth = s[1] ? 2.6 : 1.3;
      if (s[3]) c.setLineDash([5, 5]);
      c.stroke();
      c.setLineDash([]);
    });
    LX.concat([{p: E.but, k: ''}]).forEach((l) => {
      const q = K.projeter(l.p);
      if (!q[2]) return;
      c.beginPath();
      c.arc(q[0], q[1], l.k ? 4 : 6, 0, 7);
      c.fillStyle = l.k ? '#a8fff0' : '#ffd36a';
      c.fill();
    });
  }

  /* ---------- les gestes ---------- */
  function gestes(z, f) {
    let d0 = null,
      mv = 0,
      pince = null;
    const pt = (ev) => {
        const r = el.getBoundingClientRect();
        return [ev.clientX - r.left, ev.clientY - r.top];
      },
      deg = () => 57.3 / (E.cam.R || 200);
    const prendre = () => {
      finFilm();
      I.vol = null;
      I.but = null;
      if (I.tour) tour(false);
    };
    z.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      const [x, y] = pt(ev);
      d0 = {x, y, lon: I.lon, lat: I.lat, px: x, pt: NEO.heureDe(ev), souris: ev.pointerType === 'mouse'};
      mv = 0;
      I.elan = 0;
      if (d0.souris) z.setPointerCapture(ev.pointerId);
    });
    z.addEventListener(
      'pointermove',
      (ev) => {
        if (!d0 || pince) return;
        const [x, y] = pt(ev),
          dx = x - d0.x,
          dy = y - d0.y;
        if (!mv && Math.hypot(dx, dy) < 6) return;
        if (!mv) {
          prendre();
          d0.lon = I.lon;
          d0.lat = I.lat;
          mv = 1;
          z.classList.add('pris');
        }
        const k = deg() / Math.max(0.35, Math.cos(I.lat * RAD));
        I.lon = court(0, d0.lon - dx * k);
        if (d0.souris) I.lat = bor(d0.lat + dy * deg(), -60, 70);
        const t = NEO.heureDe(ev);
        if (t - d0.pt > 24) {
          d0.v = (-(x - d0.px) * k) / ((t - d0.pt) / 1000);
          d0.px = x;
          d0.pt = t;
        }
        reveiller();
      },
      {passive: true}
    );
    const fin = (ev) => {
      const d = d0;
      d0 = null;
      z.classList.remove('pris');
      if (!d || pince) return;
      if (mv) {
        I.elan = NEO.reduit || NEO.heureDe(ev) - d.pt > 80 ? 0 : bor(d.v || 0, -160, 160);
        lire();
        reveiller();
        return;
      }
      if (ev.type === 'pointerup') {
        if (I.sel >= 0) {
          choisir(-1);
        } else toucher(...pt(ev));
        reveiller();
      }
    };
    z.addEventListener('pointerup', fin);
    z.addEventListener('pointercancel', fin);
    const zoom = (v) => {
      prendre();
      I.z = bor(v, 0.7, TROP);
      lire();
      reveiller();
    };
    z.addEventListener(
      'wheel',
      (ev) => {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        zoom(I.z * Math.exp(-ev.deltaY * 0.01));
      },
      {passive: false}
    );
    z.addEventListener('dblclick', (ev) => {
      if (ev.target.closest('button')) return;
      const q = window.GLOBE.camera(E.cam).viser(...pt(ev));
      if (q) aller(q[0], q[1], I.z > 2.4 ? 1 : I.z * 2.2);
    });
    const ec = (ev) =>
        Math.max(20, Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY)),
      mi = (ev) => [(ev.touches[0].clientX + ev.touches[1].clientX) / 2, (ev.touches[0].clientY + ev.touches[1].clientY) / 2];
    NEO.pincer(
      z,
      (ev) => {
        prendre();
        pince = {d: ec(ev), z: I.z, m: mi(ev), lat: I.lat, lon: I.lon};
        d0 = null;
      },
      (ev) => {
        I.z = bor((pince.z * ec(ev)) / pince.d, 0.7, TROP);
        const m = mi(ev),
          k = 57.3 / (R0() * I.z);
        I.lon = court(0, pince.lon - ((m[0] - pince.m[0]) * k) / Math.max(0.35, Math.cos(I.lat * RAD)));
        I.lat = bor(pince.lat + (m[1] - pince.m[1]) * k, -60, 70);
        reveiller();
      },
      () => {
        pince = null;
        lire();
      }
    );
    z.addEventListener('keydown', (ev) => {
      if (ev.target !== z) return;
      const k = {ArrowLeft: [0, -8], ArrowRight: [0, 8], ArrowUp: [6, 0], ArrowDown: [-6, 0]}[ev.key];
      if (k) {
        ev.preventDefault();
        ev.stopPropagation();
        prendre();
        I.lat = bor(I.lat + k[0] / I.z, -60, 70);
        I.lon = court(0, I.lon + k[1] / I.z);
        lire();
        reveiller();
      } else if (ev.key === '+' || ev.key === '-') zoom(I.z * (ev.key === '+' ? 1.3 : 1 / 1.3));
    });
    // la molette
    let pris = false;
    const viser = (ev) => {
      const x = ev.clientX - f.getBoundingClientRect().left;
      return bor(Math.floor((x - f._g) / f._p), 0, F.length - 1);
    };
    f.addEventListener('pointerdown', (ev) => {
      if (!F.length) return;
      pris = true;
      if (I.tour) tour(false);
      f.setPointerCapture(ev.pointerId);
      f.classList.add('pris');
      choisir(viser(ev), {suit: true, force: true});
    });
    f.addEventListener('pointermove', (ev) => {
      if (pris) choisir(viser(ev), {suit: true});
    });
    ['pointerup', 'pointercancel'].forEach((t) =>
      f.addEventListener(t, () => {
        pris = false;
        f.classList.remove('pris');
      })
    );
    f.addEventListener('keydown', (ev) => {
      const n = F.length,
        d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10}[ev.key];
      if (ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        tour(!I.tour);
        return;
      }
      if (ev.key === 'Enter' && I.sel >= 0) {
        ev.preventDefault();
        ficheSource(F[I.sel].id);
        return;
      }
      if (d || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        ev.stopPropagation();
        if (I.tour) tour(false);
        choisir(d ? (I.sel < 0 ? (d > 0 ? 0 : n - 1) : I.sel + d < 0 ? 0 : I.sel + d) : ev.key === 'Home' ? 0 : n - 1, {suit: true});
      }
    });
  }
  function toucher(x, y) {
    // un point de la Terre : la ville la plus proche du doigt
    const K = window.GLOBE.camera(E.cam);
    let m = null;
    LX.forEach((g) => {
      if (g.k === 'guadeloupe' || !g.L.some((i) => F.includes(S[i]))) return;
      const q = K.projeter(g.p);
      if (!q[2]) return;
      const d = Math.hypot(q[0] - x, q[1] - y);
      if (d < 34 && (!m || d < m.d)) m = {d, g};
    });
    if (m) ouvrirLieu(m.g.k.split(','));
    else {
      const h = K.projeter(E.but);
      if (h[2] && Math.hypot(h[0] - x, h[1] - y) < 30) dire('Chez toi');
    }
  }
  function ouvrirLieu(ks) {
    // d'abord s'approcher ; quand on ne peut plus séparer, la liste
    const L = LX.filter((g) => ks.includes(g.k));
    if (!L.length) return;
    const n = L.flatMap((g) => g.L.filter((i) => F.includes(S[i])));
    if (L.length > 1 && I.z < TROP * 0.9 && !L.every((g) => PRES(g, L[0]))) {
      const la = L.map((g) => g.lat),
        lo = L.map((g) => g.lon),
        e = Math.max(Math.max(...la) - Math.min(...la), (Math.max(...lo) - Math.min(...lo)) * 0.75, 0.6);
      if (I.sel >= 0) choisir(-1, {reste: true});
      aller(
        (Math.max(...la) + Math.min(...la)) / 2,
        (Math.max(...lo) + Math.min(...lo)) / 2,
        bor(Math.max(I.z * 1.7, Math.min(I.L * 0.42, I.H * 0.3) / ((e * R0()) / 57.3)), 1, TROP)
      );
      return;
    }
    if (n.length === 1) {
      choisir(F.indexOf(S[n[0]]), {force: true});
      return;
    }
    ficheLieu(
      n.map((i) => S[i]),
      nommer({L})
    );
  }
  let tD = 0;
  function dire(t) {
    const z = $('mo-dit');
    z.textContent = t;
    z.hidden = false;
    clearTimeout(tD);
    tD = setTimeout(() => {
      z.hidden = true;
    }, 1900);
  }

  /* ---------- les fiches ---------- */
  const ICT = {mesure: '#46f0d2', fil: '#ffd36a', piste: '#b2ec7b', fiche: '#b2ec7b', calcul: '#8fceff', prix: '#46f0d2', meteo: '#8fceff'};
  // pourquoi le chiffre lu chez cette source ne compte pas, ou qui d'autre le donne
  const DE_COTE = {
    essai: "à l'essai, ne compte pas encore",
    vieille: 'lu il y a trop longtemps pour compter',
    impossible: 'chiffre impossible, écarté'
  };
  function compte(m, x) {
    if (x.role === 'contre') return 'pas comme les autres';
    if (x.role === 'avant' || /^(retard|panne)$/.test(x.etat)) return dit((x.pourquoi || 'ne répond plus').replace(/^avant/, 'lu avant'));
    if (DE_COTE[x.etat]) return DE_COTE[x.etat];
    if (m.badge === 'attend') return 'à relire : il a pu changer';
    const n = m.accord.length - 1;
    return n < 1 ? 'seule à le donner' : (m.badge === 'sur' ? 'confirmé par ' : 'comme ') + n + ' autre' + (n > 1 ? 's' : '');
  }
  function rang(x) {
    // ce qu'une source t'apprend, et où ça mène
    const M = NEO.M,
      m = x.type === 'mesure' ? X().trouver(M, x.id) : null;
    if (m)
      return NEO.ligne(dit(m.nom), dit(x.etat === 'retard' ? 'en retard' : x.v == null ? 'muette' : X().ecrire(m, x.v)), {
        puce: x.role === 'contre' ? '#ff8d78' : ICT.mesure,
        sous: compte(m, x),
        act: 'ms-ouvrir',
        data: ' data-id="' + B().esc(m.id) + '"'
      });
    if (x.type === 'fil') return NEO.ligne(dit(x.t), '', {puce: ICT.fil, act: 'fi-ouvrir', data: ' data-id="' + B().esc(x.id) + '"'});
    if (x.type === 'piste') return NEO.ligne(dit(x.t), '', {puce: ICT.piste, act: 'mo-piste', data: ' data-id="' + B().esc(x.id) + '"'});
    if (x.type === 'titre')
      return NEO.ligne(dit(x.t), '', {
        puce: '#ffdb8a',
        sous: 'pas encore vérifié',
        act: 'mt-ouvrir',
        data: ' data-id="' + B().esc(x.id) + '"'
      });
    if (x.type === 'prix') return NEO.ligne(dit(x.t), '', {puce: ICT.prix, act: 'mo-vers', data: ' data-e="explorer" data-b="inflation"'});
    return NEO.ligne(dit(x.t), '', {puce: ICT[x.type]});
  }
  function ficheSource(id) {
    const s = (S.length ? S : lues(NEO.M)).find((x) => x.id === id);
    if (!s) return;
    const M = NEO.M,
      G = [
        ['mesure', 'Ses chiffres'],
        ['fil', 'Ses nouvelles'],
        ['piste', "Tes pistes qui s'appuient dessus"],
        ['fiche', 'Fiches de ta veille'],
        ['prix', 'Les prix'],
        ['titre', 'Ses titres pour toi'],
        ['page', 'Ses titres'],
        ['calcul', 'Dans tes calculs'],
        ['meteo', 'La météo']
      ],
      P = X()
        .sante(M)
        .L.filter((m) => m.accord.some((x) => x.org === id))
        .map((m) => ({m, n: X().sans(M, m, [id])})),
      perd = P.filter((p) => p.n.verdict !== 'sur' && p.m.verdict === 'sur'),
      tombe = P.filter((p) => p.n.verdict === 'gardee'),
      u = s.L.map((x) => x.u).find((x) => /^https:/.test(x || ''));
    NEO.feuille({
      titre: B().esc(s.nom),
      id: 'mo-s-' + id,
      html:
        '<p class="n-note mo-ou">' +
        dit(
          ouEst(s) +
            '. ' +
            luLe(s).replace(/^./, (c) => c.toUpperCase()) +
            (s.par.includes('robot') ? ', par ton robot.' : s.par.includes('page') && s.par.length === 1 ? ', par cette page.' : '.')
        ) +
        '</p>' +
        G.map(([k, t]) => {
          const L = s.L.filter((x) => x.type === k);
          return L.length ? '<h3>' + t + '</h3><div class="n-liste">' + L.map(rang).join('') + '</div>' : '';
        }).join('') +
        (P.length
          ? '<h3>Si elle se taisait</h3><p>' +
            (tombe.length ? dit(tombe.map((p) => p.m.nom).join(', ') + ' : je garderais la dernière valeur, avec sa date.') + ' ' : '') +
            (perd.length
              ? dit(
                  (perd.length > 1 ? perd.length + " chiffres n'auraient" : perd[0].m.nom + " n'aurait") +
                    " plus qu'une source : je le dirais, et j'en chercherais une autre."
                )
              : tombe.length
                ? ''
                : 'Rien ne changerait : ses chiffres sont confirmés par au moins deux autres.') +
            '</p>'
          : '') +
        (u
          ? '<div class="d-boutons"><a class="d-bt" href="' +
            B().esc(u) +
            '" target="_blank" rel="noopener"><span>Ouvrir la page lue</span></a></div>'
          : '')
    });
  }
  function ficheLieu(L, nom) {
    NEO.feuille({
      titre: B().esc(nom),
      html:
        '<p class="n-note">' +
        B().plural(L.length, 'source') +
        '.</p><div class="n-liste">' +
        L.slice()
          .sort((a, c) => c.L.length - a.L.length || a.nom.localeCompare(c.nom))
          .map((s) =>
            NEO.ligne(dit(s.nom), String(s.L.length), {sous: dit(resume(s)), act: 'mo-source', data: ' data-id="' + B().esc(s.id) + '"'})
          )
          .join('') +
        '</div>'
    });
  }
  function ficheVerif() {
    const Q = X().sante(NEO.M),
      V = X().VERDICTS,
      n = (k, t) => {
        const L = Q.L.filter((m) => m.badge === k);
        return L.length
          ? '<h3>' +
              t +
              '</h3><div class="n-liste">' +
              L.map((m) =>
                NEO.ligne(dit(m.nom), dit(X().ecrire(m)), {
                  puce: V[k][1],
                  sous: dit(m.accord.map((x) => x.nom).join(', ')),
                  act: 'ms-ouvrir',
                  data: ' data-id="' + B().esc(m.id) + '"'
                })
              ).join('') +
              '</div>'
          : '';
      };
    NEO.feuille({
      titre: 'Comment je vérifie',
      id: 'mo-verif',
      html:
        "<ol class=\"mo-regles\"><li><b>Deux organismes.</b> Un chiffre n'est confirmé que si deux organismes différents donnent le même. Deux pages du même site comptent pour une.</li><li><b>Une lecture vieillit.</b> Passé son délai, elle ne compte plus et je la relis.</li><li><b>Une source se tait.</b> Les autres prennent sa place. S'il n'en reste aucune, je garde la dernière valeur, avec sa date.</li><li><b>Un chiffre impossible.</b> Un SMIC à 189 € est une erreur de lecture : il est écarté.</li><li><b>Un chiffre fixé à date.</b> Le gazole change le 1er du mois. Dès que j'ai lu le nouveau prix, les lectures d'avant ne comptent plus.</li></ol>" +
        n('desaccord', 'En désaccord') +
        n('gardee', 'Dernière valeur gardée') +
        n('attend', 'À relire, le jour où ils ont pu changer vient de passer') +
        n('seule', 'Une seule source') +
        n('officielle', 'Donnés par leur source officielle') +
        n('sur', 'Confirmés par deux organismes ou plus')
    });
  }
  function ficheLire() {
    const L = [
      ['Un trait', "Un organisme que je lis, de la ville de son siège jusqu'à chez toi. En pointillé corail : il ne répond plus."],
      ['Un chiffre qui voyage', "Celui que cette source m'a donné à sa dernière lecture."],
      ['La lumière', 'Le jour et la nuit sont ceux de maintenant, et les villes allumées sont de vraies photos de nuit de la NASA.'],
      ['La molette', "Une barre par source, d'ouest en est. Plus elle est haute, plus cette source t'apprend de choses."]
    ];
    NEO.feuille({
      titre: 'Lire cette Terre',
      html:
        '<div class="n-liste">' +
        L.map((x) => NEO.ligne(x[0], '', {sous: x[1]})).join('') +
        '</div><h3>Les gestes</h3><div class="n-liste">' +
        NEO.ligne('Glisser de côté', 'tourner') +
        NEO.ligne('Pincer', 'approcher') +
        NEO.ligne('Toucher une ville', 'ses sources') +
        NEO.ligne('Glisser sur la molette', 'voyager') +
        '</div><p class="n-note">Le siège vient des mentions légales de chaque site. Quand je n\'ai pas trouvé la ville, le trait part du milieu de la France.</p>'
    });
  }

  /* ---------- l'écran ---------- */
  function monter(n) {
    el = n;
    el.className = 'x-heros mo-heros';
    el.innerHTML =
      '<div class="x-ciel mo-ciel" id="mo-ciel" tabindex="0" role="group" aria-label="La Terre et tes sources. Flèches : tourner. Plus et moins : approcher."><canvas id="mo-gl" aria-hidden="true"></canvas><div class="mo-vols" id="mo-vols" aria-hidden="true"></div><div class="mo-noms" id="mo-noms"><span class="mo-toi" id="mo-toi">Toi</span></div></div><div class="x-tete mo-tete" id="mo-tete"><h1 class="n-etiq" id="mo-etiq"></h1><p class="x-grand" id="mo-grand"></p><button type="button" class="x-sous" data-act="mo-verif"><span id="mo-sous"></span>' +
      NEO.svg(NEO.IC.suite, 16) +
      '<small id="mo-petit"></small></button></div>' +
      '<div class="l-outils mo-outils"><button type="button" class="n-rond" data-act="mo-centre" id="mo-centre" aria-label="Revenir à la vue de départ" hidden>' +
      NEO.svg('<circle cx="12" cy="12" r="3"/><path d="M12 3.500v3M12 17.500v3M3.500 12h3M17.500 12h3"/>', 22) +
      '</button><button type="button" class="n-rond" data-act="mo-revoir" aria-label="Revoir l\'arrivée">' +
      NEO.svg('<path d="M4.500 12a7.500 7.500 0 107.500-7.500A7.500 7.500 0 006 7.500L4.500 9M4.500 4.500V9H9"/>', 22) +
      '</button><button type="button" class="n-rond" data-act="mo-lire" aria-label="Lire cette Terre">' +
      NEO.svg('<path d="M9.2 9a3 3 0 115 2.300c-1.200 1-2.200 1.500-2.200 3.200M12 18.200v.1"/>', 22) +
      '</button></div>' +
      '<button type="button" class="x-lu mo-lu" id="mo-lu" data-act="mo-ouvrir" hidden></button><p class="l-dit" id="mo-dit" role="status" hidden></p><div class="x-pied l-pied mo-pied" id="mo-pied"><div class="x-leg l-futurs mo-themes" id="mo-themes" role="group" aria-label="Quel sujet"></div><div class="l-temps"><button type="button" class="r-jouer" id="mo-jouer" data-act="mo-jouer"></button><div class="l-fil mo-fil" id="mo-fil" tabindex="0" role="slider" aria-label="Source" aria-valuemin="1"><i class="mo-pouce" id="mo-pouce" hidden></i></div></div></div>';
    cv = $('mo-gl');
    try {
      SC = window.GLOBE ? window.GLOBE.creer(cv, reveiller) : null;
    } catch (e) {
      console.warn(e.message);
      SC = null;
    }
    if (!SC) {
      if (!cv.getContext('2d')) {
        const c = cv.cloneNode();
        cv.replaceWith(c);
        cv = c;
      }
      plat = true;
      el.classList.add('mo-plat');
    }
    gestes($('mo-ciel'), $('mo-fil'));
    tour(false);
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (L) => {
          I.visible = L[L.length - 1].isIntersecting;
          reveiller();
        },
        {rootMargin: '40px'}
      ).observe(el);
    document.addEventListener('visibilitychange', () => {
      dernier = 0;
      reveiller();
    });
    if ('ResizeObserver' in window)
      new ResizeObserver(() => {
        mesurer();
        molette();
        refaire = true;
        reveiller();
      }).observe(el);
    setInterval(() => {
      if (actif()) {
        ciel();
        if (I.sel >= 0) carte();
      }
    }, 60000);
  }
  function film() {
    if (NEO.reduit || window.SANSFILM || NEO.filmVu('agent')) {
      finFilm();
      E.trace = 1.01;
      I.lat = DEPART.lat;
      I.lon = DEPART.lon;
      I.z = 1;
      return;
    }
    choisir(-1, {force: true});
    I.lat = 8;
    I.lon = 58;
    I.z = 0.72;
    E.trace = 0;
    I.compte = 0;
    I.but = null;
    aller(DEPART.lat, DEPART.lon, 1, {d: 3, film: 1});
    I.vol.creux = 0;
    I.film = true;
    lire();
  }
  function entrer(M, T, n) {
    if (!X() || !window.GLOBE) return;
    const neuf = el !== n;
    if (neuf) monter(n);
    mesurer();
    ciel();
    ranger(M);
    themes();
    if (neuf && premiere) {
      premiere = false;
      film();
    }
    lire();
    molette();
    carte();
    reveiller();
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(() => {
        [...$('mo-noms').children].forEach((k) => {
          k._l = 0;
        });
        reveiller();
      });
    if (neuf && NEO.surDefil) NEO.surDefil();
  }
  entrer.tient = true;
  NEO.ENTREES.agent = entrer;
  NEO.avances.push([
    'les titres du matin',
    function* (M) {
      if (window.MATIN) window.MATIN.sites(M);
      yield;
      lues(M);
    },
    4
  ]);
  Object.assign(NEO.ACTES, {
    'mo-theme': (b) => {
      const s = F[I.sel];
      I.theme = I.theme === b.dataset.k ? '' : b.dataset.k;
      if (I.tour) tour(false);
      filtrer();
      I.sel = s ? F.indexOf(s) : -1;
      themes();
      lire();
      molette();
      carte();
      etats();
      NEO.monde.sur.forEach((f) => {
        try {
          f(I.theme);
        } catch (e) {
          console.error(e);
        }
      });
      reveiller();
    },
    'mo-jouer': () => tour(!I.tour),
    'mo-lire': ficheLire,
    'mo-verif': ficheVerif,
    'mo-revoir': () => {
      if (I.tour) tour(false);
      film();
      reveiller();
    },
    'mo-centre': () => {
      choisir(-1);
      I.but = null;
      aller(DEPART.lat, DEPART.lon, 1);
    },
    'mo-lieu': (b) => {
      if (I.tour) tour(false);
      I.but = null;
      ouvrirLieu(b.dataset.k.split(','));
    },
    'mo-ouvrir': () => {
      if (F[I.sel]) {
        if (I.tour) tour(false);
        ficheSource(F[I.sel].id);
      }
    },
    'mo-source': (b) => ficheSource(b.dataset.id),
    'mo-piste': (b) => {
      if (NEO.fichePiste) NEO.fichePiste(b.dataset.id);
    },
    'mo-vers': (b) => {
      const k = b.dataset.b;
      NEO.fermer(() => {
        if (NEO.espace !== b.dataset.e) NEO.aller(b.dataset.e);
        setTimeout(() => NEO.sommaire && NEO.sommaire.aller(k), 60);
      });
    }
  });
  NEO.monde = {
    etat: I,
    scene: E,
    sur: [],
    sources: toutes,
    relire,
    filtre: () => F,
    lieux: () => LX,
    groupes: () => GR,
    choisir,
    aller,
    tour,
    film,
    ficheSource,
    ficheVerif,
    DESSIN,
    ouEst,
    theme: (k) => {
      if ((I.theme || '') !== k) NEO.ACTES['mo-theme']({dataset: {k: k || I.theme}});
    },
    image: (ms) => {
      ciel();
      peindre(ms);
    },
    avancer
  };
})();
