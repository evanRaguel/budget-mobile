'use strict';
/* La prévision, notée. Pour chaque jour de ton passé, le moteur a refait sa prévision sans regarder la suite (moteur/prevoir.js, note()).
   Ici on voit tout : cent cases pour la note, une barre par semaine pour la fourchette annoncée, un point pour ce que tu as vraiment
   dépensé, les pires erreurs et l'achat qui les explique. Rien n'est arrangé : une prévision ratée reste affichée. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id);
  const e = (s) => B().esc(s),
    P0 = (v) => NEO.prix(v, {rond: 1}),
    bor = (v, a, b) => Math.max(a, Math.min(b, v));
  const Z = {h: 14, vieux: false, k: null, L: []};
  let el = null,
    M0 = null,
    N = null;

  const jalon = () => N.jalons.find((r) => r.h === Z.h) || N.jalons[0];
  const date = (i) => NEO.M.prev.date(i),
    an = (d) => d.slice(0, 4),
    dit = (d) => B().fj(d) + ' ' + an(d);
  const pourCent = (r) => Math.round(r.part * 100);

  /* ---------- cent cases : la note ---------- */
  function cases(r) {
    const bon = Z.vieux ? 100 - Math.round((r.vieux / r.n) * 100) : pourCent(r),
      trop = Z.vieux ? 100 - bon : Math.round((r.trop / r.n) * 100),
      peu = 100 - bon - trop;
    let h = '';
    for (let i = 0; i < 100; i++) h += '<i class="' + (i < bon ? 'ok' : i < bon + trop ? 'trop' : 'peu') + '" style="--i:' + i + '"></i>';
    const titre = Z.vieux ? 'Trop optimiste ' + trop + ' fois sur 100' : 'Juste ' + bon + ' fois sur 100';
    return (
      '<div class="q-cases" role="img" aria-label="' +
      titre +
      '">' +
      h +
      '</div><div class="q-mot"><b>' +
      titre +
      '</b><span>' +
      (Z.vieux
        ? "L'ancien calcul prenait ton rythme de tous les jours et oubliait les imprévus. Tu dépensais plus que prévu " +
          r.vieux +
          ' fois sur ' +
          r.n +
          '.'
        : 'Sur ' +
          r.n +
          ' prévisions à ' +
          r.h +
          ' jours. ' +
          (trop
            ? '<i class="trop"></i>' +
              trop +
              ' fois, tu as dépensé plus' +
              (peu > 0 ? ', <i class="peu"></i>' + peu + '\u00a0fois\u00a0moins.' : '.')
            : '')) +
      '</span></div>'
    );
  }

  /* La fourchette porte sur ce que je ne sais pas encore. Ici tout est redit prélèvements connus compris :
     le total annoncé et le total dépensé sont alors ceux de la liste qu'on ouvre d'un doigt. */
  const entier = (s, h) => {
    const k = NEO.M.prev.prevus(s[0], h);
    return [s[0], s[1] + k, s[2] + k, s[3] + k, s[4] + k + dictees(s[0], h), s[5] + k];
  };
  // la prévision attend que la banque ait vu une dépense que tu as dictée ; ce que tu as vraiment dépensé, non
  const dictees = (i, h) => {
    const a = date(i + 1),
      z = date(i + h);
    return NEO.M.ops.reduce(
      (t, o) => (o.dictee && (o.k === 'depense' || o.k === 'rembachat') && o.date >= a && o.date <= z ? t - o.montant : t),
      0
    );
  };

  /* ---------- une prévision par semaine, face à la réalité ---------- */
  function semaines(r) {
    const L = [];
    for (let k = r.serie.length - 1; k >= 0; k -= 7) L.unshift(entier(r.serie[k], r.h));
    return L;
  }
  function frise(r) {
    const L = (Z.L = semaines(r)),
      W = 1000,
      H = 236,
      n = L.length,
      T = L.map((s) => Math.max(s[3], s[4])).sort((a, b) => a - b),
      mx = Math.max(60, T[Math.floor((n - 1) * 0.94)] * 1.12),
      y = (v) => H - (bor(v, 0, mx * 1.01) / mx) * (H - 16),
      x = (k) => ((k + 0.5) / n) * W,
      lb = W / n;
    let g = '';
    const pasE = [20, 50, 100, 200, 500, 1000].find((q) => mx / q <= 4.2) || 2000,
      grad = [];
    for (let v = pasE; v < mx; v += pasE) {
      grad.push(v);
      g += '<line x1="0" x2="' + W + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="q-g"/>';
    }
    const barres = L.map((s, k) =>
      Z.vieux
        ? ''
        : '<rect x="' +
          (x(k) - lb * 0.31).toFixed(1) +
          '" y="' +
          y(s[3]).toFixed(1) +
          '" width="' +
          (lb * 0.62).toFixed(1) +
          '" height="' +
          Math.max(2, y(Math.max(0, s[1])) - y(s[3])).toFixed(1) +
          '" class="q-b' +
          (k === Z.k ? ' on' : '') +
          '" style="--k:' +
          k +
          '"/>'
    ).join('');
    const vieux = Z.vieux
      ? '<polyline class="q-v" points="' + L.map((s, k) => x(k).toFixed(1) + ',' + y(s[5]).toFixed(1)).join(' ') + '"/>'
      : '';
    $('q-plan').innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true">' +
      g +
      barres +
      vieux +
      '<line x1="0" x2="' +
      W +
      '" y1="' +
      (H - 0.5) +
      '" y2="' +
      (H - 0.5) +
      '" class="q-z"/></svg>' +
      grad.map((v) => '<span class="q-e n-m" style="top:' + ((y(v) / H) * 100).toFixed(2) + '%">' + B().eur0(v) + '</span>').join('') +
      L.map((s, k) => {
        const c = Z.vieux ? (s[4] > s[5] ? 'trop' : 'ok') : s[4] > s[3] ? 'trop' : s[4] < s[1] ? 'peu' : 'ok',
          haut = s[4] > mx;
        return (
          '<i class="q-p ' +
          c +
          (haut ? ' hors' : '') +
          (k === Z.k ? ' on' : '') +
          '" style="left:' +
          (((k + 0.5) / n) * 100).toFixed(2) +
          '%;top:' +
          ((y(s[4]) / H) * 100).toFixed(2) +
          '%"></i>'
        );
      }).join('') +
      '<div class="g-cur" id="q-cur" hidden></div>';
    // l'axe : le début de chaque année, et de chaque saison quand il y a la place
    let ax = '',
      der = '';
    L.forEach((s, k) => {
      const d = date(s[0]);
      if (an(d) !== der) {
        der = an(d);
        const p = ((k + 0.5) / n) * 100;
        if (p < 93) ax += '<span class="an" style="left:' + p.toFixed(2) + '%">' + der + '</span>';
      }
    });
    $('q-axe').innerHTML = ax;
  }
  function lecture() {
    const r = jalon(),
      s = Z.k == null ? null : Z.L[Z.k];
    const c = $('q-cur');
    if (!s) {
      $('q-lu').innerHTML = "<p>Glisse sur la frise : chaque barre est ce que j'annonçais, chaque point ce que tu as dépensé.</p>";
      if (c) c.hidden = true;
      return;
    }
    const a = date(s[0] + 1),
      z = date(s[0] + r.h),
      ok = s[4] >= s[1] && s[4] <= s[3];
    c.hidden = false;
    c.style.left = (((Z.k + 0.5) / Z.L.length) * 100).toFixed(2) + '%';
    $('q-lu').innerHTML =
      '<p><b>Du ' +
      B().fj(a) +
      ' au ' +
      dit(z) +
      '</b></p><p>' +
      (Z.vieux
        ? "L'ancien calcul disait " + P0(s[5]) + '. Tu as dépensé <b>' + P0(s[4]) + '</b>.'
        : "J'annonçais entre " +
          P0(Math.max(0, s[1])) +
          ' et ' +
          P0(s[3]) +
          '. Tu as dépensé <b class="' +
          (ok ? 'q-ok' : s[4] > s[3] ? 'q-trop' : 'q-peu') +
          '">' +
          P0(s[4]) +
          '</b>' +
          (ok ? '.' : ' : raté de ' + P0(s[4] > s[3] ? s[4] - s[3] : s[1] - s[4]) + '.')) +
      '</p><button type="button" class="n-lien" data-act="q-ops" data-i="' +
      s[0] +
      '" data-h="' +
      r.h +
      '">Voir ces jours-là</button>';
  }

  /* ---------- les pires erreurs, et l'achat qui les explique ---------- */
  function opsDe(i, h) {
    const a = date(i + 1),
      z = date(i + h);
    return NEO.base(NEO.M).L.filter((x) => x.date >= a && x.date <= z && (x.k === 'depense' || x.k === 'rembachat'));
  }
  // un prélèvement fixe déjà vu au même prix dans les trois mois d'avant : je l'attendais, il n'explique rien
  function attendu(x) {
    if (x.grp !== 'Charges fixes') return false;
    const a = B().addDays(x.date, -100),
      z = B().addDays(x.date, -20);
    return NEO.base(NEO.M).L.some((y) => y.cat === x.cat && y.date >= a && y.date <= z && Math.abs(y.v - x.v) <= -x.v * 0.12);
  }
  function pires(r) {
    const S = r.serie
        .filter((s) => s[4] > s[3])
        .map((s) => ({s: entier(s, r.h), d: s[4] - s[3]}))
        .sort((a, b) => b.d - a.d),
      G = [];
    S.forEach((x) => {
      if (G.length < 4 && !G.some((y) => Math.abs(y.s[0] - x.s[0]) < r.h)) G.push(x);
    });
    if (!G.length) return '';
    return (
      '<h3>Mes pires erreurs</h3><div class="n-liste">' +
      G.map((x) => {
        const O = opsDe(x.s[0], r.h)
            .filter((o) => o.v < 0 && !attendu(o))
            .sort((a, b) => a.v - b.v),
          g = O[0];
        return NEO.ligne('Après le ' + dit(date(x.s[0])), P0(x.s[4]), {
          puce: '#ff8d78',
          sous:
            "j'annonçais " +
            NEO.texte(B().eur0(x.s[3])) +
            ' au plus' +
            (g ? '. Surtout\u00a0: ' + e(g.nom) + ', ' + NEO.texte(B().eur0(-g.v)) : ''),
          act: 'q-ops',
          data: ' data-i="' + x.s[0] + '" data-h="' + r.h + '"'
        });
      }).join('') +
      '</div>'
    );
  }

  /* ---------- mes chances sont-elles honnêtes ? ---------- */
  function rangs(r) {
    const mx = Math.max(...r.rangs, r.n * 0.16),
      L = Array.from(r.rangs);
    return (
      '<details class="q-det"><summary>Et mes « 1 chance sur 10 », sont-elles honnêtes ?</summary><p class="n-note">Je coupe chaque prévision en dix parts égales, de la plus petite dépense à la plus grande. Si je suis honnête, la réalité tombe aussi souvent dans chacune : 10 fois sur 100.</p><div class="q-rangs" role="img" aria-label="' +
      L.map((v, k) => 'part ' + (k + 1) + ' : ' + Math.round((v / r.n) * 100) + ' %').join(', ') +
      '"><div class="q-ref" style="bottom:' +
      (((r.n * 0.1) / mx) * 100).toFixed(1) +
      '%"></div>' +
      L.map(
        (v) => '<span><i style="height:' + ((v / mx) * 100).toFixed(1) + '%"></i><b>' + Math.round((v / r.n) * 100) + '</b></span>'
      ).join('') +
      '</div><p class="g-cap"><span>moins que prévu</span><span>plus que prévu</span></p></details>'
    );
  }

  /* ---------- le registre : mes vraies prévisions, écrites avant de connaître la suite ---------- */
  const entre = (lo, hi) => 'entre ' + NEO.texte(B().eur0(Math.max(0, lo))) + ' et ' + NEO.texte(B().eur0(hi));
  // la fourchette d'aujourd'hui, posée sur une règle qui part de zéro
  function bande(b) {
    const mx = Math.max(10, b.hi * 1.12),
      x = (v) => ((bor(v, 0, mx) / mx) * 100).toFixed(1) + '%',
      lo = Math.max(0, b.lo);
    return (
      '<div class="q-av" aria-hidden="true"><i style="left:' +
      x(lo) +
      ';right:calc(100% - ' +
      x(b.hi) +
      ')"></i><u style="left:' +
      x(b.me) +
      '"></u><span style="left:' +
      x(lo) +
      '">' +
      P0(lo) +
      '</span><span class="q-mi" style="left:' +
      x(b.me) +
      '">' +
      P0(b.me) +
      '</span><span style="left:' +
      x(b.hi) +
      '">' +
      P0(b.hi) +
      '</span></div>'
    );
  }
  // les trois dernières dont on connaît la fin : à 7, 14 et 30 jours
  function finies() {
    return (
      '<h4>Les dernières qui viennent de finir</h4><div class="n-liste">' +
      N.jalons
        .filter((r) => [7, 14, 30].includes(r.h) && r.serie.length)
        .map((r) => {
          const s = entier(r.serie[r.serie.length - 1], r.h),
            c = s[4] > s[3] ? 'plus que prévu' : s[4] < s[1] ? 'moins que prévu' : 'juste';
          return NEO.ligne('Le ' + B().fj(date(s[0])) + ', pour ' + r.h + ' jours', P0(s[4]), {
            puce: c === 'juste' ? '#46f0d2' : c === 'plus que prévu' ? '#ff8d78' : '#8fceff',
            sous: 'annoncé : ' + entre(s[1], s[3]) + ' ; ' + c,
            act: 'q-ops',
            data: ' data-i="' + s[0] + '" data-h="' + r.h + '"'
          });
        })
        .join('') +
      '</div>'
    );
  }
  function registre() {
    const X = NEO.capteur && NEO.capteur('previsions', arrive),
      M = NEO.M,
      r14 = N.jalons.find((r) => r.h === 14),
      b0 = M.prev.bande(14),
      su = M.prev.prevus(M.prev.auj, 14),
      b = {lo: b0.lo + su, me: b0.me + su, hi: b0.hi + su},
      fin = B().addDays(M.connuLe, 14);
    let h = '<h3>Celles que tu pourras vérifier</h3>';
    h +=
      '<p class="n-note">' +
      (M.vieux ? 'Le ' + B().fj(M.vuLe) + ', je disais : ' : "Aujourd'hui, je dis : ") +
      "d'ici le " +
      B().fj(fin) +
      ', tu dépense' +
      (M.vieux ? 'rais' : 'ras') +
      ' entre ' +
      P0(Math.max(0, b.lo)) +
      ' et ' +
      P0(b.hi) +
      ', prélèvements compris. Milieu : ' +
      P0(b.me) +
      '.</p>' +
      bande(b);
    const L = ((X && X.L) || [])
      .filter((p) => p.h === 14)
      .map((p) => {
        const k = M.prev.prevus(window.PREVOIR.num(p.date) - M.prev.d0, p.h);
        return {date: p.date, h: p.h, k, lo: p.lo + k, me: p.me + k, hi: p.hi + k};
      })
      .sort((a, z) => (a.date < z.date ? 1 : -1));
    if (!L.length || !r14) return h + finies();
    const verdict = (p) => {
      const i = window.PREVOIR.num(p.date) - M.prev.d0,
        q = i + p.h;
      if (q > M.prev.auj) return null;
      return M.prev.ecart(i, p.h) + p.k + dictees(i, p.h);
    };
    const F = L.map((p) => ({p, v: verdict(p)})),
      faits = F.filter((x) => x.v != null),
      bons = faits.filter((x) => x.v >= x.p.lo && x.v <= x.p.hi).length;
    return (
      h +
      (faits.length
        ? '<p class="n-note">Depuis le ' + B().fj(L[L.length - 1].date) + ' : ' + bons + ' justes sur ' + faits.length + '.</p>'
        : '<p class="n-note">' +
          B().plural(L.length, 'prévision') +
          ' en cours. Premier verdict le ' +
          B().fj(B().addDays(L[L.length - 1].date, 14)) +
          '.</p>') +
      '<div class="n-liste">' +
      F.slice(0, 5)
        .map((x) =>
          NEO.ligne('Le ' + dit(x.p.date), x.v == null ? 'en cours' : P0(x.v), {
            puce: x.v == null ? '#9db6c6' : x.v >= x.p.lo && x.v <= x.p.hi ? '#46f0d2' : '#ff8d78',
            sous: 'annoncé : ' + entre(x.p.lo, x.p.hi)
          })
        )
        .join('') +
      '</div>' +
      (faits.length ? '' : finies())
    );
  }
  const arrive = () => {
    const z = $('q-reg');
    if (z && el && N) z.innerHTML = registre();
  };

  /* ---------- l'écran ---------- */
  function rendre(n) {
    const p = NEO.M.prev;
    if (!p) return NEO.bloc('Ma prévision, notée', '', '<p class="n-note">Il me faut environ six mois de relevés pour prévoir.</p>');
    if (M0 !== NEO.M) {
      M0 = NEO.M;
      N = p.note();
      Z.k = null;
    }
    if (el !== n || !n._pret) {
      el = n;
      n._pret = true;
      n.innerHTML =
        '<div class="n-carte q-carte"><header><h2>Ma prévision, notée</h2><p class="n-note">J\'ai refait la même prévision pour chaque jour de ton passé, sans regarder la suite. Voici combien de fois j\'avais raison, prélèvements compris, projets et dettes à part.</p></header><div class="q-regl"><div class="w-duree" role="group" aria-label="Durée de la prévision">' +
        [7, 14, 30].map((h) => '<button type="button" data-act="q-h" data-h="' + h + '">' + h + ' jours</button>').join('') +
        '</div><button type="button" class="d-mod" id="q-vieux" data-act="q-vieux"></button></div>' +
        '<div class="q-note" id="q-note"></div><div class="q-lu" id="q-lu" aria-live="polite"></div><div class="q-plan" id="q-plan" tabindex="0" role="slider" aria-label="Prévisions passées, une par semaine" aria-valuemin="0"></div><div class="g-axe q-axe" id="q-axe"></div><div class="q-bas"><div id="q-pires"></div><div id="q-reg"></div></div><div id="q-rangs"></div></div>';
      gestes();
    }
    tout();
    $('q-reg').innerHTML = registre();
  }
  function tout() {
    const r = jalon();
    document.querySelectorAll('[data-act="q-h"]').forEach((b) => {
      const on = +b.dataset.h === Z.h;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const v = $('q-vieux');
    v.textContent = Z.vieux ? 'Revenir au nouveau calcul' : 'Voir mon ancien calcul';
    v.classList.toggle('on', Z.vieux);
    v.setAttribute('aria-pressed', String(Z.vieux));
    $('q-note').innerHTML =
      cases(r) +
      '<dl class="n-cles q-cles"><div><dt>Je me trompe de</dt><dd>' +
      P0(Z.vieux ? r.vieuxErrMoy : r.errMoy) +
      '<small>en moyenne, sur ' +
      r.h +
      ' jours</small></dd></div><div><dt>' +
      (Z.vieux ? 'Nouveau calcul' : 'Ancien calcul') +
      '</dt><dd>' +
      P0(Z.vieux ? r.errMoy : r.vieuxErrMoy) +
      '<small>' +
      (r.errMoy < r.vieuxErrMoy
        ? Math.round(Math.abs(Z.vieux ? 1 - r.errMoy / r.vieuxErrMoy : r.vieuxErrMoy / r.errMoy - 1) * 100) +
          ' % ' +
          (Z.vieux ? "d'erreur en moins" : "d'erreur en plus")
        : 'même mesure') +
      '</small></dd></div></dl>';
    frise(r);
    lecture();
    $('q-pires').innerHTML = pires(r);
    $('q-rangs').innerHTML = rangs(r);
    const z = $('q-plan');
    z.setAttribute('aria-valuemax', Z.L.length - 1);
    parler(z);
  }
  const parler = (z) => {
    z.setAttribute('aria-valuenow', Z.k == null ? Z.L.length - 1 : Z.k);
    z.setAttribute('aria-valuetext', $('q-lu').textContent.replace('Voir ces jours-là', ''));
  };
  function choisir(k) {
    k = bor(k, 0, Z.L.length - 1);
    if (k === Z.k) return;
    const z = $('q-plan');
    z.querySelectorAll('.on').forEach((q) => q.classList.remove('on'));
    Z.k = k;
    const b = z.querySelectorAll('.q-b')[k],
      p = z.querySelectorAll('.q-p')[k];
    if (b) b.classList.add('on');
    if (p) p.classList.add('on');
    lecture();
    parler(z);
  }
  function gestes() {
    const z = $('q-plan');
    let bas = false;
    const ou = (ev) => {
      const r = z.getBoundingClientRect();
      return Math.floor(((ev.clientX - r.left) / r.width) * Z.L.length);
    };
    z.addEventListener('pointerdown', (ev) => {
      bas = true;
      choisir(ou(ev));
    });
    z.addEventListener('pointermove', (ev) => {
      if (bas || ev.pointerType === 'mouse') choisir(ou(ev));
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) =>
      z.addEventListener(t, () => {
        bas = false;
      })
    );
    z.addEventListener('keydown', (ev) => {
      const k = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 8, PageDown: -8, Home: -999, End: 999}[ev.key];
      if (!k) return;
      ev.preventDefault();
      ev.stopPropagation();
      choisir((Z.k == null ? (k > 0 ? -1 : Z.L.length) : Z.k) + k);
    });
  }
  Object.assign(NEO.ACTES, {
    'q-h': (b) => {
      Z.h = +b.dataset.h;
      Z.k = null;
      tout();
    },
    'q-vieux': () => {
      Z.vieux = !Z.vieux;
      tout();
    },
    'q-ops': (b) => {
      const i = +b.dataset.i,
        h = +b.dataset.h;
      NEO.feuilleOps(opsDe(i, h), 'Du ' + B().fj(date(i + 1)) + ' au ' + dit(date(i + h)));
    },
    note: () => {
      NEO.fermer(() => {
        if (NEO.espace !== 'futur') NEO.aller('futur');
        NEO.sommaire.aller('note');
      });
    }
  });
  NEO.module('futur', {id: 'note', ordre: 30, large: true, haut: 900, rendre});
  NEO.note = {
    etat: Z,
    choisir,
    jalon,
    get N() {
      return N;
    }
  };
})();
