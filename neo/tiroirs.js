'use strict';
/* Les tiroirs. Sur téléphone, chaque longue carte est rangée sous son nom, une phrase et son chiffre clé : un espace se lit d'un coup d'œil, tout reste à un doigt.
   Ouvert, un tiroir est la carte entière ; il se rappelle s'il était ouvert ou fermé. Une carte fermée ne se dessine pas : la page démarre plus vite.
   Sur ordinateur tout est déplié. Aucun chiffre n'est calculé ici : chaque nom lit celui de sa carte.
   Une carte s'inscrit avec cadran: {nom, signe (dessin), lire(M, T) → [chiffre, phrase], ou null quand il n'y a rien à montrer} ; celles qui n'en ont pas sont décrites ici. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    $ = (id) => document.getElementById(id),
    P = (v, o) => NEO.prix(v, o),
    P0 = (v) => P(v, {rond: 1}),
    n = (k, s, p) => B().plural(k, s, p);
  const ETROIT = window.matchMedia ? window.matchMedia('(max-width: 899px)') : {matches: false},
    ETAT = NEO.ls('neo-tiroirs') || {};
  const actif = () => ETROIT.matches && !NEO.pref.deplie && !window.SANSTIROIR;
  const pret = () => NEO.vigiePrete && NEO.vigiePrete(); // la prévision et les veilleurs ont fini
  const PT = () => window.PISTES;
  const SANS_SOLDE = () => ['', 'Il me faut ton solde : ta banque se tait'];

  /* ---------- le nom et le chiffre clé des cartes d'argent ---------- */
  const CARTES = {
    meteo: {
      nom: 'La météo de ton argent',
      signe: '<path d="M7 18.500h10a4 4 0 00.6-7.950A5.700 5.700 0 006.800 9.400 4.600 4.600 0 007 18.500z"/>',
      ouvert: 1,
      seul: 1,
      lire: (M) =>
        M.aveugle
          ? SANS_SOLDE()
          : pret() && B().suites(M)
            ? [
                '',
                B()
                  .risqueDit(M, B().suites(M).risqueDes(0, 0))
                  .replace(/^./, (x) => x.toUpperCase())
              ]
            : null
    },
    achat: {
      nom: "Je peux me l'acheter ?",
      signe: '<path d="M5.500 8.500h13l-1 11h-11z"/><path d="M9 8.500V7a3 3 0 016 0v1.500"/>',
      seul: 1,
      lire: (M) => (M.aveugle ? SANS_SOLDE() : ['', "Écris un prix : tu vois ce qu'il change avant ta paye"])
    },
    jour: {
      nom: () => window.HORIZON.titreJour(jour()),
      signe: '<rect x="4" y="5.500" width="16" height="14" rx="3"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
      seul: 1,
      lire: (M, T) => {
        const E = T.etat(jour());
        if (E.muet) return ['', "Je n'en sais rien : ta banque se tait"];
        if (E.futur) return [P0(E.solde), 'sur ton compte si tu tiens tes enveloppes'];
        const k = E.ops.filter((o) => o.montant < 0 && o.k !== 'epargne_out' && o.k !== 'interne').length;
        return k ? [P(E.jour), n(k, 'paiement')] : ['', E.aujourdhui ? "Rien payé pour l'instant" : 'Rien payé ce jour-là'];
      }
    },
    recette: {
      nom: "D'où vient ton chiffre du jour",
      signe: '<path d="M17 6.500V5H7l6 7-6 7h10v-1.500"/>',
      seul: 1,
      lire: (M) =>
        M.payPerdue && M.vieux
          ? [P0(M.solde), 'le ' + B().fj(M.vuLe) + ', ton dernier solde sûr']
          : M.fdm.reste >= 0
            ? M.vieux
              ? [P0(M.fdm.reste), 'restaient le ' + B().fj(M.vuLe) + ' : étape par étape']
              : [P(M.fdm.parJour), 'par jour, étape par étape']
            : [P0(-M.fdm.reste), B().min1(B().manque(M).etiq) + ' : étape par étape']
    },
    avant: {
      nom: "Jusqu'à la paye",
      signe:
        '<path d="M7 3.500h10M7 20.500h10M8 3.500c0 4.500 8 4.500 8 8.500s-8 4-8 8.500M16 3.500c0 4.500-8 4.500-8 8.500s8 4 8 8.500"/>',
      seul: 1,
      lire: (M) => {
        const L = M.aveugle ? NEO.aVerifier(M) : M.fdm.list;
        if (!L.length) return ['', 'Plus aucun paiement prévu'];
        return [
          P0(B().sum(L, (o) => o.montant)),
          n(L.length, 'paiement') + (M.aveugle ? ' à vérifier, prévus depuis le ' + B().fj(M.vuLe) : ' en ' + n(M.fdm.jours, 'jour'))
        ];
      }
    },
    enveloppes: {
      nom: 'Tes enveloppes',
      signe: '<path d="M6 4.500h12l-1.600 15H7.600z"/><path d="M6.900 12.500c1.700-1 3.400 1 5.100 0s3.400 1 5.100 0"/>',
      seul: 1,
      lire: (M) => {
        const e = NEO.enveloppes(M);
        if (e.n && M.vieux && !M.jourVu) return ['', 'Rien vu en ' + B().MOISL[+M.cur.slice(5) - 1] + ' : ta banque se tait'];
        return e.n
          ? [
              P0(e.net),
              (e.net >= 0 ? 'restent en tout' : 'de trop en tout') + (e.trop ? ', ' + n(e.trop, 'dépassée') : ', aucune dépassée')
            ]
          : false;
      }
    },
    dettes: {
      nom: 'Ce que tu dois',
      signe: '<path d="M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1"/><path d="M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>',
      seul: 1,
      lire: (M) => {
        const D = M.dettes;
        if (!D || !D.list.length) return false;
        return D.reste > 0
          ? [P0(D.reste), Math.round((100 * D.rendu) / (D.rendu + D.reste)) + ' % déjà rendu']
          : ['', 'Plus rien à personne'];
      }
    },
    'epingles-idees': {
      nom: 'Épingle ce qui compte',
      signe: '<path d="M9 4h6l-1 6 3.500 3.500h-11L10 10z"/><path d="M12 13.500v7"/>',
      seul: 1,
      lire: () => ['', "Une réponse, une échéance ou une dette, tout en haut de l'écran"]
    },
    paliers: {
      nom: 'Les paliers de ta ville',
      signe: '<path d="M3.500 19.500h5v-5h5v-5h5v-5h2"/>',
      ouvert: 1,
      lire: () => {
        const I = NEO.ville34,
          f = NEO.futurs.liste().find((x) => x.id === 'tenir'),
          V = f && NEO.futurs.calcul(f).V,
          p = V && I.paliers().find((x) => I.depuis(V, x.v) > 0);
        return p
          ? [B().fml(NEO.M.traj.months[I.depuis(V, p.v) - 1]), (p.nom ? p.nom.toLowerCase() : P0(p.v)) + ', le premier palier']
          : null;
      }
    },
    futurs: {
      nom: 'Futurs parallèles',
      signe: '<path d="M3.500 12H9c4 0 4-6 11.500-6M9 12c4 0 4 6 11.500 6M9 12h11.500"/>',
      lire: () => {
        const f = NEO.futurs.liste().find((x) => x.id === 'tenir');
        return f ? [P0(NEO.futurs.calcul(f).fin), 'fin 2034 si tu tiens tes enveloppes'] : null;
      }
    },
    note: {
      nom: 'Ma prévision, notée',
      signe: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12h.01"/>',
      lire: (M) => {
        const N = pret() && M.prev && M.prev.note(),
          r = N && N.jalons.find((x) => x.h === 14);
        return r ? [Math.round(r.part * 100) + ' sur 100', 'prévisions justes à 14 jours'] : null;
      }
    },
    attaque: {
      nom: "Plan d'attaque",
      signe:
        '<path d="M10 6.500h10M10 12h10M10 17.500h10M4 6.500l1.200 1.200L7.500 5.300M4 12l1.200 1.200 2.300-2.400M4 17.500l1.200 1.200 2.300-2.400"/>',
      ouvert: 1,
      lire: (M) => [P0(PT().total(M).attendu), "à aller chercher d'ici un an"]
    },
    papiers: {
      nom: 'Tes papiers',
      signe: '<path d="M7 3.500h7l4 4v13H7z"/><path d="M14 3.500v4h4M10 12h5M10 15.500h5"/>',
      lire: (M) => {
        const D = PT().dossier(M),
          k = D.L.length;
        return k > 1
          ? [D.L.filter((x) => x.pret).length + ' sur ' + k, 'à préparer une seule fois, pour ' + n(D.P.length, 'piste')]
          : false;
      }
    },
    appel: {
      nom: "Le simulateur d'appel",
      signe:
        '<path d="M5 4.500h3.500l1.500 4-2 1.500a11 11 0 006 6l1.500-2 4 1.500V19a1.500 1.500 0 01-1.600 1.500A15.500 15.500 0 013.500 6.100 1.500 1.500 0 015 4.500z"/>',
      seul: 1,
      lire: (M) => {
        const k = window.APPELS ? window.APPELS.liste(M).length : 0;
        return k ? [String(k), 'conversations à répéter avant la vraie'] : false;
      }
    },
    heures: {
      nom: 'Ta semaine de travail',
      signe: NEO.IC.horloge,
      lire: () => [P(NEO.heures.paye().taux), 'net : ce que vaut une heure de ton travail']
    },
    levier: {
      nom: 'Le levier salaire',
      signe: '<path d="M5 19.500h14M12.500 19.500L7.300 7"/><circle cx="6.500" cy="5" r="2"/>',
      lire: () => [P0(NEO.levier.parEuro()), "fin 2034 pour 1 € de plus par mois à l'embauche"]
    },
    ecartees: {
      nom: 'Vérifié, pas pour toi',
      signe:
        '<path d="M12 3.500l7.500 3v5c0 4.500-3.200 7.700-7.500 9-4.300-1.300-7.500-4.500-7.500-9v-5z"/><path d="M9.500 9.500l5 5M14.500 9.500l-5 5"/>',
      seul: 1,
      lire: (M) =>
        (M.D.veille || []).some((x) => PT().cle(x.id) === 'ecartees') ? ['', 'Des aides où tu perdrais ton temps, et pourquoi'] : false
    },
    une: {
      nom: 'La une de ce matin',
      signe:
        '<path d="M4.500 5.500h12v13h-10a2 2 0 01-2-2z"/><path d="M16.500 9.500h3v7a2 2 0 01-2 2M7.500 9h6M7.500 12h6M7.500 15h3.500"/>'
    },
    chiffres: {nom: 'Les chiffres du dehors', signe: '<path d="M4 19.500h16M7 16v-5M12 16V6M17 16V9"/>'},
    juge: {
      nom: 'Deux moteurs, un verdict',
      dit: 'Un second calcul refait chaque chiffre autrement',
      signe: '<path d="M12 4v16M8 20h8M5 7.500l7-2 7 2M5 7.500l-2.500 6h5zM19 7.500l-2.500 6h5z"/>'
    },
    fil: {
      nom: 'Le fil qui te concerne',
      signe: '<path d="M6 4v16M10 7h9M10 12h6.500M10 17h8"/><circle cx="6" cy="7" r="1.600"/><circle cx="6" cy="17" r="1.600"/>'
    },
    journal: {
      nom: 'La tournée de ton robot',
      signe:
        '<rect x="5" y="8.500" width="14" height="10" rx="3"/><path d="M12 8.500V5M9.500 13h.01M14.500 13h.01M2.800 12v3M21.200 12v3"/><circle cx="12" cy="4" r="1"/>'
    },
    valise: {
      nom: 'Emporter, montrer, cacher',
      signe:
        '<rect x="4" y="8" width="16" height="11.500" rx="2.500"/><path d="M9 8V6a1.500 1.500 0 011.500-1.500h3A1.500 1.500 0 0115 6v2M4 13h16"/>',
      seul: 1,
      lire: () => ['', 'Excel, PDF, affiche à montrer, lampe, autre appareil']
    },
    chantier: {
      nom: 'Le chantier',
      signe: '<path d="M4 19.500h16M7 19.500V6.500l10-2.500M7 8.500h12.500M16.500 8.500v4"/><path d="M14.500 12.500h4v3h-4zM7 12.500l4-4"/>'
    },
    veilleurs: {
      nom: 'Ce que je surveille',
      signe: NEO.IC.oeil,
      lire: () => {
        if (!pret()) return null;
        const W = NEO.vigie();
        return [String(W.toutes.length), (W.toutes.length > 1 ? 'choses' : 'chose') + ' à savoir, pour ' + W.tous.length + ' veilleurs'];
      }
    }
  };
  const jour = () => Math.round(window.HORIZON.S.c || NEO.T.auj);
  Object.keys(NEO.modules).forEach((e) =>
    NEO.modules[e].forEach((o) => {
      const c = CARTES[o.id];
      if (!c) return;
      const f = typeof o.cadran === 'function' ? o.cadran : null; // les cartes de l'Agent donnent déjà {v, t}
      if (f)
        c.lire = () => {
          const x = f();
          return x && x.v !== '…' ? [String(x.v), x.t] : null;
        };
      o.cadran = c;
    })
  );
  // une carte par son nom, dans n'importe quel espace : {o, espace}
  function carte(id) {
    for (const e of Object.keys(NEO.modules)) {
      const o = NEO.modules[e].find((x) => x.id === id);
      if (o) return {o, espace: e};
    }
    return null;
  }

  /* ---------- le meuble ---------- */
  const ouvert = (o) => (o.id in ETAT ? !!ETAT[o.id] : !!o.cadran.ouvert);
  const FLECHE = '<path d="M7 10l5 5 5-5"/>';
  function poser(s, o) {
    // la carte et son nom, dans une même boîte ; sur ordinateur la boîte s'efface
    if (!o.cadran || !o.cadran.lire) return s;
    if (s._t) return s._t;
    const t = document.createElement('div');
    t.className = 'mb';
    t.innerHTML =
      '<h2 class="mb-nom"><button type="button" data-act="tiroir" data-k="' +
      o.id +
      '" aria-expanded="false" aria-controls="b-' +
      o.id +
      '"><span class="mb-i">' +
      NEO.svg(o.cadran.signe, 22) +
      '</span><span class="mb-t"><b></b><small></small></span><strong></strong>' +
      NEO.svg(FLECHE, 20) +
      '</button></h2><button type="button" class="mb-f" data-act="tiroir" data-k="' +
      o.id +
      '" aria-label="Replier">' +
      NEO.svg('<path d="M7 14l5-5 5 5"/>', 20) +
      '</button>';
    t.appendChild(s);
    s._t = t;
    t._o = o;
    placer(t);
    return t;
  }
  function placer(t) {
    const on = actif(),
      f = on && !ouvert(t._o);
    t.classList.toggle('mb-on', on);
    t.classList.toggle('mb-plie', f);
    t.querySelector('.mb-nom button').setAttribute('aria-expanded', String(!f));
  }
  const meubles = (espace) => [...document.querySelectorAll((espace ? '#m-' + espace + ' ' : '#neo ') + '.mb')];
  function nommer(t) {
    const o = t._o,
      c = o.cadran,
      nom = typeof c.nom === 'function' ? c.nom() : c.nom;
    let r = null;
    try {
      r = c.lire(NEO.M, NEO.T);
    } catch (x) {
      console.error('tiroir ' + o.id, x);
    }
    t.classList.toggle('mb-rien', r === false); // rien à montrer : pas de tiroir vide
    t.querySelector('.mb-t b').textContent = nom;
    t.querySelector('.mb-t small').innerHTML = r ? r[1] : c.dit || '';
    t.querySelector('.mb-nom strong').innerHTML = r && r[0] ? r[0] : '';
    t._M = r === null ? null : NEO.M; // rien à dire pour l'instant : on redemandera
  }
  // par petits morceaux : le doigt passe toujours avant les chiffres
  let tour = 0;
  function remplir(espace, tout) {
    if (!actif() || !NEO.M) return;
    const moi = ++tour,
      L = meubles(espace || NEO.espace).filter((t) => tout || t._M !== NEO.M);
    const pas = () => {
      if (moi !== tour) return;
      const t0 = performance.now();
      NEO.tenir(() => {
        while (L.length && performance.now() - t0 < 9) nommer(L.shift());
      });
      if (L.length) setTimeout(pas, 10);
    };
    pas();
  }
  function ouvrir(id, v) {
    const s = $('b-' + id),
      t = s && s._t;
    if (!t || !actif()) return;
    const on = v === undefined ? !ouvert(t._o) : v;
    if (on === ouvert(t._o)) return;
    const haut = t.getBoundingClientRect().top;
    ETAT[id] = on ? 1 : 0;
    NEO.ls('neo-tiroirs', ETAT);
    placer(t);
    if (on) {
      t.classList.remove('mb-entre');
      void t.offsetWidth;
      t.classList.add('mb-entre');
      if (s._sale || !s.firstChild) setTimeout(() => ouvert(t._o) && NEO.dessiner(s), 16); // le tiroir s'ouvre d'abord, la carte se dessine juste après
    } else {
      nommer(t);
      if (haut < 74) scrollTo(0, scrollY + t.getBoundingClientRect().top - 84); // replié depuis le bas : on revient à son nom
    }
  }
  function tout() {
    meubles().forEach(placer);
    remplir(null, 1);
    NEO.salir(NEO.espace);
  }
  if (ETROIT.addEventListener) ETROIT.addEventListener('change', () => NEO.monte && tout());
  else if (ETROIT.addListener) ETROIT.addListener(() => NEO.monte && tout());
  NEO.apres.push(() => setTimeout(() => remplir(null, 1), 0));
  NEO.vigieFaite.push(() => remplir(null, 1));
  // les noms des tiroirs des autres écrans, un par un, avant qu'on les ouvre
  NEO.avances.push([
    'les tiroirs',
    function* (M) {
      for (const t of meubles()) {
        if (!actif() || NEO.M !== M) return;
        if (t._M === M) continue;
        nommer(t);
        yield;
      }
    },
    2
  ]);
  if (NEO.monde) NEO.monde.sur.push(() => remplir(null, 1));
  if (NEO.filtre) NEO.filtre.sur(() => setTimeout(() => remplir(null, 1), 160)); // une sélection change les chiffres des instruments
  Object.assign(NEO.ACTES, {
    tiroir: (b) => {
      const id = b.dataset.k;
      ouvrir(id);
      const t = $('b-' + id)._t,
        q = t.querySelector(t.classList.contains('mb-plie') ? '.mb-nom button' : '.mb-f');
      if (q) q.focus({preventScroll: true});
    },
    'ou-deplie': (b) => {
      NEO.pref.deplie = !NEO.pref.deplie;
      NEO.ls('neo-pref', NEO.pref);
      if (b.getAttribute('role') === 'switch') b.setAttribute('aria-checked', String(!NEO.pref.deplie));
      tout();
    }
  });
  const renommer = (id) => {
    const s = $('b-' + id);
    if (s && s._t && actif() && NEO.M) nommer(s._t);
  };
  NEO.tiroirs = {
    actif,
    poser,
    ouvrir,
    remplir,
    renommer,
    carte,
    etroit: () => ETROIT.matches,
    ouvert: (id) => (carte(id) ? ouvert(carte(id).o) : false)
  };
})();
