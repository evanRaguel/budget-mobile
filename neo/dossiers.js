'use strict';
/* Les dix écrans détaillés. Sur téléphone, chaque carte est repliée avec son chiffre clé : l'écran devient son propre sommaire.
   Sur ordinateur, tout est ouvert et une rangée de noms reste en haut. Aucun chiffre n'est calculé ici : il vient du modèle ou de la carte. */
(function () {
  const NEO = window.NEO,
    $ = (id) => document.getElementById(id),
    B = () => window.BUDGET;
  const P = (v, o) => NEO.prix(v, o);
  const QUOI = {
    accueil: 'Ce qui tombe avant ta paye, tes alertes, ta liste de choses à faire',
    mois: 'Tes enveloppes, tes charges fixes, le calendrier du mois',
    ops: 'Chaque paiement, à chercher et à ranger ; ton relevé, tes tickets',
    analyse: 'Mois par mois, tes habitudes, tes abonnements, tes moments à risque',
    bilans: 'Ton année en chiffres, le PDF du mois, ce que ton agent a écrit',
    avenir: 'Les 6 et 12 prochains mois, tes dettes, tes échéances, ton agenda',
    cap: 'Tes objectifs, le simulateur, tes envies, ta voiture, ton déménagement',
    veille: 'Toutes les pistes trouvées pour toi, avec leurs sources',
    conseil: 'Lettres prêtes, appels, fiches de paie, frais de banque, impôts',
    agent: 'Ton dépôt, ta banque en direct, ton iPhone, le journal de ton agent'
  };
  // ce que la page neuve fait déjà mieux : une seule porte par geste
  const DOUBLONS = ['sim', 'asknote', 'dnote', 'goagent', 'convo'];
  const combien = (n, s, p) => (n ? B().plural(n, s, p) : '');
  const dans = (c, q) => c.querySelectorAll(q).length;
  const total = (c) => {
    const x = c.querySelector('.row.tot .r');
    return x ? NEO.texte(x.textContent.trim()) : '';
  };
  // le chiffre clé d'une carte repliée : (modèle, carte) → HTML court
  const net = (t) =>
    String(t || '')
      .replace(/[\u00a0\u202f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  // ce que la carte dit déjà en toutes lettres : une seule source, donc jamais deux chiffres
  const mots = (c) => {
    const w = document.createTreeWalker(c, 4),
      L = [];
    let n;
    while ((n = w.nextNode())) if (n.data.trim() && !n.parentElement.closest('button, select, .pill')) L.push(n.data);
    return net(L.join(' '));
  };
  const lu = (c, re, f) => {
    const m = re.exec(mots(c));
    return m ? NEO.texte(f ? f(m) : m[1]) : '';
  };
  const reg = (k) => {
    const x = window.BUDGET_PLUS_API.REG.get(k, null);
    return !x ? 0 : Array.isArray(x) ? x.length : Object.keys(x).length;
  };
  const pastille = (c) => {
    const x = c.querySelector('.pill');
    return x ? NEO.texte(net(x.textContent)) : '';
  };
  // le premier mot d'une rangée : son nom, sans ses détails
  const rang1 = (c, sel) => {
    const x = c.querySelector(sel),
      n = x && document.createTreeWalker(x, 4).nextNode();
    return n ? NEO.texte(net(n.data)) : '';
  };
  const tu = (M) => !M.jourVu && !M.stat[M.cur].ops.length; // ta banque n'a encore rien montré de ce mois : zéro serait faux
  const CLE = {
    // Aujourd'hui en détail
    fdm: (M) => (M.aveugle ? '?' : M.fdm.reste >= 0 ? P(M.fdm.parJour) + ' par jour' : 'manque ' + P(-M.fdm.reste, {rond: 1})),
    'p-mc': (M, c) => lu(c, /entre (.{2,12}?€) et (.{2,12}?€)/, (m) => 'de ' + m[1].replace(' €', '') + ' à ' + m[2]),
    oblig: (M) => P(M.fdm.tot),
    'p-plaf': () => (reg('plafonds') ? B().plural(reg('plafonds'), 'fixé') : 'aucun fixé'),
    'p-defi': (M, c) => (c.querySelector('progress, .bar, .prog') ? 'en cours' : 'à choisir'),
    fiab: (M, c) => {
      const n = c.querySelectorAll('.dot.warn, .dot.bad').length;
      return n ? n + ' à voir' : 'tout est à jour';
    },
    'p4-audit': (M, c) => pastille(c),
    qdj: () => 'à répondre',
    tipday: (M, c) => lu(c, /Le conseil du jour (.{3,24}?) :/),
    alertes: (M, c) => combien(dans(c, '.al'), 'alerte'),
    actnote: (M, c) => combien(dans(c, 'input[type=checkbox]:not(:checked)'), 'à faire', 'à faire'),
    'p-res': (M, c) => combien(dans(c, '.row'), 'somme'),
    // Mon mois
    'p-cal': (M) => (tu(M) ? '?' : P(B().sorti(M, M.cur).tot, {rond: 1}) + ' sortis'),
    flownote: (M) => 'solde ' + P(M.solde),
    fixes: (M, c) => combien(dans(c, '.row'), 'prélèvement'),
    // le total de la carte, au même jour des deux côtés : jamais un mois en cours contre un mois entier
    'p-an': (M, c) => (tu(M) ? '' : lu(c, /Total ([\d ,]+€) ([\d ,]+€)/, (m) => m[1] + ' contre ' + m[2])),
    env: (M, c) => combien(dans(c, 'details'), 'enveloppe'),
    donut: (M) => {
      const C = M.stat[M.cur].cat,
        k = Object.keys(C).sort((a, b) => C[b] - C[a])[0];
      return k ? NEO.texte(k) + ' ' + P(C[k], {rond: 1}) : '';
    },
    // Opérations
    verifcard: (M, c) => combien([...c.querySelectorAll('button')].filter((b) => /^Répondre/.test(net(b.textContent))).length, 'question'),
    'p4-releve': () => 'à déposer',
    'p4-tickets': (M) => ((M.D.tickets || []).length ? B().plural(M.D.tickets.length, 'ticket') : 'aucun lu'),
    opmois: (M) => String(M.ops.length).replace(/(\d)(?=(\d{3})+$)/g, '$1\u202f'),
    // Analyse
    per: (M, c) => lu(c, /en moyenne ([\d ]+€) par mois/, (m) => m[1] + ' par mois'),
    habnote: (M, c) => lu(c, /Ce mois (\D{3,22}?) [\d,]+ achats\/mois ([\d ]+€)/, (m) => m[1] + ' ' + m[2] + ' par mois'),
    srcnote: (M, c) => lu(c, /Salaire .{0,12}?· ([\d ]+€) par mois/, (m) => 'salaire ' + m[1] + ' par mois'),
    profil: (M, c) => lu(c, /([\d ]+ par mois en moyenne)/, (m) => m[1].trim().replace(' par mois en moyenne', ' petits achats par mois')),
    topm: (M, c) => rang1(c, '.row .l, .row b, summary b'),
    wdchart: (M, c) => lu(c, /(Le \S+) est ton jour le plus cher/, (m) => m[1].toLowerCase()),
    'c-solde': (M) => P(M.solde),
    'p-risk': (M, c) => lu(c, /tu dépenses (\d+ %) de plus/, (m) => '+' + m[1] + ' après la paye'),
    'p4-abos': (M, c) => cle1(c) + ' par mois',
    // Bilans
    live: (M) => (tu(M) ? '?' : P(M.stat[M.cur].dep, {rond: 1}) + ' dépensés'),
    'p4-annee': (M, c) => lu(c, /Dépensé ([\d ]+€)/, (m) => m[1] + ' dépensés'),
    'p4-pdf': () => 'à fabriquer',
    bilanslist: (M, c) => combien(dans(c, 'details'), 'bilan'),
    // À venir
    projnote: (M) => {
      const p = B().plusBas(M, 6);
      return p ? 'au plus bas ' + P(p.v, {rond: 1}) : '';
    },
    'p-12m': (M) => {
      const p = B().plusBas(M, 12);
      return p ? 'au plus bas ' + P(p.v, {rond: 1}) : '';
    },
    'p-lieux': () => 'à comparer',
    dettes: (M) => 'reste ' + P(M.dettes.reste, {rond: 1}),
    next: (M, c) => combien(dans(c, '.row'), 'paiement'),
    echeancier: (M, c) => combien(dans(c, 'details, .row'), 'mois', 'mois'),
    'p4-dates': (M, c) => combien(dans(c, '.row, .op'), 'date'),
    'p6-agenda': (M, c) => lu(c, /(\d+ dates) sur les/),
    'p6-deux': (M) => (window.BUDGET_PLUS_API.REG.get('deux', null) ? '' : 'à remplir'),
    // Mes objectifs
    cap: (M, c) => lu(c, /Jours d'avance (\d+ jours?)/, (m) => m[1] + " d'avance"),
    plan: (M, c) => lu(c, /([\d ]+€ par mois) de vie courante/),
    simu: () => 'à essayer',
    'p-dem': () => 'à chiffrer',
    objs: (M, c) => combien(dans(c, 'details'), 'objectif'),
    qlist: (M, c) => combien(dans(c, '.qd, details'), 'question'),
    'p-voiture': (M, c) => (total(c) ? total(c) + ' par mois' : ''),
    fiche: () => 'à relire',
    'p-env': () => (reg('envies') ? B().plural(reg('envies'), 'envie') : 'vide'),
    'p-coffres': () => (reg('coffres') ? B().plural(reg('coffres'), 'coffre') : 'aucun'),
    traj: (M) => P(M.traj.A[M.traj.A.length - 1], {rond: 1}),
    'p-2034': (M, c) => lu(c, /1 800 € net ([\d ]+€)/, (m) => 'dès ' + m[1]),
    'p-vrai': (M, c) => lu(c, /en euros d'aujourd'hui : ([\d ]+€)/, (m) => m[1] + " d'aujourd'hui"),
    // Conseiller
    tips: (M, c) => combien(dans(c, 'details'), 'constat'),
    'p-opps': (M, c) => cle1(c, 1),
    'p6-fiches': (M, c) => combien(dans(c, 'details'), 'fiche') || 'aucune lue',
    'p-lettres': (M, c) => combien(dans(c, 'details'), 'lettre'),
    'p-scripts': (M, c) => combien(dans(c, 'details'), 'appel'),
    'p4-frais': (M, c) => cle1(c) + ' en 12 mois',
    'p-dossier': () => 'à nourrir',
    'p-decl': () => 'au printemps',
    'p-bqp': () => 'à demander',
    'p-jeunes': () => 'comparer',
    savoir: (M, c) => combien(dans(c, '.row'), 'chose', 'choses'),
    // Discussion et réglages
    canal: (M, c) => (/connecté/.test(titreDe(c)) ? 'ouvert' : ''),
    'p6-banque': (M, c) => pastille(c) || 'à relier',
    'p5-iphone': () => 'à installer',
    convo: (M) => combien((M.D.questions || []).length, 'question') || 'à lancer',
    pending: () => (B().evLocal().length ? B().plural(B().evLocal().length, 'envoi') : 'rien'),
    'p-reg': () => 'à ton goût',
    'p4-histo': (M, c) => combien(dans(c, 'details'), 'message'),
    'p4-journal': (M) => combien((M.D.journal || []).length, 'note'),
    'p4-regles': (M, c) => combien(dans(c, 'li'), 'règle'),
    'p4-acces': () => 'cet appareil'
  };
  // la k-ième grande valeur déjà écrite dans la carte
  function cle1(c, k) {
    const x = c.querySelectorAll('.kpi .num')[k || 0];
    return x ? NEO.texte(x.textContent.trim()) : '';
  }
  const S = {ouvert: {}, v: '', obs: null, t: 0};
  const large = () => innerWidth >= 1000;
  const vue = (v) => $('v-' + v);
  const nomDe = (c) => c.dataset.do || c.id || (c.querySelector('[id]') || {}).id || '';
  const titreDe = (c) => {
    const h = c.querySelector(':scope > h2');
    if (!h) return '';
    const x = h.cloneNode(true);
    x.querySelectorAll('button, .pill').forEach((n) => n.remove());
    return x.textContent.trim();
  };
  const cartes = (v) => [...vue(v).querySelectorAll('.card')].filter((c) => !c.hidden && !c.classList.contains('doublon') && titreDe(c));

  // chaque carte reçoit sa poignée ; refait sans risque autant de fois qu'il faut
  function plier() {
    const v = S.v;
    if (!v || !NEO.M) return;
    const ouv = (S.ouvert[v] = S.ouvert[v] || new Set());
    vue(v)
      .querySelectorAll('.card')
      .forEach((c) => {
        if (!c.dataset.do) c.dataset.do = nomDe(c);
        if (DOUBLONS.some((d) => c.querySelector('#' + d))) c.classList.add('doublon');
      });
    // une colonne dont toutes les cartes font double emploi disparaît ; l'autre prend toute la largeur
    const cols = [...vue(v).querySelectorAll(':scope > .col')],
      plein = cols.filter((c) => [...c.children].some((x) => !x.classList.contains('doublon')));
    cols.forEach((c) => {
      c.classList.toggle('do-rien', !plein.includes(c));
      c.classList.toggle('do-seule', cols.length > 1 && plein.length === 1 && plein[0] === c);
    });
    const L = cartes(v),
      seule = L.length < 2;
    L.forEach((c) => {
      const h = c.querySelector(':scope > h2'),
        k = c.dataset.do;
      let b = h.querySelector('.do-pli');
      if (seule || large()) {
        if (b) b.remove();
        c.classList.remove('plie', 'pliable');
        return;
      }
      const on = ouv.has(k);
      if (!b) {
        // le titre, son « ? » et sa pastille tiennent dans un seul bloc : la poignée ne les recouvre jamais
        const nom = document.createElement('span');
        nom.className = 'do-nom';
        while (h.firstChild) nom.appendChild(h.firstChild);
        // le « ? » reste collé au dernier mot du titre : jamais seul sur sa ligne
        const q = nom.querySelector('.whyb'),
          t = q && q.previousSibling,
          m = t && t.nodeType === 3 && /\S+\s*$/.exec(t.data);
        if (m) {
          const colle = document.createElement('span');
          colle.className = 'do-colle';
          t.data = t.data.slice(0, m.index);
          colle.textContent = m[0];
          q.parentNode.insertBefore(colle, q);
          colle.appendChild(q);
        }
        h.appendChild(nom);
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'do-pli ghost';
        h.appendChild(b);
      }
      const f = CLE[k];
      let cle = '';
      try {
        cle = f ? f(NEO.M, c) : total(c);
      } catch (e) {
        cle = '';
      }
      const html = '<span class="do-cle">' + cle + '</span>' + NEO.svg('<path d="M6 9.500l6 6 6-6"/>', 20);
      if (b._h !== html) {
        b.innerHTML = html;
        b._h = html;
      }
      b.setAttribute('aria-expanded', String(on));
      b.setAttribute('aria-label', (on ? 'Replier : ' : 'Déplier : ') + titreDe(c));
      c.classList.add('pliable');
      c.classList.toggle('plie', !on);
    });
    if (NEO.mots) L.forEach((c) => !c.classList.contains('plie') && NEO.mots.poser(c));
    tete(L);
  }
  function tete(L) {
    const v = S.v,
      T = $('n-dtete'),
      ouv = S.ouvert[v] || new Set();
    if (!T.firstChild) {
      T.innerHTML =
        '<div class="do-barre"><button type="button" class="n-rond" id="n-dretour" aria-label="Retour">' +
        NEO.svg(NEO.IC.retour, 22) +
        '</button><button type="button" class="do-titre" id="n-dtitre" data-act="do-tous" aria-haspopup="dialog"></button>' +
        '<button type="button" class="n-lien" id="n-dtout" data-act="do-tout"></button></div><nav class="do-som" id="n-dsom" aria-label="Dans cet écran"></nav>';
      $('n-dretour').onclick = () => NEO.fermerDossier();
    }
    $('n-dtitre').innerHTML = '<span>' + NEO.NOMV[v] + '</span>' + NEO.svg('<path d="M7 10l5 5 5-5"/>', 18);
    $('n-dtitre').setAttribute('aria-label', NEO.NOMV[v] + ' : changer de tableau');
    const plis = !large() && L.length > 1;
    $('n-dtout').hidden = !plis;
    $('n-dtout').textContent = plis && L.every((c) => ouv.has(c.dataset.do)) ? 'Tout replier' : 'Tout ouvrir';
    const som = $('n-dsom');
    som.hidden = !large() || L.length < 3;
    if (!som.hidden) {
      const h = L.map(
        (c) => '<button type="button" data-act="do-saut" data-k="' + c.dataset.do + '">' + B().esc(titreDe(c)) + '</button>'
      ).join('');
      if (som._h !== h) {
        som.innerHTML = h;
        som._h = h;
      }
    }
  }
  // une carte dépliée redessine ses courbes : repliée, elle n'avait pas de largeur
  function ouvrirCarte(c, on) {
    const ouv = S.ouvert[S.v];
    if (on) ouv.add(c.dataset.do);
    else ouv.delete(c.dataset.do);
    plier();
    if (on) B().redessiner(S.v);
  }
  function montrer(el) {
    const z = $('classique'),
      y = () => el.getBoundingClientRect().top - z.getBoundingClientRect().top + z.scrollTop - $('n-dtete').offsetHeight - 10;
    z.scrollTo({top: Math.max(0, y()), behavior: NEO.reduit ? 'auto' : 'smooth'});
  }
  function ouvrir(v, ancre) {
    S.v = v;
    const neuf = !S.ouvert[v];
    // une ancre rangée dans un autre écran : c'est lui qu'on ouvre
    const a = ancre && $(ancre),
      chez = a && a.closest('.view');
    if (chez && chez.id !== 'v-' + v) {
      NEO.dossier(chez.id.slice(2), ancre);
      return;
    }
    plier();
    const L = cartes(v),
      ouv = S.ouvert[v];
    if (neuf && L[0] && !ancre) ouv.add(L[0].dataset.do);
    const c = a && a.closest('.card');
    if (c && c.dataset.do) ouv.add(c.dataset.do);
    const d = a && a.closest('details');
    if (d) d.open = true;
    plier();
    B().redessiner(v);
    surveiller();
    // une ancre tout en haut de sa carte : on montre la carte entière, son titre compris
    const enHaut = () => c && a.getBoundingClientRect().top - c.getBoundingClientRect().top < 120;
    if (a) setTimeout(() => montrer(c && (a === c || a.id === 'actions' || enHaut()) ? c : a), 60);
    else $('classique').focus({preventScroll: true});
  }
  // une carte qui se redessine elle-même perd sa poignée : on la remet
  function surveiller() {
    if (S.obs || !('MutationObserver' in window)) return;
    S.obs = new MutationObserver(() => {
      if (S.t || !NEO.dossierOuvert()) return;
      S.t = setTimeout(() => {
        S.t = 0;
        plier();
      }, 60);
    });
    S.obs.observe($('app'), {childList: true, subtree: true});
  }
  addEventListener('resize', () => {
    if (NEO.dossierOuvert()) plier();
  });
  Object.assign(NEO.ACTES, {
    'do-tout': () => {
      const L = cartes(S.v),
        ouv = S.ouvert[S.v],
        tout = L.every((c) => ouv.has(c.dataset.do));
      L.forEach((c) => (tout ? ouv.delete(c.dataset.do) : ouv.add(c.dataset.do)));
      plier();
      if (!tout) B().redessiner(S.v);
      $('classique').scrollTop = 0;
    },
    'do-saut': (b) => {
      const c = cartes(S.v).find((x) => x.dataset.do === b.dataset.k);
      if (c) montrer(c);
    },
    'do-tous': () => NEO.dossiers.liste()
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.do-pli');
    if (!b) return;
    e.preventDefault();
    const c = b.closest('.card');
    ouvrirCarte(c, c.classList.contains('plie'));
  });
  NEO.dossiers = {
    QUOI,
    ouvrir,
    refaire: plier,
    cartes,
    titreDe,
    ouvrirCarte,
    liste() {
      const h = NEO.ESPACES.map(
        (e) =>
          '<h3>' +
          e[1] +
          '</h3><div class="n-liste">' +
          NEO.DOSSIERS[e[0]]
            .map((v) => NEO.ligne(NEO.NOMV[v], v === S.v ? 'ouvert' : '', {sous: QUOI[v], act: 'do-aller', data: ' data-v="' + v + '"'}))
            .join('') +
          '</div>'
      ).join('');
      NEO.feuille({id: 'do-liste', titre: 'Tous les tableaux', html: h});
    }
  };
  NEO.ACTES['do-aller'] = (b) => {
    const v = b.dataset.v;
    NEO.fermer(() => NEO.dossier(v));
  };
})();
