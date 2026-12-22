'use strict';
/* La une de ce matin : un journal imprimé pour un seul lecteur. Ton robot lit les titres, ce fichier les range par sujet et écrit, sous chacun,
   ce qu'il touche sur ton compte. Un titre n'est pas un fait : un bouton l'envoie à ton agent, qui le vérifie.
   La tournée : chaque page lue, à la seconde où elle l'a été, avec le chiffre trouvé. On la rejoue, on la parcourt au doigt. */
(function () {
  const NEO = window.NEO,
    MA = window.MATIN;
  if (!NEO || !MA) return;
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET,
    X = () => window.MESURES,
    NB = '\u00a0';
  const e = (s) => B().esc(s),
    dit = (t) => e(NEO.typo(t)),
    TX = (t) => NEO.texte(t),
    maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const COUL = {
    paye: '#ffd36a',
    comptes: '#3dacff',
    voiture: '#ff8a72',
    factures: '#8f66ef',
    prix: '#d65ca0',
    aides: '#b2ec7b',
    projets: '#46f0d2'
  };
  const nomTheme = (k) => (X().THEMES.find((t) => t[0] === k) || [])[1] || '';
  const theme = () => (NEO.monde ? NEO.monde.etat.theme : '');
  const an = (d) => B().fj(d) + (d.slice(0, 4) === NEO.M.today.slice(0, 4) ? '' : ' ' + d.slice(0, 4));
  const COURT = 7;
  let TOUT = false,
    JOUR = '';

  /* ---------- la une ---------- */
  const arrive = () => {
    NEO.salir('agent', 'une');
    NEO.salir('agent', 'journal');
  };
  const donnees = () => MA.titres(NEO.M, arrive);
  // « vérifié » : ton agent a lu cette page. Sinon ce que le sujet touche chez toi, ou la nouvelle déjà vérifiée qui raconte la même histoire
  const chezToi = (g) =>
    g.verifie
      ? {h: effetDe(g.verifie), sur: 1, nom: 'Vérifié pour toi'}
      : g.touche
        ? {h: TX(g.touche.t), nom: 'Chez toi'}
        : g.voisine
          ? {h: dit(g.voisine.titre) + '.', nom: 'Déjà vérifié'}
          : null;
  function effetDe(v) {
    // « 9 € par an pour 1 000 € laissés un an. Sur ce que tu pourrais laisser dormir. »
    const G = v.effet.v ? NEO.filNeuf.gros(v.effet) : null,
      t = v.effet.t || v.resume;
    return (G ? G.b + (G.s ? ' ' + dit(G.s) : '') + '. ' : '') + (v.effet.pour ? '' : TX(t));
  }
  // un titre tel que le journal l'écrit, le chiffre qu'il annonce en couleur
  const titre = (t) =>
    dit(
      t
        .replace(/\.{3}/g, '…')
        .replace(/\s{2,}/g, ' ')
        .replace(/«\s*/g, '«' + NB)
        .replace(/\s*»/g, NB + '»')
    ).replace(/\d[\d\s\u00a0.,]*(?:à \d[\d\s\u00a0.,]*)?(?:%|€|euros?\b|(?:millions?|milliards?) d(?:['’]|&#39;)euros)/g, '<i>$&</i>');
  function quand(t) {
    // la date de l'article, ou le jour où le robot l'a vu quand la page n'en donne pas
    const k = B().diffDays(t.d, NEO.M.today);
    return (t.sd ? 'vu ' : '') + (k <= 0 ? "aujourd'hui" : k === 1 ? 'hier' : 'le ' + an(t.d));
  }
  function article(g, k) {
    const c = chezToi(g),
      t = g.une,
      n = titresDe(g).length,
      gros = k === 0;
    return (
      '<article class="mt-a' +
      (gros ? ' mt-gros' : '') +
      (g.ecarte ? ' non' : '') +
      '" style="--p:' +
      (COUL[g.th] || '#8fceff') +
      '">' +
      '<button type="button" data-act="mt-ouvrir" data-id="' +
      e(t.id) +
      '">' +
      '<span class="mt-k"><b>' +
      dit(g.nom || nomTheme(g.th)) +
      '</b>' +
      (n > 1 ? '<small>' + n + NB + 'articles</small>' : '') +
      '</span>' +
      '<span class="mt-t">' +
      titre(t.t) +
      '</span>' +
      (c ? '<span class="mt-toi' + (c.sur ? ' sur' : '') + '"><b>' + c.nom + '</b> ' + c.h + '</span>' : '') +
      '<span class="mt-s">' +
      dit(t.n) +
      ', ' +
      quand(t) +
      '</span>' +
      (gros && g.L.length > 1
        ? '<span class="mt-aussi">' +
          g.L.slice(1, 4)
            .map((x) => '<span>' + titre(x.t) + ' <small>' + dit(x.n) + '</small></span>')
            .join('') +
          '</span>'
        : '') +
      '</button></article>'
    );
  }
  function rendreUne() {
    const T = donnees();
    if (!T || !T.L.length) return '';
    if (JOUR && !T.jours.includes(JOUR)) JOUR = '';
    const j = JOUR || (T.jours.length > 1 ? T.jours[0] : ''),
      th = theme(),
      S = MA.sujets(NEO.M, {theme: th, jour: j}),
      V = TOUT ? S : S.slice(0, COURT);
    const tous = MA.sujets(NEO.M, {jour: j}),
      nT = S.reduce((a, g) => a + g.L.length, 0),
      lus = T.sites.reduce((a, s) => a + (s.titres || 0), 0),
      d = j || T.jour;
    const J = B().fjj(d),
      i = T.jours.indexOf(d);
    const R = X()
      .THEMES.map((t) => [t[0], t[1], tous.filter((g) => g.th === t[0]).length])
      .filter((t) => t[2]);
    return (
      '<div class="n-carte mt-une"><header class="mt-tete"><p class="mt-date">' +
      (T.jours.length > 1
        ? '<button type="button" data-act="mt-jour" data-k="1" aria-label="Le matin d\'avant"' +
          (i >= T.jours.length - 1 ? ' disabled' : '') +
          '>' +
          NEO.svg(NEO.IC.retour, 18) +
          '</button>'
        : '') +
      '<span>' +
      maj(J) +
      '</span>' +
      (T.jours.length > 1
        ? '<button type="button" data-act="mt-jour" data-k="-1" aria-label="Le matin d\'après"' +
          (i <= 0 ? ' disabled' : '') +
          '>' +
          NEO.svg(NEO.IC.suite, 18) +
          '</button>'
        : '') +
      '</p>' +
      '<h2>' +
      (d === NEO.M.today ? 'La une de ce matin' : 'La une de ce matin-là') +
      '</h2><p class="n-note">' +
      (d === T.jour ? nombre(lus) + ' titres lus ' + MA.moment(NEO.M, T.lu_le) + ', ' : '') +
      B().plural(nT, 'gardé') +
      (th ? ' sur : ' + nomTheme(th).toLowerCase() : ' pour toi') +
      '.</p></header>' +
      '<div class="x-leg ms-themes mt-themes" role="group" aria-label="Quel sujet">' +
      [['', 'Tout', tous.length]]
        .concat(R)
        .map(
          (t) =>
            '<button type="button" data-act="mt-theme" data-k="' +
            t[0] +
            '" aria-pressed="' +
            (t[0] === th) +
            '" class="' +
            (t[0] === th ? 'on' : '') +
            '">' +
            t[1] +
            '<small>' +
            t[2] +
            '</small></button>'
        )
        .join('') +
      '</div>' +
      (S.length
        ? '<div class="mt-pages mt-p' + Math.min(V.length, 7) + '">' + V.map(article).join('') + '</div>'
        : '<p>Aucun titre sur ce sujet ' + (d === NEO.M.today ? 'ce matin' : 'ce jour-là') + '.</p>') +
      '<div class="mt-bas">' +
      (S.length > V.length
        ? '<button type="button" class="d-bt" data-act="mt-tout"><span>Voir les ' + S.length + ' sujets</span></button>'
        : TOUT && S.length > COURT
          ? '<button type="button" class="d-bt" data-act="mt-tout"><span>En montrer moins</span></button>'
          : '') +
      '<p class="n-note">Des titres lus par ton robot, pas encore vérifiés sauf quand c\'est écrit. Ouvre-en un pour demander à ton agent de creuser.</p></div></div>'
    );
  }
  const nombre = (n) => n.toLocaleString('fr-FR').replace(/\u202f/g, NB);
  function refaire(q) {
    const s = $('b-une');
    if (!s || !s.firstChild) return;
    const z = s.querySelector('.mt-themes'),
      x = z ? z.scrollLeft : 0;
    s.innerHTML = rendreUne();
    const n = s.querySelector('.mt-themes');
    if (n) n.scrollLeft = x;
    const f = q && s.querySelector(q);
    if (f) f.focus({preventScroll: true});
  }
  NEO.module('agent', {
    id: 'une',
    ordre: 4,
    large: 1,
    haut: 760,
    cadran: () => {
      const S = MA.sujets(NEO.M);
      return {v: S ? B().plural(S.length, 'sujet') : '…', t: 'dans la presse'};
    },
    rendre: () => rendreUne()
  });
  if (NEO.monde) NEO.monde.sur.push(() => refaire());

  /* ---------- la fiche d'un sujet ---------- */
  const lien = (t) =>
    '<li><a href="' +
    e(t.u) +
    '" target="_blank" rel="noopener"><b>' +
    titre(t.t) +
    '</b><small>' +
    dit(t.n) +
    (t.d ? ', ' + quand(t) : '') +
    '</small></a></li>';
  function titresDe(g) {
    // chaque article une fois, le plus fort d'abord
    const V = new Set(),
      L = [];
    g.L.forEach((t) =>
      [t].concat(t.autres.map((a) => Object.assign({d: ''}, a))).forEach((a) => {
        if (!V.has(a.u) && a.t) {
          V.add(a.u);
          L.push(a);
        }
      })
    );
    return L;
  }
  function boutonLien(h) {
    // ce qu'on peut ouvrir chez toi : le chiffre, la piste
    return h && h.act
      ? '<div class="d-boutons"><button type="button" class="d-bt" data-act="' +
          h.act +
          '" data-id="' +
          e(h.id) +
          '"><span>' +
          dit(h.bouton) +
          '</span></button></div>'
      : '';
  }
  function agir(g) {
    // demander, dire si c'est utile
    const t = g.une,
      dem = g.demande,
      av = t.avis;
    return (
      (dem
        ? '<p class="mt-parti" role="status">' +
          NEO.svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 20) +
          '<span>Ton agent vérifie. Sa réponse arrivera dans ta conversation.</span></p><div class="d-boutons"><button type="button" class="d-bt" data-act="mt-convo"><span>Voir la conversation</span></button></div>'
        : '<div class="d-boutons"><button type="button" class="d-bt fort" data-act="mt-creuser" data-id="' +
          e(t.id) +
          '"><span>' +
          (g.verifie ? "Demander à mon agent d'aller plus loin" : 'Demander à mon agent de vérifier') +
          '</span></button></div>') +
      '<div class="fi-avis" role="group" aria-label="Ton avis sur ce sujet">' +
      [
        ['oui', 'Utile'],
        ['non', 'Pas pour moi']
      ]
        .map(
          (a) =>
            '<button type="button" class="d-bt' +
            (av === a[0] ? ' fort' : '') +
            '" data-act="mt-avis" data-v="' +
            a[0] +
            '" data-id="' +
            e(t.id) +
            '" aria-pressed="' +
            (av === a[0]) +
            '"><span>' +
            a[1] +
            '</span></button>'
        )
        .join('') +
      '</div><p class="n-note">Ton robot s\'en sert dès demain matin pour choisir.</p>'
    );
  }
  function fiche(id) {
    const g = MA.sujetDe(NEO.M, id);
    if (!g) return;
    const t = g.une,
      v = g.verifie,
      w = v || g.voisine,
      L = titresDe(g),
      G = v && NEO.filNeuf.gros(v.effet);
    NEO.feuille({
      titre: titre(t.t),
      id: 'mt-' + g.id,
      classe: 'fi-fiche mt-fiche',
      html:
        '<p class="mt-k" style="--p:' +
        (COUL[g.th] || '#8fceff') +
        '"><b>' +
        dit(g.nom || nomTheme(g.th)) +
        '</b><small>' +
        B().plural(L.length, 'article') +
        '</small></p>' +
        (v
          ? '<div class="fi-effet" style="--p:' +
            v.effet.coul +
            '"><b>' +
            G.b +
            '</b><span>' +
            (G.s ? dit(G.s) + '. ' : '') +
            TX(v.effet.t) +
            '</span></div>'
          : '') +
        (w
          ? '<div class="n-liste">' +
            NEO.ligne(dit(w.titre), '', {
              puce: w.effet.coul,
              sous: (v ? '' : 'une nouvelle proche, ') + 'vérifié' + (v ? '' : 'e') + ' par ton agent le ' + an(w.date),
              act: 'fi-ouvrir',
              data: ' data-id="' + e(w.id) + '"'
            }) +
            '</div>'
          : '') +
        (g.touche ? '<section class="ms-toi"><h3>Chez toi</h3><p>' + TX(g.touche.t) + '</p>' + boutonLien(g.touche) + '</section>' : '') +
        '<h3>' +
        (L.length > 1 ? 'Les titres' : 'Le titre') +
        '</h3><ul class="mt-liens">' +
        L.slice(0, 14).map(lien).join('') +
        '</ul>' +
        '<div class="mt-agir" id="mt-agir">' +
        agir(g) +
        '</div>'
    });
  }
  async function creuser(b) {
    const g = MA.sujetDe(NEO.M, b.dataset.id);
    if (!g) return;
    b.disabled = true;
    const t = g.une,
      q = 'Vérifie ce titre pour moi : « ' + t.t + ' » (' + t.n + "). Qu'est-ce que ça change sur mon compte ?",
      r = NEO.conversation ? await NEO.conversation.confier(q, null) : {ok: false};
    b.disabled = false;
    if (!r.ok) {
      B().toast('Pas parti. Réessaie quand la connexion revient.');
      return;
    }
    MA.noter(t, {q: r.id});
    reposer(g.une.id);
  }
  function reposer(id) {
    // la fiche et la une suivent ce que tu viens de dire
    const g = MA.sujetDe(NEO.M, id),
      z = $('mt-agir');
    if (g && z) z.innerHTML = agir(g);
    refaire();
  }

  /* ---------- la tournée, seconde par seconde ---------- */
  const TR = {P: null, k: -1, t: null, raf: 0, G: null};
  const passage = () => MA.passage(NEO.M, arrive);
  function voies(P) {
    // chaque page prend la première voie libre, comme les mains du robot
    const fin = [],
      F = Math.max(1, ...P.L.map((q) => (q.t || 0) + (q.d || 0)));
    P.L.forEach((q) => {
      let v = fin.findIndex((x) => x <= (q.t || 0) + 0.01);
      if (v < 0) {
        v = fin.length;
        fin.push(0);
      }
      fin[v] = (q.t || 0) + Math.max(q.d || 0, F * 0.022);
      q.voie = v;
    });
    return {n: fin.length, F};
  }
  function plan(L) {
    const P = TR.P,
      W = voies(P),
      h = 15,
      p = 21,
      H = W.n * p + 24,
      x = (t) => 2 + (t / W.F) * (L - 4);
    TR.G = {x, W, p, h, H, L};
    const pas = [1, 2, 5, 10, 15, 30, 60].find((s) => W.F / s <= (L < 500 ? 5 : 9)) || 60,
      G = [];
    for (let s = 0; s <= W.F; s += pas) G.push(s);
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
      G.map(
        (s) =>
          '<path class="gr" d="M' +
          x(s).toFixed(1) +
          ' 0V' +
          (H - 20) +
          '"/><text x="' +
          x(s).toFixed(1) +
          '" y="' +
          (H - 4) +
          '" text-anchor="' +
          (s === 0 ? 'start' : x(s) > L - 14 ? 'end' : 'middle') +
          '">' +
          s +
          (s === 0 ? NB + 's' : '') +
          '</text>'
      ).join('') +
      P.L.map(
        (q, k) =>
          '<rect data-k="' +
          k +
          '" x="' +
          x(q.t || 0).toFixed(1) +
          '" y="' +
          (q.voie * p + 3) +
          '" width="' +
          Math.max(5, x(q.d || 0) - 2).toFixed(1) +
          '" height="' +
          h +
          '" rx="4" style="--p:' +
          q.E[1] +
          '"/>'
      ).join('') +
      '<path class="tete" id="mt-aig" d="M0 0V' +
      (H - 20) +
      '" hidden/></svg>'
    );
  }
  const dedans = (q) => {
    // ce que la page a donné : un chiffre, ou des titres
    const v = q.v != null && q.m ? X().ecrire(q.m, q.v) : '';
    return q.m
      ? [q.m.nom, v]
      : q.etat === 'titres'
        ? [
            B().plural(q.titres, 'titre lu', 'titres lus'),
            q.gardes ? B().plural(q.gardes, 'gardé pour toi', 'gardés pour toi') : 'aucun pour toi'
          ]
        : q.etat === 'plan'
          ? ['Plan du site', B().plural(q.adresses, 'adresse regardée', 'adresses regardées')]
          : ['', ''];
  };
  function phraseDe(q) {
    // « Service-public. SMIC : 1 897,35 €. Même chiffre, en 1,8 s. »
    const v = dedans(q);
    return (
      '<b>' +
      dit(q.nom) +
      '</b><span>' +
      dit(v[0]) +
      (v[1] ? (q.m ? ' : ' : ', ') + '<strong>' + dit(v[1]) + '</strong>' : '') +
      '</span><em style="--p:' +
      q.E[1] +
      '">' +
      dit(q.E[0]) +
      (q.d ? ', en ' + q.d.toLocaleString('fr-FR') + NB + 's' : '') +
      '</em>'
    );
  }
  function viser(k, dire) {
    const P = TR.P,
      z = $('mt-lu'),
      pl = $('mt-plan');
    if (!P || !z || !pl) return;
    TR.k = k;
    [...pl.querySelectorAll('rect')].forEach((r) => r.classList.toggle('on', +r.dataset.k === k));
    const q = P.L[k];
    z.innerHTML = q ? phraseDe(q) : '<span>' + dit(MA.bilan(P)) + '</span>';
    z.dataset.k = q ? k : '';
    z.disabled = !q;
    if (dire !== false) {
      pl.setAttribute('aria-valuenow', k + 1);
      pl.setAttribute('aria-valuetext', q ? q.nom + ', ' + dedans(q).filter(Boolean).join(' : ') + '. ' + q.E[0] : 'Aucune page choisie');
    }
  }
  function jouer() {
    // on la revoit six fois plus vite
    const P = TR.P,
      pl = $('mt-plan');
    if (!P || !pl) return;
    cancelAnimationFrame(TR.raf);
    const R = [...pl.querySelectorAll('rect')],
      a = $('mt-aig'),
      F = TR.G.W.F,
      v = Math.max(3, F / 6),
      t0 = performance.now();
    if (NEO.reduit) {
      viser(P.L.length - 1);
      return;
    }
    R.forEach((r) => r.classList.add('att'));
    a.removeAttribute('hidden');
    const pas = (t) => {
      if (!pl.isConnected) return;
      const s = Math.min(F, ((t - t0) / 1000) * v);
      a.setAttribute('transform', 'translate(' + TR.G.x(s).toFixed(1) + ' 0)');
      let k = -1;
      P.L.forEach((q, i) => {
        if ((q.t || 0) <= s) {
          R[i].classList.remove('att');
          k = i;
        }
      });
      if (k !== TR.k && k >= 0) viser(k, false);
      if (s < F) TR.raf = requestAnimationFrame(pas);
      else {
        a.setAttribute('hidden', '');
        viser(-1);
      }
    };
    TR.raf = requestAnimationFrame(pas);
  }
  function tournee() {
    // le haut de la carte des sources
    const P = (TR.P = passage());
    if (!P) return '';
    const s = P.duree || 0,
      etats = {};
    P.L.forEach((q) => {
      const n = (etats[q.E[0]] = etats[q.E[0]] || [0, q.E[1]]);
      n[0]++;
    });
    return (
      '<div class="mt-tour"><header><h2>La tournée de ton robot</h2><p class="n-note">' +
      maj(MA.moment(NEO.M, P.lu_le)) +
      ', il a ouvert ' +
      B().plural(P.n, 'page') +
      ' sur ' +
      B().plural(P.sites, 'site') +
      (s ? ' en ' + Math.round(s) + ' secondes' : '') +
      '.</p></header>' +
      '<button type="button" class="mt-lu" id="mt-lu" data-act="mt-page" disabled><span>' +
      dit(MA.bilan(P)) +
      '</span></button>' +
      '<div class="mt-plan" id="mt-plan" tabindex="0" role="slider" aria-label="Page lue" aria-valuemin="0" aria-valuemax="' +
      P.n +
      '" aria-valuenow="0" aria-valuetext="Aucune page choisie"></div>' +
      '<p class="mt-cles">' +
      Object.keys(etats)
        .map((k) => '<span style="--p:' + etats[k][1] + '"><i></i>' + dit(k) + ' <b>' + etats[k][0] + '</b></span>')
        .join('') +
      '</p>' +
      '<div class="d-boutons"><button type="button" class="d-bt" data-act="mt-jouer"><span>Revoir la tournée</span></button><button type="button" class="d-bt" data-act="mt-toutes"><span>Page par page</span></button></div></div>'
    );
  }
  function brancher() {
    // appelé quand la carte est posée
    const pl = $('mt-plan');
    if (!pl || !TR.P) return;
    const poser = () => {
      pl.innerHTML = plan(Math.max(240, pl.clientWidth));
      if (TR.k >= 0) viser(TR.k, false);
    };
    TR.k = -1;
    poser();
    if ('ResizeObserver' in window) {
      let l = pl.clientWidth;
      new ResizeObserver(() => {
        if (pl.isConnected && pl.clientWidth && Math.abs(pl.clientWidth - l) > 2) {
          l = pl.clientWidth;
          poser();
        }
      }).observe(pl);
    }
    let pris = false;
    const doigt = (ev) => {
      // la page la plus proche du doigt, voie comprise
      const b = pl.getBoundingClientRect(),
        px = ev.clientX - b.left,
        v = (ev.clientY - b.top) / TR.G.p - 0.5;
      let m = 1e9,
        k = -1;
      TR.P.L.forEach((q, i) => {
        const a = TR.G.x(q.t || 0),
          z = Math.max(a + 5, TR.G.x((q.t || 0) + (q.d || 0))),
          dx = px < a ? a - px : px > z ? px - z : 0,
          d = Math.hypot(dx, (v - q.voie) * TR.G.p);
        if (d < m) {
          m = d;
          k = i;
        }
      });
      cancelAnimationFrame(TR.raf);
      [...pl.querySelectorAll('.att')].forEach((r) => r.classList.remove('att'));
      $('mt-aig').setAttribute('hidden', '');
      viser(k);
    };
    pl.addEventListener('pointerdown', (ev) => {
      pris = true;
      doigt(ev);
    });
    pl.addEventListener(
      'pointermove',
      (ev) => {
        if (pris || ev.pointerType === 'mouse') doigt(ev);
      },
      {passive: true}
    );
    ['pointerup', 'pointercancel'].forEach((t) =>
      pl.addEventListener(t, () => {
        pris = false;
      })
    );
    pl.addEventListener('keydown', (ev) => {
      const n = TR.P.L.length,
        d = {
          ArrowRight: TR.k + 1,
          ArrowDown: TR.k + 1,
          ArrowLeft: TR.k - 1,
          ArrowUp: TR.k - 1,
          Home: 0,
          End: n - 1,
          PageDown: TR.k + 5,
          PageUp: TR.k - 5
        }[ev.key];
      if (ev.key === 'Enter' && TR.k >= 0) {
        ouvrirPage(TR.k);
        return;
      }
      if (d == null) return;
      ev.preventDefault();
      ev.stopPropagation();
      viser(Math.max(0, Math.min(n - 1, d)));
    });
  }
  function ouvrirPage(k) {
    const q = TR.P && TR.P.L[k];
    if (q && q.m) NEO.chiffres.fiche(q.m.id);
  }

  /* ---------- page par page ---------- */
  function ligneP(q) {
    const v = q.v != null && q.m ? X().ecrire(q.m, q.v) : '';
    return NEO.ligne(dit(q.nom), dit(v || q.E[0]), {
      puce: q.E[1],
      sous: dit((q.m ? q.m.nom : '') + (q.p ? ' : ' + q.p : v ? ', ' + q.E[0].toLowerCase() : '')),
      act: q.m ? 'ms-ouvrir' : '',
      data: q.m ? ' data-id="' + e(q.m.id) + '"' : ''
    });
  }
  function matins(P) {
    // les trente derniers matins : pages lues, et celles qui ont donné un chiffre nouveau
    const J = P.jours;
    if (J.length < 3) return '';
    const m = Math.max(...J.map((j) => j.pages)),
      G = J.map(
        (j) =>
          '<i style="--h:' +
          ((j.lus / m) * 100).toFixed(0) +
          '%" class="' +
          (j.neufs ? 'neuf' : '') +
          '"><span class="u-sr">' +
          dit(
            an(j.j) +
              ' : ' +
              j.lus +
              ' pages lues sur ' +
              j.pages +
              (j.neufs ? ', ' + B().plural(j.neufs, 'chiffre nouveau', 'chiffres nouveaux') : '')
          ) +
          '</span></i>'
      ).join('');
    return (
      '<h3>Ses ' +
      J.length +
      ' derniers matins</h3><div class="mt-matins" role="list">' +
      G +
      '</div><p class="n-note">Une barre par matin. En doré, les jours où un chiffre a changé.</p>'
    );
  }
  function toutes() {
    const P = (TR.P = passage());
    if (!P) return;
    const U = new Set(),
      bloc = (t, L) => {
        const K = L.filter((q) => !U.has(q));
        K.forEach((q) => U.add(q));
        return K.length ? '<h3>' + t + '</h3><div class="n-liste">' + K.map(ligneP).join('') + '</div>' : '';
      };
    const S = MA.sites(NEO.M),
      nuls = S.filter((s) => !s.L.length),
      th = (k) => P.L.filter((q) => q.m && X().theme(q.m.groupe) === k);
    NEO.feuille({
      titre: 'Page par page',
      id: 'mt-toutes',
      html:
        '<p>' +
        dit(maj(MA.moment(NEO.M, P.lu_le)) + '. ' + MA.bilan(P)) +
        '</p>' +
        bloc('Ce qui a bougé', P.neufs) +
        bloc("À l'essai", P.essais) +
        bloc('Muettes ce matin', P.muets) +
        bloc('Essayées, puis écartées', P.ecartees) +
        bloc('En retard sur les autres', P.retards) +
        X()
          .THEMES.map((t) => bloc(t[1], th(t[0])))
          .join('') +
        bloc(
          'Le reste',
          P.L.filter((q) => q.id)
        ) +
        matins(P) +
        (S.length
          ? '<h3>Où il cherche ses titres</h3><div class="n-liste">' +
            S.filter((s) => s.L.length)
              .map((s) =>
                NEO.ligne(dit(s.nom), String(s.L.length), {
                  puce: '#46f0d2',
                  sous: nombre(s.titres) + ' titres lus',
                  act: 'mo-source',
                  data: ' data-id="' + e(s.id) + '"'
                })
              )
              .join('') +
            '</div>' +
            (nuls.length ? '<p class="n-note">Rien pour toi ce matin chez : ' + dit(nuls.map((s) => s.nom).join(', ')) + '.</p>' : '')
          : '') +
        "<h3>Ses règles</h3><ol class=\"mo-regles\"><li><b>Il demande la permission.</b> Chaque site dit aux robots ce qu'ils peuvent lire. S'il refuse, la page reste fermée.</li><li><b>Il va doucement.</b> Une page à la fois par site, avec une pause entre deux.</li><li><b>Il ne devine pas.</b> S'il hésite entre deux nombres dans une page, il n'en garde aucun.</li><li><b>Il se répare.</b> Quand une page disparaît, il cherche sa nouvelle adresse sur le même site" +
        (P.pistes ? ' (' + B().plural(P.pistes, 'adresse') + ' de secours en réserve)' : '') +
        '.</li><li><b>Il essaie du neuf.</b> Une page nouvelle doit donner le bon chiffre trois jours de suite avant de compter.</li></ol>'
    });
  }

  /* ---------- les gestes ---------- */
  Object.assign(NEO.ACTES, {
    'mt-ouvrir': (b) => fiche(b.dataset.id),
    'mt-creuser': creuser,
    'mt-tout': () => {
      TOUT = !TOUT;
      refaire('[data-act=mt-tout]');
      if (!TOUT && NEO.sommaire) NEO.sommaire.aller('une');
    },
    'mt-theme': (b) => {
      const k = b.dataset.k;
      if (NEO.monde) NEO.monde.theme(k);
      refaire('.mt-themes [data-k="' + k + '"]');
    },
    'mt-jour': (b) => {
      const T = donnees(),
        d = JOUR || T.jours[0],
        i = T.jours.indexOf(d) + +b.dataset.k;
      if (T.jours[i]) {
        JOUR = T.jours[i];
        TOUT = false;
        refaire('[data-act=mt-jour][data-k="' + b.dataset.k + '"]');
      }
    },
    'mt-avis': (b) => {
      const g = MA.sujetDe(NEO.M, b.dataset.id),
        v = g && g.une.avis === b.dataset.v ? '' : b.dataset.v;
      if (!g) return;
      g.L.forEach((t) => MA.noter(t, {a: v}));
      reposer(g.une.id);
      const f = document.querySelector('.mt-agir [data-act=mt-avis][data-v="' + b.dataset.v + '"]');
      if (f) f.focus({preventScroll: true});
    },
    'mt-convo': () =>
      NEO.fermer(() => {
        if (NEO.espace !== 'agent') NEO.aller('agent');
        setTimeout(() => NEO.sommaire.aller('conversation'), 80);
      }),
    'mt-jouer': jouer,
    'mt-toutes': toutes,
    'mt-page': (b) => {
      if (b.dataset.k) ouvrirPage(+b.dataset.k);
    }
  });
  // une ligne de liste, et les liens d'un sujet : pour les réponses et la palette
  const ligne = (g) => {
    const c = chezToi(g);
    return NEO.ligne(titre(g.une.t), '', {
      puce: COUL[g.th] || '#8fceff',
      sous: c ? c.h : dit(g.une.n),
      act: 'mt-ouvrir',
      data: ' data-id="' + e(g.une.id) + '"'
    });
  };
  const liens = (g, n) =>
    titresDe(g)
      .slice(0, n || 14)
      .map(lien)
      .join('');
  if (NEO.touches)
    NEO.touches.push({
      k: 'u',
      n: 'La une de ce matin',
      court: 'Une',
      d: 'Ce que la presse écrit, et ce que ça change chez toi.',
      f: () => NEO.dehors.aller('une'),
      g: 'voir'
    });
  NEO.matin = {tournee, brancher, fiche, toutes, refaire, COUL, donnees, passage, chezToi, titre, ligne, liens};
})();
