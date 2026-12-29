'use strict';
/* « Tes dernières opérations » : ce qu'on vient voir en premier dans une application de banque.
   Jour par jour, la plus récente en haut. Une ligne dit d'où elle vient quand ça compte : notée par toi et pas encore vue par la banque,
   ou annoncée par la banque et pas encore débitée. Aucun chiffre n'est calculé ailleurs : ce sont les opérations du moteur. */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    P = (v, o) => NEO.prix(v, o),
    PAS = 8;
  // sur un ordinateur les jours coulent sur deux colonnes : il y a la place d'en montrer une moitié de plus
  const debut = () => (innerWidth >= 1000 ? PAS + 4 : PAS);
  let quoi = 'tout',
    combien = 0;
  const CHOIX = [
    ['tout', 'Tout'],
    ['paye', 'Payé'],
    ['recu', 'Reçu']
  ];
  const visibles = (M) =>
    M.ops
      .map((o, i) => ({o, i}))
      .filter(({o}) => o.k !== 'interne')
      .sort((a, b) => (a.o.date < b.o.date ? 1 : a.o.date > b.o.date ? -1 : b.i - a.i))
      .map((x) => x.o);
  const garder = (L, q) => (q === 'paye' ? L.filter((o) => o.montant < 0) : q === 'recu' ? L.filter((o) => o.montant > 0) : L);
  const jourDit = (iso) => {
    const b = B(),
      d = window.TEMPS.num(iso) - window.TEMPS.num(NEO.M.today);
    return d === 0
      ? "Aujourd'hui"
      : d === -1
        ? 'Hier'
        : b.JOURSL[b.wd(iso)].replace(/^./, (c) => c.toUpperCase()) +
          ' ' +
          b.fj(iso) +
          (iso.slice(0, 4) !== NEO.M.today.slice(0, 4) ? ' ' + iso.slice(0, 4) : '');
  };
  // ce que la banque a annoncé sans l'avoir encore débité, et ce que tu as noté sans que la banque l'ait vu
  const enRoute = (M) => new Set(((M.audit && M.audit.attente) || []).map((t) => t.id).filter(Boolean)),
    dictees = (M) => new Set((M.D.transactions || []).filter((t) => t.provisoire).map((t) => t.id));
  function lignes(M, L) {
    const b = B(),
      R = enRoute(M),
      N = dictees(M);
    let h = '',
      jour = '';
    L.forEach((o) => {
      if (o.date !== jour) {
        const J = L.filter((x) => x.date === o.date),
          s = b.sum(J, (x) => (quoi === 'recu' ? Math.max(0, x.montant) : Math.min(0, x.montant)));
        h +=
          (jour ? '</div></div>' : '') +
          '<div class="dr-bloc"><h3 class="dr-jour"><span>' +
          jourDit(o.date) +
          '</span>' +
          (J.length > 1 && s ? '<small>' + P(s, {signe: s > 0}) + '</small>' : '') +
          '</h3><div class="n-liste">';
        jour = o.date;
      }
      const etat = N.has(o.id) ? 'notée par toi, ta banque ne la montre pas encore' : R.has(o.id) ? 'pas encore débité' : '';
      h += NEO.ligneOp(o, {etat});
    });
    return h + (jour ? '</div></div>' : '');
  }
  function corps(M) {
    const b = B(),
      T = garder(visibles(M), quoi),
      L = T.slice(0, combien || debut()),
      a = ((M.audit && M.audit.attente) || []).filter((t) => t.id),
      som = b.sum(a, (t) => -b.n(t.montant));
    return (
      '<div class="f-seg" role="group" aria-label="Quelles opérations">' +
      CHOIX.map(
        ([k, n]) =>
          '<button type="button" data-act="dr-quoi" data-q="' +
          k +
          '"' +
          (k === quoi ? ' class="on"' : '') +
          ' aria-pressed="' +
          (k === quoi) +
          '">' +
          n +
          '</button>'
      ).join('') +
      '</div>' +
      (L.length ? '<div class="dr-jours">' + lignes(M, L) + '</div>' : '<p class="n-vide">Rien de ce côté-là.</p>') +
      (a.length && quoi !== 'recu'
        ? '<p class="n-note">' +
          b.plural(a.length, 'paiement que ta banque', 'paiements que ta banque') +
          " n'a pas encore débité" +
          (a.length > 1 ? 's' : '') +
          ' : ' +
          P(som) +
          '. Ton solde ici ' +
          (a.length > 1 ? 'les' : 'le') +
          ' compte déjà.</p>'
        : '') +
      '<div class="d-boutons">' +
      (T.length > L.length ? '<button type="button" class="d-bt" data-act="dr-plus">Voir plus ancien</button>' : '') +
      '<button type="button" class="d-bt" data-act="dossier" data-v="ops" data-ancre="opmois">Tout voir, chercher et trier</button></div>'
    );
  }
  const redire = () => {
    const c = document.getElementById('dr-corps');
    if (c && NEO.M) c.innerHTML = corps(NEO.M);
  };
  Object.assign(NEO.ACTES, {
    'dr-quoi': (x) => {
      quoi = x.dataset.q;
      combien = 0;
      redire();
      const c = document.querySelector('#dr-corps [data-q="' + quoi + '"]');
      if (c) c.focus({preventScroll: true});
    },
    'dr-plus': () => {
      combien = (combien || debut()) + 12;
      redire();
    }
  });
  NEO.module('maintenant', {
    id: 'dernieres',
    ordre: 4,
    large: 1,
    haut: 520,
    cadran: {
      nom: 'Tes dernières opérations',
      signe: '<path d="M8 6.500h12M8 12h12M8 17.500h12M4 6.500h.01M4 12h.01M4 17.500h.01"/>',
      seul: 1,
      lire: (M) => {
        const o = visibles(M)[0];
        return o
          ? [P(o.montant, {signe: o.montant > 0}), B().esc(NEO.joli(o)) + ', ' + jourDit(o.date).replace(/^./, (c) => c.toLowerCase())]
          : false;
      }
    },
    rendre: (el, M) => (M.ops.length ? NEO.bloc('Tes dernières opérations', '', '<div id="dr-corps">' + corps(M) + '</div>') : '')
  });
  NEO.dernieres = (n, q) => garder(visibles(NEO.M), q || 'tout').slice(0, n);
})();
