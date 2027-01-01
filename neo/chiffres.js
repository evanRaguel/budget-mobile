'use strict';
/* Les chiffres du dehors : chaque taux, chaque prix, chaque prime que ton agent suit, avec ce qu'il change pour toi.
   Dans la fiche, on peut couper une source pour voir la suivante prendre sa place : c'est la vraie règle de réparation, pas une démonstration. */
(function () {
  const NEO = window.NEO;
  if (!NEO) return;
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    X = () => window.MESURES,
    NB = '\u00a0',
    bor = (v, a, b) => Math.max(a, Math.min(b, v)),
    dit = (t) => B().esc(NEO.typo(t));
  let TOUT = false;
  const COURT = 8;
  const an = (d) => (d.slice(0, 4) === NEO.M.today.slice(0, 4) ? B().fj(d) : B().fj(d) + ' ' + d.slice(0, 4));
  const enMois = (d) => 'en ' + B().fml(d.slice(0, 7)); // « en novembre 2026 » : un chiffre de l'Insee est celui d'un mois
  const theme = () => (NEO.monde ? NEO.monde.etat.theme : '');
  function mesures() {
    const t = theme(),
      L = X().liste(NEO.M, X().robotLu());
    return t ? L.filter((m) => X().theme(m.groupe) === t) : L;
  }
  /* ---------- la petite courbe en marches : un taux ne glisse pas, il saute ---------- */
  const jours = (d) => Date.parse(d.slice(0, 10) + 'T12:00:00Z') / 864e5;
  function marches(m, L, H, o) {
    // points {x, y, v, du, au} ; o.futur ajoute la valeur attendue
    o = o || {};
    const K = m.histoire.slice(),
      auj = jours(m.mois ? B().nextM(m.mois) + '-01' : NEO.M.today), // un chiffre du mois s'arrête avec son mois
      P = o.futur && m.prochain && m.prochain.v != null && m.prochain.le ? m.prochain : null;
    if (!K.length) return null;
    const t0 = Math.min(jours(K[0].du), auj - 30),
      t1 = P ? jours(P.le) + Math.max(24, (jours(P.le) - t0) * 0.09) : Math.max(auj, jours(K[K.length - 1].du) + 1),
      V = K.map((k) => k.v).concat(P ? [P.v] : []);
    let lo = Math.min(...V),
      hi = Math.max(...V);
    if (hi - lo < 1e-9) {
      lo -= 1;
      hi += 1;
    }
    const x = (t) => o.g + ((t - t0) / (t1 - t0)) * (L - o.g - o.d),
      y = (v) => o.h + ((hi - v) / (hi - lo)) * (H - o.h - o.b),
      S = K.map((k, i) => ({
        v: k.v,
        du: k.du,
        au: i < K.length - 1 ? K[i + 1].du : null,
        x0: x(Math.max(t0, jours(k.du))),
        x1: x(i < K.length - 1 ? jours(K[i + 1].du) : Math.max(auj, jours(k.du))),
        y: y(k.v)
      }));
    if (P) S.push({v: P.v, du: P.le, au: null, x0: x(jours(P.le)), x1: x(t1), y: y(P.v), prevu: 1});
    const d = S.filter((s) => !s.prevu)
      .map((s, i) =>
        m.cours
          ? (i ? 'L' : 'M') + s.x0.toFixed(1) + ' ' + s.y.toFixed(1) + (s.au ? '' : 'H' + s.x1.toFixed(1))
          : (i ? 'V' + s.y.toFixed(1) : 'M' + s.x0.toFixed(1) + ' ' + s.y.toFixed(1)) + 'H' + s.x1.toFixed(1)
      )
      .join('');
    return {S, d, x, y, t0, t1, auj: x(auj), P: S.find((s) => s.prevu) || null};
  }
  function mini(m) {
    const G = marches(m, 150, 38, {g: 2, d: 7, h: 6, b: 6});
    if (!G || m.histoire.length < 2) return '';
    const f = G.S[G.S.length - 1];
    return (
      '<svg class="ms-mini" viewBox="0 0 150 38" preserveAspectRatio="none" aria-hidden="true"><path d="' +
      G.d +
      '" vector-effect="non-scaling-stroke"/></svg><i class="ms-bout" style="left:' +
      ((f.x1 / 150) * 100).toFixed(1) +
      '%;top:' +
      ((f.y / 38) * 100).toFixed(1) +
      '%"></i>'
    );
  }
  /* ---------- la grille ---------- */
  const POINTS = (m) => {
    const n = m.accord.length,
      k = m.contre.length;
    return (
      '<span class="ms-pts" aria-hidden="true">' +
      Array.from({length: Math.min(5, n)}, () => '<i style="--p:' + X().VERDICTS[m.badge][1] + '"></i>').join('') +
      Array.from({length: Math.min(3, k)}, () => '<i class="non"></i>').join('') +
      '</span>'
    );
  };
  function change(m) {
    // ce qui a bougé, et quand
    if (m.offre || m.fin) return m.fin ? "jusqu'au " + B().fj(m.fin) : 'sans date de fin';
    if (!m.evol || !m.depuis) return m.detail;
    if (m.cours) return X().ecrireEcart(m, m.evol) + ' depuis le ' + B().fj(m.avant.du);
    return m.mois
      ? m.detail
      : X().ecrireEcart(m, m.evol) +
          (m.depuis > NEO.M.today ? ' le ' : ' depuis le ') +
          (m.depuis > NEO.M.today || B().diffDays(m.depuis, NEO.M.today) > 183 ? an(m.depuis) : B().fj(m.depuis));
  }
  function tuile(m) {
    const p = X().impact(NEO.M, m),
      g = mini(m);
    return (
      '<button type="button" class="ms-t" data-act="ms-ouvrir" data-id="' +
      B().esc(m.id) +
      '"><span class="ms-h"><b>' +
      dit(m.nom) +
      '</b>' +
      POINTS(m) +
      '</span><strong>' +
      dit(X().ecrire(m)) +
      '</strong><span class="ms-g">' +
      (g || (m.fin ? reste(m) : '')) +
      '</span><small>' +
      dit(change(m)) +
      '</small>' +
      (p && p.court ? '<em>' + NEO.texte(p.court) + '</em>' : '<em class="nul">' + dit(m.offre ? 'une piste' : 'à suivre') + '</em>') +
      '<span class="u-sr">' +
      X().VERDICTS[m.badge][0] +
      '</span></button>'
    );
  }
  function reste(m) {
    const j = B().diffDays(NEO.M.today, m.fin);
    return '<span class="ms-fin"><i style="width:' + bor((j / 30) * 100, 3, 100).toFixed(0) + '%"></i></span>';
  }
  function grille() {
    const L = mesures(),
      Q = X().sante(NEO.M),
      t = theme(),
      V = TOUT || t ? L : L.slice(0, COURT),
      n = Q.desaccord + Q.gardee,
      th = [['', 'Tout', Q.n]].concat(
        X()
          .THEMES.map((k) => [k[0], k[1], Q.L.filter((m) => X().theme(m.groupe) === k[0]).length])
          .filter((k) => k[2])
      );
    return (
      '<div class="n-carte ms-carte"><header><h2>Les chiffres du dehors</h2><p class="n-note">Ce qui se décide ailleurs et finit sur ton compte. Un point par organisme qui donne le même chiffre.</p></header>' +
      (n
        ? '<p class="ms-alerte">' +
          NEO.svg(NEO.IC.alerte, 20) +
          '<span>' +
          B().plural(n, 'chiffre') +
          ' à recroiser : ' +
          dit(
            Q.L.filter((m) => m.badge === 'desaccord' || m.badge === 'gardee')
              .map((m) => m.nom)
              .join(', ')
          ) +
          '.</span></p>'
        : '') +
      '<div class="x-leg ms-themes" role="group" aria-label="Quel sujet">' +
      th
        .map(
          (k) =>
            '<button type="button" data-act="ms-theme" data-k="' +
            k[0] +
            '" aria-pressed="' +
            (k[0] === t) +
            '" class="' +
            (k[0] === t ? 'on' : '') +
            '">' +
            k[1] +
            '<small>' +
            k[2] +
            '</small></button>'
        )
        .join('') +
      '</div>' +
      (L.length
        ? '<div class="ms-grille">' + V.map(tuile).join('') + '</div>'
        : '<p>Aucun chiffre suivi sur ce sujet : seulement des pages lues, visibles sur la Terre.</p>') +
      (V.length < L.length
        ? '<button type="button" class="d-bt ms-plus" data-act="ms-tout"><span>Voir les ' + L.length + ' chiffres</span></button>'
        : TOUT && !t
          ? '<button type="button" class="d-bt ms-plus" data-act="ms-tout"><span>En montrer moins</span></button>'
          : '') +
      '</div>'
    );
  }
  function refaire(id) {
    const s = $('b-chiffres');
    if (!s || !s.firstChild) return;
    const z = s.querySelector('.ms-themes'),
      x = z ? z.scrollLeft : 0;
    s.innerHTML = grille();
    const n = s.querySelector('.ms-themes');
    if (n) n.scrollLeft = x;
    if (id) {
      const f = s.querySelector(id);
      if (f) f.focus({preventScroll: true});
    }
  }
  NEO.module('agent', {
    id: 'chiffres',
    ordre: 5,
    large: 1,
    haut: 900,
    cadran: () => {
      const Q = X().sante(NEO.M);
      return {v: Q.sur + Q.officielle + ' sur ' + Q.n, t: 'chiffres vérifiés'};
    },
    rendre: () => (X().liste(NEO.M, X().robotLu()).length ? grille() : '')
  });
  if (NEO.monde) NEO.monde.sur.push(() => refaire());

  /* ---------- la fiche d'un chiffre ---------- */
  let F = null; // {m, coupees, k}
  function verdict(m, n) {
    const c = n.accord.length,
      e = F && F.coupees.length,
      noms = n.accord.map((x) => X().leNom(x.nom)).join(', '),
      relire = !e && n.rdvPasse && n.lectures.some((x) => x.rdv || x.vieux), // les autres ont été lues avant le jour du changement
      un = c ? X().leNom(n.accord[0].nom) : '';
    if (n.badge === 'attend')
      return e
        ? "Il ne reste que des lectures d'avant le " + an(n.rdvPasse) + ' : ce chiffre a pu changer depuis.'
        : 'Il a pu changer le ' + an(n.rdvPasse) + ", et je ne l'ai pas encore relu. Voici le dernier chiffre lu.";
    if (n.verdict === 'sur')
      return (e ? 'Toujours confirmé : ' : '') + B().plural(c, 'organisme donne', 'organismes donnent') + ' le même chiffre.';
    if (n.verdict === 'seule')
      return n.badge === 'officielle'
        ? un[0].toUpperCase() + un.slice(1) + ' est la source officielle : son chiffre fait foi.'
        : (e ? 'Il ne reste que ' : 'Une seule source' + (relire ? ' depuis le ' + an(n.rdvPasse) : '') + ' : ') +
            noms +
            '. ' +
            (e
              ? "J'afficherais le même chiffre en disant qu'il n'est plus confirmé, et j'en chercherais un autre."
              : relire
                ? 'Je relis les autres pour en avoir une deuxième.'
                : "J'en cherche une deuxième.");
    if (n.verdict === 'desaccord') return 'Les sources ne disent pas la même chose : je garde ' + X().ecrire(m, n.v) + ' et je relis.';
    return 'Plus personne ne répond : je garde ' + X().ecrire(m, n.v) + ', avec sa date, et je cherche un remplaçant.';
  }
  function sources() {
    const m = F.m,
      n = X().sans(NEO.M, m, F.coupees),
      Q = X().parOrganisme(n.lectures),
      V = X().VERDICTS[n.badge],
      D = {
        ok: '',
        coupee: 'coupée',
        panne: 'muette',
        retard: 'en retard',
        vieille: 'trop vieille',
        impossible: 'chiffre impossible',
        essai: "à l'essai"
      };
    return (
      '<p class="ms-verdict" style="--p:' +
      V[1] +
      '" role="status"><b>' +
      V[0] +
      '</b>' +
      dit(verdict(m, n)) +
      '</p><ul class="ms-src">' +
      Q.map((x) => {
        const l = x.lieu && X().LIEUX[x.lieu],
          ok = !F.coupees.includes(x.org);
        return (
          '<li class="' +
          (x.role || x.etat) +
          '"><button type="button" role="switch" aria-checked="' +
          ok +
          '" data-act="ms-couper" data-org="' +
          B().esc(x.org) +
          '"><span><b>' +
          dit(x.nom) +
          '</b><small>' +
          dit(
            (l && l[2] !== 'France' ? l[2] + ', ' : '') +
              (x.par === 'robot' ? 'lu par ton robot le ' : 'lu le ') +
              B().fj(String(x.le).slice(0, 10)) +
              (x.depuisPanne
                ? ', ne répond plus'
                : x.etat === 'retard'
                  ? ', ' + x.pourquoi
                  : x.role === 'avant'
                    ? ', ' + X().depassee(x)
                    : '') +
              (x.officiel ? ', officiel' : '')
          ) +
          '</small></span><em>' +
          dit(D[x.etat] || (x.v == null ? 'muette' : X().ecrire(m, x.v))) +
          '</em><i class="ms-inter"></i></button></li>'
        );
      }).join('') +
      '</ul>' +
      (Q.length > 1 ? '<p class="n-note">Coupe une source pour voir ce qui se passerait si elle se taisait.</p>' : '')
    );
  }
  function curseur(p) {
    // « et si ce chiffre changeait ? » : le calcul est celui de la page
    const c = p && p.curseur;
    if (!c) return '';
    const v0 = c.v0 != null ? c.v0 : F.m.v,
      k = 1e6,
      bas = Math.round((v0 - Math.floor((v0 - c.min) / c.pas + 1e-9) * c.pas) * k) / k,
      hautR = Math.round((v0 + Math.floor((c.max - v0) / c.pas + 1e-9) * c.pas) * k) / k;
    c.min = bas;
    c.max = hautR;
    return (
      '<div class="ms-si"><label for="ms-r"><span>' +
      dit(c.nom) +
      '</span><output id="ms-o"></output></label><input type="range" id="ms-r" min="' +
      c.min +
      '" max="' +
      c.max +
      '" step="' +
      c.pas +
      '" value="' +
      v0 +
      '"><p id="ms-e" aria-live="polite"></p></div>'
    );
  }
  function bouger() {
    const r = $('ms-r'),
      p = F.p,
      c = p && p.curseur;
    if (!r || !c) return;
    const x = +r.value,
      e = c.f(x),
      m = F.m,
      dec = c.dec != null ? c.dec : m.dec;
    r.style.setProperty('--k', (((x - c.min) / (c.max - c.min)) * 100).toFixed(1) + '%');
    $('ms-o').textContent = c.unite
      ? B().eur0(x)
      : NEO.typo(x.toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec}).replace(/\u202f/g, NB) + NB + m.unite);
    r.setAttribute('aria-valuetext', $('ms-o').textContent);
    const v = e.v;
    $('ms-e').innerHTML =
      NEO.texte(e.t) +
      (v != null && Math.abs(v) > 0.004
        ? ' <b class="' + (v > 0 ? 'n-plus' : 'n-moins') + '">' + NEO.prix(v, {signe: 1}) + ' par ' + e.per + '</b>'
        : '');
  }
  function histoire(L) {
    // la courbe, qu'on lit au doigt
    const m = F.m,
      H = 176,
      G = (F.G = marches(m, L, H, {g: 6, d: 12, h: 26, b: 28, futur: 1}));
    if (!G) return '';
    const f = G.S.filter((s) => !s.prevu).pop(),
      an = [];
    for (let y = +new Date(G.t0 * 864e5).getUTCFullYear() + 1; y <= new Date(G.t1 * 864e5).getUTCFullYear(); y++) {
      const x = G.x(jours(y + '-01-01'));
      if (x > 22 && x < L - 22) an.push([x, y]);
    }
    return (
      '<svg width="' +
      L +
      '" height="' +
      H +
      '" viewBox="0 0 ' +
      L +
      ' ' +
      H +
      '" aria-hidden="true">' +
      an
        .map(
          (a) =>
            '<path class="an" d="M' +
            a[0].toFixed(1) +
            ' 20V' +
            (H - 24) +
            '"/><text x="' +
            a[0].toFixed(1) +
            '" y="' +
            (H - 6) +
            '" text-anchor="middle">' +
            a[1] +
            '</text>'
        )
        .join('') +
      '<path class="aire" d="' +
      G.d +
      'V' +
      (H - 28) +
      'H' +
      G.S[0].x0.toFixed(1) +
      'Z"/><path class="tr" d="' +
      G.d +
      '"/>' +
      (G.P
        ? '<path class="pr" d="M' +
          f.x1.toFixed(1) +
          ' ' +
          f.y.toFixed(1) +
          'H' +
          G.P.x0.toFixed(1) +
          'V' +
          G.P.y.toFixed(1) +
          'H' +
          G.P.x1.toFixed(1) +
          '"/><circle class="pp" cx="' +
          G.P.x1.toFixed(1) +
          '" cy="' +
          G.P.y.toFixed(1) +
          '" r="5"/>'
        : '') +
      '<circle class="pt" cx="' +
      f.x1.toFixed(1) +
      '" cy="' +
      f.y.toFixed(1) +
      '" r="5"/><path class="sel" id="ms-sel"/></svg>'
    );
  }
  function pointer(k) {
    const G = F.G,
      m = F.m;
    if (!G) return;
    F.k = bor(k, 0, G.S.length - 1);
    const s = G.S[F.k],
      z = $('ms-lu'),
      pl = $('ms-plan');
    $('ms-sel').setAttribute(
      'd',
      m.cours
        ? 'M' + (s.x0 - 5).toFixed(1) + ' ' + s.y.toFixed(1) + 'h10'
        : 'M' + s.x0.toFixed(1) + ' ' + s.y.toFixed(1) + 'H' + Math.max(s.x0 + 3, s.x1).toFixed(1)
    );
    const t = s.prevu
      ? (m.prochain.sens ? m.prochain.sens + ' ' : '') + X().ecrire(m, s.v) + ' attendu le ' + an(s.du)
      : X().ecrire(m, s.v) +
        (m.mois
          ? ' ' + enMois(s.du)
          : m.cours
            ? ' le ' + an(s.du)
            : s.au
              ? ' du ' + an(s.du) + ' au ' + an(B().addDays(s.au, -1))
              : (s.du > NEO.M.today ? ' à partir du ' : ' depuis le ') + an(s.du));
    z.innerHTML = '<b>' + dit(t.replace(/^./, (c) => c.toUpperCase())) + '</b>';
    pl.setAttribute('aria-valuenow', F.k + 1);
    pl.setAttribute('aria-valuetext', t);
  }
  function brancher(c) {
    const pl = c.querySelector('#ms-plan');
    if (pl) {
      const go = () => {
        pl.innerHTML = histoire(Math.max(240, pl.clientWidth));
        pointer(F.k == null ? F.G.S.length - 1 - (F.G.P ? 1 : 0) : F.k);
      };
      go();
      if ('ResizeObserver' in window) {
        let l = pl.clientWidth;
        new ResizeObserver(() => {
          if (pl.isConnected && Math.abs(pl.clientWidth - l) > 2) {
            l = pl.clientWidth;
            go();
          }
        }).observe(pl);
      }
      let pris = false;
      const viser = (ev) => {
        const x = ev.clientX - pl.getBoundingClientRect().left,
          S = F.G.S;
        let k = 0;
        S.forEach((s, i) => {
          if (F.m.cours && !s.prevu ? Math.abs(x - s.x0) < Math.abs(x - S[k].x0) : x >= s.x0 - 2) k = i;
        });
        pointer(k);
      };
      pl.addEventListener('pointerdown', (ev) => {
        pris = true;
        viser(ev);
      });
      pl.addEventListener(
        'pointermove',
        (ev) => {
          if (pris || ev.pointerType === 'mouse') viser(ev);
        },
        {passive: true}
      );
      ['pointerup', 'pointercancel'].forEach((t) =>
        pl.addEventListener(t, () => {
          pris = false;
        })
      );
      pl.addEventListener('keydown', (ev) => {
        const n = F.G.S.length,
          d = {
            ArrowRight: F.k + 1,
            ArrowUp: F.k + 1,
            PageUp: F.k + 3,
            ArrowLeft: F.k - 1,
            ArrowDown: F.k - 1,
            PageDown: F.k - 3,
            Home: 0,
            End: n - 1
          }[ev.key];
        if (d == null) return;
        ev.preventDefault();
        ev.stopPropagation();
        pointer(d);
      });
    }
    const r = c.querySelector('#ms-r');
    if (r) {
      bouger();
      r.addEventListener('input', bouger);
    }
  }
  const EVN = {
    panne: ["N'a pas répondu", '#ff8d78'],
    remplacee: ['Remplacée', '#46f0d2'],
    adoptee: ['Nouvelle source', '#46f0d2'],
    retour: ['De retour', '#b2ec7b'],
    essai: ["À l'essai", '#8fceff'],
    ecartee: ['Écartée', '#b4b0c6'],
    cherche: ['Je cherche', '#ffd36a'],
    vendeur: ['Une seule suffit', '#8fceff'],
    change: ['A changé', '#ffd36a']
  };
  function fiche(id) {
    const m = X().trouver(NEO.M, id);
    if (!m) return;
    F = {m, coupees: [], k: null, G: null, p: X().impact(NEO.M, m)};
    const p = F.p,
      V = X().VERDICTS[m.badge],
      P = m.prochain,
      u = X().usage(m),
      ec = X()
        .ecarts(NEO.M)
        .find((x) => x.m.id === id),
      pi = (p && p.piste) || m.param.piste,
      E = m.evenements || [],
      n = m.accord.length;
    NEO.feuille({
      titre: B().esc(m.nom),
      id: 'ms-' + id,
      classe: 'ms-fiche',
      epingle: {k: 'q', q: m.nom},
      html:
        '<p class="ms-gros">' +
        dit(X().ecrire(m)) +
        '</p><p class="ms-dit">' +
        dit(
          m.detail.replace(/^./, (c) => c.toUpperCase()) +
            (m.depuis && !m.offre && !m.cours && !m.mois && m.histoire.length > 1
              ? ', ' + (m.depuis > NEO.M.today ? 'à partir du ' : 'depuis le ') + an(m.depuis)
              : '') +
            '.'
        ) +
        '</p><p class="ms-badge" style="--p:' +
        V[1] +
        '"><i></i>' +
        dit(
          m.badge === 'sur'
            ? 'Confirmé par ' + n + ' organismes'
            : V[0] + (m.badge === 'attend' ? ' : il a pu changer le ' + an(m.rdvPasse) : '')
        ) +
        '</p>' +
        (p
          ? '<section class="ms-toi"><h3>Pour toi</h3><p>' +
            NEO.texte(p.t) +
            '</p>' +
            curseur(p) +
            (pi && window.PISTES && window.PISTES.trouver(NEO.M, pi)
              ? '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="mo-piste" data-id="' +
                B().esc(pi) +
                '"><span>Ouvrir la piste</span></button></div>'
              : '') +
            '</section>'
          : '') +
        (m.histoire.length > 1
          ? '<h3>Son histoire</h3><p class="ms-lu" id="ms-lu" aria-hidden="true"></p><div class="ms-plan" id="ms-plan" tabindex="0" role="slider" aria-label="Période" aria-valuemin="1" aria-valuemax="' +
            (m.histoire.length + (P && P.v != null ? 1 : 0)) +
            '"></div>' +
            (m.histSource && m.histSource.u
              ? '<p class="n-note">Source : <a href="' +
                B().esc(m.histSource.u) +
                '" target="_blank" rel="noopener">' +
                dit(m.histSource.n) +
                '</a></p>'
              : '')
          : '') +
        (P
          ? '<h3>La suite</h3><p>' +
            dit(
              (P.le ? 'Le ' + an(P.le) + ' : ' : '') +
                (P.v != null ? (P.sens ? P.sens + ' ' : '') + X().ecrire(m, P.v) + '. ' : '') +
                (P.t || '')
            ) +
            (P.u ? ' <a href="' + B().esc(P.u) + '" target="_blank" rel="noopener">' + dit(P.n || 'Source') + '</a>' : '') +
            '</p>'
          : '') +
        '<h3>Qui le dit</h3><div id="ms-qui">' +
        sources() +
        '</div>' +
        (E.length
          ? '<div class="n-liste">' +
            E.map((e) =>
              NEO.ligne(
                dit((EVN[e.type] || ['Noté'])[0] + (e.u ? ' : ' + (e.nom || X().organisme(e.u).nom) : '')),
                dit(B().fj(String(e.le).slice(0, 10))),
                {puce: (EVN[e.type] || [0, '#b4b0c6'])[1], sous: dit(e.t || '')}
              )
            ).join('') +
            '</div>'
          : '') +
        (m.explique ? '<h3>À savoir</h3><p>' + dit(m.explique) + '</p>' : '') +
        (u
          ? "<h3>Où je m'en sers</h3><p>" +
            dit(u) +
            (ec
              ? ' ' +
                dit(
                  'Ce calcul utilise encore ' +
                    X().ecrire(m, ec.utilise) +
                    (ec.ecrit
                      ? ' : ce chiffre est écrit dans ta page, il attend sa prochaine version.'
                      : ' : il sera corrigé au prochain passage.')
                )
              : '') +
            '</p>'
          : '') +
        '<p class="n-note">Prochaine lecture : ' +
        dit(
          m.relire <= NEO.M.today
            ? 'au prochain passage'
            : m.robot && m.relire === B().addDays(NEO.M.today, 1)
              ? 'demain matin'
              : 'le ' + an(m.relire)
        ) +
        '.</p>' +
        '<div class="d-boutons">' +
        m.accord
          .slice(0, 1)
          .map(
            (x) =>
              '<a class="d-bt" href="' +
              B().esc(x.u) +
              '" target="_blank" rel="noopener"><span>Ouvrir chez ' +
              dit(X().leNom(x.nom)) +
              '</span></a>'
          )
          .join('') +
        '</div>',
      apres: brancher
    });
  }
  Object.assign(NEO.ACTES, {
    'ms-ouvrir': (b) => fiche(b.dataset.id),
    'ms-tout': () => {
      TOUT = !TOUT;
      refaire('.ms-plus');
      if (!TOUT && NEO.sommaire) NEO.sommaire.aller('chiffres');
    },
    'ms-theme': (b) => {
      const k = b.dataset.k;
      if (NEO.monde) NEO.monde.theme(k);
      refaire('.ms-themes [data-k="' + k + '"]');
    },
    'ms-couper': (b) => {
      const o = b.dataset.org;
      F.coupees = F.coupees.includes(o) ? F.coupees.filter((x) => x !== o) : F.coupees.concat(o);
      const z = $('ms-qui');
      z.innerHTML = sources();
      const n = [...z.querySelectorAll('[data-org]')].find((x) => x.dataset.org === o);
      if (n) n.focus({preventScroll: true});
    }
  });
  NEO.chiffres = {fiche, tuile, marches, EVN, etat: () => F, refaire};
})();
