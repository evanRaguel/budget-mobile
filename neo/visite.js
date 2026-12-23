'use strict';
/* Depuis ta dernière visite : ce qui a changé pendant ton absence, refait au centime.
   La photo de chaque passage (solde, reste, opérations des 130 derniers jours, alertes) reste sur cet appareil, dans localStorage « neo-visite ». */
(function () {
  const NEO = window.NEO,
    B = () => window.BUDGET,
    e = (s) => B().esc(s),
    P = (v, o) => NEO.prix(v, o),
    $ = (id) => document.getElementById(id),
    num = (d) => window.TEMPS.num(d),
    CLE = 'neo-visite',
    PAUSE = 30 * 6e4;
  const sansBalise = (h) => String(h).replace(/<[^>]+>/g, '');
  const lu = NEO.ls(CLE);
  let garde = lu && typeof lu === 'object' ? lu : {},
    ref = null,
    D = null,
    montree = false; // garde = {avant, vu} : la photo d'avant ne bouge pas tant que tu es là
  const reprendre = () => {
    if (garde.vu && garde.vu.v === 1 && Date.now() - garde.vu.at > PAUSE) garde.avant = garde.vu;
    ref = garde.avant && garde.avant.v === 1 ? garde.avant : null;
  };
  reprendre();
  NEO.neuves = new Set();

  /* ---------- la photo d'un passage ---------- */
  function avecCles(ops) {
    const vu = {},
      h = B().hash;
    return ops.map((o) => {
      const c = h(o.id || [o.date, o.libelle, o.montant].join('|')).toString(36);
      vu[c] = (vu[c] || 0) + 1;
      return [vu[c] > 1 ? c + '.' + vu[c] : c, o];
    });
  }
  function photo() {
    const M = NEO.M,
      F = M.fdm,
      b = B(),
      d0 = b.addDays(M.today, -130),
      W = NEO.vigie();
    return {
      v: 1,
      at: Date.now(),
      jour: M.today,
      d0,
      solde: M.solde,
      reste: F.reste,
      tot: F.tot,
      jours: F.jours,
      parJour: F.parJour,
      paye: M.payDate,
      mois: M.payMois, // de quel mois est la paye attendue : sa date, elle, bouge tant qu'elle tarde
      banque: M.audit ? M.audit.banque : null,
      ops: avecCles(M.ops.filter((o) => o.date >= d0)).map(([k, o]) => [k, o.date, o.montant]),
      al: W.actifs.filter((x) => x.niveau !== 'bien').map((x) => [x.id, sansBalise(x.titre)]),
      ve: (M.D.veille || []).map((x) => x.id),
      bi: (M.D.bilans || []).map((x) => x.id || x.date),
      co: (M.D.connaissances || []).map((x) => x.id)
    };
  }
  const garder = () => {
    if (!NEO.M || !NEO.vigie || !NEO.vigiePrete()) return; // parti avant la fin de la ronde : la photo d'avant reste la bonne
    try {
      garde.vu = photo();
      NEO.ls(CLE, garde);
    } catch (x) {
      console.error('visite', x);
    }
  };

  /* ---------- ce qui a changé ---------- */
  // une alerte qui disparaît n'est une bonne nouvelle que pour ces veilleurs-là
  const REGLE = {
    manque: 'tes trois rythmes repassent au-dessus de zéro',
    creux: 'tu ne passes plus sous zéro',
    absent: 'le prélèvement est arrivé',
    decouvert: 'ton compte est repassé au-dessus de zéro',
    ecart: "l'écart est expliqué",
    ancien: 'ta banque a donné des nouvelles',
    identifier: 'tout est rangé'
  };
  function comparer() {
    NEO.neuves = new Set();
    D = null;
    const M = NEO.M,
      R = ref,
      b = B();
    if (!R || !M) return null;
    const F = M.fdm,
      av = new Map(R.ops.map((x) => [x[0], x])),
      vus = new Set(),
      arr = [];
    avecCles(M.ops.filter((o) => o.date >= R.d0)).forEach(([k, o]) => {
      if (av.has(k)) vus.add(k);
      else arr.push(o);
    });
    // même montant à six jours près : ce n'est pas une nouvelle opération, c'est ta banque qui confirme (ou un libellé corrigé)
    const parties = R.ops.filter((x) => !vus.has(x[0])),
      confirmees = [],
      neuves = arr.filter((o) => {
        const i = parties.findIndex((x) => Math.abs(x[2] - o.montant) < 0.005 && Math.abs(num(x[1]) - num(o.date)) <= 6);
        if (i < 0) return true;
        parties.splice(i, 1);
        confirmees.push(o);
        return false;
      });
    neuves.forEach((o) => NEO.neuves.add(o));
    const S = (L) => b.r2(b.sum(L, (o) => o.montant)),
      interne = (o) => o.k === 'epargne_in' || o.k === 'epargne_out',
      sorties = neuves.filter((o) => o.montant < 0 && !interne(o)),
      entrees = neuves.filter((o) => o.montant > 0 && !interne(o)),
      entre = neuves.filter(interne);
    const X = {
      R,
      neuves: neuves.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.montant - y.montant)),
      confirmees,
      sorties,
      entrees,
      entre,
      dS: b.r2(M.solde - R.solde),
      dT: b.r2(F.tot - R.tot),
      jours: num(M.today) - num(R.jour),
      meme: R.mois ? M.payMois === R.mois : M.payDate === R.paye
    };
    X.autres = b.r2(X.dS - S(neuves));
    X.pris = b.r2(R.reste - F.reste);
    // les nouvelles : alertes apparues ou réglées, veille, bilans, ce que l'agent a appris
    const W = NEO.vigiePrete() ? NEO.vigie() : {actifs: [], toutes: null},
      ids = new Set(R.al.map((x) => x[0])),
      de = (id) => id.split('|')[0],
      sauf = {jourcher: 1};
    X.alertes = W.actifs.filter((x) => x.niveau !== 'bien' && !ids.has(x.id) && !sauf[x.v.id]);
    X.reglees = W.toutes ? R.al.filter((x) => REGLE[de(x[0])] && !W.toutes.some((y) => y.v.id === de(x[0]))) : [];
    const neuf = (L, avant, id) => (L || []).filter((x) => avant.indexOf(id(x)) < 0);
    X.veille = neuf(M.D.veille, R.ve, (x) => x.id);
    X.bilans = neuf(M.D.bilans, R.bi, (x) => x.id || x.date);
    X.appris = neuf(M.D.connaissances, R.co, (x) => x.id);
    X.n =
      X.neuves.length +
      X.alertes.length +
      X.reglees.length +
      X.veille.length +
      X.bilans.length +
      X.appris.length +
      (Math.abs(X.autres) > 0.004 ? 1 : 0);
    return (D = X.n || X.jours > 0 ? X : null);
  }
  // « 9 h 12 », « hier à 14 h 05 », « vendredi à 8 h 30 », « le 12 décembre »
  function quand(at) {
    const b = B(),
      M = NEO.M,
      d = new Date(at),
      j = d.toLocaleDateString('sv-SE', {timeZone: b.TZ}),
      h = d.toLocaleTimeString('fr-FR', {hour: 'numeric', minute: '2-digit', timeZone: b.TZ}).replace(':', ' h '),
      n = num(M.today) - num(j);
    return {
      j,
      n,
      h,
      long: n <= 0 ? "aujourd'hui à " + h : n === 1 ? 'hier à ' + h : n < 7 ? b.JOURSL[b.wd(j)] + ' à ' + h : 'le ' + b.fj(j) + ' à ' + h,
      court: n <= 0 ? h : n === 1 ? 'hier' : n < 7 ? b.JOURSL[b.wd(j)] : 'le ' + b.fj(j)
    };
  }
  // la phrase qui dit si tu avances ou si tu recules
  function phrase(X) {
    const b = B(),
      M = NEO.M,
      F = M.fdm,
      R = X.R,
      j = X.jours,
      jr = b.plural(j, 'jour'),
      prevu = b.r2(R.parJour * j),
      va =
        Math.abs(F.parJour - R.parJour) < 0.005
          ? 'Ta limite ne bouge pas : ' + P(F.parJour) + ' par jour.'
          : 'Ta limite ' + (F.parJour > R.parJour ? 'monte' : 'descend') + ' de ' + P(R.parJour) + ' à ' + P(F.parJour) + ' par jour.';
    if (!X.meme) return ['Nouvelle paye, nouveau départ : ' + P(F.reste) + " jusqu'au " + b.fj(M.payDate) + '.', 'bien'];
    if (F.reste < 0)
      return [
        (M.payJour ? b.manque(M).dire(P(-F.reste)) : 'Il te manque maintenant ' + P(-F.reste) + ' pour arriver à la paye.') +
          (R.reste < 0 ? ' À ta dernière visite, il manquait ' + P(-R.reste) : ' À ta dernière visite, il te restait ' + P(R.reste)) +
          '.',
        'mal'
      ];
    if (j < 1)
      return X.pris > 0.004
        ? [
            (X.entrees.length
              ? 'Ton argent libre a baissé de ' + P(X.pris)
              : 'Tu as dépensé ' + P(X.pris) + (X.dT < -0.004 ? ' hors prélèvements prévus' : '')) +
              '. ' +
              va,
            ''
          ]
        : X.pris < -0.004
          ? [P(-X.pris) + ' de plus à dépenser. ' + va, 'bien']
          : [va, ''];
    if (X.pris <= 0.004)
      return [
        'Rien dépensé sur ton argent libre en ' + jr + (X.pris < -0.004 ? ', et ' + P(-X.pris) + ' de plus' : '') + '. ' + va,
        'bien'
      ];
    const d = b.r2(prevu - X.pris);
    return [
      'En ' +
        jr +
        ', ' +
        (X.entrees.length
          ? 'ton argent libre a baissé de ' + P(X.pris)
          : 'tu as dépensé ' + P(X.pris) + (X.dT < -0.004 ? ' hors prélèvements prévus' : '')) +
        ', pour ' +
        P(prevu) +
        ' possibles : ' +
        (d >= 0 ? P(d) + " d'avance." : P(-d) + ' de trop.'),
      d >= 0 ? 'bien' : 'mal'
    ];
  }

  /* ---------- la preuve : du reste d'avant au reste de maintenant ---------- */
  NEO.preuves.visite = () => {
    if (!D) return null;
    const b = B(),
      X = D,
      R = X.R,
      F = NEO.M.fdm,
      S = (L) => b.r2(b.sum(L, (o) => o.montant)),
      q = quand(R.at),
      liste = (nom, L) => () => ({nom, v: S(L), op: '+', sur: 'lu', ops: L.slice().reverse()}),
      L = [{nom: 'Il te restait', v: R.reste, sous: q.long}];
    if (X.sorties.length)
      L.push({
        nom: b.plural(X.sorties.length, 'paiement'),
        v: S(X.sorties),
        sous: 'arrivés depuis',
        f: liste('Sortis depuis ' + q.court, X.sorties)
      });
    if (X.entrees.length)
      L.push({
        nom: 'Argent reçu',
        v: S(X.entrees),
        sous: b.plural(X.entrees.length, 'opération'),
        f: liste('Reçu depuis ' + q.court, X.entrees)
      });
    if (X.entre.length)
      L.push({
        nom: 'Entre tes comptes',
        v: S(X.entre),
        sous: b.plural(X.entre.length, 'virement'),
        f: liste('Virements entre tes comptes', X.entre)
      });
    if (Math.abs(X.dT) > 0.004)
      L.push({
        nom: !X.meme ? "Ce qui est promis jusqu'à la nouvelle paye" : X.dT < 0 ? 'Déjà compté comme promis' : 'Nouveaux paiements promis',
        v: -X.dT,
        sous: X.meme && X.dT < 0 ? 'ces paiements étaient déjà retirés de ton reste' : ''
      });
    if (Math.abs(X.autres) > 0.004) L.push({nom: 'Corrections', v: X.autres, sous: 'opérations retirées ou montants rectifiés'});
    return {
      nom: 'Il te reste maintenant',
      v: F.reste,
      op: '+',
      sur: 'calculé',
      L,
      source: 'Ton argent libre : ton solde moins ce qui est déjà promis avant la paye.'
    };
  };

  /* ---------- à l'écran ---------- */
  function corps(max) {
    const X = D,
      b = B(),
      M = NEO.M,
      F = M.fdm,
      R = X.R,
      ph = phrase(X),
      n = X.neuves.length,
      m = Math.min(n, max),
      sens = F.parJour > R.parJour + 0.004 ? ' monte' : F.parJour < R.parJour - 0.004 ? ' baisse' : '',
      N = [];
    X.alertes.slice(0, 3).forEach((x) =>
      N.push(
        NEO.ligne(x.titre, '', {
          puce: x.niveau === 'info' ? '#8fceff' : '#ffd98a',
          sous: 'nouvelle alerte',
          act: 'alerte',
          data: ' data-id="' + e(x.id) + '"'
        })
      )
    );
    X.reglees.slice(0, 3).forEach((x) => N.push(NEO.ligne(e(x[1]), '', {puce: '#b2ec7b', sous: 'réglé : ' + REGLE[x[0].split('|')[0]]})));
    X.bilans.slice(0, 2).forEach((x) =>
      N.push(
        NEO.ligne(e(x.titre || 'Un nouveau bilan'), '', {
          puce: '#46f0d2',
          sous: 'bilan écrit le ' + b.fj(String(x.date).slice(0, 10)),
          act: 'dossier',
          data: ' data-v="bilans"'
        })
      )
    );
    X.veille
      .slice(0, 3)
      .forEach((x) =>
        N.push(NEO.ligne(e(x.titre || ''), '', {puce: '#46f0d2', sous: 'nouveau dans ta veille', act: 'dossier', data: ' data-v="veille"'}))
      );
    if (X.veille.length > 3)
      N.push(NEO.ligne('Et ' + b.plural(X.veille.length - 3, 'autre') + ' dans ta veille', '', {act: 'dossier', data: ' data-v="veille"'}));
    X.appris.slice(0, 2).forEach((x) =>
      N.push(
        NEO.ligne(e(NEO.joli({libelle: String(x.motif || '').replace(/\s*\([^)]*\)/g, '')})), e(x.categorie || ''), {
          puce: '#c9adff',
          sous: 'ton agent a appris à le ranger'
        })
      )
    );
    return (
      '<div class="t-visite"><div><p class="v-phrase">' +
      ph[0] +
      '</p><button type="button" class="t-pont' +
      sens +
      (ph[1] ? ' ' + ph[1] : '') +
      '" data-act="preuve" data-p="visite" aria-label="Voir le calcul"><span><small>' +
      quand(R.at).court +
      '</small><b>' +
      P(R.parJour) +
      '</b></span>' +
      NEO.svg('<path d="M4 12h15M13 6l6 6-6 6"/>', 26) +
      '<span><small>maintenant</small><b>' +
      P(F.parJour) +
      '</b></span><small class="t-u">par jour</small></button></div>' +
      '<div>' +
      (n
        ? '<h3>' +
          b.plural(n, 'nouvelle opération', 'nouvelles opérations') +
          '</h3><div class="n-liste">' +
          X.neuves
            .slice(0, m)
            .map((o) => NEO.ligneOp(o, {date: 1}))
            .join('') +
          '</div>' +
          (n > m ? '<button type="button" class="g-suite" data-act="visite">Voir les ' + n + '</button>' : '')
        : '<h3>Tes opérations</h3><p class="n-note">Aucun mouvement nouveau sur ton compte.</p>') +
      (X.confirmees.length
        ? '<p class="n-note t-conf">' +
          b.plural(X.confirmees.length, 'opération confirmée', 'opérations confirmées') +
          ' par ta banque.</p>'
        : '') +
      '</div>' +
      (N.length ? '<div class="t-large"><h3>Et aussi</h3><div class="n-liste n-deux">' + N.join('') + '</div></div>' : '') +
      '</div>'
    );
  }
  NEO.module('maintenant', {
    id: 'visite',
    ordre: 3,
    large: true,
    rendre: () =>
      D
        ? NEO.bloc('Depuis ta dernière visite', quand(D.R.at).long.replace(/^./, (c) => c.toUpperCase()) + '.', corps(4), {c: 't-carte'})
        : ''
  });
  NEO.ACTES.visite = () => {
    cacher();
    if (D) NEO.feuille({titre: 'Depuis ' + quand(D.R.at).court, html: corps(60)});
  };
  // la pastille posée sur l'eau à l'arrivée : elle s'efface dès que tu voyages
  let tC = 0;
  function cacher() {
    clearTimeout(tC);
    const p = $('n-depuis');
    if (p) p.hidden = true;
    if (window.HORIZON) window.HORIZON.S.zt = null;
  }
  function annoncer() {
    const p = $('n-depuis');
    if (!p || montree || !D || !D.n || scrollY > 60) return;
    montree = true;
    const b = B(),
      S = b.r2(b.sum(D.neuves, (o) => o.montant)),
      n = D.neuves.length,
      q = quand(D.R.at).court;
    p.innerHTML =
      '<span>Depuis ' +
      q +
      ' : ' +
      (n
        ? b.plural(n, 'opération') + ', ' + P(S, {signe: S > 0})
        : D.alertes.length
          ? b.plural(D.alertes.length, 'nouvelle alerte', 'nouvelles alertes')
          : 'du nouveau') +
      '</span>' +
      NEO.svg(NEO.IC.suite, 15);
    p.hidden = false;
    if (window.HORIZON) {
      window.HORIZON.taire();
      window.HORIZON.S.zt = null;
    }
    tC = setTimeout(cacher, 14000);
  }
  NEO.surVoyage = cacher;
  NEO.partir = (T) => (ref && num(ref.jour) < num(NEO.M.today) && num(NEO.M.today) - num(ref.jour) < 400 ? T.idx(ref.jour) : null); // la barque part du jour de ta dernière visite
  NEO.apres.push(() => comparer());
  NEO.vigieFaite.push(() => {
    const avant = D && D.n;
    comparer();
    if ((D && D.n) !== avant) NEO.salir('maintenant', 'visite');
    if (D && D.n && !montree) setTimeout(annoncer, 700);
  });
  setTimeout(garder, 20000);
  addEventListener('pagehide', garder);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (performance.now() > 4000) garder();
      return;
    }
    if (!garde.vu || Date.now() - garde.vu.at < PAUSE) return;
    reprendre();
    montree = false;
    if (NEO.M) {
      comparer();
      NEO.salir('maintenant');
      if (window.HORIZON) window.HORIZON.rafraichir();
      if (D && D.n) setTimeout(annoncer, 900);
    }
  });
  NEO.visite = {photo, comparer, garder, etat: () => D, phrase, quand};
})();
