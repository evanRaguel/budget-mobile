'use strict';
/* Reprendre où tu en étais. Quand un téléphone manque de mémoire, il relance la page pendant que tu regardes une autre appli ; une nouvelle version
   la relance aussi, dès que tu la quittes. Sans ceci, tu te retrouvais au milieu du premier écran, à la hauteur d'un autre.
   En partant, la page retient où tu es : l'espace, l'écran détaillé, la carte en haut de ton écran et sa hauteur. Relancée, elle y retourne.
   Elle retient aussi ce que tu avais commencé à écrire, sur cet appareil et pour la journée. neo/eclair.js décide si l'endroit vaut encore :
   un autre jour, on repart du premier écran. */
(function () {
  const NEO = window.NEO,
    B = window.BUDGET,
    $ = (id) => document.getElementById(id),
    CLE = 'neo-ici',
    TEXTE = 'neo-ecrit',
    HAUT = 90; // sous l'en-tête
  let R = B.RETOUR_BQ || !window.ECLAIR ? null : window.ECLAIR.reprise, // où retourner, une seule fois
    X = !B.RETOUR_BQ && window.ECLAIR && window.ECLAIR.suite ? NEO.ls(TEXTE) : null, // ce que tu écrivais
    der = R && R.j ? R : null, // l'endroit d'où l'on vient
    vu = false, // le premier dessin est passé
    touche = false,
    vise = null, // la carte à garder à sa place tant que celles du dessus arrivent
    fin = 0,
    t = 0;

  /* ---------- les cartes de l'écran, et leur nom ---------- */
  const zone = () => (NEO.dossierOuvert() ? $('classique') : null), // null : la page elle-même
    // sur téléphone, le tiroir qui porte la carte compte pour elle ; sur ordinateur, il s'efface et la carte est à nu
    cartes = () =>
      zone()
        ? NEO.dossiers.cartes(NEO.dossierOuvert())
        : [...document.querySelectorAll('#m-' + NEO.espace + ' .n-bloc')].map((s) => (s._t && s._t.offsetHeight ? s._t : s)),
    nom = (x) => (x._o ? x._o.id : x.dataset.do || ''),
    ouvertes = () => (zone() ? cartes().filter((c) => c.classList.contains('pliable') && !c.classList.contains('plie')) : []);

  /* ---------- en partant ---------- */
  // ce que tu écris dans « Noter une dépense », « Donner mon solde » ou « Demande-moi tout », ou la réponse que tu lisais.
  // Le brouillon de notre discussion est déjà gardé par neo/discussion.js
  function ecrit() {
    const f = $('n-feuille'),
      fiche = f.classList.contains('on') && !f.hidden,
      saisie = (ou) => {
        const p = ou && ou.querySelector('.ph-q'),
          I = p && p.closest('.ph')._i;
        return I && {v: I.s.texte, edits: I.s.edits, autre: !!I.o.autre};
      },
      S = fiche && saisie(f),
      d = fiche && !S && NEO.demander.etat();
    if (S && S.v.trim()) return Object.assign(S, {s: 'phrase', titre: f.querySelector('h2').textContent});
    if (d && d.v.trim()) return {s: 'demander', v: d.v, avant: d.avant};
    if (d && d.cadre) return {s: 'demander', v: '', cadre: d.cadre, dit: d.dit};
    const la = saisie($('m-maintenant')) || NEO.phrase.garde; // la première carte n'est pas toujours déjà dessinée
    return la && la.v.trim() ? Object.assign({}, la, {s: 'page'}) : null;
  }
  const garder = (x) => {
    try {
      if (x) localStorage.setItem(TEXTE, JSON.stringify(x));
      else localStorage.removeItem(TEXTE);
    } catch (e) {}
  };
  const poser = (ici, x) => {
    try {
      sessionStorage.setItem(CLE, JSON.stringify(ici));
      localStorage.setItem(CLE, JSON.stringify(ici));
    } catch (e) {}
    garder(x && Object.assign(x, {j: ici.j, at: ici.at}));
  };
  // tu es là, et ton texte est de nouveau dans la page : une copie pourrait être notée deux fois. Relancée sans toi, la page garde les deux
  const rendu = () => {
    if (document.hidden) return;
    try {
      window.ECLAIR.oublier();
    } catch (e) {}
    garder(null);
  };
  function retenir() {
    if (!B.tok() || $('neo').hidden || (NEO.M && NEO.M.D.sim)) return;
    // pas encore revenue à sa place : l'endroit d'où l'on vient vaut mieux que celui où l'on est
    if (!vu || R || vise) return der && poser(Object.assign({}, der, {at: Date.now(), pile: null}), X || (vu && ecrit()));
    const x = ecrit(),
      z = zone(),
      y = z ? z.scrollTop : scrollY,
      c = y > 4 && cartes().find((k) => nom(k) && k.offsetHeight && k.getBoundingClientRect().bottom > HAUT),
      ici = {
        j: NEO.M.today,
        at: Date.now(),
        e: NEO.espace,
        d: NEO.dossierOuvert() || '',
        k: c ? nom(c) : '',
        h: c ? Math.round(c.getBoundingClientRect().top) : 0,
        o: ouvertes().map(nom),
        c: !!(NEO.discussion && NEO.discussion.etat.ouvert)
      };
    poser(ici, x);
  }
  // tant que tu n'es pas là, le navigateur ne retient plus la hauteur lui-même : relancée, la page s'ouvrirait à celle d'un autre écran
  const hauteur = (mode) => {
    try {
      history.scrollRestoration = mode;
    } catch (e) {}
  };
  const partir = () => {
    retenir();
    hauteur('manual');
  };
  // il la reprend quand tu es là et que la page est chargée depuis un moment : plus tôt, il remettrait l'ancienne
  const revenir = () => setTimeout(() => document.hidden || document.readyState !== 'complete' || hauteur('auto'), 1500);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) partir();
    else {
      revenir();
      if (vu) rendu();
    }
  });
  addEventListener('pagehide', partir);
  addEventListener('pageshow', revenir);

  /* ---------- en revenant ---------- */
  const lacher = () => {
    clearTimeout(t);
    vise = null;
    touche = true;
  };
  // les cartes du dessus se dessinent encore : la tienne garde sa hauteur à l'écran, jusqu'à ce que rien ne bouge plus ou que tu touches la page
  function caler() {
    clearTimeout(t);
    if (!vise) return;
    const c = cartes().find((x) => nom(x) === vise.k),
      d = c && c.offsetHeight ? c.getBoundingClientRect().top - vise.h : 0;
    if (Math.abs(d) > 1) {
      const z = zone();
      if (z) z.scrollTop += d;
      else NEO.decaler(d);
    }
    if (document.hidden) return; // la suite quand tu reviens
    if (performance.now() < fin) t = setTimeout(caler, 40);
    else lacher();
  }
  const suivre = () => {
    fin = performance.now() + 1600;
    caler();
  };
  ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach((x) => addEventListener(x, lacher, {passive: true, capture: true}));
  document.addEventListener('visibilitychange', () => !document.hidden && vise && suivre());
  // le bon espace, avant même qu'il soit dessiné : le premier écran ne passe pas devant
  NEO.apres.push((M) => {
    if (vu) return;
    vu = true;
    if (X && X.j !== M.today) X = null;
    // la fiche ne se rouvre que si tu en viens ; sinon, une dépense commencée t'attend dans la première carte
    if (X && !(R && X.at === R.at && X.s !== 'page')) {
      if (X.s !== 'demander' && (/\d/.test(X.v) || /\S\s+\S/.test(X.v))) NEO.phrase.garde = X;
      X = null;
      rendu();
    }
    if (R && R.e !== NEO.espace) NEO.aller(R.e, {sansPile: true});
    else if (scrollY && !touche) scrollTo(0, 0);
    if (R) setTimeout(placer, 0);
  });
  function placer() {
    const r = R,
      x = X,
      P = r.pile || {}, // ce que « retour » connaît déjà
      d = NEO.NOMV[r.d] ? r.d : '',
      deja = !!(d && P.dossier);
    R = X = null;
    try {
      history.replaceState(
        {
          neo: Object.assign(
            {espace: NEO.espace},
            deja ? {dossier: d} : {},
            x && P.feuille ? {feuille: 1} : {},
            r.c && P.disc ? {disc: 1} : {}
          )
        },
        ''
      );
    } catch (e) {}
    if (d) {
      NEO.dossier(d, null, deja);
      $('classique').classList.add('on'); // déjà là, sans glisser
      const la = ouvertes().map(nom);
      (r.o ? NEO.dossiers.cartes(d) : []).forEach((c) => {
        const k = nom(c);
        if (c.classList.contains('pliable') && la.includes(k) !== r.o.includes(k)) NEO.dossiers.ouvrirCarte(c, !la.includes(k));
      });
    }
    if (r.k) {
      vise = {k: r.k, h: r.h};
      suivre();
    }
    if (x && x.s === 'phrase') NEO.phrase.ouvrir(x.v, {titre: x.titre, autre: x.autre, edits: x.edits, empilee: !!P.feuille});
    else if (x) NEO.demander(x.v, x.cadre, {brut: true, avant: x.avant, dit: x.dit, empilee: !!P.feuille});
    rendu();
    if (r.c && NEO.discussion && !NEO.discussion.etat.ouvert) NEO.discussion.ouvrir({empilee: !!P.disc});
  }

  /* ---------- ce que tu es en train d'écrire ---------- */
  // une fiche ouverte ou un texte commencé : la nouvelle version attend la fois d'après. Un prix écrit par la page elle-même ne compte pas
  const ecrits = new Set();
  addEventListener(
    'input',
    (ev) => {
      const x = ev.target;
      if (/^(INPUT|TEXTAREA)$/.test(x.tagName) && !/^(checkbox|radio|range|file)$/.test(x.type)) ecrits.add(x);
    },
    true
  );
  NEO.enCours = () => !$('n-feuille').hidden || [...ecrits].some((x) => x.isConnected && x.offsetParent && x.value.trim());
})();
