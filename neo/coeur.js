'use strict';
/* La coque de la page : cinq espaces, une barre, des fiches qui montent du bas, les dossiers complets.
   Chaque vague ajoute ses écrans avec NEO.module(espace, {id, ordre, rendre(el, M, T)}). Aucun chiffre n'est calculé ici : tout vient du moteur (app.js) et de temps.js. */
(function () {
  const $ = (id) => document.getElementById(id),
    B = () => window.BUDGET;
  const ESPACES = [
    [
      'maintenant',
      'Maintenant',
      '<path d="M2.800 20.500h18.400M5 20.500V11h4.600v9.500M9.600 20.500V4.300h5.800v16.200M15.400 20.500V8.800h4v11.700"/><path d="M12.500 8h.01M12.500 11.800h.01M12.500 15.600h.01M7.300 14.600h.01M17.400 12.600h.01M17.400 16.200h.01" stroke-width="2.200"/>'
    ],
    ['explorer', 'Explorer', '<circle cx="12" cy="12" r="8.6"/><path d="M15.600 8.400l-2.100 5.100-5.100 2.100 2.100-5.100z"/>'],
    ['futur', 'Futur', '<path d="M3 17.500l5.200-5.700 3.600 3.300L20.500 6"/><path d="M14.800 6h5.700v5.700"/>'],
    [
      'gagner',
      'Gagner',
      '<path d="M6.200 9.200L12 3.400l5.800 5.800L12 20.600z"/><path d="M6.200 9.200h11.600M12 20.600L9.300 9.200 12 3.400l2.700 5.800z"/>'
    ],
    [
      'agent',
      'Agent',
      '<path d="M4 6.800a2.800 2.800 0 012.800-2.800h10.400A2.800 2.800 0 0120 6.800v6.400a2.800 2.800 0 01-2.800 2.800H11l-4.600 3.800V16A2.800 2.800 0 014 13.200z"/><path d="M8.400 10h.01M12 10h.01M15.600 10h.01"/>'
    ]
  ];
  const NOMV = {
    accueil: "Aujourd'hui en détail",
    agent: 'Discussion et réglages',
    cap: 'Mes objectifs',
    mois: 'Mon mois',
    ops: 'Toutes les opérations',
    avenir: 'À venir',
    analyse: 'Analyse',
    conseil: 'Conseiller',
    veille: 'Veille complète',
    bilans: 'Bilans écrits'
  };
  const DOSSIERS = {
    maintenant: ['accueil', 'mois'],
    explorer: ['ops', 'analyse', 'bilans'],
    futur: ['avenir', 'cap'],
    gagner: ['veille', 'conseil'],
    agent: ['agent']
  };
  const ls = (k, v) => {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(k));
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      return null;
    }
  };
  const pref = Object.assign({discret: false}, ls('neo-pref') || {});
  if (pref.depart) pref.discret = true; // « toujours flous à l'ouverture » : avant le premier chiffre, jamais après
  // Un ordinateur sans carte graphique (bureau à distance, vieux PC) met jusqu'à une seconde par image de mer. L'image s'allège d'un coup,
  // puis les décors ne bougent plus tout seuls : la page, elle, reste vive. Retenu pour la journée, ou deux semaines si ça recommence un autre jour.
  const LENT = 'neo-lent',
    lentAvant = () => {
      const l = ls(LENT),
        j = l && l.j ? (Date.now() - Date.parse(l.j)) / 864e5 : 99;
      return j >= 0 && j < (l && l.n > 1 ? 14 : 1);
    };
  let lourdes = 0;
  // le poids d'une image lente ; leger : la scène est déjà au plus léger, alléger ne suffit plus
  const lenteur = (duree, leger) => {
    if (duree < 0.1) {
      lourdes = Math.max(0, lourdes - 0.25);
      return 1;
    }
    if (leger) lourdes += duree > 0.4 ? 3 : 1;
    if (lourdes > 7 && !NEO.reduit && pref.anime !== true) {
      const l = ls(LENT) || {},
        j = new Date().toISOString().slice(0, 10);
      ls(LENT, {j, n: (l.n || 0) + (l.j === j ? 0 : 1)});
      NEO.freine = true;
      animer(false);
    }
    return duree > 0.25 ? 8 : 4;
  };
  const animer = (oui) => {
    NEO.reduit = !oui;
    document.documentElement.classList.toggle('n-immobile', !oui); // la feuille de style arrête alors toute animation
  };
  const svg = (p, t) =>
    '<svg viewBox="0 0 24 24" width="' +
    (t || 24) +
    '" height="' +
    (t || 24) +
    '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    p +
    '</svg>';
  const IC = {
    oeil: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
    oeilferme:
      '<path d="M4 4l16 16M9.900 5.700A9.800 9.800 0 0112 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 01-3.100 3.800M6.100 7.700A16.600 16.600 0 002.500 12S6 18.500 12 18.500c1.500 0 2.900-.4 4.100-1"/>',
    retour: '<path d="M15 5l-7 7 7 7"/>',
    croix: '<path d="M6 6l12 12M18 6L6 18"/>',
    suite: '<path d="M9 5l7 7-7 7"/>',
    dossier:
      '<path d="M3.500 7.200A2.200 2.200 0 015.700 5h3.700l2 2.300h6.900a2.200 2.200 0 012.200 2.200v7.300a2.200 2.200 0 01-2.200 2.200H5.700a2.200 2.200 0 01-2.200-2.200z"/>',
    demander:
      '<path d="M12 3.200l1.900 5.100 5.100 1.900-5.100 1.900L12 17.200l-1.900-5.100L5 10.200l5.100-1.900z"/><path d="M18.500 15.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>',
    horloge: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.300 2"/>',
    ancre:
      '<circle cx="12" cy="5.200" r="2.200"/><path d="M12 7.400V20M7.800 10.500h8.400M4.500 13.500c.3 4 3.500 6.500 7.500 6.500s7.200-2.500 7.500-6.500"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    ok: '<path d="M5 12.500l4.600 4.500L19 7.500"/>',
    alerte: '<path d="M12 4l9 15.500H3z"/><path d="M12 10v4M12 16.800h.01"/>'
  };
  const CHARGES = {};
  const NEO = (window.NEO = {
    DOSSIERS,
    M: null,
    T: null,
    ESPACES,
    pref,
    svg,
    IC,
    ls,
    monte: false,
    espace: 'maintenant',
    modules: {},
    apres: [], // à chaque modèle neuf, avant le premier dessin
    calme: [], // après le premier dessin, par petits morceaux
    avances: [], // ce que chaque écran peut préparer avant qu'on l'ouvre (avance.js)
    vigieFaite: [], // dès que tous les veilleurs ont répondu
    // ta banque se tait et une paye a pu arriver : la même phrase et le même bouton, partout où une prévision serait inventée
    sansSolde: (debut) =>
      '<p>' +
      debut +
      ' ' +
      NEO.M.aveugleDit.charAt(0).toUpperCase() +
      NEO.M.aveugleDit.slice(1) +
      '. Ouvre ta banque et donne-moi le solde affiché : tout repart juste.</p><div class="d-boutons"><button type="button" class="d-bt fort" data-act="ph-ouvrir" data-t="solde ">Donner mon solde</button></div>',
    // et tout ce qui était prévu depuis le dernier jour connu, avant comme après la paye qui a pu arriver
    aVerifier: (M) =>
      M.fdm.list
        .concat(M.payPerdue ? [] : M.proj.rows[0].obl.filter((o) => o.retard))
        .sort((x, y) => ((x.prevu || x.date) < (y.prevu || y.date) ? -1 : 1)),
    attente: (titre, note, haut) =>
      '<div class="n-carte n-attend" style="min-height:' +
      haut +
      'px" aria-busy="true"><header><h2>' +
      titre +
      '</h2><p class="n-note">' +
      note +
      '</p></header><i></i><i></i><i></i></div>',
    reduit:
      pref.anime === undefined
        ? !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || lentAvant()
        : !pref.anime,
    freine: pref.anime === undefined && lentAvant(),
    // un téléphone couché : si peu de hauteur que la barre passe sur le côté, le texte à gauche et la scène à droite
    couche: () => innerHeight <= 500 && innerWidth >= 560,
    lenteur,
    animer,
    // un film d'entrée se regarde une fois par jour ; les fois suivantes, l'espace s'ouvre tout de suite sur son chiffre
    filmVu: (nom) => {
      const f = ls('neo-films') || {},
        j = B().todayISO();
      if (f[nom] === j) return true;
      f[nom] = j;
      ls('neo-films', f);
      return false;
    },
    // ---- petits outils d'affichage
    prix: (v, o) =>
      '<span class="n-m' +
      (o && o.signe ? (v < 0 ? ' n-moins' : ' n-plus') : '') +
      '">' +
      (o && o.signe && v > 0 ? '+' : '') +
      (o && o.rond ? B().eur0(v) : B().eur(v)) +
      '</span>',
    // l'heure du geste lui-même : quand le téléphone est occupé, l'événement est lu en retard mais garde sa vraie heure
    heureDe: (e) => (e && e.timeStamp > 0 && e.timeStamp < 1e11 ? e.timeStamp : performance.now()),
    // les espaces qui ne doivent jamais passer à la ligne : avant ; : ! ? » € %, après «, dans 6 000 et devant une unité
    typo: (t) =>
      String(t == null ? '' : t)
        .replace(/ (?=[;:!?»€%])/g, '\u00a0')
        .replace(/« /g, '«\u00a0')
        .replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0')
        .replace(/(\d) (?=(?:km|min|h|Go|Mo)(?![a-zA-Zàéè]))/g, '$1\u00a0'),
    texte: (t) =>
      B()
        .esc(NEO.typo(t))
        .replace(/[−-]?\d[\d\u202f\u00a0 ]*(?:,\d+)?[\u202f\u00a0 ]?€/g, (m) => '<span class="n-m">' + m + '</span>'),
    bloc: (titre, note, corps, o) =>
      '<div class="n-carte' +
      (o && o.c ? ' ' + o.c : '') +
      '"><header><h2>' +
      titre +
      '</h2>' +
      (note ? '<p class="n-note">' + note + '</p>' : '') +
      '</header>' +
      corps +
      '</div>',
    ligne: (g, d, o) => {
      o = o || {};
      const t = o.act ? 'button type="button" data-act="' + o.act + '"' : 'div';
      return (
        '<' +
        t +
        ' class="n-ligne' +
        (o.c ? ' ' + o.c : '') +
        '"' +
        (o.data || '') +
        '>' +
        (o.puce ? '<i class="n-puce" style="--p:' + o.puce + '"></i>' : '') +
        '<span class="n-l">' +
        g +
        (o.sous ? '<small>' + o.sous + '</small>' : '') +
        '</span><span class="n-d">' +
        d +
        (o.dsous ? '<small>' + o.dsous + '</small>' : '') +
        '</span>' +
        (o.act ? '<span class="n-chev">' + svg(IC.suite, 16) + '</span>' : '') +
        '</' +
        t.split(' ')[0] +
        '>'
      );
    },
    // une valeur glisse vers la suivante au lieu de sauter
    compter(el, v, fmt) {
      if (!el) return;
      const de = el._v;
      el._v = v;
      const f = fmt || ((x) => B().eur(x));
      if (de == null || NEO.reduit || Math.abs(de - v) < 0.005 || document.hidden) {
        el.textContent = f(v);
        return;
      }
      const t0 = performance.now(),
        no = (el._n = (el._n || 0) + 1),
        pas = (t) => {
          if (el._n !== no) return;
          const k = Math.min(1, (t - t0) / 520),
            e = 1 - Math.pow(1 - k, 3);
          el.textContent = f(k < 1 ? de + (v - de) * e : v);
          if (k < 1) requestAnimationFrame(pas);
        };
      requestAnimationFrame(pas);
    },
    // un écran lourd ne se charge qu'à son premier usage ; le cache de la page le garde déjà, il s'ouvre donc aussi sans réseau
    besoin(f) {
      return (
        CHARGES[f] ||
        (CHARGES[f] = new Promise((ok, non) => {
          const s = document.createElement('script');
          s.src = f;
          s.onload = () => ok();
          s.onerror = () => {
            delete CHARGES[f];
            s.remove();
            non(new Error('chargement impossible : ' + f));
          };
          document.head.appendChild(s);
        }))
      );
    },
    module(espace, o) {
      (NEO.modules[espace] = NEO.modules[espace] || []).push(o);
      if (NEO.monte) {
        poserModules(espace);
        if (NEO.M) salir(espace);
      }
    }
  });
  let obs = null,
    ouvF = null,
    ouvD = null,
    apresPop = null,
    pileF = [],
    toutF = false; // fiche et dossier ouverts, fiches en dessous, et ce qu'il faut faire une fois revenu en arrière

  /* ---------- montage ---------- */
  function monter() {
    if (NEO.monte) return;
    NEO.monte = true;
    $('n-dock').innerHTML =
      '<nav class="n-onglets" aria-label="Espaces">' +
      ESPACES.map(
        (e) =>
          '<button type="button" data-espace="' +
          e[0] +
          '"><span class="n-ico">' +
          svg(e[2]) +
          '</span><span class="n-nom">' +
          e[1] +
          '</span></button>'
      ).join('') +
      '</nav><button type="button" class="n-demander" id="n-demander" aria-label="Demander quelque chose à ton agent">' +
      svg(IC.demander, 26) +
      '<span class="n-nom">Demander</span></button>';
    $('n-dock').addEventListener('click', (e) => {
      const b = e.target.closest('[data-espace]');
      if (b) aller(b.dataset.espace);
    });
    $('n-demander').onclick = () => (NEO.demander ? NEO.demander() : dossier('agent'));
    $('n-oeil').onclick = () => {
      pref.discret = !pref.discret;
      ls('neo-pref', pref);
      discretion();
      if (window.HORIZON) window.HORIZON.rafraichir();
    };
    $('n-frais').onclick = () => NEO.fraicheur && NEO.fraicheur();
    ESPACES.forEach((e) => {
      if (e[0] !== 'maintenant')
        $('e-' + e[0]).innerHTML = '<div class="n-entree" id="i-' + e[0] + '"></div><div class="n-fond" id="m-' + e[0] + '"></div>';
    });
    // une carte qui arrive à l'écran se dessine aussitôt, et avec elle celles du dessus : leur hauteur pousse ce qu'on regarde, une fois suffit.
    // Celles du dessous, une seule par image pendant que la page glisse.
    // Celle qu'une carte du dessus repousse plus bas garde son tour ; celle qui est déjà passée au-dessus le perd
    const approche = new Map(); // carte → 0 à l'écran, 1 plus haut, 2 plus bas
    let enA = 0;
    const dessinerA = () => {
      enA = 0;
      let fait = false;
      for (const [s, ou] of Array.from(approche).sort((a, b) => a[1] - b[1])) {
        if (ou === 2 && fait && NEO.enDefil()) break;
        approche.delete(s);
        if (!s._sale || (!s._vu && s._passee)) continue;
        rendreModule(s);
        fait = true;
      }
      if (approche.size) enA = NEO.raf(dessinerA);
    };
    obs =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (L) => {
              L.forEach((x) => {
                const s = x.target,
                  r = x.boundingClientRect;
                s._vu = x.isIntersecting;
                s._passee = r.top < 0;
                if (s._vu && s._sale) approche.set(s, r.top >= innerHeight ? 2 : r.bottom <= 0 ? 1 : 0);
              });
              if (enA) NEO.caf(enA);
              dessinerA();
            },
            {rootMargin: '500px 0px'}
          )
        : null;
    ESPACES.forEach((e) => {
      NEO.module(e[0], {
        id: 'dossiers-' + e[0],
        ordre: 900,
        large: e[0] !== 'explorer' && e[0] !== 'gagner', // sur ordinateur : une seule ligne en bas de l'écran
        rendre: (el) => listeDossiers(el, e[0])
      });
      poserModules(e[0]);
    });
    document.addEventListener('click', clics);
    discretion();
    marquer('maintenant');
    addEventListener('popstate', (ev) => {
      const s = (ev.state && ev.state.neo) || {espace: 'maintenant'};
      if (ouvF && !s.feuille) {
        if (pileF.length && !toutF) {
          ouvF.pousse = empiler({dossier: ouvD || undefined, feuille: 1});
          revenirF();
          return;
        }
        cacherFeuille();
      }
      if (ouvD && !s.dossier) cacherDossier();
      if (s.dossier && s.dossier !== ouvD) dossier(s.dossier, null, true);
      if (s.espace !== NEO.espace) aller(s.espace, {sansPile: true});
      const f = apresPop;
      apresPop = null;
      if (f) f();
    });
    addEventListener('keydown', touches);
    addEventListener('pagehide', () => aGarder && garderPlaces());
    document.addEventListener('visibilitychange', () => document.hidden && aGarder && garderPlaces());
    let der = -1;
    const surDefil = () => {
      const y = scrollY;
      if (y === der) return;
      der = y;
      // deux classes sur l'en-tête, posées au passage d'un seuil : rien d'autre n'est recalculé pendant que la page glisse
      const bas = y > 30,
        loin = y > innerHeight * 0.34;
      if (bas !== surDefil.bas) $('n-tete').classList.toggle('n-bas', (surDefil.bas = bas));
      if (loin !== surDefil.loin) $('neo').classList.toggle('n-plonge', (surDefil.loin = loin));
    };
    addEventListener(
      'scroll',
      () => {
        if (retenu)
          retenu = false; // c'est la page qui se remet en place, pas ton doigt
        else tDefil = performance.now();
        surDefil();
      },
      {passive: true}
    );
    NEO.surDefil = () => {
      der = -1;
      surDefil();
    };
    try {
      history.replaceState({neo: {espace: NEO.espace}}, '');
    } catch (e) {}
  }
  /* La place que chaque carte prenait la dernière fois, sur cet écran : elle est réservée avant que la carte soit prête.
     Sans elle, une carte prête en retard pousse d'un coup celles du dessous, sous le doigt. Une carte qu'on a touchée (dépliée, filtrée) ne compte plus. */
  const PLACES = 'neo-places';
  let places = null,
    aGarder = 0;
  const place = (id) => {
    if (!places || places.w !== innerWidth) {
      const t = ls(PLACES);
      places = t && t.w === innerWidth && t.h ? t : {w: innerWidth, h: {}};
    }
    return places.h[id] || 0;
  };
  const garderPlaces = () => {
    clearTimeout(aGarder);
    aGarder = 0;
    if (places && B().tok()) ls(PLACES, places); // un appareil oublié n'a plus rien à retenir
  };
  const mesure =
    'ResizeObserver' in window
      ? new ResizeObserver((L) =>
          L.forEach((x) => {
            const s = x.target,
              h = Math.round(x.contentRect.height);
            if (!h || s._sale || s._attend || s._touchee || !s._o || Math.abs(place(s._o.id) - h) < 2) return;
            places.h[s._o.id] = h;
            clearTimeout(aGarder);
            aGarder = setTimeout(() => NEO.auCalme(garderPlaces), 1500);
          })
        )
      : null;
  function poserModules(espace) {
    const p = $('m-' + espace);
    if (!p) return;
    const L = (NEO.modules[espace] || []).slice().sort((a, b) => a.ordre - b.ordre);
    L.forEach((o, k) => {
      let s = $('b-' + o.id);
      if (!s) {
        s = document.createElement('section');
        s.id = 'b-' + o.id;
        s.className = 'n-bloc' + (o.large ? ' n-large' : '');
        s._o = o;
        s._sale = true;
        const h = place(o.id) || o.haut;
        if (h) s.style.minHeight = h + 'px';
        if (obs) obs.observe(s);
        else s._vu = true;
        if (mesure) mesure.observe(s);
      }
      const q = NEO.tiroirs ? NEO.tiroirs.poser(s, o) : s; // la carte, ou le tiroir qui la porte
      if (p.children[k] !== q) p.insertBefore(q, p.children[k] || null);
    });
  }
  function rendreModule(s) {
    if (!NEO.M || (s.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) return;
    s._sale = false;
    const t0 = performance.now();
    try {
      const r = s._o.rendre(s, NEO.M, NEO.T);
      if (typeof r === 'string') s.innerHTML = r;
      s.classList.toggle('rien', !s.firstChild);
      if (s._t) s._t.classList.toggle('mb-vide', !s.firstChild);
      s.style.minHeight = '';
      const att = s.firstElementChild && s.firstElementChild.classList.contains('n-attend');
      if (att && place(s._o.id)) s.firstElementChild.style.minHeight = place(s._o.id) + 'px';
      s._attend = att;
      if (s._o.apres) s._o.apres(s, NEO.M, NEO.T);
      if (s._o.cadran && !s._o.cadran.seul && NEO.epingles) NEO.epingles.coin(s, s._o);
      if (NEO.mots) NEO.mots.poser(s);
    } catch (e) {
      console.error('module ' + s._o.id, e);
      s.innerHTML =
        '<div class="n-carte"><p class="n-note">Cette partie n\'a pas pu s\'afficher. Le reste de la page marche ; le détail est dans les dossiers.</p></div>';
    }
    NEO.travail(s._o.id, t0);
  }
  const range = (s) => !!s._t && s._t.classList.contains('mb-plie'); // dans un tiroir fermé : dessinée quand il s'ouvrira
  /* Ce que tu regardes reste à sa place quand une partie déjà passée change de hauteur : les vieux iPhone ne le font pas d'eux-mêmes.
     Jamais pendant que la page glisse : toucher au défilement à ce moment-là l'arrêterait net. */
  let retenu = false,
    enTenue = false;
  function tenir(f) {
    const p = !enTenue && scrollY > 60 && !ouvF && !ouvD && !NEO.occupe() && $('m-' + NEO.espace),
      s = p && [].find.call(p.children, (x) => x.getBoundingClientRect().bottom > 90);
    if (!s) return f();
    const y = s.getBoundingClientRect().top;
    enTenue = true;
    try {
      return f();
    } finally {
      enTenue = false;
      const r = s.getBoundingClientRect(),
        d = r.height ? r.top - y : 0;
      if (Math.abs(d) > 1) decaler(d);
    }
  }
  // la page se remet elle-même en place : ce n'est pas ton doigt qui la fait glisser
  const decaler = (d) => {
    retenu = true;
    scrollBy(0, d);
  };
  const salir = (espace, id) => tenir(() => refaire(espace, id));
  function refaire(espace, id) {
    document.querySelectorAll((espace ? '#m-' + espace + ' ' : '#neo ') + '.n-bloc').forEach((s) => {
      if (id && s.id !== 'b-' + id) return;
      s._sale = true;
      // un bloc vide est caché : l'observateur ne le voit jamais revenir, il faut donc lui redonner sa chance ici
      if ((s._vu || !obs || s.classList.contains('rien')) && !range(s) && !s.closest('[hidden]')) rendreModule(s);
    });
  }
  function discretion() {
    document.documentElement.classList.toggle('n-discret', pref.discret);
    $('n-oeil').innerHTML = svg(pref.discret ? IC.oeilferme : IC.oeil, 22);
    $('n-oeil').setAttribute('aria-label', pref.discret ? 'Montrer les montants' : 'Cacher les montants');
    $('n-oeil').setAttribute('aria-pressed', String(pref.discret));
    $('n-oeil').dataset.nom = pref.discret ? 'Montrer' : 'Cacher';
  }

  /* ---------- navigation ---------- */
  // défiler en douceur jusqu'à une hauteur, ou jusqu'à un repère qui bouge encore (fonction). Le doigt ou la molette reprend la main tout de suite
  let defile = 0;
  // Amène un bouton au milieu de sa rangée quand elle défile de côté : le choix en cours n'est jamais à moitié caché.
  function centrer(b) {
    const c = b.parentNode,
      x = c.scrollLeft + b.getBoundingClientRect().left - c.getBoundingClientRect().left - (c.clientWidth - b.offsetWidth) / 2;
    try {
      c.scrollTo({left: x, behavior: NEO.reduit ? 'auto' : 'smooth'});
    } catch (z) {
      c.scrollLeft = x;
    }
  }
  function glisser(y) {
    cancelAnimationFrame(defile);
    const y0 = scrollY,
      but = () => Math.max(0, typeof y === 'function' ? y() : y);
    if (NEO.reduit || document.hidden || Math.abs(but() - y0) < 2) {
      scrollTo(0, but());
      return;
    }
    const t0 = performance.now(),
      duree = Math.min(680, 280 + Math.abs(but() - y0) * 0.11),
      pas = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / duree));
        scrollTo(0, y0 + (but() - y0) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) defile = requestAnimationFrame(pas);
      };
    defile = requestAnimationFrame(pas);
  }
  ['touchstart', 'wheel', 'mousedown'].forEach((t) => addEventListener(t, () => cancelAnimationFrame(defile), {passive: true}));
  function marquer(espace) {
    document.querySelectorAll('#n-dock [data-espace]').forEach((b) => {
      const on = b.dataset.espace === espace;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }
  function aller(espace, o) {
    o = o || {};
    if (!$('e-' + espace)) espace = 'maintenant';
    const change = NEO.espace !== espace;
    NEO.espace = espace;
    ESPACES.forEach((e) => {
      $('e-' + e[0]).hidden = e[0] !== espace;
    });
    marquer(espace);
    $('neo').dataset.espace = espace;
    // chaque espace garde sa matière du haut en bas : la nuit de la rue des gains, celle du globe ; ailleurs, la ville
    document.documentElement.classList.toggle('n-cuir', espace === 'gagner');
    document.documentElement.classList.toggle('n-noir', espace === 'agent');
    const barre = document.querySelector('meta[name=theme-color]');
    if (barre) barre.content = '#0b0a1c';
    if (!change && !o.sansPile) {
      NEO.glisser(0);
      return;
    }
    scrollTo(0, 0);
    if (window.HORIZON) window.HORIZON.camera(espace);
    entete(espace);
    document.querySelectorAll('#m-' + espace + ' .n-bloc').forEach((s) => {
      if (s._sale && (s._vu || !obs || s.classList.contains('rien')) && !range(s)) rendreModule(s);
    });
    if (NEO.tiroirs) NEO.tiroirs.remplir(espace);
    if (change && !o.sansPile)
      try {
        history.pushState({neo: {espace}}, '');
      } catch (e) {}
    if (NEO.surDefil) NEO.surDefil();
  }
  NEO.ENTREES = {};
  function entete(espace) {
    const el = $('i-' + espace),
      f = NEO.ENTREES[espace];
    if (!el || !NEO.M) return;
    if (f && f.tient) {
      f(NEO.M, NEO.T, el);
      return;
    }
    const d = f ? f(NEO.M, NEO.T) : {titre: ESPACES.find((e) => e[0] === espace)[1], phrase: ''};
    el.innerHTML = '<h1>' + d.titre + '</h1>' + (d.phrase ? '<p>' + d.phrase + '</p>' : '') + (d.plus || '');
    if (d.apres) d.apres(el);
  }
  function listeDossiers(el, espace) {
    return (
      '<div class="n-carte n-dossiers"><h2>Tout le détail</h2><p class="n-note">Les tableaux complets derrière cet écran, avec chaque calcul.</p>' +
      DOSSIERS[espace]
        .map(
          (v) =>
            '<button type="button" class="n-dos" data-act="dossier" data-v="' +
            v +
            '">' +
            svg(IC.dossier) +
            '<span>' +
            NOMV[v] +
            (NEO.dossiers ? '<small>' + NEO.dossiers.QUOI[v] + '</small>' : '') +
            '</span>' +
            svg(IC.suite, 18) +
            '</button>'
        )
        .join('') +
      (espace === 'agent' ? '<a class="n-lien" href="classique.html">Ouvrir l\'ancienne page</a>' : '') +
      '</div>'
    );
  }

  /* ---------- pendant que ton doigt fait défiler la page, les scènes gardent leur dernière image : le téléphone ne fait que glisser ---------- */
  let tDefil = -1e9;
  NEO.enDefil = () => performance.now() - tDefil < 160;

  /* ---------- rien de lourd ne commence sous un doigt, ni pendant que la page glisse encore : un calcul de plus, et elle resterait collée ---------- */
  let tGeste = -1e9,
    doigts = 0;
  ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'wheel'].forEach((t) =>
    addEventListener(
      t,
      (ev) => {
        tGeste = performance.now();
        if (ev.touches) doigts = ev.touches.length;
      },
      {passive: true, capture: true}
    )
  );
  // un travail un peu long laisse son nom et ses heures : la mesure de fluidité (neo/fluide.js) dit ainsi ce qui a bloqué la page
  NEO.travaux = [];
  NEO.travail = (nom, debut) => {
    const fin = performance.now();
    if (fin - debut < 8) return;
    NEO.travaux.push([nom, debut, fin]);
    if (NEO.travaux.length > 40) NEO.travaux.shift();
  };
  NEO.occupe = () => {
    const t = performance.now();
    return t - Math.max(tDefil, tGeste) < 320 || (doigts > 0 && t - tGeste < 3000); // un doigt posé sans bouger compte aussi, trois secondes au plus
  };
  // lance f tout de suite, ou dès que la main est libre ; `max` : au plus tard, en millisecondes. Rend de quoi l'annuler
  NEO.auCalme = (f, max) => {
    const fin = max ? performance.now() + max : Infinity;
    let t = 0;
    const essai = () => {
      if (NEO.occupe() && performance.now() < fin) t = setTimeout(essai, 90);
      else f();
    };
    essai();
    return () => clearTimeout(t);
  };
  // un long travail coupé en étapes (un générateur) : chacune attend que la main soit libre, et la page garde une image entre deux.
  // `encore` : faux dès que ce travail ne sert plus ; `yield 50` : attendre 50 ms avant la suite
  NEO.parEtapes = (g, encore, nom) => {
    const pas = () =>
      NEO.auCalme(() => {
        if (encore && !encore()) return;
        const t0 = performance.now();
        let r = null;
        try {
          r = g.next();
        } catch (x) {
          console.warn(x.message || x);
          return;
        }
        NEO.travail(nom || 'étape', t0);
        if (!r.done) NEO.raf(() => setTimeout(pas, r.value || 0));
      });
    pas();
  };

  /* ---------- deux doigts sur une scène ---------- */
  // Un écouteur qui peut refuser le geste oblige le téléphone à attendre la page avant chaque défilement parti de la scène.
  // Ici personne n'attend : le premier doigt fait défiler tout seul, et la scène se réserve le deuxième en changeant son `touch-action`.
  NEO.pincer = (z, debut, bouge, fin) => {
    const o = {passive: true};
    let deux = false;
    z.addEventListener(
      'touchstart',
      (ev) => {
        const n = ev.touches.length;
        if (n === 1) z.style.touchAction = 'none';
        else if (n === 2) {
          deux = true;
          debut(ev);
        }
      },
      o
    );
    z.addEventListener('touchmove', (ev) => deux && ev.touches.length === 2 && bouge(ev), o);
    ['touchend', 'touchcancel'].forEach((t) =>
      z.addEventListener(
        t,
        (ev) => {
          if (!ev.touches.length) z.style.touchAction = '';
          if (deux && ev.touches.length < 2) {
            deux = false;
            setTimeout(fin, 60); // le doigt qui reste ne compte pas comme un toucher
          }
        },
        o
      )
    );
  };

  /* ---------- un écran plein cadre fige tous les dessins qui tournent derrière lui ---------- */
  const rafVrai = window.requestAnimationFrame.bind(window),
    cafVrai = window.cancelAnimationFrame.bind(window),
    attend = new Map(),
    repris = new Map();
  let fige = false,
    tour = 0;
  window.requestAnimationFrame = (f) => {
    if (!fige) return rafVrai(f);
    tour -= 1;
    attend.set(tour, f);
    return tour;
  };
  window.cancelAnimationFrame = (n) => {
    if (!(n < 0)) {
      cafVrai(n);
      return;
    }
    attend.delete(n);
    if (repris.has(n)) {
      cafVrai(repris.get(n));
      repris.delete(n);
    }
  };
  function figer(v) {
    if (fige === v) return;
    fige = v;
    repris.clear();
    if (v) return;
    const L = [...attend];
    attend.clear();
    L.forEach(([n, f]) =>
      repris.set(
        n,
        rafVrai((t) => {
          repris.delete(n);
          f(t);
        })
      )
    );
  }

  NEO.figer = figer;

  /* ---------- fiches et dossiers ---------- */
  const empiler = (o) => {
    try {
      history.pushState({neo: Object.assign({espace: NEO.espace}, o)}, '');
      return true;
    } catch (e) {
      return false;
    }
  };
  function feuille(o, retour) {
    // {titre, html, apres(el, retour), large, classe, entete, fermee(), id} ; un détail ouvert depuis une fiche garde celle-ci en dessous
    const f = $('n-feuille'),
      deja = ouvF;
    if (!deja) pileF = [];
    else if (!retour && !(o.id && o.id === deja.o.id)) {
      const k = f.querySelector('.n-corps');
      pileF.push({o: deja.o, y: k ? k.scrollTop : 0, x: k ? k.scrollLeft : 0});
      if (pileF.length > 20) pileF.shift();
    }
    ouvF = {
      o,
      t: performance.now(),
      av: deja ? deja.av : document.activeElement,
      pousse: deja ? deja.pousse : o.empilee || empiler({dossier: ouvD || undefined, feuille: 1}) // empilee : la page vient d'être relancée, « retour » la connaît déjà
    };
    f.hidden = false;
    figer(!!o.plein);
    f.className =
      'n-feuille' + (o.large ? ' n-gde' : '') + (o.plein ? ' n-plein' : '') + (o.classe ? ' ' + o.classe : '') + (deja ? ' on' : '');
    f.innerHTML =
      '<div class="n-voile" data-act="fermer"></div><div class="n-pan" role="dialog" aria-modal="true" aria-label="' +
      B().esc(String(o.titre || 'Détail').replace(/<[^>]+>/g, '')) +
      '"><div class="n-poignee" aria-hidden="true"></div><header>' +
      (pileF.length
        ? '<button type="button" class="n-rond n-avant" data-act="reculer" aria-label="Revenir à la fiche d\'avant">' +
          svg(IC.retour, 20) +
          '</button>'
        : '') +
      (o.entete || '<h2>' + (o.titre || '') + '</h2>') +
      (o.epingle && NEO.epingles ? NEO.epingles.rond(o.epingle) : '') +
      '<button type="button" class="n-rond" data-act="fermer" aria-label="Fermer">' +
      svg(IC.croix, 20) +
      '</button></header><div class="n-corps">' +
      (o.html || '') +
      '</div></div>';
    const pan = f.querySelector('.n-pan'),
      c = f.querySelector('.n-corps');
    document.documentElement.classList.add('n-fige');
    rafVrai(() => f.classList.add('on'));
    if (o.apres) o.apres(c, !!retour);
    if (NEO.mots) NEO.mots.poser(c);
    if (retour) {
      c.scrollTop = retour.y;
      c.scrollLeft = retour.x;
    }
    tirer(pan);
    if (!o.plein) tirerCorps(pan, c);
    pan.tabIndex = -1;
    if (!pan.contains(document.activeElement)) pan.focus({preventScroll: true});
    return c;
  }
  function tirer(pan) {
    // glisser la fiche vers le bas pour la fermer
    let y0 = null,
      d = 0;
    const z = pan.querySelector('header'),
      p = pan.querySelector('.n-poignee');
    [z, p].forEach((e) => {
      e.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('button,input,form')) return;
        y0 = ev.clientY;
        d = 0;
        pan.style.transition = 'none';
        try {
          e.setPointerCapture(ev.pointerId);
        } catch (x) {}
      });
      e.addEventListener('pointermove', (ev) => {
        if (y0 == null) return;
        d = Math.max(0, ev.clientY - y0);
        pan.style.transform = 'translateY(' + d + 'px)';
      });
      ['pointerup', 'pointercancel'].forEach((t) =>
        e.addEventListener(t, () => {
          if (y0 == null) return;
          y0 = null;
          pan.style.transition = '';
          pan.style.transform = '';
          if (d > 90) fermer();
        })
      );
    });
  }
  function tirerCorps(pan, c) {
    // en haut de la fiche, tirer n'importe où vers le bas la ferme aussi ; un dessin qu'on glisse ou une liste à moitié lue gardent leur geste
    let y0 = null,
      x0 = 0,
      t0 = 0,
      d = 0,
      pris = false;
    const libre = (e) => {
      for (; e && e !== c; e = e.parentElement)
        if (/^(CANVAS|INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.scrollTop > 0 || getComputedStyle(e).touchAction === 'none')
          return false;
      return true;
    };
    c.addEventListener(
      'touchstart',
      (ev) => {
        pris = false;
        y0 = ev.touches.length > 1 || c.scrollTop > 0 || innerWidth >= 900 || !libre(ev.target) ? null : ev.touches[0].clientY;
        x0 = ev.touches[0].clientX;
        t0 = ev.timeStamp;
        d = 0;
      },
      {passive: true}
    );
    c.addEventListener(
      'touchmove',
      (ev) => {
        if (y0 == null) return;
        const dy = ev.touches[0].clientY - y0;
        if (!pris) {
          if (dy <= 0 || Math.abs(ev.touches[0].clientX - x0) >= dy || !ev.cancelable) {
            y0 = null;
            return;
          }
          pris = true;
          pan.style.transition = 'none';
        }
        ev.preventDefault();
        d = Math.max(0, dy);
        pan.style.transform = 'translateY(' + d + 'px)';
      },
      {passive: false}
    );
    ['touchend', 'touchcancel'].forEach((t) =>
      c.addEventListener(t, (ev) => {
        if (!pris) return;
        pris = false;
        y0 = null;
        pan.style.transition = '';
        pan.style.transform = '';
        if (t === 'touchend' && (d > 110 || (d > 40 && d / Math.max(1, ev.timeStamp - t0) > 0.6))) fermer();
      })
    );
  }
  function revenirF() {
    const p = pileF.pop();
    if (p) feuille(p.o, p);
  }
  function cacherFeuille() {
    const f = $('n-feuille'),
      x = ouvF,
      dessous = pileF;
    ouvF = null;
    pileF = [];
    toutF = false;
    figer(false);
    f.classList.remove('on');
    setTimeout(
      () => {
        if (!ouvF) {
          f.hidden = true;
          f.innerHTML = '';
        }
      },
      NEO.reduit ? 0 : 260
    );
    if (!ouvD) document.documentElement.classList.remove('n-fige');
    dessous.forEach((p) => {
      if (p.o.fermee) p.o.fermee();
    });
    if (x.o.fermee) x.o.fermee();
    if (x.av && x.av.focus)
      try {
        x.av.focus({preventScroll: true});
      } catch (e) {}
  }
  // revenir en arrière ferme : le bouton « retour » du téléphone et la croix font la même chose
  function reculer(pousse, cacher, puis) {
    if (pousse) {
      apresPop = puis || null;
      history.back();
    } else {
      cacher();
      if (puis) puis();
    }
  }
  function fermer(puis) {
    if (puis && NEO.discussion) NEO.discussion.etat.retour = ''; // tu vas ailleurs : la discussion ne se rouvre pas toute seule
    if (ouvF) {
      toutF = true;
      reculer(ouvF.pousse, cacherFeuille, puis);
    } else if (puis) puis();
  }
  let dPousse = false;
  const DESSINE = {}; // écran détaillé → le modèle avec lequel il a été dessiné ; un écran jamais ouvert ne coûte rien
  function preparerVue(v) {
    if (!NEO.M || !NEO.classique || DESSINE[v] === NEO.M) return;
    DESSINE[v] = NEO.M;
    NEO.classique(v);
  }
  // les deux écrans détaillés les plus longs à calculer, dessinés d'avance, une partie à la fois
  NEO.avances.push([
    'le détail',
    function* (M) {
      for (const v of ['cap', 'avenir']) {
        for (const f of B().partsClassique(M, v)) {
          if (NEO.M !== M) return;
          if (DESSINE[v] === M) break; // tu viens de l'ouvrir : il est déjà complet
          f();
          yield;
        }
        DESSINE[v] = M;
      }
    },
    7
  ]);
  // un écran détaillé couvre tout : ce qui est derrière ne prend plus ni le clavier ni la voix
  const derriere = (on) =>
    ['n-tete', 'n-main', 'n-dock'].forEach((id) => {
      if ($(id)) $(id).inert = on;
    });
  function dossier(v, ancre, sansPile) {
    if (ouvF) {
      fermer(() => dossier(v, ancre, sansPile));
      return;
    }
    if (!NOMV[v]) v = 'accueil';
    const c = $('classique'),
      deja = ouvD;
    ouvD = v;
    c.hidden = false;
    document.documentElement.classList.add('n-fige');
    derriere(true);
    preparerVue(v);
    B().route(v);
    c.dataset.v = v;
    c.scrollTop = 0;
    requestAnimationFrame(() => c.classList.add('on'));
    if (NEO.dossiers) NEO.dossiers.ouvrir(v, ancre);
    if (!deja) dPousse = sansPile ? true : empiler({dossier: v});
  }
  // un bouton d'un écran détaillé en demande un autre
  function vueDemandee(v) {
    if (!ouvD || ouvD === v) return false;
    dossier(v);
    return true;
  }
  function cacherDossier() {
    const c = $('classique');
    ouvD = null;
    derriere(false);
    c.classList.remove('on');
    setTimeout(
      () => {
        if (!ouvD) c.hidden = true;
      },
      NEO.reduit ? 0 : 240
    );
    document.documentElement.classList.remove('n-fige');
  }
  function fermerDossier(puis) {
    if (ouvD) reculer(dPousse, cacherDossier, puis);
    else if (puis) puis();
  }
  const ACTES = {
    fermer: (b, ev) => {
      if (ev && ouvF && b.classList.contains('n-voile') && ev.timeStamp < ouvF.t + 350) return;
      fermer();
    }, // le doigt qui vient d'ouvrir la fiche ne la referme pas
    reculer: () => revenirF(),
    dossier: (b) => dossier(b.dataset.v, b.dataset.ancre),
    espace: (b) => {
      const v = b.dataset.v;
      fermer(() => aller(v));
    },
    jour: (b) => {
      const i = NEO.T.idx(b.dataset.j);
      fermer(() => {
        if (NEO.espace !== 'maintenant') aller('maintenant');
        NEO.glisser(0);
        window.HORIZON.aller(i);
      });
    }
  };
  function clics(e) {
    const b = e.target.closest && e.target.closest('[data-act]'),
      s = e.target.closest && e.target.closest('.n-bloc');
    if (s) s._touchee = true;
    if (b && ACTES[b.dataset.act]) {
      e.preventDefault();
      ACTES[b.dataset.act](b, e);
    }
  }
  function touches(e) {
    if (e.key === 'Escape') {
      if (ouvF && pileF.length) revenirF();
      else if (ouvF) fermer();
      else if (ouvD) fermerDossier();
      return;
    }
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || ouvF || ouvD) return;
    if (window.HORIZON && NEO.espace === 'maintenant') window.HORIZON.touche(e);
  }

  /* ---------- données ---------- */
  const rendre = (M, info) => tenir(() => montrer(M, info));
  function montrer(M, info) {
    monter();
    NEO.M = M;
    NEO.info = info || {};
    $('neo').hidden = false;
    NEO.T = window.TEMPS.construire(M);
    if (window.HORIZON) window.HORIZON.donnees(NEO.T);
    NEO.apres.forEach((f) => {
      try {
        f(M, NEO.T);
      } catch (e) {
        console.error(e);
      }
    });
    entete(NEO.espace);
    salir();
    etatFrais();
    if (ouvD) {
      preparerVue(ouvD);
      B().route();
      if (NEO.dossiers) NEO.dossiers.refaire();
    }
    if (window.ECLAIR) window.ECLAIR.fini();
    ensuite(M);
  }
  // un réglage changé sur un autre appareil vient d'arriver : ce qui en dépend se redessine
  if (window.BUDGET_PLUS_API)
    window.BUDGET_PLUS_API.REG.surArrivee.push(() => {
      if (!NEO.M) return;
      if (NEO.vigieOublier) NEO.vigieOublier();
      salir();
    });
  // ce qui n'est pas indispensable au premier regard se calcule après, un morceau à la fois, jamais pendant un geste
  let suiteEn = null;
  function ensuite(M) {
    const L = NEO.calme.slice(),
      att = (f) => setTimeout(f, document.hidden ? 0 : 9); // une respiration entre deux morceaux : l'animation d'arrivée reste fluide
    suiteEn = M;
    const pas = () => {
      if (suiteEn !== M || !L.length) return;
      const f = L.shift(),
        t0 = performance.now();
      try {
        const r = f(M, NEO.T);
        if (typeof r === 'function') L.unshift(r); // un travail long rend sa suite
      } catch (e) {
        console.error(e);
      }
      NEO.travail('calculs du départ', t0);
      att(pas);
    };
    rafVrai(() => setTimeout(pas, 30));
  }
  function etatFrais() {
    const M = NEO.M,
      g = M.D.generated_at ? Date.parse(M.D.generated_at) : 0,
      min = Math.max(0, Math.round((Date.now() - g) / 6e4)),
      h = min / 60,
      i = NEO.info;
    const muet = M.vieux && !i.enVerif && !i.horsLigne && !i.arret, // ta banque se tait depuis trois jours : c'est la date des chiffres qui compte
      niv = i.horsLigne || i.arret || h > 26 || muet ? 'bad' : i.enVerif ? 'wait' : h > 12 ? 'warn' : 'ok';
    $('n-frais').className = 'n-frais ' + niv;
    $('n-frais').innerHTML =
      '<i></i><span>' +
      (i.enVerif
        ? 'Je vérifie…'
        : i.arret
          ? 'Calcul arrêté'
          : i.horsLigne
            ? /^GitHub/.test(i.pourquoi)
              ? 'GitHub en panne'
              : 'Hors ligne'
            : muet
              ? '<span class="n-relu">Chiffres </span>du ' + B().fjs(M.vuLe)
              : '<span class="n-relu">Relu il y a </span>' +
                (min < 60 ? min + ' min' : h < 24 ? Math.round(h) + ' h' : Math.round(h / 24) + ' j')) +
      '</span>';
    $('n-frais').setAttribute('aria-label', 'Fraîcheur des données : ' + $('n-frais').textContent);
  }
  setInterval(() => {
    if (NEO.M && !document.hidden) etatFrais();
  }, 60000);
  Object.assign(NEO, {
    monter,
    rendre,
    aller,
    glisser,
    centrer,
    feuille,
    fermer,
    dossier,
    fermerDossier,
    vueDemandee,
    dossierOuvert: () => ouvD,
    ACTES,
    etatFrais,
    salir,
    dessiner: rendreModule,
    tenir,
    decaler,
    entete,
    NOMV,
    raf: rafVrai,
    caf: cafVrai,
    fige: () => fige
  });
})();
