'use strict';
/* Repères de vie : un jour où quelque chose a changé. Le drapeau se pose n'importe où sur tes années, et la page compare
   la même durée des deux côtés, poste par poste, puis dit si l'écart résiste au hasard (moteur/avantapres.js).
   Deux repères arrivent tout seuls, lus dans ta fiche : ton contrat et ta voiture. Les époques trouvées par le calcul se proposent aussi.
   Chaque repère se montre dans le décor, se pose sur le calendrier et sur les courbes, et le cerveau comprend « depuis la voiture ».
   Rangé dans tes réglages : les mêmes sur tous tes appareils. */
(function () {
  const NEO = window.NEO,
    C = window.CERVEAU,
    H = window.TEMPS,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    REG = () => window.BUDGET_PLUS_API.REG;
  const bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
  const bas = (s) => B().min1(s),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const FANION = '<path d="M6 21V4"/><path d="M6 4.500h11.500l-3 4 3 4H6"/>',
    APRES = '#46f0d2';
  const TAMPON = {peut: 'probable', contrat: 'abonnement'};
  const MOTS_VERDICT = {net: "C'est net", peut: 'Probable', hasard: 'Rien de net', tot: 'Trop tôt pour le dire'};

  /* ---------- la liste ---------- */
  let CL = null;
  const oublier = () => {
    CL = null;
    CT.clear();
  };
  const enregistres = () => {
    const L = REG().get('reperes', []);
    return Array.isArray(L) ? L.filter((x) => x && (x.d || x.non)) : [];
  };
  const garder = (L) => {
    REG().set('reperes', L);
    oublier();
    if (NEO.vigieOublier) NEO.vigieOublier('jalon');
  };
  const objet = (x) => {
    if (typeof x !== 'string') return x || {};
    try {
      return JSON.parse(x) || {};
    } catch (z) {
      return {};
    }
  };
  const an = (d) => B().fj(d) + ' ' + d.slice(0, 4);
  function liste() {
    // les tiens, puis ceux que ta fiche connaît
    if (CL && CL.M === NEO.M) return CL.L;
    const R = enregistres(),
      non = new Set(R.filter((x) => x.non).map((x) => x.non));
    const L = R.filter((x) => /^\d{4}-\d\d-\d\d$/.test(x.d || '')).map((x) => ({
      id:
        'm' +
        x.d +
        NEO.plat(x.t || '')
          .trim()
          .replace(/ /g, '-'),
      d: x.d,
      t: String(x.t || 'Ce jour-là').slice(0, 40),
      moi: 1
    }));
    const pr = NEO.M.profil || {},
      met = (cle, d, t) => {
        const j = String(d || '').slice(0, 10);
        if (/^\d{4}-\d\d-\d\d$/.test(j) && !non.has(cle) && !L.some((x) => x.d === j)) L.push({id: cle, d: j, t, fiche: 1});
      };
    met('contrat', objet(pr.contrat).debut, 'Ton contrat');
    met('voiture', objet(pr.voiture).achetee_le, 'La voiture');
    L.sort((x, y) => (x.d < y.d ? -1 : 1));
    CL = {M: NEO.M, L};
    return L;
  }
  function epoques() {
    // trouvées par le calcul, avec leur titre à elles
    if (!NEO.chapitres) return [];
    const L = liste();
    return NEO.chapitres
      .liste()
      .slice(1)
      .map((c) => ({id: 'e' + c.a, d: c.a, t: c.titre, epoque: 1}))
      .filter((x) => !L.some((y) => Math.abs(B().diffDays(x.d, y.d)) <= 5));
  }
  const tous = () =>
    liste()
      .concat(epoques())
      .sort((x, y) => (x.d < y.d ? -1 : 1));
  const trouver = (id) =>
    tous().find((x) => x.id === id) || (/^\d{4}-\d\d-\d\d$/.test(id) ? {id, d: id, t: 'Le ' + an(id), libre: 1} : null);
  // « Ton contrat » dans une phrase : « depuis ton contrat » ; « Le retour… » : « depuis le retour… »
  const date = (x) => (x.libre ? '' : ' (' + an(x.d) + ')'); // un jour sans nom se nomme déjà par sa date
  const depuis = (x) =>
    x.libre
      ? 'depuis le ' + an(x.d)
      : /^(le|la|les|l'|ton|ta|tes|mon|ma|mes|un|une)\b/i.test(x.t)
        ? 'depuis ' + bas(x.t).replace(/^mon /, 'ton ').replace(/^ma /, 'ta ').replace(/^mes /, 'tes ')
        : 'depuis « ' + x.t + ' »';

  /* ---------- mesurer ---------- */
  let J = null,
    CL0 = null;
  const CT = new Map();
  function jours() {
    // la dépense de chaque jour, cumulée : la moyenne de n'importe quelle durée se lit en une soustraction
    const L = NEO.base(NEO.M).L;
    if (J && J.L === L) return J;
    const auj = H.num(NEO.M.connuLe), // le passé s'arrête au dernier jour que ta banque a montré
      j0 = L.reduce((m, x) => Math.min(m, x.j), auj),
      n = auj - j0 + 1,
      V = new Float64Array(n),
      S = new Float64Array(n + 1);
    L.forEach((x) => {
      if (x.k !== 'depense' && x.k !== 'rembachat') return;
      const i = x.j - j0;
      if (i >= 0 && i < n) V[i] -= x.v;
    });
    for (let i = 0; i < n; i++) S[i + 1] = S[i] + V[i];
    J = {M: NEO.M, L, auj, j0, n, V, S};
    return J;
  }
  // l'écart se dit en euros ronds, comme les deux moyennes à côté : 1 011 moins 603 font 408, pas 407
  const ecr = (t) => Math.round(t.ap) - Math.round(t.av);
  function rapide(j) {
    // les deux moyennes, tout de suite : c'est ce qui suit ton doigt
    const D = jours(),
      i = j - D.j0,
      n = Math.min(D.auj - j + 1, i, 365);
    if (n < 1) return null;
    const m = window.AVANTAPRES.MOIS;
    const av = r2(((D.S[i] - D.S[i - n]) / n) * m),
      ap = r2(((D.S[i + n] - D.S[i]) / n) * m);
    return {j, n, av, ap, d: r2(ap - av), court: n < 28};
  }
  // tes abonnements : les postes à montant fixe, sauf les frais de la banque
  const fixes = () =>
    (NEO.M.D.enveloppes || []).filter((x) => x.type === 'fixe' && x.categorie !== 'Frais bancaires').map((x) => x.categorie);
  function mesure(j) {
    // gardée tant que la liste d'opérations est la même (les noms de lieux peuvent arriver après la page)
    const D = jours();
    if (CL0 !== D.L) {
      CT.clear();
      CL0 = D.L;
    }
    if (!CT.has(j)) {
      if (CT.size > 40) CT.clear();
      CT.set(j, window.AVANTAPRES.mesurer(D.L, j, {auj: D.auj, fixes: fixes()}));
    }
    return CT.get(j);
  }
  const fois = (p) => Math.max(p < 0.01 ? 0 : 1, Math.round(p * 100));
  const enClair = (r) =>
    r.court
      ? 'Il faut 4 semaines de chaque côté pour comparer. ' +
        (r.n > 0 ? 'Il y en a ' + (r.n < 7 ? "moins d'une" : Math.floor(r.n / 7)) + '.' : '')
      : r.tot.verdict === 'hasard'
        ? "D'habitude, tes semaines bougent autant : un écart pareil arrive par hasard " + fois(r.tot.p) + ' fois sur 100.'
        : fois(r.tot.p)
          ? "Un écart pareil n'arrive par hasard que " + fois(r.tot.p) + ' fois sur 100.'
          : "Un écart pareil n'arrive presque jamais par hasard (essayé 2 000 fois).";

  /* ---------- l'instrument : un drapeau à faire glisser sur ta vie ---------- */
  const S = {j: null, id: null, W: 0, H: 196, prise: false, raf: 0, vague: 0};
  let zone,
    cv,
    ctx,
    att = 0;
  const jx = (j) => ((j - S.a) / (S.z - S.a)) * S.W,
    xj = (x) => Math.round(S.a + (x / S.W) * (S.z - S.a));
  function tailler() {
    const D = jours(),
      F = liste()
        .filter((x) => x.d > NEO.M.today)
        .map((x) => H.num(x.d));
    S.a = D.j0;
    S.z = Math.max(D.auj + 1, ...F.map((j) => j + 6));
    S.W = zone.clientWidth;
    const d = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = S.W + 'px';
    cv.style.height = S.H + 'px';
    cv.width = Math.round(S.W * d);
    cv.height = Math.round(S.H * d);
    S.d = d;
    const pas = S.W < 440 ? 7 : 7,
      N = Math.ceil(D.n / pas),
      T = new Array(N).fill(0);
    for (let i = 0; i < D.n; i++) T[N - 1 - Math.floor((D.n - 1 - i) / pas)] += D.V[i];
    S.T = T;
    S.pas = pas;
    const V = T.slice().sort((x, y) => x - y);
    S.mx = Math.max(1, V[Math.floor(V.length * 0.965)]) * 1.12; // une semaine géante ne rapetisse pas toutes les autres
  }
  function dessiner(t) {
    S.raf = 0;
    if (!cv || !cv.isConnected || !S.W) return;
    const D = jours(),
      base = S.H - 26,
      haut = 34,
      Y = (v) => base - bor(v / S.mx, 0, 1) * (base - haut),
      r = rapide(S.j),
      xf = jx(S.j);
    ctx.setTransform(S.d, 0, 0, S.d, 0, 0);
    ctx.clearRect(0, 0, S.W, S.H);
    const N = S.T.length,
      l = Math.max(1.2, (7 / (S.z - S.a)) * S.W - 1);
    const barres = (col, x0, x1) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, Math.max(0, x1 - x0), S.H);
      ctx.clip();
      ctx.fillStyle = col;
      for (let w = 0; w < N; w++) {
        const v = S.T[w];
        if (v <= 0) continue;
        const x = jx(D.auj + 1 - (N - w) * 7),
          y = Y(v);
        ctx.fillRect(x, y, l, base - y);
        if (v > S.mx) {
          ctx.clearRect(x - 0.5, haut + 5, l + 1, 2);
        }
      }
      ctx.restore();
    };
    barres('rgba(199,192,232,.20)', 0, S.W);
    if (r) {
      const x0 = jx(S.j - r.n),
        x1 = jx(S.j + r.n),
        ya = Y((r.av / 365.25) * 84),
        yb = Y((r.ap / 365.25) * 84);
      ctx.fillStyle = 'rgba(189,185,205,.09)';
      ctx.fillRect(x0, haut - 8, xf - x0, base - haut + 8);
      ctx.fillStyle = 'rgba(70,240,210,.09)';
      ctx.fillRect(xf, haut - 8, x1 - xf, base - haut + 8);
      barres('rgba(189,185,205,.72)', x0, xf);
      barres('rgba(70,240,210,.78)', xf, x1);
      ctx.lineCap = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(11,9,25,.72)';
      const trait = () => {
        ctx.beginPath();
        ctx.moveTo(x0 + 3, ya);
        ctx.lineTo(Math.max(x0 + 3, xf - 4), ya);
        ctx.moveTo(xf + 4, yb);
        ctx.lineTo(Math.max(xf + 4, x1 - 3), yb);
      };
      trait();
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.strokeStyle = '#fff';
      trait();
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(222,217,244,.34)';
    ctx.fillRect(0, base, S.W, 1); // le fil du temps
    ctx.font = '600 14px Instrument,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#c3bed6';
    for (let y = +H.iso(S.a).slice(0, 4) + 1; y <= +H.iso(S.z).slice(0, 4); y++) {
      const x = jx(H.num(y + '-01-01'));
      if (x > 4 && x < S.W - 4) {
        ctx.fillRect(x, base, 1, 6);
        if (x > 20 && x < S.W - 20) ctx.fillText(y, x, S.H - 5);
      }
    }
    if (S.z > D.auj + 2) {
      const x = jx(D.auj);
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = '#ffdb8a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, haut);
      ctx.lineTo(x, base);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    tous().forEach((x) => {
      const j = H.num(x.d);
      if (Math.abs(j - S.j) < 3) return;
      const p = jx(j);
      if (p < 0 || p > S.W) return;
      ctx.strokeStyle = x.epoque ? 'rgba(228,224,243,.36)' : 'rgba(255,211,106,.8)';
      ctx.fillStyle = x.epoque ? 'rgba(200,232,246,.5)' : '#ffd36a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p, 16);
      ctx.lineTo(p, x.epoque ? 28 : base);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p, 15);
      ctx.lineTo(p + 8, 18.5);
      ctx.lineTo(p, 22);
      ctx.fill();
    });
    drapeau(ctx, xf, base, base - 6, t || 0, S.prise);
    if (S.vague > 0 && !NEO.reduit) {
      S.vague--;
      S.raf = requestAnimationFrame(dessiner);
    }
  }
  function drapeau(c, x, y, h, t, tenu) {
    // une hampe et un fanion qui prend le vent
    c.save();
    c.translate(x, y);
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(8,7,18,.7)';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -h);
    c.stroke();
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -h);
    c.stroke();
    const l = tenu ? 30 : 26,
      g = x + l > S.W - 2 ? -1 : 1,
      v = NEO.reduit ? 0 : t / 150;
    c.fillStyle = APRES;
    c.strokeStyle = '#0b0a1c';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, -h);
    const N = 9,
      o = (k) => Math.sin(v - k * 0.72) * k * 0.3;
    for (let k = 1; k <= N; k++) c.lineTo((g * l * k) / N, -h + o(k));
    c.lineTo(g * l * 0.76, -h + 9 + o(7));
    for (let k = N; k >= 0; k--) c.lineTo((g * l * k) / N, -h + 18 + o(k));
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, 0, tenu ? 7 : 5.5, 0, 7);
    c.fill();
    c.strokeStyle = '#0b0a1c';
    c.stroke();
    c.restore();
  }
  const bouger = () => {
    S.vague = 90;
    if (!S.raf) S.raf = requestAnimationFrame(dessiner);
  };
  function poserSur(j, id, fini) {
    // le drapeau change de jour : les chiffres suivent aussitôt, le verdict arrive quand tu lâches
    const D = jours();
    S.j = bor(j, S.a + 1, S.z - 1);
    S.id = id || null;
    bouger();
    clearTimeout(att);
    ecrire(null);
    att = setTimeout(
      () => {
        if (zone && zone.isConnected) ecrire(S.j <= D.auj ? mesure(S.j) : null, true);
      },
      fini ? 20 : 240
    );
  }
  function haltere(x, mx, r) {
    // avant et après, sur la même échelle
    const a = bor(x.av / mx, 0, 1) * 100,
      b = bor(x.ap / mx, 0, 1) * 100,
      c = window.HORIZON.TEINTE[(B().groupOf(x.cat) || {}).nom] || '#8fceff';
    return (
      '<button type="button" class="rv-p ' +
      x.verdict +
      '" data-act="rv-poste" data-cat="' +
      e(x.cat) +
      '" data-j="' +
      r.jour +
      '" style="--c:' +
      c +
      '"><span class="rv-pn">' +
      e(x.cat) +
      (TAMPON[x.verdict] ? ' <small>' + TAMPON[x.verdict] + '</small>' : '') +
      '</span><span class="rv-pv">' +
      P0(Math.max(0, x.av)) +
      ' <i>puis</i> <b>' +
      P0(Math.max(0, x.ap)) +
      '</b></span>' +
      '<span class="rv-h" aria-hidden="true"><i style="left:' +
      Math.min(a, b).toFixed(1) +
      '%;width:' +
      Math.abs(a - b).toFixed(1) +
      '%"></i><u class="av" style="left:' +
      a.toFixed(1) +
      '%"></u><u style="left:' +
      b.toFixed(1) +
      '%"></u></span></button>'
    );
  }
  const bougent = (r) => r.postes.filter((x) => /^(net|peut|contrat)$/.test(x.verdict) && Math.max(x.av, x.ap) > 0 && Math.abs(x.d) >= 3);
  const halteres = (L, r) => {
    const mx = Math.max(1, ...L.map((x) => Math.max(x.av, x.ap)));
    return '<div class="rv-hs">' + L.map((x) => haltere(x, mx, r)).join('') + '</div>';
  };
  const titreDe = (j, id) => {
    const x = id ? trouver(id) : tous().find((y) => H.num(y.d) === j);
    return x || {id: H.iso(j), d: H.iso(j), t: maj(B().fjj(H.iso(j))), libre: 1};
  };
  function ecrire(r, fini) {
    const q = rapide(S.j),
      x = titreDe(S.j, S.id),
      futur = S.j > jours().auj,
      o = $('rv-dit');
    if (!o) return;
    const d = H.iso(S.j),
      ec = q ? ecr(q) : 0;
    $('rv-nom').innerHTML = '<b>' + e(x.t) + '</b><span>' + (x.libre ? d.slice(0, 4) : an(d)) + '</span>';
    $('rv-deux').innerHTML =
      futur || !q
        ? ''
        : '<div><small>Avant</small><strong>' +
          P0(q.av) +
          '</strong><span>par mois</span></div><div class="ap"><small>Après</small><strong>' +
          P0(q.ap) +
          '</strong><span>par mois</span></div>';
    if (futur) {
      o.innerHTML =
        '<p class="d-phrase">C\'est dans <b>' +
        B().plural(B().diffDays(NEO.M.today, d), 'jour') +
        '</b>. Je commencerai à comparer ce jour-là.</p>';
      $('rv-suite').innerHTML = pied(x, null);
      return;
    }
    if (!q) {
      o.innerHTML = '';
      return;
    }
    const mot = Math.abs(ec) < 1 ? "autant qu'avant" : P0(Math.abs(ec)) + (ec > 0 ? ' de plus' : ' de moins') + ' par mois';
    o.innerHTML =
      '<p class="d-phrase">Après, tu dépenses <b>' +
      mot +
      '</b>.' +
      (r ? ' <em class="rv-v ' + r.tot.verdict + '">' + MOTS_VERDICT[r.tot.verdict] + '</em>' : '') +
      '</p><p class="n-note">' +
      (r ? enClair(r) + ' ' : '') +
      B().plural(q.n, 'jour') +
      ' de chaque côté.</p>';
    if (!r) {
      if (!fini) $('rv-suite').classList.add('attend');
      return;
    }
    $('rv-suite').classList.remove('attend');
    $('rv-suite').innerHTML = pied(x, r);
    document.querySelectorAll('#rv-puces button').forEach((b) => {
      const on = b.dataset.id === x.id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (on && !S.prise) {
        const z = b.parentElement,
          d = b.offsetLeft - z.offsetLeft;
        if (d < z.scrollLeft || d + b.offsetWidth > z.scrollLeft + z.clientWidth) z.scrollLeft = Math.max(0, d - 24);
      } // la puce choisie reste visible
    });
  }
  function pied(x, r) {
    const L = r && !r.court ? bougent(r) : [],
      T = L.slice(0, 4);
    return (
      (T.length
        ? '<h3>Ce qui a le plus bougé, par mois</h3>' + halteres(T, r)
        : r && !r.court
          ? '<p class="n-note">Aucun poste ne bouge plus que d\'habitude.</p>'
          : '') +
      '<div class="d-boutons">' +
      (r && !r.court
        ? '<button type="button" class="d-bt fort" data-act="rv-ouvrir" data-id="' + e(x.id) + '">Tout ce qui a changé</button>'
        : '') +
      (x.libre || x.epoque
        ? '<button type="button" class="d-bt" data-act="rv-poser" data-d="' +
          x.d +
          '"' +
          (x.epoque ? ' data-t="' + e(x.t) + '"' : '') +
          '>Poser un repère ici</button>'
        : '<button type="button" class="d-bt" data-act="rv-changer" data-id="' + e(x.id) + '">Modifier</button>') +
      '</div>'
    );
  }
  const puces = () =>
    '<div class="rv-puces" id="rv-puces" role="group" aria-label="Tes repères">' +
    tous()
      .reverse()
      .map(
        (x) =>
          '<button type="button" class="' +
          (x.epoque ? 'ep' : '') +
          '" data-act="rv-aller" data-id="' +
          e(x.id) +
          '">' +
          NEO.svg(FANION, 15) +
          e(x.t) +
          '</button>'
      )
      .join('') +
    '</div>';
  function brancher() {
    let x0 = 0,
      y0 = 0,
      sur = false;
    const pos = (ev) => ev.clientX - cv.getBoundingClientRect().left,
      prendre = (ev) => {
        const x = pos(ev);
        let j = xj(x),
          pres = null;
        tous().forEach((y) => {
          const p = Math.abs(jx(H.num(y.d)) - x);
          if (p < 5 && (!pres || p < pres.p)) pres = {p, y};
        });
        poserSur(pres ? H.num(pres.y.d) : j, pres && pres.y.id);
      };
    cv.addEventListener('pointerdown', (ev) => {
      if (ev.button) return;
      x0 = ev.clientX;
      y0 = ev.clientY;
      sur = true;
      if (ev.pointerType === 'mouse') {
        S.prise = true;
        try {
          cv.setPointerCapture(ev.pointerId);
        } catch (z) {}
        prendre(ev);
      }
    });
    cv.addEventListener('pointermove', (ev) => {
      if (!sur) return;
      if (!S.prise) {
        const dx = Math.abs(ev.clientX - x0),
          dy = Math.abs(ev.clientY - y0);
        if (dx < 5 || dx < dy) return;
        S.prise = true;
        try {
          cv.setPointerCapture(ev.pointerId);
        } catch (z) {}
      }
      prendre(ev);
    });
    const fin = (ev) => {
      if (sur && !S.prise && ev.type === 'pointerup') prendre(ev);
      sur = false;
      if (S.prise || ev.type === 'pointerup') {
        S.prise = false;
        poserSur(S.j, S.id, 1);
      }
    };
    cv.addEventListener('pointerup', fin);
    cv.addEventListener('pointercancel', () => {
      sur = false;
      S.prise = false;
      bouger();
    });
    cv.addEventListener('keydown', (ev) => {
      const d = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 30, PageDown: -30, Home: -1e5, End: 1e5}[ev.key];
      if (!d) return;
      ev.preventDefault();
      ev.stopPropagation();
      const T = tous(),
        j = S.j + (ev.shiftKey && Math.abs(d) === 1 ? d * 7 : d);
      poserSur(bor(j, S.a + 1, jours().auj));
      const q = rapide(S.j);
      cv.setAttribute('aria-valuenow', S.j - S.a);
      cv.setAttribute('aria-valuetext', an(H.iso(S.j)) + (q ? ', avant ' + dit(q.av) + ', après ' + dit(q.ap) + ' par mois' : ''));
      void T;
    });
  }
  const dit = (v) => (NEO.pref.discret ? 'montant caché' : B().eur0(v));
  NEO.module('explorer', {
    id: 'reperes',
    ordre: 7,
    haut: 620,
    cadran: {
      nom: 'Avant, après',
      signe: FANION,
      lire() {
        const x = vedette(),
          r = x && rapide(H.num(x.d));
        return r ? [(r.d > 0 ? '+' : '−') + P0(Math.abs(ecr(r))), 'dépensés par mois, ' + depuis(x)] : null;
      }
    },
    rendre: (el) => {
      if (!el._pret) {
        el._pret = true;
        el.innerHTML = NEO.bloc(
          'Avant, après',
          'Fais glisser le drapeau : la même durée des deux côtés.',
          '<div class="rv-nom" id="rv-nom"></div><div class="rv-deux" id="rv-deux"></div><div class="rv-zone" id="rv-zone"><canvas id="rv-toile" tabindex="0" role="slider" aria-label="Le jour qui sépare l\'avant de l\'après"></canvas></div><div id="rv-chips"></div><div id="rv-dit" aria-live="polite"></div><div id="rv-suite"></div>',
          {c: 'rv-carte'}
        );
        zone = $('rv-zone');
        cv = $('rv-toile');
        ctx = cv.getContext('2d');
        brancher();
      }
      $('rv-chips').innerHTML = puces();
      tailler();
      cv.setAttribute('aria-valuemin', 0);
      cv.setAttribute('aria-valuemax', S.z - S.a);
      const v = vedette();
      // celui que j'ai choisi moi-même suit le temps : demain, un repère plus récent peut avoir ses quatre semaines
      const encore = S.mien && S.id === S.mien.id && S.j === S.mien.j;
      if (S.j == null || (S.id && !trouver(S.id)) || encore) {
        S.j = v ? H.num(v.d) : jours().auj - 90;
        S.id = v && v.id;
        S.mien = {j: S.j, id: S.id};
      }
      cv.setAttribute('aria-valuenow', S.j - S.a);
      poserSur(S.j, S.id, 1);
    }
  });
  // celui qu'on montre d'abord : le plus récent qui a déjà quatre semaines d'après
  function vedette() {
    const L = liste().filter((x) => {
      const q = x.d <= NEO.M.today && rapide(H.num(x.d));
      return q && !q.court;
    });
    return (
      L[L.length - 1] ||
      epoques()
        .filter((x) => {
          const q = rapide(H.num(x.d));
          return q && !q.court;
        })
        .pop() ||
      null
    );
  }
  let tw = 0;
  addEventListener('resize', () => {
    clearTimeout(tw);
    tw = setTimeout(() => {
      if (zone && zone.isConnected && zone.clientWidth && NEO.M && zone.clientWidth !== S.W) {
        tailler();
        bouger();
      }
    }, 160);
  });

  /* ---------- la fiche : tout ce qui a changé ---------- */
  function points(p) {
    // cent mélanges, et ceux qui font aussi bien que la réalité
    const n = fois(p),
      L = [];
    for (let i = 0; i < 100; i++) L.push('<i' + (i < n ? ' class="on"' : '') + '></i>');
    return (
      '<div class="rv-points" role="img" aria-label="' + n + ' mélanges sur 100 donnent un écart aussi grand">' + L.join('') + '</div>'
    );
  }
  function ouvrir(id, retour) {
    const x = trouver(id);
    if (!x) return;
    const j = H.num(x.d),
      r = j <= jours().auj ? mesure(j) : null;
    if (!r) {
      changer(id);
      return;
    }
    const b = B(),
      t = r.tot,
      f = r.fantome,
      L = bougent(r),
      reste = r.postes.filter((y) => !L.includes(y) && Math.abs(y.d) >= 1),
      au = (i) => an(H.iso(i));
    const ens = (T, k) =>
      '<div class="rv-ens">' +
      T.map(
        (y) =>
          '<button type="button" data-act="march" data-k="' +
          e(y.cle) +
          '">' +
          e(y.nom) +
          '<i>' +
          b.plural(y[k], 'fois', 'fois') +
          '</i></button>'
      ).join('') +
      '</div>';
    let h =
      '<p class="rv-quand">' +
      au(j) +
      ', ' +
      ilya(x.d) +
      '</p><div class="rv-deux"><div><small>Avant</small><strong>' +
      P0(t.av) +
      '</strong><span>par mois</span></div><div class="ap"><small>Après</small><strong>' +
      P0(t.ap) +
      '</strong><span>par mois</span></div></div>';
    h +=
      '<p class="d-phrase">Tu dépenses <b>' +
      (ecr(t) ? P0(Math.abs(ecr(t))) + (ecr(t) > 0 ? ' de plus' : ' de moins') + ' par mois' : "autant qu'avant") +
      '</b>. <em class="rv-v ' +
      t.verdict +
      '">' +
      MOTS_VERDICT[t.verdict] +
      '</em></p><p class="n-note">Du ' +
      au(r.a0) +
      ' au ' +
      au(r.a1) +
      ', puis du ' +
      au(r.b0) +
      ' au ' +
      au(r.b1) +
      ' : ' +
      b.plural(r.n, 'jour') +
      ' de chaque côté. Dettes et projets à part.</p>';
    if (f && !r.court) {
      const s = f.diff > 0 ? 'de plus' : 'de moins';
      h +=
        '<h3>Et si rien n\'avait changé ?</h3><p class="rv-t">En ' +
        Math.round(f.jours / 7) +
        ' semaines, ça fait <b>' +
        P0(Math.abs(f.diff)) +
        ' ' +
        s +
        '</b>.</p>' +
        NEO.graphe({t: 'fantome', F: f}) +
        '<p class="n-note">La brume : 400 suites possibles, tirées au sort dans tes semaines d\'avant. Quatre sur cinq tombent dedans.</p>';
    }
    if (L.length) h += '<h3>Ce qui a bougé, par mois</h3>' + halteres(L, r);
    if (reste.length)
      h +=
        '<details class="rv-reste"><summary>' +
        (r.court
          ? "Les postes, pour l'instant"
          : b.plural(reste.length, 'autre poste bouge', 'autres postes bougent') + " comme d'habitude") +
        '</summary>' +
        halteres(reste, r) +
        '</details>';
    if (r.nouveaux.length) h += '<h3>Nouvelles enseignes</h3>' + ens(r.nouveaux, 'ap');
    if (r.partis.length) h += "<h3>Tu n'y vas plus</h3>" + ens(r.partis, 'av');
    if (r.recu.av > 0 || r.recu.ap > 0) {
      const tot = b
          .payesPour(NEO.M, [NEO.M.cur])
          .hors.filter((y) => y.mois > NEO.M.cur && H.num(y.o.date) >= r.b0 && H.num(y.o.date) <= r.b1),
        ap = tot.length ? r2(((r.recu.sap - b.sum(tot, (y) => y.o.montant)) / r.n) * window.AVANTAPRES.MOIS) : r.recu.ap;
      h +=
        '<h3>Ce qui rentre, par mois</h3><p class="rv-t">' +
        P0(r.recu.av) +
        ' avant, <b>' +
        P0(ap) +
        '</b> après.</p>' +
        (tot.length ? '<p class="n-note">' + e(b.payesPour(NEO.M, [NEO.M.cur]).dit) + '</p>' : '');
    }
    if (!r.court)
      h +=
        '<h3>Est-ce que c\'est le hasard ?</h3><p class="rv-t">' +
        enClair(r) +
        '</p>' +
        points(t.p) +
        '<p class="n-note">Chaque point est un mélange au sort de tes semaines d\'avant et d\'après. En corail, ceux qui donnent un écart aussi grand que le vrai.</p>';
    h +=
      '<div class="d-boutons">' +
      (x.epoque || x.libre
        ? '<button type="button" class="d-bt fort" data-act="rv-poser" data-d="' +
          x.d +
          '"' +
          (x.epoque ? ' data-t="' + e(x.t) + '"' : '') +
          '>Poser un repère ici</button>'
        : '<button type="button" class="d-bt" data-act="rv-changer" data-id="' + e(x.id) + '">Modifier</button>') +
      '<button type="button" class="d-bt" data-act="rv-voir" data-d="' +
      x.d +
      '" data-id="' +
      e(x.id) +
      '">Bouger le drapeau</button></div>';
    NEO.feuille({id: 'rv-' + x.id, titre: e(x.t), classe: 'n-rv', epingle: {k: 'repere', v: x.id}, html: h}, retour);
  }
  const ilya = (d) => {
    const n = B().diffDays(d, NEO.M.today);
    return n < 0
      ? 'dans ' + B().plural(-n, 'jour')
      : n === 0
        ? "aujourd'hui"
        : n < 14
          ? 'il y a ' + B().plural(n, 'jour')
          : n < 60
            ? 'il y a ' + Math.round(n / 7) + ' semaines'
            : n < 700
              ? 'il y a ' + Math.round(n / 30.44) + ' mois'
              : 'il y a ' + B().dec(n / 365.25, 1) + ' ans';
  };

  /* ---------- poser, modifier, retirer ---------- */
  const IDEES = ['La rentrée', 'Le déménagement', 'Le nouveau boulot', 'La voiture', "J'arrête de fumer", 'Le sport'];
  function formulaire(o) {
    // o : {d, t, id}
    const M = NEO.M,
      b = B(),
      max = NEO.T.date(NEO.T.N - 1),
      prise = o.id ? 'Garder' : 'Poser ce repère',
      dit2 = (d) => {
        if (!/^\d{4}-\d\d-\d\d$/.test(d)) return 'Choisis une date.';
        const n = b.diffDays(d, M.today) + 1,
          j0 = H.iso(jours().j0);
        return d <= j0
          ? "Je n'ai rien avant le " + an(j0) + ' : je ne pourrai pas comparer.'
          : n <= 0
            ? "C'est dans " + b.plural(1 - n, 'jour') + '. Je commencerai à comparer ce jour-là.'
            : n < 28
              ? b.plural(n, 'jour') + " d'après : je pourrai comparer le " + an(b.addDays(d, 28)) + '.'
              : b.plural(n, 'jour') + " d'après : assez pour comparer tout de suite.";
      };
    NEO.feuille({
      id: 'rv-poser',
      titre: o.id ? 'Modifier ce repère' : 'Poser un repère',
      classe: 'n-rvp',
      html:
        '<label class="ep-ch"><span>Ce qui a changé</span><input type="text" id="rv-t" maxlength="40" autocomplete="off" placeholder="La rentrée" value="' +
        e(o.t || '') +
        '"></label><div class="d-suites rv-idees">' +
        (o.t ? '' : IDEES.map((t) => '<button type="button" data-act="rv-idee" data-t="' + e(t) + '">' + e(t) + '</button>').join('')) +
        '</div>' +
        '<label class="ep-ch"><span>Le jour</span><input type="date" id="rv-d" min="' +
        H.iso(jours().j0) +
        '" max="' +
        max +
        '" value="' +
        (o.d || M.today) +
        '"></label><p class="n-note" id="rv-info">' +
        dit2(o.d || M.today) +
        '</p><div class="d-boutons"><button type="button" class="d-bt fort" data-act="rv-garder" data-id="' +
        e(o.id || '') +
        '">' +
        prise +
        '</button>' +
        (o.id ? '<button type="button" class="d-bt" data-act="rv-oter" data-id="' + e(o.id) + '">Retirer</button>' : '') +
        '</div>',
      apres: (c) => {
        const d = c.querySelector('#rv-d');
        d.addEventListener('input', () => {
          $('rv-info').textContent = dit2(d.value);
        });
        if (!o.t && matchMedia('(hover:hover)').matches)
          setTimeout(() => {
            const t = $('rv-t');
            if (t) t.focus({preventScroll: true});
          }, 260);
      }
    });
  }
  const changer = (id) => {
    const x = trouver(id);
    if (x) formulaire(x.libre || x.epoque ? {d: x.d, t: x.epoque ? x.t : ''} : x);
  };
  const partout = () => {
    oublier();
    NEO.salir('explorer', 'reperes');
    NEO.salir('maintenant', 'epingles');
    if (NEO.T) NEO.T.rv = null;
    if (window.HORIZON) {
      window.HORIZON.rafraichir();
    }
    if (NEO.calendrier && NEO.calendrier.G.niv) {
      const z = $('b-calendrier');
      if (z) z._sale = true;
    }
  };
  function sans(id) {
    const x = trouver(id);
    let R = enregistres();
    if (!x) return R;
    if (x.moi) R = R.filter((y) => !(y.d === x.d && String(y.t || '').slice(0, 40) === x.t));
    else R.push({non: x.id});
    return R;
  }
  Object.assign(NEO.ACTES, {
    'rv-ouvrir': (b) => ouvrir(b.dataset.id),
    'rv-aller': (b) => {
      const x = trouver(b.dataset.id);
      if (x) poserSur(H.num(x.d), x.id, 1);
    },
    'rv-changer': (b) => changer(b.dataset.id),
    'rv-poser': (b) => formulaire({d: b && b.dataset && b.dataset.d, t: b && b.dataset && b.dataset.t}),
    'rv-idee': (b) => {
      $('rv-t').value = b.dataset.t;
    },
    'rv-voir': (b) => {
      const d = b.dataset.d,
        id = b.dataset.id;
      NEO.fermer(() => {
        NEO.aller('explorer');
        setTimeout(() => {
          S.j = H.num(d);
          S.id = id;
          NEO.sommaire.aller('reperes');
          if (zone) poserSur(S.j, S.id, 1);
        }, 90);
      });
    },
    'rv-poste': (b) => {
      const j = +b.dataset.j,
        r = mesure(j),
        c = b.dataset.cat,
        L = jours()
          .L.filter((x) => x.cat === c && x.j >= r.a0 && x.j <= r.b1)
          .sort((x, y) => y.j - x.j);
      NEO.feuilleOps(L, c + ', avant et après');
    },
    'rv-garder': (b) => {
      const t = $('rv-t').value.trim() || 'Ce jour-là',
        d = $('rv-d').value;
      if (!/^\d{4}-\d\d-\d\d$/.test(d)) {
        B().toast('Choisis une date.');
        return;
      }
      const R = (b.dataset.id ? sans(b.dataset.id) : enregistres()).filter((x) => !(x.d === d && x.t === t));
      R.push({d, t, at: NEO.M.today});
      garder(R);
      S.id = null;
      S.j = H.num(d);
      partout();
      NEO.fermer(() => {
        B().toast('Repère posé : ' + t + '.');
        const x = liste().find((y) => y.d === d && y.t === t),
          q = d <= NEO.M.today && rapide(H.num(d));
        if (x && q && !q.court) ouvrir(x.id);
      });
    },
    'rv-oter': (b) => {
      garder(sans(b.dataset.id));
      S.id = null;
      S.j = null;
      partout();
      NEO.fermer(() => B().toast('Repère retiré.'));
    }
  });

  /* ---------- sur la mer, le calendrier et les courbes ---------- */
  const mer = () => {
    const T = NEO.T;
    if (!T) return [];
    if (T.rv && T.rvL === liste()) return T.rv;
    T.rvL = liste();
    return (T.rv = T.rvL.map((x) => ({i: T.idx(x.d), nom: x.t, id: x.id})).filter((x) => x.i >= 0 && x.i < T.N));
  };
  const surMois = (m) => liste().filter((x) => x.d.slice(0, 7) === m),
    entre = (a, b) => liste().filter((x) => x.d >= a && x.d <= b);
  const boutonJour = (d) => {
    const x = liste().find((y) => y.d === d);
    return (
      '<div class="d-boutons rv-jour">' +
      (x
        ? '<button type="button" class="d-bt" data-act="rv-ouvrir" data-id="' +
          e(x.id) +
          '">' +
          NEO.svg(FANION, 17) +
          ' ' +
          e(x.t) +
          '</button>'
        : '<button type="button" class="d-bt" data-act="rv-poser" data-d="' +
          d +
          '">' +
          NEO.svg(FANION, 17) +
          ' Poser un repère ce jour-là</button>') +
      '</div>'
    );
  };

  /* ---------- dans le cerveau ---------- */
  const VIDE = /^(?:le|la|les|l|mon|ma|mes|ton|ta|tes|un|une|du|de|d|j ai|je|j) /;
  const noyau = (t) => {
    let s = NEO.plat(t).trim() + ' ',
      p;
    do {
      p = s;
      s = s.replace(VIDE, '');
    } while (s !== p);
    return s.trim();
  };
  const nomme = (s) =>
    tous()
      .map((x) => ({x, n: noyau(x.t)}))
      .filter((y) => y.n.length > 2 && s.includes(' ' + y.n + ' '))
      .sort((p, q) => (q.x.epoque ? 0 : 1) - (p.x.epoque ? 0 : 1) || q.n.length - p.n.length)[0];
  // « depuis la voiture », « avant la rentrée » : un repère nommé vaut une date
  function periodes(s) {
    const m = / (depuis|avant|apres|a partir de|a partir du) (?:que )?((?:le|la|les|l|mon|ma|mes|j ai) )?/.exec(s);
    if (!m) return null;
    const y = nomme(' ' + s.slice(m.index + m[0].length));
    if (!y) return null;
    const n = m.index + m[0].length,
      k = (' ' + s.slice(n)).indexOf(' ' + y.n + ' ');
    if (k > 14) return null;
    const x = y.x,
      b = B(),
      D0 = NEO.M.months[0] + '-01',
      p =
        m[1] === 'avant'
          ? {a: D0, b: b.addDays(x.d, -1), nom: 'avant ' + depuis(x).slice(7) + ' (' + an(x.d) + ')', futur: false}
          : {a: x.d, b: NEO.M.today < x.d ? x.d : NEO.M.today, nom: depuis(x) + ' (' + an(x.d) + ')', futur: x.d > NEO.M.today};
    return {p, de: m.index, a: n + k + y.n.length};
  }
  const cadre = (o) =>
    Object.assign(
      {
        q: null,
        s0: '',
        per: [],
        ents: [],
        mots: [],
        min: null,
        max: null,
        prix: null,
        wd: null,
        par: null,
        type: null,
        enLigne: false,
        n: null,
        sens: null
      },
      o
    );
  const CHANGE =
      /\b(?:avant (?:et |ou )?apres|(?:qu est ce qui|ce qui|qu est ce que|quoi|qu) (?:a|ont|ca a|m a) (?:\w+ ){0,3}(?:change|bouge)\w*|(?:a|ont) (?:vraiment )?(?:change|bouge)\w* (?:quoi|depuis)|(?:l )?(?:effet|impact) (?:de|du|d)|(?:m a|me) (?:change|coute) quoi|a change ma vie|(?:qu est ce que|ce que|combien|en quoi) (?:\w+ ){1,6}(?:a|ont) (?:\w+ ){0,2}change\w*|(?:change|difference|ecart) (?:depuis|entre avant))\b/,
    // « qu'est-ce qui a changé ? », « combien ça m'a changé ? » : sans rien nommer, c'est ton contrat, le grand changement de ta vie d'argent
    NU =
      /^ (?:et |mais |alors |dis moi )?(?:combien|qu est ce qui|ce qui|qu est ce que|en quoi|quoi) (?:ca |cela |c )?(?:m )?a (?:vraiment |beaucoup |tant )?(?:change|bouge)\w* (?:dans (?:ma vie|mes depenses|mon budget|mes comptes|mon argent) |pour moi |chez moi )?$/;
  // « repère : la rentrée le 1er septembre »
  const PLANTE =
    /^\s*(?:(?:pose|poser|mets|mettre|ajoute|ajouter|note|noter|cr[ée]e|cr[ée]er|plante|planter)\s+)?(?:moi\s+)?(?:un\s+|le\s+)?rep[èe]re\b\s*(?:de vie\b)?\s*[:,]?\s*/i;
  const QUAND =
    /[\s,]*(?:\b(?:le|au|du|depuis le|depuis|à partir du)\s+)?(?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+)?(?:\d{1,2}(?:er)?\s+(?:janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)(?:\s+\d{4})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{4}-\d\d-\d\d|avant-hier|hier|aujourd['’]hui|demain)[\s.]*$/i;
  function planter(q, s0) {
    const m = PLANTE.exec(q || '');
    if (!m) return null;
    const r = String(q).slice(m[0].length),
      d = QUAND.exec(r),
      t = (d ? r.slice(0, d.index) : r).trim();
    if (!d && !t) return cadre({q, s0, m: 'planter', d: null, t: ''});
    const p = d && C.periodes(' ' + NEO.plat(d[0]).trim() + ' ', NEO.M, false).P[0];
    return cadre({q, s0, m: 'planter', d: p ? p.a : null, t: maj(t)});
  }
  function lire(s0, q) {
    if (!NEO.T) return null;
    const pl = planter(q, s0);
    if (pl) return pl;
    if (!CHANGE.test(s0)) return / (?:mes|tes|les|liste (?:de|des)) reperes(?: de vie)? $/.test(s0) ? cadre({q, s0, m: 'reperes'}) : null;
    const y = nomme(s0);
    let d = y && y.x.d,
      id = y && y.x.id;
    if (!d && NU.test(s0) && trouver('contrat')) return cadre({q, s0, m: 'avantapres', rv: 'contrat'});
    if (!d) {
      const p = C.periodes(s0, NEO.M, false).P[0];
      if (
        !p ||
        p.tout ||
        p.a <= H.iso(jours().j0) ||
        p.a >= NEO.M.today ||
        (!/ (?:depuis|apres|avant|a partir) /.test(s0) && (p.un || p.an || p.mois))
      )
        return null;
      d = p.a;
      id = d;
    }
    return cadre({q, s0, m: 'avantapres', rv: id});
  }
  const REP = {
    avantapres(c) {
      const x = trouver(c.rv),
        b = B();
      if (!x) return null;
      const j = H.num(x.d),
        r = j <= jours().auj ? mesure(j) : null,
        L = r && !r.court ? bougent(r).slice(0, 6) : [],
        act = ["Voir l'avant et l'après", 'rv-ouvrir', ' data-id="' + e(x.id) + '"'],
        autres = tous()
          .reverse()
          .filter((y) => y.id !== x.id && y.d <= NEO.M.today)
          .slice(0, 3)
          .map((y) => [y.t, cadre({q: c.q, m: 'avantapres', rv: y.id})]);
      if (!r || r.court)
        return {
          gros: null,
          court: 'trop tôt',
          phrase: maj(depuis(x)) + date(x) + ", c'est <b>trop tôt pour comparer</b> : il faut quatre semaines de chaque côté.",
          notes: r ? ["Pour l'instant : " + P0(r.tot.ap) + ' par mois, contre ' + P0(r.tot.av) + ' avant.'] : [],
          act,
          suites: autres,
          ops: [],
          n: 0
        };
      const t = r.tot;
      return {
        gros: t.d,
        court: (ecr(t) > 0 ? '+' : '−') + P0(Math.abs(ecr(t))) + ' par mois',
        phrase:
          maj(depuis(x)) +
          date(x) +
          ', tu dépenses <b>' +
          (ecr(t) ? P0(Math.abs(ecr(t))) + (ecr(t) > 0 ? ' de plus' : ' de moins') + ' par mois' : "autant qu'avant") +
          '</b> : ' +
          P0(t.ap) +
          ' au lieu de ' +
          P0(t.av) +
          '.',
        notes: [MOTS_VERDICT[t.verdict] + '. ' + enClair(r), b.plural(r.n, 'jour') + ' comparés aux ' + r.n + " jours d'avant."],
        html: L.length ? halteres(L, r) : '',
        act,
        suites: autres,
        ops: [],
        n: jours().L.length
      };
    },
    planter(c) {
      return {
        gros: null,
        court: c.t || 'à nommer',
        phrase: c.t
          ? 'Je pose le repère <b>' + e(c.t) + '</b>' + (c.d ? ' au ' + an(c.d) : ' au jour que tu choisis') + '.'
          : 'Donne un nom et un jour à ton <b>repère</b>.',
        notes: ["Je compare ensuite l'avant et l'après, poste par poste."],
        act: ['Poser ce repère', 'rv-poser', (c.d ? ' data-d="' + c.d + '"' : '') + ' data-t="' + e(c.t || '') + '"'],
        suites: [],
        ops: [],
        n: 0
      };
    },
    reperes() {
      const L = liste();
      return {
        gros: L.length,
        court: B().plural(L.length, 'repère'),
        phrase: 'Tu as <b>' + B().plural(L.length, 'repère') + '</b> de vie.',
        notes: ['Et ' + B().plural(epoques().length, 'époque trouvée', 'époques trouvées') + ' par le calcul.'],
        html:
          '<div class="n-liste">' +
          L.slice()
            .reverse()
            .map((x) => NEO.ligne(e(x.t), an(x.d), {act: 'rv-ouvrir', data: ' data-id="' + e(x.id) + '"'}))
            .join('') +
          '</div>',
        act: ['Poser un repère', 'rv-poser', ''],
        suites: [],
        ops: [],
        n: 0
      };
    }
  };
  if (C) Object.assign(C.REP, REP);
  const NOMS = {avantapres: 'Avant, après', reperes: 'Tes repères', planter: 'Nouveau repère'};
  const compris = (c) => [{r: 'm', nom: NOMS[c.m]}].concat(c.m === 'avantapres' ? [{r: 'rv', nom: (trouver(c.rv) || {t: ''}).t}] : []);
  const choix = (c, x) =>
    x.r === 'rv'
      ? tous()
          .reverse()
          .filter((y) => y.d <= NEO.M.today)
          .map((y) => [y.t, cadre({q: c.q, s0: c.s0, m: 'avantapres', rv: y.id}), y.id === c.rv])
      : [];

  /* ---------- au clavier, dans la recherche, en épingle, et les veilleurs ---------- */
  if (NEO.touches)
    NEO.touches.push({
      k: 'r',
      n: 'Poser un repère',
      court: 'Repère',
      d: "Un jour où ta vie a changé : j'en mesure l'effet.",
      f: () => formulaire({}),
      g: 'faire'
    });
  if (NEO.trouvables)
    NEO.trouvables.push((M, plus) =>
      tous().forEach((x) =>
        plus('epoque', x.t, 'Repère du ' + an(x.d), () => ouvrir(x.id), {
          m: 'repere avant apres depuis change',
          d: 'Ce qui a changé ' + depuis(x) + '.',
          v: () => {
            const q = x.d <= M.today && rapide(H.num(x.d));
            return q && !q.court ? (q.d > 0 ? '+' : '−') + P0(Math.abs(q.d)) : '';
          },
          w: x.epoque ? 2 : 7
        })
      )
    );
  if (NEO.veilleur)
    NEO.veilleur(
      'jalon',
      'Tes repères de vie',
      'Un mois, trois mois, six mois et un an après chacun de tes repères.',
      () => {
        const T = [];
        liste().forEach((x) => {
          const n = B().diffDays(x.d, NEO.M.today) + 1,
            e0 = [
              [28, 'Un mois'],
              [91, 'Trois mois'],
              [182, 'Six mois'],
              [365, 'Un an']
            ].filter((y) => n >= y[0] && n < y[0] + 5)[0];
          if (!e0) return;
          const r = mesure(H.num(x.d));
          if (!r) return;
          T.push({
            niveau: 'info',
            titre: e0[1] + ' ' + e(depuis(x)),
            phrase:
              'Tu dépenses ' +
              P0(Math.abs(ecr(r.tot))) +
              (r.tot.d > 0 ? ' de plus' : ' de moins') +
              " par mois qu'avant. " +
              (r.court || r.tot.verdict === 'tot'
                ? MOTS_VERDICT.tot + '.'
                : r.tot.verdict === 'hasard'
                  ? "Ce n'est pas encore sûr : un écart pareil arrive par hasard " + fois(r.tot.p) + ' fois sur 100.'
                  : MOTS_VERDICT[r.tot.verdict] + ' : ' + enClair(r).replace(/^U/, 'u')),
            eur: Math.min(60, Math.abs(r.tot.d)),
            j: 3,
            sur: 0.9,
            cle: 'jalon' + x.id + e0[0],
            actions: [["Voir l'avant et l'après", 'rv-ouvrir', 'id', x.id]]
          });
        });
        return T.length
          ? T
          : {calme: liste().length ? B().plural(liste().length, 'repère suivi', 'repères suivis') + '.' : 'Aucun repère posé.'};
      },
      () => 'Rien à rejouer.'
    );
  NEO.jalons = {
    sait: (c) => !!NOMS[c.m],
    compris,
    choix,
    nom: (c) =>
      compris(c)
        .map((x) => x.nom)
        .join(' · '),
    liste,
    tous,
    epoques,
    trouver,
    rapide,
    mesure,
    ouvrir,
    formulaire,
    mer,
    surMois,
    entre,
    boutonJour,
    periodes,
    lire,
    depuis,
    vedette,
    poserSur,
    etat: S,
    FANION,
    garder,
    enregistres,
    noyau
  };
})();
